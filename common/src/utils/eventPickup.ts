import { PICKUP_STEP_MILLIS, PICKUP_WINDOW_MILLIS } from '../constants/eventPickup.js'
import type { ShopTimeSource } from '../schemas/shopHours.js'
import {
  DEFAULT_TIME_ZONE,
  getDayOfWeek,
  getShopOpenRangesOnDay,
  getStartOfDay,
  isTimeRangeOverlappingShopTime,
  type ShopOpenRange,
} from './datetime.js'

/**
 * イベント開始時刻から既定の受取枠（開始 30 分前〜開始時刻）を返す。
 * 店舗の営業判定は、主催者が受取時刻を指定していても、この既定の受取枠で行う（#1534 / #1427）。
 */
export function getPickupWindowFromEventStart(eventStartMillis: number): ShopOpenRange {
  return { start: eventStartMillis - PICKUP_WINDOW_MILLIS, end: eventStartMillis }
}

/**
 * 受取枠が店舗の営業時間に少しでも重なるか。
 * 店舗選択画面・下書きの自動解除・保存前チェック・予約申請チェックで共通に使う（#1534）。
 */
export function isPickupWindowInShopTime(eventStartMillis: number, shop: EventPickupShopTimeSource): boolean {
  const window = getPickupWindowFromEventStart(eventStartMillis)
  return isTimeRangeOverlappingShopTime(window.start, window.end, shop)
}

/**
 * 開始日時と同じ日に、受取枠が営業時間に重なる開始時刻の範囲を返す（営業時間外の店舗に「この開始時刻なら注文できる」と案内する用）。
 * 営業 open.start〜open.end の枠に対し、開始時刻 open.start〜open.end + 受取枠 の範囲。重なる範囲はまとめる。定休日なら空配列。
 */
export function getOrderableEventStartRangesOnDay(
  eventStartMillis: number,
  shop: EventPickupShopTimeSource,
): ShopOpenRange[] {
  const ranges = getShopOpenRangesOnDay(eventStartMillis, shop)
    .map((open) => ({ start: open.start, end: open.end + PICKUP_WINDOW_MILLIS }))
    .sort((a, b) => a.start - b.start)
  const merged: ShopOpenRange[] = []
  for (const range of ranges) {
    const last = merged[merged.length - 1]
    if (last != null && range.start <= last.end) {
      last.end = Math.max(last.end, range.end)
    } else {
      merged.push({ ...range })
    }
  }
  return merged
}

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

export type EventPickupShopTimeSource = ShopTimeSource

/** 主催者が受取時刻を指定しているか */
export function isEventPickupEndSpecified(event: EventPickupSource): boolean {
  return event.event_pickup_end_datetime != null
}

/** 実際に使う受取時刻（受取枠の終わり）。未指定のイベントは開始時刻 */
export function getEventPickupEndDatetime(event: EventPickupSource): number {
  return event.event_pickup_end_datetime ?? event.event_start_datetime
}

/** 実際に使う受取枠の始まり（受取時刻の {@link PICKUP_WINDOW_MILLIS} 前） */
export function getEventPickupStartDatetime(event: EventPickupSource): number {
  return getEventPickupEndDatetime(event) - PICKUP_WINDOW_MILLIS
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
  const ranges = [{ min: dayStart + shopTime.time_start, max: dayStart + shopTime.time_end + PICKUP_WINDOW_MILLIS }]
  if (shopTime.time_start2 != null && shopTime.time_end2 != null) {
    ranges.push({
      min: dayStart + shopTime.time_start2,
      max: dayStart + shopTime.time_end2 + PICKUP_WINDOW_MILLIS,
    })
  }
  return ranges
}

/**
 * 主催者が受取時刻として指定できるか。
 * - {@link PICKUP_STEP_MILLIS} 刻み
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
  if (!Number.isFinite(pickupEndMillis) || pickupEndMillis % PICKUP_STEP_MILLIS !== 0) {
    return false
  }
  if (pickupEndMillis > event.event_end_datetime) {
    return false
  }
  if (pickupEndMillis - PICKUP_WINDOW_MILLIS <= event.event_deadline_datetime) {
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
  for (let t = Math.ceil(from / PICKUP_STEP_MILLIS) * PICKUP_STEP_MILLIS; t <= to; t += PICKUP_STEP_MILLIS) {
    if (isEventPickupEndSelectable(t, event, shop, zone)) {
      options.push(t)
    }
  }
  return options
}
