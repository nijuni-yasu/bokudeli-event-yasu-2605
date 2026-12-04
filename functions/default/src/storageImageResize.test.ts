import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getOriginalImageStoragePath } from '@shokujii/common/utils/storagePaths.js'
import './storageImageResize.js'

/**
 * resizeStorageImage の再試行（#2518）を、世代・メタ世代を再現したメモリ上のバケットで確かめる。
 * 一時エラーで落ちたら throw して関数の再試行に任せ、同じイベントでやり直しても
 * `_originals/` 退避・上書き・マーカー付与のどの段階も、古い内容で上書きしないことを固定する。
 */

type StoredObject = {
  generation: number
  metageneration: number
  content: string
  contentType?: string
  cacheControl?: string
  metadata: Record<string, string>
  updated: string
}

type FinalizedEvent = {
  data: {
    bucket: string
    name: string
    generation: number
    metageneration: number
    size: number
    contentType?: string
    timeCreated?: string
    metadata?: Record<string, string>
  }
}

type FailableOperation = 'download' | 'copy' | 'save' | 'setMetadata' | 'getMetadata' | 'delete'

const { finalized, storage, imageMocks, loggerMocks } = vi.hoisted(() => {
  const finalizedState: {
    options?: { retry?: boolean }
    handler?: (event: FinalizedEvent) => Promise<void>
  } = {}

  const objects = new Map<string, StoredObject>()
  /** afterWrite: 書き込みは済んだが応答が失われた（クライアントにはエラーが返る） */
  const failures: { operation: FailableOperation; name: string; error: unknown; afterWrite: boolean }[] = []
  let generationCounter = 1000
  let clock = Date.UTC(2026, 0, 1)
  const tick = (): string => {
    clock += 1000
    return new Date(clock).toISOString()
  }
  const httpError = (code: number): Error => Object.assign(new Error(`HTTP ${code}`), { code })
  const takeFailure = (operation: FailableOperation, name: string, afterWrite = false): void => {
    const index = failures.findIndex(
      (failure) => failure.operation === operation && failure.name === name && failure.afterWrite === afterWrite,
    )
    if (index !== -1) {
      const [failure] = failures.splice(index, 1)
      throw failure.error
    }
  }

  const write = (name: string, value: Omit<StoredObject, 'generation' | 'metageneration' | 'updated'>) => {
    const stored: StoredObject = { ...value, generation: ++generationCounter, metageneration: 1, updated: tick() }
    objects.set(name, stored)
    return stored
  }

  const readGeneration = (name: string, generation: number | undefined): StoredObject => {
    const stored = objects.get(name)
    if (stored == null || (generation != null && stored.generation !== generation)) {
      // バージョニングなしのバケットでは、上書きされた世代は読めない
      throw httpError(404)
    }
    return stored
  }

  const file = (name: string, options?: { generation?: number }) => ({
    name,
    download: async () => {
      takeFailure('download', name)
      return [Buffer.from(readGeneration(name, options?.generation).content)]
    },
    copy: async (
      destination: { name: string },
      copyOptions: { contentType?: string; metadata?: Record<string, string> },
    ) => {
      takeFailure('copy', name)
      const source = readGeneration(name, options?.generation)
      write(destination.name, {
        content: source.content,
        contentType: copyOptions.contentType,
        metadata: copyOptions.metadata ?? {},
      })
    },
    save: async (
      data: Buffer,
      saveOptions: {
        metadata: { contentType?: string; cacheControl?: string; metadata: Record<string, string> }
        preconditionOpts: { ifGenerationMatch: number }
      },
    ) => {
      takeFailure('save', name)
      if (objects.get(name)?.generation !== saveOptions.preconditionOpts.ifGenerationMatch) {
        throw httpError(412)
      }
      write(name, {
        content: data.toString(),
        contentType: saveOptions.metadata.contentType,
        cacheControl: saveOptions.metadata.cacheControl,
        metadata: saveOptions.metadata.metadata,
      })
      takeFailure('save', name, true)
    },
    setMetadata: async (
      metadata: { cacheControl?: string; metadata: Record<string, string> },
      preconditions: { ifGenerationMatch: number; ifMetagenerationMatch: number },
    ) => {
      takeFailure('setMetadata', name)
      const stored = objects.get(name)
      if (
        stored == null ||
        stored.generation !== preconditions.ifGenerationMatch ||
        stored.metageneration !== preconditions.ifMetagenerationMatch
      ) {
        throw httpError(412)
      }
      objects.set(name, {
        ...stored,
        cacheControl: metadata.cacheControl,
        metadata: metadata.metadata,
        metageneration: stored.metageneration + 1,
        updated: tick(),
      })
    },
    getMetadata: async () => {
      takeFailure('getMetadata', name)
      const stored = readGeneration(name, options?.generation)
      return [{ updated: stored.updated, generation: stored.generation }]
    },
    delete: async (deleteOptions: { ignoreNotFound?: boolean; ifGenerationMatch?: number }) => {
      takeFailure('delete', name)
      const stored = objects.get(name)
      if (stored == null) {
        if (deleteOptions.ignoreNotFound === true) {
          return
        }
        throw httpError(404)
      }
      if (deleteOptions.ifGenerationMatch != null && stored.generation !== deleteOptions.ifGenerationMatch) {
        throw httpError(412)
      }
      objects.delete(name)
    },
    exists: async () => [objects.has(name)],
  })

  return {
    finalized: finalizedState,
    storage: {
      objects,
      failures,
      write,
      file,
      reset: () => {
        objects.clear()
        failures.length = 0
      },
    },
    imageMocks: { inspectImage: vi.fn(), optimizeImage: vi.fn() },
    loggerMocks: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
  }
})

