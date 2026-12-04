import { convertToDatetimeWeekdayShort } from '@shokujii/common/utils/datetime.js'
import { isOrganizerDeadlineApplied } from '@shokujii/common/utils/eventShopDeadline.js'

/**
 * 飲食店向けメールの「注文期限（event_deadline_datetime）」の文面。
 * 主催者がお店の期限より早めた場合は【主催者指定】を付け、お店の設定から出した期限も並べる（#1797）。
 * 参加者向けのメールでは使わない（参加者には実際の期限だけを見せる）。
 */
export function formatEventDeadlineForShopMail(event: {
  event_deadline_datetime: number
  event_shop_deadline_datetime?: number
  event_organizer_deadline_datetime?: number
}): string {
  const deadline = convertToDatetimeWeekdayShort(event.event_deadline_datetime)
  const shopDeadline = event.event_shop_deadline_datetime
  if (shopDeadline == null || !isOrganizerDeadlineApplied(event)) {
    return deadline
  }
  return `【主催者指定】${deadline}（お店の設定による注文期限: ${convertToDatetimeWeekdayShort(shopDeadline)}）`
}
