import { getStorage } from 'firebase-admin/storage'
import { https } from 'firebase-functions/v2'
import type { HttpsFunction } from 'firebase-functions/v2/https'
import { getShopCoverStoragePath } from '@shokujii/common/utils/storagePaths.js'
import type { HttpResponse } from './utils/httpResponse.js'
import { createModuleLogger } from './utils/logger.js'
import { resolveRequestSite } from './utils/resolveRequestSite.js'
import { convertStoragePathToURL } from './utils/urls.js'
import { getPublicShopsForSeo, type SeoShopEntry } from './stores/seoShop.js'
import { injectSeoHtml, type SeoPageContext } from './seo/htmlInjection.js'
import { fetchIndexHtml, forwardSafeHeaders } from './seo/indexHtml.js'
import { DEFAULT_OGP_IMAGE_TYPE, OGP_SITE_NAME, type OgpMetaContext } from './seo/metaTags.js'
import { buildBreadcrumbListJsonLd, buildJsonLdDocument } from './seo/jsonLd.js'
import { toOgpExcerpt, toPlainTextExcerpt } from './seo/escape.js'
import {
  buildRestaurantJsonLdNode,
  buildShopListPrerenderHtml,
  buildShopPrerenderHtml,
  getShopPageUrl,
  SHOP_LIST_META_DESCRIPTION,
  SHOP_LIST_PAGE_TITLE,
} from './seo/prerenderShop.js'

/** 飲食店一覧（/shoplist）と店舗ページ（/s/<shopId>）に SEO 用の HTML を差し込む（#963） */

const logger = createModuleLogger('shopSeoRequest')

const SEO_CACHE_CONTROL = 'public, max-age=600, s-maxage=600'

const SHOP_PATH_PATTERN = /^\/s\/([^/]+)\/?$/

/** パスから店舗 ID を取り出す。形が違う・不正なパーセントエンコードなら空文字 */
const parseShopId = (path: string): string => {
  const encoded = path.match(SHOP_PATH_PATTERN)?.[1]
  if (encoded == null) {
    return ''
  }
  try {
    return decodeURIComponent(encoded)
  } catch {
    return ''
  }
}

const sendHtml = (
  res: HttpResponse,
  indexResponse: Response,
  html: string,
  options: { status: number; noindex: boolean },
): void => {
  forwardSafeHeaders(indexResponse, res, { excludeCacheControl: true })
  res.status(options.status).set('Cache-Control', SEO_CACHE_CONTROL).set('Content-Type', 'text/html; charset=utf-8')
  if (options.noindex) {
    res.set('X-Robots-Tag', 'noindex, nofollow')
  }
  res.send(html)
}

/**
 * 店舗情報を読めなかったとき（Firestore の一時障害など）。画面は SPA のまま開けるようにしつつ、
 * 503 + no-store で返し、検索エンジンに非公開と誤解させず、障害時の応答をキャッシュさせない。
 */
const sendUnavailableHtml = (res: HttpResponse, indexResponse: Response, html: string): void => {
  forwardSafeHeaders(indexResponse, res, { excludeCacheControl: true })
  res.status(503).set('Cache-Control', 'no-store').set('Content-Type', 'text/html; charset=utf-8').send(html)
}

const buildShopListSeoContext = (site: string, shops: SeoShopEntry[]): SeoPageContext => {
  const canonicalUrl = `${site}/shoplist`
  return {
    pageTitle: SHOP_LIST_PAGE_TITLE,
    metaDescription: SHOP_LIST_META_DESCRIPTION,
    canonicalUrl,
    jsonLd: buildJsonLdDocument(
      { '@type': 'WebPage', name: SHOP_LIST_PAGE_TITLE, url: canonicalUrl, description: SHOP_LIST_META_DESCRIPTION },
      buildBreadcrumbListJsonLd([
        { name: OGP_SITE_NAME, url: `${site}/` },
        { name: SHOP_LIST_PAGE_TITLE, url: canonicalUrl },
      ]),
      {
        '@type': 'ItemList',
        itemListElement: shops.map((shop, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: shop.shopName,
          url: getShopPageUrl(site, shop.shopId),
        })),
      },
    ),
    prerenderHtml: buildShopListPrerenderHtml(site, shops),
    ogp: {
      site,
      url: canonicalUrl,
      image: `${site}/shokujii_ogp.png`,
      imageType: DEFAULT_OGP_IMAGE_TYPE,
      title: SHOP_LIST_PAGE_TITLE,
      description: SHOP_LIST_META_DESCRIPTION,
    },
  }
}

