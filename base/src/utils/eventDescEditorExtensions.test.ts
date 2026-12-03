// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { Editor } from '@tiptap/vue-3'
import { buildEventDescExtensions, insertUploadedImages } from './eventDescEditorExtensions'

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

  it('ドラッグで変えた小数の画像サイズは整数で書き出す', () => {
    const editor = new Editor({
      extensions: buildEventDescExtensions(),
      content: '<p><img src="https://example.com/a.png"></p>',
    })
    editors.push(editor)
    editor.chain().setNodeSelection(1).updateAttributes('image', { width: 320.4, height: 213.6 }).run()
    expect(editor.getHTML()).toBe('<p><img src="https://example.com/a.png" width="320" height="214"></p>')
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

describe('insertUploadedImages', () => {
  const createEditor = (html: string) => {
    const editor = new Editor({ extensions: buildEventDescExtensions(), content: html })
    editors.push(editor)
    return editor
  }

  /** 呼び出し側から完了させられるアップロード */
  const deferredUpload = () => {
    let resolve: (_src: string) => void = () => {}
    const upload = () =>
      new Promise<string>((r) => {
        resolve = r
      })
    return { upload, finish: (src: string) => resolve(src) }
  }

  const file = new File(['x'], 'a.png', { type: 'image/png' })

  it('アップロード中に別の文章を選択しても、その文章を置き換えず開始時の位置に入れる', async () => {
    const editor = createEditor('<p>abcdef</p>')
    editor.commands.setTextSelection(3) // ab|cdef
    const { upload, finish } = deferredUpload()
    const pending = insertUploadedImages(editor, [file], upload)
    editor.commands.setTextSelection({ from: 5, to: 7 }) // "ef" を選択
    finish('https://example.com/a.png')
    await pending
    expect(editor.getHTML()).toBe('<p>ab<img src="https://example.com/a.png">cdef</p>')
  })

  it('アップロード中に手前へ入力しても、挿入位置が追従する', async () => {
    const editor = createEditor('<p>abcdef</p>')
    editor.commands.setTextSelection(3) // ab|cdef
    const { upload, finish } = deferredUpload()
    const pending = insertUploadedImages(editor, [file], upload)
    editor.chain().insertContentAt(1, 'XY').run() // 先頭に入力
    finish('https://example.com/a.png')
    await pending
    expect(editor.getHTML()).toBe('<p>XYab<img src="https://example.com/a.png">cdef</p>')
  })

  it('アップロード中に本文を消しても、範囲外に入れようとして失敗しない', async () => {
    const editor = createEditor('<p>abcdef</p>')
    const { upload, finish } = deferredUpload()
    const pending = insertUploadedImages(editor, [file], upload, 7)
    editor.commands.setContent('<p>a</p>')
    finish('https://example.com/a.png')
    await pending
    expect(editor.getHTML()).toContain('<img src="https://example.com/a.png">')
  })

  it('複数枚は順番どおり後ろに続ける', async () => {
    const editor = createEditor('<p>ab</p>')
    editor.commands.setTextSelection(2) // a|b
    let n = 0
    await insertUploadedImages(editor, [file, file], async () => `https://example.com/${++n}.png`)
    expect(editor.getHTML()).toBe('<p>a<img src="https://example.com/1.png"><img src="https://example.com/2.png">b</p>')
  })
})

describe('画像のリサイズ（ResizableNodeView の補い）', () => {
  const mountEditor = (html: string) => {
    const element = document.createElement('div')
    document.body.appendChild(element)
    const editor = new Editor({ element, extensions: buildEventDescExtensions(), content: html })
    editors.push(editor)
    return { editor, element }
  }

  it('元に戻すと、画像の表示サイズも属性に合わせて戻る', () => {
    const { editor, element } = mountEditor('<p><img src="https://example.com/a.png" width="100" height="50"></p>')
    const img = element.querySelector<HTMLImageElement>('[data-resize-wrapper] > img')
    expect(img?.style.width).toBe('100px')

    editor.chain().setNodeSelection(1).updateAttributes('image', { width: 200, height: 100 }).run()
    expect(img?.style.width).toBe('200px')

    editor.commands.undo()
    expect(editor.getHTML()).toContain('width="100"')
    expect(img?.style.width).toBe('100px')
    expect(img?.style.height).toBe('50px')
  })

  it('ハンドルを指で動かして離すと、サイズを確定して操作を終える', () => {
    const { element } = mountEditor('<p><img src="https://example.com/a.png" width="100" height="50"></p>')
    const container = element.querySelector<HTMLElement>('[data-resize-container]')
    const handle = element.querySelector<HTMLElement>('[data-resize-handle="bottom-right"]')
    expect(handle).not.toBeNull()

    const touchStart = new Event('touchstart', { bubbles: true, cancelable: true })
    Object.defineProperty(touchStart, 'touches', { value: [{ clientX: 0, clientY: 0 }] })
    handle?.dispatchEvent(touchStart)
    expect(container?.dataset.resizeState).toBe('true')

    document.dispatchEvent(new Event('touchend'))
    expect(container?.dataset.resizeState).toBe('false')
  })
})