vi.mock('firebase-functions/v2/storage', () => ({
  onObjectFinalized: (options: { retry?: boolean }, handler: (event: FinalizedEvent) => Promise<void>) => {
    finalized.options = options
    finalized.handler = handler
    return handler
  },
  onObjectDeleted: (_options: unknown, handler: unknown) => handler,
}))

vi.mock('firebase-admin/storage', () => ({
  getStorage: () => ({ bucket: () => ({ file: storage.file }) }),
}))

vi.mock('./utils/image.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./utils/image.js')>()),
  inspectImage: imageMocks.inspectImage,
  optimizeImage: imageMocks.optimizeImage,
}))

vi.mock('./utils/logger.js', () => ({
  createModuleLogger: () => loggerMocks,
}))

const PATH = 'communities/c1/events/e1/menus/m1/image'
const ORIGINAL_PATH = getOriginalImageStoragePath(PATH)
const ORIGINAL_CONTENT = 'original-jpeg'
const OPTIMIZED_CONTENT = 'optimized-jpeg'
const PROCESSED = { image_processed: 'v1' }

const connectionReset = (): Error =>
  Object.assign(new Error('request to https://storage.googleapis.com failed, reason: read ECONNRESET'), {
    code: 'ECONNRESET',
  })

/** 対象パスに画像をアップロードし、そのとき届く finalize イベントを返す */
const upload = (content: string, metadata: Record<string, string> = { firebaseStorageDownloadTokens: 'token' }) => {
  const stored = storage.write(PATH, { content, contentType: 'image/jpeg', metadata })
  const event: FinalizedEvent = {
    data: {
      bucket: 'bucket',
      name: PATH,
      generation: stored.generation,
      metageneration: stored.metageneration,
      size: 2_000_000,
      contentType: 'image/jpeg',
      timeCreated: stored.updated,
      metadata,
    },
  }
  return event
}

const runHandler = (event: FinalizedEvent): Promise<void> => {
  if (finalized.handler == null) {
    throw new Error('resizeStorageImage handler is not registered')
  }
  return finalized.handler(event)
}

const failNext = (operation: FailableOperation, name: string, error: unknown, afterWrite = false): void => {
  storage.failures.push({ operation, name, error, afterWrite })
}

