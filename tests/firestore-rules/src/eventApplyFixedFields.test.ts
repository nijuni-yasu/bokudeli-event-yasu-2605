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
 * 予約申請で確定し、以後は変えられない欄（#1427 受取時刻。未指定のときに受取時刻として使う開始日時と、店舗の更新権限の判定に使う partner_id も含む。#1797 注文期限）
 * 下書きのときだけコミュマネ・店舗が変更・削除できる。承認前の状態（下書き・申請中）へ戻せるのは店舗の予約却下（申請中 → 下書き）だけ。
 * 運営（support）は修正のため対象外。
 */
const PROJECT_ID = 'firestore-rules-test-event-apply-fixed'
const testDir = fileURLToPath(new URL('.', import.meta.url))

const COMMUNITY = 'community-1'
const EVENT = 'event-1'
const MANAGER = 'manager-1'
const PARTNER = 'partner-1'
const SUPPORT = 'support-1'

const FIXED_FIELDS = [
  'event_start_datetime',
  'event_pickup_end_datetime',
  'event_deadline_datetime',
  'event_shop_deadline_datetime',
  'event_organizer_deadline_datetime',
  // 業態とメニューリスト（#2564。15 §4.7）
  'service_format_id',
  'menu_list_id',
] as const

const STRING_FIELDS: readonly string[] = ['service_format_id', 'menu_list_id']

