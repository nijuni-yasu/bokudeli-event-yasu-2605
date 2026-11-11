import { describe, expect, it, vi } from 'vitest'
import { copyStorageImageWithOriginal, type CopyableStorageBucket } from './storageImageCopy.js'

vi.mock('./logger.js', () => ({
  createModuleLogger: () => ({ warn: vi.fn(), info: vi.fn(), error: vi.fn() }),
}))

type Behavior = { exists?: boolean; failExists?: boolean; failDelete?: boolean; failCopy?: boolean }

/** 呼び出し順を記録する Bucket の代役 */
const createBucket = (behaviors: Record<string, Behavior>) => {
  const calls: string[] = []
  const bucket: CopyableStorageBucket = {
    file: (name) => {
      const behavior = behaviors[name] ?? {}
      return {
        exists: async () => {
          calls.push(`exists ${name}`)
          if (behavior.failExists === true) throw new Error('exists failed')
          return [behavior.exists ?? false]
        },
        delete: async () => {
          calls.push(`delete ${name}`)
          if (behavior.failDelete === true) throw new Error('delete failed')
        },
        copy: async (destinationPath) => {
          calls.push(`copy ${name} -> ${destinationPath}`)
          if (behavior.failCopy === true) throw new Error('copy failed')
        },
      }
    },
  }
  return { bucket, calls }
}

const SRC = 'partners/p1/menus/m1/image'
const DEST = 'communities/c1/events/e1/menus/m1/image'

describe('copyStorageImageWithOriginal', () => {
  it('元画像があれば、本体の後に元画像をコピーする', async () => {
    const { bucket, calls } = createBucket({ [`_originals/${SRC}`]: { exists: true } })
    await copyStorageImageWithOriginal(bucket, SRC, DEST)
    expect(calls).toEqual([
      `exists _originals/${SRC}`,
      `copy ${SRC} -> ${DEST}`,
      `copy _originals/${SRC} -> _originals/${DEST}`,
    ])
  })

  it('元画像が無ければ、本体コピーの前にコピー先の古い元画像を消す', async () => {
    const { bucket, calls } = createBucket({})
    await copyStorageImageWithOriginal(bucket, SRC, DEST)
    expect(calls).toEqual([`exists _originals/${SRC}`, `delete _originals/${DEST}`, `copy ${SRC} -> ${DEST}`])
  })

  it('元画像の確認・削除・コピーが失敗しても、本体はコピーして成功扱いにする', async () => {
    for (const behaviors of [
      { [`_originals/${SRC}`]: { failExists: true } },
      { [`_originals/${DEST}`]: { failDelete: true } },
      { [`_originals/${SRC}`]: { exists: true, failCopy: true } },
    ]) {
      const { bucket, calls } = createBucket(behaviors)
      await expect(copyStorageImageWithOriginal(bucket, SRC, DEST)).resolves.toBeUndefined()
      expect(calls).toContain(`copy ${SRC} -> ${DEST}`)
    }
  })

  it('元画像の確認に失敗したときは、元画像をコピーしない', async () => {
    const { bucket, calls } = createBucket({ [`_originals/${SRC}`]: { failExists: true } })
    await copyStorageImageWithOriginal(bucket, SRC, DEST)
    expect(calls).not.toContain(`copy _originals/${SRC} -> _originals/${DEST}`)
  })

  it('本体のコピーが失敗したら例外を投げる', async () => {
    const { bucket } = createBucket({ [SRC]: { failCopy: true } })
    await expect(copyStorageImageWithOriginal(bucket, SRC, DEST)).rejects.toThrow('copy failed')
  })
})
