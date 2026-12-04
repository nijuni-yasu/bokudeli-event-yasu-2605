import { PICKUP_WINDOW_MILLIS } from '../constants/eventPickup.js'
import type { PartnerShop } from '../schemas/PartnerShop.js'
import { getShopOpenRangesOnDay, isTimeRangeOverlappingShopTime, type ShopOpenRange } from './datetime.js'

/**
 * イベント開始時刻から受取枠（開始 30 分前〜開始時刻）を返す。
 * 主催者による受取時刻の指定（#1427）が入るまでは、受取時刻 = 開始時刻として扱う。
 */
export function getPickupWindowFromEventStart(eventStartMillis: number): ShopOpenRange {
  return { start: eventStartMillis - PICKUP_WINDOW_MILLIS, end: eventStartMillis }
}

/**
 * 受取枠が店舗の営業時間に少しでも重なるか。
 * 店舗選択画面・下書きの自動解除・保存前チェック・予約申請チェックで共通に使う（#1534）。
 */
export function isPickupWindowInShopTime(eventStartMillis: number, shop: PartnerShop): boolean {
  const window = getPickupWindowFromEventStart(eventStartMillis)
  return isTimeRangeOverlappingShopTime(window.start, window.end, shop)
}

/**
 * 開始日時と同じ日に、受取枠が営業時間に重なる開始時刻の範囲を返す（営業時間外の店舗に「この開始時刻なら注文できる」と案内する用）。
 * 営業 open.start〜open.end の枠に対し、開始時刻 open.start〜open.end + 受取枠 の範囲。重なる範囲はまとめる。定休日なら空配列。
 */
export function getOrderableEventStartRangesOnDay(eventStartMillis: number, shop: PartnerShop): ShopOpenRange[] {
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
