import { describe, expect, it } from 'vitest'
import {
  buildRestaurantJsonLdNode,
  buildShopListPrerenderHtml,
  buildShopPrerenderHtml,
  getShopPageUrl,
} from './prerenderShop.js'

const site = 'https://shokujii.jp'

describe('buildShopListPrerenderHtml', () => {
  it('見出し・トップへのリンク・店舗ページへのリンクを含む', () => {
    const html = buildShopListPrerenderHtml(site, [
      { shopId: 'shop1', shopName: 'カレーの店' },
      { shopId: 'shop2', shopName: 'そば処' },
    ])
    expect(html).toContain('<h1>飲食店一覧</h1>')
    expect(html).toContain('<a href="https://shokujii.jp/">トップ</a>')
    expect(html).toContain('<a href="https://shokujii.jp/s/shop1">カレーの店</a>')
    expect(html).toContain('<a href="https://shokujii.jp/s/shop2">そば処</a>')
  })

  it('店舗名の HTML をエスケープする', () => {
    const html = buildShopListPrerenderHtml(site, [{ shopId: 'x', shopName: '<script>' }])
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;')
  })
})

describe('buildShopPrerenderHtml', () => {
  it('店舗名・ジャンル・住所・説明と、一覧へのリンクを含む', () => {
    const html = buildShopPrerenderHtml({
      site,
      shopName: 'カレーの店',
      shopDescription: 'スパイスカレー\nの店です',
      shopGenre: 'カレーライス',
      address: '東京都千代田区丸の内1-1',
    })
    expect(html).toContain('<h1>カレーの店</h1>')
    expect(html).toContain('<p>カレーライス</p>')
    expect(html).toContain('<p>東京都千代田区丸の内1-1</p>')
    expect(html).toContain('<p>スパイスカレーの店です</p>')
    expect(html).toContain('<a href="https://shokujii.jp/shoplist">飲食店一覧</a>')
  })

  it('空の項目は出さない', () => {
    const html = buildShopPrerenderHtml({ site, shopName: '店', shopDescription: '', shopGenre: '', address: '' })
    expect(html).not.toContain('<p></p>')
  })
})

describe('buildRestaurantJsonLdNode', () => {
  it('Restaurant としてジャンルと住所を含め、空なら省く', () => {
    const base = {
      name: 'カレーの店',
      description: '説明',
      url: getShopPageUrl(site, 'shop1'),
      imageUrl: 'https://example.com/cover.jpg',
    }
    expect(buildRestaurantJsonLdNode({ ...base, genre: 'カレーライス', address: '東京都' })).toEqual({
      '@type': 'Restaurant',
      name: 'カレーの店',
      description: '説明',
      url: 'https://shokujii.jp/s/shop1',
      image: 'https://example.com/cover.jpg',
      servesCuisine: 'カレーライス',
      address: '東京都',
    })
    const node = buildRestaurantJsonLdNode({ ...base, genre: '', address: '' })
    expect(node).not.toHaveProperty('servesCuisine')
    expect(node).not.toHaveProperty('address')
  })
})
