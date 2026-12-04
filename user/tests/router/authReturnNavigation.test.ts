import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FirebaseError } from 'firebase/app'
import type { UserCredential } from 'firebase/auth'

const mocks = vi.hoisted(() => ({
  fetchSignInMethodsForEmail: vi.fn(),
  getAdditionalUserInfo: vi.fn(),
  credentialFromError: vi.fn(),
  updateProfileFromProviders: vi.fn(),
  recordLastLoginFromCredential: vi.fn(),
  setPendingToast: vi.fn(),
  clearPendingLinkRequest: vi.fn(),
  getRedirectPath: vi.fn(),
  resolveLinkageCompletedProviderId: vi.fn(),
  rejectNewUserOnLogin: vi.fn(),
  signOutBestEffort: vi.fn(),
  alertExistsCredential: vi.fn(),
  alertProfileLinkageFailed: vi.fn(),
  handleProfileUpdateFailure: vi.fn(),
}))

vi.mock('firebase/auth', () => ({
  getAuth: vi.fn(() => ({})),
  fetchSignInMethodsForEmail: mocks.fetchSignInMethodsForEmail,
  getAdditionalUserInfo: mocks.getAdditionalUserInfo,
}))

vi.mock('@shokujii/base/plugins/i18n/index.js', () => ({
  getI18n: () => ({ global: { t: (key: string) => key } }),
}))

vi.mock('@shokujii/base/utils/providerService', () => ({
  credentialFromError: mocks.credentialFromError,
  updateProfileFromProviders: mocks.updateProfileFromProviders,
}))

vi.mock('@shokujii/base/utils/lastLoginProvider.js', () => ({
  recordLastLoginFromCredential: mocks.recordLastLoginFromCredential,
}))

vi.mock('@shokujii/base/utils/pendingToast.js', () => ({
  setPendingToast: mocks.setPendingToast,
}))

vi.mock('@shokujii/base/utils/redirect', () => ({
  clearPendingLinkRequest: mocks.clearPendingLinkRequest,
  getRedirectPath: mocks.getRedirectPath,
  isProviderIdType: (value: string) => ['facebook.com', 'google.com', 'twitter.com'].includes(value),
  resolveLinkageCompletedProviderId: mocks.resolveLinkageCompletedProviderId,
}))

vi.mock('@/router/authEntryGuards.js', () => ({
  rejectNewUserOnLogin: mocks.rejectNewUserOnLogin,
  signOutBestEffort: mocks.signOutBestEffort,
  alertExistsCredential: mocks.alertExistsCredential,
  alertProfileLinkageFailed: mocks.alertProfileLinkageFailed,
  handleProfileUpdateFailure: mocks.handleProfileUpdateFailure,
}))

import { resolveAuthErrorNavigation, resolveAuthSuccessNavigation } from '@/router/authReturnNavigation'

const credential = { providerId: 'google.com', operationType: 'signIn' } as UserCredential
const shokujiiUser = (overrides: Record<string, string> = {}) => ({
  user_email: 'a@example.com',
  user_name: 'name',
  user_image_url: 'https://example.com/a.png',
  ...overrides,
})

describe('resolveAuthSuccessNavigation', () => {
  const alertMock = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('window', { alert: alertMock })
    mocks.getAdditionalUserInfo.mockReturnValue({ isNewUser: false })
    mocks.updateProfileFromProviders.mockResolvedValue({ data: { user: shokujiiUser() } })
    mocks.resolveLinkageCompletedProviderId.mockReturnValue(null)
    mocks.getRedirectPath.mockReturnValue(null)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('/login で新規ユーザーなら Auth ユーザーを削除して /register へ', async () => {
    mocks.getAdditionalUserInfo.mockReturnValue({ isNewUser: true })

    const result = await resolveAuthSuccessNavigation({ path: '/login', query: { q: '1' } }, credential, false)

    expect(mocks.rejectNewUserOnLogin).toHaveBeenCalledWith(credential)
    expect(alertMock).toHaveBeenCalledWith('login.not_registered')
    expect(result).toEqual({ path: '/register', query: { q: '1' } })
    expect(mocks.updateProfileFromProviders).not.toHaveBeenCalled()
  })

  it('/login で新規ユーザーの削除に失敗したらサインアウトして遷移しない', async () => {
    mocks.getAdditionalUserInfo.mockReturnValue({ isNewUser: true })
    mocks.rejectNewUserOnLogin.mockRejectedValue(new Error('delete failed'))
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const result = await resolveAuthSuccessNavigation({ path: '/login', query: {} }, credential, false)

    expect(mocks.signOutBestEffort).toHaveBeenCalled()
    expect(alertMock).toHaveBeenCalledWith('login.login_fail')
    expect(result).toBeUndefined()
  })

  it('/register で新規ユーザーなら拒否せず、プロフィールが埋まっていれば /profile へ', async () => {
    mocks.getAdditionalUserInfo.mockReturnValue({ isNewUser: true })

    const result = await resolveAuthSuccessNavigation({ path: '/register', query: {} }, credential, false)

    expect(mocks.rejectNewUserOnLogin).not.toHaveBeenCalled()
    expect(mocks.updateProfileFromProviders).toHaveBeenCalledWith(credential)
    expect(mocks.recordLastLoginFromCredential).toHaveBeenCalledWith(credential)
    expect(result).toEqual({ path: '/profile', state: { isNewUser: true } })
  })

  it('名前かアイコンが無ければ /register/complete へ', async () => {
    mocks.updateProfileFromProviders.mockResolvedValue({ data: { user: shokujiiUser({ user_image_url: '' }) } })

    const result = await resolveAuthSuccessNavigation({ path: '/login', query: {} }, credential, false)

    expect(result).toEqual({ path: '/register/complete', state: { isNewUser: false } })
  })

  it('メールアドレスが無ければ /register/email へ', async () => {
    mocks.updateProfileFromProviders.mockResolvedValue({ data: { user: shokujiiUser({ user_email: '' }) } })

    const result = await resolveAuthSuccessNavigation({ path: '/register', query: {} }, credential, false)

    expect(result).toEqual({ path: '/register/email' })
  })

  it('既存ユーザーは元いたページへ', async () => {
    mocks.getRedirectPath.mockReturnValue('/c/abc')

    const result = await resolveAuthSuccessNavigation({ path: '/login', query: {} }, credential, false)

    expect(result).toBe('/c/abc')
  })

  it('history.state の新規ユーザーフラグを引き継ぐ', async () => {
    const result = await resolveAuthSuccessNavigation({ path: '/login', query: {} }, credential, true)

    expect(result).toEqual({ path: '/profile', state: { isNewUser: true } })
  })

  it('連携完了トーストを予約する', async () => {
    mocks.resolveLinkageCompletedProviderId.mockReturnValue('facebook.com')

    await resolveAuthSuccessNavigation({ path: '/login', query: {} }, credential, false)

    expect(mocks.setPendingToast).toHaveBeenCalledWith('profile.linkage_completed', 'success')
  })

  it('プロフィール更新に失敗したら handleProfileUpdateFailure の遷移先を返す', async () => {
    const error = new Error('update failed')
    mocks.updateProfileFromProviders.mockRejectedValue(error)
    mocks.handleProfileUpdateFailure.mockResolvedValue({ path: '/login', query: {} })

    const result = await resolveAuthSuccessNavigation({ path: '/login', query: {} }, credential, false)

    expect(mocks.handleProfileUpdateFailure).toHaveBeenCalledWith('/login', {}, credential, error)
    expect(result).toEqual({ path: '/login', query: {} })
  })

  it('/profile では遷移しない', async () => {
    const result = await resolveAuthSuccessNavigation({ path: '/profile', query: {} }, credential, false)

    expect(result).toBeUndefined()
    expect(mocks.recordLastLoginFromCredential).not.toHaveBeenCalled()
  })
})

