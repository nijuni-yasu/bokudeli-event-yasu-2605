import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { User, UserCredential } from 'firebase/auth'

const mocks = vi.hoisted(() => ({
  getAuth: vi.fn(() => ({ name: 'auth' })),
  signInWithPopup: vi.fn(),
  signInWithRedirect: vi.fn(),
  linkWithPopup: vi.fn(),
  linkWithRedirect: vi.fn(),
  reauthenticateWithPopup: vi.fn(),
  reauthenticateWithRedirect: vi.fn(),
}))

vi.mock('firebase/auth', () => {
  class MockProvider {
    scopes: string[] = []
    customParameters: Record<string, string> = {}
    addScope(scope: string) {
      this.scopes.push(scope)
    }
    setCustomParameters(params: Record<string, string>) {
      this.customParameters = params
    }
  }
  return {
    ...mocks,
    FacebookAuthProvider: class extends MockProvider {},
    GoogleAuthProvider: class extends MockProvider {},
    TwitterAuthProvider: class extends MockProvider {},
    OAuthProvider: { credentialFromError: vi.fn() },
    getAdditionalUserInfo: vi.fn(),
  }
})

vi.mock('@shokujii/base/apis/user', () => ({
  updateProfileFromProviders: vi.fn(),
}))

import {
  isPopupBlockedError,
  isPopupCancelledError,
  linkByProviderService,
  reauthenticateByProviderService,
  runPopupWithRedirectFallback,
  signInByProviderService,
} from './providerService.js'

const authError = (code: string) => Object.assign(new Error(code), { code })
const credential = { providerId: 'google.com' } as UserCredential
const user = { uid: 'user-1' } as User
/** リダイレクトはページ離脱するため解決しない Promise を返す */
const pendingForever = () => new Promise<never>(() => {})

describe('isPopupCancelledError / isPopupBlockedError', () => {
  it('ポップアップを閉じた・置き換えたエラーはキャンセル扱い', () => {
    expect(isPopupCancelledError(authError('auth/popup-closed-by-user'))).toBe(true)
    expect(isPopupCancelledError(authError('auth/cancelled-popup-request'))).toBe(true)
  })

  it('ブロック・その他のエラーはキャンセル扱いしない', () => {
    expect(isPopupCancelledError(authError('auth/popup-blocked'))).toBe(false)
    expect(isPopupCancelledError(authError('auth/network-request-failed'))).toBe(false)
    expect(isPopupCancelledError(new Error('x'))).toBe(false)
    expect(isPopupCancelledError(null)).toBe(false)
  })

  it('auth/popup-blocked だけをブロック扱いする', () => {
    expect(isPopupBlockedError(authError('auth/popup-blocked'))).toBe(true)
    expect(isPopupBlockedError(authError('auth/popup-closed-by-user'))).toBe(false)
    expect(isPopupBlockedError('auth/popup-blocked')).toBe(false)
  })
})

describe('runPopupWithRedirectFallback', () => {
  it('ポップアップが成功したらリダイレクトしない', async () => {
    const startRedirect = vi.fn(pendingForever)

    await expect(runPopupWithRedirectFallback(() => Promise.resolve(credential), startRedirect)).resolves.toBe(
      credential,
    )
    expect(startRedirect).not.toHaveBeenCalled()
  })

  it('ポップアップがブロックされたときだけリダイレクトでやり直す', async () => {
    const startRedirect = vi.fn(pendingForever)

    void runPopupWithRedirectFallback(() => Promise.reject(authError('auth/popup-blocked')), startRedirect)
    await vi.waitFor(() => expect(startRedirect).toHaveBeenCalledTimes(1))
  })

  it.each(['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/network-request-failed'])(
    '%s ではリダイレクトせずにそのまま throw する',
    async (code) => {
      const startRedirect = vi.fn(pendingForever)

      await expect(
        runPopupWithRedirectFallback(() => Promise.reject(authError(code)), startRedirect),
      ).rejects.toMatchObject({ code })
      expect(startRedirect).not.toHaveBeenCalled()
    },
  )

  it('ポップアップは await を挟まず同期的に開く', () => {
    const openPopup = vi.fn(() => Promise.resolve(credential))

    void runPopupWithRedirectFallback(openPopup, pendingForever)

    expect(openPopup).toHaveBeenCalledTimes(1)
  })
})

