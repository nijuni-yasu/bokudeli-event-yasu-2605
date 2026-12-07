import { describe, expect, it } from 'vitest'
import { FirebaseError } from 'firebase/app'
import { UpsertServiceFormatRequestSchema } from '@shokujii/common/apis/serviceFormat.js'
import { PartnerServiceFormat } from '@shokujii/common/schemas/PartnerServiceFormat.js'
import {
  findServiceFormatFormError,
  newServiceFormatForm,
  serviceFormatErrorKey,
  toServiceFormatForm,
  toUpsertServiceFormatRequest,
} from './serviceFormatForm.js'

const HOUR = 60 * 60 * 1000

describe('toUpsertServiceFormatRequest', () => {
  it('デリバリーは配達距離を両方入力した行だけ送り、空欄の最大個数は送らない', () => {
    const form = { ...newServiceFormatForm(), is_accepting: true, menu_list_id: 'list-1' }
    form.range_min_orders[3] = { range: 20, min_orders: null }
    const request = toUpsertServiceFormatRequest(form, { shop_id: 'shop-1', service_format_id: 'delivery' })
    expect(request.hours[0]).toEqual({
      is_open: true,
      time_start: '6:00',
      time_end: '23:00',
      time_start2: '',
      time_end2: '',
    })
    expect(request.range_min_orders).toEqual([
      { range: 2, min_orders: 4 },
      { range: 5, min_orders: 6 },
      { range: 10, min_orders: 8 },
    ])
    expect(request.menu_list_id).toBe('list-1')
    expect(request.menu_list_ids_by_part).toBeUndefined()
    expect('max_quantity_per_order' in request).toBe(false)
    expect(UpsertServiceFormatRequestSchema.safeParse(request).success).toBe(true)
  })

  it('イートインは部ごとのリストだけを送り、配達距離・単一のリストは送らない', () => {
    const form = {
      ...newServiceFormatForm(),
      menu_list_id: 'list-1',
      menu_list_ids_by_part: { part1: ['list-1'], part2: [] },
      max_quantity_per_order: '10',
    }
    const request = toUpsertServiceFormatRequest(form, { shop_id: 'shop-1', service_format_id: 'eatin' })
    expect(request.menu_list_id).toBeUndefined()
    expect(request.range_min_orders).toBeUndefined()
    expect(request.menu_list_ids_by_part).toEqual({ part1: ['list-1'], part2: [] })
    expect(request.max_quantity_per_order).toBe(10)
    expect(UpsertServiceFormatRequestSchema.safeParse(request).success).toBe(true)
  })

  it('保存済みの業態をフォームに戻すと同じ内容を送る', () => {
    const format = new PartnerServiceFormat('partner-1', 'shop-1', 'takeout', {
      is_accepting: true,
      hours: Array(7).fill({ is_open: true, time_start: '11:00', time_end: '14:00', time_start2: '', time_end2: '' }),
      order_deadline: { days_before: 0, time: 3 * HOUR },
      menu_list_id: 'list-1',
      max_quantity_per_order: 5,
    })
    const request = toUpsertServiceFormatRequest(toServiceFormatForm(format), {
      shop_id: 'shop-1',
      service_format_id: 'takeout',
    })
    expect(request).toMatchObject({
      is_accepting: true,
      order_deadline: { days_before: 0, time: 3 * HOUR },
      menu_list_id: 'list-1',
      max_quantity_per_order: 5,
    })
    expect(request.hours[1]?.time_start).toBe('11:00')
  })
})

describe('findServiceFormatFormError', () => {
  it('受け付けるときはメニューリストが必要。受け付けないなら不要', () => {
    expect(findServiceFormatFormError({ ...newServiceFormatForm(), is_accepting: true }, 'takeout')).toBe(
      'menu_list_required',
    )
    expect(findServiceFormatFormError(newServiceFormatForm(), 'takeout')).toBeNull()
  })

  it('イートインで第2部の時間があれば第2部のリストも必要', () => {
    const form = newServiceFormatForm()
    form.is_accepting = true
    form.menu_list_ids_by_part = { part1: ['list-1'], part2: [] }
    form.hours = form.hours.map((day) => ({
      ...day,
      time_end: 14 * HOUR,
      time_start2: 17 * HOUR,
      time_end2: 22 * HOUR,
    }))
    expect(findServiceFormatFormError(form, 'eatin')).toBe('part2_menu_list_required')
  })
})

describe('serviceFormatErrorKey', () => {
  it('Callable のエラーメッセージを文言キーに変え、知らないものは fallback', () => {
    expect(
      serviceFormatErrorKey(
        new FirebaseError('functions/failed-precondition', 'service-format-menu-list-missing'),
        'x',
      ),
    ).toBe('service_formats.errors.menu_list_missing')
    expect(serviceFormatErrorKey(new Error('boom'), 'x')).toBe('x')
  })
})
