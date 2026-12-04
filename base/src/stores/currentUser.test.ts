import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { UserInfo } from 'firebase/auth'

const mocks = vi.hoisted(() => ({
  auth: {
    currentUser: null as { uid: string; providerData: UserInfo[] } | null,
    onAuthStateChanged: vi.fn(),
  },
  linkByProviderService: vi.fn(),
  updateProfileFromProviders: vi.fn(),
}))

vi.mock('firebase/auth', () => ({
  getAuth: () => mocks.auth,
  signInWithCustomToken: vi.fn(),
  unlink: vi.fn(),
}))

vi.mock('firebase/firestore', () => ({
  collectionGroup: vi.fn(),
  doc: vi.fn(() => ({ withConverter: vi.fn(() => ({})) })),
  onSnapshot: vi.fn(() => () => {}),
  orderBy: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
}))

vi.mock('@shokujii/base/firebase.js', () => ({ db: {} }))

vi.mock('@shokujii/base/apis/user', () => ({
  requestEmailChange: vi.fn(),
  confirmEmailChange: vi.fn(),
}))

vi.mock('@shokujii/base/stores/event.js', () => ({
  BokudeliEvent: class {},
  resolveOrdersEnterpriseIdForQuery: vi.fn(),
  useEventStore: vi.fn(),
}))

vi.mock('@shokujii/base/stores/user.js', () => ({
  useUserStore: vi.fn(),
}))

vi.mock('@shokujii/base/utils/providerService', () => ({
  linkByProviderService: mocks.linkByProviderService,
  reauthenticateByProviderService: vi.fn(),
  updateProfileFromProviders: mocks.updateProfileFromProviders,
}))

vi.mock('@shokujii/base/utils/reportClientError.js', () => ({
  reportClientError: vi.fn(),
}))

import { useCurrentUserStore } from '@shokujii/base/stores/currentUser'

const googleInfo = { providerId: 'google.com' } as UserInfo
const twitterInfo = { providerId: 'twitter.com' } as UserInfo

describe('useCurrentUserStore の SNS 連携', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    mocks.auth.currentUser = { uid: 'u1', providerData: [googleInfo] }
  })

  it('ポップアップで連携したら providerData を同期する（onAuthStateChanged は発火しないため）', async () => {
    const store = useCurrentUserStore()
    mocks.linkByProviderService.mockImplementation(async () => {
      // Firebase SDK は連携後に currentUser.providerData を差し替える
      mocks.auth.currentUser = { uid: 'u1', providerData: [googleInfo, twitterInfo] }
      return { providerId: 'twitter.com', operationType: 'link' }
    })

    await expect(store.linkProvider('twitter.com')).resolves.toBe(true)

    expect(store.providerData.map((pd) => pd.providerId)).toEqual(['google.com', 'twitter.com'])
    expect(mocks.updateProfileFromProviders).toHaveBeenCalled()
  })

  it('連携済みのプロバイダは連携しない', async () => {
    const store = useCurrentUserStore()

    await expect(store.linkProvider('google.com')).resolves.toBe(false)

    expect(mocks.linkByProviderService).not.toHaveBeenCalled()
  })

  it('refreshProviderData は未ログインなら空にする', () => {
    const store = useCurrentUserStore()
    store.refreshProviderData()
    expect(store.providerData.map((pd) => pd.providerId)).toEqual(['google.com'])

    mocks.auth.currentUser = null
    store.refreshProviderData()
    expect(store.providerData).toEqual([])
  })
})
