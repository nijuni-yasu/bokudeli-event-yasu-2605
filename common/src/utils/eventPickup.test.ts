import { DateTime } from 'luxon'
import { describe, expect, it } from 'vitest'
import { PartnerShop } from '../schemas/PartnerShop.js'
import { EVENT_PICKUP_WINDOW_MILLIS } from '../constants/eventPickup.js'
import {
  getEventPickupEndDatetime,
  getEventPickupEndOptions,
  getEventPickupStartDatetime,
  getShopPickupEndRanges,
  isEventPickupEndSelectable,
  isEventPickupEndSpecified,
  type EventPickupRangeSource,
} from './eventPickup.js'

/** JST 2026/06/04（木）の hh:mm */
function jst(hour: number, minute = 0, day = 4): number {
  return DateTime.fromObject({ year: 2026, month: 6, day, hour, minute }, { zone: 'Asia/Tokyo' }).toMillis()
}

type ShopDay = { is_open: boolean; time_start: string; time_end: string; time_start2: string; time_end2: string }

function makeShop(day: Partial<ShopDay> = {}): PartnerShop {
  const base: ShopDay = {
    is_open: true,
    time_start: '11:00',
    time_end: '19:00',
    time_start2: '',
    time_end2: '',
    ...day,
  }
  return new PartnerShop('partner1', 'shop1', {
    shop_time: Array(7).fill(base),
  })
}

/** イベント 18:00〜21:00、注文期限は前日 */
function makeEvent(overrides: Partial<EventPickupRangeSource> = {}): EventPickupRangeSource {
  return {
    event_start_datetime: jst(18),
    event_end_datetime: jst(21),
    event_deadline_datetime: jst(18) - 24 * 60 * 60 * 1000,
    ...overrides,
  }
}

describe('受取時刻の実効値', () => {
  it('未指定ならイベント開始時刻を受取時刻とし、受取枠はその 30 分前から', () => {
    const event = makeEvent()
    expect(isEventPickupEndSpecified(event)).toBe(false)
    expect(getEventPickupEndDatetime(event)).toBe(jst(18))
    expect(getEventPickupStartDatetime(event)).toBe(jst(17, 30))
  })

  it('指定があればその時刻を使う', () => {
    const event = makeEvent({ event_pickup_end_datetime: jst(12) })
    expect(isEventPickupEndSpecified(event)).toBe(true)
    expect(getEventPickupEndDatetime(event)).toBe(jst(12))
    expect(getEventPickupStartDatetime(event)).toBe(jst(12) - EVENT_PICKUP_WINDOW_MILLIS)
  })
})

describe('getShopPickupEndRanges', () => {
  it('営業開始〜営業終了 + 30 分を返す', () => {
    expect(getShopPickupEndRanges(jst(18), makeShop())).toEqual([{ min: jst(11), max: jst(19, 30) }])
  })

  it('1 日 2 枠のお店は 2 つの範囲を返す', () => {
    const shop = makeShop({ time_start: '11:00', time_end: '14:00', time_start2: '17:00', time_end2: '21:00' })
    expect(getShopPickupEndRanges(jst(18), shop)).toEqual([
      { min: jst(11), max: jst(14, 30) },
      { min: jst(17), max: jst(21, 30) },
    ])
  })

  it('定休日は空', () => {
    expect(getShopPickupEndRanges(jst(18), makeShop({ is_open: false }))).toEqual([])
  })
})

describe('isEventPickupEndSelectable', () => {
  const shop = makeShop()

  it('営業 11:00〜19:00・イベント 18:00〜21:00 なら 11:00〜19:30 を選べる（仕様の例）', () => {
    const event = makeEvent()
    expect(isEventPickupEndSelectable(jst(11), event, shop)).toBe(true)
    expect(isEventPickupEndSelectable(jst(19, 30), event, shop)).toBe(true)
    expect(isEventPickupEndSelectable(jst(10, 45), event, shop)).toBe(false)
    expect(isEventPickupEndSelectable(jst(19, 45), event, shop)).toBe(false)
  })

  it('15 分刻みでない時刻は選べない', () => {
    expect(isEventPickupEndSelectable(jst(12, 10), makeEvent(), shop)).toBe(false)
  })

  it('イベント終了時刻より後は選べない', () => {
    const event = makeEvent({ event_start_datetime: jst(12), event_end_datetime: jst(13) })
    expect(isEventPickupEndSelectable(jst(13), event, shop)).toBe(true)
    expect(isEventPickupEndSelectable(jst(13, 15), event, shop)).toBe(false)
  })

  it('受取枠の始まりが注文期限以前になる時刻は選べない', () => {
    // 注文期限 15:00 → 受取枠の始まりが 15:00 より後（受取時刻 15:45 以降）だけ選べる
    const event = makeEvent({ event_deadline_datetime: jst(15) })
    expect(isEventPickupEndSelectable(jst(15, 30), event, shop)).toBe(false)
    expect(isEventPickupEndSelectable(jst(15, 45), event, shop)).toBe(true)
  })

  it('1 日 2 枠のお店は枠の間を選べない', () => {
    const twoSlotShop = makeShop({ time_start: '11:00', time_end: '14:00', time_start2: '17:00', time_end2: '21:00' })
    const event = makeEvent()
    expect(isEventPickupEndSelectable(jst(14, 30), event, twoSlotShop)).toBe(true)
    expect(isEventPickupEndSelectable(jst(15), event, twoSlotShop)).toBe(false)
    expect(isEventPickupEndSelectable(jst(17), event, twoSlotShop)).toBe(true)
  })
})

describe('getEventPickupEndOptions', () => {
  it('選べる時刻を 15 分刻みの昇順で返す', () => {
    const options = getEventPickupEndOptions(makeEvent(), makeShop())
    expect(options[0]).toBe(jst(11))
    expect(options[options.length - 1]).toBe(jst(19, 30))
    expect(options).toHaveLength(35)
  })

  it('営業開始が 15 分刻みでなくても、次の刻みから並べる', () => {
    const options = getEventPickupEndOptions(makeEvent(), makeShop({ time_start: '11:10' }))
    expect(options[0]).toBe(jst(11, 15))
  })

  it('定休日は空', () => {
    expect(getEventPickupEndOptions(makeEvent(), makeShop({ is_open: false }))).toEqual([])
  })
})
