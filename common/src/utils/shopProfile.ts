import type { ShopDeadlineSource, ShopTimeSource } from '../schemas/shopHours.js'
import type { RangeMinOrdersSource } from './partnerShopDeliverable.js'
import { DateTime } from 'luxon'
import { convertToTimeString, getDayOfWeek } from './datetime.js'

/** 店舗ページで曜日を並べる順（月曜はじまり）。値は shop_time の添字（0: 日曜〜6: 土曜） */
export const SHOP_WEEK_DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const

/** shop_time の時刻（0:00 からのミリ秒）を H:mm にする */
const formatTimeOfDay = (millisFromMidnight: number): string => convertToTimeString(millisFromMidnight, 'UTC')

const MILLIS_PER_DAY = 24 * 60 * 60 * 1000

/** 閉店時刻を H:mm にする。24:00 以降は 0:00 に戻さず 24:00 のように書く */
const formatClosingTime = (millisFromMidnight: number): string => {
  if (millisFromMidnight < MILLIS_PER_DAY) {
    return formatTimeOfDay(millisFromMidnight)
  }
  const totalMinutes = Math.round(millisFromMidnight / 60000)
  return `${Math.floor(totalMinutes / 60)}:${String(totalMinutes % 60).padStart(2, '0')}`
}

/** 営業時間帯（0:00 からのミリ秒）。日をまたぐ閉店は end が 24 時間を超える */
export type ShopOpenSlot = { start: number; end: number }

export type ShopWeeklyHours = {
  /** 曜日（0: 日曜〜6: 土曜） */
  dayOfWeek: number
  /** 営業時間帯（例: 11:00〜14:00）。定休日なら空配列 */
  ranges: string[]
  /** ranges と同じ営業時間帯の数値（タイムライン表示用）。定休日なら空配列 */
  slots: ShopOpenSlot[]
}

const toSlot = (start: number, end: number): ShopOpenSlot => ({
  start,
  end: end <= start ? end + MILLIS_PER_DAY : end,
})

/**
 * 店舗ページ向けに、曜日ごとの営業時間を月曜はじまりで返す（#963）。
 * 1 日 2 枠まで。2 枠目は両端がそろっているときだけ返す（{@link getShopOpenRangesOnDay} と同じ扱い）。
 */
export function getShopWeeklyHours(shop: ShopTimeSource): ShopWeeklyHours[] {
  return SHOP_WEEK_DISPLAY_ORDER.map((dayOfWeek) => {
    const time = shop.shop_time[dayOfWeek]
    if (time == null || !time.is_open) {
      return { dayOfWeek, ranges: [], slots: [] }
    }
    const ranges = [`${formatTimeOfDay(time.time_start)}〜${formatClosingTime(time.time_end)}`]
    const slots = [toSlot(time.time_start, time.time_end)]
    if (time.time_start2 != null && time.time_end2 != null) {
      ranges.push(`${formatTimeOfDay(time.time_start2)}〜${formatClosingTime(time.time_end2)}`)
      slots.push(toSlot(time.time_start2, time.time_end2))
    }
    return { dayOfWeek, ranges, slots }
  })
}

const MILLIS_PER_HOUR = 60 * 60 * 1000

/** 営業日が 1 日も無いときのタイムラインの表示範囲（時） */
const DEFAULT_TIMELINE_HOURS = { startHour: 10, endHour: 22 } as const

/**
 * 営業時間のタイムラインに出す範囲を、全曜日の最も早い開店〜最も遅い閉店で返す（開店は切り捨て・閉店は切り上げの時単位）。
 * 営業日が無いときは 10〜22 時。
 */
export function getShopHoursTimelineRange(weeklyHours: readonly ShopWeeklyHours[]): {
  startHour: number
  endHour: number
} {
  const slots = weeklyHours.flatMap((day) => day.slots)
  if (slots.length === 0) {
    return { ...DEFAULT_TIMELINE_HOURS }
  }
  const startHour = Math.floor(Math.min(...slots.map((s) => s.start)) / MILLIS_PER_HOUR)
  const endHour = Math.ceil(Math.max(...slots.map((s) => s.end)) / MILLIS_PER_HOUR)
  return { startHour, endHour: Math.max(endHour, startHour + 1) }
}

/** 日本時間の今日の曜日（0: 日曜〜6: 土曜）。店舗ページで今日の営業時間を目立たせるのに使う */
export function getTodayDayOfWeek(): number {
  return getDayOfWeek(DateTime.now().toMillis())
}

export type ShopDeliveryRange = {
  /** この距離（km）まで */
  range: number
  /** 注文の目安（個以上） */
  min_orders: number
}

/** 店舗ページ向けに、距離ごとの注文の目安を距離の近い順で返す。最後の要素の range が配達エリアの上限（#963） */
export function getShopDeliveryRanges(rangeMinOrders: RangeMinOrdersSource): ShopDeliveryRange[] {
  return rangeMinOrders
    .flatMap((o) => (o.range != null && o.min_orders != null ? [{ range: o.range, min_orders: o.min_orders }] : []))
    .sort((a, b) => a.range - b.range)
}

export type ShopDeadlineRule =
  /** 開催当日、開始時刻の hours 時間 minutes 分前まで */
  | { kind: 'same_day'; hours: number; minutes: number }
  /** 開催日の days 日前の time（H:mm）まで */
  | { kind: 'days_before'; days: number; time: string }

/**
 * 店舗の注文期限の設定を、開催日時に依存しない形で返す（#963）。
 * 締切の計算は {@link updateEventDeadlineFromShop} と同じ解釈（当日は開始時刻からの時間、前日以前は日本時間の時刻）。
 */
export function getShopDeadlineRule(shop: ShopDeadlineSource): ShopDeadlineRule {
  const { days_before, time } = shop.shop_deadline_datetime
  if (days_before === 0) {
    const totalMinutes = Math.round(time / 60000)
    return { kind: 'same_day', hours: Math.floor(totalMinutes / 60), minutes: totalMinutes % 60 }
  }
  return { kind: 'days_before', days: days_before, time: convertToTimeString(time) }
}
