import { beforeAll, afterAll, beforeEach, describe, expect, it } from 'vitest'
import { initializeApp, deleteApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import type { UpsertServiceFormatRequest } from '@shokujii/common/apis/serviceFormat.js'
import { PartnerShop } from '@shokujii/common/schemas/PartnerShop.js'
import { PartnerMenuList } from '@shokujii/common/schemas/PartnerMenuList.js'
import { upsertServiceFormatHandler } from './serviceFormatOperations.js'
import { Partner } from '../stores/partner.js'

const PARTNER = 'partner-a'
const auth = { uid: PARTNER }
const day = { is_open: true, time_start: '11:00', time_end: '14:00', time_start2: '', time_end2: '' }
const input = (overrides: Partial<UpsertServiceFormatRequest> = {}): UpsertServiceFormatRequest => ({
  shop_id: 'shop-1',
  service_format_id: 'delivery',
  is_accepting: true,
  hours: Array(7).fill(day),
  order_deadline: { days_before: 1, time: 53100000 },
  menu_list_id: 'list-1',
  ...overrides,
})

const seedMenuList = async (partnerId: string, menuListId: string): Promise<void> => {
  const menuList = new PartnerMenuList(partnerId, menuListId, { menu_list_name: 'ランチ', menu_ids: ['menu-1'] })
  await getFirestore().doc(`partners/${partnerId}/menu_lists/${menuListId}`).set(menuList.toFirestore())
}

const formatsOf = async () => await new Partner(PARTNER).getServiceFormats('shop-1')

// 種類ごとの上書き・メニューリストの所属の検査を、実際の Firestore transaction で確かめる（#2563）
describe.skipIf(process.env.FIRESTORE_EMULATOR_HOST == null)('業態の保存（エミュレータ）', () => {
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
      upsertServiceFormatHandler({ auth, data: input({ service_format_id: 'eatin' }) }),
    ).rejects.toMatchObject({ code: 'invalid-argument', message: 'service-format-invalid-content' })
    await expect(
      upsertServiceFormatHandler({ auth, data: input({ hours: Array(7).fill({ ...day, is_open: false }) }) }),
    ).rejects.toMatchObject({ code: 'invalid-argument', message: 'service-format-invalid-content' })
    expect(await formatsOf()).toHaveLength(0)
  })

  it('ドキュメント ID は種類で、種類ごとに 1 つ。保存し直すと上書きし、作成日時は引き継ぐ', async () => {
    await upsertServiceFormatHandler({ auth, data: input() })
    const [created] = await formatsOf()
    expect(created?.id).toBe('delivery')
    // 配達距離の指定が無ければ既定値
    expect(created?.range_min_orders).toHaveLength(3)
    await upsertServiceFormatHandler({
      auth,
      data: input({ menu_list_id: 'list-2', range_min_orders: [{ range: 3, min_orders: 5 }] }),
    })
    const formats = await formatsOf()
    expect(formats).toHaveLength(1)
    expect(formats[0]?.menu_list_id).toBe('list-2')
    expect(formats[0]?.range_min_orders).toEqual([{ range: 3, min_orders: 5 }])
    expect(formats[0]?.created_at).toBe(created?.created_at)
  })

  it('受け付けない業態はメニューリストが無くても保存できる', async () => {
    await upsertServiceFormatHandler({
      auth,
      data: input({ service_format_id: 'takeout', is_accepting: false, menu_list_id: undefined }),
    })
    const [format] = await formatsOf()
    expect(format?.id).toBe('takeout')
    expect(format?.is_accepting).toBe(false)
  })

  it('イートインは部ごとにメニューリストを持てる', async () => {
    await upsertServiceFormatHandler({
      auth,
      data: input({
        service_format_id: 'eatin',
        menu_list_id: undefined,
        hours: Array(7).fill({ ...day, time_start2: '17:00', time_end2: '22:00' }),
        menu_list_ids_by_part: { part1: ['list-1'], part2: ['list-1', 'list-2'] },
      }),
    })
    const [format] = await formatsOf()
    expect(format?.menu_list_ids_by_part).toEqual({ part1: ['list-1'], part2: ['list-1', 'list-2'] })
    expect(format?.menu_list_id).toBeUndefined()
  })

  it('他の partner のメニューリスト・存在しない店舗は使えない', async () => {
    await seedMenuList('partner-b', 'list-b')
    await expect(upsertServiceFormatHandler({ auth, data: input({ menu_list_id: 'list-b' }) })).rejects.toMatchObject({
      code: 'failed-precondition',
      message: 'service-format-menu-list-missing',
    })
    await expect(upsertServiceFormatHandler({ auth, data: input({ shop_id: 'shop-x' }) })).rejects.toMatchObject({
      code: 'not-found',
    })
    expect(await formatsOf()).toHaveLength(0)
  })
})
