import { beforeEach, describe, expect, it, vi } from 'vitest'
import { convertStoragePathToURL, uploadImage } from './storage.js'

const { uploadBytesMock } = vi.hoisted(() => ({ uploadBytesMock: vi.fn() }))

vi.mock('@shokujii/base/firebase', () => ({
  storage: { app: { options: { storageBucket: 'test-bucket' } } },
  FIREBASE_STORAGE_BASE_URL: 'https://firebasestorage.googleapis.com/v0/',
}))

vi.mock('firebase/storage', () => ({
  ref: (_storage: unknown, path: string) => ({ fullPath: path }),
  uploadBytes: uploadBytesMock,
  getBlob: vi.fn(),
}))

describe('convertStoragePathToURL', () => {
  const base = 'https://firebasestorage.googleapis.com/v0/b/test-bucket/o/communities%2Fc1%2Falbum_items%2Fa1?alt=media'

  it('バージョンなしでは alt=media だけを付ける', () => {
    expect(convertStoragePathToURL('communities/c1/album_items/a1')).toBe(base)
  })

  it('バージョンを &v= で付ける', () => {
    expect(convertStoragePathToURL('communities/c1/album_items/a1', 1700000000000)).toBe(`${base}&v=1700000000000`)
  })

  it('バージョンが 0 以下なら付けない', () => {
    expect(convertStoragePathToURL('communities/c1/album_items/a1', 0)).toBe(base)
  })
})

describe('uploadImage', () => {
  const file = new File(['x'], 'a.png', { type: 'image/png' })

  beforeEach(() => {
    uploadBytesMock.mockReset()
    uploadBytesMock.mockResolvedValue(undefined)
  })

  it('cacheControl を指定しなければメタデータを渡さない（リサイズ対象は Functions が付ける）', async () => {
    await uploadImage(file, 'communities/c1/community/cover')

    expect(uploadBytesMock).toHaveBeenCalledWith({ fullPath: 'communities/c1/community/cover' }, file, undefined)
  })

  it('cacheControl を指定するとメタデータに渡す', async () => {
    await uploadImage(file, 'communities/c1/events/e1/tinymce/u1', { cacheControl: 'public, max-age=31536000' })

    expect(uploadBytesMock).toHaveBeenCalledWith({ fullPath: 'communities/c1/events/e1/tinymce/u1' }, file, {
      cacheControl: 'public, max-age=31536000',
    })
  })
})
