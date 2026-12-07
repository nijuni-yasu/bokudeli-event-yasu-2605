import { PICKUP_STEP_MILLIS } from '../constants/eventPickup.js'
import type { PartnerShop } from '../schemas/PartnerShop.js'
import {
  serviceFormatOrder,
  type PartnerServiceFormat,
  type ServiceFormatType,
} from '../schemas/PartnerServiceFormat.js'
import { getShopOpenRangesOnDay, type ShopOpenRange } from './datetime.js'
import {
  getEventPickupEndDatetime,
  getEventPickupEndOptions,
  isEventPickupEndSelectable,
  isPickupWindowInShopTime,
  type EventPickupRangeSource,
  type EventPickupShopTimeSource,
  type EventPickupSource,
} from './eventPickup.js'
import {
  computeShopDeadlineMillis,
  resolveEventDeadlineMillis,
  type EventDeadlineWritable,
} from './eventShopDeadline.js'
import {
  distanceKmBetween,
  getMinOrdersForDistance,
  isWithinShopDeliveryRange,
  type EventLocationLatLng,
} from './partnerShopDeliverable.js'

/** 判定に使う業態の項目 */
export type ServiceFormatSchedule = Pick<PartnerServiceFormat, 'service_format_id' | 'hours' | 'order_deadline'>

/** 判定に使うイベントの時刻。イートインは終了時刻も見る */
export type ServiceFormatEventTimes = EventPickupSource & { event_end_datetime?: number }

/** `service_format_id` の無いイベント（v2.18 より前）はデリバリーとして扱う（03 §5.1.2） */
export const resolveEventServiceFormatId = (event: { service_format_id?: ServiceFormatType }): ServiceFormatType =>
  event.service_format_id ?? 'delivery'

/** 店舗の営業時間を受け取る既存の判定（`shop_time`）に、業態の営業時間を渡すための形 */
export const toServiceFormatHoursSource = (format: Pick<PartnerServiceFormat, 'hours'>): EventPickupShopTimeSource => ({
  shop_time: format.hours,
})

/** 開催日の業態の部（第1部・第2部の順）。営業しない曜日は空 */
export function getServiceFormatPartsOnDay(
  format: Pick<PartnerServiceFormat, 'hours'>,
  eventStartMillis: number,
): ShopOpenRange[] {
  return getShopOpenRangesOnDay(eventStartMillis, toServiceFormatHoursSource(format))
}

/** 開催日が業態の営業する曜日か */
export function isServiceFormatOpenOnDay(
  format: Pick<PartnerServiceFormat, 'hours'>,
  eventStartMillis: number,
): boolean {
  return getServiceFormatPartsOnDay(format, eventStartMillis).length > 0
}

/** 時刻が部 `[start, end)` に入るか */
const isInPart = (part: ShopOpenRange, millis: number): boolean => part.start <= millis && millis < part.end

/**
 * イートインで、開始時刻と終了時刻が収まる部（0: 第1部、1: 第2部）。収まらなければ null（15 §4.3.4）。
 * 終了時刻が無いときは開始時刻だけで判定する
 */
export function getEatinPartIndex(
  format: Pick<PartnerServiceFormat, 'hours'>,
  event: ServiceFormatEventTimes,
): 0 | 1 | null {
  const start = event.event_start_datetime
  const end = event.event_end_datetime ?? start
  const index = getServiceFormatPartsOnDay(format, start).findIndex(
    (part) => isInPart(part, start) && part.start <= end && end <= part.end,
  )
  return index === 0 || index === 1 ? index : null
}

/**
 * 開催日時が業態の営業時間に合うか（15 §4.3.4・§4.8）
 * - デリバリー: 受取枠（開始 30 分前〜開始時刻）がいずれかの部に重なる（現行の店舗の判定と同じ）
 * - テイクアウト: 受取時刻（未指定なら開始時刻）がいずれかの部に入る
 * - イートイン: 開始時刻と終了時刻が同じ部に収まる
 */
