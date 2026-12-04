import { beforeEach, describe, expect, it, vi } from 'vitest'
import { performEnterpriseLogout } from './enterpriseLogout'

type MockUser = {
  tenantId: string | null
  getIdTokenResult: ReturnType<typeof vi.fn>
}

const mocks = vi.hoisted(() => {
  const calls: string[] = []
  const auth: {
    tenantId: string | null
    currentUser: MockUser | null
    signOut: ReturnType<typeof vi.fn>
  } = {
    tenantId: null,
    currentUser: null,
    signOut: vi.fn(),
  }
  return {
    calls,
    auth,
    logEnterpriseLogout: vi.fn(),
    setEnterpriseAuthTenantId: vi.fn(),
  }
})

vi.mock('firebase/auth', () => ({
  getAuth: () => mocks.auth,
}))

vi.mock('@/apis/enterprise', () => ({
  logEnterpriseLogout: mocks.logEnterpriseLogout,
}))

vi.mock('@/utils/enterpriseAuth', () => ({
  setEnterpriseAuthTenantId: mocks.setEnterpriseAuthTenantId,
}))

function makeUser(overrides: Partial<MockUser> = {}): MockUser {
  return {
    tenantId: 'tenant-a',
    getIdTokenResult: vi.fn(async () => {
      mocks.calls.push('getIdTokenResult')
      return { claims: { enterprise_id: 'ent-a' } }
    }),
    ...overrides,
  }
}

describe('performEnterpriseLogout', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.calls.length = 0
    mocks.auth.tenantId = null
    mocks.auth.currentUser = null
    mocks.auth.signOut.mockImplementation(async () => {
      mocks.calls.push(`signOut:${mocks.auth.tenantId ?? 'null'}`)
    })
    mocks.logEnterpriseLogout.mockImplementation(async () => {
      mocks.calls.push('logEnterpriseLogout')
    })
    mocks.setEnterpriseAuthTenantId.mockImplementation((tenantId: string) => {
      mocks.calls.push(`setTenant:${tenantId}`)
      mocks.auth.tenantId = tenantId
    })
  })

  it('監査ログを送ってから signOut する', async () => {
    mocks.auth.currentUser = makeUser()

    await performEnterpriseLogout('logout')

    expect(mocks.logEnterpriseLogout).toHaveBeenCalledWith({ enterprise_id: 'ent-a', action: 'logout' })
    expect(mocks.calls).toEqual(['setTenant:tenant-a', 'getIdTokenResult', 'logEnterpriseLogout', 'signOut:tenant-a'])
  })

  it('auth.tenantId が外れていても signOut 前にユーザーの tenantId を復元する', async () => {
    mocks.auth.tenantId = null
    mocks.auth.currentUser = makeUser({ tenantId: 'tenant-b' })

    await performEnterpriseLogout('session_timeout')

    expect(mocks.setEnterpriseAuthTenantId).toHaveBeenCalledWith('tenant-b')
    expect(mocks.calls.at(-1)).toBe('signOut:tenant-b')
  })

  it('tenantId を持たないユーザーでは tenantId を設定しない', async () => {
    mocks.auth.currentUser = makeUser({ tenantId: null })

    await performEnterpriseLogout('logout')

    expect(mocks.setEnterpriseAuthTenantId).not.toHaveBeenCalled()
    expect(mocks.auth.signOut).toHaveBeenCalledTimes(1)
  })

  it('トークン取得に失敗しても signOut する', async () => {
    mocks.auth.currentUser = makeUser({
      getIdTokenResult: vi.fn(async () => {
        throw new Error('network-request-failed')
      }),
    })

    await performEnterpriseLogout('logout')

    expect(mocks.logEnterpriseLogout).not.toHaveBeenCalled()
    expect(mocks.auth.signOut).toHaveBeenCalledTimes(1)
  })

  it('監査ログ送信に失敗しても signOut する', async () => {
    mocks.auth.currentUser = makeUser()
    mocks.logEnterpriseLogout.mockRejectedValueOnce(new Error('internal'))

    await performEnterpriseLogout('logout')

    expect(mocks.auth.signOut).toHaveBeenCalledTimes(1)
  })

  it('enterprise_id claim が無ければ監査ログを送らずに signOut する', async () => {
    mocks.auth.currentUser = makeUser({
      getIdTokenResult: vi.fn(async () => ({ claims: {} })),
    })

    await performEnterpriseLogout('logout')

    expect(mocks.logEnterpriseLogout).not.toHaveBeenCalled()
    expect(mocks.auth.signOut).toHaveBeenCalledTimes(1)
  })

  it('未ログインでも signOut を呼ぶ', async () => {
    await performEnterpriseLogout('logout')

    expect(mocks.setEnterpriseAuthTenantId).not.toHaveBeenCalled()
    expect(mocks.auth.signOut).toHaveBeenCalledTimes(1)
  })

  it('signOut の失敗は呼び出し元へ伝える', async () => {
    mocks.auth.currentUser = makeUser()
    mocks.auth.signOut.mockRejectedValueOnce(new Error('signOut failed'))

    await expect(performEnterpriseLogout('logout')).rejects.toThrow('signOut failed')
  })
})