/** 1 回目で正常に処理し終えたときと同じ状態か */
const expectResized = () => {
  expect(storage.objects.get(PATH)).toMatchObject({
    content: OPTIMIZED_CONTENT,
    contentType: 'image/jpeg',
    cacheControl: 'public, max-age=3600',
    metadata: { firebaseStorageDownloadTokens: 'token', ...PROCESSED },
  })
  expect(storage.objects.get(ORIGINAL_PATH)).toMatchObject({
    content: ORIGINAL_CONTENT,
    contentType: 'image/jpeg',
    metadata: {},
  })
}

beforeEach(() => {
  storage.reset()
  vi.clearAllMocks()
  imageMocks.inspectImage.mockResolvedValue({ format: 'jpeg', width: 3000, height: 2000, isAnimated: false })
  imageMocks.optimizeImage.mockResolvedValue(Buffer.from(OPTIMIZED_CONTENT))
})

describe('resizeStorageImage の再試行設定', () => {
  it('関数の再試行を有効にしている', () => {
    expect(finalized.options?.retry).toBe(true)
  })
})

describe('resizeStorageImage の一時エラー', () => {
  it.each<[FailableOperation, string]>([
    ['download', PATH],
    ['copy', PATH],
    ['save', PATH],
  ])('%s が ECONNRESET で落ちたら throw し、同じイベントの再実行で縮小まで終える', async (operation, name) => {
    const event = upload(ORIGINAL_CONTENT)
    failNext(operation, name, connectionReset())

    await expect(runHandler(event)).rejects.toThrow('ECONNRESET')
    expect(storage.objects.get(PATH)?.content).toBe(ORIGINAL_CONTENT)
    expect(storage.objects.get(PATH)?.metadata).not.toMatchObject(PROCESSED)
    expect(loggerMocks.warn).toHaveBeenCalledWith('Transient error; retrying', expect.objectContaining({ path: PATH }))

    await runHandler(event)
    expectResized()
  })

  it.each([429, 503])('HTTP %i でも throw して再試行に任せる', async (code) => {
    const event = upload(ORIGINAL_CONTENT)
    failNext('copy', PATH, Object.assign(new Error(`HTTP ${code}`), { code }))

    await expect(runHandler(event)).rejects.toThrow(`HTTP ${code}`)

    await runHandler(event)
    expectResized()
  })

  it('マーカーだけ付ける処理が一時エラーで落ちても、再実行でマーカーが付く', async () => {
    imageMocks.inspectImage.mockResolvedValue({ format: 'jpeg', width: 100, height: 100, isAnimated: false })
    const event = upload(ORIGINAL_CONTENT)
    event.data.size = 1000
    failNext('setMetadata', PATH, connectionReset())

    await expect(runHandler(event)).rejects.toThrow('ECONNRESET')
    expect(storage.objects.get(PATH)?.metadata).not.toMatchObject(PROCESSED)

    await runHandler(event)
    expect(storage.objects.get(PATH)).toMatchObject({
      content: ORIGINAL_CONTENT,
      cacheControl: 'public, max-age=3600',
      metadata: PROCESSED,
    })
  })

  it('古い退避の削除が一時エラーで落ちたら、マーカーを付けずに throw し、再実行で消してから付ける', async () => {
    imageMocks.inspectImage.mockResolvedValue({ format: 'jpeg', width: 100, height: 100, isAnimated: false })
    storage.write(ORIGINAL_PATH, { content: 'stale-original', metadata: {} })
    const event = upload(ORIGINAL_CONTENT)
    event.data.size = 1000
    failNext('delete', ORIGINAL_PATH, Object.assign(new Error('HTTP 503'), { code: 503 }))

    await expect(runHandler(event)).rejects.toThrow('HTTP 503')
    expect(storage.objects.has(ORIGINAL_PATH)).toBe(true)
    expect(storage.objects.get(PATH)?.metadata).not.toMatchObject(PROCESSED)

    await runHandler(event)
    expect(storage.objects.has(ORIGINAL_PATH)).toBe(false)
    expect(storage.objects.get(PATH)?.metadata).toMatchObject(PROCESSED)
  })
})

