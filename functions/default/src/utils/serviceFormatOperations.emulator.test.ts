import { beforeAll, afterAll, beforeEach, describe, expect, it } from 'vitest'
import { initializeApp, deleteApp } from 'firebase-admin/app'
import { getFirestore, Timestamp } from 'firebase-admin/firestore'
import type { UpsertServiceFormatRequest } from '@shokujii/common/apis/serviceFormat.js'
import { PartnerShop } from '@shokujii/common/schemas/PartnerShop.js'
import { PartnerMenuList } from '@shokujii/common/schemas/PartnerMenuList.js'
import { upsertServiceFormatHandler, deleteServiceFormatHandler } from './serviceFormatOperations.js'
import { Partner } from '../stores/partner.js'

const PARTNER = 'partner-a'
const auth = { uid: PARTNER }
const input = (overrides: Partial<UpsertServiceFormatRequest> = {}): UpsertServiceFormatRequest => ({
  shop_id: 'shop-1',
  service_format_id: 'sf-1',
  create: true,
  name: '平日ランチ',
  service_format: 'delivery',
  weekdays: [1, 2, 3],
  time_start: '11:00',
  time_end: '14:00',
  menu_list_ids: ['list-1'],
  order_deadline: { kind: 'days_before', days_before: 1, time: '15:00' },
  ...overrides,
})

const seedMenuList = async (partnerId: string, menuListId: string): Promise<void> => {
  const menuList = new PartnerMenuList(partnerId, menuListId, { menu_list_name: 'ランチ', menu_ids: ['menu-1'] })
  await getFirestore().doc(`partners/${partnerId}/menu_lists/${menuListId}`).set(menuList.toFirestore())
}

/**
 * 業態と、そのうちのメニューリストを使う開催前のイベント。
 * 検査に使う項目だけを書く（読み取り時は AppSchema の既定値で補われる）
 */
const seedUnfinishedEvent = async (menuListId: string): Promise<void> => {
  const startMillis = Date.now() + 2 * 24 * 60 * 60 * 1000
  await getFirestore()
    .doc('communities/c1/events/event-1')
    .set({
      community_id: 'c1',
      community_name: 'コミュニティ',
      community_account: 'community',
      partner_id: PARTNER,
      shop_id: 'shop-1',
      service_format_id: 'sf-1',
      menu_list_id: menuListId,
      event_start_datetime: Timestamp.fromMillis(startMillis),
      event_end_datetime: Timestamp.fromMillis(startMillis + 60 * 60 * 1000),
      event_status: { value: 'accepting_order', shop_comment: '' },
      is_deleted: false,
    })
}

const formatsOf = async () => await new Partner(PARTNER).getServiceFormats('shop-1')

