import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestContext,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

const PROJECT_ID = 'firestore-rules-community-approval'
const testDir = fileURLToPath(new URL('.', import.meta.url))

const SUPPORT_USER = 'support-user'
const MANAGER = 'manager-user'
const OTHER_USER = 'other-user'
const APPROVED_COMMUNITY_ID = 'community-approved'
const PENDING_COMMUNITY_ID = 'community-pending'
const NEW_COMMUNITY_ID = 'community-new'

let testEnv: RulesTestEnvironment

function auth(userId: string) {
  return testEnv.authenticatedContext(userId)
}

function communityRef(context: RulesTestContext, communityId: string) {
  return context.firestore().collection('communities').doc(communityId)
}

function communityData(communityId: string, isApproved: boolean) {
  return {
    community_id: communityId,
    community_name: 'Community',
    community_account: communityId,
    is_approved: isApproved,
    is_public: true,
  }
}

describe('communities/{community} の is_approved（#2452）', () => {
  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules: readFileSync(resolve(testDir, '../../../firestore.rules'), 'utf8'),
      },
    })
  })

  afterAll(async () => {
    await testEnv.cleanup()
  })

  beforeEach(async () => {
    await testEnv.clearFirestore()
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await context
        .firestore()
        .collection('configs')
        .doc('global')
        .set({
          support_user_ids: [SUPPORT_USER],
          system_id: 'system-user',
          maintenance_mode: false,
        })
      for (const [communityId, isApproved] of [
        [APPROVED_COMMUNITY_ID, true],
        [PENDING_COMMUNITY_ID, false],
      ] as const) {
        await communityRef(context, communityId).set(communityData(communityId, isApproved))
        await communityRef(context, communityId)
          .collection('members')
          .doc(MANAGER)
          .set({ roles: ['manager'] })
      }
    })
  })

  describe('作成', () => {
    it('ログインユーザーは is_approved: true でコミュニティを作成できる（#1341 の運用）', async () => {
      await assertSucceeds(communityRef(auth(OTHER_USER), NEW_COMMUNITY_ID).set(communityData(NEW_COMMUNITY_ID, true)))
    })
  })

  describe('manager の更新', () => {
    it('承認待ちのコミュニティを is_approved: true に更新できない', async () => {
      await assertFails(communityRef(auth(MANAGER), PENDING_COMMUNITY_ID).update({ is_approved: true }))
    })

    it('コミュニティ全体を書き戻す形でも is_approved を true にできない', async () => {
      await assertFails(
        communityRef(auth(MANAGER), PENDING_COMMUNITY_ID).set(
          { ...communityData(PENDING_COMMUNITY_ID, true), community_name: 'Renamed' },
          { merge: true },
        ),
      )
    })

    it('承認済みのコミュニティを is_approved: false にもできない', async () => {
      await assertFails(communityRef(auth(MANAGER), APPROVED_COMMUNITY_ID).update({ is_approved: false }))
    })

    it('is_approved を消すこともできない', async () => {
      await assertFails(
        communityRef(auth(MANAGER), APPROVED_COMMUNITY_ID).set({ community_name: 'Renamed' }, { merge: false }),
      )
    })

    it('is_approved を変えなければ他の項目を更新できる', async () => {
      await assertSucceeds(
        communityRef(auth(MANAGER), PENDING_COMMUNITY_ID).set(
          { ...communityData(PENDING_COMMUNITY_ID, false), community_name: 'Renamed' },
          { merge: true },
        ),
      )
      await assertSucceeds(communityRef(auth(MANAGER), APPROVED_COMMUNITY_ID).update({ community_name: 'Renamed' }))
    })

    it('manager でないユーザーは更新できない', async () => {
      await assertFails(communityRef(auth(OTHER_USER), APPROVED_COMMUNITY_ID).update({ community_name: 'Renamed' }))
    })
  })

  describe('support の更新', () => {
    it('support は is_approved を true / false に変更できる', async () => {
      await assertSucceeds(communityRef(auth(SUPPORT_USER), PENDING_COMMUNITY_ID).update({ is_approved: true }))
      await assertSucceeds(communityRef(auth(SUPPORT_USER), APPROVED_COMMUNITY_ID).update({ is_approved: false }))
    })
  })

  describe('イベント作成のゲート', () => {
    const eventData = { event_name: 'Event', event_status: { value: 'in_draft' }, partner_id: 'partner-1' }

    it('承認済みコミュニティの manager はイベントを作成できる', async () => {
      await assertSucceeds(
        communityRef(auth(MANAGER), APPROVED_COMMUNITY_ID).collection('events').doc('event-1').set(eventData),
      )
    })

    it('承認待ちコミュニティの manager はイベントを作成できない', async () => {
      await assertFails(
        communityRef(auth(MANAGER), PENDING_COMMUNITY_ID).collection('events').doc('event-1').set(eventData),
      )
    })
  })
})
