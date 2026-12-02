// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { Editor } from '@tiptap/vue-3'
import { buildEventDescExtensions } from './eventDescEditorExtensions'

const editors: Editor[] = []

/** 過去データを開いて、そのまま保存したときの HTML */
const roundTrip = (html: string) => {
  const editor = new Editor({ extensions: buildEventDescExtensions(), content: html })
  editors.push(editor)
  return editor.getHTML()
}

afterEach(() => {
  editors.splice(0).forEach((e) => e.destroy())
})

describe('buildEventDescExtensions（TinyMCE で保存した HTML の読み込み）', () => {
  it('見出し・太字・斜体・リストを残す', () => {
    const html =
      '<h3>見出し</h3><p><strong>太字</strong><em>斜体</em></p><ul><li><p>a</p></li></ul><ol><li><p>b</p></li></ol>'
    expect(roundTrip(html)).toBe(html)
  })

  it('h1・h2 などのレベルも残す', () => {
    expect(roundTrip('<h1>a</h1><h2>b</h2><h6>c</h6>')).toBe('<h1>a</h1><h2>b</h2><h6>c</h6>')
  })

  it('TinyMCE の下線 span と文字色 span を残す', () => {
    const out = roundTrip(
      '<p><span style="text-decoration: underline;">下線</span><span style="color: #ff4c51;">赤</span><s>取消</s></p>',
    )
    expect(out).toContain('<u>下線</u>')
    // 色は CSS の正規化で rgb() 表記になる（見た目は同じ）
    expect(out).toContain('<span style="color: rgb(255, 76, 81);">赤</span>')
    expect(out).toContain('<s>取消</s>')
  })

  it('リンクの href と target を残す', () => {
    const out = roundTrip('<p><a href="https://example.com" target="_blank">リンク</a></p>')
    expect(out).toContain('href="https://example.com"')
    expect(out).toContain('target="_blank"')
  })

  it('段落内の画像の src・width・height を残す', () => {
    const out = roundTrip('<p><img src="https://example.com/a.png" alt="写真" width="600" height="400"></p>')
    expect(out).toBe('<p><img src="https://example.com/a.png" alt="写真" width="600" height="400"></p>')
  })

  it('表・背景色・フォント指定は落とし、文字は残す', () => {
    const out = roundTrip(
      '<table><tbody><tr><td>セル</td></tr></tbody></table><p><span style="background-color: yellow; font-family: serif;">本文</span></p>',
    )
    expect(out).not.toContain('<table')
    expect(out).not.toContain('background-color')
    expect(out).not.toContain('font-family')
    expect(out).toContain('セル')
    expect(out).toContain('本文')
  })

  it('script やイベントハンドラ属性は残らない', () => {
    const out = roundTrip(
      '<p>本文</p><script>alert(1)</script><p><img src="https://example.com/a.png" onerror="alert(1)"></p>',
    )
    expect(out).not.toContain('script')
    expect(out).not.toContain('onerror')
  })

  it('javascript: のリンクは残らない', () => {
    const out = roundTrip('<p><a href="javascript:alert(1)">x</a></p>')
    expect(out).not.toContain('javascript:')
  })
})
