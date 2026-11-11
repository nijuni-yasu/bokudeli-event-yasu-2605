/**
 * Storage 画像の上書きリサイズの対象と設定。
 * 仕様: documents/実装メモ/Storage画像のリサイズ.md
 *
 * パターンは common/src/utils/storagePaths.ts のヘルパーと一致させること（テストで照合している）。
 * bokudeli-event-batch の backfill task にも同じパターンを複製しているため、変更時は両方を更新する。
 */

/** 公開画像。固定パスに上書きされるため、差し替えが遅れないよう 1 時間に留める */
const PUBLIC_CACHE_CONTROL = 'public, max-age=3600'
/** メンバー限定 read の画像。共有キャッシュに載せないため private。パスは追記のみで上書きされない */
const PRIVATE_CACHE_CONTROL = 'private, max-age=86400'

/**
 * 処理済みを示す customMetadata のキーと値。
 * 値を上げるだけでは再処理に使えない（縮小済みの本体で `_originals/` を上書きし、本当の元画像を失う）。
 * 方針を変えて再処理するときは、`_originals/` を入力にする手順を別途用意する（実装メモ §3 参照）
 */
export const IMAGE_PROCESSED_METADATA_KEY = 'image_processed'
export const IMAGE_PROCESSED_VERSION = 'v1'

/** 長辺が上限以下でも、これを超えるサイズなら同寸で再エンコードする */
export const IMAGE_RECOMPRESS_THRESHOLD_BYTES = 1024 * 1024

/** これを超えるファイルは読まずにマーカーだけ付ける（メモリ不足でインスタンスごと落ちないように）。チャット添付の上限は 10MB */
export const IMAGE_MAX_INPUT_BYTES = 30 * 1024 * 1024

export type ImageResizeTargetKind =
  | 'eventCover'
  | 'eventMenuImage'
  | 'communityIcon'
  | 'communityCover'
  | 'communityAlbumItem'
  | 'shopCover'
  | 'menuImage'
  | 'chatAttachment'

export type ImageResizeTarget = {
  kind: ImageResizeTargetKind
  /** 長辺の上限（px） */
  maxSize: number
  cacheControl: string
}

const SEGMENT = '[^/]+'

const IMAGE_RESIZE_TARGETS: readonly (ImageResizeTarget & { pattern: RegExp })[] = [
  {
    kind: 'eventCover',
    pattern: new RegExp(`^communities/${SEGMENT}/events/${SEGMENT}/cover$`),
    maxSize: 1600,
    cacheControl: PUBLIC_CACHE_CONTROL,
  },
  {
    kind: 'eventMenuImage',
    pattern: new RegExp(`^communities/${SEGMENT}/events/${SEGMENT}/menus/${SEGMENT}/image$`),
    maxSize: 800,
    cacheControl: PUBLIC_CACHE_CONTROL,
  },
  {
    kind: 'communityIcon',
    pattern: new RegExp(`^communities/${SEGMENT}/community/icon$`),
    maxSize: 400,
    cacheControl: PUBLIC_CACHE_CONTROL,
  },
  {
    kind: 'communityCover',
    pattern: new RegExp(`^communities/${SEGMENT}/community/cover$`),
    maxSize: 1600,
    cacheControl: PUBLIC_CACHE_CONTROL,
  },
  {
    kind: 'communityAlbumItem',
    pattern: new RegExp(`^communities/${SEGMENT}/album_items/${SEGMENT}$`),
    maxSize: 1600,
    cacheControl: PUBLIC_CACHE_CONTROL,
  },
  {
    kind: 'shopCover',
    pattern: new RegExp(`^partners/${SEGMENT}/shops/${SEGMENT}/cover$`),
    maxSize: 1600,
    cacheControl: PUBLIC_CACHE_CONTROL,
  },
  {
    kind: 'menuImage',
    pattern: new RegExp(`^partners/${SEGMENT}/menus/${SEGMENT}/image$`),
    maxSize: 800,
    cacheControl: PUBLIC_CACHE_CONTROL,
  },
  {
    kind: 'chatAttachment',
    pattern: new RegExp(`^chat_rooms/${SEGMENT}/${SEGMENT}/${SEGMENT}$`),
    maxSize: 1600,
    cacheControl: PRIVATE_CACHE_CONTROL,
  },
]

/** パスがリサイズ対象なら設定を返す。対象外（`_originals/` 配下を含む）は null */
export const findImageResizeTarget = (storagePath: string): ImageResizeTarget | null => {
  const target = IMAGE_RESIZE_TARGETS.find((t) => t.pattern.test(storagePath))
  if (target == null) {
    return null
  }
  return { kind: target.kind, maxSize: target.maxSize, cacheControl: target.cacheControl }
}
