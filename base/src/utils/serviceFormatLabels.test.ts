import { describe, expect, it } from 'vitest'
import { PartnerServiceFormat } from '@shokujii/common/schemas/PartnerServiceFormat.js'
import { resolveEventServiceFormatType } from './serviceFormatLabels.js'

const takeout = new PartnerServiceFormat('partner-1', 'shop-1', 'sf-1', {
  name: 'テイクアウト',
  service_format: 'takeout',
  weekdays: [1, 2, 3],
  time_start: '11:00',
  time_end: '14:00',
  menu_list_ids: ['list-1'],
  order_deadline: { kind: 'minutes_before', minutes_before: 60 },
})
const formatsByShopId = new Map([['shop-1', [takeout]]])

describe('resolveEventServiceFormatType', () => {
  it('業態のない既存イベントは、業態の読み込み前でもデリバリー', () => {
    expect(resolveEventServiceFormatType({ shop_id: 'shop-1' }, null)).toBe('delivery')
  })

  it('業態のあるイベントは業態の種類', () => {
    expect(resolveEventServiceFormatType({ shop_id: 'shop-1', service_format_id: 'sf-1' }, formatsByShopId)).toBe(
      'takeout',
    )
  })

  it('業態の読み込み中・見つからない業態は null', () => {
    expect(resolveEventServiceFormatType({ shop_id: 'shop-1', service_format_id: 'sf-1' }, null)).toBeNull()
    expect(resolveEventServiceFormatType({ shop_id: 'shop-1', service_format_id: 'sf-x' }, formatsByShopId)).toBeNull()
  })
})
