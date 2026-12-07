import { z } from 'zod'
import { EpochMillisSchema } from '../schemas/firebase/index.js'
import { LimitPerEventDbFieldSchema } from '../schemas/limitPerEventField.js'
import { MenuDescriptionDbFieldSchema } from '../schemas/menuDescriptionField.js'
import { OptionIdListSchema, OptionItemListSchema, OptionSelectionSchema } from '../schemas/menuOption.js'
import { NO_ORDER_PARTICIPATION_MENU_ID } from '../schemas/EventItemType.js'

const PartnerDocumentIdSchema = z
  .string()
  .min(1)
  .max(1500)
  .refine(
    (id) =>
      !id.includes('/') &&
      id !== '.' &&
      id !== '..' &&
      !/^__.*__$/.test(id) &&
      new TextEncoder().encode(id).length <= 1500,
  )
/** メニュー作成時に一度に入れられるメニューリストの数 */
export const ADD_TO_MENU_LISTS_MAX = 50

const InputDateSchema = z.number().int().positive().pipe(EpochMillisSchema).nullable()

export const SavePartnerMenuRequestSchema = z
  .object({
    menu_id: PartnerDocumentIdSchema,
    menu_name: z.string().min(1),
    menu_description: MenuDescriptionDbFieldSchema,
    menu_price: z.number().int().positive(),
    is_sold_out: z.boolean(),
    menu_sort_number: z.number().int().nonnegative(),
    limit_per_event: LimitPerEventDbFieldSchema,
    menu_date_start: InputDateSchema,
    menu_date_end: InputDateSchema,
    option_ids: OptionIdListSchema.pipe(z.array(PartnerDocumentIdSchema)),
    /**
     * 新規作成のとき、末尾にこのメニューを足すメニューリスト（#2562）。
     * 編集時は送らない（送られても無視する。リストの編集はメニューリスト画面で行う）
     */
    add_to_menu_list_ids: z
      .array(PartnerDocumentIdSchema)
      .max(ADD_TO_MENU_LISTS_MAX)
      .refine((ids) => new Set(ids).size === ids.length)
      .optional(),
  })
  .strict()
  .refine((data) => data.menu_id !== NO_ORDER_PARTICIPATION_MENU_ID, {
    message: 'menu_id is reserved for no-order participation',
    path: ['menu_id'],
  })
export type SavePartnerMenuRequest = z.infer<typeof SavePartnerMenuRequestSchema>

/** savePartnerMenu の HttpsError の message（クライアントはこの文言で判定する） */
export const PARTNER_MENU_ERROR_MESSAGES = {
  /** 入れるメニューリストが削除されていた */
  menuListMissing: 'menu-list-missing',
  /** メニューリストに入るメニューの上限（100 件）を超える */
  menuListFull: 'menu-list-full',
} as const

export const SavePartnerOptionRequestSchema = z
  .object({
    option_id: PartnerDocumentIdSchema,
    create: z.boolean(),
    option_name: z.string().min(1).max(40),
    option_description: z.string().max(200).optional(),
    selection: OptionSelectionSchema,
    required: z.boolean(),
    option_items: OptionItemListSchema,
  })
  .strict()
export type SavePartnerOptionRequest = z.infer<typeof SavePartnerOptionRequestSchema>

export const DeletePartnerOptionRequestSchema = z.object({ option_id: PartnerDocumentIdSchema }).strict()
export type DeletePartnerOptionRequest = z.infer<typeof DeletePartnerOptionRequestSchema>
export const DeletePartnerMenuRequestSchema = z.object({ menu_id: PartnerDocumentIdSchema }).strict()
export type DeletePartnerMenuRequest = z.infer<typeof DeletePartnerMenuRequestSchema>
export const SortPartnerMenusRequestSchema = z
  .object({
    menu_ids: z.array(PartnerDocumentIdSchema).refine((ids) => new Set(ids).size === ids.length),
  })
  .strict()
export type SortPartnerMenusRequest = z.infer<typeof SortPartnerMenusRequestSchema>
