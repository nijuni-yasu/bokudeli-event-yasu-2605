import { z } from 'zod'
import { TimestampSchema, EpochMillisSchema } from './firebase/index.js'

/** 業態の種別。並び順は表示順（デリバリー → テイクアウト → イートイン） */
export const SERVICE_FORMAT_VALUES = ['delivery', 'takeout', 'eatin'] as const
export type ServiceFormatType = (typeof SERVICE_FORMAT_VALUES)[number]

export const SERVICE_FORMAT_NAME_MAX = 80
export const SERVICE_FORMAT_MENU_LISTS_MAX = 20
export const SERVICE_FORMAT_DAYS_BEFORE_MAX = 14
export const SERVICE_FORMAT_MINUTES_BEFORE_MAX = 10080
export const SERVICE_FORMAT_MAX_QUANTITY_MAX = 100
/** 1 店舗あたりの業態数の上限（重複検査を全件読みで行うため。03 §5.4） */
export const SERVICE_FORMATS_PER_SHOP_MAX = 30

/** `HH:mm`（00:00〜23:59）。`24:00` は不可 */
export const ServiceFormatTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)

const WeekdaysSchema = z
  .array(z.number().int().min(0).max(6))
  .min(1)
  .max(7)
  .refine((days) => new Set(days).size === days.length, { message: 'weekdays must be unique' })

const MenuListIdsSchema = z
  .array(z.string().nonempty())
  .min(1)
  .max(SERVICE_FORMAT_MENU_LISTS_MAX)
  .refine((ids) => new Set(ids).size === ids.length, { message: 'menu_list_ids must be unique' })

/**
 * 注文期限
 * - デリバリー: 開催日の何日前の何時（days_before は 0〜14）
 * - テイクアウト・イートイン: 提供開始の何分前（1〜10080）
 */
export const ServiceFormatOrderDeadlineSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('days_before'),
    days_before: z.number().int().min(0).max(SERVICE_FORMAT_DAYS_BEFORE_MAX),
    time: ServiceFormatTimeSchema,
  }),
  z.object({
    kind: z.literal('minutes_before'),
    minutes_before: z.number().int().min(1).max(SERVICE_FORMAT_MINUTES_BEFORE_MAX),
  }),
])
export type ServiceFormatOrderDeadline = z.infer<typeof ServiceFormatOrderDeadlineSchema>

/** 業態の中身（ID・店舗・時刻を除く）。保存 API の入力とドキュメントで共通 */
export const ServiceFormatContentSchema = z.object({
  name: z.string().trim().min(1).max(SERVICE_FORMAT_NAME_MAX),
  service_format: z.enum(SERVICE_FORMAT_VALUES),
  weekdays: WeekdaysSchema,
  time_start: ServiceFormatTimeSchema,
  time_end: ServiceFormatTimeSchema,
  menu_list_ids: MenuListIdsSchema,
  order_deadline: ServiceFormatOrderDeadlineSchema,
  max_quantity_per_order: z.number().int().min(1).max(SERVICE_FORMAT_MAX_QUANTITY_MAX).optional(),
  delivery_provider: z.literal('shop').optional(),
})
export type ServiceFormatContent = z.infer<typeof ServiceFormatContentSchema>

/** 種別に合わない組み合わせの理由。問題が無ければ null（03 §5.6） */
export const findServiceFormatCombinationError = (
  content: Pick<ServiceFormatContent, 'service_format' | 'time_start' | 'time_end' | 'order_deadline'> & {
    delivery_provider?: 'shop'
  },
): 'time_order' | 'deadline_kind' | 'delivery_provider' | null => {
  if (content.time_end <= content.time_start) {
    return 'time_order'
  }
  const isDelivery = content.service_format === 'delivery'
  if (isDelivery !== (content.order_deadline.kind === 'days_before')) {
    return 'deadline_kind'
  }
  if (!isDelivery && content.delivery_provider != null) {
    return 'delivery_provider'
  }
  return null
}

