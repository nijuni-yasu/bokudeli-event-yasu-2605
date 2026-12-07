import { describe, expect, it } from 'vitest'
import { PartnerServiceFormat, findServiceFormatCombinationError } from './PartnerServiceFormat.js'

const delivery = (overrides: Partial<PartnerServiceFormat> = {}) =>
  new PartnerServiceFormat('partner-1', 'shop-1', 'sf-1', {
    name: '平日ランチ デリバリー',
    service_format: 'delivery',
    weekdays: [3, 1, 2],
    time_start: '11:00',
    time_end: '14:00',
    menu_list_ids: ['list-1'],
    order_deadline: { kind: 'days_before', days_before: 1, time: '15:00' },
    ...overrides,
  })

const takeout = (overrides: Partial<PartnerServiceFormat> = {}) =>
  delivery({
    name: 'テイクアウト',
    service_format: 'takeout',
    order_deadline: { kind: 'minutes_before', minutes_before: 60 },
    ...overrides,
  })

describe('PartnerServiceFormat', () => {
  it('デリバリーは保存でき、配達主体 shop が付き、曜日は昇順になる', () => {
    const format = delivery()
    expect(format.isValidForDatabase()).toBe(true)
    const out = format.toFirestore()
    expect(out.delivery_provider).toBe('shop')
    expect(out.weekdays).toEqual([1, 2, 3])
    expect(out.shop_id).toBe('shop-1')
  })

  it('テイクアウト・イートインには配達主体を付けない', () => {
    expect(takeout().toFirestore()).not.toHaveProperty('delivery_provider')
    expect(takeout({ service_format: 'eatin' }).toFirestore()).not.toHaveProperty('delivery_provider')
  })

  it('期限の種類が種別に合わなければ保存できない', () => {
    expect(delivery({ order_deadline: { kind: 'minutes_before', minutes_before: 30 } }).isValidForDatabase()).toBe(
      false,
    )
    expect(
      takeout({ order_deadline: { kind: 'days_before', days_before: 1, time: '15:00' } }).isValidForDatabase(),
    ).toBe(false)
  })

  it('終了が開始より後でなければ保存できない', () => {
    expect(delivery({ time_end: '11:00' }).isValidForDatabase()).toBe(false)
    expect(delivery({ time_start: '20:00', time_end: '10:00' }).isValidForDatabase()).toBe(false)
  })

  it('24:00 は保存できない', () => {
    expect(delivery({ time_end: '24:00' }).isValidForDatabase()).toBe(false)
  })

  it('曜日・メニューリストは 1 つ以上で重複なし', () => {
    expect(delivery({ weekdays: [] }).isValidForDatabase()).toBe(false)
    expect(delivery({ weekdays: [1, 1] }).isValidForDatabase()).toBe(false)
    expect(delivery({ menu_list_ids: [] }).isValidForDatabase()).toBe(false)
    expect(delivery({ menu_list_ids: ['list-1', 'list-1'] }).isValidForDatabase()).toBe(false)
    expect(delivery({ menu_list_ids: ['list-1', 'list-2'] }).isValidForDatabase()).toBe(true)
  })

  it('期限の範囲（日前 0〜14、分前 1〜10080）と 1 注文の最大個数（1〜100）', () => {
    expect(
      delivery({ order_deadline: { kind: 'days_before', days_before: 14, time: '00:00' } }).isValidForDatabase(),
    ).toBe(true)
    expect(takeout({ order_deadline: { kind: 'minutes_before', minutes_before: 10080 } }).isValidForDatabase()).toBe(
      true,
    )
    expect(() => takeout({ order_deadline: { kind: 'minutes_before', minutes_before: 0 } })).toThrow()
    expect(delivery({ max_quantity_per_order: 100 }).isValidForDatabase()).toBe(true)
    expect(() => delivery({ max_quantity_per_order: 101 })).toThrow()
  })
})

describe('findServiceFormatCombinationError', () => {
  it('テイクアウトに配達主体があれば delivery_provider', () => {
    expect(
      findServiceFormatCombinationError({
        service_format: 'takeout',
        time_start: '11:00',
        time_end: '14:00',
        order_deadline: { kind: 'minutes_before', minutes_before: 30 },
        delivery_provider: 'shop',
      }),
    ).toBe('delivery_provider')
  })
})
