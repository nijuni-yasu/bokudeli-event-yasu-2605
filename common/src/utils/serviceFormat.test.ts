import { describe, expect, it } from 'vitest'
import {
  findOverlappingServiceFormat,
  isServiceFormatOverlapping,
  serviceFormatTimeToMinutes,
  type ServiceFormatSlot,
} from './serviceFormat.js'

const slot = (overrides: Partial<ServiceFormatSlot> = {}): ServiceFormatSlot => ({
  service_format_id: 'sf-1',
  service_format: 'delivery',
  weekdays: [1, 2, 3],
  time_start: '11:00',
  time_end: '14:00',
  ...overrides,
})

describe('serviceFormatTimeToMinutes', () => {
  it('HH:mm を分に変える', () => {
    expect(serviceFormatTimeToMinutes('00:00')).toBe(0)
    expect(serviceFormatTimeToMinutes('11:30')).toBe(690)
    expect(serviceFormatTimeToMinutes('23:59')).toBe(1439)
  })
})

describe('isServiceFormatOverlapping', () => {
  it('同じ種別・同じ曜日で時間帯が重なれば重なる', () => {
    expect(
      isServiceFormatOverlapping(slot(), slot({ service_format_id: 'sf-2', time_start: '13:00', time_end: '15:00' })),
    ).toBe(true)
  })

  it('端が同じ時刻で接するだけなら重ならない（半開区間）', () => {
    expect(
      isServiceFormatOverlapping(slot(), slot({ service_format_id: 'sf-2', time_start: '14:00', time_end: '17:00' })),
    ).toBe(false)
  })

  it('片方がもう片方を含んでいれば重なる', () => {
    expect(
      isServiceFormatOverlapping(slot(), slot({ service_format_id: 'sf-2', time_start: '12:00', time_end: '13:00' })),
    ).toBe(true)
  })

  it('種別が違えば重ならない', () => {
    expect(isServiceFormatOverlapping(slot(), slot({ service_format_id: 'sf-2', service_format: 'takeout' }))).toBe(
      false,
    )
  })

  it('曜日が重ならなければ重ならない', () => {
    expect(isServiceFormatOverlapping(slot(), slot({ service_format_id: 'sf-2', weekdays: [0, 6] }))).toBe(false)
  })
})

describe('findOverlappingServiceFormat', () => {
  it('自分自身は除いて、重なる業態を返す', () => {
    const existing = [
      slot(),
      slot({ service_format_id: 'sf-2', weekdays: [3], time_start: '13:30', time_end: '15:00' }),
    ]
    expect(findOverlappingServiceFormat(slot(), existing)?.service_format_id).toBe('sf-2')
  })

  it('重なる業態が無ければ undefined', () => {
    expect(findOverlappingServiceFormat(slot(), [slot()])).toBeUndefined()
  })
})