export function isEventInServiceFormatTime(format: ServiceFormatSchedule, event: ServiceFormatEventTimes): boolean {
  switch (format.service_format_id) {
    case 'delivery':
      return isPickupWindowInShopTime(event.event_start_datetime, toServiceFormatHoursSource(format))
    case 'takeout': {
      const pickupEnd = getEventPickupEndDatetime(event)
      return getServiceFormatPartsOnDay(format, event.event_start_datetime).some((part) => isInPart(part, pickupEnd))
    }
    case 'eatin':
      return getEatinPartIndex(format, event) != null
  }
}

/**
 * イベントで選べるメニューリスト（15 §4.4）。
 * デリバリー・テイクアウトは業態のリスト 1 つ、イートインは開始〜終了が収まる部のリスト
 */
export function getSelectableMenuListIds(
  format: Pick<PartnerServiceFormat, 'service_format_id' | 'hours' | 'menu_list_id' | 'menu_list_ids_by_part'>,
  event: ServiceFormatEventTimes,
): string[] {
  if (format.service_format_id !== 'eatin') {
    return format.menu_list_id != null ? [format.menu_list_id] : []
  }
  const partIndex = getEatinPartIndex(format, event)
  if (partIndex == null) {
    return []
  }
  const lists = format.menu_list_ids_by_part ?? { part1: [], part2: [] }
  return partIndex === 0 ? lists.part1 : lists.part2
}

/**
 * 業態の設定から出す注文期限（15 §4.6）。どの業態も開催日の N 日前の HH:mm（現行の店舗の注文期限と同じ形）。
 * 開始日時などが不正なときは null
 */
export function computeServiceFormatDeadlineMillis(
  format: Pick<PartnerServiceFormat, 'order_deadline'>,
  event: Pick<EventPickupSource, 'event_start_datetime'>,
): number | null {
  return computeShopDeadlineMillis(event.event_start_datetime, { shop_deadline_datetime: format.order_deadline })
}

/**
 * お店側の注文期限（`event_shop_deadline_datetime`）と実際に使う期限（`event_deadline_datetime`）を業態の設定から更新する。
 * 主催者の指定は消さない。下書きのあいだだけ呼ぶ
 */
export function updateEventDeadlineFromServiceFormat(
  event: EventDeadlineWritable,
  format: Pick<PartnerServiceFormat, 'order_deadline'>,
): void {
  const baseDeadline = computeServiceFormatDeadlineMillis(format, event)
  if (baseDeadline == null) {
    return
  }
  event.event_shop_deadline_datetime = baseDeadline
  event.event_deadline_datetime = resolveEventDeadlineMillis(baseDeadline, event.event_organizer_deadline_datetime)
}

/**
 * イベントのコピー・繰り返し作成で、コピー先の開始・終了時刻と受取時刻（15 §4.9）。
 * テイクアウトは受取時刻で営業時間を判定するため、コピー元の「開始時刻からの受取時刻のずれ」を引き継ぐ。
 * デリバリー・イートインは受取時刻を引き継がない（デリバリーは現行どおり指定し直してもらう）
 */
export function getCopiedServiceFormatEventTimes(
  serviceFormatId: ServiceFormatType,
  srcEvent: EventPickupSource & { event_end_datetime: number },
  startMillis: number,
): ServiceFormatEventTimes {
  const srcPickupEnd = srcEvent.event_pickup_end_datetime
  const endMillis = startMillis + srcEvent.event_end_datetime - srcEvent.event_start_datetime
  return serviceFormatId === 'takeout' && srcPickupEnd != null
    ? {
        event_start_datetime: startMillis,
        event_end_datetime: endMillis,
        event_pickup_end_datetime: startMillis + srcPickupEnd - srcEvent.event_start_datetime,
      }
    : { event_start_datetime: startMillis, event_end_datetime: endMillis }
}

/**
 * イベントのコピー・繰り返し作成で、コピー先のメニューリスト（15 §4.9）。引き継げなければ null。
 * - 業態が受け付けない、コピー先の日時が営業時間に合わないときは引き継がない
 * - デリバリー・テイクアウトはコピー時点の業態のリスト
 * - イートインはコピー元のリスト。コピー先の部のリストに含まれなければ引き継がない
 * - リストが削除済みなら引き継がない
 */
