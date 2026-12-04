import { beforeEach, describe, expect, it, vi } from 'vitest'
import { generateUserImageThumbnail } from './userImage.js'

type FinalizedEvent = { data: { bucket: string; name: string; contentType?: string } }

const { saveMock, fileMock } = vi.hoisted(() => {
  const save = vi.fn()
  return {
    saveMock: save,
    fileMock: vi.fn((name: string) => ({
      name,
      download: async () => [Buffer.from('avatar')],
      save,
    })),
  }
})

vi.mock('firebase-functions/v2/storage', () => ({
  onObjectFinalized: (_options: unknown, handler: (event: FinalizedEvent) => Promise<void>) => handler,
}))

vi.mock('firebase-admin/storage', () => ({
  getStorage: () => ({ bucket: () => ({ file: fileMock }) }),
}))

vi.mock('./utils/image.js', () => ({
  resizeImage: async (_buffer: Buffer, size: number) => Buffer.from(`thumb-${size}`),
}))

vi.mock('./utils/logger.js', () => ({
  createModuleLogger: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() }),
}))

const run = generateUserImageThumbnail as unknown as (event: FinalizedEvent) => Promise<void>

describe('generateUserImageThumbnail', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    saveMock.mockResolvedValue(undefined)
  })

  it('サムネイルを public, max-age=3600 で保存する', async () => {
    await run({ data: { bucket: 'b', name: 'users/u1/avatar', contentType: 'image/png' } })

    expect(saveMock).toHaveBeenCalledTimes(3)
    expect(fileMock.mock.calls.map(([name]) => name).filter((name) => name.includes('_thumb_'))).toEqual([
      'users/u1/avatar_thumb_small',
      'users/u1/avatar_thumb_medium',
      'users/u1/avatar_thumb_large',
    ])
    for (const [, options] of saveMock.mock.calls) {
      expect(options).toEqual({ metadata: { contentType: 'image/png', cacheControl: 'public, max-age=3600' } })
    }
  })

  it('サムネイル自身の finalize では何もしない', async () => {
    await run({ data: { bucket: 'b', name: 'users/u1/avatar_thumb_small', contentType: 'image/png' } })

    expect(saveMock).not.toHaveBeenCalled()
  })
})
