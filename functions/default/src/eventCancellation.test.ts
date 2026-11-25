import { beforeEach, describe, expect, it, vi } from 'vitest'

const { HttpsError, getConfigGlobal, getCommunity, getEventInCommunity, getEventPartnerShop, runTransaction } =
  vi.hoisted(() => {
    class HttpsError extends Error {
      constructor(
        public code: string,
        message: string,
      ) {
        super(message)
      }
    }
    return {
      HttpsError,
      getConfigGlobal: vi.fn(),
      getCommunity: vi.fn(),
      getEventInCommunity: vi.fn(),
      getEventPartnerShop: vi.fn(),
      runTransaction: vi.fn(),
    }
  })

vi.mock('firebase-functions/https', () => ({
  HttpsError,
  onCall: (_options: unknown, handler?: unknown) => (typeof _options === 'function' ? _options : handler),
}))

vi.mock('firebase-admin/firestore', () => ({
  getFirestore: () => ({ runTransaction }),
}))

vi.mock('./stores/config.js', () => ({
  getConfigGlobal,
}))

vi.mock('./stores/community.js', () => ({
  getCommunity,
}))

vi.mock('./stores/event.js', () => ({
  getEventInCommunity,
}))

vi.mock('./stores/partner.js', () => ({
  getEventPartnerShop,
}))

vi.mock('./utils/sendgrid.js', () => ({
  send: vi.fn(),
}))

vi.mock('./utils/logger.js', () => ({
  createModuleLogger: () => ({
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  }),
}))

import { cancelEvent } from './eventCancellation.js'

const callCancel = cancelEvent as unknown as (request: {
  auth?: { uid: string }
  data: { communityId: string; eventId: string; cancelReason: string }
}) => Promise<{ success: boolean; event_id: string }>

const data = { communityId: 'c1', eventId: 'e1', cancelReason: '参加者が集まらなかったため' }

const updateEvent = vi.fn()
const hasRole = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()
  getConfigGlobal.mockResolvedValue({ isSupport: () => false })
  hasRole.mockResolvedValue(false)
  getCommunity.mockResolvedValue({ hasRole })
  getEventInCommunity.mockResolvedValue({
    calculatedEventStatus: 'accepting_order',
    members: [],
    event_status: { value: 'accepting_order', shop_comment: '' },
    hasOrderedOrders: vi.fn().mockResolvedValue(false),
    updateEvent,
  })
  getEventPartnerShop.mockResolvedValue(undefined)
  runTransaction.mockImplementation(async (fn: (transaction: object) => Promise<unknown>) => fn({}))
})

describe('cancelEvent の認可', () => {
  it('support でも manager でもないユーザーは permission-denied', async () => {
    await expect(callCancel({ auth: { uid: 'user-1' }, data })).rejects.toMatchObject({
      code: 'permission-denied',
    })
    expect(updateEvent).not.toHaveBeenCalled()
  })

  it('コミュニティの manager はキャンセルできる', async () => {
    hasRole.mockResolvedValue(true)
    await expect(callCancel({ auth: { uid: 'manager-1' }, data })).resolves.toEqual({
      success: true,
      event_id: 'e1',
    })
    expect(hasRole).toHaveBeenCalledWith('manager-1', 'manager')
    expect(updateEvent).toHaveBeenCalledTimes(1)
  })

  it('support は manager でなくてもキャンセルできる', async () => {
    getConfigGlobal.mockResolvedValue({ isSupport: (uid: string) => uid === 'support-1' })
    await expect(callCancel({ auth: { uid: 'support-1' }, data })).resolves.toEqual({
      success: true,
      event_id: 'e1',
    })
    expect(updateEvent).toHaveBeenCalledWith(
      expect.objectContaining({ canceled_by: 'support-1' }),
      'support-1',
      expect.anything(),
    )
  })

  it('config が無い場合は support として扱わない', async () => {
    getConfigGlobal.mockResolvedValue(undefined)
    await expect(callCancel({ auth: { uid: 'support-1' }, data })).rejects.toMatchObject({
      code: 'permission-denied',
    })
  })
})