export function resolveCopiedMenuListId(
  format: PartnerServiceFormat | null | undefined,
  srcMenuListId: string | null | undefined,
  menuListExists: (menuListId: string) => boolean,
  copiedEvent: ServiceFormatEventTimes,
): string | null {
  if (format == null || !format.is_accepting || !isEventInServiceFormatTime(format, copiedEvent)) {
    return null
  }
  const selectable = getSelectableMenuListIds(format, copiedEvent)
  const menuListId = format.service_format_id === 'eatin' ? srcMenuListId : selectable[0]
  return menuListId != null && selectable.includes(menuListId) && menuListExists(menuListId) ? menuListId : null
}

/**
 * 主催者が受取時刻として指定できるか
 * - デリバリー: 現行の店舗の判定（{@link isEventPickupEndSelectable}）に業態の営業時間を渡す
 * - テイクアウト: {@link PICKUP_STEP_MILLIS} 刻みで、イベント終了時刻以前、いずれかの部 `[start, end)` の中
 *   （期限は開催日から出すので受取時刻とは比べない）
 * - イートイン: 受取時刻を使わない
 */
export function isServiceFormatPickupEndSelectable(
  pickupEndMillis: number,
  event: EventPickupRangeSource,
  format: ServiceFormatSchedule,
): boolean {
  switch (format.service_format_id) {
    case 'delivery':
      return isEventPickupEndSelectable(pickupEndMillis, event, toServiceFormatHoursSource(format))
    case 'takeout':
      return (
        Number.isFinite(pickupEndMillis) &&
        pickupEndMillis % PICKUP_STEP_MILLIS === 0 &&
        pickupEndMillis <= event.event_end_datetime &&
        getServiceFormatPartsOnDay(format, event.event_start_datetime).some((part) => isInPart(part, pickupEndMillis))
      )
    case 'eatin':
      return false
  }
}

/** 受取時刻の選択肢（{@link isServiceFormatPickupEndSelectable} を満たす時刻の昇順） */
export function getServiceFormatPickupEndOptions(
  event: EventPickupRangeSource,
  format: ServiceFormatSchedule,
): number[] {
  switch (format.service_format_id) {
    case 'delivery':
      return getEventPickupEndOptions(event, toServiceFormatHoursSource(format))
    case 'takeout':
      return getServiceFormatPartsOnDay(format, event.event_start_datetime).flatMap((part) => {
        const options: number[] = []
        for (
          let t = Math.ceil(part.start / PICKUP_STEP_MILLIS) * PICKUP_STEP_MILLIS;
          t < part.end;
          t += PICKUP_STEP_MILLIS
        ) {
          if (isServiceFormatPickupEndSelectable(t, event, format)) {
            options.push(t)
          }
        }
        return options
      })
    case 'eatin':
      return []
  }
}

/**
 * 「店舗 × 業態」のカードを選べない理由（15 §4.3.4）
 * - SHOP_NOT_IN_DELIVERY_AREA: デリバリーで、開催地が配達圏外
 * - FORMAT_CLOSED_DAY: 開催日が業態の営業しない曜日
 * - FORMAT_OUTSIDE_HOURS: 開催日は営業するが、時刻が営業時間に合わない
 */
export const SERVICE_FORMAT_CARD_UNAVAILABLE_REASONS = [
  'SHOP_NOT_IN_DELIVERY_AREA',
  'FORMAT_CLOSED_DAY',
  'FORMAT_OUTSIDE_HOURS',
] as const
export type ServiceFormatCardUnavailableReason = (typeof SERVICE_FORMAT_CARD_UNAVAILABLE_REASONS)[number]

/** カードの店舗に付け足す項目 */
export type ServiceFormatCardShop = {
  /** 開催地からの距離（km） */
  distance: number
  /** デリバリーの注文の目安（距離帯の最小個数）。デリバリー以外は 0 */
  min_orders_on_spot: number
}

export type ServiceFormatCard<T extends PartnerShop, F extends PartnerServiceFormat> = {
  /** 一覧の key（`店舗 ID/業態`） */
  key: string
  shop: T & ServiceFormatCardShop
  service_format: ServiceFormatType
  format: F
  /** 空なら選べる */
  unavailable_reasons: ServiceFormatCardUnavailableReason[]
}

