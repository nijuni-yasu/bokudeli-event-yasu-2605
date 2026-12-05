import { describe, expect, it, vi } from 'vitest'
import type { RouteLocationNormalized } from 'vue-router'

import {
  DEFAULT_DOCUMENT_TITLE,
  formatDocumentTitle,
  isCommunityListPath,
  isShopListPath,
  parseCommunityAccountFromPath,
  parseErrorCodeFromRoute,
  parseEventIdFromPath,
  parseShopIdFromPath,
} from '@/router/documentTitleHelpers.js'

vi.mock('@shokujii/base/plugins/i18n/index.js', () => ({
  getI18n: vi.fn(() => ({
    global: {
      t: (key: string) =>
        ({ 'communitylist.page_title': 'コミュニティ一覧', 'shoplist.page_title': '飲食店一覧' })[key] ?? key,
    },
  })),
}))

vi.mock('@shokujii/base/stores/community.js', () => ({
  useCommunityStore: vi.fn(),
}))

vi.mock('@shokujii/base/stores/event.js', () => ({
  useEventStore: vi.fn(),
}))

vi.mock('@shokujii/base/stores/shopList.js', () => ({
  useShopListStore: vi.fn(() => ({
    getLoadedShops: vi.fn(async () => [{ shop_id: 'shop1', shop_name: 'カレーの店' }]),
  })),
}))

import { resolveDocumentTitle } from '@/router/documentTitle.js'

const createDocumentTitleRoute = (
  path: string,
  params: RouteLocationNormalized['params'] = {},
): RouteLocationNormalized => ({
  path,
  params,
  matched: [],
  fullPath: path,
  query: {},
  hash: '',
  name: undefined,
  meta: {},
  redirectedFrom: undefined,
})

describe('documentTitle', () => {
  it('formatDocumentTitle matches server-side suffix format', () => {
    expect(formatDocumentTitle('Test Event')).toBe('Test Event | shokujii')
  })

  it('parseEventIdFromPath extracts event id from community event paths', () => {
    expect(parseEventIdFromPath('/c/example/e/abc123')).toBe('abc123')
    expect(parseEventIdFromPath('/c/example/e/abc123/members')).toBe('abc123')
    expect(parseEventIdFromPath('/c/example')).toBeNull()
  })

  it('parseCommunityAccountFromPath matches exact community top path only', () => {
    expect(parseCommunityAccountFromPath('/c/example')).toBe('example')
    expect(parseCommunityAccountFromPath('/c/example/e/abc123')).toBeNull()
    expect(parseCommunityAccountFromPath('/c/example/invites')).toBeNull()
  })

  it('parseErrorCodeFromRoute resolves explicit and catch-all error paths', () => {
    expect(parseErrorCodeFromRoute('/404', undefined)).toBe('404')
    expect(parseErrorCodeFromRoute('/520', undefined)).toBe('520')
    expect(parseErrorCodeFromRoute('/404', '404')).toBe('404')
    expect(parseErrorCodeFromRoute('/unknown', '404')).toBe('404')
    expect(parseErrorCodeFromRoute('/unknown', ['foo', '520'])).toBe('520')
    expect(parseErrorCodeFromRoute('/unknown', 'missing-page')).toBe('404')
    expect(parseErrorCodeFromRoute('/', undefined)).toBeNull()
    expect(parseErrorCodeFromRoute('/c/example', undefined)).toBeNull()
  })

  it('DEFAULT_DOCUMENT_TITLE matches index.html default', () => {
    expect(DEFAULT_DOCUMENT_TITLE).toBe('食事でつながる「shokujii」')
  })

  it('isCommunityListPath matches community list routes only', () => {
    expect(isCommunityListPath('/communitylist')).toBe(true)
    expect(isCommunityListPath('/communitylist/')).toBe(true)
    expect(isCommunityListPath('/c/example')).toBe(false)
  })

  it('resolveDocumentTitle returns community list title without Firestore', async () => {
    await expect(resolveDocumentTitle(createDocumentTitleRoute('/communitylist'))).resolves.toBe(
      formatDocumentTitle('コミュニティ一覧'),
    )
  })

  it('isShopListPath と parseShopIdFromPath は飲食店一覧・店舗ページだけに一致する', () => {
    expect(isShopListPath('/shoplist')).toBe(true)
    expect(isShopListPath('/shoplist/')).toBe(true)
    expect(isShopListPath('/shoplists')).toBe(false)
    expect(parseShopIdFromPath('/s/shop1')).toBe('shop1')
    expect(parseShopIdFromPath('/s/shop1/')).toBe('shop1')
    expect(parseShopIdFromPath('/s/shop1/menu')).toBeNull()
    expect(parseShopIdFromPath('/shoplist')).toBeNull()
  })

  it('resolveDocumentTitle は飲食店一覧と店舗ページの名前を返す', async () => {
    await expect(resolveDocumentTitle(createDocumentTitleRoute('/shoplist'))).resolves.toBe(
      formatDocumentTitle('飲食店一覧'),
    )
    await expect(resolveDocumentTitle(createDocumentTitleRoute('/s/shop1'))).resolves.toBe(
      formatDocumentTitle('カレーの店'),
    )
    await expect(resolveDocumentTitle(createDocumentTitleRoute('/s/unknown'))).resolves.toBe(DEFAULT_DOCUMENT_TITLE)
  })
})
