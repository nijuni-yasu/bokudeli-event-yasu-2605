import { describe, expect, it } from 'vitest'
import { DateTime } from 'luxon'
import type { PartnerShop } from '../schemas/PartnerShop.js'
import {
  getShopDeadlineRule,
  getShopDeliveryRanges,
  getShopHoursTimelineRange,
  getShopWeeklyHours,
} from './shopProfile.js'

/** 0:00 からのミリ秒（shop_time の時刻表現） */
const hm = (hour: number, minute = 0): number => (hour * 60 + minute) * 60 * 1000

type ShopTime = PartnerShop['shop_time'][number]

const closed: ShopTime = { is_open: false, time_start: hm(11), time_end: hm(14), time_start2: null, time_end2: null }
const lunch: ShopTime = { is_open: true, time_start: hm(11), time_end: hm(14), time_start2: null, time_end2: null }
const twoSlots: ShopTime = {
  is_open: true,
  time_start: hm(11, 30),
  time_end: hm(14),
  time_start2: hm(17),
  time_end2: hm(21, 15),
}

describe('getShopWeeklyHours', () => {
  it('月曜はじまりで曜日ごとの営業時間を返し、定休日は空配列', () => {
    // 添字 0: 日曜（定休日）、1: 月曜（2 枠）、2〜6: 昼のみ
    const shop = { shop_time: [closed, twoSlots, lunch, lunch, lunch, lunch, lunch] }
    const hours = getShopWeeklyHours(shop)
    expect(hours.map((h) => h.dayOfWeek)).toEqual([1, 2, 3, 4, 5, 6, 0])
    expect(hours[0]?.ranges).toEqual(['11:30〜14:00', '17:00〜21:15'])
    expect(hours[1]?.ranges).toEqual(['11:00〜14:00'])
    expect(hours[6]?.ranges).toEqual([])
  })

  it('2 枠目の片方だけ入っているときは 1 枠だけ返す', () => {
    const halfSecond: ShopTime = { ...lunch, time_start2: hm(17), time_end2: null }
    const hours = getShopWeeklyHours({ shop_time: Array.from({ length: 7 }, () => halfSecond) })
    expect(hours[0]?.ranges).toEqual(['11:00〜14:00'])
  })

  it('閉店が 24:00 以降なら 0:00 に戻さず 24 時台で書く', () => {
    const lateNight: ShopTime = { ...lunch, time_end: hm(24), time_start2: hm(18), time_end2: hm(25, 30) }
    const hours = getShopWeeklyHours({ shop_time: Array.from({ length: 7 }, () => lateNight) })
    expect(hours[0]?.ranges).toEqual(['11:00〜24:00', '18:00〜25:30'])
  })

  it('slots に営業時間帯の数値を返し、閉店が開店以前なら翌日にまたぐ扱いにする', () => {
    const overnight: ShopTime = { ...lunch, time_start2: hm(18), time_end2: hm(2) }
    const hours = getShopWeeklyHours({ shop_time: [closed, overnight, lunch, lunch, lunch, lunch, lunch] })
    expect(hours[0]?.slots).toEqual([
      { start: hm(11), end: hm(14) },
      { start: hm(18), end: hm(26) },
    ])
    expect(hours[6]?.slots).toEqual([])
  })
})

describe('getShopHoursTimelineRange', () => {
  it('最も早い開店を切り捨て、最も遅い閉店を切り上げた時単位で返す', () => {
    const shop = { shop_time: [closed, twoSlots, lunch, lunch, lunch, lunch, lunch] }
    expect(getShopHoursTimelineRange(getShopWeeklyHours(shop))).toEqual({ startHour: 11, endHour: 22 })
  })

  it('営業日が無いときは 10〜22 時', () => {
    const shop = { shop_time: Array.from({ length: 7 }, () => closed) }
    expect(getShopHoursTimelineRange(getShopWeeklyHours(shop))).toEqual({ startHour: 10, endHour: 22 })
  })
})

describe('getShopDeliveryRanges', () => {
  it('距離の近い順に並べ、距離か目安が空の行は除く', () => {
    const ranges = getShopDeliveryRanges({
      shop_range_min_orders: [
        { range: 10, min_orders: 8 },
        { range: 2, min_orders: 4 },
        { range: 5, min_orders: 6 },
      ],
    })
    expect(ranges).toEqual([
      { range: 2, min_orders: 4 },
      { range: 5, min_orders: 6 },
      { range: 10, min_orders: 8 },
    ])
  })
})

describe('getShopDeadlineRule', () => {
  it('当日締切は開始時刻からの時間で返す', () => {
    expect(getShopDeadlineRule({ shop_deadline_datetime: { days_before: 0, time: hm(2, 30) } })).toEqual({
      kind: 'same_day',
      hours: 2,
      minutes: 30,
    })
  })

  it('前日以前の締切は日数と日本時間の時刻で返す', () => {
    const time = DateTime.fromObject({ year: 2026, month: 6, day: 1, hour: 19 }, { zone: 'Asia/Tokyo' }).toMillis()
    expect(getShopDeadlineRule({ shop_deadline_datetime: { days_before: 2, time } })).toEqual({
      kind: 'days_before',
      days: 2,
      time: '19:00',
    })
  })
})
