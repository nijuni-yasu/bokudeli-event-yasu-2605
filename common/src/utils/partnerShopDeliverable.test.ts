import { describe, expect, it } from 'vitest'
import { DateTime } from 'luxon'
import { PartnerShop } from '../schemas/PartnerShop.js'
import {
  distanceKmBetween,
  getDeliverablePartnerShopsSorted,
  getPartnerShopsWithAvailability,
  getPublicShopList,
  isPartnerShopIdDeliverableAt,
} from './partnerShopDeliverable.js'

const tokyoStation = { longitude: 139.767125, latitude: 35.681236 }

/** JST で営業時間内の月曜 12:00 のエポック */
function mondayNoonJst2026(): number {
  return DateTime.fromObject({ year: 2026, month: 6, day: 1, hour: 12, minute: 0 }, { zone: 'Asia/Tokyo' }).toMillis()
}

function makeShop(
  shopId: string,
  lat: number,
  lon: number,
  overrides: Partial<ConstructorParameters<typeof PartnerShop>[2]> = {},
): PartnerShop {
  const { shop_time, ...rest } = overrides
  const shop = new PartnerShop('partner1', shopId, {
    shop_address_latitude: lat,
    shop_address_longitude: lon,
    is_approved: true,
    is_open: true,
    shop_name: `Shop ${shopId}`,
    ...rest,
  })
  // コンストラクタは shop_time を DB 形式の文字列で parse するため、App 形式（ミリ秒）は生成後に代入する
  if (shop_time != null) {
    shop.shop_time = shop_time
  }
  return shop
}

describe('distanceKmBetween', () => {
  it('同一点は距離 0 に近い', () => {
    expect(distanceKmBetween(tokyoStation, tokyoStation)).toBeLessThan(0.001)
  })

  it('東京駅と大阪駅付近は数百 km 離れている', () => {
    const osaka = { longitude: 135.502165, latitude: 34.693738 }
    const d = distanceKmBetween(tokyoStation, osaka)
    expect(d).toBeGreaterThan(300)
    expect(d).toBeLessThan(500)
  })
})

describe('getDeliverablePartnerShopsSorted', () => {
  const start = mondayNoonJst2026()

  it('開催地が null のときは空配列', () => {
    expect(getDeliverablePartnerShopsSorted(null, start, [makeShop('a', 35.681236, 139.767125)])).toEqual([])
  })

  it('開始日時が無効のときは空配列', () => {
    expect(getDeliverablePartnerShopsSorted(tokyoStation, null, [makeShop('a', 35.681236, 139.767125)])).toEqual([])
    expect(getDeliverablePartnerShopsSorted(tokyoStation, 0, [makeShop('a', 35.681236, 139.767125)])).toEqual([])
  })

  it('圏内・営業内・承認済みの店だけ返す', () => {
    const near = makeShop('near', 35.681236, 139.767125)
    const far = makeShop('far', 34.693738, 135.502165)
    const list = getDeliverablePartnerShopsSorted(tokyoStation, start, [near, far])
    expect(list.map((s) => s.shop_id)).toEqual(['near'])
  })

  it('未承認の店は含めない', () => {
    const shop = makeShop('x', 35.681236, 139.767125, { is_approved: false })
    expect(getDeliverablePartnerShopsSorted(tokyoStation, start, [shop])).toEqual([])
  })
})

describe('isPartnerShopIdDeliverableAt', () => {
  const start = mondayNoonJst2026()
  const near = makeShop('near', 35.681236, 139.767125)

  it('shop_id が空なら true', () => {
    expect(isPartnerShopIdDeliverableAt('', tokyoStation, start, [near])).toBe(true)
  })

  it('配達可能なら true', () => {
    expect(isPartnerShopIdDeliverableAt('near', tokyoStation, start, [near])).toBe(true)
  })

  it('配達圏外なら false', () => {
    expect(isPartnerShopIdDeliverableAt('osaka', tokyoStation, start, [near])).toBe(false)
  })
})

