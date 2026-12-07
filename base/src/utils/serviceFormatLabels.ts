import type { PartnerServiceFormat } from '@shokujii/common/schemas/PartnerServiceFormat.js'
import { convertToTimeString } from '@shokujii/common/utils/datetime.js'
import { getShopDeadlineRule, getShopWeeklyHours } from '@shokujii/common/utils/shopProfile.js'
import { getServiceFormatPartsOnDay } from '@shokujii/common/utils/serviceFormatEvent.js'

type TranslateFn = (key: string, params?: unknown[]) => string

/** 開催日の部（例: 第1部 11:00〜14:00 / 第2部 17:00〜22:00）。営業しない曜日は null */
export const serviceFormatPartsOnDayLabel = (
  format: Pick<PartnerServiceFormat, 'hours'>,
  eventStartMillis: number,
  t: TranslateFn,
): string | null => {
  const parts = getServiceFormatPartsOnDay(format, eventStartMillis)
  if (parts.length === 0) {
    return null
  }
  return parts
    .map((part, index) =>
      t('service_format.part_range', [
        t(`service_format.parts[${index}]`),
        convertToTimeString(part.start),
        convertToTimeString(part.end),
      ]),
    )
    .join(' / ')
}

/** 業態の注文期限（例: 1日前 23:45 締切、当日 開始の 3 時間前締切）。当日の解釈は店舗の注文期限と同じ */
export const serviceFormatDeadlineLabel = (
  format: Pick<PartnerServiceFormat, 'order_deadline'>,
  t: TranslateFn,
): string => {
  const rule = getShopDeadlineRule({ shop_deadline_datetime: format.order_deadline })
  if (rule.kind === 'days_before') {
    return t('service_format.deadline_days_before', [rule.days, rule.time])
  }
  return rule.minutes === 0
    ? t('service_format.deadline_same_day_hours', [rule.hours])
    : t('service_format.deadline_same_day', [rule.hours, rule.minutes])
}

/** 曜日ごとの営業時間（月曜はじまり。営業しない曜日は ranges が空） */
export const serviceFormatWeeklyHours = (
  format: Pick<PartnerServiceFormat, 'hours'>,
): ReturnType<typeof getShopWeeklyHours> => getShopWeeklyHours({ shop_time: format.hours })
