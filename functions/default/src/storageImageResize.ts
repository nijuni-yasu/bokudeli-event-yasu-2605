import type { Bucket } from '@google-cloud/storage'
import { onObjectDeleted, onObjectFinalized, type StorageEvent } from 'firebase-functions/v2/storage'
import { getStorage } from 'firebase-admin/storage'
import { getOriginalImageStoragePath } from '@shokujii/common/utils/storagePaths.js'
import { createModuleLogger } from './utils/logger.js'
import { getImageMimeType, inspectImage, optimizeImage, type ImageInspection } from './utils/image.js'
import {
  IMAGE_MAX_INPUT_BYTES,
  IMAGE_PROCESSED_METADATA_KEY,
  IMAGE_PROCESSED_VERSION,
  findImageResizeTarget,
} from './utils/imageResizeTargets.js'
import {
  buildOriginalImageCustomMetadata,
  isOriginalImageStale,
  isSkippedImageContentType,
  planImageProcessing,
  shouldReplaceWithOptimized,
} from './utils/storageImageResizePlan.js'
import { isTransientStorageError } from './utils/storageTransientError.js'

const logger = createModuleLogger('storageImageResize')

const hasErrorCode = (error: unknown, code: number): boolean =>
  typeof error === 'object' && error != null && 'code' in error && error.code === code

/**
 * `_originals/` の元画像が基準時刻より前のもの（古い世代の退避）なら削除する。
 * @returns 削除したか
 */
const deleteStaleOriginalImage = async (
  bucket: Bucket,
  storagePath: string,
  referenceAt: Date | string | undefined,
): Promise<boolean> => {
  const originalFile = bucket.file(getOriginalImageStoragePath(storagePath))
  let originalUpdatedAt: string | undefined
  let originalGeneration: string | number | undefined
  try {
    const [metadata] = await originalFile.getMetadata()
    originalUpdatedAt = metadata.updated
    originalGeneration = metadata.generation
  } catch (error) {
    if (hasErrorCode(error, 404)) {
      return false
    }
    throw error
  }

  if (!isOriginalImageStale({ originalUpdatedAt, referenceAt })) {
    return false
  }

  try {
    await originalFile.delete({ ignoreNotFound: true, ifGenerationMatch: originalGeneration })
  } catch (error) {
    if (hasErrorCode(error, 412)) {
      // 確認後に退避し直された（再アップロード・コピー）ので残す
      return false
    }
    throw error
  }
  return true
}

/**
 * 一時エラー（通信の切断・429・5xx 等）は投げ直し、関数の再試行（`retry: true`）でやり直させる（#2518）。
 * それ以外の例外は再実行しても直らず、再試行が長く続くだけなので、error ログを残して正常終了する。
 * このときマーカーは付かないため、backfill の残件確認で拾える。
 */
const retryOnlyTransientErrors =
  (handler: (event: StorageEvent) => Promise<void>) =>
  async (event: StorageEvent): Promise<void> => {
    try {
      await handler(event)
    } catch (error) {
      const logContext = { path: event.data.name, generation: event.data.generation, error }
      if (isTransientStorageError(error)) {
        logger.warn('Transient error; retrying', logContext)
        throw error
      }
      logger.error('Failed to process image; not retrying', logContext)
    }
  }

/**
 * 対象パスの画像を同じパスに上書きリサイズし、元画像を `_originals/` に退避する。
 * 対象・上限・cacheControl は utils/imageResizeTargets.ts。仕様: documents/実装メモ/Storage画像のリサイズ.md
 *
 * 1 つの処理（リサイズ）をパスごとの設定値で動かすため、1 関数にまとめている（README の Storage トリガー方針参照）。
 * 上書き保存で再発火するが、customMetadata の処理済みマーカーで即 return する。
 * 一時エラーで失敗したら再試行する。世代を固定して読み書きし、各段階が前提条件で冪等なので、やり直しても古い内容で上書きしない。
 */
