import type { ServiceFormatType } from '@shokujii/common/schemas/PartnerServiceFormat.js'
import type { EventPickupSource } from '@shokujii/common/utils/eventPickup.js'
import { resolveEventServiceFormatId } from '@shokujii/common/utils/serviceFormatEvent.js'
import { buildServiceFormatMailFields, type ServiceFormatMailFields } from './pickupMail.js'

/** イベントの業態に応じたメールの差し込み（15 §5.3）。業態のない既存イベントはデリバリー */
export function getServiceFormatMailFields(
  event: { service_format_id?: ServiceFormatType } & EventPickupSource & { event_end_datetime: number },
): ServiceFormatMailFields {
  return buildServiceFormatMailFields(event, resolveEventServiceFormatId(event))
}
