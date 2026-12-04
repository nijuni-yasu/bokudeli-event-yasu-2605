import { PassThrough, Readable } from 'stream'
import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * namesprint（名簿 PDF）と flyer（チラシ PDF）の HTTP ハンドラの権限（#2440）。
 * 権限判定は utils/eventPdfAccess.ts を実物で通し、Firestore の store と PDF 生成だけを差し替える。
 */

const {
  verifyIdTokenMock,
  getEventMock,
  getCommunityMock,
  getConfigGlobalMock,
  getEnterpriseByIdMock,
  getEnterpriseMemberMock,
  executeDocumentMergeForStreamMock,
} = vi.hoisted(() => ({
  verifyIdTokenMock: vi.fn(),
  getEventMock: vi.fn(),
  getCommunityMock: vi.fn(),
  getConfigGlobalMock: vi.fn(),
  getEnterpriseByIdMock: vi.fn(),
  getEnterpriseMemberMock: vi.fn(),
  executeDocumentMergeForStreamMock: vi.fn(),
}))

vi.mock('firebase-functions/https', () => ({
  onRequest: (_opts: unknown, handler: unknown) => handler,
}))

vi.mock('firebase-admin/auth', () => ({
  getAuth: () => ({ verifyIdToken: verifyIdTokenMock }),
}))

vi.mock('./stores/event.js', () => ({
  getPathConsistentEventsById: (...args: unknown[]) => getEventMock(...args),
}))

vi.mock('./stores/user.js', () => ({
  getUsersByUserIds: vi.fn(async () => new Map()),
}))

vi.mock('./stores/community.js', () => ({
  getCommunity: (...args: unknown[]) => getCommunityMock(...args),
}))

vi.mock('./stores/config.js', () => ({
  getConfigGlobal: (...args: unknown[]) => getConfigGlobalMock(...args),
}))

vi.mock('./stores/enterprise.js', () => ({
  getEnterpriseById: (...args: unknown[]) => getEnterpriseByIdMock(...args),
  getEnterpriseMember: (...args: unknown[]) => getEnterpriseMemberMock(...args),
}))

vi.mock('./utils/PdfGenerator.js', () => ({
  PdfGenerator: vi.fn(() => ({ executeDocumentMergeForStream: executeDocumentMergeForStreamMock })),
}))

vi.mock('./utils/namesPrintPdf.js', () => ({
  buildSortedMenuRows: vi.fn(() => []),
  buildValidNameRows: vi.fn(async () => []),
  createTemplateMergeData: vi.fn(() => ({ rows: [] })),
}))

vi.mock('./utils/urls.js', () => ({
  getEventUrl: vi.fn(() => 'https://example.com/c/community/e/event-1'),
  convertStoragePathToURL: vi.fn(() => ''),
}))

vi.mock('./utils/logger.js', () => ({
  createModuleLogger: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() }),
}))

import { namesprint } from './namesPrint.js'
import { flyer } from './flyer.js'

type FakeResponse = PassThrough & {
  status: ReturnType<typeof vi.fn>
  send: ReturnType<typeof vi.fn>
  setHeader: ReturnType<typeof vi.fn>
}

type HttpHandler = (
  req: { path: string; query: Record<string, string>; headers: Record<string, string> },
  res: FakeResponse,
) => Promise<void>

const SUPPORT = 'support-user'
const MANAGER = 'manager-user'
const PARTNER = 'partner-user'
const OTHER = 'other-user'

const createResponse = (): FakeResponse => {
  const res = new PassThrough() as FakeResponse
  res.status = vi.fn(() => res)
  res.send = vi.fn(() => res)
  res.setHeader = vi.fn(() => res)
  return res
}

const call = async (handler: unknown, token: string | undefined) => {
  const res = createResponse()
  await (handler as HttpHandler)(
    {
      path: '/event-1',
      query: {},
      headers: token == null ? {} : { authorization: `JWT ${token}` },
    },
    res,
  )
  return res
}

const statusOf = (res: FakeResponse): number | undefined => res.status.mock.calls.at(-1)?.[0]

beforeEach(() => {
  vi.clearAllMocks()
  verifyIdTokenMock.mockImplementation(async (token: string) => {
    if (token === 'invalid') {
      throw new Error('invalid token')
    }
    if (token.startsWith('enterprise:')) {
      const [, uid, tenant] = token.split(':')
      return { uid, enterprise_id: 'ent-1', user_type: 'enterprise', firebase: { tenant } }
    }
    return { uid: token, firebase: {} }
  })
  getEventMock.mockImplementation(async (eventId: string) =>
    eventId === 'event-1'
      ? [
          {
            id: 'event-1',
            community_id: 'community-1',
            community_account: 'community',
            partner_id: PARTNER,
            event_desc: '<p>説明</p>',
            getOrders: vi.fn(async () => []),
          },
        ]
      : [],
  )
  getCommunityMock.mockResolvedValue({
    id: 'community-1',
    enterprise_id: null,
    hasRole: async (uid: string, role: string) => role === 'manager' && uid === MANAGER,
  })
  getConfigGlobalMock.mockResolvedValue({ isSupport: (uid: string) => uid === SUPPORT })
  getEnterpriseByIdMock.mockResolvedValue({ id: 'ent-1', tenant_id: 'tenant-1' })
  getEnterpriseMemberMock.mockResolvedValue({ is_active: true })
  executeDocumentMergeForStreamMock.mockImplementation(async () => Readable.from([Buffer.from('%PDF-1.4')]))
})

