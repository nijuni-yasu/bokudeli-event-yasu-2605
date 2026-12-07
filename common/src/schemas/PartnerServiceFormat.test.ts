import { describe, expect, it } from 'vitest'
import {
  PartnerServiceFormat,
  findServiceFormatContentError,
  getServiceFormatMenuListIds,
  hasPart2Hours,
  isDayHoursValid,
  toDayHoursSource,
  type DayHoursSource,
  type PartnerServiceFormatSource,
  type ServiceFormatType,
} from './PartnerServiceFormat.js'

const HOUR = 60 * 60 * 1000

const day = (start: string, end: string, start2 = '', end2 = '', isOpen = true): DayHoursSource => ({
  is_open: isOpen,
  time_start: start,
  time_end: end,
  time_start2: start2,
  time_end2: end2,
})
const everyDay = (start: string, end: string, start2 = '', end2 = ''): DayHoursSource[] =>
  Array.from({ length: 7 }, () => day(start, end, start2, end2))

const make = (type: ServiceFormatType, overrides: PartnerServiceFormatSource = {}) =>
  new PartnerServiceFormat('partner-1', 'shop-1', type, {
    is_accepting: true,
    hours: everyDay('11:00', '14:00'),
    ...(type === 'eatin' ? { menu_list_ids_by_part: { part1: ['lunch'], part2: [] } } : { menu_list_id: 'list-1' }),
    ...overrides,
  })

describe('PartnerServiceFormat', () => {
  it('営業時間を DB では HH:mm、アプリではミリ秒で持つ', () => {
    const format = make('delivery', { hours: everyDay('11:00', '14:00', '17:00', '21:00') })
    expect(format.hours[0]).toEqual({
      is_open: true,
      time_start: 11 * HOUR,
      time_end: 14 * HOUR,
      time_start2: 17 * HOUR,
      time_end2: 21 * HOUR,
    })
    const out = format.toFirestore()
    expect(out.hours[0]).toEqual(day('11:00', '14:00', '17:00', '21:00'))
    expect(out.service_format).toBe('delivery')
    expect(toDayHoursSource(format.hours)).toEqual(everyDay('11:00', '14:00', '17:00', '21:00'))
  })

  it('種類に合わない項目は読み込まず、足りない項目は既定値で埋める', () => {
    const delivery = make('delivery')
    expect(delivery.range_min_orders?.length).toBeGreaterThan(0)
    expect(delivery.toFirestore()).not.toHaveProperty('menu_list_ids_by_part')

    const takeout = make('takeout', { range_min_orders: [{ range: 1, min_orders: 1 }] })
    expect(takeout.range_min_orders).toBeUndefined()
    expect(takeout.toFirestore()).not.toHaveProperty('range_min_orders')

    const eatin = make('eatin', { menu_list_id: 'x' })
    expect(eatin.menu_list_id).toBeUndefined()
    expect(eatin.toFirestore().menu_list_ids_by_part).toEqual({ part1: ['lunch'], part2: [] })
  })

  it('受け付けないときはメニューリストや営業日が無くても保存できる', () => {
    const format = new PartnerServiceFormat('partner-1', 'shop-1', 'takeout', {
      is_accepting: false,
      hours: Array.from({ length: 7 }, () => day('11:00', '14:00', '', '', false)),
    })
    expect(format.isValidForDatabase()).toBe(true)
  })

  it('不正な中身は保存できない', () => {
    expect(make('delivery', { menu_list_id: undefined }).isValidForDatabase()).toBe(false)
    expect(() => make('delivery', { menu_list_id: undefined }).toFirestore()).toThrow()
  })
})

describe('findServiceFormatContentError', () => {
  it.each([
    ['正しい中身', make('delivery'), null],
    ['受け付けるのにメニューリストが無い', make('takeout', { menu_list_id: undefined }), 'menu_list_required'],
    [
      '受け付けるのに営業日が無い',
      make('delivery', { hours: Array.from({ length: 7 }, () => day('11:00', '14:00', '', '', false)) }),
      'no_open_day',
    ],
    ['終了が開始より前', make('delivery', { hours: everyDay('14:00', '11:00') }), 'hours_order'],
    ['第2部が第1部と重なる', make('delivery', { hours: everyDay('11:00', '14:00', '13:00', '15:00') }), 'hours_order'],
    [
      'イートインで第2部の時間があるのに第2部のリストが無い',
      make('eatin', { hours: everyDay('11:00', '14:00', '17:00', '22:00') }),
      'part2_menu_list_required',
    ],
    [
      'イートインで第1部のリストが無い',
      make('eatin', { menu_list_ids_by_part: { part1: [], part2: [] } }),
      'menu_list_required',
    ],
    ['注文期限が 15 日前', make('delivery', { order_deadline: { days_before: 15, time: 0 } }), 'days_before'],
  ])('%s', (_label, format, expected) => {
    expect(findServiceFormatContentError(format)).toBe(expected)
  })

  it('デリバリー以外の距離帯、イートインの menu_list_id は付けられない', () => {
    expect(findServiceFormatContentError({ ...make('takeout'), range_min_orders: [] })).toBe('field_not_allowed')
    expect(findServiceFormatContentError({ ...make('eatin'), menu_list_id: 'x' })).toBe('field_not_allowed')
    expect(
      findServiceFormatContentError({ ...make('delivery'), menu_list_ids_by_part: { part1: [], part2: [] } }),
    ).toBe('field_not_allowed')
  })
})

describe('営業時間・メニューリストの補助', () => {
  it('第2部は第1部の終了ちょうどから始めてよい。片方だけの第2部は不可', () => {
    const base = { is_open: true, time_start: 11 * HOUR, time_end: 14 * HOUR }
    expect(isDayHoursValid({ ...base, time_start2: 14 * HOUR, time_end2: 15 * HOUR })).toBe(true)
    expect(isDayHoursValid({ ...base, time_start2: 17 * HOUR, time_end2: null })).toBe(false)
    expect(isDayHoursValid({ ...base, is_open: false, time_end: 0, time_start2: null, time_end2: null })).toBe(true)
  })

  it('営業する曜日に第2部があるか', () => {
    expect(hasPart2Hours(make('eatin').hours)).toBe(false)
    expect(hasPart2Hours(make('eatin', { hours: everyDay('11:00', '14:00', '17:00', '22:00') }).hours)).toBe(true)
  })

  it('業態で使うメニューリストを重複なしで返す', () => {
    expect(getServiceFormatMenuListIds(make('delivery'))).toEqual(['list-1'])
    expect(getServiceFormatMenuListIds({ menu_list_ids_by_part: { part1: ['a', 'b'], part2: ['b', 'c'] } })).toEqual([
      'a',
      'b',
      'c',
    ])
  })
})
