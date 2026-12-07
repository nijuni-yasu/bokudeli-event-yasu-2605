import type { ServiceFormatType } from '@shokujii/common/schemas/PartnerServiceFormat.js'
import { Partner } from '../stores/partner.js'
import { createModuleLogger } from './logger.js'
import { buildServiceFormatMailFields, type ServiceFormatMailFields } from './pickupMail.js'
import type { EventPickupSource } from '@shokujii/common/utils/eventPickup.js'

const logger = createModuleLogger('eventServiceFormat')

type EventServiceFormatSource = { id: string; partner_id: string; shop_id: string; service_format_id?: string }

/**
 * イベントの業態の種類（#2565）。業態のない既存イベントはデリバリー。
 * 業態は使っているイベントがある間は削除できない（#2563）ため、見つからないのはデータ不整合のときだけ。メールを止めないようデリバリーとして扱う
 */
export async function getEventServiceFormatType(event: EventServiceFormatSource): Promise<ServiceFormatType> {
  if (event.service_format_id == null) {
    return 'delivery'
  }
  const format = await new Partner(event.partner_id).getServiceFormat(event.shop_id, event.service_format_id)
  if (format == null) {
    logger.warn('Service format not found. Falling back to delivery', {
      eventId: event.id,
      shopId: event.shop_id,
      serviceFormatId: event.service_format_id,
    })
    return 'delivery'
  }
  return format.service_format
}

/** イベントの業態に応じたメールの差し込み（15 §5.3） */
export async function getServiceFormatMailFields(
  event: EventServiceFormatSource & EventPickupSource & { event_end_datetime: number },
): Promise<ServiceFormatMailFields> {
  return buildServiceFormatMailFields(event, await getEventServiceFormatType(event))
}
