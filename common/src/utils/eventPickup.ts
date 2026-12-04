import type { PartnerShop } from '../schemas/PartnerShop.js'
import { EVENT_PICKUP_STEP_MILLIS, EVENT_PICKUP_WINDOW_MILLIS } from '../constants/eventPickup.js'
import { DEFAULT_TIME_ZONE, getDayOfWeek, getStartOfDay } from './datetime.js'

/** 受取時刻の算出に使うイベントの項目 */
export type EventPickupSource = {
  event_start_datetime: number
  /** 主催者が指定した受取時刻（受取枠の終わり）。未指定ならイベント開始時刻を使う */
  event_pickup_end_datetime?: number
}

/** 受取時刻の選べる範囲の算出に使うイベントの項目 */
export type EventPickupRangeSource = EventPickupSource & {
  event_end_datetime: number
  event_deadline_datetime: number
}

export type EventPickupShopTimeSource = Pick<PartnerShop, 'shop_time'>

/** 主催者が受取時刻を指定しているか */
export function isEventPickupEndSpecified(event: EventPickupSource): boolean {
  return event.event_pickup_end_datetime != null
}

/** 実際に使う受取時刻（受取枠の終わり）。未指定のイベントは開始時刻 */
export function getEventPickupEndDatetime(event: EventPickupSource): number {
  return event.event_pickup_end_datetime ?? event.event_start_datetime
}

/** 実際に使う受取枠の始まり（受取時刻の {@link EVENT_PICKUP_WINDOW_MILLIS} 前） */
export function getEventPickupStartDatetime(event: EventPickupSource): number {
  return getEventPickupEndDatetime(event) - EVENT_PICKUP_WINDOW_MILLIS
}

/**
 * 受取時刻がお店の営業時間に重なる範囲（両端を含む）。
 * 受取枠が営業時間に少しでも重なればよいので、営業開始〜営業終了 + 受取枠の長さ。
 * 営業時間が 1 日 2 枠あるお店は 2 つの範囲を返す（枠の間は含めない）。
 * 営業日はイベント開始日の曜日で判定する。
 */
export function getShopPickupEndRanges(
  eventStartMillis: number,
  shop: EventPickupShopTimeSource,
  zone = DEFAULT_TIME_ZONE,
): { min: number; max: number }[] {
  const dayOfWeek = getDayOfWeek(eventStartMillis, zone)
  const shopTime = shop.shop_time[dayOfWeek]
  if (shopTime == null || !shopTime.is_open) {
    return []
  }
  const dayStart = getStartOfDay(eventStartMillis, zone)
  const ranges = [
    { min: dayStart + shopTime.time_start, max: dayStart + shopTime.time_end + EVENT_PICKUP_WINDOW_MILLIS },
  ]
  if (shopTime.time_start2 != null && shopTime.time_end2 != null) {
    ranges.push({
      min: dayStart + shopTime.time_start2,
      max: dayStart + shopTime.time_end2 + EVENT_PICKUP_WINDOW_MILLIS,
    })
  }
  return ranges
}

/**
 * 主催者が受取時刻として指定できるか。
 * - {@link EVENT_PICKUP_STEP_MILLIS} 刻み
 * - 受取枠がお店の営業時間に重なる（{@link getShopPickupEndRanges}）
 * - イベント終了時刻以前
 * - 受取枠の始まりが注文期限より後
 */
export function isEventPickupEndSelectable(
  pickupEndMillis: number,
  event: EventPickupRangeSource,
  shop: EventPickupShopTimeSource,
  zone = DEFAULT_TIME_ZONE,
): boolean {
  if (!Number.isFinite(pickupEndMillis) || pickupEndMillis % EVENT_PICKUP_STEP_MILLIS !== 0) {
    return false
  }
  if (pickupEndMillis > event.event_end_datetime) {
    return false
  }
  if (pickupEndMillis - EVENT_PICKUP_WINDOW_MILLIS <= event.event_deadline_datetime) {
    return false
  }
  return getShopPickupEndRanges(event.event_start_datetime, shop, zone).some(
    (range) => range.min <= pickupEndMillis && pickupEndMillis <= range.max,
  )
}

/** 受取時刻の選択肢（{@link isEventPickupEndSelectable} を満たす時刻の昇順） */
export function getEventPickupEndOptions(
  event: EventPickupRangeSource,
  shop: EventPickupShopTimeSource,
  zone = DEFAULT_TIME_ZONE,
): number[] {
  const ranges = getShopPickupEndRanges(event.event_start_datetime, shop, zone)
  if (ranges.length === 0) {
    return []
  }
  const from = Math.min(...ranges.map((r) => r.min))
  const to = Math.max(...ranges.map((r) => r.max))
  const options: number[] = []
  for (
    let t = Math.ceil(from / EVENT_PICKUP_STEP_MILLIS) * EVENT_PICKUP_STEP_MILLIS;
    t <= to;
    t += EVENT_PICKUP_STEP_MILLIS
  ) {
    if (isEventPickupEndSelectable(t, event, shop, zone)) {
      options.push(t)
    }
  }
  return options
}