describe('resolveAuthErrorNavigation', () => {
  const alertMock = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('window', { alert: alertMock })
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const accountExistsError = () => {
    const error = new FirebaseError('auth/account-exists-with-different-credential', 'exists', {
      email: 'a@example.com',
    })
    mocks.credentialFromError.mockReturnValue({ providerId: 'twitter.com' })
    return error
  }

  it('同じメールアドレスの SNS アカウントがあれば自動連携の画面へ', async () => {
    mocks.fetchSignInMethodsForEmail.mockResolvedValue(['google.com'])

    const result = await resolveAuthErrorNavigation({ path: '/login', query: { q: '1' } }, accountExistsError(), null)

    expect(result).toEqual({ path: '/register', query: { q: '1', pid1: 'twitter.com', pid2: 'google.com' } })
  })

  it('既存がメールログインのみならパスコード画面へ', async () => {
    mocks.fetchSignInMethodsForEmail.mockResolvedValue([])

    const result = await resolveAuthErrorNavigation({ path: '/register', query: {} }, accountExistsError(), null)

    expect(result).toEqual({
      path: '/pass-code',
      state: { email: 'a@example.com', mode: 'login' },
      query: { pid: 'twitter.com' },
    })
  })

  it('その他のエラーはログイン失敗を案内して遷移しない', async () => {
    mocks.credentialFromError.mockReturnValue({ providerId: 'google.com' })

    const result = await resolveAuthErrorNavigation(
      { path: '/login', query: {} },
      new FirebaseError('auth/internal-error', 'internal'),
      null,
    )

    expect(alertMock).toHaveBeenCalledWith('login.login_fail')
    expect(result).toBeUndefined()
  })

  it('プロバイダが分からないエラーでも落ちずに汎用文言で案内する', async () => {
    mocks.credentialFromError.mockReturnValue(null)

    const result = await resolveAuthErrorNavigation(
      { path: '/login', query: {} },
      new FirebaseError('auth/network-request-failed', 'network'),
      null,
    )

    expect(alertMock).toHaveBeenCalledWith('login.login_fail_generic')
    expect(result).toBeUndefined()
  })

  it('credential-already-in-use は既存アカウントの案内を出す', async () => {
    mocks.credentialFromError.mockReturnValue({ providerId: 'facebook.com' })

    await resolveAuthErrorNavigation(
      { path: '/login', query: {} },
      new FirebaseError('auth/credential-already-in-use', 'in use'),
      null,
    )

    expect(mocks.alertExistsCredential).toHaveBeenCalledWith('facebook.com')
  })

  it('/profile では pending を破棄して連携失敗を案内する', async () => {
    mocks.credentialFromError.mockReturnValue(null)

    const result = await resolveAuthErrorNavigation(
      { path: '/profile', query: {} },
      new FirebaseError('auth/internal-error', 'internal'),
      { providerId: 'twitter.com' } as UserCredential,
    )

    expect(mocks.clearPendingLinkRequest).toHaveBeenCalled()
    expect(mocks.alertProfileLinkageFailed).toHaveBeenCalledWith('twitter.com')
    expect(result).toBeUndefined()
  })
})