describe('namesprint（#2440）', () => {
  it('Authorization が無い・不正なら 401 で PDF を作らない', async () => {
    expect(statusOf(await call(namesprint, undefined))).toBe(401)
    expect(statusOf(await call(namesprint, 'invalid'))).toBe(401)
    expect(executeDocumentMergeForStreamMock).not.toHaveBeenCalled()
  })

  it('店舗・マネージャー・support のどれでもないログインユーザーは 403', async () => {
    const res = await call(namesprint, OTHER)

    expect(statusOf(res)).toBe(403)
    expect(executeDocumentMergeForStreamMock).not.toHaveBeenCalled()
  })

  it.each([
    ['イベントの店舗', PARTNER],
    ['コミュニティのマネージャー', MANAGER],
    ['support', SUPPORT],
  ])('%s は PDF を受け取れる', async (_label, uid) => {
    const res = await call(namesprint, uid)

    expect(statusOf(res)).toBe(200)
    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/pdf')
    expect(executeDocumentMergeForStreamMock).toHaveBeenCalledTimes(1)
  })

  it('別テナントの enterprise イベントは、マネージャーでも tenant が違えば 403', async () => {
    getCommunityMock.mockResolvedValue({
      id: 'community-1',
      enterprise_id: 'ent-1',
      hasRole: async (uid: string, role: string) => role === 'manager' && uid === MANAGER,
    })

    expect(statusOf(await call(namesprint, `enterprise:${MANAGER}:tenant-other`))).toBe(403)
    expect(statusOf(await call(namesprint, MANAGER))).toBe(403)
    expect(statusOf(await call(namesprint, `enterprise:${MANAGER}:tenant-1`))).toBe(200)
  })
})

describe('namesprint の候補イベント（#2440 RC-1）', () => {
  it('同じ ID の候補が複数あっても、権限のある候補の注文だけを読む', async () => {
    const otherOrders = vi.fn(async () => [])
    const ownOrders = vi.fn(async () => [])
    getEventMock.mockResolvedValue([
      { id: 'event-1', community_id: 'other-community', partner_id: 'someone-else', getOrders: otherOrders },
      { id: 'event-1', community_id: 'community-1', partner_id: PARTNER, getOrders: ownOrders },
    ])
    getCommunityMock.mockImplementation(async (communityId: string) => ({
      id: communityId,
      enterprise_id: null,
      hasRole: async () => false,
    }))

    const res = await call(namesprint, PARTNER)

    expect(statusOf(res)).toBe(200)
    expect(ownOrders).toHaveBeenCalled()
    expect(otherOrders).not.toHaveBeenCalled()
  })

  it('どの候補にも権限が無ければ 403 で注文を読まない', async () => {
    const getOrders = vi.fn(async () => [])
    getEventMock.mockResolvedValue([
      { id: 'event-1', community_id: 'community-1', partner_id: 'someone-else', getOrders },
    ])

    expect(statusOf(await call(namesprint, OTHER))).toBe(403)
    expect(getOrders).not.toHaveBeenCalled()
  })
})

describe('flyer（#2440）', () => {
  it('Authorization が無い・不正なら 401 で PDF を作らない', async () => {
    expect(statusOf(await call(flyer, undefined))).toBe(401)
    expect(statusOf(await call(flyer, 'invalid'))).toBe(401)
    expect(executeDocumentMergeForStreamMock).not.toHaveBeenCalled()
  })

  it.each([
    ['ログインしただけのユーザー', OTHER],
    ['イベントの店舗', PARTNER],
  ])('%s は 403', async (_label, uid) => {
    const res = await call(flyer, uid)

    expect(statusOf(res)).toBe(403)
    expect(executeDocumentMergeForStreamMock).not.toHaveBeenCalled()
  })

  it.each([
    ['コミュニティのマネージャー', MANAGER],
    ['support', SUPPORT],
  ])('%s は PDF を受け取れる', async (_label, uid) => {
    const res = await call(flyer, uid)

    expect(statusOf(res)).toBe(200)
    expect(executeDocumentMergeForStreamMock).toHaveBeenCalledTimes(1)
  })

  it('存在しないイベントは 404', async () => {
    getEventMock.mockResolvedValue([])

    expect(statusOf(await call(flyer, MANAGER))).toBe(404)
  })
})
