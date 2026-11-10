import { DateTime } from 'luxon'
import { IMAGE_RECOMPRESS_THRESHOLD_BYTES } from './imageResizeTargets.js'
import { isOptimizableImageFormat, type ImageInspection, type OptimizableImageFormat } from './image.js'

/** アニメーションを含みうるため、ダウンロード前に対象外とする contentType */
const SKIPPED_CONTENT_TYPES: readonly string[] = ['image/gif', 'image/apng']

export const isSkippedImageContentType = (contentType: string | undefined): boolean => {
  return contentType != null && SKIPPED_CONTENT_TYPES.includes(contentType)
}

export type ImageProcessingPlan =
  | { action: 'markOnly'; reason: 'unsupportedFormat' | 'animated' | 'withinLimit' }
  | { action: 'optimize'; format: OptimizableImageFormat; needsResize: boolean }

/**
 * 画像を書き換えるか、cacheControl と処理済みマーカーだけ付けるかを決める。
 * - GIF / APNG / アニメーション / 非対応形式は書き換えない
 * - 長辺が上限を超える → 縮小
 * - 上限以下でもサイズが閾値を超える → 同寸で再エンコード
 */
export const planImageProcessing = (params: {
  inspection: ImageInspection
  byteSize: number
  maxSize: number
}): ImageProcessingPlan => {
  const { inspection, byteSize, maxSize } = params
  if (!isOptimizableImageFormat(inspection.format)) {
    return { action: 'markOnly', reason: 'unsupportedFormat' }
  }
  if (inspection.isAnimated) {
    return { action: 'markOnly', reason: 'animated' }
  }
  const needsResize = Math.max(inspection.width, inspection.height) > maxSize
  if (needsResize || byteSize > IMAGE_RECOMPRESS_THRESHOLD_BYTES) {
    return { action: 'optimize', format: inspection.format, needsResize }
  }
  return { action: 'markOnly', reason: 'withinLimit' }
}

/**
 * 縮小しない（再エンコードだけ）のに小さくならなかった場合は、元のファイルを残す。
 */
export const shouldReplaceWithOptimized = (params: {
  needsResize: boolean
  originalByteSize: number
  optimizedByteSize: number
}): boolean => {
  return params.needsResize || params.optimizedByteSize < params.originalByteSize
}

type Timestamp = Date | string | undefined

const toDateTime = (value: Timestamp): DateTime | null => {
  if (value == null) {
    return null
  }
  const dateTime = typeof value === 'string' ? DateTime.fromISO(value) : DateTime.fromJSDate(value)
  return dateTime.isValid ? dateTime : null
}

/**
 * 退避した元画像が、基準時刻（本体の削除時刻、または本体の新しい世代の作成時刻）より前のものか。
 * 前のものなら古い世代の退避なので消してよい。後のものは再アップロードやコピーで退避し直されたので残す。
 * 時刻が不明・不正なときは消さない。
 */
export const isOriginalImageStale = (params: { originalUpdatedAt: Timestamp; referenceAt: Timestamp }): boolean => {
  const originalUpdatedAt = toDateTime(params.originalUpdatedAt)
  const referenceAt = toDateTime(params.referenceAt)
  if (originalUpdatedAt == null || referenceAt == null) {
    return false
  }
  return originalUpdatedAt <= referenceAt
}

/** Firebase のダウンロードトークン。これがあると Rules に関係なくトークン付き URL で読める */
const DOWNLOAD_TOKENS_METADATA_KEY = 'firebaseStorageDownloadTokens'

/**
 * 元画像を退避するときの customMetadata。ダウンロードトークンを引き継ぐと、公開画像のメタデータから得た
 * トークンで `_originals/`（Rules 上は非公開。EXIF が残る）を読めてしまうため除く。
 */
export const buildOriginalImageCustomMetadata = (
  metadata: Record<string, string> | undefined,
): Record<string, string> => {
  return Object.fromEntries(Object.entries(metadata ?? {}).filter(([key]) => key !== DOWNLOAD_TOKENS_METADATA_KEY))
}
