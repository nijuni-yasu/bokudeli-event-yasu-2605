import { z } from 'zod'
import { TimestampSchema, EpochMillisSchema } from './firebase/index.js'

export const MENU_LIST_NAME_MAX = 80
export const MENU_LIST_MENUS_MIN = 1
export const MENU_LIST_MENUS_MAX = 100

const PartnerMenuListDbSchema = z.object({
  partner_id: z.string().nonempty(),
  menu_list_name: z.string().trim().min(1).max(MENU_LIST_NAME_MAX),
  // 配列の順がリスト内の表示順。同じメニューを 2 度入れない
  menu_ids: z
    .array(z.string().nonempty())
    .min(MENU_LIST_MENUS_MIN)
    .max(MENU_LIST_MENUS_MAX)
    .refine((ids) => new Set(ids).size === ids.length, { message: 'menu_ids must be unique' }),
  created_at: TimestampSchema,
  updated_at: TimestampSchema,
})

const PartnerMenuListAppSchema = z.object({
  partner_id: z.string().nonempty(),
  menu_list_name: z.string().max(MENU_LIST_NAME_MAX).default(''),
  menu_ids: z.array(z.string().nonempty()).max(MENU_LIST_MENUS_MAX).default([]),
  created_at: EpochMillisSchema.optional(),
  updated_at: EpochMillisSchema.optional(),
})

const nowMillis = () => Date.now()

const convertToDb = (menuList: PartnerMenuList) => {
  return {
    partner_id: menuList.partner_id,
    menu_list_name: menuList.menu_list_name.trim(),
    menu_ids: menuList.menu_ids,
    created_at: EpochMillisSchema.default(nowMillis()).parse(menuList.created_at),
    updated_at: nowMillis(),
  }
}

/**
 * 店舗のメニューを束ねたリスト（`partners/{partnerId}/menu_lists/{menuListId}`）。
 * 業態（service_formats）がこのリストを参照し、イベントは `menu_list_id` でリストを 1 件選ぶ。
 * 仕様: documents/04_飲食店向け/03_複数店舗・複数メニューリスト.md §4.2.1・§5.1
 */
export class PartnerMenuList {
  readonly id: string
  readonly menu_list_id: string
  readonly partner_id: string
  menu_list_name!: string
  menu_ids!: string[]
  created_at: number
  updated_at: number

  constructor(partner_id: string, menu_list_id: string, src: Partial<PartnerMenuList>) {
    Object.assign(this, PartnerMenuListAppSchema.parse({ ...src, partner_id }))
    this.partner_id = partner_id
    this.id = menu_list_id
    this.menu_list_id = menu_list_id
    this.created_at = EpochMillisSchema.default(nowMillis()).parse(src.created_at)
    this.updated_at = EpochMillisSchema.default(nowMillis()).parse(src.updated_at)
  }

  isValidForDatabase(): boolean {
    return PartnerMenuListDbSchema.safeParse(convertToDb(this)).success
  }

  toFirestore(): z.infer<typeof PartnerMenuListDbSchema> {
    return PartnerMenuListDbSchema.parse(convertToDb(this))
  }
}
