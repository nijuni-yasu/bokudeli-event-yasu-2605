import { describe, expect, it } from 'vitest'
import { DateTime } from 'luxon'
import { DEFAULT_TIME_ZONE } from './datetime.js'
import {
  computeShopDeadlineMillis,
  getOrganizerDeadlineExclusiveMin,
  getOrganizerDeadlineOptions,
  isOrganizerDeadlineApplied,
  isOrganizerDeadlineSelectable,
  resolveEventDeadlineMillis,
  updateEventDeadlineFromShop,
} from './eventShopDeadline.js'

function startJst(y: number, m: number, d: number, h: number, min: number): number {
  return DateTime.fromObject(
    { year: y, month: m, day: d, hour: h, minute: min },
    { zone: DEFAULT_TIME_ZONE },
  ).toMillis()
}

describe('updateEventDeadlineFromShop', () => {
  it('days_before が 0 のとき開始から time ミリ秒だけ引いた締切になる', () => {
    const start = startJst(2026, 6, 1, 18, 0)
    const ev = { event_start_datetime: start, event_deadline_datetime: 0 }
    const oneHourMs = 60 * 60 * 1000
    updateEventDeadlineFromShop(ev, {
      shop_deadline_datetime: { days_before: 0, time: oneHourMs },
    })
    expect(ev.event_deadline_datetime).toBe(start - oneHourMs)
  })

  it('days_before が正のとき前日に締切時刻の時分が入る', () => {
    const start = startJst(2026, 6, 3, 18, 0)
    const ev = { event_start_datetime: start, event_deadline_datetime: 0 }
    const deadlineTimeMillis = DateTime.fromObject(
      { year: 2020, month: 1, day: 1, hour: 14, minute: 30 },
      { zone: DEFAULT_TIME_ZONE },
    ).toMillis()
    updateEventDeadlineFromShop(ev, {
      shop_deadline_datetime: { days_before: 1, time: deadlineTimeMillis },
    })
    const expected = DateTime.fromMillis(start, { zone: DEFAULT_TIME_ZONE })
      .minus({ days: 1 })
      .set({ hour: 14, minute: 30, second: 0, millisecond: 0 })
      .toMillis()
    expect(ev.event_deadline_datetime).toBe(expected)
  })

  it('event_start_datetime が不正なときは締切を書き換えない', () => {
    const ev = { event_start_datetime: Number.NaN, event_deadline_datetime: 999 }
    updateEventDeadlineFromShop(ev, {
      shop_deadline_datetime: { days_before: 0, time: 1000 },
    })
    expect(ev.event_deadline_datetime).toBe(999)
  })

  it('days_before 正で deadlineTime が不正なときは締切を書き換えない', () => {
    const start = startJst(2026, 6, 3, 18, 0)
    const ev = { event_start_datetime: start, event_deadline_datetime: 555 }
    updateEventDeadlineFromShop(ev, {
      shop_deadline_datetime: { days_before: 1, time: Number.NaN },
    })
    expect(ev.event_deadline_datetime).toBe(555)
  })
})

const MINUTE = 60 * 1000
const DAY = 24 * 60 * MINUTE

describe('updateEventDeadlineFromShop（主催者指定あり）', () => {
  const start = startJst(2026, 6, 10, 18, 0)
  const shop = { shop_deadline_datetime: { days_before: 0, time: 60 * MINUTE } }

  it('お店の期限を保存し、主催者の指定が早ければそちらを使う', () => {
    const organizer = start - 3 * DAY
    const ev = { event_start_datetime: start, event_deadline_datetime: 0, event_organizer_deadline_datetime: organizer }
    updateEventDeadlineFromShop(ev, shop)
    expect(ev).toMatchObject({
      event_shop_deadline_datetime: start - 60 * MINUTE,
      event_deadline_datetime: organizer,
      event_organizer_deadline_datetime: organizer,
    })
  })

  it('主催者の指定がお店の期限より遅いときはお店の期限を使い、指定は消さない', () => {
    const organizer = start - 30 * MINUTE
    const ev = { event_start_datetime: start, event_deadline_datetime: 0, event_organizer_deadline_datetime: organizer }
    updateEventDeadlineFromShop(ev, shop)
    expect(ev.event_deadline_datetime).toBe(start - 60 * MINUTE)
    expect(ev.event_organizer_deadline_datetime).toBe(organizer)
  })
})

