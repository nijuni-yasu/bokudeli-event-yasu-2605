/**
 * Storage 画像の上書きリサイズの対象と設定。
 * 仕様: documents/実装メモ/Storage画像のリサイズ.md
 *
 * パターンは common/src/utils/storagePaths.ts のヘルパーと一致させること（テストで照合している）。
 * bokudeli-event-batch の backfill task にも同じパターンを複製しているため、変更時は両方を更新する。
 */

import {
  STORAGE_CACHE_CONTROL_PRIVATE,
  STORAGE_CACHE_CONTROL_PUBLIC_LONG,
  STORAGE_CACHE_CONTROL_PUBLIC_SHORT,
} from '@shokujii/common/constants/storageCacheControl.js'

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
  /**
   * リサイズ後の保存時（またはマーカー付与時）に付ける。
   * クライアントのアップロードでは付けないため、縮小前の画像は既定の `private, max-age=0` のままで長期キャッシュに載らない
   */
  cacheControl: string
}

const SEGMENT = '[^/]+'

const IMAGE_RESIZE_TARGETS: readonly (ImageResizeTarget & { pattern: RegExp })[] = [
  {
    kind: 'eventCover',
    pattern: new RegExp(`^communities/${SEGMENT}/events/${SEGMENT}/cover$`),
    maxSize: 1600,
    cacheControl: STORAGE_CACHE_CONTROL_PUBLIC_SHORT,
  },
  {
    kind: 'eventMenuImage',
    pattern: new RegExp(`^communities/${SEGMENT}/events/${SEGMENT}/menus/${SEGMENT}/image$`),
    maxSize: 800,
    cacheControl: STORAGE_CACHE_CONTROL_PUBLIC_SHORT,
  },
  {
    kind: 'communityIcon',
    pattern: new RegExp(`^communities/${SEGMENT}/community/icon$`),
    maxSize: 400,
    cacheControl: STORAGE_CACHE_CONTROL_PUBLIC_SHORT,
  },
  {
    kind: 'communityCover',
    pattern: new RegExp(`^communities/${SEGMENT}/community/cover$`),
    maxSize: 1600,
    cacheControl: STORAGE_CACHE_CONTROL_PUBLIC_SHORT,
  },
  {
    kind: 'communityAlbumItem',
    pattern: new RegExp(`^communities/${SEGMENT}/album_items/${SEGMENT}$`),
    maxSize: 1600,
    // replaceAlbumImage で同じパスに上書きされるが、表示 URL に保存値の updated_at を付けているため 1 年にできる
    cacheControl: STORAGE_CACHE_CONTROL_PUBLIC_LONG,
  },
  {
    kind: 'shopCover',
    pattern: new RegExp(`^partners/${SEGMENT}/shops/${SEGMENT}/cover$`),
    maxSize: 1600,
    cacheControl: STORAGE_CACHE_CONTROL_PUBLIC_SHORT,
  },
  {
    kind: 'menuImage',
    pattern: new RegExp(`^partners/${SEGMENT}/menus/${SEGMENT}/image$`),
    maxSize: 800,
    cacheControl: STORAGE_CACHE_CONTROL_PUBLIC_SHORT,
  },
  {
    kind: 'chatAttachment',
    pattern: new RegExp(`^chat_rooms/${SEGMENT}/${SEGMENT}/${SEGMENT}$`),
    maxSize: 1600,
    cacheControl: STORAGE_CACHE_CONTROL_PRIVATE,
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
