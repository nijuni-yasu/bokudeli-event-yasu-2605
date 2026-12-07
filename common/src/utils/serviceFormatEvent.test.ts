import { describe, expect, it } from 'vitest'
import { DateTime } from 'luxon'
import { PartnerShop } from '../schemas/PartnerShop.js'
import { PartnerServiceFormat } from '../schemas/PartnerServiceFormat.js'
import {
  canCarryOverServiceFormat,
  computeEventBaseDeadlineMillis,
  computeServiceFormatDeadlineMillis,
  getCopiedServiceFormatEventTimes,
  getServiceFormatCards,
  getServiceFormatPickupEndOptions,
  isEventInServiceFormatTime,
  isServiceFormatPickupEndSelectable,
  updateEventDeadlineFromShopOrFormat,
} from './serviceFormatEvent.js'

/** 2026-06-01 は月曜 */
const jst = (day: number, hour: number, minute = 0): number =>
  DateTime.fromObject({ year: 2026, month: 6, day, hour, minute }, { zone: 'Asia/Tokyo' }).toMillis()

const format = (overrides: Partial<PartnerServiceFormat> = {}) =>
  new PartnerServiceFormat('partner1', 'shop-a', 'sf-1', {
    name: '平日ランチ',
    service_format: 'eatin',
    weekdays: [1, 2, 3, 4, 5],
    time_start: '11:00',
    time_end: '14:00',
    menu_list_ids: ['list-1'],
    order_deadline: { kind: 'minutes_before', minutes_before: 60 },
    ...overrides,
  })

const takeout = (overrides: Partial<PartnerServiceFormat> = {}) => format({ service_format: 'takeout', ...overrides })
const delivery = (overrides: Partial<PartnerServiceFormat> = {}) =>
  format({
    service_format: 'delivery',
    order_deadline: { kind: 'days_before', days_before: 1, time: '15:00' },
    ...overrides,
  })

describe('isEventInServiceFormatTime', () => {
  it('イートインは開始時刻が [time_start, time_end) に入るか', () => {
    expect(isEventInServiceFormatTime(format(), { event_start_datetime: jst(1, 11) })).toBe(true)
    expect(isEventInServiceFormatTime(format(), { event_start_datetime: jst(1, 13, 45) })).toBe(true)
    expect(isEventInServiceFormatTime(format(), { event_start_datetime: jst(1, 14) })).toBe(false)
    expect(isEventInServiceFormatTime(format(), { event_start_datetime: jst(1, 10, 45) })).toBe(false)
  })

  it('曜日が業態に含まれなければ時間帯に入っていても外れる（6/6 は土曜）', () => {
    expect(isEventInServiceFormatTime(format(), { event_start_datetime: jst(6, 12) })).toBe(false)
  })

  it('テイクアウトは受取時刻（未指定なら開始時刻）で判定する', () => {
    const event = { event_start_datetime: jst(1, 15), event_pickup_end_datetime: jst(1, 13, 30) }
    expect(isEventInServiceFormatTime(takeout(), event)).toBe(true)
    expect(isEventInServiceFormatTime(takeout(), { event_start_datetime: jst(1, 15) })).toBe(false)
  })
})

describe('computeServiceFormatDeadlineMillis', () => {
  it('デリバリーは開催日の何日前の何時', () => {
    expect(computeServiceFormatDeadlineMillis(delivery(), { event_start_datetime: jst(3, 12) })).toBe(jst(2, 15))
    const sameDay = delivery({ order_deadline: { kind: 'days_before', days_before: 0, time: '09:30' } })
    expect(computeServiceFormatDeadlineMillis(sameDay, { event_start_datetime: jst(3, 12) })).toBe(jst(3, 9, 30))
  })

  it('テイクアウトは受取時刻の、イートインは開始時刻の何分前', () => {
    const event = { event_start_datetime: jst(3, 14), event_pickup_end_datetime: jst(3, 12, 30) }
    expect(computeServiceFormatDeadlineMillis(takeout(), event)).toBe(jst(3, 11, 30))
    expect(computeServiceFormatDeadlineMillis(format(), event)).toBe(jst(3, 13))
  })
})

