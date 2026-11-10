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

/**
 * 元ファイルの削除イベントで、退避した元画像を消してよいか。
 * 削除より後に作られた（または更新された）元画像は、再アップロードやコピーで作り直されたものなので残す。
 */
export const shouldDeleteOriginalImage = (params: {
  originalUpdatedAt: string | undefined
  deletedAt: string
}): boolean => {
  if (params.originalUpdatedAt == null) {
    return false
  }
  const originalUpdatedAt = DateTime.fromISO(params.originalUpdatedAt)
  const deletedAt = DateTime.fromISO(params.deletedAt)
  if (!originalUpdatedAt.isValid || !deletedAt.isValid) {
    return false
  }
  return originalUpdatedAt <= deletedAt
}
