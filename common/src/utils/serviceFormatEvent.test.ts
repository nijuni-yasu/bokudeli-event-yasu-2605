import { describe, expect, it } from 'vitest'
import { DateTime } from 'luxon'
import { PartnerShop } from '../schemas/PartnerShop.js'
import {
  PartnerServiceFormat,
  type DayHoursSource,
  type PartnerServiceFormatSource,
  type ServiceFormatType,
} from '../schemas/PartnerServiceFormat.js'
import {
  computeServiceFormatDeadlineMillis,
  getCopiedServiceFormatEventTimes,
  getEatinPartIndex,
  getSelectableMenuListIds,
  getServiceFormatCards,
  getServiceFormatPickupEndOptions,
  isEventInServiceFormatTime,
  isServiceFormatPickupEndSelectable,
  resolveCopiedMenuListId,
  resolveEventServiceFormatId,
  updateEventDeadlineFromServiceFormat,
} from './serviceFormatEvent.js'
import type { EventDeadlineWritable } from './eventShopDeadline.js'

/** 2026-06-01 は月曜 */
const jst = (day: number, hour: number, minute = 0): number =>
  DateTime.fromObject({ year: 2026, month: 6, day, hour, minute }, { zone: 'Asia/Tokyo' }).toMillis()

/** 平日だけ第1部 11:00〜14:00・第2部 17:00〜22:00、土日は休み */
const weekdays = (): DayHoursSource[] =>
  Array.from({ length: 7 }, (_, dayOfWeek) => ({
    is_open: dayOfWeek !== 0 && dayOfWeek !== 6,
    time_start: '11:00',
    time_end: '14:00',
    time_start2: '17:00',
    time_end2: '22:00',
  }))

/** 18:00（JST）を、注文期限の time（旧来の店舗と同じく UTC エポックの時刻）で表したもの */
const deadlineTime18 = DateTime.fromObject(
  { year: 2020, month: 1, day: 1, hour: 18 },
  { zone: 'Asia/Tokyo' },
).toMillis()

const make = (type: ServiceFormatType, overrides: PartnerServiceFormatSource = {}) =>
  new PartnerServiceFormat('partner1', 'shop-a', type, {
    is_accepting: true,
    hours: weekdays(),
    order_deadline: { days_before: 1, time: deadlineTime18 },
    ...(type === 'eatin'
      ? { menu_list_ids_by_part: { part1: ['lunch', 'lunch-premium'], part2: ['dinner'] } }
      : { menu_list_id: 'list-1' }),
    ...overrides,
  })

describe('resolveEventServiceFormatId', () => {
  it('service_format_id の無いイベントはデリバリー', () => {
    expect(resolveEventServiceFormatId({})).toBe('delivery')
    expect(resolveEventServiceFormatId({ service_format_id: 'eatin' })).toBe('eatin')
  })
})

describe('isEventInServiceFormatTime', () => {
  it('イートインは開始〜終了が同じ部に収まるか', () => {
    const eatin = make('eatin')
    expect(
      isEventInServiceFormatTime(eatin, { event_start_datetime: jst(1, 12), event_end_datetime: jst(1, 13, 30) }),
    ).toBe(true)
    expect(
      isEventInServiceFormatTime(eatin, { event_start_datetime: jst(1, 12), event_end_datetime: jst(1, 14) }),
    ).toBe(true)
    expect(
      isEventInServiceFormatTime(eatin, { event_start_datetime: jst(1, 13, 30), event_end_datetime: jst(1, 15) }),
    ).toBe(false)
    expect(
      isEventInServiceFormatTime(eatin, { event_start_datetime: jst(1, 18), event_end_datetime: jst(1, 20) }),
    ).toBe(true)
  })

  it('営業しない曜日は外れる（6/6 は土曜）', () => {
    expect(
      isEventInServiceFormatTime(make('eatin'), { event_start_datetime: jst(6, 12), event_end_datetime: jst(6, 13) }),
    ).toBe(false)
  })

  it('テイクアウトは受取時刻（未指定なら開始時刻）がいずれかの部に入るか', () => {
    const event = { event_start_datetime: jst(1, 15), event_pickup_end_datetime: jst(1, 13, 30) }
    expect(isEventInServiceFormatTime(make('takeout'), event)).toBe(true)
    expect(isEventInServiceFormatTime(make('takeout'), { event_start_datetime: jst(1, 15) })).toBe(false)
    expect(isEventInServiceFormatTime(make('takeout'), { event_start_datetime: jst(1, 17) })).toBe(true)
  })

  it('デリバリーは受取枠（開始 30 分前〜開始時刻）がいずれかの部に重なるか', () => {
    expect(isEventInServiceFormatTime(make('delivery'), { event_start_datetime: jst(1, 14, 30) })).toBe(true)
    expect(isEventInServiceFormatTime(make('delivery'), { event_start_datetime: jst(1, 15, 30) })).toBe(false)
  })
})

