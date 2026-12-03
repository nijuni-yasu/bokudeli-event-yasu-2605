import { beforeEach, describe, expect, it, vi } from 'vitest'
import { User } from '@shokujii/common/schemas/User.js'

const transactionGetMock = vi.hoisted(() => vi.fn())
const transactionSetMock = vi.hoisted(() => vi.fn())
const userRef = vi.hoisted(() => ({ path: 'users/u1' }))

vi.mock('firebase/firestore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('firebase/firestore')>()
  return {
    ...actual,
    doc: vi.fn(() => ({ withConverter: vi.fn(() => userRef) })),
    runTransaction: vi.fn(async (_db: unknown, fn: (_transaction: unknown) => Promise<unknown>) =>
      fn({ get: transactionGetMock, set: transactionSetMock }),
    ),
  }
})

vi.mock('firebase/storage', () => ({
  ref: vi.fn(),
  uploadBytes: vi.fn(),
  getMetadata: vi.fn(),
}))

vi.mock('@shokujii/base/firebase.js', () => ({
  db: {},
  storage: {},
}))

vi.mock('@shokujii/base/stores/userImageCache.js', () => ({
  useUserImageCacheStore: () => ({}),
}))

vi.mock('@shokujii/base/utils/reportClientError.js', () => ({
  reportClientError: vi.fn(),
}))

import { updateUserImageUrl } from '@shokujii/base/stores/user.js'

describe('updateUserImageUrl', () => {
  beforeEach(() => {
    transactionGetMock.mockReset()
    transactionSetMock.mockReset()
  })

  it('最新のドキュメントを読み、画像 URL だけ差し替えて他のフィールドを残す', async () => {
    const latest = new User('u1', {
      user_name: '山田',
      user_image_url: 'gs://bucket/users/u1/old',
      participated_event_count: 3,
      friend_count: 5,
    })
    transactionGetMock.mockResolvedValue({ data: () => latest })

    await updateUserImageUrl('u1', 'gs://bucket/users/u1/avatar')

    expect(transactionGetMock).toHaveBeenCalledWith(userRef)
    expect(transactionSetMock).toHaveBeenCalledTimes(1)
    const [ref, written, options] = transactionSetMock.mock.calls[0]
    expect(ref).toBe(userRef)
    // 空の項目は converter で deleteField() になり、merge なしの set では拒否される
    expect(options).toEqual({ merge: true })
    expect(written).toBeInstanceOf(User)
    expect(written).toMatchObject({
      user_name: '山田',
      user_image_url: 'gs://bucket/users/u1/avatar',
      participated_event_count: 3,
      friend_count: 5,
    })
  })

  it('ユーザーが存在しないときは書き込まずに失敗する', async () => {
    transactionGetMock.mockResolvedValue({ data: () => undefined })

    await expect(updateUserImageUrl('u1', 'gs://bucket/users/u1/avatar')).rejects.toThrow('User not found')
    expect(transactionSetMock).not.toHaveBeenCalled()
  })
})
