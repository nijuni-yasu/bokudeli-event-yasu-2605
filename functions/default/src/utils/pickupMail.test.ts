import { DateTime } from 'luxon'
import { describe, expect, it } from 'vitest'
import { buildServiceFormatMailFields, formatPickupDeliveryDateForMail } from './pickupMail.js'

const jst = (hour: number, minute = 0) =>
  DateTime.fromObject({ year: 2026, month: 6, day: 4, hour, minute }, { zone: 'Asia/Tokyo' }).toMillis()

describe('formatPickupDeliveryDateForMail', () => {
  it('未指定はイベント開始 30 分前〜開始（これまでと同じ文面）', () => {
    expect(formatPickupDeliveryDateForMail({ event_start_datetime: jst(18) })).toBe(
      '2026/06/04 (木) 17:30〜18:00 （※30分の配達時間をいただいています）',
    )
  })

  it('主催者が指定した受取時刻には【主催者指定】を付ける', () => {
    expect(formatPickupDeliveryDateForMail({ event_start_datetime: jst(18), event_pickup_end_datetime: jst(12) })).toBe(
      '【主催者指定】2026/06/04 (木) 11:30〜12:00 （※30分の配達時間をいただいています）',
    )
  })
})

describe('buildServiceFormatMailFields', () => {
  const event = { event_start_datetime: jst(18), event_end_datetime: jst(20) }

  it('デリバリーはこれまでと同じ配達日時の文面', () => {
    expect(buildServiceFormatMailFields(event, 'delivery')).toEqual({
      service_format_label: 'デリバリー',
      delivery_date_label: '配達日時',
      delivery_date: '2026/06/04 (木) 17:30〜18:00 （※30分の配達時間をいただいています）',
      organizer_memo_label: '配送メモ',
    })
  })

  it('テイクアウトは受取時刻。未指定なら開始時刻', () => {
    expect(buildServiceFormatMailFields({ ...event, event_pickup_end_datetime: jst(17, 30) }, 'takeout')).toEqual({
      service_format_label: 'テイクアウト',
      delivery_date_label: '受け取り日時',
      delivery_date: '2026/6/4(木) 17:30 （※お店での受け取りです）',
      organizer_memo_label: '受け取りについて',
    })
    expect(buildServiceFormatMailFields(event, 'takeout').delivery_date).toBe(
      '2026/6/4(木) 18:00 （※お店での受け取りです）',
    )
  })

  it('イートインは開始〜終了の来店日時', () => {
    expect(buildServiceFormatMailFields(event, 'eatin')).toEqual({
      service_format_label: '店内で食事',
      delivery_date_label: '来店日時',
      delivery_date: '2026/06/04 (木) 18:00〜20:00 （※店内でのお食事です）',
      organizer_memo_label: 'お店への相談事項',
    })
  })
})
