import { beforeEach, describe, expect, it, vi } from 'vitest'

const sgMailSendMock = vi.fn()
const getCommunityManagerEmailSetMock = vi.fn()
const getCommunityUrlForCommunityMock = vi.fn()
const getManageCommunityUrlForCommunityMock = vi.fn()
const loggerErrorMock = vi.fn()
const getUserUrlForCommunityMock = vi.fn()
const getCommunityMock = vi.fn()
const getUserMock = vi.fn()

vi.mock('firebase-functions/v2/https', async (importOriginal) => ({
  ...(await importOriginal<typeof import('firebase-functions/v2/https')>()),
  onCall: (_opts: unknown, handler: unknown) => handler,
}))

vi.mock('./stores/community.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./stores/community.js')>()),
  getCommunity: (...args: unknown[]) => getCommunityMock(...args),
}))

vi.mock('./stores/user.js', () => ({
  getUser: (...args: unknown[]) => getUserMock(...args),
}))

vi.mock('./utils/sendgrid.js', () => ({
  send: (...args: unknown[]) => sgMailSendMock(...args),
}))

vi.mock('./utils/mail.js', () => ({
  DEFAULT_FROM: 'test@example.com',
  SUPPORT_MAIL: 'support@example.com',
  getCommunityManagerEmailSet: (...args: unknown[]) => getCommunityManagerEmailSetMock(...args),
}))

vi.mock('./utils/urls.js', () => ({
  getCommunityUrlForCommunity: (...args: unknown[]) => getCommunityUrlForCommunityMock(...args),
  getManageCommunityUrlForCommunity: (...args: unknown[]) => getManageCommunityUrlForCommunityMock(...args),
  getUserUrlForCommunity: (...args: unknown[]) => getUserUrlForCommunityMock(...args),
}))

vi.mock('./utils/logger.js', () => ({
  createModuleLogger: () => ({
    error: (...args: unknown[]) => loggerErrorMock(...args),
    info: vi.fn(),
    warn: vi.fn(),
  }),
}))

import { ShokujiiCommunity } from './stores/community.js'
import { communityContact, sendCommunityAddedMailToOrganizer } from './communityMail.js'

const TEMPLATE_ID = 'd-d116c6b010214d2b92a2421411a508d2'

function createEnterpriseCommunity(): ShokujiiCommunity {
  return new ShokujiiCommunity('comm-1', {
    community_account: 'my-community',
    community_name: 'My Community',
    enterprise_id: 'ent-1',
    created_at: 1,
    updated_at: 1,
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  sgMailSendMock.mockResolvedValue(undefined)
  getCommunityManagerEmailSetMock.mockResolvedValue(new Set(['organizer@example.com']))
  getCommunityUrlForCommunityMock.mockResolvedValue(null)
  getManageCommunityUrlForCommunityMock.mockResolvedValue(null)
})

type CommunityContactHandler = (req: { auth?: { uid: string }; data: unknown }) => Promise<unknown>
const callCommunityContact = (uid: string | undefined, data: unknown) =>
  (communityContact as unknown as CommunityContactHandler)({ auth: uid == null ? undefined : { uid }, data })

describe('communityContact（#2441）', () => {
  beforeEach(() => {
    getCommunityMock.mockResolvedValue(
      new ShokujiiCommunity('comm-1', {
        community_account: 'my-community',
        community_name: 'My Community',
        enterprise_id: null,
        created_at: 1,
        updated_at: 1,
      }),
    )
    getCommunityUrlForCommunityMock.mockResolvedValue('https://example.com/c/my-community')
    getUserUrlForCommunityMock.mockImplementation(
      async (_community: unknown, userId: string) => `https://example.com/u/${userId}`,
    )
    getUserMock.mockImplementation(async (userId: string) =>
      userId === 'sender-1'
        ? { id: 'sender-1', user_name: '本人', user_email: 'sender@example.com', is_deleted: false }
        : undefined,
    )
  })

  it('送信者と replyTo はリクエストの値ではなくログインユーザーから解決する', async () => {
    await callCommunityContact('sender-1', {
      community_id: 'comm-1',
      community_name: '偽のコミュニティ名',
      mail_title: '件名',
      mail_message: '本文',
      user_id: 'victim-1',
      user_name: '他人',
      user_email: 'attacker@example.com',
      user_profile_url: 'https://evil.example.com/u/victim-1',
    })

    expect(getUserMock).toHaveBeenCalledWith('sender-1', true)
    expect(sgMailSendMock).toHaveBeenCalledTimes(2)
    for (const [mail] of sgMailSendMock.mock.calls) {
      expect(mail).toMatchObject({
        replyTo: 'sender@example.com',
        templateId: 'd-940c5bd81040475e8c9522c80e361433',
        dynamicTemplateData: {
          community_id: 'comm-1',
          community_name: 'My Community',
          mail_title: '件名',
          mail_message: '本文',
          user_id: 'sender-1',
          user_name: '本人',
          user_email: 'sender@example.com',
          user_profile_url: 'https://example.com/u/sender-1',
          community_url: 'https://example.com/c/my-community',
        },
      })
    }
    expect(JSON.stringify(sgMailSendMock.mock.calls)).not.toMatch(/attacker@example\.com|victim-1|他人|evil/)
    expect(sgMailSendMock.mock.calls.map(([mail]) => mail.to)).toEqual(['organizer@example.com', 'support@example.com'])
  })

  it('未ログインは permission-denied で送信しない', async () => {
    await expect(
      callCommunityContact(undefined, { community_id: 'comm-1', mail_title: '件名', mail_message: '本文' }),
    ).rejects.toMatchObject({ code: 'permission-denied' })
    expect(sgMailSendMock).not.toHaveBeenCalled()
  })

  it('送信者のユーザー文書が無いときは送信しない', async () => {
    await expect(
      callCommunityContact('unknown-user', { community_id: 'comm-1', mail_title: '件名', mail_message: '本文' }),
    ).rejects.toMatchObject({ code: 'failed-precondition' })
    expect(sgMailSendMock).not.toHaveBeenCalled()
  })

  it('件名や本文が空なら invalid-argument', async () => {
    await expect(
      callCommunityContact('sender-1', { community_id: 'comm-1', mail_title: '', mail_message: '本文' }),
    ).rejects.toMatchObject({ code: 'invalid-argument' })
    expect(sgMailSendMock).not.toHaveBeenCalled()
  })
})

describe('sendCommunityAddedMailToOrganizer', () => {
  it('ホスト未解決 enterprise でも空 URL で送信を継続する', async () => {
    await sendCommunityAddedMailToOrganizer(TEMPLATE_ID, createEnterpriseCommunity())

    expect(loggerErrorMock).toHaveBeenCalledWith(
      'Enterprise host unresolved for community added mail',
      expect.objectContaining({
        communityId: 'comm-1',
        enterpriseId: 'ent-1',
      }),
    )
    expect(sgMailSendMock).toHaveBeenCalledTimes(2)
    expect(sgMailSendMock).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'organizer@example.com',
        dynamicTemplateData: expect.objectContaining({
          community_url: '',
          community_manage_url: '',
        }),
      }),
    )
  })
})
