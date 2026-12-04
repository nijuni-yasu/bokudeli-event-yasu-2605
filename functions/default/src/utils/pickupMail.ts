import { EVENT_PICKUP_WINDOW_MINUTES } from '@shokujii/common/constants/eventPickup.js'
import { convertToDuration } from '@shokujii/common/utils/datetime.js'
import {
  getEventPickupEndDatetime,
  getEventPickupStartDatetime,
  isEventPickupEndSpecified,
  type EventPickupSource,
} from '@shokujii/common/utils/eventPickup.js'

/**
 * 飲食店向けメールの「配達日時（delivery_date）」の文面。
 * 受取枠は受取時刻の {@link EVENT_PICKUP_WINDOW_MINUTES} 分前〜受取時刻。
 * 主催者が受取時刻を指定したイベントは、お店が勘違いしないよう【主催者指定】を付ける（#1427）。
 */
export function formatPickupDeliveryDateForMail(event: EventPickupSource): string {
  const window = convertToDuration(getEventPickupStartDatetime(event), getEventPickupEndDatetime(event))
  const text = `${window} （※${EVENT_PICKUP_WINDOW_MINUTES}分の配達時間をいただいています）`
  return isEventPickupEndSpecified(event) ? `【主催者指定】${text}` : text
}
