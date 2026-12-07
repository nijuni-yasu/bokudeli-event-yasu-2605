import type { ServiceFormatType } from '../schemas/PartnerServiceFormat.js'

/** 重複検査に必要な項目だけ */
export type ServiceFormatSlot = {
  service_format_id: string
  service_format: ServiceFormatType
  weekdays: number[]
  time_start: string
  time_end: string
}

/** `HH:mm` を 0 時からの分に変える */
export const serviceFormatTimeToMinutes = (time: string): number => {
  const [hours, minutes] = time.split(':').map(Number)
  return (hours ?? 0) * 60 + (minutes ?? 0)
}

/**
 * 同じ種別で、曜日が 1 つ以上重なり、時間帯が重なるか。
 * 時間帯は半開区間 `[time_start, time_end)`。端が同じ時刻で接するだけなら重ならない（03 §4.2.3・§5.6）
 */
export const isServiceFormatOverlapping = (a: ServiceFormatSlot, b: ServiceFormatSlot): boolean => {
  if (a.service_format !== b.service_format) {
    return false
  }
  if (!a.weekdays.some((day) => b.weekdays.includes(day))) {
    return false
  }
  const aStart = serviceFormatTimeToMinutes(a.time_start)
  const aEnd = serviceFormatTimeToMinutes(a.time_end)
  const bStart = serviceFormatTimeToMinutes(b.time_start)
  const bEnd = serviceFormatTimeToMinutes(b.time_end)
  return aStart < bEnd && bStart < aEnd
}

/** 同じ店舗の既存業態のうち、target と重なる最初のもの。自分自身（同じ ID）は除く */
export const findOverlappingServiceFormat = <T extends ServiceFormatSlot>(
  target: ServiceFormatSlot,
  existing: T[],
): T | undefined =>
  existing.find(
    (format) => format.service_format_id !== target.service_format_id && isServiceFormatOverlapping(target, format),
  )
