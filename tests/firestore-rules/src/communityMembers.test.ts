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

const PROJECT_ID = 'firestore-rules-community-members'
const testDir = fileURLToPath(new URL('.', import.meta.url))

const SUPPORT_USER = 'support-user'
const MANAGER = 'manager-user'
const MEMBER = 'member-user'
const OTHER_USER = 'other-user'
const COMMUNITY_ID = 'community-1'
const NEW_COMMUNITY_ID = 'community-new'

let testEnv: RulesTestEnvironment

function auth(userId: string) {
  return testEnv.authenticatedContext(userId)
}

function communityRef(context: RulesTestContext, communityId: string) {
  return context.firestore().collection('communities').doc(communityId)
}

function memberRef(context: RulesTestContext, communityId: string, userId: string) {
  return communityRef(context, communityId).collection('members').doc(userId)
}

/** base/src/stores/community.ts の createNewCommunity が書くコミュニティ本体（PF 用・enterprise_id なし） */
function newCommunityData(communityId: string) {
  return {
    community_id: communityId,
    community_name: 'New Community',
    community_account: communityId,
    is_approved: false,
    is_public: true,
  }
}

describe('communities/{community}/members firestore rules (#2494)', () => {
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
      await communityRef(context, COMMUNITY_ID).set({
        community_id: COMMUNITY_ID,
        community_name: 'Community',
        community_account: COMMUNITY_ID,
        is_approved: true,
        is_public: true,
      })
      await memberRef(context, COMMUNITY_ID, MANAGER).set({ roles: ['manager'] })
    })
  })

  describe('本人による参加', () => {
    it('一般ユーザーは既存コミュニティの自分の members 文書に manager を書けない', async () => {
      await assertFails(memberRef(auth(MEMBER), COMMUNITY_ID, MEMBER).set({ roles: ['manager'] }))
    })

    it('一般ユーザーは manager 以外の値を混ぜても roles を書けない', async () => {
      await assertFails(memberRef(auth(MEMBER), COMMUNITY_ID, MEMBER).set({ roles: ['member', 'manager'] }))
      await assertFails(memberRef(auth(MEMBER), COMMUNITY_ID, MEMBER).set({ roles: ['member'] }))
    })

    it('一般ユーザーは roles を空にして参加できる（joinCommunity）', async () => {
      await assertSucceeds(memberRef(auth(MEMBER), COMMUNITY_ID, MEMBER).set({ roles: [], updated_at: new Date() }))
    })

    it('一般ユーザーは roles なしでも参加できる', async () => {
      await assertSucceeds(memberRef(auth(MEMBER), COMMUNITY_ID, MEMBER).set({ updated_at: new Date() }))
    })

    it('一般ユーザーは他人の members 文書を作成できない', async () => {
      await assertFails(memberRef(auth(MEMBER), COMMUNITY_ID, OTHER_USER).set({ roles: [] }))
    })

    it('未認証では参加できない', async () => {
      await assertFails(memberRef(testEnv.unauthenticatedContext(), COMMUNITY_ID, MEMBER).set({ roles: [] }))
    })

    it('一般ユーザーは参加後に自分を manager に更新できない', async () => {
      await testEnv.withSecurityRulesDisabled(async (context) => {
        await memberRef(context, COMMUNITY_ID, MEMBER).set({ roles: [] })
      })
      await assertFails(memberRef(auth(MEMBER), COMMUNITY_ID, MEMBER).update({ roles: ['manager'] }))
    })

    it('manager になれなかった一般ユーザーは manager 限定のデータを読めない', async () => {
      await assertFails(memberRef(auth(MEMBER), COMMUNITY_ID, MEMBER).set({ roles: ['manager'] }))
      await assertFails(communityRef(auth(MEMBER), COMMUNITY_ID).collection('letters').doc('letter-1').get())
    })
  })

  describe('コミュニティ作成', () => {
    it('作成者はコミュニティ本体と同じ batch で自分を manager にできる', async () => {
      const context = auth(MEMBER)
      const batch = context.firestore().batch()
      batch.set(communityRef(context, NEW_COMMUNITY_ID), newCommunityData(NEW_COMMUNITY_ID), { merge: true })
      batch.set(memberRef(context, NEW_COMMUNITY_ID, MEMBER), { roles: ['manager'], updated_at: new Date() })
      await assertSucceeds(batch.commit())
    })

    it('コミュニティ作成時でも manager 以外の roles は書けない', async () => {
      const context = auth(MEMBER)
      const batch = context.firestore().batch()
      batch.set(communityRef(context, NEW_COMMUNITY_ID), newCommunityData(NEW_COMMUNITY_ID))
      batch.set(memberRef(context, NEW_COMMUNITY_ID, MEMBER), { roles: ['manager', 'admin'] })
      await assertFails(batch.commit())
    })

    it('既存コミュニティには batch でも自分を manager にできない', async () => {
      const context = auth(MEMBER)
      const batch = context.firestore().batch()
      batch.set(memberRef(context, COMMUNITY_ID, MEMBER), { roles: ['manager'] })
      await assertFails(batch.commit())
    })

    it('別のコミュニティを作成する batch に乗せても既存コミュニティの manager にはなれない', async () => {
      const context = auth(MEMBER)
      const batch = context.firestore().batch()
      batch.set(communityRef(context, NEW_COMMUNITY_ID), newCommunityData(NEW_COMMUNITY_ID))
      batch.set(memberRef(context, COMMUNITY_ID, MEMBER), { roles: ['manager'] })
      await assertFails(batch.commit())
    })

    it('コミュニティ作成時でも他人を manager にはできない', async () => {
      const context = auth(MEMBER)
      const batch = context.firestore().batch()
      batch.set(communityRef(context, NEW_COMMUNITY_ID), newCommunityData(NEW_COMMUNITY_ID))
      batch.set(memberRef(context, NEW_COMMUNITY_ID, OTHER_USER), { roles: ['manager'] })
      await assertFails(batch.commit())
    })
  })

  describe('コミュマネ・サポートによる操作（従来どおり）', () => {
    it('コミュマネは他のユーザーの members 文書を作成・manager に更新できる', async () => {
      await assertSucceeds(memberRef(auth(MANAGER), COMMUNITY_ID, OTHER_USER).set({ roles: [] }))
      await assertSucceeds(memberRef(auth(MANAGER), COMMUNITY_ID, OTHER_USER).update({ roles: ['manager'] }))
    })

    it('サポートは members 文書を manager として作成できる', async () => {
      await assertSucceeds(memberRef(auth(SUPPORT_USER), COMMUNITY_ID, OTHER_USER).set({ roles: ['manager'] }))
    })
  })
})
