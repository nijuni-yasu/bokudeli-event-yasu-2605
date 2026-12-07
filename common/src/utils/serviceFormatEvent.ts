import { DateTime } from 'luxon'
import { PICKUP_STEP_MILLIS, PICKUP_WINDOW_MILLIS } from '../constants/eventPickup.js'
import type { PartnerShop } from '../schemas/PartnerShop.js'
import {
  SERVICE_FORMAT_VALUES,
  type PartnerServiceFormat,
  type ServiceFormatType,
} from '../schemas/PartnerServiceFormat.js'
import { DEFAULT_TIME_ZONE, getDayOfWeek, getStartOfDay } from './datetime.js'
import { getEventPickupEndDatetime, type EventPickupRangeSource, type EventPickupSource } from './eventPickup.js'
import {
  computeShopDeadlineMillis,
  resolveEventDeadlineMillis,
  type EventDeadlineWritable,
} from './eventShopDeadline.js'
import {
  getPartnerShopsWithAvailability,
  type EventLocationLatLng,
  type PartnerShopAvailability,
  type PartnerShopUnavailableReason,
} from './partnerShopDeliverable.js'
import { serviceFormatTimeToMinutes } from './serviceFormat.js'

/** 判定に使う業態の項目 */
export type ServiceFormatSchedule = Pick<
  PartnerServiceFormat,
  'service_format' | 'weekdays' | 'time_start' | 'time_end' | 'order_deadline'
>

const MINUTE_MILLIS = 60 * 1000

/** 開催日の曜日が業態の曜日に含まれるか */
export function isServiceFormatOpenOnDay(
  format: Pick<PartnerServiceFormat, 'weekdays'>,
  eventStartMillis: number,
  zone = DEFAULT_TIME_ZONE,
): boolean {
  return format.weekdays.includes(getDayOfWeek(eventStartMillis, zone))
}

/** 開催日における業態の時間帯 `[start, end)`（ミリ秒） */
export function getServiceFormatRangeOnDay(
  format: Pick<PartnerServiceFormat, 'time_start' | 'time_end'>,
  eventStartMillis: number,
  zone = DEFAULT_TIME_ZONE,
): { start: number; end: number } {
  const dayStart = getStartOfDay(eventStartMillis, zone)
  return {
    start: dayStart + serviceFormatTimeToMinutes(format.time_start) * MINUTE_MILLIS,
    end: dayStart + serviceFormatTimeToMinutes(format.time_end) * MINUTE_MILLIS,
  }
}

/**
 * 時間帯の判定に使う時刻（15 §4.3.4・§4.8）。
 * テイクアウトは受取時刻（未指定なら開始時刻）、デリバリー・イートインは開始時刻
 */
export function getServiceFormatReferenceMillis(
  format: Pick<PartnerServiceFormat, 'service_format'>,
  event: EventPickupSource,
): number {
  return format.service_format === 'takeout' ? getEventPickupEndDatetime(event) : event.event_start_datetime
}

/** 開催日が業態の曜日で、判定に使う時刻が業態の時間帯 `[time_start, time_end)` に入るか */
export function isEventInServiceFormatTime(
  format: ServiceFormatSchedule,
  event: EventPickupSource,
  zone = DEFAULT_TIME_ZONE,
): boolean {
  if (!isServiceFormatOpenOnDay(format, event.event_start_datetime, zone)) {
    return false
  }
  const range = getServiceFormatRangeOnDay(format, event.event_start_datetime, zone)
  const reference = getServiceFormatReferenceMillis(format, event)
  return range.start <= reference && reference < range.end
}

/**
 * 業態の設定から出す注文期限（15 §4.6）。
 * デリバリーは開催日の `days_before` 日前の `time`（当日なら開催日の `time`）、
 * テイクアウトは受取時刻（未指定なら開始時刻）、イートインは開始時刻の `minutes_before` 分前
 */