describe('イートインの部とメニューリスト', () => {
  it('開始〜終了が収まる部の番号', () => {
    const eatin = make('eatin')
    expect(getEatinPartIndex(eatin, { event_start_datetime: jst(1, 12), event_end_datetime: jst(1, 13) })).toBe(0)
    expect(getEatinPartIndex(eatin, { event_start_datetime: jst(1, 19), event_end_datetime: jst(1, 21) })).toBe(1)
    expect(getEatinPartIndex(eatin, { event_start_datetime: jst(1, 15), event_end_datetime: jst(1, 16) })).toBeNull()
  })

  it('イートインは部のリスト、デリバリー・テイクアウトは業態のリスト 1 つ', () => {
    const lunch = { event_start_datetime: jst(1, 12), event_end_datetime: jst(1, 13) }
    const dinner = { event_start_datetime: jst(1, 19), event_end_datetime: jst(1, 21) }
    expect(getSelectableMenuListIds(make('eatin'), lunch)).toEqual(['lunch', 'lunch-premium'])
    expect(getSelectableMenuListIds(make('eatin'), dinner)).toEqual(['dinner'])
    expect(getSelectableMenuListIds(make('eatin'), { event_start_datetime: jst(1, 15) })).toEqual([])
    expect(getSelectableMenuListIds(make('delivery'), dinner)).toEqual(['list-1'])
  })
})

describe('注文期限', () => {
  it('どの業態も開催日の N 日前の HH:mm', () => {
    const event = { event_start_datetime: jst(3, 12) }
    expect(computeServiceFormatDeadlineMillis(make('delivery'), event)).toBe(jst(2, 18))
    expect(computeServiceFormatDeadlineMillis(make('eatin'), event)).toBe(jst(2, 18))
    expect(
      computeServiceFormatDeadlineMillis(
        make('takeout', { order_deadline: { days_before: 2, time: deadlineTime18 } }),
        event,
      ),
    ).toBe(jst(1, 18))
  })

  it('主催者の指定は消さず、早い方を実際の期限にする', () => {
    const event: EventDeadlineWritable = {
      event_start_datetime: jst(3, 12),
      event_deadline_datetime: 0,
      event_organizer_deadline_datetime: jst(2, 12),
    }
    updateEventDeadlineFromServiceFormat(event, make('eatin'))
    expect(event.event_shop_deadline_datetime).toBe(jst(2, 18))
    expect(event.event_deadline_datetime).toBe(jst(2, 12))
  })
})

describe('イベントのコピー', () => {
  const lists = new Set(['list-1', 'lunch', 'lunch-premium', 'dinner'])
  const exists = (id: string) => lists.has(id)

  it('テイクアウトは受取時刻のずれと開催時間の長さを引き継ぐ', () => {
    const src = {
      event_start_datetime: jst(1, 15),
      event_end_datetime: jst(1, 17),
      event_pickup_end_datetime: jst(1, 13),
    }
    expect(getCopiedServiceFormatEventTimes('takeout', src, jst(8, 15))).toEqual({
      event_start_datetime: jst(8, 15),
      event_end_datetime: jst(8, 17),
      event_pickup_end_datetime: jst(8, 13),
    })
    expect(getCopiedServiceFormatEventTimes('delivery', src, jst(8, 15))).toEqual({
      event_start_datetime: jst(8, 15),
      event_end_datetime: jst(8, 17),
    })
  })

  it('デリバリー・テイクアウトはコピー時点の業態のリストにする', () => {
    const copied = { event_start_datetime: jst(8, 12) }
    expect(resolveCopiedMenuListId(make('delivery'), 'old-list', exists, copied)).toBe('list-1')
  })

  it('イートインはコピー元のリストが、コピー先の部のリストにあるときだけ引き継ぐ', () => {
    const lunch = { event_start_datetime: jst(8, 12), event_end_datetime: jst(8, 13) }
    const dinner = { event_start_datetime: jst(8, 19), event_end_datetime: jst(8, 20) }
    expect(resolveCopiedMenuListId(make('eatin'), 'lunch-premium', exists, lunch)).toBe('lunch-premium')
    expect(resolveCopiedMenuListId(make('eatin'), 'lunch-premium', exists, dinner)).toBeNull()
  })

  it('受け付けない業態、営業時間外、削除済みのリストは引き継がない', () => {
    const copied = { event_start_datetime: jst(8, 12) }
    expect(resolveCopiedMenuListId(make('delivery', { is_accepting: false }), null, exists, copied)).toBeNull()
    expect(resolveCopiedMenuListId(make('delivery'), null, exists, { event_start_datetime: jst(13, 12) })).toBeNull()
    expect(resolveCopiedMenuListId(make('delivery'), null, () => false, copied)).toBeNull()
    expect(resolveCopiedMenuListId(null, 'list-1', exists, copied)).toBeNull()
  })
})

