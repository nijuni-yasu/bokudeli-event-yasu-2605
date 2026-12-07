import { z } from 'zod'
import { TimestampSchema, EpochMillisSchema } from './firebase/index.js'
import {
  DayHoursAppSchema,
  DayHoursDbSchema,
  DEFAULT_ORDER_DEADLINE,
  DEFAULT_RANGE_MIN_ORDERS,
  DEFAULT_WEEKLY_HOURS_DB,
  OrderDeadlineSchema,
  RangeMinOrdersSchema,
  type DayHours,
  type OrderDeadline,
  type RangeMinOrders,
} from './shopHours.js'

/** 業態の種別。ドキュメント ID も同じ値。並び順は表示順（デリバリー → テイクアウト → イートイン） */
export const SERVICE_FORMAT_VALUES = ['delivery', 'takeout', 'eatin'] as const
export type ServiceFormatType = (typeof SERVICE_FORMAT_VALUES)[number]
export const ServiceFormatTypeSchema = z.enum(SERVICE_FORMAT_VALUES)
/** 業態の種類の表示順（{@link SERVICE_FORMAT_VALUES} の並び） */
export const serviceFormatOrder = (type: ServiceFormatType): number => SERVICE_FORMAT_VALUES.indexOf(type)

/** イートインの 1 つの部に割り当てるメニューリストの上限 */
export const SERVICE_FORMAT_MENU_LISTS_PER_PART_MAX = 20
/** 注文期限の「何日前」の上限 */
export const SERVICE_FORMAT_DAYS_BEFORE_MAX = 14
export const SERVICE_FORMAT_MAX_QUANTITY_MAX = 100

/** イートインの部ごとのメニューリスト */
export type MenuListIdsByPart = { part1: string[]; part2: string[] }

const MenuListIdsSchema = z
  .array(z.string().nonempty())
  .max(SERVICE_FORMAT_MENU_LISTS_PER_PART_MAX)
  .refine((ids) => new Set(ids).size === ids.length, { message: 'menu list ids must be unique' })

export const MenuListIdsByPartSchema = z.object({
  part1: MenuListIdsSchema,
  part2: MenuListIdsSchema,
})

/** 業態の保存に失敗する理由（03 §4.2.3・§5.6） */
export type ServiceFormatContentError =
  | 'hours_order'
  | 'no_open_day'
  | 'menu_list_required'
  | 'part2_menu_list_required'
  | 'field_not_allowed'
  | 'days_before'

/** 業態の中身（店舗・作成日時を除く）。種類に合わない項目は undefined */
export type ServiceFormatContent = {
  service_format_id: ServiceFormatType
  is_accepting: boolean
  hours: DayHours[]
  order_deadline: OrderDeadline
  max_quantity_per_order?: number
  /** デリバリー・テイクアウトのメニューリスト */
  menu_list_id?: string
  /** イートインの部ごとのメニューリスト */
  menu_list_ids_by_part?: MenuListIdsByPart
  /** デリバリーの配達距離ごとの最小注文数 */
  range_min_orders?: RangeMinOrders
}

/** 第2部の時間がある曜日があるか（営業する曜日だけ見る） */
export const hasPart2Hours = (hours: readonly DayHours[]): boolean =>
  hours.some((day) => day.is_open && day.time_start2 != null && day.time_end2 != null)

/**
 * 曜日ごとの営業時間に不備が無いか（03 §4.2.3）。営業しない曜日は見ない。
 * - 各部は終了が開始より後
 * - 第2部は開始・終了の両方があるか、両方無い
 * - 第2部は第1部の終了以降に始まる（端が接するのは可）
 */
export const isDayHoursValid = (day: DayHours): boolean => {
  if (!day.is_open) {
    return true
  }
  if (day.time_end <= day.time_start) {
    return false
  }
  if ((day.time_start2 == null) !== (day.time_end2 == null)) {
    return false
  }
  if (day.time_start2 == null || day.time_end2 == null) {
    return true
  }
  return day.time_end <= day.time_start2 && day.time_start2 < day.time_end2
}