export function computeServiceFormatDeadlineMillis(
  format: ServiceFormatSchedule,
  event: EventPickupSource,
  zone = DEFAULT_TIME_ZONE,
): number | null {
  const deadline = format.order_deadline
  if (deadline.kind === 'minutes_before') {
    return getServiceFormatReferenceMillis(format, event) - deadline.minutes_before * MINUTE_MILLIS
  }
  const start = DateTime.fromMillis(event.event_start_datetime, { zone })
  if (!start.isValid) {
    return null
  }
  const minutes = serviceFormatTimeToMinutes(deadline.time)
  return start
    .startOf('day')
    .minus({ days: deadline.days_before })
    .set({ hour: Math.floor(minutes / 60), minute: minutes % 60 })
    .toMillis()
}

/**
 * お店側の注文期限（主催者の指定で早める前の期限）。業態があれば業態の設定（15 §4.6）、なければ店舗の設定（#1797）から出す。
 * 開始日時などが不正なときは null
 */
export function computeEventBaseDeadlineMillis(
  event: EventPickupSource,
  shop: Pick<PartnerShop, 'shop_deadline_datetime'>,
  format: ServiceFormatSchedule | null | undefined,
): number | null {
  return format != null
    ? computeServiceFormatDeadlineMillis(format, event)
    : computeShopDeadlineMillis(event.event_start_datetime, shop)
}

/**
 * お店側の注文期限（`event_shop_deadline_datetime`）と実際に使う期限（`event_deadline_datetime`）を更新する。
 * 業態のある店舗では業態の設定から出す。主催者の指定は消さない。下書きのあいだだけ呼ぶ
 */
export function updateEventDeadlineFromShopOrFormat(
  event: EventDeadlineWritable & EventPickupSource,
  shop: Pick<PartnerShop, 'shop_deadline_datetime'>,
  format: ServiceFormatSchedule | null | undefined,
): void {
  const baseDeadline = computeEventBaseDeadlineMillis(event, shop, format)
  if (baseDeadline == null) {
    return
  }
  event.event_shop_deadline_datetime = baseDeadline
  event.event_deadline_datetime = resolveEventDeadlineMillis(baseDeadline, event.event_organizer_deadline_datetime)
}

/**
 * イベントのコピー・繰り返し作成で、コピー先の開始時刻と受取時刻（15 §4.9）。
 * テイクアウトは受取時刻で業態の時間帯を判定するため、コピー元の「開始時刻からの受取時刻のずれ」を引き継ぐ。
 * デリバリー・イートインは受取時刻を引き継がない（デリバリーは現行どおり指定し直してもらう）
 */
export function getCopiedServiceFormatEventTimes(
  format: Pick<PartnerServiceFormat, 'service_format'> | null | undefined,
  srcEvent: EventPickupSource,
  startMillis: number,
): EventPickupSource {
  const srcPickupEnd = srcEvent.event_pickup_end_datetime
  return format?.service_format === 'takeout' && srcPickupEnd != null
    ? {
        event_start_datetime: startMillis,
        event_pickup_end_datetime: startMillis + srcPickupEnd - srcEvent.event_start_datetime,
      }
    : { event_start_datetime: startMillis }
}

/**
 * イベントのコピー・繰り返し作成で、業態とメニューリストを引き継げるか（15 §4.9）。
 * 業態・メニューリストが削除済み、リストが業態から外れた、コピー先の日時（テイクアウトは受取時刻）が
 * 業態の曜日・時間帯に合わないときは引き継がない
 */
export function canCarryOverServiceFormat(
  format: (ServiceFormatSchedule & Pick<PartnerServiceFormat, 'menu_list_ids'>) | null | undefined,
  menuListId: string | null | undefined,
  menuListExists: boolean,
  copiedEvent: EventPickupSource,
  zone = DEFAULT_TIME_ZONE,
): boolean {
  return (
    format != null &&
    menuListId != null &&
    menuListExists &&
    format.menu_list_ids.includes(menuListId) &&
    isEventInServiceFormatTime(format, copiedEvent, zone)
  )
}

