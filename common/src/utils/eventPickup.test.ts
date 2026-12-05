import { describe, expect, it } from 'vitest'
import { DateTime } from 'luxon'
import { PartnerShop } from '../schemas/PartnerShop.js'
import { PICKUP_WINDOW_MILLIS } from '../constants/eventPickup.js'
import {
  getEventPickupEndDatetime,
  getEventPickupEndOptions,
  getEventPickupStartDatetime,
  getOrderableEventStartRangesOnDay,
  getPickupWindowFromEventStart,
  getShopPickupEndRanges,
  isEventPickupEndSelectable,
  isEventPickupEndSpecified,
  isPickupWindowInShopTime,
  type EventPickupRangeSource,
} from './eventPickup.js'

type ShopTimeInput = PartnerShop['shop_time'][number]

/** 0:00 からのミリ秒（shop_time の時刻表現） */
const hm = (hour: number, minute = 0): number => (hour * 60 + minute) * 60 * 1000

const closed: ShopTimeInput = {
  is_open: false,
  time_start: hm(11),
  time_end: hm(14),
  time_start2: null,
  time_end2: null,
}

/** 月曜（index 1）だけ営業する店舗。他の曜日は定休日 */
function makeMondayShop(monday: Omit<ShopTimeInput, 'is_open'>): PartnerShop {
  const shopTime = Array.from({ length: 7 }, (_, i) => (i === 1 ? { is_open: true, ...monday } : closed))
  const shop = new PartnerShop('partner1', 'shop1', {})
  // コンストラクタは shop_time を DB 形式の文字列で parse するため、App 形式（ミリ秒）は生成後に代入する
  shop.shop_time = shopTime
  return shop
}

/** 2026-06-01（月）の JST 時刻 */
function mondayJst(hour: number, minute = 0): number {
  return DateTime.fromObject({ year: 2026, month: 6, day: 1, hour, minute }, { zone: 'Asia/Tokyo' }).toMillis()
}

describe('getPickupWindowFromEventStart', () => {
  it('開始時刻の 30 分前〜開始時刻を返す', () => {
    const start = mondayJst(12)
    expect(getPickupWindowFromEventStart(start)).toEqual({ start: start - PICKUP_WINDOW_MILLIS, end: start })
    expect(PICKUP_WINDOW_MILLIS).toBe(30 * 60 * 1000)
  })
})

describe('isPickupWindowInShopTime', () => {
  const lunchOnly = makeMondayShop({ time_start: hm(11), time_end: hm(14), time_start2: null, time_end2: null })

  it('受取枠が営業時間内なら true', () => {
    expect(isPickupWindowInShopTime(mondayJst(12), lunchOnly)).toBe(true)
  })

  it('受取枠の開始が営業終了と接するだけでも true（14:00〜14:30 の枠、営業 14:00 まで）', () => {
    expect(isPickupWindowInShopTime(mondayJst(14, 30), lunchOnly)).toBe(true)
  })

  it('受取枠が営業終了より後なら false', () => {
    expect(isPickupWindowInShopTime(mondayJst(14, 31), lunchOnly)).toBe(false)
  })

  it('受取枠の終わりが営業開始と接するだけでも true（10:30〜11:00 の枠、営業 11:00 から）', () => {
    expect(isPickupWindowInShopTime(mondayJst(11), lunchOnly)).toBe(true)
  })

  it('受取枠が営業開始より前なら false', () => {
    expect(isPickupWindowInShopTime(mondayJst(10, 59), lunchOnly)).toBe(false)
  })

  it('開始時刻は営業時間外でも、受取枠が重なれば true（旧判定では不可だった）', () => {
    expect(isPickupWindowInShopTime(mondayJst(14, 15), lunchOnly)).toBe(true)
  })

  describe('1 日 2 枠の店舗', () => {
    const twoSlots = makeMondayShop({ time_start: hm(11), time_end: hm(14), time_start2: hm(17), time_end2: hm(21) })

    it('2 枠目に重なれば true', () => {
      expect(isPickupWindowInShopTime(mondayJst(17, 15), twoSlots)).toBe(true)
    })

    it('枠の間の時間帯は false', () => {
      expect(isPickupWindowInShopTime(mondayJst(16), twoSlots)).toBe(false)
    })
  })

  it('定休日は false', () => {
    const tuesdayNoon = mondayJst(12) + 24 * 60 * 60 * 1000
    expect(isPickupWindowInShopTime(tuesdayNoon, lunchOnly)).toBe(false)
  })

  it('受取枠が日をまたぐときは前日の営業時間も見る（前日 23:45 まで営業、開始 0:10）', () => {
    const lateNight = makeMondayShop({ time_start: hm(18), time_end: hm(23, 45), time_start2: null, time_end2: null })
    const tuesdayAfterMidnight = mondayJst(0, 10) + 24 * 60 * 60 * 1000
    expect(isPickupWindowInShopTime(tuesdayAfterMidnight, lateNight)).toBe(true)
  })
})

describe('getOrderableEventStartRangesOnDay', () => {
  it('営業開始〜営業終了の 30 分後までを返す', () => {
    const lunchOnly = makeMondayShop({ time_start: hm(11), time_end: hm(14), time_start2: null, time_end2: null })
    expect(getOrderableEventStartRangesOnDay(mondayJst(9), lunchOnly)).toEqual([
      { start: mondayJst(11), end: mondayJst(14, 30) },
    ])
  })

  it('返した範囲の両端は isPickupWindowInShopTime でも注文できる', () => {
    const lunchOnly = makeMondayShop({ time_start: hm(11), time_end: hm(14), time_start2: null, time_end2: null })
    const [range] = getOrderableEventStartRangesOnDay(mondayJst(9), lunchOnly)
    expect(range).toBeDefined()
    expect(isPickupWindowInShopTime(range?.start ?? 0, lunchOnly)).toBe(true)
    expect(isPickupWindowInShopTime(range?.end ?? 0, lunchOnly)).toBe(true)
  })

  it('1 日 2 枠なら 2 つ返す', () => {
    const twoSlots = makeMondayShop({ time_start: hm(11), time_end: hm(14), time_start2: hm(17), time_end2: hm(21) })
    expect(getOrderableEventStartRangesOnDay(mondayJst(9), twoSlots)).toEqual([
      { start: mondayJst(11), end: mondayJst(14, 30) },
      { start: mondayJst(17), end: mondayJst(21, 30) },
    ])
  })

  it('2 枠の範囲が重なるときは 1 つにまとめる（14:00 まで / 14:15 から）', () => {
    const closeSlots = makeMondayShop({
      time_start: hm(11),
      time_end: hm(14),
      time_start2: hm(14, 15),
      time_end2: hm(21),
    })
    expect(getOrderableEventStartRangesOnDay(mondayJst(9), closeSlots)).toEqual([
      { start: mondayJst(11), end: mondayJst(21, 30) },
    ])
  })

  it('定休日は空配列', () => {
    const lunchOnly = makeMondayShop({ time_start: hm(11), time_end: hm(14), time_start2: null, time_end2: null })
    const tuesday = mondayJst(12) + 24 * 60 * 60 * 1000
    expect(getOrderableEventStartRangesOnDay(tuesday, lunchOnly)).toEqual([])
  })
})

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
    expect(getEventPickupStartDatetime(event)).toBe(jst(12) - PICKUP_WINDOW_MILLIS)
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