describe('getPartnerShopsWithAvailability', () => {
  const start = mondayNoonJst2026()
  /** 0:00 からのミリ秒（shop_time の時刻表現） */
  const hm = (hour: number): number => hour * 60 * 60 * 1000
  const closedAll: PartnerShop['shop_time'] = Array.from({ length: 7 }, () => ({
    is_open: false,
    time_start: hm(11),
    time_end: hm(14),
    time_start2: null,
    time_end2: null,
  }))
  /** 月曜（index 1）だけ指定時間で営業 */
  const mondayOnly = (startHour: number, endHour: number): PartnerShop['shop_time'] =>
    closedAll.map((t, i) => (i === 1 ? { ...t, is_open: true, time_start: hm(startHour), time_end: hm(endHour) } : t))

  it('開催地が null のときは空配列', () => {
    expect(getPartnerShopsWithAvailability(null, start, [makeShop('a', 35.681236, 139.767125)])).toEqual([])
  })

  it('注文できる店舗は理由が空', () => {
    const list = getPartnerShopsWithAvailability(tokyoStation, start, [makeShop('near', 35.681236, 139.767125)])
    expect(list.map((s) => [s.shop_id, s.unavailable_reasons])).toEqual([['near', []]])
  })

  it('配達圏外の店舗も SHOP_NOT_IN_DELIVERY_AREA 付きで含める', () => {
    const list = getPartnerShopsWithAvailability(tokyoStation, start, [makeShop('far', 34.693738, 135.502165)])
    expect(list.map((s) => [s.shop_id, s.unavailable_reasons])).toEqual([['far', ['SHOP_NOT_IN_DELIVERY_AREA']]])
  })

  it('開催日が定休日なら SHOP_CLOSED_DAY', () => {
    const shop = makeShop('closed', 35.681236, 139.767125, { shop_time: closedAll })
    const list = getPartnerShopsWithAvailability(tokyoStation, start, [shop])
    expect(list[0]?.unavailable_reasons).toEqual(['SHOP_CLOSED_DAY'])
  })

  it('営業日だが受取枠が営業時間に重ならなければ SHOP_OUTSIDE_HOURS', () => {
    const shop = makeShop('dinner', 35.681236, 139.767125, { shop_time: mondayOnly(17, 21) })
    const list = getPartnerShopsWithAvailability(tokyoStation, start, [shop])
    expect(list[0]?.unavailable_reasons).toEqual(['SHOP_OUTSIDE_HOURS'])
  })

  it('理由が複数あればすべて返す', () => {
    const shop = makeShop('farClosed', 34.693738, 135.502165, { shop_time: closedAll })
    const list = getPartnerShopsWithAvailability(tokyoStation, start, [shop])
    expect(list[0]?.unavailable_reasons).toEqual(['SHOP_NOT_IN_DELIVERY_AREA', 'SHOP_CLOSED_DAY'])
  })

  it('開始日時が無いときは営業日・営業時間を判定しない', () => {
    const shop = makeShop('closed', 35.681236, 139.767125, { shop_time: closedAll })
    const list = getPartnerShopsWithAvailability(tokyoStation, null, [shop])
    expect(list[0]?.unavailable_reasons).toEqual([])
  })

  it('未承認・閉店・緯度経度なしの店舗は含めない', () => {
    const list = getPartnerShopsWithAvailability(tokyoStation, start, [
      makeShop('notApproved', 35.681236, 139.767125, { is_approved: false }),
      makeShop('notOpen', 35.681236, 139.767125, { is_open: false }),
      makeShop('noLocation', 35.681236, 139.767125, { shop_address_latitude: undefined }),
    ])
    expect(list).toEqual([])
  })

  it('注文できる店舗が先、各グループ内は距離の近い順', () => {
    // 東京駅から北へ約 1.1 km / 2.2 km / 3.3 km / 4.4 km
    const list = getPartnerShopsWithAvailability(tokyoStation, start, [
      makeShop('closed4', 35.721236, 139.767125, { shop_time: closedAll }),
      makeShop('ok3', 35.711236, 139.767125),
      makeShop('closed1', 35.691236, 139.767125, { shop_time: closedAll }),
      makeShop('ok2', 35.701236, 139.767125),
    ])
    expect(list.map((s) => s.shop_id)).toEqual(['ok2', 'ok3', 'closed1', 'closed4'])
  })

  it('getDeliverablePartnerShopsSorted は注文できる店舗だけを返す', () => {
    const list = getDeliverablePartnerShopsSorted(tokyoStation, start, [
      makeShop('ok', 35.681236, 139.767125),
      makeShop('closed', 35.681236, 139.767125, { shop_time: closedAll }),
    ])
    expect(list.map((s) => s.shop_id)).toEqual(['ok'])
  })
})

