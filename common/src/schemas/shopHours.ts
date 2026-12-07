import { z } from 'zod'
import { convertToTimeString } from '../utils/datetime.js'

// 業態の営業時間（`PartnerServiceFormat.hours`）の形。旧店舗の `shop_time`（v2.18 で業態へ移し、スキーマから外した）と同じ。
// DB には `HH:mm` の文字列、アプリでは 0 時からのミリ秒で持つ（旧来の店舗の仕様を踏襲）。

/** アプリのミリ秒 → DB の `HH:mm`。null は '' */
export const TimeStringSchema = z
  .number()
  .nullable()
  .transform((val) => (val == null ? '' : convertToTimeString(val, 'UTC')))

/** DB の `HH:mm` → アプリのミリ秒。'' や不正な値は null */
export const StringTimeSchema = z.string().transform((val) => {
  const [hour, minute] = val.split(':').map((s) => Number(s))
  if (isNaN(hour) || isNaN(minute)) {
    return null
  }
  return hour * 60 * 60 * 1000 + minute * 60 * 1000
})

/** 曜日ごとの営業時間（DB）。第1部は必須、第2部は '' で無し */
export const DayHoursDbSchema = z.object({
  is_open: z.boolean(),
  time_start: TimeStringSchema.pipe(z.string().nonempty()),
  time_end: TimeStringSchema.pipe(z.string().nonempty()),
  time_start2: TimeStringSchema.pipe(z.string()),
  time_end2: TimeStringSchema.pipe(z.string()),
})

/** 曜日ごとの営業時間（アプリ） */
export const DayHoursAppSchema = z.object({
  is_open: z.boolean(),
  time_start: StringTimeSchema.pipe(z.number()),
  time_end: StringTimeSchema.pipe(z.number()),
  time_start2: StringTimeSchema,
  time_end2: StringTimeSchema,
})

export type DayHours = {
  is_open: boolean
  /** 第1部の開始（0 時からのミリ秒） */
  time_start: number
  /** 第1部の終了（0 時からのミリ秒） */
  time_end: number
  /** 第2部の開始。無ければ null */
  time_start2: number | null
  /** 第2部の終了。無ければ null */
  time_end2: number | null
}

/**
 * 曜日ごとの営業時間を受け取る判定（{@link ../utils/datetime.ts} 等）に渡す形。
 * 旧店舗の `shop_time` と同じ名前で、業態の営業時間は `{ shop_time: format.hours }` として渡す
 */
export type ShopTimeSource = { shop_time: readonly DayHours[] }

/** 注文期限を受け取る判定に渡す形。業態の注文期限は `{ shop_deadline_datetime: format.order_deadline }` として渡す */
export type ShopDeadlineSource = { shop_deadline_datetime: OrderDeadline }

/** 0 日曜 … 6 土曜の 7 日分。初期値は毎日 6:00〜23:00 */
export const DEFAULT_WEEKLY_HOURS_DB = Array(7).fill({
  is_open: true,
  // タイムゾーンに関係ないローカルタイム
  time_start: '06:00',
  time_end: '23:00',
  time_start2: '',
  time_end2: '',
})

/** 注文期限（旧店舗の `shop_deadline_datetime` と同じ形） */
export const OrderDeadlineSchema = z.object({
  days_before: z.number().int().nonnegative(),
  time: z.number().int(),
})
export type OrderDeadline = z.infer<typeof OrderDeadlineSchema>
export const DEFAULT_ORDER_DEADLINE: OrderDeadline = { days_before: 1, time: 53100000 }

/** 配達距離ごとの最小注文数（旧店舗の `shop_range_min_orders` と同じ形） */
export const RangeMinOrdersSchema = z.array(
  z.object({
    // 本当は nullable にはしたくないが、初期実装を踏襲
    range: z.number().positive().nullable(),
    min_orders: z.number().int().positive().nullable(),
  }),
)
export type RangeMinOrders = { range: number; min_orders: number }[]
export const DEFAULT_RANGE_MIN_ORDERS = [
  { range: 2, min_orders: 4 },
  { range: 5, min_orders: 6 },
  { range: 10, min_orders: 8 },
]
