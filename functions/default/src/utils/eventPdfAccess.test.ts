import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { DecodedIdToken } from 'firebase-admin/auth'

const {
  verifyIdTokenMock,
  getCommunityMock,
  getConfigGlobalMock,
  getEnterpriseByIdMock,
  getEnterpriseMemberMock,
  getPathConsistentEventsByIdMock,
} = vi.hoisted(() => ({
  verifyIdTokenMock: vi.fn(),
  getCommunityMock: vi.fn(),
  getConfigGlobalMock: vi.fn(),
  getEnterpriseByIdMock: vi.fn(),
  getEnterpriseMemberMock: vi.fn(),
  getPathConsistentEventsByIdMock: vi.fn(),
}))

vi.mock('../stores/event.js', () => ({
  getPathConsistentEventsById: (...args: unknown[]) => getPathConsistentEventsByIdMock(...args),
}))

vi.mock('firebase-admin/auth', () => ({
  getAuth: () => ({ verifyIdToken: verifyIdTokenMock }),
}))

vi.mock('../stores/community.js', () => ({
  getCommunity: (...args: unknown[]) => getCommunityMock(...args),
}))

vi.mock('../stores/config.js', () => ({
  getConfigGlobal: (...args: unknown[]) => getConfigGlobalMock(...args),
}))

vi.mock('../stores/enterprise.js', () => ({
  getEnterpriseById: (...args: unknown[]) => getEnterpriseByIdMock(...args),
  getEnterpriseMember: (...args: unknown[]) => getEnterpriseMemberMock(...args),
}))

vi.mock('./logger.js', () => ({
  createModuleLogger: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() }),
}))

import { canAccessEventPdf, resolveEventForPdf, verifyJwtAuthorization } from './eventPdfAccess.js'

const SUPPORT = 'support-user'
const MANAGER = 'manager-user'
const PARTNER = 'partner-user'
const OTHER = 'other-user'

const pfToken = (uid: string) => ({ uid, firebase: { sign_in_provider: 'google.com' } }) as unknown as DecodedIdToken

const enterpriseToken = (uid: string, enterpriseId: string, tenant: string | undefined) =>
  ({
    uid,
    enterprise_id: enterpriseId,
    user_type: 'enterprise',
    firebase: { sign_in_provider: 'password', ...(tenant == null ? {} : { tenant }) },
  }) as unknown as DecodedIdToken

const pfEvent = { community_id: 'pf-community', partner_id: PARTNER }
const enterpriseEvent = { community_id: 'ent-community', partner_id: PARTNER }

beforeEach(() => {
  vi.clearAllMocks()
  getConfigGlobalMock.mockResolvedValue({ isSupport: (uid: string) => uid === SUPPORT })
  getCommunityMock.mockImplementation(async (communityId: string) => {
    const managers = [MANAGER]
    const enterpriseId = communityId === 'ent-community' ? 'ent-1' : null
    if (communityId !== 'pf-community' && communityId !== 'ent-community') {
      return undefined
    }
    return {
      id: communityId,
      enterprise_id: enterpriseId,
      hasRole: async (uid: string, role: string) => role === 'manager' && managers.includes(uid),
    }
  })
  getEnterpriseByIdMock.mockResolvedValue({ id: 'ent-1', tenant_id: 'tenant-1' })
  getEnterpriseMemberMock.mockResolvedValue({ is_active: true, role: 'member' })
})