const BASE_MILLIS = Date.UTC(2027, 0, 10, 3, 0)
const original = Timestamp.fromMillis(BASE_MILLIS)
const changed = Timestamp.fromMillis(BASE_MILLIS - 15 * 60 * 1000)
/** 欄の型に合わせた元の値と変更後の値 */
const valuesOf = (field: string): { before: Timestamp | string; after: Timestamp | string } =>
  STRING_FIELDS.includes(field) ? { before: 'id-1', after: 'id-2' } : { before: original, after: changed }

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
    const { before, after } = valuesOf(field)
    it('下書きではコミュマネが変更できる', async () => {
      await seedEvent('in_draft', { [field]: before })
      await assertSucceeds(eventRef(MANAGER).update({ [field]: after }))
    })

    it('下書きではコミュマネが削除できる', async () => {
      await seedEvent('in_draft', { [field]: before })
      await assertSucceeds(eventRef(MANAGER).update({ [field]: deleteField() }))
    })

    it('下書きから予約申請へ切り替える書き込みで設定できる', async () => {
      await seedEvent('in_draft', {})
      await assertSucceeds(
        eventRef(MANAGER).update({ event_status: { value: 'applying_reservation' }, [field]: after }),
      )
    })

    it('予約申請中はコミュマネが変更できない', async () => {
      await seedEvent('applying_reservation', { [field]: before })
      await assertFails(eventRef(MANAGER).update({ [field]: after }))
    })

    it('予約承認後はコミュマネが削除できない', async () => {
      await seedEvent('accepting_order', { [field]: before })
      await assertFails(eventRef(MANAGER).update({ [field]: deleteField() }))
    })

    it('予約申請中に未設定の欄をコミュマネが追加できない', async () => {
      await seedEvent('applying_reservation', {})
      await assertFails(eventRef(MANAGER).update({ [field]: after }))
    })

    it('予約申請中でも欄を変えなければコミュマネは他の項目を更新できる', async () => {
      await seedEvent('applying_reservation', { [field]: before })
      await assertSucceeds(eventRef(MANAGER).update({ organizer_memo: 'updated', [field]: before }))
    })

    it('下書きでは店舗も変更できる', async () => {
      await seedEvent('in_draft', { [field]: before })
      await assertSucceeds(eventRef(PARTNER).update({ [field]: after }))
    })

    it('予約申請中は店舗が変更できない', async () => {
      await seedEvent('applying_reservation', { [field]: before })
      await assertFails(eventRef(PARTNER).update({ [field]: after }))
    })

    it('店舗は欄を変えずに予約を承認できる', async () => {
      await seedEvent('applying_reservation', { [field]: before })
      await assertSucceeds(eventRef(PARTNER).update({ event_status: { value: 'accepting_order' } }))
    })

    it('運営は予約承認後も修正できる', async () => {
      await seedEvent('accepting_order', { [field]: before })
      await assertSucceeds(eventRef(SUPPORT).update({ [field]: after }))
    })
  })

  describe('承認前の状態へ戻して固定を外す書き込み', () => {
    it('コミュマネは予約承認後のイベントを下書きへ戻せない', async () => {
      await seedEvent('accepting_order', { event_pickup_end_datetime: original })
      await assertFails(eventRef(MANAGER).update({ event_status: { value: 'in_draft' } }))
    })

    it('コミュマネは予約申請中のイベントを下書きへ戻せない', async () => {
      await seedEvent('applying_reservation', { event_pickup_end_datetime: original })
      await assertFails(eventRef(MANAGER).update({ event_status: { value: 'in_draft' } }))
    })

    it('店舗は予約を却下して下書きへ戻せる', async () => {
      await seedEvent('applying_reservation', { event_pickup_end_datetime: original })
      await assertSucceeds(eventRef(PARTNER).update({ event_status: { value: 'in_draft' } }))
    })

    it('店舗は予約承認後のイベントを下書きへ戻せない', async () => {
      await seedEvent('accepting_order', { event_pickup_end_datetime: original })
      await assertFails(eventRef(PARTNER).update({ event_status: { value: 'in_draft' } }))
    })

    it('店舗は予約承認後のイベントを申請中へ戻せない（申請中を経由して下書きへ戻す迂回）', async () => {
      await seedEvent('accepting_order', { event_pickup_end_datetime: original })
      await assertFails(eventRef(PARTNER).update({ event_status: { value: 'applying_reservation' } }))
    })

    it('コミュマネは予約承認後のイベントを申請中へ戻せない', async () => {
      await seedEvent('accepting_order', { event_pickup_end_datetime: original })
      await assertFails(eventRef(MANAGER).update({ event_status: { value: 'applying_reservation' } }))
    })

    it('予約承認後に申請中・下書きと順に戻して受取時刻を変える更新はすべて拒否される', async () => {
      await seedEvent('accepting_order', { event_pickup_end_datetime: original })
      await assertFails(eventRef(PARTNER).update({ event_status: { value: 'applying_reservation' } }))
      await assertFails(eventRef(PARTNER).update({ event_status: { value: 'in_draft' } }))
      await assertFails(eventRef(MANAGER).update({ event_pickup_end_datetime: changed }))
    })

    it('コミュマネは下書きから予約申請できる', async () => {
      await seedEvent('in_draft', { event_pickup_end_datetime: original })
      await assertSucceeds(eventRef(MANAGER).update({ event_status: { value: 'applying_reservation' } }))
    })

    it('店舗が却下した下書きでは、コミュマネが受取時刻を指定し直せる', async () => {
      await seedEvent('applying_reservation', { event_pickup_end_datetime: original })
      await assertSucceeds(eventRef(PARTNER).update({ event_status: { value: 'in_draft' } }))
      await assertSucceeds(eventRef(MANAGER).update({ event_pickup_end_datetime: changed }))
    })
  })

  describe('partner_id（店舗の更新権限の判定に使う）', () => {
    it('下書きではコミュマネが変更できる（お店の選び直し）', async () => {
      await seedEvent('in_draft', {})
      await assertSucceeds(eventRef(MANAGER).update({ partner_id: 'partner-2' }))
    })

    it('予約申請中はコミュマネが変更できない', async () => {
      await seedEvent('applying_reservation', {})
      await assertFails(eventRef(MANAGER).update({ partner_id: MANAGER }))
    })

    it('申請後に partner_id を自分に差し替えて店舗として下書きへ戻し、受取時刻を変える更新はすべて拒否される', async () => {
      await seedEvent('applying_reservation', { event_pickup_end_datetime: original })
      await assertFails(eventRef(MANAGER).update({ partner_id: MANAGER }))
      await assertFails(eventRef(MANAGER).update({ event_status: { value: 'in_draft' } }))
      await assertFails(eventRef(MANAGER).update({ event_pickup_end_datetime: changed }))
    })

    it('予約承認後は店舗も変更できない', async () => {
      await seedEvent('accepting_order', {})
      await assertFails(eventRef(PARTNER).update({ partner_id: 'partner-2' }))
    })
  })
})
