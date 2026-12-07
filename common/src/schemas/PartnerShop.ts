import { z } from 'zod'
import { TimestampSchema, EpochMillisSchema, NonEmptyStringSchema } from './firebase/index.js'

export const GENRE_ARRAY = [
  '弁当',
  '丼もの',
  'おにぎり',
  '和食',
  '寿司',
  '魚介料理',
  '海鮮料理',
  '天ぷら',
  '揚げ物',
  'そば',
  'うどん',
  '麺類',
  'うなぎ・どじょう・あなご',
  '焼鳥',
  '串焼',
  '鳥料理',
  'すき焼き',
  'しゃぶしゃぶ',
  'おでん',
  'お好み焼き',
  'たこ焼き',
  '日本料理',
  '郷土料理',
  'ステーキ',
  'ハンバーグ',
  '鉄板焼き',
  'パスタ',
  'ピザ',
  'ハンバーガー',
  '洋食',
  '欧風料理',
  'フレンチ',
  'イタリアン',
  'スペイン料理',
  '西洋各国料理',
  '中華料理',
  '餃子',
  '肉まん',
  '中華粥',
  '中華麺',
  '韓国料理',
  '東南アジア料理',
  '南アジア料理',
  '西アジア料理',
  '中南米料理',
  'アフリカ料理',
  'アジア・エスニック',
  'カレーライス',
  '欧風カレー',
  'インドカレー',
  'スパイスカレー',
  'タイカレー',
  'スープカレー',
  'カレー',
  '焼肉',
  'ホルモン',
  'ジンギスカン',
  'ちゃんこ鍋',
  'うどんすき',
  'もつ鍋',
  '水炊き',
  'ちりとり鍋・てっちゃん鍋',
  '中国鍋・火鍋',
  '韓国鍋',
  'タイスキ',
  '鍋',
  '居酒屋',
  'ダイニングバー',
  '創作料理',
  'イノベーティブ・フュージョン',
  '無国籍料理',
  'ファミレス',
  'レストラン',
  '自然食',
  '薬膳',
  'ラーメン',
  '油そば',
  '台湾まぜそば',
  '汁なし担々麺',
  'つけ麺',
  'カフェ',
  '喫茶店',
  'コーヒー専門店',
  '紅茶専門店',
  '中国茶専門店',
  '日本茶専門店',
  'パン',
  'サンドイッチ',
  'ベーグル',
  '洋菓子',
  '和菓子・甘味処',
  '中華菓子',
  'スイーツ',
  '低糖質',
  'キッチンカー',
  'キムチ',
  '焼き芋',
  'その他',
] as const

const PartnerShopDbSchema = z.object({
  createdAt: TimestampSchema,
  updatedAt: TimestampSchema,
  partner_id: z.string().nonempty(),
  shop_id: z.string().nonempty(),
  shop_name: z.string().nonempty(),
  shop_address_base: z.string().nonempty(),
  shop_address_detail: z.string().nonempty(),
  shop_address_latitude: z.number().positive(),
  shop_address_longitude: z.number().positive(),
  shop_description: z.string().nonempty(),
  shop_email: z.string().email().nonempty(),
  shop_genre: z.enum(GENRE_ARRAY),
  shop_phone: z.string().nonempty(),
  shop_postcode: z.string().nonempty(),
  min_orders_on_spot: z.number().nonnegative(),
  is_approved: z.boolean(),
  is_open: z.boolean(),
  // Optional
  community_account: NonEmptyStringSchema.optional(),
  shop_invoice_number: NonEmptyStringSchema.optional(),
  shop_email_sub1: NonEmptyStringSchema.optional(),
  shop_email_sub2: NonEmptyStringSchema.optional(),
  shop_email_sub3: NonEmptyStringSchema.optional(),
  shop_url: NonEmptyStringSchema.optional(),
  shop_url_facebook: NonEmptyStringSchema.optional(),
  shop_url_instagram: NonEmptyStringSchema.optional(),
  shop_url_twitter: NonEmptyStringSchema.optional(),
})

const PartnerShopAppSchema = z.object({
  // Mandatory
  partner_id: z.string().nonempty(),
  shop_id: z.string().nonempty(),
  // Default
  is_approved: z.boolean().default(false),
  is_open: z.boolean().default(false),
  min_orders_on_spot: z.number().nonnegative().default(30),
  shop_address_base: z.string().default(''),
  shop_address_detail: z.string().default(''),
  shop_address_latitude: z.number().positive().optional(),
  shop_address_longitude: z.number().positive().optional(),
  shop_description: z.string().nonempty().optional(),
  shop_email: z.string().email().nonempty().optional(),
  shop_genre: z.enum(GENRE_ARRAY).optional(),
  shop_invoice_number: z.string().nonempty().optional(),
  shop_name: z.string().nonempty().optional(),
  shop_phone: z.string().nonempty().optional(),
  shop_postcode: z.string().nonempty().optional(),
  shop_url: z.string().url().nonempty().optional(),
  shop_url_facebook: z.string().nonempty().optional(),
  shop_url_instagram: z.string().nonempty().optional(),
  shop_url_twitter: z.string().nonempty().optional(),
  community_account: z.string().nonempty().optional(),
  shop_email_sub1: z.string().nonempty().optional(),
  shop_email_sub2: z.string().nonempty().optional(),
  shop_email_sub3: z.string().nonempty().optional(),
})

const convertToDb = (shop: PartnerShop) => {
  return {
    ...shop,
    createdAt: EpochMillisSchema.default(Date.now()).parse(shop.createdAt),
    updatedAt: Date.now(),
  }
}

export class PartnerShop {
  // Mandatory
  readonly id: string
  readonly shop_id!: string
  readonly partner_id!: string
  createdAt: number
  updatedAt: number
  // Default
  is_approved!: boolean
  is_open!: boolean
  min_orders_on_spot!: number
  // Optional
  shop_address_base?: string
  shop_address_detail?: string
  shop_address_latitude?: number
  shop_address_longitude?: number
  shop_description?: string
  shop_email?: string
  shop_genre?: (typeof GENRE_ARRAY)[number]
  shop_invoice_number?: string
  shop_name?: string
  shop_phone?: string
  shop_postcode?: string
  shop_url?: string
  shop_url_facebook?: string
  shop_url_instagram?: string
  shop_url_twitter?: string
  community_account?: string
  shop_email_sub1?: string
  shop_email_sub2?: string
  shop_email_sub3?: string

  constructor(partner_id: string, shop_id: string, src: Partial<PartnerShop>) {
    Object.assign(this, PartnerShopAppSchema.parse({ ...src, partner_id, shop_id }))
    this.id = shop_id
    this.createdAt = EpochMillisSchema.default(Date.now()).parse(src.createdAt)
    this.updatedAt = Date.now()
  }

  isValidForDatabase(): boolean {
    return PartnerShopDbSchema.safeParse(convertToDb(this)).success
  }

  toFirestore(): z.infer<typeof PartnerShopDbSchema> {
    return PartnerShopDbSchema.parse(convertToDb(this))
  }

  get fullAddress(): string {
    return [this.shop_address_base, this.shop_address_detail].filter(Boolean).join(' ')
  }

  getEmails(): string[] {
    const emails = new Set<string>()
    const emailFields = ['shop_email', 'shop_email_sub1', 'shop_email_sub2', 'shop_email_sub3']

    for (const field of emailFields) {
      const email = this[field as keyof PartnerShop] as string | undefined
      if (email && email.trim() !== '') {
        emails.add(email.trim())
      }
    }

    return Array.from(emails)
  }
}