/** 業態の中身の不備（03 §4.2.3・§5.6）。問題が無ければ null */
export const findServiceFormatContentError = (content: ServiceFormatContent): ServiceFormatContentError | null => {
  const type = content.service_format_id
  if (
    (type !== 'delivery' && content.range_min_orders != null) ||
    (type === 'eatin' && content.menu_list_id != null) ||
    (type !== 'eatin' && content.menu_list_ids_by_part != null)
  ) {
    return 'field_not_allowed'
  }
  if (content.order_deadline.days_before > SERVICE_FORMAT_DAYS_BEFORE_MAX) {
    return 'days_before'
  }
  if (!content.hours.every(isDayHoursValid)) {
    return 'hours_order'
  }
  // 受け付けないときは設定値を残すだけなので、必須項目を求めない
  if (!content.is_accepting) {
    return null
  }
  if (!content.hours.some((day) => day.is_open)) {
    return 'no_open_day'
  }
  if (type === 'eatin') {
    const lists = content.menu_list_ids_by_part ?? { part1: [], part2: [] }
    if (lists.part1.length === 0) {
      return 'menu_list_required'
    }
    if (hasPart2Hours(content.hours) && lists.part2.length === 0) {
      return 'part2_menu_list_required'
    }
    return null
  }
  return content.menu_list_id == null ? 'menu_list_required' : null
}

/** 業態で使うメニューリストの ID（重複なし） */
export const getServiceFormatMenuListIds = (
  content: Pick<ServiceFormatContent, 'menu_list_id' | 'menu_list_ids_by_part'>,
): string[] => {
  const ids = [
    ...(content.menu_list_id != null ? [content.menu_list_id] : []),
    ...(content.menu_list_ids_by_part?.part1 ?? []),
    ...(content.menu_list_ids_by_part?.part2 ?? []),
  ]
  return [...new Set(ids)]
}

const PartnerServiceFormatDbSchema = z.object({
  partner_id: z.string().nonempty(),
  shop_id: z.string().nonempty(),
  service_format: ServiceFormatTypeSchema,
  is_accepting: z.boolean(),
  hours: z.array(DayHoursDbSchema).length(7),
  order_deadline: OrderDeadlineSchema,
  max_quantity_per_order: z.number().int().min(1).max(SERVICE_FORMAT_MAX_QUANTITY_MAX).optional(),
  menu_list_id: z.string().nonempty().optional(),
  menu_list_ids_by_part: MenuListIdsByPartSchema.optional(),
  range_min_orders: RangeMinOrdersSchema.optional(),
  created_at: TimestampSchema,
  updated_at: TimestampSchema,
})

const PartnerServiceFormatAppSchema = z.object({
  partner_id: z.string().nonempty(),
  shop_id: z.string().nonempty(),
  is_accepting: z.boolean().default(false),
  hours: z.array(DayHoursAppSchema).length(7).default(DEFAULT_WEEKLY_HOURS_DB),
  order_deadline: OrderDeadlineSchema.default(DEFAULT_ORDER_DEADLINE),
  max_quantity_per_order: z.number().int().min(1).max(SERVICE_FORMAT_MAX_QUANTITY_MAX).optional(),
  menu_list_id: z.string().nonempty().optional(),
  menu_list_ids_by_part: MenuListIdsByPartSchema.optional(),
  range_min_orders: RangeMinOrdersSchema.optional(),
  created_at: EpochMillisSchema.optional(),
  updated_at: EpochMillisSchema.optional(),
})

/** DB・Callable 入力の営業時間（`HH:mm`。第2部なしは ''） */
export type DayHoursSource = {
  is_open: boolean
  time_start: string
  time_end: string
  time_start2: string
  time_end2: string
}

/** コンストラクタに渡す元データ。営業時間は DB と同じ `HH:mm` で渡す */
export type PartnerServiceFormatSource = Partial<Omit<ServiceFormatContent, 'service_format_id' | 'hours'>> & {
  hours?: DayHoursSource[]
  created_at?: number
  updated_at?: number
}

