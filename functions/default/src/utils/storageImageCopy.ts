import { getOriginalImageStoragePath } from '@shokujii/common/utils/storagePaths.js'
import { createModuleLogger } from './logger.js'

const logger = createModuleLogger('storageImageCopy')

/** コピーに使う File の操作（テストで差し替えられるよう、必要なものだけに絞る） */
export type CopyableStorageFile = {
  exists(): Promise<[boolean]>
  delete(options?: { ignoreNotFound?: boolean }): Promise<unknown>
  /** 同じバケット内のパスへコピーする */
  copy(destinationPath: string): Promise<unknown>
}

export type CopyableStorageBucket = {
  file(name: string): CopyableStorageFile
}

/**
 * リサイズ対象の画像をコピーし、`_originals/` に退避した元画像もコピーする。
 * 仕様: documents/実装メモ/Storage画像のリサイズ.md
 *
 * 順序に意味がある。
 * - コピー元に元画像が無い（リサイズ不要だった・未処理）場合は、コピー先の古い元画像を本体コピーの前に消す。
 *   本体コピーの後だと、未処理の画像をコピーしたときにトリガーが作った新しい元画像を消してしまう
 * - 元画像は本体の後にコピーする。削除トリガーは「本体が存在するか」を見るため、
 *   先に本体があれば、直前の削除イベントでコピーした元画像が消されない
 *
 * 元画像側の操作は補助なので、失敗しても warn ログだけにして本体のコピー結果を優先する
 * （元画像の一時エラーでイベントのコピーやメニュースナップショットが失敗しないように）。
 *
 * @throws コピー元の本体が無い場合など、本体のコピーに失敗した場合
 */
export const copyStorageImageWithOriginal = async (
  bucket: CopyableStorageBucket,
  srcPath: string,
  destPath: string,
): Promise<void> => {
  const srcOriginal = bucket.file(getOriginalImageStoragePath(srcPath))
  const destOriginalPath = getOriginalImageStoragePath(destPath)
  const logContext = { srcPath, destPath }

  let srcOriginalExists: boolean | null = null
  try {
    const [exists] = await srcOriginal.exists()
    srcOriginalExists = exists
    if (!exists) {
      await bucket.file(destOriginalPath).delete({ ignoreNotFound: true })
    }
  } catch (error) {
    logger.warn('Failed to prepare original image for copy', { ...logContext, error })
  }

  await bucket.file(srcPath).copy(destPath)

  if (srcOriginalExists === true) {
    try {
      await srcOriginal.copy(destOriginalPath)
    } catch (error) {
      logger.warn('Failed to copy original image', { ...logContext, error })
    }
  }
}
