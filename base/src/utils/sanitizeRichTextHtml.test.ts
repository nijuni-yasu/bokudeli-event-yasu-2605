// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { sanitizeRichTextHtml } from './sanitizeRichTextHtml'

describe('sanitizeRichTextHtml', () => {
  it('空や null は空文字を返す', () => {
    expect(sanitizeRichTextHtml(null)).toBe('')
    expect(sanitizeRichTextHtml(undefined)).toBe('')
    expect(sanitizeRichTextHtml('')).toBe('')
  })

  it('script タグを落とす', () => {
    const out = sanitizeRichTextHtml('<p>本文</p><script>alert(1)</script>')
    expect(out).toBe('<p>本文</p>')
  })

  it('イベントハンドラ属性を落とす', () => {
    const out = sanitizeRichTextHtml('<img src="https://example.com/a.png" onerror="alert(1)">')
    expect(out).not.toContain('onerror')
    expect(out).toContain('src="https://example.com/a.png"')
  })

  it('javascript: の URL を落とす', () => {
    const out = sanitizeRichTextHtml('<a href="javascript:alert(1)">x</a>')
    expect(out).not.toContain('javascript:')
  })

  it('iframe・style・form 要素を落とす', () => {
    const out = sanitizeRichTextHtml(
      '<iframe src="https://example.com"></iframe><style>p{}</style><form><input></form><p>残る</p>',
    )
    expect(out).toBe('<p>残る</p>')
  })

  it('見出し・段落・リンク・画像・書式は残す', () => {
    const html =
      '<h3>見出し</h3><p><strong>太字</strong><em>斜体</em><span style="text-decoration: underline;">下線</span><s>取消</s>' +
      '<span style="color: #ff4c51;">赤</span></p>' +
      '<ul><li>a</li></ul><ol><li>b</li></ol>' +
      '<p><a href="https://example.com">リンク</a></p>' +
      '<p><img src="https://example.com/a.png" alt="写真" width="600" height="400"></p>'
    expect(sanitizeRichTextHtml(html)).toBe(html)
  })

  it('番号付きリストの開始番号と番号形式を残す', () => {
    const html = '<ol start="3" type="a"><li>c</li></ol>'
    expect(sanitizeRichTextHtml(html)).toBe(html)
  })

  it('過去データの表は残す', () => {
    const html = '<table><tbody><tr><td colspan="2">セル</td></tr></tbody></table>'
    expect(sanitizeRichTextHtml(html)).toBe(html)
  })

  it('target=_blank のリンクに rel=noopener noreferrer を付ける', () => {
    const out = sanitizeRichTextHtml('<a href="https://example.com" target="_blank">x</a>')
    expect(out).toContain('rel="noopener noreferrer"')
  })
})
