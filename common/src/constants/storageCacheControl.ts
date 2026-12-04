/**
 * Storage 画像の cacheControl。
 * 指定しないと Firebase Storage は `private, max-age=0` で配信し、ブラウザキャッシュが効かない。
 * 仕様: documents/実装メモ/Storage画像のリサイズ.md「cacheControl」
 */

/**
 * 固定パスに上書きされる公開画像。差し替えが閲覧者に遅れて見えないよう 1 時間に留める。
 * 画像バージョンを URL に付けて 1 年にする対応は #2526。
 */
export const STORAGE_CACHE_CONTROL_PUBLIC_SHORT = 'public, max-age=3600'

/**
 * 表示 URL が画像ごとに変わる公開画像（追記のみのパス、または保存値のバージョンを URL に付けているもの）。
 * 同じ URL の中身が変わらないため 1 年キャッシュする。
 */
export const STORAGE_CACHE_CONTROL_PUBLIC_LONG = 'public, max-age=31536000'

/** メンバー限定 read の画像。共有キャッシュに載せないため private。パスは追記のみで上書きされない */
export const STORAGE_CACHE_CONTROL_PRIVATE = 'private, max-age=86400'