// 重複・所属・使用中イベントの検査を、実際の Firestore transaction で確かめる（#2563）
describe.skipIf(process.env.FIRESTORE_EMULATOR_HOST == null)('業態の保存・削除（エミュレータ）', () => {
  const projectId = 'demo-service-format-operations'
  let app: ReturnType<typeof initializeApp>
  beforeAll(() => {
    app = initializeApp({ projectId })
  })
  afterAll(async () => {
    await deleteApp(app)
  })
  beforeEach(async () => {
    await getFirestore().recursiveDelete(getFirestore().collection('partners'))
    await getFirestore().recursiveDelete(getFirestore().collection('communities'))
    const shop = new PartnerShop(PARTNER, 'shop-1', {
      shop_name: '店',
      shop_description: '説明',
      shop_genre: '和食',
      shop_email: 'shop@example.com',
      shop_phone: '03-0000-0000',
      shop_postcode: '1000001',
      shop_address_base: '東京都千代田区',
      shop_address_detail: '1-1',
      shop_address_latitude: 35.681236,
      shop_address_longitude: 139.767125,
      is_approved: true,
      is_open: true,
    })
    await getFirestore().doc(`partners/${PARTNER}/shops/shop-1`).set(shop.toFirestore())
    await seedMenuList(PARTNER, 'list-1')
    await seedMenuList(PARTNER, 'list-2')
  })

  it('未認証・不正入力では書き込まない', async () => {
    await expect(upsertServiceFormatHandler({ data: input() })).rejects.toMatchObject({ code: 'unauthenticated' })
    await expect(
      upsertServiceFormatHandler({ auth, data: { ...input(), delivery_provider: 'shop' } }),
    ).rejects.toMatchObject({ code: 'invalid-argument' })
    await expect(
      upsertServiceFormatHandler({
        auth,
        data: input({ service_format: 'takeout' }),
      }),
    ).rejects.toMatchObject({ code: 'invalid-argument' })
    expect(await formatsOf()).toHaveLength(0)
  })

  it('保存でき、デリバリーには配達主体が付く。複数のメニューリストを持てる', async () => {
    await upsertServiceFormatHandler({ auth, data: input({ menu_list_ids: ['list-1', 'list-2'] }) })
    const [format] = await formatsOf()
    expect(format?.menu_list_ids).toEqual(['list-1', 'list-2'])
    expect(format?.delivery_provider).toBe('shop')
  })

  it('同じ種別で時間帯が重なれば保存できず、端が接するだけなら保存できる', async () => {
    await upsertServiceFormatHandler({ auth, data: input() })
    await expect(
      upsertServiceFormatHandler({
        auth,
        data: input({ service_format_id: 'sf-2', weekdays: [3], time_start: '13:00', time_end: '15:00' }),
      }),
    ).rejects.toMatchObject({ code: 'failed-precondition', message: 'service-format-overlapping' })
    await upsertServiceFormatHandler({
      auth,
      data: input({ service_format_id: 'sf-3', weekdays: [3], time_start: '14:00', time_end: '17:00' }),
    })
    await upsertServiceFormatHandler({
      auth,
      data: input({
        service_format_id: 'sf-4',
        service_format: 'takeout',
        order_deadline: { kind: 'minutes_before', minutes_before: 30 },
      }),
    })
    expect(await formatsOf()).toHaveLength(3)
  })

  it('他の partner のメニューリスト・存在しない店舗は使えない', async () => {
    await seedMenuList('partner-b', 'list-b')
    await expect(
      upsertServiceFormatHandler({ auth, data: input({ menu_list_ids: ['list-b'] }) }),
    ).rejects.toMatchObject({ code: 'failed-precondition', message: 'service-format-menu-list-missing' })
    await expect(upsertServiceFormatHandler({ auth, data: input({ shop_id: 'shop-x' }) })).rejects.toMatchObject({
      code: 'not-found',
    })
  })

  it('開催前のイベントが使っていれば、削除・種別変更・使用中リストの解除ができない', async () => {
    await upsertServiceFormatHandler({ auth, data: input({ menu_list_ids: ['list-1', 'list-2'] }) })
    await seedUnfinishedEvent('list-2')
    await expect(
      deleteServiceFormatHandler({ auth, data: { shop_id: 'shop-1', service_format_id: 'sf-1' } }),
    ).rejects.toMatchObject({ code: 'failed-precondition', message: 'service-format-in-use' })
    await expect(
      upsertServiceFormatHandler({
        auth,
        data: input({
          create: false,
          service_format: 'takeout',
          order_deadline: { kind: 'minutes_before', minutes_before: 30 },
        }),
      }),
    ).rejects.toMatchObject({ code: 'failed-precondition', message: 'service-format-in-use' })
    await expect(
      upsertServiceFormatHandler({ auth, data: input({ create: false, menu_list_ids: ['list-1'] }) }),
    ).rejects.toMatchObject({ code: 'failed-precondition', message: 'service-format-menu-list-in-use' })
    // 使っていないリストは外せる
    await upsertServiceFormatHandler({ auth, data: input({ create: false, menu_list_ids: ['list-2'] }) })
    expect((await formatsOf())[0]?.menu_list_ids).toEqual(['list-2'])
  })

  it('変換できない不正なイベント（他店舗・同じ店舗）があっても、業態の保存・削除は止まらない', async () => {
    await upsertServiceFormatHandler({ auth, data: input() })
    const broken = { service_format_id: 'sf-1', event_max_people: 0 }
    await getFirestore()
      .doc('communities/c1/events/other-shop')
      .set({ ...broken, partner_id: PARTNER, shop_id: 'shop-2' })
    await getFirestore()
      .doc('communities/c1/events/same-shop')
      .set({ ...broken, partner_id: PARTNER, shop_id: 'shop-1' })
    await upsertServiceFormatHandler({ auth, data: input({ create: false, name: '変更後' }) })
    await deleteServiceFormatHandler({ auth, data: { shop_id: 'shop-1', service_format_id: 'sf-1' } })
    expect(await formatsOf()).toHaveLength(0)
  })

  it('使っているイベントが無ければ削除できる', async () => {
    await upsertServiceFormatHandler({ auth, data: input() })
    await deleteServiceFormatHandler({ auth, data: { shop_id: 'shop-1', service_format_id: 'sf-1' } })
    expect(await formatsOf()).toHaveLength(0)
  })
})
