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

const testDir = fileURLToPath(new URL('.', import.meta.url))
const PARTNER_A = 'partner-a'
const SUPPORT_USER = 'support-user'
const FORMATS_PATH = `partners/${PARTNER_A}/shops/shop-1/service_formats`
let testEnv: RulesTestEnvironment

const formatData = {
  partner_id: PARTNER_A,
  shop_id: 'shop-1',
  service_format: 'delivery',
  is_accepting: true,
  hours: Array(7).fill({ is_open: true, time_start: '11:00', time_end: '14:00', time_start2: '', time_end2: '' }),
  order_deadline: { days_before: 1, time: 53100000 },
  menu_list_id: 'list-1',
}

const formatsOf = (uid: string | null) => {
  const context = uid == null ? testEnv.unauthenticatedContext() : testEnv.authenticatedContext(uid)
  return context.firestore().collection(FORMATS_PATH)
}

// 業態は誰でも読め、書き込みは Callable（Admin SDK）だけ（03 §5.6、#2563）
describe('partners/{partner_id}/shops/{shop}/service_formats', () => {
  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: 'demo-partner-service-formats-rules',
      firestore: { rules: readFileSync(resolve(testDir, '../../../firestore.rules'), 'utf8') },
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
        .doc('configs/global')
        .set({ support_user_ids: [SUPPORT_USER] })
      await context.firestore().doc(`${FORMATS_PATH}/delivery`).set(formatData)
    })
  })

  it('誰でも読める', async () => {
    await assertSucceeds(formatsOf(null).doc('delivery').get())
    await assertSucceeds(formatsOf(null).get())
  })

  it('イベント作成のため、全店舗の業態を collectionGroup で読める（#2564）', async () => {
    await assertSucceeds(testEnv.unauthenticatedContext().firestore().collectionGroup('service_formats').get())
  })

  it('店舗本人も直接は作成・変更・削除できない', async () => {
    const formats = formatsOf(PARTNER_A)
    await assertFails(formats.doc('takeout').set(formatData))
    await assertFails(formats.doc('delivery').update({ is_accepting: false }))
    await assertFails(formats.doc('delivery').delete())
  })

  it('サポートも直接は書けない', async () => {
    await assertFails(formatsOf(SUPPORT_USER).doc('takeout').set(formatData))
  })
})
