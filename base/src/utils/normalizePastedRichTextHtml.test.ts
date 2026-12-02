// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { normalizePastedRichTextHtml } from './normalizePastedRichTextHtml'

describe('normalizePastedRichTextHtml', () => {
  it('h1・h2・h4〜h6 を h3 にそろえる', () => {
    const out = normalizePastedRichTextHtml('<h1>a</h1><h2>b</h2><h3>c</h3><h4>d</h4><h6><strong>e</strong></h6>')
    expect(out).toBe('<h3>a</h3><h3>b</h3><h3>c</h3><h3>d</h3><h3><strong>e</strong></h3>')
  })

  it('貼り付け元の文字色を外し、ほかの style は残す', () => {
    const out = normalizePastedRichTextHtml(
      '<p><span style="color: rgb(0, 0, 0); text-decoration: underline;">a</span><span style="color: red">b</span></p>',
    )
    expect(out).toBe('<p><span style="text-decoration: underline;">a</span><span>b</span></p>')
  })

  it('空文字はそのまま返す', () => {
    expect(normalizePastedRichTextHtml('')).toBe('')
  })
})