/**
 * 主催者が受取時刻として指定できるか（業態のある店舗）。
 * - {@link PICKUP_STEP_MILLIS} 刻みで、イベント終了時刻以前
 * - テイクアウト: 業態の時間帯 `[time_start, time_end)` の中（期限は受取時刻から出すので期限とは比べない）
 * - デリバリー: 受取枠（受取時刻の 30 分前〜受取時刻）が業態の時間帯に重なり、受取枠の始まりが注文期限より後
 * - イートイン: 受取時刻を使わない
 */
export function isServiceFormatPickupEndSelectable(
  pickupEndMillis: number,
  event: EventPickupRangeSource,
  format: ServiceFormatSchedule,
  zone = DEFAULT_TIME_ZONE,
): boolean {
  if (format.service_format === 'eatin') {
    return false
  }
  if (!Number.isFinite(pickupEndMillis) || pickupEndMillis % PICKUP_STEP_MILLIS !== 0) {
    return false
  }
  if (
    pickupEndMillis > event.event_end_datetime ||
    !isServiceFormatOpenOnDay(format, event.event_start_datetime, zone)
  ) {
    return false
  }
  const range = getServiceFormatRangeOnDay(format, event.event_start_datetime, zone)
  if (format.service_format === 'takeout') {
    return range.start <= pickupEndMillis && pickupEndMillis < range.end
  }
  if (pickupEndMillis - PICKUP_WINDOW_MILLIS <= event.event_deadline_datetime) {
    return false
  }
  return range.start <= pickupEndMillis && pickupEndMillis <= range.end + PICKUP_WINDOW_MILLIS
}

/** 受取時刻の選択肢（{@link isServiceFormatPickupEndSelectable} を満たす時刻の昇順） */
export function getServiceFormatPickupEndOptions(
  event: EventPickupRangeSource,
  format: ServiceFormatSchedule,
  zone = DEFAULT_TIME_ZONE,
): number[] {
  if (format.service_format === 'eatin') {
    return []
  }
  const range = getServiceFormatRangeOnDay(format, event.event_start_datetime, zone)
  const to = range.end + (format.service_format === 'delivery' ? PICKUP_WINDOW_MILLIS : 0)
  const options: number[] = []
  for (let t = Math.ceil(range.start / PICKUP_STEP_MILLIS) * PICKUP_STEP_MILLIS; t <= to; t += PICKUP_STEP_MILLIS) {
    if (isServiceFormatPickupEndSelectable(t, event, format, zone)) {
      options.push(t)
    }
  }
  return options
}

/**
 * 「店舗 × 業態」のカードを選べない理由（15 §4.3.4）。
 * 業態のない店舗は {@link PartnerShopUnavailableReason}（現行の配達範囲・営業時間）を使う
 */
export const SERVICE_FORMAT_CARD_UNAVAILABLE_REASONS = [
  'SHOP_NOT_IN_DELIVERY_AREA',
  'SHOP_CLOSED_DAY',
  'SHOP_OUTSIDE_HOURS',
  'FORMAT_CLOSED_DAY',
  'FORMAT_OUTSIDE_HOURS',
] as const
export type ServiceFormatCardUnavailableReason = (typeof SERVICE_FORMAT_CARD_UNAVAILABLE_REASONS)[number]

export type ServiceFormatCard<T extends PartnerShop, F extends PartnerServiceFormat> = {
  /** 一覧の key。業態のない店舗は `shop_id` だけ */
  key: string
  shop: T & PartnerShopAvailability
  service_format: ServiceFormatType
  /** 業態のない店舗（デリバリーとして現行の判定で出す）は null */
  format: F | null
  /** 空なら選べる */
  unavailable_reasons: ServiceFormatCardUnavailableReason[]
}

