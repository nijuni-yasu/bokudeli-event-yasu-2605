import { FirebaseError } from 'firebase/app'
import { SERVICE_FORMAT_ERROR_MESSAGES, type UpsertServiceFormatRequest } from '@shokujii/common/apis/serviceFormat.js'
import {
  findServiceFormatContentError,
  toDayHoursSource,
  type MenuListIdsByPart,
  type PartnerServiceFormat,
  type ServiceFormatContentError,
  type ServiceFormatType,
} from '@shokujii/common/schemas/PartnerServiceFormat.js'
import {
  DayHoursAppSchema,
  DEFAULT_ORDER_DEADLINE,
  DEFAULT_RANGE_MIN_ORDERS,
  DEFAULT_WEEKLY_HOURS_DB,
  type DayHours,
  type OrderDeadline,
} from '@shokujii/common/schemas/shopHours.js'

/** 配達距離ごとの最小注文数の入力欄の数（現行の店舗設定と同じ） */
export const RANGE_MIN_ORDERS_ROWS = 5

/** 配達距離と最小注文数の 1 行。未入力は null */
export type RangeMinOrderRow = { range: number | null; min_orders: number | null }

/**
 * 業態の編集フォーム（03 §4.2.3）。営業時間は 0 時からのミリ秒、数値の入力欄は空欄を扱うため文字列で持つ。
 * 種類に合わない項目も持つが、保存時には送らない
 */
export type ServiceFormatForm = {
  is_accepting: boolean
  hours: DayHours[]
  order_deadline: OrderDeadline
  /** 空欄なら上限なし */
  max_quantity_per_order: string
  /** デリバリー・テイクアウトのメニューリスト。未選択は null */
  menu_list_id: string | null
  /** イートインの部ごとのメニューリスト */
  menu_list_ids_by_part: MenuListIdsByPart
  /** デリバリーの配達距離ごとの最小注文数（{@link RANGE_MIN_ORDERS_ROWS} 行） */
  range_min_orders: RangeMinOrderRow[]
}

const toRangeRows = (ranges: readonly RangeMinOrderRow[]): RangeMinOrderRow[] => [
  ...ranges.slice(0, RANGE_MIN_ORDERS_ROWS).map((row) => ({ range: row.range, min_orders: row.min_orders })),
  ...[...Array(Math.max(0, RANGE_MIN_ORDERS_ROWS - ranges.length))].map(() => ({ range: null, min_orders: null })),
]

/** 未設定の業態の初期値。受け付けない状態から始める */
export const newServiceFormatForm = (): ServiceFormatForm => ({
  is_accepting: false,
  hours: DEFAULT_WEEKLY_HOURS_DB.map((day) => DayHoursAppSchema.parse(day)),
  order_deadline: { ...DEFAULT_ORDER_DEADLINE },
  max_quantity_per_order: '',
  menu_list_id: null,
  menu_list_ids_by_part: { part1: [], part2: [] },
  range_min_orders: toRangeRows(DEFAULT_RANGE_MIN_ORDERS),
})

export const toServiceFormatForm = (format: PartnerServiceFormat): ServiceFormatForm => ({
  is_accepting: format.is_accepting,
  hours: format.hours.map((day) => ({ ...day })),
  order_deadline: { ...format.order_deadline },
  max_quantity_per_order: format.max_quantity_per_order == null ? '' : `${format.max_quantity_per_order}`,
  menu_list_id: format.menu_list_id ?? null,
  menu_list_ids_by_part: {
    part1: [...(format.menu_list_ids_by_part?.part1 ?? [])],
    part2: [...(format.menu_list_ids_by_part?.part2 ?? [])],
  },
  range_min_orders: toRangeRows(format.range_min_orders ?? DEFAULT_RANGE_MIN_ORDERS),
})

/** 空欄は undefined。整数でなければ NaN（Callable 側の検証で弾かれる） */
const parseOptionalInteger = (value: string): number | undefined => {
  const trimmed = value.trim()
  if (trimmed === '') {
    return undefined
  }
  return /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN
}

/** 種類に合う項目だけを送る。配達距離は両方入力した行だけ */
export const toUpsertServiceFormatRequest = (
  form: ServiceFormatForm,
  ids: { shop_id: string; service_format_id: ServiceFormatType },
): UpsertServiceFormatRequest => {
  const type = ids.service_format_id
  const maxQuantity = parseOptionalInteger(form.max_quantity_per_order)
  return {
    ...ids,
    is_accepting: form.is_accepting,
    hours: toDayHoursSource(form.hours),
    order_deadline: { ...form.order_deadline },
    ...(maxQuantity == null ? {} : { max_quantity_per_order: maxQuantity }),
    ...(type !== 'eatin' && form.menu_list_id != null ? { menu_list_id: form.menu_list_id } : {}),
    ...(type === 'eatin'
      ? {
          menu_list_ids_by_part: {
            part1: [...form.menu_list_ids_by_part.part1],
            part2: [...form.menu_list_ids_by_part.part2],
          },
        }
      : {}),
    ...(type === 'delivery'
      ? {
          range_min_orders: form.range_min_orders.flatMap((row) =>
            row.range != null && row.min_orders != null ? [{ range: row.range, min_orders: row.min_orders }] : [],
          ),
        }
      : {}),
  }
}

/** フォームの内容の不備（03 §4.2.3）。無ければ null */
export const findServiceFormatFormError = (
  form: ServiceFormatForm,
  type: ServiceFormatType,
): ServiceFormatContentError | null =>
  findServiceFormatContentError({
    service_format_id: type,
    is_accepting: form.is_accepting,
    hours: form.hours,
    order_deadline: form.order_deadline,
    ...(type !== 'eatin' && form.menu_list_id != null ? { menu_list_id: form.menu_list_id } : {}),
    ...(type === 'eatin' ? { menu_list_ids_by_part: form.menu_list_ids_by_part } : {}),
  })

const ERROR_KEYS: Record<string, string> = {
  [SERVICE_FORMAT_ERROR_MESSAGES.menuListMissing]: 'service_formats.errors.menu_list_missing',
  [SERVICE_FORMAT_ERROR_MESSAGES.invalidContent]: 'service_formats.errors.invalid_content',
}

/** Callable のエラーを表示文言のキーに変える。知らないエラーは fallbackKey */
export const serviceFormatErrorKey = (error: unknown, fallbackKey: string): string => {
  if (error instanceof FirebaseError) {
    return ERROR_KEYS[error.message] ?? fallbackKey
  }
  return fallbackKey
}
