import type { Bucket } from '@google-cloud/storage'
import { getOriginalImageStoragePath } from '@shokujii/common/utils/storagePaths.js'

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
 * @throws コピー元の本体が無い場合など、Storage 操作に失敗した場合
 */
export const copyStorageImageWithOriginal = async (
  bucket: Bucket,
  srcPath: string,
  destPath: string,
): Promise<void> => {
  const srcOriginal = bucket.file(getOriginalImageStoragePath(srcPath))
  const destOriginal = bucket.file(getOriginalImageStoragePath(destPath))
  const [srcOriginalExists] = await srcOriginal.exists()
  if (!srcOriginalExists) {
    await destOriginal.delete({ ignoreNotFound: true })
  }

  await bucket.file(srcPath).copy(bucket.file(destPath))

  if (srcOriginalExists) {
    await srcOriginal.copy(destOriginal)
  }
}
