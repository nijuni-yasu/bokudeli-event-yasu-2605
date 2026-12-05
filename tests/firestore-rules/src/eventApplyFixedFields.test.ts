import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import { deleteField, Timestamp } from 'firebase/firestore'

/**
 * 予約申請で確定し、以後は変えられない欄（#1427 受取時刻）
 * 下書きのときだけコミュマネが変更・削除でき、店舗は常に変更できない。運営（support）は修正のため対象外。
 */
const PROJECT_ID = 'firestore-rules-test-event-apply-fixed'
const testDir = fileURLToPath(new URL('.', import.meta.url))

const COMMUNITY = 'community-1'
const EVENT = 'event-1'
const MANAGER = 'manager-1'
const PARTNER = 'partner-1'
const SUPPORT = 'support-1'

const FIXED_FIELDS = ['event_pickup_end_datetime'] as const

const BASE_MILLIS = Date.UTC(2027, 0, 10, 3, 0)
const original = Timestamp.fromMillis(BASE_MILLIS)
const changed = Timestamp.fromMillis(BASE_MILLIS - 15 * 60 * 1000)

let testEnv: RulesTestEnvironment

function eventRef(uid: string) {
  return testEnv
    .authenticatedContext(uid)
    .firestore()
    .collection('communities')
    .doc(COMMUNITY)
    .collection('events')
    .doc(EVENT)
}

async function seedEvent(status: string, extra: Record<string, unknown>): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (admin) => {
    await admin
      .firestore()
      .collection('communities')
      .doc(COMMUNITY)
      .collection('events')
      .doc(EVENT)
      .set({ event_status: { value: status }, partner_id: PARTNER, organizer_memo: 'memo', ...extra })
  })
}

describe('予約申請後に固定する欄の firestore rules', () => {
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
    await testEnv.withSecurityRulesDisabled(async (admin) => {
      const db = admin.firestore()
      await db
        .collection('configs')
        .doc('global')
        .set({ support_user_ids: [SUPPORT] })
      await db.collection('communities').doc(COMMUNITY).set({ community_name: 'C1', is_approved: true })
      await db
        .collection('communities')
        .doc(COMMUNITY)
        .collection('members')
        .doc(MANAGER)
        .set({ roles: ['manager'] })
    })
  })

  describe.each(FIXED_FIELDS)('%s', (field) => {
    it('下書きではコミュマネが変更できる', async () => {
      await seedEvent('in_draft', { [field]: original })
      await assertSucceeds(eventRef(MANAGER).update({ [field]: changed }))
    })

    it('下書きではコミュマネが削除できる', async () => {
      await seedEvent('in_draft', { [field]: original })
      await assertSucceeds(eventRef(MANAGER).update({ [field]: deleteField() }))
    })

    it('下書きから予約申請へ切り替える書き込みで設定できる', async () => {
      await seedEvent('in_draft', {})
      await assertSucceeds(
        eventRef(MANAGER).update({ event_status: { value: 'applying_reservation' }, [field]: changed }),
      )
    })

    it('予約申請中はコミュマネが変更できない', async () => {
      await seedEvent('applying_reservation', { [field]: original })
      await assertFails(eventRef(MANAGER).update({ [field]: changed }))
    })

    it('予約承認後はコミュマネが削除できない', async () => {
      await seedEvent('accepting_order', { [field]: original })
      await assertFails(eventRef(MANAGER).update({ [field]: deleteField() }))
    })

    it('予約申請中に未設定の欄をコミュマネが追加できない', async () => {
      await seedEvent('applying_reservation', {})
      await assertFails(eventRef(MANAGER).update({ [field]: changed }))
    })

    it('予約申請中でも欄を変えなければコミュマネは他の項目を更新できる', async () => {
      await seedEvent('applying_reservation', { [field]: original })
      await assertSucceeds(eventRef(MANAGER).update({ organizer_memo: 'updated', [field]: original }))
    })

    it('店舗は変更できない', async () => {
      await seedEvent('applying_reservation', { [field]: original })
      await assertFails(eventRef(PARTNER).update({ [field]: changed }))
    })

    it('店舗は欄を変えずに予約を承認できる', async () => {
      await seedEvent('applying_reservation', { [field]: original })
      await assertSucceeds(eventRef(PARTNER).update({ event_status: { value: 'accepting_order' } }))
    })

    it('運営は予約承認後も修正できる', async () => {
      await seedEvent('accepting_order', { [field]: original })
      await assertSucceeds(eventRef(SUPPORT).update({ [field]: changed }))
    })
  })
})