const serviceFormatOrder = (type: ServiceFormatType): number => SERVICE_FORMAT_VALUES.indexOf(type)

/** 業態のある店舗のカードの不可理由。テイクアウトはステップ 2 では曜日だけ見る（受取時刻がまだ無いため） */
function getFormatCardUnavailableReasons(
  format: ServiceFormatSchedule,
  shopReasons: readonly PartnerShopUnavailableReason[],
  eventStartMillis: number | null,
): ServiceFormatCardUnavailableReason[] {
  const reasons: ServiceFormatCardUnavailableReason[] = []
  if (format.service_format === 'delivery' && shopReasons.includes('SHOP_NOT_IN_DELIVERY_AREA')) {
    reasons.push('SHOP_NOT_IN_DELIVERY_AREA')
  }
  if (eventStartMillis == null) {
    return reasons
  }
  if (!isServiceFormatOpenOnDay(format, eventStartMillis)) {
    reasons.push('FORMAT_CLOSED_DAY')
  } else if (
    format.service_format !== 'takeout' &&
    !isEventInServiceFormatTime(format, { event_start_datetime: eventStartMillis })
  ) {
    reasons.push('FORMAT_OUTSIDE_HOURS')
  }
  return reasons
}

/**
 * ステップ 2 の「店舗 × 業態」カード（15 §4.3）。
 * 承認済み・営業中の店舗ごとに、業態があれば業態ごと、無ければデリバリーとして 1 枚。
 * 並びは選べるカードが先、その中で距離の近い順、同じ店舗はデリバリー → テイクアウト → イートイン
 */
export function getServiceFormatCards<T extends PartnerShop, F extends PartnerServiceFormat>(
  eventLocation: EventLocationLatLng | null,
  eventStartMillis: number | null | undefined,
  partnerShops: readonly T[] | null | undefined,
  formatsByShopId: ReadonlyMap<string, readonly F[]>,
): ServiceFormatCard<T, F>[] {
  const startMillis = eventStartMillis != null && eventStartMillis !== 0 ? eventStartMillis : null
  const cards = getPartnerShopsWithAvailability(eventLocation, startMillis, partnerShops).flatMap(
    (shop): ServiceFormatCard<T, F>[] => {
      const formats = formatsByShopId.get(shop.shop_id) ?? []
      if (formats.length === 0) {
        return [
          {
            key: shop.shop_id,
            shop,
            service_format: 'delivery',
            format: null,
            unavailable_reasons: [...shop.unavailable_reasons],
          },
        ]
      }
      return formats.map((format) => ({
        key: `${shop.shop_id}/${format.id}`,
        shop,
        service_format: format.service_format,
        format,
        unavailable_reasons: getFormatCardUnavailableReasons(format, shop.unavailable_reasons, startMillis),
      }))
    },
  )
  return cards.sort((a, b) => {
    const aAvailable = a.unavailable_reasons.length === 0
    const bAvailable = b.unavailable_reasons.length === 0
    if (aAvailable !== bAvailable) {
      return aAvailable ? -1 : 1
    }
    return (
      a.shop.distance - b.shop.distance ||
      a.shop.shop_id.localeCompare(b.shop.shop_id) ||
      serviceFormatOrder(a.service_format) - serviceFormatOrder(b.service_format) ||
      (a.format?.time_start ?? '').localeCompare(b.format?.time_start ?? '')
    )
  })
}

/** 1 注文あたりの最大個数を超えたときのエラーメッセージ（カート・注文確定で使う） */
export const maxQuantityPerOrderMessage = (max: number): string => `このイベントでは、1 回の注文は ${max} 個までです`

/** 1 注文の個数（お店が出すメニューの合計）が業態の最大個数を超えるか。上限なし（null / undefined）は超えない */
export function exceedsMaxQuantityPerOrder(max: number | null | undefined, count: number): boolean {
  return max != null && count > max
}