describe('canCarryOverServiceFormat（コピー）', () => {
  const at = (start: number) => ({ event_start_datetime: start })

  it('コピー先の開始時刻が業態の曜日・時間帯に入り、リストが業態にあれば引き継ぐ', () => {
    expect(canCarryOverServiceFormat(format(), 'list-1', true, at(jst(2, 12)))).toBe(true)
  })

  it('曜日・時間帯に合わない、業態やリストが削除済み、リストが業態から外れたときは引き継がない', () => {
    expect(canCarryOverServiceFormat(format(), 'list-1', true, at(jst(6, 12)))).toBe(false)
    expect(canCarryOverServiceFormat(format(), 'list-1', true, at(jst(2, 15)))).toBe(false)
    expect(canCarryOverServiceFormat(null, 'list-1', true, at(jst(2, 12)))).toBe(false)
    expect(canCarryOverServiceFormat(format(), 'list-1', false, at(jst(2, 12)))).toBe(false)
    expect(canCarryOverServiceFormat(format(), 'list-2', true, at(jst(2, 12)))).toBe(false)
    expect(canCarryOverServiceFormat(format(), undefined, true, at(jst(2, 12)))).toBe(false)
  })

  it('テイクアウトは受取時刻のずれを引き継ぎ、受取時刻で判定する', () => {
    // コピー元: 6/1 13:30 開始・12:30 受け取り → コピー先 6/2 13:30 開始なら 12:30 受け取り
    const src = { event_start_datetime: jst(1, 13, 30), event_pickup_end_datetime: jst(1, 12, 30) }
    const copied = getCopiedServiceFormatEventTimes(takeout(), src, jst(2, 13, 30))
    expect(copied).toEqual({ event_start_datetime: jst(2, 13, 30), event_pickup_end_datetime: jst(2, 12, 30) })
    expect(canCarryOverServiceFormat(takeout(), 'list-1', true, copied)).toBe(true)
    // 受取時刻がないテイクアウトとイートインは開始時刻で判定する
    expect(getCopiedServiceFormatEventTimes(format(), src, jst(2, 13, 30))).toEqual(at(jst(2, 13, 30)))
    expect(canCarryOverServiceFormat(takeout(), 'list-1', true, at(jst(2, 14)))).toBe(false)
  })
})

describe('お店側の注文期限（業態の有無）', () => {
  /** 前日 18:00 締切の店舗設定（days_before が正のとき time は時分だけを使う日時） */
  const shop = { shop_deadline_datetime: { days_before: 1, time: jst(1, 18) } }

  it('業態がなければ店舗の設定、あれば業態の設定から出す', () => {
    const event = { event_start_datetime: jst(3, 12) }
    expect(computeEventBaseDeadlineMillis(event, shop, null)).toBe(jst(2, 18))
    expect(computeEventBaseDeadlineMillis(event, shop, format())).toBe(jst(3, 11))
  })

  it('主催者の指定は消さず、早い方を実際の期限にする', () => {
    const event = {
      event_start_datetime: jst(3, 12),
      event_deadline_datetime: 0,
      event_organizer_deadline_datetime: jst(3, 10),
    }
    updateEventDeadlineFromShopOrFormat(event, shop, format())
    expect(event).toMatchObject({
      event_shop_deadline_datetime: jst(3, 11),
      event_deadline_datetime: jst(3, 10),
      event_organizer_deadline_datetime: jst(3, 10),
    })
  })

  it('テイクアウトは受取時刻の何分前', () => {
    const event = {
      event_start_datetime: jst(3, 14),
      event_pickup_end_datetime: jst(3, 12, 30),
      event_deadline_datetime: 0,
    }
    updateEventDeadlineFromShopOrFormat(event, shop, takeout())
    expect(event.event_deadline_datetime).toBe(jst(3, 11, 30))
  })
})