/** アプリの営業時間（ミリ秒）を DB・Callable 入力の `HH:mm` に変える */
export const toDayHoursSource = (hours: readonly DayHours[]): DayHoursSource[] =>
  hours.map((day) => DayHoursDbSchema.parse(day))

const nowMillis = () => Date.now()

const convertToDb = (format: PartnerServiceFormat) => {
  const type = format.service_format_id
  return {
    partner_id: format.partner_id,
    shop_id: format.shop_id,
    // 種類をフィールドにも持たせ、collectionGroup で読んだときに ID を見ずに判別できるようにする
    service_format: type,
    is_accepting: format.is_accepting,
    hours: format.hours,
    order_deadline: format.order_deadline,
    ...(format.max_quantity_per_order != null ? { max_quantity_per_order: format.max_quantity_per_order } : {}),
    ...(type !== 'eatin' && format.menu_list_id != null ? { menu_list_id: format.menu_list_id } : {}),
    ...(type === 'eatin' ? { menu_list_ids_by_part: format.menu_list_ids_by_part ?? { part1: [], part2: [] } } : {}),
    ...(type === 'delivery' ? { range_min_orders: format.range_min_orders ?? DEFAULT_RANGE_MIN_ORDERS } : {}),
    created_at: EpochMillisSchema.default(nowMillis()).parse(format.created_at),
    updated_at: nowMillis(),
  }
}

/**
 * 店舗の業態（`partners/{partnerId}/shops/{shopId}/service_formats/{delivery|takeout|eatin}`）。
 * 店舗ごとに種類ごとに 1 つ。保存は Callable（upsertServiceFormat）経由のみ。
 * 仕様: documents/04_飲食店向け/03_複数店舗・複数メニューリスト.md §4.2.3・§5.1.2・§5.6
 */
export class PartnerServiceFormat implements ServiceFormatContent {
  readonly id: ServiceFormatType
  readonly service_format_id: ServiceFormatType
  readonly partner_id: string
  readonly shop_id: string
  is_accepting!: boolean
  hours!: DayHours[]
  order_deadline!: OrderDeadline
  max_quantity_per_order?: number
  menu_list_id?: string
  menu_list_ids_by_part?: MenuListIdsByPart
  range_min_orders?: RangeMinOrders
  created_at: number
  updated_at: number

  constructor(
    partner_id: string,
    shop_id: string,
    service_format_id: ServiceFormatType,
    src: PartnerServiceFormatSource,
  ) {
    Object.assign(this, PartnerServiceFormatAppSchema.parse({ ...src, partner_id, shop_id }))
    this.partner_id = partner_id
    this.shop_id = shop_id
    this.id = service_format_id
    this.service_format_id = service_format_id
    // 種類に合わない項目は読み込まない。足りない項目は種類の既定値で埋める
    if (service_format_id === 'eatin') {
      this.menu_list_id = undefined
      this.menu_list_ids_by_part ??= { part1: [], part2: [] }
    } else {
      this.menu_list_ids_by_part = undefined
    }
    if (service_format_id === 'delivery') {
      this.range_min_orders ??= DEFAULT_RANGE_MIN_ORDERS
    } else {
      this.range_min_orders = undefined
    }
    this.created_at = EpochMillisSchema.default(nowMillis()).parse(src.created_at)
    this.updated_at = EpochMillisSchema.default(nowMillis()).parse(src.updated_at)
  }

  isValidForDatabase(): boolean {
    return (
      findServiceFormatContentError(this) == null && PartnerServiceFormatDbSchema.safeParse(convertToDb(this)).success
    )
  }

  toFirestore(): z.infer<typeof PartnerServiceFormatDbSchema> {
    if (findServiceFormatContentError(this) != null) {
      throw new Error('invalid service format')
    }
    return PartnerServiceFormatDbSchema.parse(convertToDb(this))
  }
}