const PartnerServiceFormatDbSchema = ServiceFormatContentSchema.extend({
  partner_id: z.string().nonempty(),
  shop_id: z.string().nonempty(),
  created_at: TimestampSchema,
  updated_at: TimestampSchema,
}).refine((data) => findServiceFormatCombinationError(data) == null, { message: 'invalid combination' })

const PartnerServiceFormatAppSchema = z.object({
  partner_id: z.string().nonempty(),
  shop_id: z.string().nonempty(),
  name: z.string().max(SERVICE_FORMAT_NAME_MAX).default(''),
  service_format: z.enum(SERVICE_FORMAT_VALUES).default('delivery'),
  weekdays: z.array(z.number().int().min(0).max(6)).max(7).default([]),
  time_start: z.string().default('11:00'),
  time_end: z.string().default('14:00'),
  menu_list_ids: z.array(z.string().nonempty()).max(SERVICE_FORMAT_MENU_LISTS_MAX).default([]),
  order_deadline: ServiceFormatOrderDeadlineSchema.default({ kind: 'days_before', days_before: 1, time: '15:00' }),
  max_quantity_per_order: z.number().int().min(1).max(SERVICE_FORMAT_MAX_QUANTITY_MAX).optional(),
  delivery_provider: z.literal('shop').optional(),
  created_at: EpochMillisSchema.optional(),
  updated_at: EpochMillisSchema.optional(),
})

const nowMillis = () => Date.now()

const convertToDb = (format: PartnerServiceFormat) => {
  return {
    partner_id: format.partner_id,
    shop_id: format.shop_id,
    name: format.name.trim(),
    service_format: format.service_format,
    weekdays: [...format.weekdays].sort((a, b) => a - b),
    time_start: format.time_start,
    time_end: format.time_end,
    menu_list_ids: format.menu_list_ids,
    order_deadline: format.order_deadline,
    ...(format.max_quantity_per_order != null ? { max_quantity_per_order: format.max_quantity_per_order } : {}),
    // 配達主体は Phase 1 では店舗配達だけ。デリバリー以外には付けない
    ...(format.service_format === 'delivery' ? { delivery_provider: 'shop' as const } : {}),
    created_at: EpochMillisSchema.default(nowMillis()).parse(format.created_at),
    updated_at: nowMillis(),
  }
}

/**
 * 店舗の業態（`partners/{partnerId}/shops/{shopId}/service_formats/{serviceFormatId}`）。
 * 保存・削除は Callable（upsertServiceFormat / deleteServiceFormat）経由のみ。
 * 仕様: documents/04_飲食店向け/03_複数店舗・複数メニューリスト.md §4.2.2・§5.1.2・§5.6
 */
export class PartnerServiceFormat {
  readonly id: string
  readonly service_format_id: string
  readonly partner_id: string
  readonly shop_id: string
  name!: string
  service_format!: ServiceFormatType
  weekdays!: number[]
  time_start!: string
  time_end!: string
  menu_list_ids!: string[]
  order_deadline!: ServiceFormatOrderDeadline
  max_quantity_per_order?: number
  delivery_provider?: 'shop'
  created_at: number
  updated_at: number

  constructor(partner_id: string, shop_id: string, service_format_id: string, src: Partial<PartnerServiceFormat>) {
    Object.assign(this, PartnerServiceFormatAppSchema.parse({ ...src, partner_id, shop_id }))
    this.partner_id = partner_id
    this.shop_id = shop_id
    this.id = service_format_id
    this.service_format_id = service_format_id
    this.created_at = EpochMillisSchema.default(nowMillis()).parse(src.created_at)
    this.updated_at = EpochMillisSchema.default(nowMillis()).parse(src.updated_at)
  }

  isValidForDatabase(): boolean {
    return PartnerServiceFormatDbSchema.safeParse(convertToDb(this)).success
  }

  toFirestore(): z.infer<typeof PartnerServiceFormatDbSchema> {
    return PartnerServiceFormatDbSchema.parse(convertToDb(this))
  }
}
