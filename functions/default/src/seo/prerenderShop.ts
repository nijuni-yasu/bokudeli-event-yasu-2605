import { escapeHtmlAttribute, escapeHtmlText, toPlainTextExcerpt } from './escape.js'

/** 飲食店一覧（/shoplist）・店舗ページ（/s/<shopId>）の SEO 用 HTML（#963） */

export const SHOP_LIST_PAGE_TITLE = '飲食店一覧'

export const SHOP_LIST_META_DESCRIPTION =
  '食事会・ランチ会で料理を注文できる飲食店の一覧。配達エリア・注文の目安・メニューを確認して、お店を選んでイベントを作成できます。'

export interface ShopPreviewEntry {
  shopId: string
  shopName: string
}

export interface ShopPrerenderInput {
  site: string
  shopName: string
  shopDescription: string
  shopGenre: string
  address: string
}

export interface RestaurantJsonLdInput {
  name: string
  description: string
  url: string
  imageUrl: string
  genre: string
  address: string
}

export const getShopPageUrl = (site: string, shopId: string): string => `${site}/s/${encodeURIComponent(shopId)}`

const buildNavLink = (href: string, label: string): string =>
  `<a href="${escapeHtmlAttribute(href)}">${escapeHtmlText(label)}</a>`

export const buildShopListPrerenderHtml = (site: string, shops: ShopPreviewEntry[]): string => {
  const listItems = shops
    .map((shop) => `  <li>${buildNavLink(getShopPageUrl(site, shop.shopId), shop.shopName)}</li>`)
    .join('\n')
  const listBlock = listItems !== '' ? `<ul>\n${listItems}\n</ul>` : ''

  return `<article>
  <nav>
  ${buildNavLink(`${site}/`, 'トップ')}
</nav>
  <h1>${escapeHtmlText(SHOP_LIST_PAGE_TITLE)}</h1>
  <p>${escapeHtmlText(SHOP_LIST_META_DESCRIPTION)}</p>
  ${listBlock}
</article>`
}

export const buildShopPrerenderHtml = (input: ShopPrerenderInput): string => {
  const description = toPlainTextExcerpt(input.shopDescription)
  const genreBlock = input.shopGenre !== '' ? `<p>${escapeHtmlText(input.shopGenre)}</p>` : ''
  const addressBlock = input.address !== '' ? `<p>${escapeHtmlText(input.address)}</p>` : ''
  const descriptionBlock = description !== '' ? `<p>${escapeHtmlText(description)}</p>` : ''

  return `<article>
  <nav>
  ${buildNavLink(`${input.site}/`, 'トップ')}
  · ${buildNavLink(`${input.site}/shoplist`, SHOP_LIST_PAGE_TITLE)}
</nav>
  <h1>${escapeHtmlText(input.shopName)}</h1>
  ${genreBlock}
  ${addressBlock}
  ${descriptionBlock}
</article>`
}

/** schema.org の Restaurant ノード（buildJsonLdDocument に渡す） */
export const buildRestaurantJsonLdNode = (input: RestaurantJsonLdInput): Record<string, unknown> => {
  const node: Record<string, unknown> = {
    '@type': 'Restaurant',
    name: input.name,
    description: toPlainTextExcerpt(input.description),
    url: input.url,
    image: input.imageUrl,
  }
  if (input.genre !== '') {
    node.servesCuisine = input.genre
  }
  if (input.address !== '') {
    node.address = input.address
  }
  return node
}