export const resizeStorageImage = onObjectFinalized(
  // 1 枚最大 10MB（チャット添付）をデコードするため、メモリに対して同時実行数を絞る
  { region: 'asia-northeast1', memory: '2GiB', cpu: 1, concurrency: 4, timeoutSeconds: 120, retry: true },
  retryOnlyTransientErrors(async (event) => {
    const object = event.data
    const target = findImageResizeTarget(object.name)
    if (target == null || object.metadata?.[IMAGE_PROCESSED_METADATA_KEY] === IMAGE_PROCESSED_VERSION) {
      // 対象外・処理済みは頻繁に起きるのでログを出さない
      return
    }

    const bucket = getStorage().bucket(object.bucket)
    // 処理中に再アップロードされた場合に古い内容で上書きしないよう、世代を固定して読み書きする
    const sourceFile = bucket.file(object.name, { generation: object.generation })
    const file = bucket.file(object.name)
    const processedMetadata = { ...object.metadata, [IMAGE_PROCESSED_METADATA_KEY]: IMAGE_PROCESSED_VERSION }
    const logContext = { path: object.name, kind: target.kind, generation: object.generation }

    /**
     * 書き換えずに cacheControl とマーカーだけ付ける。
     * この世代の元画像は本体そのものなので、前の世代で退避した元画像が残っていれば消す
     * （残すとコピー処理で本体と別の画像がセットで複製され、元画像からの再生成で別の画像に戻る）。
     * 消してからマーカーを付ける。逆順だと、削除が一時エラーで落ちたときにマーカーだけ残り、食い違いが固定される。
     * 時刻と世代の条件があるため、この世代より新しい退避は消さない。
     */
    const markOnly = async (reason: string): Promise<void> => {
      const deletedStaleOriginal = await deleteStaleOriginalImage(bucket, object.name, object.timeCreated)
      try {
        await file.setMetadata(
          { cacheControl: target.cacheControl, metadata: processedMetadata },
          { ifGenerationMatch: object.generation, ifMetagenerationMatch: object.metageneration },
        )
      } catch (error) {
        if (hasErrorCode(error, 412)) {
          logger.info('Object changed during processing; skipped marking', logContext)
          return
        }
        throw error
      }
      logger.info('Marked image without rewriting', { ...logContext, reason, deletedStaleOriginal })
    }

    if (isSkippedImageContentType(object.contentType)) {
      await markOnly('skippedContentType')
      return
    }

    if (object.size > IMAGE_MAX_INPUT_BYTES) {
      // communities/ と partners/ は Rules にサイズ上限が無い。巨大なファイルでメモリ不足にならないよう読まない
      await markOnly('tooLarge')
      return
    }

    let imageBuffer: Buffer
    try {
      const [buffer] = await sourceFile.download()
      imageBuffer = buffer
    } catch (error) {
      if (hasErrorCode(error, 404)) {
        logger.info('Object no longer exists', logContext)
        return
      }
      throw error
    }

    let inspection: ImageInspection
    try {
      inspection = await inspectImage(imageBuffer)
    } catch (error) {
      // 画像として読めないファイルは書き換えない。backfill で毎回拾わないようマーカーだけ付ける
      logger.warn('Failed to read image; leaving it as is', { ...logContext, error })
      await markOnly('unreadable')
      return
    }

    const plan = planImageProcessing({ inspection, byteSize: object.size, maxSize: target.maxSize })
    if (plan.action === 'markOnly') {
      await markOnly(plan.reason)
      return
    }

    let optimized: Buffer
    try {
      optimized = await optimizeImage(imageBuffer, target.maxSize, plan.format)
    } catch (error) {
      // ヘッダは読めても本体が壊れている（末尾が欠けた JPEG 等）と全体のデコードで失敗する。
      // マーカーを付けないと backfill のたびに拾い直されるため、書き換えずにマーカーだけ付ける
      logger.warn('Failed to decode image; leaving it as is', { ...logContext, error })
      await markOnly('undecodable')
      return
    }
    if (
      !shouldReplaceWithOptimized({
        needsResize: plan.needsResize,
        originalByteSize: object.size,
        optimizedByteSize: optimized.length,
      })
    ) {
      await markOnly('notSmaller')
      return
    }

    // 元画像を先に退避する。上書きに失敗しても、次の世代の処理で退避し直される。
    // 世代を固定しているため、上書き済みの古い世代の処理が遅れて来ても、コピーは 404 で失敗し退避先を上書きしない
    try {
      // 本文を指定した copy（rewrite）は元の編集可能メタデータを引き継がないため、必要なものを明示する
      await sourceFile.copy(bucket.file(getOriginalImageStoragePath(object.name)), {
        contentType: object.contentType,
        contentEncoding: object.contentEncoding,
        contentDisposition: object.contentDisposition,
        metadata: buildOriginalImageCustomMetadata(object.metadata),
      })
    } catch (error) {
      if (hasErrorCode(error, 404)) {
        logger.info('Object was replaced before backing up; skipped', logContext)
        return
      }
      throw error
    }

    try {
      await file.save(optimized, {
        resumable: false,
        metadata: {
          contentType: getImageMimeType(plan.format),
          cacheControl: target.cacheControl,
          metadata: processedMetadata,
        },
        preconditionOpts: { ifGenerationMatch: object.generation },
      })
    } catch (error) {
      if (hasErrorCode(error, 412)) {
        logger.info('Object changed during processing; skipped overwrite', logContext)
        return
      }
      throw error
    }

    logger.info('Resized image', {
      ...logContext,
      format: plan.format,
      width: inspection.width,
      height: inspection.height,
      beforeBytes: object.size,
      afterBytes: optimized.length,
    })
  }),
)

/**
 * 対象パスの画像が削除されたら、`_originals/` に退避した元画像も削除する。
 *
 * 上書き（再アップロード・リサイズ保存・コピー）でも旧世代の削除イベントが届くため、
 * 本体がまだ存在する場合と、削除より後に退避し直された元画像は消さない。
 */
export const deleteStorageImageOriginal = onObjectDeleted(
  { region: 'asia-northeast1', memory: '256MiB' },
  async (event) => {
    const object = event.data
    if (findImageResizeTarget(object.name) == null) {
      return
    }

    const bucket = getStorage().bucket(object.bucket)
    const [exists] = await bucket.file(object.name).exists()
    if (exists) {
      return
    }

    if (await deleteStaleOriginalImage(bucket, object.name, event.time)) {
      logger.info('Deleted original image', { path: object.name })
    }
  },
)