/** 業態のカードの不可理由。テイクアウトはステップ 2 では曜日だけ見る（受取時刻がまだ無いため） */
function getFormatCardUnavailableReasons(
  shop: PartnerShop,
  format: PartnerServiceFormat,
  eventLocation: EventLocationLatLng,
  event: ServiceFormatEventTimes | null,
): ServiceFormatCardUnavailableReason[] {
  const reasons: ServiceFormatCardUnavailableReason[] = []
  if (
    format.service_format_id === 'delivery' &&
    !isWithinShopDeliveryRange(shop, format.range_min_orders ?? [], eventLocation)
  ) {
    reasons.push('SHOP_NOT_IN_DELIVERY_AREA')
  }
  if (event == null) {
    return reasons
  }
  if (!isServiceFormatOpenOnDay(format, event.event_start_datetime)) {
    reasons.push('FORMAT_CLOSED_DAY')
  } else if (format.service_format_id !== 'takeout' && !isEventInServiceFormatTime(format, event)) {
    reasons.push('FORMAT_OUTSIDE_HOURS')
  }
  return reasons
}

/**
 * ステップ 2 の「店舗 × 業態」カード（15 §4.3）。
 * 承認済み・営業中で緯度経度のある店舗の、受け付ける業態ごとに 1 枚。受け付ける業態の無い店舗は出さない。
 * 並びは選べるカードが先、その中で距離の近い順、同じ店舗はデリバリー → テイクアウト → イートイン
 */
export function getServiceFormatCards<T extends PartnerShop, F extends PartnerServiceFormat>(
  eventLocation: EventLocationLatLng | null,
  event: ServiceFormatEventTimes | null | undefined,
  partnerShops: readonly T[] | null | undefined,
  formatsByShopId: ReadonlyMap<string, readonly F[]>,
): ServiceFormatCard<T, F>[] {
  if (eventLocation == null || partnerShops == null) {
    return []
  }
  const eventTimes = event != null && event.event_start_datetime !== 0 ? event : null
  const cards = partnerShops
    .filter((shop) => shop.is_approved && shop.is_open)
    .flatMap((shop): ServiceFormatCard<T, F>[] => {
      if (shop.shop_address_longitude == null || shop.shop_address_latitude == null) {
        return []
      }
      const distance = distanceKmBetween(eventLocation, {
        longitude: shop.shop_address_longitude,
        latitude: shop.shop_address_latitude,
      })
      return (formatsByShopId.get(shop.shop_id) ?? [])
        .filter((format) => format.is_accepting)
        .map((format) => {
          const cardShop: T & ServiceFormatCardShop = Object.assign(Object.create(Object.getPrototypeOf(shop)), shop, {
            distance,
            min_orders_on_spot:
              format.service_format_id === 'delivery'
                ? getMinOrdersForDistance(format.range_min_orders ?? [], distance)
                : 0,
          })
          return {
            key: `${shop.shop_id}/${format.service_format_id}`,
            shop: cardShop,
            service_format: format.service_format_id,
            format,
            unavailable_reasons: getFormatCardUnavailableReasons(shop, format, eventLocation, eventTimes),
          }
        })
    })
  return cards.sort((a, b) => {
    const aAvailable = a.unavailable_reasons.length === 0
    const bAvailable = b.unavailable_reasons.length === 0
    if (aAvailable !== bAvailable) {
      return aAvailable ? -1 : 1
    }
    return (
      a.shop.distance - b.shop.distance ||
      a.shop.shop_id.localeCompare(b.shop.shop_id) ||
      serviceFormatOrder(a.service_format) - serviceFormatOrder(b.service_format)
    )
  })
}

/** 1 注文あたりの最大個数を超えたときのエラーメッセージ（カート・注文確定で使う） */
export const maxQuantityPerOrderMessage = (max: number): string => `このイベントでは、1 回の注文は ${max} 個までです`

/** 1 注文の個数（お店が出すメニューの合計）が業態の最大個数を超えるか。上限なし（null / undefined）は超えない */
export function exceedsMaxQuantityPerOrder(max: number | null | undefined, count: number): boolean {
  return max != null && count > max
}
