import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Buffer } from 'node:buffer'
import type { HttpResponse } from './utils/httpResponse.js'

const constructEventMock = vi.fn()
const runTransactionMock = vi.fn()
const getStripeByPaymentIntentMock = vi.fn()
const getCommunityMock = vi.fn()
const retrieveCheckoutUserPaymentFeeAmountMock = vi.fn()
const createStripeDocMock = vi.fn()
const loggerErrorMock = vi.fn()

vi.mock('firebase-functions/https', () => ({
  onRequest: (_opts: unknown, handler: unknown) => handler,
}))

vi.mock('firebase-functions/params', () => ({
  defineSecret: () => ({ value: () => 'secret' }),
}))

vi.mock('firebase-admin/firestore', () => ({
  getFirestore: () => ({
    runTransaction: (...args: unknown[]) => runTransactionMock(...args),
  }),
  Timestamp: {
    now: () => ({ toMillis: () => 1234567890 }),
  },
}))

vi.mock('stripe', () => ({
  default: class {
    webhooks = { constructEvent: (...args: unknown[]) => constructEventMock(...args) }
  },
}))

vi.mock('./utils/logger.js', () => ({
  createModuleLogger: () => ({
    info: vi.fn(),
    warn: vi.fn(),
    error: (...args: unknown[]) => loggerErrorMock(...args),
  }),
}))

vi.mock('./stores/memberOrder.js', () => ({
  getOrdersByIds: vi.fn(),
  saveOrder: vi.fn(),
  getStripeByPaymentIntent: (...args: unknown[]) => getStripeByPaymentIntentMock(...args),
  createStripeDoc: (...args: unknown[]) => createStripeDocMock(...args),
  saveStripe: vi.fn(),
}))

vi.mock('./stores/community.js', () => ({
  getCommunity: (...args: unknown[]) => getCommunityMock(...args),
}))

vi.mock('./stores/event.js', () => ({ getEventInCommunity: vi.fn() }))
vi.mock('./stores/form.js', () => ({ getFormCheckoutAttempt: vi.fn(), getFormResponse: vi.fn() }))
vi.mock('./orderConfirmedSideEffects.js', () => ({ applyOrderConfirmedSideEffects: vi.fn() }))
vi.mock('./utils/auditLog.js', () => ({ writeAuditLog: vi.fn() }))
vi.mock('./utils/paymentUserFeeStripe.js', () => ({
  retrieveCheckoutUserPaymentFeeAmount: (...args: unknown[]) => retrieveCheckoutUserPaymentFeeAmountMock(...args),
}))
vi.mock('./utils/enterpriseSubsidyOrders.js', () => ({
  computeOrderSelfPayUnitAmount: vi.fn(),
  getEventEnterpriseId: vi.fn(),
  processEnterpriseSubsidyOrdersForWebhook: vi.fn(),
}))
vi.mock('./utils/formConfirm.js', () => ({ applyAttemptToConfirmedResponse: vi.fn() }))
vi.mock('./utils/deleteOrderedNoOrderParticipation.js', () => ({
  deleteOrderedNoOrderParticipation: vi.fn(),
  findOrderedNoOrderParticipationIdsToDelete: vi.fn(),
}))

import { stripeWebhook } from './stripeWebhook.js'

type WebhookRequest = { headers: Record<string, string>; rawBody: Buffer }
type WebhookHandler = (req: WebhookRequest, res: HttpResponse) => Promise<void>

const handler = stripeWebhook as unknown as WebhookHandler

type Recorded = { status: number | undefined; body: unknown }

const createRes = (): { res: HttpResponse; recorded: Recorded } => {
  const recorded: Recorded = { status: undefined, body: undefined }
  let headersSent = false
  const res: HttpResponse = {
    status(code) {
      recorded.status = code
      return res
    },
    set() {
      return res
    },
    setHeader() {
      return res
    },
    send(body) {
      recorded.body = body
      headersSent = true
      return res
    },
    json(body) {
      recorded.body = body
      headersSent = true
      return res
    },
    get headersSent() {
      return headersSent
    },
  }
  return { res, recorded }
}