describe('computeShopDeadlineMillis / resolveEventDeadlineMillis', () => {
  it('開始日時が不正なら null', () => {
    expect(computeShopDeadlineMillis(Number.NaN, { shop_deadline_datetime: { days_before: 0, time: 0 } })).toBeNull()
  })

  it('主催者の指定が無ければお店の期限、あれば早い方', () => {
    expect(resolveEventDeadlineMillis(1000)).toBe(1000)
    expect(resolveEventDeadlineMillis(1000, 500)).toBe(500)
    expect(resolveEventDeadlineMillis(1000, 2000)).toBe(1000)
  })
})

describe('isOrganizerDeadlineApplied', () => {
  it('主催者の指定がお店の期限より早く、実際の期限になっているときだけ true', () => {
    expect(
      isOrganizerDeadlineApplied({
        event_deadline_datetime: 500,
        event_shop_deadline_datetime: 1000,
        event_organizer_deadline_datetime: 500,
      }),
    ).toBe(true)
    // 指定なし
    expect(isOrganizerDeadlineApplied({ event_deadline_datetime: 1000, event_shop_deadline_datetime: 1000 })).toBe(
      false,
    )
    // お店の期限と同じ
    expect(
      isOrganizerDeadlineApplied({
        event_deadline_datetime: 1000,
        event_shop_deadline_datetime: 1000,
        event_organizer_deadline_datetime: 1000,
      }),
    ).toBe(false)
    // お店の期限が未保存（#1797 以前のイベント）
    expect(isOrganizerDeadlineApplied({ event_deadline_datetime: 500, event_organizer_deadline_datetime: 500 })).toBe(
      false,
    )
  })
})

describe('isOrganizerDeadlineSelectable / getOrganizerDeadlineOptions', () => {
  const applyAt = startJst(2026, 6, 1, 10, 7)
  const shopDeadline = startJst(2026, 6, 3, 12, 0)

  it('下限は申請時刻 + お店の承認期限（2 日）', () => {
    expect(getOrganizerDeadlineExclusiveMin(applyAt)).toBe(applyAt + 2 * DAY)
  })

  it('15 分刻み・下限より後・お店の期限より前だけ選べる', () => {
    expect(isOrganizerDeadlineSelectable(startJst(2026, 6, 3, 10, 15), shopDeadline, applyAt)).toBe(true)
    expect(isOrganizerDeadlineSelectable(startJst(2026, 6, 3, 11, 45), shopDeadline, applyAt)).toBe(true)
    // 15 分刻みでない
    expect(isOrganizerDeadlineSelectable(startJst(2026, 6, 3, 10, 20), shopDeadline, applyAt)).toBe(false)
    // 下限以前
    expect(isOrganizerDeadlineSelectable(startJst(2026, 6, 3, 10, 0), shopDeadline, applyAt)).toBe(false)
    // お店の期限ちょうど（早める方向だけ）
    expect(isOrganizerDeadlineSelectable(shopDeadline, shopDeadline, applyAt)).toBe(false)
    expect(isOrganizerDeadlineSelectable(Number.NaN, shopDeadline, applyAt)).toBe(false)
  })

  it('選択肢は下限の次の 15 分からお店の期限の直前まで', () => {
    const options = getOrganizerDeadlineOptions(shopDeadline, applyAt)
    expect(options[0]).toBe(startJst(2026, 6, 3, 10, 15))
    expect(options[options.length - 1]).toBe(startJst(2026, 6, 3, 11, 45))
    expect(options).toHaveLength(7)
    expect(options.every((t) => isOrganizerDeadlineSelectable(t, shopDeadline, applyAt))).toBe(true)
  })

  it('下限がお店の期限以降なら選択肢は無い', () => {
    expect(getOrganizerDeadlineOptions(startJst(2026, 6, 2, 12, 0), applyAt)).toEqual([])
  })
})
