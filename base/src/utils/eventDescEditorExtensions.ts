import type { Extensions } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import { Color, TextStyle } from '@tiptap/extension-text-style'
import FileHandler, { type FileHandlerOptions } from '@tiptap/extension-file-handler'

/** 本文画像をアップロードし、表示用 URL を返す。失敗時は画面に出すメッセージを持つ Error を投げる */
export type EventDescImageUploader = (_file: File) => Promise<string>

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
