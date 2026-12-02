import { describe, expect, it } from 'vitest'
import { normalizeLinkUrl } from './normalizeLinkUrl'

describe('normalizeLinkUrl', () => {
  it('http / https はそのまま返す', () => {
    expect(normalizeLinkUrl('https://example.com/a?b=1')).toBe('https://example.com/a?b=1')
    expect(normalizeLinkUrl(' http://example.com ')).toBe('http://example.com')
  })

  it('スキームが無ければ https:// を補う', () => {
    expect(normalizeLinkUrl('example.com/path')).toBe('https://example.com/path')
  })

  it('http / https 以外のスキームは null', () => {
    expect(normalizeLinkUrl('javascript:alert(1)')).toBeNull()
    expect(normalizeLinkUrl('data:text/html,x')).toBeNull()
  })

  it('区切りが不完全な http(s) は null', () => {
    expect(normalizeLinkUrl('https:example.com/path')).toBeNull()
    expect(normalizeLinkUrl('https:/example.com/path')).toBeNull()
    expect(normalizeLinkUrl('http:example.com')).toBeNull()
  })

  it('host:port はスキームとみなさず https:// を補う', () => {
    expect(normalizeLinkUrl('localhost:3000/a')).toBe('https://localhost:3000/a')
  })

  it('空は null', () => {
    expect(normalizeLinkUrl('   ')).toBeNull()
  })
})