const request: WebhookRequest = { headers: { 'stripe-signature': 'sig' }, rawBody: Buffer.from('{}') }

const completedEvent = {
  id: 'evt_123',
  type: 'checkout.session.completed',
  data: {
    object: {
      id: 'cs_123',
      payment_status: 'paid',
      payment_intent: 'pi_123',
      amount_total: 1000,
      metadata: {
        eventId: 'event-1',
        communityId: 'community-1',
        userId: 'user-1',
        orderIds_0: 'order-1,order-2',
      },
    },
  },
}

describe('stripeWebhook の未処理例外', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    constructEventMock.mockReturnValue(completedEvent)
    getStripeByPaymentIntentMock.mockResolvedValue(null)
    retrieveCheckoutUserPaymentFeeAmountMock.mockResolvedValue(null)
    createStripeDocMock.mockReturnValue('stripe-doc-1')
  })

  it('例外時は Stripe イベント ID と例外内容をログに残し、500 を返す', async () => {
    const firestoreError = Object.assign(new Error('10 ABORTED: Too much contention'), { code: 10 })
    runTransactionMock.mockRejectedValue(firestoreError)
    const { res, recorded } = createRes()

    await handler(request, res)

    expect(recorded.status).toBe(500)
    expect(loggerErrorMock).toHaveBeenCalledWith(
      'Webhook processing failed with unhandled error',
      expect.objectContaining({
        stripeEventId: 'evt_123',
        type: 'checkout.session.completed',
        sessionId: 'cs_123',
        paymentStatus: 'paid',
        paymentIntent: 'pi_123',
        eventId: 'event-1',
        communityId: 'community-1',
        userId: 'user-1',
        orderCount: 2,
        errorName: 'Error',
        errorMessage: '10 ABORTED: Too much contention',
        errorCode: 10,
        errorStack: expect.stringContaining('10 ABORTED: Too much contention'),
      }),
    )
  })

  it('Error 以外が投げられても文字列化してログに残す', async () => {
    getStripeByPaymentIntentMock.mockRejectedValue('unexpected')
    const { res, recorded } = createRes()

    await handler(request, res)

    expect(recorded.status).toBe(500)
    expect(loggerErrorMock).toHaveBeenCalledWith(
      'Webhook processing failed with unhandled error',
      expect.objectContaining({ stripeEventId: 'evt_123', errorMessage: 'unexpected' }),
    )
  })

  it('応答送信後に例外が起きた場合は応答を上書きしない', async () => {
    getStripeByPaymentIntentMock.mockResolvedValue({ id: 'existing' })
    getCommunityMock.mockResolvedValue({
      addMember: vi.fn().mockResolvedValue(undefined),
    })
    const { res, recorded } = createRes()
    const originalJson = res.json.bind(res)
    res.json = (body) => {
      originalJson(body)
      throw new Error('after response')
    }

    await handler(request, res)

    expect(recorded.status).toBe(200)
    expect(recorded.body).toEqual({ received: true })
    expect(loggerErrorMock).toHaveBeenCalledWith(
      'Webhook processing failed with unhandled error',
      expect.objectContaining({ errorMessage: 'after response' }),
    )
  })

  it('既存の stripes がある再送は従来どおり 200 を返し、エラーログを出さない', async () => {
    getStripeByPaymentIntentMock.mockResolvedValue({ id: 'existing' })
    const addMember = vi.fn().mockResolvedValue(undefined)
    getCommunityMock.mockResolvedValue({ addMember })
    const { res, recorded } = createRes()

    await handler(request, res)

    expect(recorded.status).toBe(200)
    expect(addMember).toHaveBeenCalledWith('user-1')
    expect(loggerErrorMock).not.toHaveBeenCalled()
  })
})
