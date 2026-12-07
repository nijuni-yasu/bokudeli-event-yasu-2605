import { describe, expect, it } from 'vitest'
import { PartnerShop } from '../schemas/PartnerShop.js'
import {
  distanceKmBetween,
  getMinOrdersForDistance,
  getPublicShopList,
  isWithinShopDeliveryRange,
} from './partnerShopDeliverable.js'

const tokyoStation = { longitude: 139.767125, latitude: 35.681236 }
const RANGES = [
  { range: 2, min_orders: 4 },
  { range: 5, min_orders: 6 },
  { range: 10, min_orders: 8 },
]

function makeShop(
  shopId: string,
  lat: number,
  lon: number,
  overrides: Partial<ConstructorParameters<typeof PartnerShop>[2]> = {},
): PartnerShop {
  return new PartnerShop('partner1', shopId, {
    shop_address_latitude: lat,
    shop_address_longitude: lon,
    is_approved: true,
    is_open: true,
    shop_name: `Shop ${shopId}`,
    ...overrides,
  })
}

type ListFormat = {
  service_format_id: 'delivery' | 'takeout' | 'eatin'
  is_accepting: boolean
  range_min_orders?: typeof RANGES
}
const delivery: ListFormat = { service_format_id: 'delivery', is_accepting: true, range_min_orders: RANGES }
const takeout: ListFormat = { service_format_id: 'takeout', is_accepting: true }

/** すべての店舗にデリバリー業態を持たせる */
const withDelivery = (shops: PartnerShop[]): Map<string, ListFormat[]> =>
  new Map(shops.map((shop) => [shop.shop_id, [delivery]]))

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

describe('isWithinShopDeliveryRange / getMinOrdersForDistance', () => {
  it('距離帯の最大距離までが配達圏内', () => {
    const near = makeShop('near', 35.691236, 139.767125)
    const osaka = makeShop('osaka', 34.693738, 135.502165)
    expect(isWithinShopDeliveryRange(near, RANGES, tokyoStation)).toBe(true)
    expect(isWithinShopDeliveryRange(osaka, RANGES, tokyoStation)).toBe(false)
    expect(isWithinShopDeliveryRange(near, [], tokyoStation)).toBe(false)
  })

  it('緯度経度が無い店舗は配達圏外', () => {
    const noLocation = makeShop('noLocation', 35.681236, 139.767125, { shop_address_latitude: undefined })
    expect(isWithinShopDeliveryRange(noLocation, RANGES, tokyoStation)).toBe(false)
  })

  it('距離の入る距離帯の最小個数。どれにも入らなければ 30', () => {
    expect(getMinOrdersForDistance(RANGES, 1.5)).toBe(4)
    expect(getMinOrdersForDistance(RANGES, 4)).toBe(6)
    expect(getMinOrdersForDistance(RANGES, 20)).toBe(30)
  })
})

describe('getPublicShopList', () => {
  // 東京駅から北へ約 1.1 km / 4.4 km、大阪駅付近（配達圏外）
  const near = () => makeShop('near', 35.691236, 139.767125, { shop_name: 'い' })
  const middle = () => makeShop('middle', 35.721236, 139.767125, { shop_name: 'あ' })
  const osaka = () => makeShop('osaka', 34.693738, 135.502165, { shop_name: 'う' })

  it('店舗が無ければ空配列', () => {
    expect(getPublicShopList(tokyoStation, null, new Map())).toEqual([])
  })

  it('未承認・閉店の店舗と、受け付けている業態が無い店舗は含めない', () => {
    const shops = [
      makeShop('notApproved', 35.681236, 139.767125, { is_approved: false }),
      makeShop('notOpen', 35.681236, 139.767125, { is_open: false }),
      makeShop('noFormat', 35.681236, 139.767125),
      makeShop('allOff', 35.681236, 139.767125),
    ]
    const formats = new Map<string, ListFormat[]>([
      ['notApproved', [delivery]],
      ['notOpen', [delivery]],
      ['allOff', [{ ...delivery, is_accepting: false }]],
    ])
    expect(getPublicShopList(null, shops, formats)).toEqual([])
  })

  it('開催地が無いときは判定せず、〒100-0001 から近い順に並べる（距離は返さない）', () => {
    const noLocation = makeShop('noLocation', 35.681236, 139.767125, { shop_address_latitude: undefined })
    const shops = [noLocation, osaka(), middle(), near()]
    const list = getPublicShopList(null, shops, withDelivery(shops))
    expect(list.map((s) => s.shop_id)).toEqual(['near', 'middle', 'osaka', 'noLocation'])
    expect(list.every((s) => s.distance == null && s.is_deliverable == null)).toBe(true)
  })

  it('距離が同じ店舗は店舗名順に並べる', () => {
    const shops = [
      makeShop('b', 35.691236, 139.767125, { shop_name: 'び' }),
      makeShop('a', 35.691236, 139.767125, { shop_name: 'あ' }),
    ]
    expect(getPublicShopList(null, shops, withDelivery(shops)).map((s) => s.shop_id)).toEqual(['a', 'b'])
  })

  it('開催地があるときは、配達できる店舗、デリバリーの無い店舗、配達できない店舗の順で、近い順', () => {
    const takeoutOnly = makeShop('takeoutOnly', 35.701236, 139.767125)
    const shops = [osaka(), middle(), near(), takeoutOnly]
    const formats = withDelivery([osaka(), middle(), near()]).set('takeoutOnly', [takeout])
    const list = getPublicShopList(tokyoStation, shops, formats)
    expect(list.map((s) => [s.shop_id, s.is_deliverable])).toEqual([
      ['near', true],
      ['middle', true],
      ['takeoutOnly', null],
      ['osaka', false],
    ])
    expect(list[0]?.distance).toBeGreaterThan(1)
    expect(list[0]?.distance).toBeLessThan(1.2)
  })
})
