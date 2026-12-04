import { DateTime } from 'luxon'
import { describe, expect, it } from 'vitest'
import { formatPickupDeliveryDateForMail } from './pickupMail.js'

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
