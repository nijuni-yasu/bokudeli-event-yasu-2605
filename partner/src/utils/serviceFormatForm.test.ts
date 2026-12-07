import { describe, expect, it } from 'vitest'
import { FirebaseError } from 'firebase/app'
import { UpsertServiceFormatRequestSchema } from '@shokujii/common/apis/serviceFormat.js'
import { PartnerServiceFormat } from '@shokujii/common/schemas/PartnerServiceFormat.js'
import {
  newServiceFormatForm,
  serviceFormatErrorKey,
  toServiceFormatForm,
  toUpsertServiceFormatRequest,
} from './serviceFormatForm.js'

const ids = { shop_id: 'shop-1', service_format_id: 'sf-1', create: true }

describe('toUpsertServiceFormatRequest', () => {
  it('デリバリーは日前の期限を送り、曜日を昇順にし、空欄の最大個数は送らない', () => {
    const request = toUpsertServiceFormatRequest(
      { ...newServiceFormatForm(), name: ' 平日ランチ ', weekdays: [3, 1], menu_list_ids: ['list-1'] },
      ids,
    )
    expect(request.order_deadline).toEqual({ kind: 'days_before', days_before: 1, time: '15:00' })
    expect(request.weekdays).toEqual([1, 3])
    expect(request.name).toBe('平日ランチ')
    expect(request).not.toHaveProperty('max_quantity_per_order')
    expect(UpsertServiceFormatRequestSchema.safeParse(request).success).toBe(true)
  })

  it('テイクアウトは分前の期限と最大個数を数で送る', () => {
    const request = toUpsertServiceFormatRequest(
      {
        ...newServiceFormatForm(),
        name: 'テイクアウト',
        service_format: 'takeout',
        weekdays: [1],
        menu_list_ids: ['list-1', 'list-2'],
        minutes_before: '30',
        max_quantity_per_order: '10',
      },
      ids,
    )
    expect(request.order_deadline).toEqual({ kind: 'minutes_before', minutes_before: 30 })
    expect(request.max_quantity_per_order).toBe(10)
    expect(UpsertServiceFormatRequestSchema.safeParse(request).success).toBe(true)
  })

  it('数でない入力は検証で弾かれる値にする', () => {
    const request = toUpsertServiceFormatRequest(
      { ...newServiceFormatForm(), service_format: 'eatin', minutes_before: '1.5', weekdays: [1], name: 'x' },
      ids,
    )
    expect(UpsertServiceFormatRequestSchema.safeParse(request).success).toBe(false)
  })
})

describe('toServiceFormatForm', () => {
  it('保存済みの業態をフォームに戻せる', () => {
    const format = new PartnerServiceFormat('partner-1', 'shop-1', 'sf-1', {
      name: 'イートイン',
      service_format: 'eatin',
      weekdays: [0, 6],
      time_start: '18:00',
      time_end: '21:00',
      menu_list_ids: ['list-1'],
      order_deadline: { kind: 'minutes_before', minutes_before: 120 },
      max_quantity_per_order: 4,
    })
    const form = toServiceFormatForm(format)
    expect(form.minutes_before).toBe('120')
    expect(form.max_quantity_per_order).toBe('4')
    expect(toUpsertServiceFormatRequest(form, { ...ids, create: false }).order_deadline).toEqual(format.order_deadline)
  })
})

describe('serviceFormatErrorKey', () => {
  it('Callable のエラーを文言キーに変え、知らないエラーは既定のキー', () => {
    const overlapping = new FirebaseError('functions/failed-precondition', 'service-format-overlapping')
    expect(serviceFormatErrorKey(overlapping, 'fallback')).toBe('service_formats.errors.overlapping')
    expect(serviceFormatErrorKey(new Error('x'), 'fallback')).toBe('fallback')
  })
})
