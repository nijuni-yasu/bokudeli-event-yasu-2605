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
const PARTNER_B = 'partner-b'
const SUPPORT_USER = 'support-user'
let testEnv: RulesTestEnvironment

const listData = (overrides: Record<string, unknown> = {}) => ({
  partner_id: PARTNER_A,
  menu_list_name: '平日ランチ',
  menu_ids: ['menu-1', 'menu-2'],
  ...overrides,
})

const listsOf = (uid: string | null) => {
  const context = uid == null ? testEnv.unauthenticatedContext() : testEnv.authenticatedContext(uid)
  return context.firestore().collection(`partners/${PARTNER_A}/menu_lists`)
}

// メニューリストは店舗本人（またはサポート）が直接書く（03 §5.5、#2562）
describe('partners/{partner_id}/menu_lists', () => {
  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: 'demo-partner-menu-lists-rules',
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
      await context.firestore().doc(`partners/${PARTNER_A}/menu_lists/existing`).set(listData())
    })
  })

  it('誰でも読める', async () => {
    await assertSucceeds(listsOf(null).doc('existing').get())
  })

  it('店舗本人は作成・変更・削除できる', async () => {
    const lists = listsOf(PARTNER_A)
    await assertSucceeds(lists.doc('new').set(listData()))
    await assertSucceeds(lists.doc('existing').update({ menu_list_name: '夜', menu_ids: ['menu-2'] }))
    await assertSucceeds(lists.doc('existing').delete())
  })

  it('サポートは作成・変更・削除できる', async () => {
    const lists = listsOf(SUPPORT_USER)
    await assertSucceeds(lists.doc('new').set(listData()))
    await assertSucceeds(lists.doc('existing').update({ menu_list_name: '夜' }))
    await assertSucceeds(lists.doc('existing').delete())
  })

  for (const uid of [PARTNER_B, null]) {
    it(`${uid ?? '未認証'} は作成・変更・削除できない`, async () => {
      const lists = listsOf(uid)
      await assertFails(lists.doc('new').set(listData()))
      await assertFails(lists.doc('existing').update({ menu_list_name: '夜' }))
      await assertFails(lists.doc('existing').delete())
    })
  }

  it('空のリスト・101 件・名前の範囲外・他の partner_id は保存できない', async () => {
    const lists = listsOf(PARTNER_A)
    await assertFails(lists.doc('new').set(listData({ menu_ids: [] })))
    await assertFails(
      lists.doc('new').set(listData({ menu_ids: Array.from({ length: 101 }, (_, index) => `menu-${index}`) })),
    )
    await assertFails(lists.doc('new').set(listData({ menu_list_name: '' })))
    await assertFails(lists.doc('new').set(listData({ menu_list_name: 'あ'.repeat(81) })))
    await assertFails(lists.doc('new').set(listData({ partner_id: PARTNER_B })))
    await assertFails(lists.doc('existing').update({ menu_ids: [] }))
  })
})