describe('canAccessEventPdf（#2440）', () => {
  describe('名簿（allowPartner: true）', () => {
    const options = { allowPartner: true }

    it('support は取得できる', async () => {
      expect(await canAccessEventPdf(pfToken(SUPPORT), pfEvent, options)).toBe(true)
      expect(await canAccessEventPdf(pfToken(SUPPORT), enterpriseEvent, options)).toBe(true)
    })

    it('イベントの店舗は取得できる', async () => {
      expect(await canAccessEventPdf(pfToken(PARTNER), pfEvent, options)).toBe(true)
      expect(await canAccessEventPdf(pfToken(PARTNER), enterpriseEvent, options)).toBe(true)
    })

    it('PF コミュニティのマネージャーは取得できる', async () => {
      expect(await canAccessEventPdf(pfToken(MANAGER), pfEvent, options)).toBe(true)
    })

    it('店舗でもマネージャーでもないログインユーザーは取得できない', async () => {
      expect(await canAccessEventPdf(pfToken(OTHER), pfEvent, options)).toBe(false)
    })

    it('別の店舗は取得できない', async () => {
      expect(await canAccessEventPdf(pfToken('another-partner'), pfEvent, options)).toBe(false)
    })

    it('コミュニティが無いイベントは取得できない', async () => {
      expect(await canAccessEventPdf(pfToken(MANAGER), { community_id: 'missing', partner_id: PARTNER }, options)).toBe(
        false,
      )
    })
  })

  describe('チラシ（allowPartner: false）', () => {
    const options = { allowPartner: false }

    it('イベントの店舗でも取得できない', async () => {
      expect(await canAccessEventPdf(pfToken(PARTNER), pfEvent, options)).toBe(false)
    })

    it('マネージャーと support は取得できる', async () => {
      expect(await canAccessEventPdf(pfToken(MANAGER), pfEvent, options)).toBe(true)
      expect(await canAccessEventPdf(pfToken(SUPPORT), pfEvent, options)).toBe(true)
    })

    it('ログインしただけのユーザーは取得できない', async () => {
      expect(await canAccessEventPdf(pfToken(OTHER), pfEvent, options)).toBe(false)
    })
  })

  describe('enterprise のテナント境界', () => {
    const options = { allowPartner: true }

    it('同じテナントの有効な従業員であるマネージャーは取得できる', async () => {
      expect(await canAccessEventPdf(enterpriseToken(MANAGER, 'ent-1', 'tenant-1'), enterpriseEvent, options)).toBe(
        true,
      )
      expect(getEnterpriseMemberMock).toHaveBeenCalledWith('ent-1', MANAGER)
    })

    it('PF のトークンでは enterprise コミュニティのマネージャーでも取得できない', async () => {
      expect(await canAccessEventPdf(pfToken(MANAGER), enterpriseEvent, options)).toBe(false)
    })

    it('別の enterprise の claims では取得できない', async () => {
      expect(await canAccessEventPdf(enterpriseToken(MANAGER, 'ent-2', 'tenant-1'), enterpriseEvent, options)).toBe(
        false,
      )
    })

    it('tenant が違う・無いトークンでは取得できない', async () => {
      expect(await canAccessEventPdf(enterpriseToken(MANAGER, 'ent-1', 'tenant-2'), enterpriseEvent, options)).toBe(
        false,
      )
      expect(await canAccessEventPdf(enterpriseToken(MANAGER, 'ent-1', undefined), enterpriseEvent, options)).toBe(
        false,
      )
    })

    it('停止中の従業員は取得できない', async () => {
      getEnterpriseMemberMock.mockResolvedValue({ is_active: false, role: 'member' })
      expect(await canAccessEventPdf(enterpriseToken(MANAGER, 'ent-1', 'tenant-1'), enterpriseEvent, options)).toBe(
        false,
      )
    })

    it('同じテナントでもマネージャーでない従業員は取得できない', async () => {
      expect(await canAccessEventPdf(enterpriseToken(OTHER, 'ent-1', 'tenant-1'), enterpriseEvent, options)).toBe(false)
    })
  })
})

describe('verifyJwtAuthorization', () => {
  it('JWT ヘッダが無ければ null', async () => {
    expect(await verifyJwtAuthorization({ headers: {} })).toBeNull()
    expect(await verifyJwtAuthorization({ headers: { authorization: 'Bearer token' } })).toBeNull()
    expect(verifyIdTokenMock).not.toHaveBeenCalled()
  })

  it('検証に失敗したら null', async () => {
    verifyIdTokenMock.mockRejectedValue(new Error('invalid'))
    expect(await verifyJwtAuthorization({ headers: { authorization: 'JWT bad' } })).toBeNull()
  })

  it('検証できたらデコード済みトークンを返す', async () => {
    verifyIdTokenMock.mockResolvedValue(pfToken(MANAGER))
    expect(await verifyJwtAuthorization({ headers: { authorization: 'JWT good' } })).toMatchObject({ uid: MANAGER })
    expect(verifyIdTokenMock).toHaveBeenCalledWith('good')
  })
})

describe('resolveEventForPdf', () => {
  const options = { allowPartner: true }

  it('候補が無ければ not-found', async () => {
    getPathConsistentEventsByIdMock.mockResolvedValue([])
    expect(await resolveEventForPdf(pfToken(MANAGER), 'event-1', options)).toEqual({ status: 'not-found' })
  })

  it('権限のある候補を返す', async () => {
    const own = { id: 'event-1', ...pfEvent }
    getPathConsistentEventsByIdMock.mockResolvedValue([
      { id: 'event-1', community_id: 'missing', partner_id: 'x' },
      own,
    ])
    expect(await resolveEventForPdf(pfToken(MANAGER), 'event-1', options)).toEqual({ status: 'ok', event: own })
  })

  it('どの候補にも権限が無ければ forbidden', async () => {
    getPathConsistentEventsByIdMock.mockResolvedValue([{ id: 'event-1', ...pfEvent }])
    expect(await resolveEventForPdf(pfToken(OTHER), 'event-1', options)).toEqual({ status: 'forbidden' })
  })
})
