import { DateTime } from 'luxon'
import { describe, expect, it } from 'vitest'
import { formatEventDeadlineForShopMail } from './deadlineMail.js'

const jst = (day: number, hour: number, minute = 0) =>
  DateTime.fromObject({ year: 2026, month: 6, day, hour, minute }, { zone: 'Asia/Tokyo' }).toMillis()

describe('formatEventDeadlineForShopMail', () => {
  it('主催者の指定がなければ注文期限だけ（これまでと同じ文面）', () => {
    expect(
      formatEventDeadlineForShopMail({ event_deadline_datetime: jst(3, 18), event_shop_deadline_datetime: jst(3, 18) }),
    ).toBe('2026/6/3(水) 18:00')
  })

  it('お店の期限を保存していないイベント（#1797 以前）は注文期限だけ', () => {
    expect(formatEventDeadlineForShopMail({ event_deadline_datetime: jst(3, 18) })).toBe('2026/6/3(水) 18:00')
  })

  it('主催者が早めた期限には【主催者指定】とお店の設定による期限を付ける', () => {
    expect(
      formatEventDeadlineForShopMail({
        event_deadline_datetime: jst(3, 12),
        event_shop_deadline_datetime: jst(3, 18),
        event_organizer_deadline_datetime: jst(3, 12),
      }),
    ).toBe('【主催者指定】2026/6/3(水) 12:00（お店の設定による注文期限: 2026/6/3(水) 18:00）')
  })
})