const buildShopSeoContext = (site: string, shop: SeoShopEntry, ogp: OgpMetaContext): SeoPageContext => {
  const canonicalUrl = getShopPageUrl(site, shop.shopId)
  const address = [shop.addressBase, shop.addressDetail].filter((s) => s !== '').join(' ')
  const metaDescription = toPlainTextExcerpt(shop.shopDescription !== '' ? shop.shopDescription : shop.shopName)
  return {
    pageTitle: shop.shopName,
    metaDescription,
    canonicalUrl,
    jsonLd: buildJsonLdDocument(
      buildRestaurantJsonLdNode({
        name: shop.shopName,
        description: shop.shopDescription,
        url: canonicalUrl,
        imageUrl: ogp.image,
        genre: shop.shopGenre,
        address,
      }),
      buildBreadcrumbListJsonLd([
        { name: OGP_SITE_NAME, url: `${site}/` },
        { name: SHOP_LIST_PAGE_TITLE, url: `${site}/shoplist` },
        { name: shop.shopName, url: canonicalUrl },
      ]),
    ),
    prerenderHtml: buildShopPrerenderHtml({
      site,
      shopName: shop.shopName,
      shopDescription: shop.shopDescription,
      shopGenre: shop.shopGenre,
      address,
    }),
    ogp: {
      ...ogp,
      url: canonicalUrl,
      title: toOgpExcerpt(shop.shopName),
      description: toOgpExcerpt(metaDescription),
    },
  }
}

/** 店舗のカバー画像があれば OGP 画像にする。無ければ既定の画像のまま */
const resolveShopOgpImage = async (
  site: string,
  shop: SeoShopEntry,
): Promise<Pick<OgpMetaContext, 'image' | 'imageType'>> => {
  const storagePath = getShopCoverStoragePath(shop.partnerId, shop.shopId)
  try {
    const [metadata] = await getStorage().bucket().file(storagePath).getMetadata()
    const contentType = typeof metadata.contentType === 'string' ? metadata.contentType.split(';')[0].trim() : ''
    return {
      image: convertStoragePathToURL(storagePath),
      imageType: contentType !== '' ? contentType : DEFAULT_OGP_IMAGE_TYPE,
    }
  } catch (error) {
    logger.warn('Failed to get storage metadata for shop cover image', { shopId: shop.shopId, error })
    return { image: `${site}/shokujii_ogp.png`, imageType: DEFAULT_OGP_IMAGE_TYPE }
  }
}

export const handleShopListSeoRequest: HttpsFunction = https.onRequest(
  {
    region: 'asia-northeast1',
    memory: '512MiB',
  },
  async (req, res) => {
    const site = resolveRequestSite(req)
    if (site == null) {
      res.status(400).send('Bad Request')
      return
    }
    if (req.path !== '/shoplist' && req.path !== '/shoplist/') {
      res.status(404).send('Not Found')
      return
    }

    let indexResult: Awaited<ReturnType<typeof fetchIndexHtml>>
    try {
      indexResult = await fetchIndexHtml()
      if (indexResult === undefined) {
        res.status(500).send('Could not retrieve index.html')
        return
      }
      const shops = await getPublicShopsForSeo()
      const html = injectSeoHtml(indexResult.html, buildShopListSeoContext(site, shops))
      sendHtml(res, indexResult.response, html, { status: 200, noindex: false })
    } catch (error) {
      logger.error('Failed to generate shop list SEO HTML', { error })
      if (res.headersSent) {
        return
      }
      if (indexResult !== undefined) {
        sendUnavailableHtml(res, indexResult.response, indexResult.html)
        return
      }
      res.status(500).send('Internal Server Error')
    }
  },
)

export const handleShopSeoRequest: HttpsFunction = https.onRequest(
  {
    region: 'asia-northeast1',
    memory: '512MiB',
  },
  async (req, res) => {
    const site = resolveRequestSite(req)
    if (site == null) {
      res.status(400).send('Bad Request')
      return
    }

    let indexResult: Awaited<ReturnType<typeof fetchIndexHtml>>
    try {
      indexResult = await fetchIndexHtml()
      if (indexResult === undefined) {
        res.status(500).send('Could not retrieve index.html')
        return
      }

      const shopId = parseShopId(req.path)
      const shop = shopId === '' ? undefined : (await getPublicShopsForSeo()).find((s) => s.shopId === shopId)
      // 店舗が無い・非公開のときも SPA は返し、画面側で「お店が見つかりませんでした」を出す。検索結果には載せない
      if (shop === undefined) {
        sendHtml(res, indexResult.response, indexResult.html, { status: 404, noindex: true })
        return
      }

      const ogpImage = await resolveShopOgpImage(site, shop)
      const ogp: OgpMetaContext = { site, url: '', title: '', description: '', ...ogpImage }
      const html = injectSeoHtml(indexResult.html, buildShopSeoContext(site, shop, ogp))
      sendHtml(res, indexResult.response, html, { status: 200, noindex: false })
    } catch (error) {
      logger.error('Failed to generate shop SEO HTML', { path: req.path, error })
      if (res.headersSent) {
        return
      }
      if (indexResult !== undefined) {
        sendUnavailableHtml(res, indexResult.response, indexResult.html)
        return
      }
      res.status(500).send('Internal Server Error')
    }
  },
)
