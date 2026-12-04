import { describe, expect, it } from 'vitest'
import { DateTime } from 'luxon'
import { PartnerShop } from '../schemas/PartnerShop.js'
import { PICKUP_WINDOW_MILLIS } from '../constants/eventPickup.js'
import {
  getOrderableEventStartRangesOnDay,
  getPickupWindowFromEventStart,
  isPickupWindowInShopTime,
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