describe('resizeStorageImage の再実行の冪等性', () => {
  it('処理し終えた後に同じイベントが届いても、縮小済みの本体で退避先を上書きしない', async () => {
    const event = upload(ORIGINAL_CONTENT)
    await runHandler(event)
    expectResized()
    const resizedGeneration = storage.objects.get(PATH)?.generation

    await runHandler(event)
    expectResized()
    expect(storage.objects.get(PATH)?.generation).toBe(resizedGeneration)
  })

  it('上書き保存が済んだ後に応答が失われて再実行されても、縮小済みの本体で退避先を上書きしない', async () => {
    const event = upload(ORIGINAL_CONTENT)
    failNext('save', PATH, connectionReset(), true)

    await expect(runHandler(event)).rejects.toThrow('ECONNRESET')
    expectResized()
    const resizedGeneration = storage.objects.get(PATH)?.generation

    await runHandler(event)
    expectResized()
    expect(storage.objects.get(PATH)?.generation).toBe(resizedGeneration)
  })

  it('一時エラーの後に再アップロードされたら、古いイベントの再実行は新しい画像も退避先も上書きしない', async () => {
    const oldEvent = upload(ORIGINAL_CONTENT)
    failNext('copy', PATH, connectionReset())
    await expect(runHandler(oldEvent)).rejects.toThrow('ECONNRESET')

    const newEvent = upload('new-original')
    imageMocks.optimizeImage.mockResolvedValue(Buffer.from('new-optimized'))
    await runHandler(newEvent)

    await runHandler(oldEvent)
    expect(storage.objects.get(PATH)?.content).toBe('new-optimized')
    expect(storage.objects.get(ORIGINAL_PATH)?.content).toBe('new-original')
    expect(loggerMocks.info).toHaveBeenCalledWith('Object no longer exists', expect.objectContaining({ path: PATH }))
  })

  it('マーカーだけ付けた後の再実行は、メタ世代の前提条件で止まり、退避先も消さない', async () => {
    imageMocks.inspectImage.mockResolvedValue({ format: 'jpeg', width: 100, height: 100, isAnimated: false })
    const event = upload(ORIGINAL_CONTENT)
    event.data.size = 1000
    await runHandler(event)
    const marked = storage.objects.get(PATH)

    await runHandler(event)
    expect(storage.objects.get(PATH)).toEqual(marked)
    expect(loggerMocks.info).toHaveBeenCalledWith(
      'Object changed during processing; skipped marking',
      expect.objectContaining({ path: PATH }),
    )
  })
})

describe('resizeStorageImage の恒久的なエラー', () => {
  it('権限エラー（403）は再試行しない。マーカーは付けず、error ログを残して正常終了する', async () => {
    const event = upload(ORIGINAL_CONTENT)
    failNext('copy', PATH, Object.assign(new Error('HTTP 403'), { code: 403 }))

    await expect(runHandler(event)).resolves.toBeUndefined()
    expect(storage.objects.get(PATH)?.content).toBe(ORIGINAL_CONTENT)
    expect(storage.objects.get(PATH)?.metadata).not.toMatchObject(PROCESSED)
    expect(loggerMocks.error).toHaveBeenCalledWith(
      'Failed to process image; not retrying',
      expect.objectContaining({ path: PATH }),
    )
  })

  it('壊れた画像はマーカーだけ付けて正常終了する（再試行しない）', async () => {
    imageMocks.optimizeImage.mockRejectedValue(new Error('VipsJpeg: Premature end of input file'))
    const event = upload(ORIGINAL_CONTENT)

    await expect(runHandler(event)).resolves.toBeUndefined()
    expect(storage.objects.get(PATH)).toMatchObject({ content: ORIGINAL_CONTENT, metadata: PROCESSED })
    expect(storage.objects.has(ORIGINAL_PATH)).toBe(false)
    expect(loggerMocks.error).not.toHaveBeenCalled()
  })
})
