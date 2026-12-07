import { FirebaseError } from 'firebase/app'
import { SERVICE_FORMAT_ERROR_MESSAGES, type UpsertServiceFormatRequest } from '@shokujii/common/apis/serviceFormat.js'
import type { PartnerServiceFormat, ServiceFormatType } from '@shokujii/common/schemas/PartnerServiceFormat.js'

/**
 * 業態の編集フォーム。数値の入力欄は空欄を扱うため文字列で持つ
 */
export type ServiceFormatForm = {
  name: string
  service_format: ServiceFormatType
  weekdays: number[]
  time_start: string
  time_end: string
  menu_list_ids: string[]
  /** デリバリー: 開催日の何日前 */
  days_before: number
  /** デリバリー: 何時まで（HH:mm） */
  deadline_time: string
  /** テイクアウト・イートイン: 開始の何分前 */
  minutes_before: string
  /** 空欄なら上限なし */
  max_quantity_per_order: string
}

export const newServiceFormatForm = (): ServiceFormatForm => ({
  name: '',
  service_format: 'delivery',
  weekdays: [],
  time_start: '11:00',
  time_end: '14:00',
  menu_list_ids: [],
  days_before: 1,
  deadline_time: '15:00',
  minutes_before: '60',
  max_quantity_per_order: '',
})

export const toServiceFormatForm = (format: PartnerServiceFormat): ServiceFormatForm => {
  const deadline = format.order_deadline
  return {
    name: format.name,
    service_format: format.service_format,
    weekdays: [...format.weekdays],
    time_start: format.time_start,
    time_end: format.time_end,
    menu_list_ids: [...format.menu_list_ids],
    days_before: deadline.kind === 'days_before' ? deadline.days_before : 1,
    deadline_time: deadline.kind === 'days_before' ? deadline.time : '15:00',
    minutes_before: deadline.kind === 'minutes_before' ? `${deadline.minutes_before}` : '60',
    max_quantity_per_order: format.max_quantity_per_order == null ? '' : `${format.max_quantity_per_order}`,
  }
}

/** 空欄は undefined。整数でなければ NaN（Callable 側の検証で弾かれる） */
const parseOptionalInteger = (value: string): number | undefined => {
  const trimmed = value.trim()
  if (trimmed === '') {
    return undefined
  }
  return /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN
}

/** 期限は種別に合う方だけを送る（デリバリーは日前、テイクアウト・イートインは分前） */
export const toUpsertServiceFormatRequest = (
  form: ServiceFormatForm,
  ids: { shop_id: string; service_format_id: string; create: boolean },
): UpsertServiceFormatRequest => {
  const maxQuantity = parseOptionalInteger(form.max_quantity_per_order)
  return {
    ...ids,
    name: form.name.trim(),
    service_format: form.service_format,
    weekdays: [...form.weekdays].sort((a, b) => a - b),
    time_start: form.time_start,
    time_end: form.time_end,
    menu_list_ids: [...form.menu_list_ids],
    order_deadline:
      form.service_format === 'delivery'
        ? { kind: 'days_before', days_before: form.days_before, time: form.deadline_time }
        : { kind: 'minutes_before', minutes_before: parseOptionalInteger(form.minutes_before) ?? Number.NaN },
    ...(maxQuantity == null ? {} : { max_quantity_per_order: maxQuantity }),
  }
}

const ERROR_KEYS: Record<string, string> = {
  [SERVICE_FORMAT_ERROR_MESSAGES.overlapping]: 'service_formats.errors.overlapping',
  [SERVICE_FORMAT_ERROR_MESSAGES.menuListMissing]: 'service_formats.errors.menu_list_missing',
  [SERVICE_FORMAT_ERROR_MESSAGES.menuListInUse]: 'service_formats.errors.menu_list_in_use',
  [SERVICE_FORMAT_ERROR_MESSAGES.inUse]: 'service_formats.errors.in_use',
  [SERVICE_FORMAT_ERROR_MESSAGES.tooMany]: 'service_formats.errors.too_many',
  [SERVICE_FORMAT_ERROR_MESSAGES.invalidCombination]: 'service_formats.errors.invalid_combination',
}

/** Callable のエラーを表示文言のキーに変える。知らないエラーは fallbackKey */
export const serviceFormatErrorKey = (error: unknown, fallbackKey: string): string => {
  if (error instanceof FirebaseError) {
    return ERROR_KEYS[error.message] ?? fallbackKey
  }
  return fallbackKey
}
