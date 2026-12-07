import { z } from 'zod'
import { SERVICE_FORMAT_MENU_LISTS_MAX, ServiceFormatContentSchema } from '../schemas/PartnerServiceFormat.js'

const DocumentIdSchema = z
  .string()
  .min(1)
  .max(1500)
  .refine((id) => !id.includes('/') && id !== '.' && id !== '..' && !/^__.*__$/.test(id))

/**
 * 業態の作成・更新（Callable `upsertServiceFormat`）。
 * 店舗は認証した partner の店舗に限る。`delivery_provider` はサーバーが種別から決める
 */
export const UpsertServiceFormatRequestSchema = ServiceFormatContentSchema.omit({ delivery_provider: true })
  .extend({
    shop_id: DocumentIdSchema,
    service_format_id: DocumentIdSchema,
    create: z.boolean(),
    menu_list_ids: z
      .array(DocumentIdSchema)
      .min(1)
      .max(SERVICE_FORMAT_MENU_LISTS_MAX)
      .refine((ids) => new Set(ids).size === ids.length),
  })
  .strict()
export type UpsertServiceFormatRequest = z.infer<typeof UpsertServiceFormatRequestSchema>

/** 業態の削除（Callable `deleteServiceFormat`） */
export const DeleteServiceFormatRequestSchema = z
  .object({
    shop_id: DocumentIdSchema,
    service_format_id: DocumentIdSchema,
  })
  .strict()
export type DeleteServiceFormatRequest = z.infer<typeof DeleteServiceFormatRequestSchema>

/** Callable のエラーメッセージ。クライアントは表示文言の切り替えに使う */
export const SERVICE_FORMAT_ERROR_MESSAGES = {
  overlapping: 'service-format-overlapping',
  menuListMissing: 'service-format-menu-list-missing',
  menuListInUse: 'service-format-menu-list-in-use',
  inUse: 'service-format-in-use',
  tooMany: 'service-format-too-many',
  invalidCombination: 'service-format-invalid-combination',
} as const