describe('受取時刻の選択肢', () => {
  const event = {
    event_start_datetime: jst(1, 13),
    event_end_datetime: jst(1, 23),
    event_deadline_datetime: jst(1, 11, 30),
  }

  it('テイクアウトは部の中（終了時刻は含まない）を 15 分刻み', () => {
    const options = getServiceFormatPickupEndOptions(event, make('takeout'))
    expect(options[0]).toBe(jst(1, 11))
    expect(options).toContain(jst(1, 13, 45))
    expect(options).not.toContain(jst(1, 14))
    expect(options).toContain(jst(1, 17))
    expect(options[options.length - 1]).toBe(jst(1, 21, 45))
  })

  it('デリバリーは受取枠が部に重なり、注文期限より後', () => {
    expect(isServiceFormatPickupEndSelectable(jst(1, 12, 15), event, make('delivery'))).toBe(true)
    // 受取枠の始まり（11:30）が注文期限ちょうど
    expect(isServiceFormatPickupEndSelectable(jst(1, 12), event, make('delivery'))).toBe(false)
    expect(isServiceFormatPickupEndSelectable(jst(1, 15, 30), event, make('delivery'))).toBe(false)
  })

  it('イートインは受取時刻を使わない', () => {
    expect(getServiceFormatPickupEndOptions(event, make('eatin'))).toEqual([])
    expect(isServiceFormatPickupEndSelectable(jst(1, 12), event, make('eatin'))).toBe(false)
  })
})

describe('getServiceFormatCards', () => {
  const tokyo = { longitude: 139.767125, latitude: 35.681236 }
  const shop = (shopId: string, latitude: number) =>
    new PartnerShop('partner1', shopId, {
      shop_name: shopId,
      shop_address_latitude: latitude,
      shop_address_longitude: tokyo.longitude,
      is_approved: true,
      is_open: true,
    })
  // near は約 1km、far は約 11km（デリバリーの既定の距離帯は 10km まで）
  const near = shop('near', tokyo.latitude + 0.01)
  const far = shop('far', tokyo.latitude + 0.1)
  const lunch = { event_start_datetime: jst(1, 12), event_end_datetime: jst(1, 13) }

  it('受け付ける業態ごとにカードを作り、選べるもの → 距離 → 種類の順に並べる', () => {
    const formats = new Map([
      ['near', [make('eatin'), make('delivery'), make('takeout', { is_accepting: false })]],
      ['far', [make('delivery'), make('takeout')]],
    ])
    const cards = getServiceFormatCards(tokyo, lunch, [far, near], formats)
    expect(cards.map((card) => card.key)).toEqual(['near/delivery', 'near/eatin', 'far/takeout', 'far/delivery'])
    expect(cards[3].unavailable_reasons).toEqual(['SHOP_NOT_IN_DELIVERY_AREA'])
    expect(cards[0].shop.min_orders_on_spot).toBe(4)
  })

  it('受け付ける業態の無い店舗は出さない', () => {
    const cards = getServiceFormatCards(
      tokyo,
      lunch,
      [near],
      new Map([['near', [make('delivery', { is_accepting: false })]]]),
    )
    expect(cards).toEqual([])
  })

  it('曜日・時間は業態で判定し、テイクアウトはステップ 2 では曜日だけ見る', () => {
    const formats = new Map([['near', [make('eatin'), make('takeout')]]])
    const afternoon = { event_start_datetime: jst(1, 15), event_end_datetime: jst(1, 16) }
    const cards = getServiceFormatCards(tokyo, afternoon, [near], formats)
    expect(cards.map((card) => [card.service_format, card.unavailable_reasons])).toEqual([
      ['takeout', []],
      ['eatin', ['FORMAT_OUTSIDE_HOURS']],
    ])
    const saturday = getServiceFormatCards(tokyo, { event_start_datetime: jst(6, 12) }, [near], formats)
    expect(saturday.every((card) => card.unavailable_reasons.includes('FORMAT_CLOSED_DAY'))).toBe(true)
  })
})
