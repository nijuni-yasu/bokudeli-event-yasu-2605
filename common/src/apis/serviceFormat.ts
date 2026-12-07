import { z } from 'zod'
import {
  SERVICE_FORMAT_DAYS_BEFORE_MAX,
  SERVICE_FORMAT_MAX_QUANTITY_MAX,
  SERVICE_FORMAT_MENU_LISTS_PER_PART_MAX,
  ServiceFormatTypeSchema,
} from '../schemas/PartnerServiceFormat.js'

const DocumentIdSchema = z
  .string()
  .min(1)
  .max(1500)
  .refine((id) => !id.includes('/') && id !== '.' && id !== '..' && !/^__.*__$/.test(id))

/** `H:mm` または `HH:mm`（0:00〜23:59。DB の店舗の営業時間と同じく時の 0 埋めは任意）。`24:00` は不可 */
const TimeSchema = z.string().regex(/^([01]?\d|2[0-3]):[0-5]\d$/)

const DayHoursInputSchema = z
  .object({
    is_open: z.boolean(),
    time_start: TimeSchema,
    time_end: TimeSchema,
    // 第2部なしは ''
    time_start2: TimeSchema.or(z.literal('')),
    time_end2: TimeSchema.or(z.literal('')),
  })
  .strict()

const MenuListIdsSchema = z
  .array(DocumentIdSchema)
  .max(SERVICE_FORMAT_MENU_LISTS_PER_PART_MAX)
  .refine((ids) => new Set(ids).size === ids.length)

/**
 * 業態の作成・更新（Callable `upsertServiceFormat`）。
 * 店舗は認証した partner の店舗に限る。業態のドキュメント ID は種類（`service_format_id`）
 */
export const UpsertServiceFormatRequestSchema = z
  .object({
    shop_id: DocumentIdSchema,
    service_format_id: ServiceFormatTypeSchema,
    is_accepting: z.boolean(),
    hours: z.array(DayHoursInputSchema).length(7),
    order_deadline: z
      .object({
        days_before: z.number().int().min(0).max(SERVICE_FORMAT_DAYS_BEFORE_MAX),
        time: z.number().int(),
      })
      .strict(),
    max_quantity_per_order: z.number().int().min(1).max(SERVICE_FORMAT_MAX_QUANTITY_MAX).optional(),
    menu_list_id: DocumentIdSchema.optional(),
    menu_list_ids_by_part: z.object({ part1: MenuListIdsSchema, part2: MenuListIdsSchema }).strict().optional(),
    range_min_orders: z
      .array(z.object({ range: z.number().positive(), min_orders: z.number().int().positive() }).strict())
      .max(5)
      .optional(),
  })
  .strict()
export type UpsertServiceFormatRequest = z.infer<typeof UpsertServiceFormatRequestSchema>

/** Callable のエラーメッセージ。クライアントは表示文言の切り替えに使う */
export const SERVICE_FORMAT_ERROR_MESSAGES = {
  menuListMissing: 'service-format-menu-list-missing',
  invalidContent: 'service-format-invalid-content',
} as const
