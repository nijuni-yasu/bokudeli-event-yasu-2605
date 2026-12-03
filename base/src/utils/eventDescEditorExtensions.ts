import type { Attribute, Editor, Extensions } from '@tiptap/vue-3'
import type { Transaction } from '@tiptap/pm/state'
import type { NodeView } from '@tiptap/pm/view'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import { Color, TextStyle } from '@tiptap/extension-text-style'
import FileHandler, { type FileHandlerOptions } from '@tiptap/extension-file-handler'

/** 本文画像をアップロードし、表示用 URL を返す。失敗時は画面に出すメッセージを持つ Error を投げる */
export type EventDescImageUploader = (_file: File) => Promise<string>

export type EventDescTransactionListener = (_props: { transaction: Transaction }) => void

/**
 * 画像を挿入する先のエディタ。FileHandler のコールバックは @tiptap/core の Editor を渡し、
 * Vue 版 Editor とは on() の戻り値型が合わないため、使うメンバーだけを構造的に定義する。
 */
export type EventDescImageInsertTarget = Pick<Editor, 'chain' | 'state'> & {
  on: (_event: 'transaction', _fn: EventDescTransactionListener) => unknown
  off: (_event: 'transaction', _fn: EventDescTransactionListener) => unknown
}

export const EVENT_DESC_IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']

/** ドラッグで画像サイズを変えるときの最小辺（px） */
const IMAGE_MIN_SIZE = 50

/**
 * 画像の width / height 属性。ドラッグで変えた値は小数になるため、HTML へは整数にして書き出す。
 * 過去データの文字列（"600" 等）はそのまま残す。
 */
const imageSizeAttribute = (name: 'width' | 'height'): Attribute => ({
  default: null,
  renderHTML: (attributes: Record<string, unknown>) => {
    const value = attributes[name]
    if (value == null || value === '') return {}
    return { [name]: typeof value === 'number' ? Math.round(value) : value }
  },
})

/** width / height 属性を CSS の px 値にする。未指定・数値でない値は空（自然な大きさ） */
const toCssSize = (value: unknown): string => {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return `${value}px`
  if (typeof value === 'string' && /^\d+(\.\d+)?$/.test(value)) return `${value}px`
  return ''
}

/**
 * Tiptap 3.35 の ResizableNodeView を補う。
 * - touchend を受けないため、指で動かしたサイズが確定しない → タッチ終了時に mouseup を送って確定させる
 * - update で表示サイズを付け直さないため、元に戻すと属性だけ戻る → 属性から表示サイズを付け直す
 */
const patchResizableImageView = (view: NodeView): NodeView => {
  const { dom } = view
  if (!(dom instanceof HTMLElement)) return view

  const finishTouchResize = () => {
    document.removeEventListener('touchend', finishTouchResize)
    document.removeEventListener('touchcancel', finishTouchResize)
    document.dispatchEvent(new MouseEvent('mouseup'))
  }
  // ハンドルは touchstart の伝播を止めるため、捕捉フェーズで受ける
  dom.addEventListener(
    'touchstart',
    (event) => {
      if (event.target instanceof HTMLElement && event.target.dataset.resizeHandle != null) {
        document.addEventListener('touchend', finishTouchResize)
        document.addEventListener('touchcancel', finishTouchResize)
      }
    },
    { capture: true },
  )

  const update = view.update?.bind(view)
  if (update != null) {
    view.update = (node, decorations, innerDecorations) => {
      const updated = update(node, decorations, innerDecorations)
      const img = dom.querySelector('img')
      if (updated && img != null) {
        img.style.width = toCssSize(node.attrs.width)
        img.style.height = toCssSize(node.attrs.height)
      }
      return updated
    }
  }
  return view
}

/** 角のハンドルをドラッグして縦横比を保ったまま大きさを変えられる画像（TinyMCE と同じ操作） */
const EventDescImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: imageSizeAttribute('width'),
      height: imageSizeAttribute('height'),
    }
  },
  addNodeView() {
    const render = this.parent?.()
    if (render == null) return null
    return (props) => patchResizableImageView(render(props))
  },
}).configure({
  // TinyMCE と同じく段落内に置く（過去データの <p><img></p> を崩さない）
  inline: true,
  resize: {
    enabled: true,
    directions: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
    minWidth: IMAGE_MIN_SIZE,
    minHeight: IMAGE_MIN_SIZE,
    alwaysPreserveAspectRatio: true,
  },
})

/**
 * 開催内容エディタ（#2507）のスキーマ。ツールバーで付けられる書式に限り、それ以外は読み込み時に落ちる。
 * 過去に TinyMCE で保存した HTML の見出し（h1〜h6）・文字色・下線・取り消し線・リンク・画像サイズは残す。
 */
export function buildEventDescExtensions(fileHandlers?: Pick<FileHandlerOptions, 'onDrop' | 'onPaste'>): Extensions {
  const extensions: Extensions = [
    StarterKit.configure({
      blockquote: false,
      code: false,
      codeBlock: false,
      horizontalRule: false,
      // 新規に付けられるのはツールバーの h3 のみ。過去データの他レベルは読み込めるようにする
      heading: { levels: [1, 2, 3, 4, 5, 6] },
      link: {
        openOnClick: false,
        autolink: true,
        defaultProtocol: 'https',
        protocols: ['http', 'https'],
      },
    }),
    TextStyle,
    Color,
    EventDescImage,
  ]
  if (fileHandlers != null) {
    extensions.push(FileHandler.configure({ allowedMimeTypes: EVENT_DESC_IMAGE_MIME_TYPES, ...fileHandlers }))
  }
  return extensions
}

/**
 * 画像をアップロードし、開始時の位置（ドロップ位置、または選択範囲の末尾）に挿入する。
 * アップロード中の入力・削除・選択変更で位置がずれないよう、トランザクションごとに挿入位置を写像し直す。
 * 選択中の文章は置き換えない。アップロードの失敗はそのまま投げる。
 */
export async function insertUploadedImages(
  target: EventDescImageInsertTarget,
  files: File[],
  upload: EventDescImageUploader,
  pos?: number,
): Promise<void> {
  let insertPos = pos ?? target.state.selection.to
  const follow: EventDescTransactionListener = ({ transaction }) => {
    insertPos = transaction.mapping.map(insertPos)
  }
  target.on('transaction', follow)
  try {
    for (const file of files) {
      const src = await upload(file)
      const at = Math.min(insertPos, target.state.doc.content.size)
      // 挿入したトランザクションでも follow が動き、次の画像はこの画像の後ろに続く
      target.chain().insertContentAt(at, { type: 'image', attrs: { src } }).run()
    }
  } finally {
    target.off('transaction', follow)
  }
}