describe('signInByProviderService / linkByProviderService / reauthenticateByProviderService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.signInWithRedirect.mockImplementation(pendingForever)
    mocks.linkWithRedirect.mockImplementation(pendingForever)
    mocks.reauthenticateWithRedirect.mockImplementation(pendingForever)
  })

  it.each(['google.com', 'facebook.com', 'twitter.com'] as const)(
    '%s のログインは呼び出し直後にポップアップを開き、成功時はリダイレクトしない',
    async (providerId) => {
      mocks.signInWithPopup.mockResolvedValue(credential)

      const promise = signInByProviderService(providerId)
      expect(mocks.signInWithPopup).toHaveBeenCalledTimes(1)

      await expect(promise).resolves.toBe(credential)
      expect(mocks.signInWithRedirect).not.toHaveBeenCalled()
    },
  )

  it('Google はアカウント選択画面を毎回表示する', async () => {
    mocks.signInWithPopup.mockResolvedValue(credential)

    await signInByProviderService('google.com')

    const provider = mocks.signInWithPopup.mock.calls[0]?.[1] as { customParameters: Record<string, string> }
    expect(provider.customParameters).toEqual({ prompt: 'select_account' })
  })

  it('ログインのポップアップがブロックされたら同じプロバイダでリダイレクトする', async () => {
    mocks.signInWithPopup.mockRejectedValue(authError('auth/popup-blocked'))

    void signInByProviderService('google.com')

    await vi.waitFor(() => expect(mocks.signInWithRedirect).toHaveBeenCalledTimes(1))
    expect(mocks.signInWithRedirect.mock.calls[0]?.[1]).toBe(mocks.signInWithPopup.mock.calls[0]?.[1])
  })

  it('ログインのポップアップを閉じたらリダイレクトせず throw する', async () => {
    mocks.signInWithPopup.mockRejectedValue(authError('auth/popup-closed-by-user'))

    await expect(signInByProviderService('twitter.com')).rejects.toMatchObject({ code: 'auth/popup-closed-by-user' })
    expect(mocks.signInWithRedirect).not.toHaveBeenCalled()
  })

  it('連携はポップアップを開き、ブロック時は linkWithRedirect でやり直す', async () => {
    mocks.linkWithPopup.mockResolvedValueOnce(credential)
    await expect(linkByProviderService(user, 'facebook.com')).resolves.toBe(credential)
    expect(mocks.linkWithPopup).toHaveBeenCalledWith(user, expect.anything())
    expect(mocks.linkWithRedirect).not.toHaveBeenCalled()

    mocks.linkWithPopup.mockRejectedValueOnce(authError('auth/popup-blocked'))
    void linkByProviderService(user, 'facebook.com')
    await vi.waitFor(() => expect(mocks.linkWithRedirect).toHaveBeenCalledWith(user, expect.anything()))
  })

  it('再認証はポップアップを開き、ブロック時は reauthenticateWithRedirect でやり直す', async () => {
    mocks.reauthenticateWithPopup.mockResolvedValueOnce(credential)
    await expect(reauthenticateByProviderService(user, 'google.com')).resolves.toBe(credential)
    expect(mocks.reauthenticateWithRedirect).not.toHaveBeenCalled()

    mocks.reauthenticateWithPopup.mockRejectedValueOnce(authError('auth/popup-blocked'))
    void reauthenticateByProviderService(user, 'google.com')
    await vi.waitFor(() => expect(mocks.reauthenticateWithRedirect).toHaveBeenCalledWith(user, expect.anything()))
  })
})
