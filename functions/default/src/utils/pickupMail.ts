import { PICKUP_WINDOW_MINUTES } from '@shokujii/common/constants/eventPickup.js'
import { convertToDatetimeWeekdayShort, convertToDuration } from '@shokujii/common/utils/datetime.js'
import type { ServiceFormatType } from '@shokujii/common/schemas/PartnerServiceFormat.js'
import {
  getEventPickupEndDatetime,
  getEventPickupStartDatetime,
  isEventPickupEndSpecified,
  type EventPickupSource,
} from '@shokujii/common/utils/eventPickup.js'

/**
 * 飲食店向けメールの「配達日時（delivery_date）」の文面。
 * 受取枠は受取時刻の {@link PICKUP_WINDOW_MINUTES} 分前〜受取時刻。
 * 主催者が受取時刻を指定したイベントは、お店が勘違いしないよう【主催者指定】を付ける（#1427）。
 */
export function formatPickupDeliveryDateForMail(event: EventPickupSource): string {
  const window = convertToDuration(getEventPickupStartDatetime(event), getEventPickupEndDatetime(event))
  const text = `${window} （※${PICKUP_WINDOW_MINUTES}分の配達時間をいただいています）`
  return isEventPickupEndSpecified(event) ? `【主催者指定】${text}` : text
}

/** メールに渡す業態ごとの差し込み（15 §5.3）。SendGrid テンプレートは業態ごとに複製せず、この変数で出し分ける */
export type ServiceFormatMailFields = {
  /** 業態（デリバリー / テイクアウト / 店内で食事） */
  service_format_label: string
  /** 日時の見出し（配達日時 / 受け取り日時 / 来店日時） */
  delivery_date_label: string
  /** 日時の文面。デリバリーはこれまでと同じ受取枠、テイクアウトは受取時刻、イートインは開始〜終了 */
  delivery_date: string
  /** 主催者メモの見出し（配送メモ / 受け取りについて / お店への相談事項） */
  organizer_memo_label: string
}

const SERVICE_FORMAT_MAIL_LABELS = {
  delivery: {
    service_format_label: 'デリバリー',
    delivery_date_label: '配達日時',
    organizer_memo_label: '配送メモ',
  },
  takeout: {
    service_format_label: 'テイクアウト',
    delivery_date_label: '受け取り日時',
    organizer_memo_label: '受け取りについて',
  },
  eatin: {
    service_format_label: '店内で食事',
    delivery_date_label: '来店日時',
    organizer_memo_label: 'お店への相談事項',
  },
} as const satisfies Record<ServiceFormatType, Omit<ServiceFormatMailFields, 'delivery_date'>>

/** 業態ごとのメールの差し込みを作る。業態のないイベントは delivery を渡す */
export function buildServiceFormatMailFields(
  event: EventPickupSource & { event_end_datetime: number },
  serviceFormat: ServiceFormatType,
): ServiceFormatMailFields {
  const deliveryDates = {
    delivery: () => formatPickupDeliveryDateForMail(event),
    takeout: () => `${convertToDatetimeWeekdayShort(getEventPickupEndDatetime(event))} （※お店での受け取りです）`,
    eatin: () => `${convertToDuration(event.event_start_datetime, event.event_end_datetime)} （※店内でのお食事です）`,
  } as const satisfies Record<ServiceFormatType, () => string>
  return { ...SERVICE_FORMAT_MAIL_LABELS[serviceFormat], delivery_date: deliveryDates[serviceFormat]() }
}
