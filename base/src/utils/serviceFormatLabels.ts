import type { PartnerServiceFormat, ServiceFormatType } from '@shokujii/common/schemas/PartnerServiceFormat.js'

type TranslateFn = (key: string, params?: unknown[]) => string

/** 業態の曜日（例: 月・火・水） */
export const serviceFormatWeekdaysLabel = (format: Pick<PartnerServiceFormat, 'weekdays'>, t: TranslateFn): string =>
  format.weekdays.map((day) => t(`day_of_week_short[${day}]`)).join('・')

/** 業態の時間帯（例: 11:00〜14:00） */
export const serviceFormatTimeRangeLabel = (
  format: Pick<PartnerServiceFormat, 'time_start' | 'time_end'>,
  t: TranslateFn,
): string => t('service_format.time_range', [format.time_start, format.time_end])

/** 業態の注文期限（例: 1日前 23:45 締切、受け取りの 60 分前締切）。15 §4.3.3 */
export const serviceFormatDeadlineLabel = (
  format: Pick<PartnerServiceFormat, 'service_format' | 'order_deadline'>,
  t: TranslateFn,
): string => {
  const deadline = format.order_deadline
  if (deadline.kind === 'days_before') {
    return deadline.days_before === 0
      ? t('service_format.deadline_same_day', [deadline.time])
      : t('service_format.deadline_days_before', [deadline.days_before, deadline.time])
  }
  return format.service_format === 'takeout'
    ? t('service_format.deadline_minutes_before_pickup', [deadline.minutes_before])
    : t('service_format.deadline_minutes_before_start', [deadline.minutes_before])
}

/**
 * イベントの業態の種別（運営画面の表示用。15 §5.4）。
 * 業態のないイベントはデリバリー。業態の読み込み中・業態が見つからない（削除済み）ときは null
 */
export const resolveEventServiceFormatType = (
  event: { shop_id: string; service_format_id?: string },
  formatsByShopId: ReadonlyMap<string, readonly PartnerServiceFormat[]> | null,
): ServiceFormatType | null => {
  const formatId = event.service_format_id
  if (formatId == null) {
    return 'delivery'
  }
  return formatsByShopId?.get(event.shop_id)?.find((format) => format.id === formatId)?.service_format ?? null
}
