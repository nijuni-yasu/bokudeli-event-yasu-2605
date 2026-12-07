import { describe, expect, it } from 'vitest'
import { DateTime } from 'luxon'
import { PartnerServiceFormat } from '@shokujii/common/schemas/PartnerServiceFormat.js'
import { serviceFormatDeadlineLabel, serviceFormatPartsOnDayLabel } from './serviceFormatLabels.js'

const t = (key: string, params?: unknown[]): string => `${key}(${(params ?? []).join(',')})`

const open = { is_open: true, time_start: '11:00', time_end: '14:00', time_start2: '17:00', time_end2: '22:00' }
const closed = { ...open, is_open: false }
// 日曜だけ休み
const format = new PartnerServiceFormat('partner-1', 'shop-1', 'eatin', {
  hours: [closed, open, open, open, open, open, open],
  order_deadline: { days_before: 1, time: 53100000 },
})
const jst = (iso: string): number => DateTime.fromISO(iso, { zone: 'Asia/Tokyo' }).toMillis()

describe('serviceFormatPartsOnDayLabel', () => {
  it('開催日の部を第1部・第2部の順に並べる', () => {
    expect(serviceFormatPartsOnDayLabel(format, jst('2027-01-11T12:00'), t)).toBe(
      'service_format.part_range(service_format.parts[0](),11:00,14:00) / service_format.part_range(service_format.parts[1](),17:00,22:00)',
    )
  })

  it('営業しない曜日は null', () => {
    expect(serviceFormatPartsOnDayLabel(format, jst('2027-01-10T12:00'), t)).toBeNull()
  })
})

describe('serviceFormatDeadlineLabel', () => {
  it('前日以前は日本時間の時刻', () => {
    expect(serviceFormatDeadlineLabel(format, t)).toBe('service_format.deadline_days_before(1,23:45)')
  })

  it('当日は開始時刻からの時間。分が 0 なら時間だけ', () => {
    const hour = 60 * 60 * 1000
    expect(serviceFormatDeadlineLabel({ order_deadline: { days_before: 0, time: 3 * hour } }, t)).toBe(
      'service_format.deadline_same_day_hours(3)',
    )
    expect(serviceFormatDeadlineLabel({ order_deadline: { days_before: 0, time: 1.5 * hour } }, t)).toBe(
      'service_format.deadline_same_day(1,30)',
    )
  })
})
