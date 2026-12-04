import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UserCredential } from 'firebase/auth'

const mocks = vi.hoisted(() => ({
  signInByProviderService: vi.fn(),
  isPopupCancelledError: vi.fn(),
  signInWithPendingProviderLink: vi.fn(),
  resolveAuthErrorNavigation: vi.fn(),
  resolveAuthSuccessNavigation: vi.fn(),
}))

vi.mock('@shokujii/base/utils/providerService', () => ({
  signInByProviderService: mocks.signInByProviderService,
  isPopupCancelledError: mocks.isPopupCancelledError,
}))

vi.mock('@shokujii/base/utils/redirect', () => ({
  signInWithPendingProviderLink: mocks.signInWithPendingProviderLink,
}))

vi.mock('@/router/authReturnNavigation', () => ({
  resolveAuthErrorNavigation: mocks.resolveAuthErrorNavigation,
  resolveAuthSuccessNavigation: mocks.resolveAuthSuccessNavigation,
}))

import { startSnsAuthEntry } from '@/utils/snsAuthEntry'

const credential = { providerId: 'google.com', operationType: 'signIn' } as UserCredential

describe('startSnsAuthEntry', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.isPopupCancelledError.mockReturnValue(false)
    // signInWithPendingProviderLink は渡された signIn をそのまま呼ぶ
    mocks.signInWithPendingProviderLink.mockImplementation((signIn: () => Promise<UserCredential>) => signIn())
  })

  it('呼び出し直後に（await を挟まず）指定プロバイダでログインを開始する', () => {
    mocks.signInByProviderService.mockReturnValue(new Promise(() => {}))

    void startSnsAuthEntry('/login', {}, 'twitter.com')

    expect(mocks.signInByProviderService).toHaveBeenCalledWith('twitter.com')
  })

  it('成功時はリダイレクト復帰時と同じ後処理で遷移先を決める', async () => {
    mocks.signInByProviderService.mockResolvedValue(credential)
    mocks.resolveAuthSuccessNavigation.mockResolvedValue({ path: '/register', query: { a: '1' } })

    const result = await startSnsAuthEntry('/login', { a: '1' }, 'google.com')

    expect(mocks.resolveAuthSuccessNavigation).toHaveBeenCalledWith(
      { path: '/login', query: { a: '1' } },
      credential,
      false,
    )
    expect(result).toEqual({ status: 'completed', navigation: { path: '/register', query: { a: '1' } } })
  })

  it('/register から呼んだときは /register として後処理する', async () => {
    mocks.signInByProviderService.mockResolvedValue(credential)
    mocks.resolveAuthSuccessNavigation.mockResolvedValue('/')

    await startSnsAuthEntry('/register', {}, 'facebook.com')

    expect(mocks.resolveAuthSuccessNavigation).toHaveBeenCalledWith({ path: '/register', query: {} }, credential, false)
  })

  it('ポップアップを閉じたときは cancelled を返し、エラー処理をしない', async () => {
    const error = { code: 'auth/popup-closed-by-user' }
    mocks.signInByProviderService.mockRejectedValue(error)
    mocks.isPopupCancelledError.mockReturnValue(true)

    const result = await startSnsAuthEntry('/login', {}, 'google.com')

    expect(result).toEqual({ status: 'cancelled' })
    expect(mocks.resolveAuthErrorNavigation).not.toHaveBeenCalled()
    expect(mocks.resolveAuthSuccessNavigation).not.toHaveBeenCalled()
  })

  it('失敗時はリダイレクト復帰時と同じエラー処理で遷移先を決める', async () => {
    const error = { code: 'auth/account-exists-with-different-credential' }
    mocks.signInByProviderService.mockRejectedValue(error)
    mocks.resolveAuthErrorNavigation.mockResolvedValue({ path: '/register', query: { pid1: 'x', pid2: 'y' } })

    const result = await startSnsAuthEntry('/login', {}, 'twitter.com')

    expect(mocks.resolveAuthErrorNavigation).toHaveBeenCalledWith({ path: '/login', query: {} }, error, null)
    expect(result).toEqual({ status: 'completed', navigation: { path: '/register', query: { pid1: 'x', pid2: 'y' } } })
  })
})
