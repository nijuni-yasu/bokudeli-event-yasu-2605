import { getApprovedPartnerShops } from './partner.js'

/** 飲食店一覧・店舗ページの SEO（HTML 差し込み・sitemap）に使う店舗情報（#963） */
export interface SeoShopEntry {
  shopId: string
  partnerId: string
  shopName: string
  shopDescription: string
  shopGenre: string
  addressBase: string
  addressDetail: string
  updatedAtMillis: number
}

/**
 * 公開する店舗（`is_approved && is_open`）を店舗名順で返す。画面の飲食店一覧と同じ条件。
 * 店舗数が少ないため、承認済みを 1 クエリで読み、営業中かどうかはコード側で絞る（`is_approved` の単一フィールド索引だけで済む）。
 * 店舗名が空の店舗はページタイトルを作れないため除く。
 */
export const getPublicShopsForSeo = async (): Promise<SeoShopEntry[]> => {
  const entries = await getApprovedPartnerShops()
  return entries
    .flatMap(({ shop, updateTimeMillis }) => {
      const shopName = shop.shop_name ?? ''
      if (!shop.is_open || shopName === '') {
        return []
      }
      return [
        {
          shopId: shop.shop_id,
          partnerId: shop.partner_id,
          shopName,
          shopDescription: shop.shop_description ?? '',
          shopGenre: shop.shop_genre ?? '',
          addressBase: shop.shop_address_base ?? '',
          addressDetail: shop.shop_address_detail ?? '',
          updatedAtMillis: updateTimeMillis,
        },
      ]
    })
    .sort((a, b) => a.shopName.localeCompare(b.shopName, 'ja'))
}