describe('受取時刻の選択肢', () => {
  const event = {
    event_start_datetime: jst(3, 13, 30),
    event_end_datetime: jst(3, 15),
    event_deadline_datetime: jst(3, 10),
  }

  it('テイクアウトは業態の時間帯の中（終了時刻は含まない）を 15 分刻み', () => {
    const options = getServiceFormatPickupEndOptions(event, takeout())
    expect(options[0]).toBe(jst(3, 11))
    expect(options[options.length - 1]).toBe(jst(3, 13, 45))
    expect(isServiceFormatPickupEndSelectable(jst(3, 14), event, takeout())).toBe(false)
  })

  it('デリバリーは受取枠が時間帯に重なり、注文期限より後', () => {
    expect(isServiceFormatPickupEndSelectable(jst(3, 14, 30), event, delivery())).toBe(true)
    expect(isServiceFormatPickupEndSelectable(jst(3, 14, 45), event, delivery())).toBe(false)
    expect(isServiceFormatPickupEndSelectable(jst(3, 10, 15), { ...event }, delivery())).toBe(false)
  })

  it('イートインは受取時刻を使わない', () => {
    expect(getServiceFormatPickupEndOptions(event, format())).toEqual([])
  })
})

describe('getServiceFormatCards', () => {
  const origin = { longitude: 139.767125, latitude: 35.681236 }
  const makeShop = (shopId: string, lat: number) =>
    new PartnerShop('partner1', shopId, {
      shop_address_latitude: lat,
      shop_address_longitude: 139.767125,
      is_approved: true,
      is_open: true,
      shop_name: shopId,
      shop_range_min_orders: [{ range: 3, min_orders: 10 }],
    })
  const near = makeShop('shop-a', 35.69)
  const far = makeShop('shop-b', 35.75)

  it('業態ごとにカードを作り、選べるもの → 距離 → 種別の順に並べる', () => {
    const formats = new Map([
      [
        'shop-a',
        [
          format({ service_format: 'eatin' }),
          takeout({ weekdays: [1], time_start: '17:00', time_end: '20:00' }),
          delivery({ weekdays: [1] }),
        ],
      ],
    ])
    const cards = getServiceFormatCards(origin, jst(1, 12), [far, near], formats)
    expect(cards.map((card) => `${card.shop.shop_id}:${card.service_format}`)).toEqual([
      'shop-a:delivery',
      'shop-a:takeout',
      'shop-a:eatin',
      'shop-b:delivery',
    ])
    // テイクアウトはステップ 2 では時間帯を見ない
    expect(cards[1]?.unavailable_reasons).toEqual([])
    // 業態のない店舗は配達圏外（約 7.7 km > 3 km）
    expect(cards[3]?.format).toBeNull()
    expect(cards[3]?.unavailable_reasons).toContain('SHOP_NOT_IN_DELIVERY_AREA')
  })

  it('配達範囲はデリバリーだけ、曜日・時間帯は業態で判定する', () => {
    const formats = new Map([['shop-b', [delivery(), takeout(), format({ time_start: '18:00', time_end: '21:00' })]]])
    const cards = getServiceFormatCards(origin, jst(1, 12), [far], formats)
    const byType = new Map(cards.map((card) => [card.service_format, card.unavailable_reasons]))
    expect(byType.get('delivery')).toEqual(['SHOP_NOT_IN_DELIVERY_AREA'])
    expect(byType.get('takeout')).toEqual([])
    expect(byType.get('eatin')).toEqual(['FORMAT_OUTSIDE_HOURS'])
    const saturday = getServiceFormatCards(origin, jst(6, 12), [far], formats)
    expect(saturday.every((card) => card.unavailable_reasons.includes('FORMAT_CLOSED_DAY'))).toBe(true)
    expect(saturday[0]?.unavailable_reasons).toEqual(['SHOP_NOT_IN_DELIVERY_AREA', 'FORMAT_CLOSED_DAY'])
  })
})
