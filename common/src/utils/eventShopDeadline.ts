import { DateTime } from 'luxon'
import type { PartnerShop } from '../schemas/PartnerShop.js'
import { SHOP_RESERVATION_APPROVAL_DEADLINE_DAYS } from '../constants/eventReservation.js'
import { DEFAULT_TIME_ZONE } from './datetime.js'

/** 主催者が注文期限を指定するときの刻み（分） */
export const ORGANIZER_DEADLINE_STEP_MINUTES = 15

const ORGANIZER_DEADLINE_STEP_MILLIS = ORGANIZER_DEADLINE_STEP_MINUTES * 60 * 1000

const ONE_DAY_MILLIS = 24 * 60 * 60 * 1000

/** 締切計算の書き込み先（イベントの開始・締切ミリ秒） */
export type EventDeadlineWritable = {
  event_start_datetime: number
  event_deadline_datetime: number
  /** お店の設定から出した注文期限（#1797） */
  event_shop_deadline_datetime?: number
  /** 主催者が指定した注文期限（#1797）。保存で上書きしない */
  event_organizer_deadline_datetime?: number
}

/**
 * 開催開始日時と店舗の締切ルールから、お店の設定上の注文期限を求める。
 * 開始日時や締切時刻が不正なときは null。
 */
export function computeShopDeadlineMillis(
  eventStartMillis: number,
  shop: Pick<PartnerShop, 'shop_deadline_datetime'>,
): number | null {
  let dt = DateTime.fromMillis(eventStartMillis, { zone: DEFAULT_TIME_ZONE })
  if (!dt.isValid) {
    return null
  }
  const daysBefore = shop.shop_deadline_datetime.days_before
  if (daysBefore === 0) {
    dt = dt.minus({ milliseconds: shop.shop_deadline_datetime.time })
  } else {
    dt = dt.minus({ days: daysBefore })
    const deadlineTime = DateTime.fromMillis(shop.shop_deadline_datetime.time, { zone: DEFAULT_TIME_ZONE })
    if (!deadlineTime.isValid) {
      return null
    }
    dt = dt.set({
      hour: deadlineTime.hour,
      minute: deadlineTime.minute,
    })
  }
  return dt.toMillis()
}

/** 実際に使う注文期限。主催者の指定があれば、お店の設定から出した期限と早い方 */
export function resolveEventDeadlineMillis(shopDeadlineMillis: number, organizerDeadlineMillis?: number): number {
  return organizerDeadlineMillis != null ? Math.min(shopDeadlineMillis, organizerDeadlineMillis) : shopDeadlineMillis
}

/**
 * 開催開始日時と店舗の締切ルールから、お店の設定上の期限（`event_shop_deadline_datetime`）と
 * 実際に使う期限（`event_deadline_datetime`）を更新する。主催者の指定（`event_organizer_deadline_datetime`）は消さない。
 * 承認後は呼ばない（承認時の期限で固定するため。呼び出し側で下書きに限る）。
 */
export function updateEventDeadlineFromShop(
  event: EventDeadlineWritable,
  shop: Pick<PartnerShop, 'shop_deadline_datetime'>,
): void {
  const shopDeadline = computeShopDeadlineMillis(event.event_start_datetime, shop)
  if (shopDeadline == null) {
    return
  }
  event.event_shop_deadline_datetime = shopDeadline
  event.event_deadline_datetime = resolveEventDeadlineMillis(shopDeadline, event.event_organizer_deadline_datetime)
}

/** 主催者が注文期限を指定しているか（お店の期限より早いときだけ指定として扱う） */
export function isOrganizerDeadlineApplied(event: {
  event_deadline_datetime: number
  event_shop_deadline_datetime?: number
  event_organizer_deadline_datetime?: number
}): boolean {
  const { event_organizer_deadline_datetime: organizer, event_shop_deadline_datetime: shop } = event
  return organizer != null && shop != null && organizer < shop && event.event_deadline_datetime === organizer
}

/**
 * 主催者が指定できる注文期限の下限（この時刻より後だけ選べる）。
 * 予約申請からお店の承認期限（{@link SHOP_RESERVATION_APPROVAL_DEADLINE_DAYS} 日）が過ぎるまでは注文を締め切れない。
 */
export function getOrganizerDeadlineExclusiveMin(applyAtMillis: number): number {
  return applyAtMillis + SHOP_RESERVATION_APPROVAL_DEADLINE_DAYS * ONE_DAY_MILLIS
}

/**
 * 主催者が注文期限として指定できるか。
 * - {@link ORGANIZER_DEADLINE_STEP_MINUTES} 分刻み
 * - お店の設定から出した期限より前（早める方向だけ）
 * - 予約申請時刻 + お店の承認期限より後
 */
export function isOrganizerDeadlineSelectable(
  deadlineMillis: number,
  shopDeadlineMillis: number,
  applyAtMillis: number,
): boolean {
  if (!Number.isFinite(deadlineMillis) || deadlineMillis % ORGANIZER_DEADLINE_STEP_MILLIS !== 0) {
    return false
  }
  return getOrganizerDeadlineExclusiveMin(applyAtMillis) < deadlineMillis && deadlineMillis < shopDeadlineMillis
}

/** 主催者が指定できる注文期限の選択肢（昇順） */
export function getOrganizerDeadlineOptions(shopDeadlineMillis: number, applyAtMillis: number): number[] {
  const min = getOrganizerDeadlineExclusiveMin(applyAtMillis)
  const options: number[] = []
  const first = (Math.floor(min / ORGANIZER_DEADLINE_STEP_MILLIS) + 1) * ORGANIZER_DEADLINE_STEP_MILLIS
  for (let t = first; t < shopDeadlineMillis; t += ORGANIZER_DEADLINE_STEP_MILLIS) {
    options.push(t)
  }
  return options
}