describe('getPublicShopList', () => {
  // 東京駅から北へ約 1.1 km / 4.4 km、大阪駅付近（配達圏外）
  const near = () => makeShop('near', 35.691236, 139.767125, { shop_name: 'い' })
  const middle = () => makeShop('middle', 35.721236, 139.767125, { shop_name: 'あ' })
  const osaka = () => makeShop('osaka', 34.693738, 135.502165, { shop_name: 'う' })

  it('店舗が無ければ空配列', () => {
    expect(getPublicShopList(tokyoStation, null)).toEqual([])
  })

  it('未承認・閉店の店舗は含めない', () => {
    const list = getPublicShopList(null, [
      makeShop('notApproved', 35.681236, 139.767125, { is_approved: false }),
      makeShop('notOpen', 35.681236, 139.767125, { is_open: false }),
    ])
    expect(list).toEqual([])
  })

  it('開催地が無いときは判定せず、〒100-0001 から近い順に並べる（距離は返さない）', () => {
    const noLocation = makeShop('noLocation', 35.681236, 139.767125, { shop_address_latitude: undefined })
    const list = getPublicShopList(null, [noLocation, osaka(), middle(), near()])
    expect(list.map((s) => s.shop_id)).toEqual(['near', 'middle', 'osaka', 'noLocation'])
    expect(list.every((s) => s.distance == null && s.is_deliverable == null)).toBe(true)
  })

  it('距離が同じ店舗は店舗名順に並べる', () => {
    const b = makeShop('b', 35.691236, 139.767125, { shop_name: 'び' })
    const a = makeShop('a', 35.691236, 139.767125, { shop_name: 'あ' })
    expect(getPublicShopList(null, [b, a]).map((s) => s.shop_id)).toEqual(['a', 'b'])
  })

  it('開催地があるときは配達できる店舗が先、近い順。営業日・営業時間は見ない', () => {
    const closedAll: PartnerShop['shop_time'] = Array.from({ length: 7 }, () => ({
      is_open: false,
      time_start: 0,
      time_end: 0,
      time_start2: null,
      time_end2: null,
    }))
    const closedNear = makeShop('closedNear', 35.691236, 139.767125, { shop_time: closedAll })
    const list = getPublicShopList(tokyoStation, [osaka(), middle(), closedNear])
    expect(list.map((s) => [s.shop_id, s.is_deliverable])).toEqual([
      ['closedNear', true],
      ['middle', true],
      ['osaka', false],
    ])
    expect(list[0]?.distance).toBeGreaterThan(1)
    expect(list[0]?.distance).toBeLessThan(1.2)
  })

  it('緯度経度が無い店舗は距離不明・配達不可として最後に並べる', () => {
    const noLocation = makeShop('noLocation', 35.681236, 139.767125, { shop_address_latitude: undefined })
    const list = getPublicShopList(tokyoStation, [noLocation, near()])
    expect(list.map((s) => [s.shop_id, s.distance == null, s.is_deliverable])).toEqual([
      ['near', false, true],
      ['noLocation', true, false],
    ])
  })
})
