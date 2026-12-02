import type { Editor, Extensions } from '@tiptap/vue-3'
import type { Transaction } from '@tiptap/pm/state'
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
    // TinyMCE と同じく段落内に置く（過去データの <p><img></p> を崩さない）
    Image.configure({ inline: true }),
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
