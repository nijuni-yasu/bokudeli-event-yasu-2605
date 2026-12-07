import { HttpsError } from 'firebase-functions/https'
import type { Transaction } from 'firebase-admin/firestore'
import {
  exceedsMaxQuantityPerOrder,
  maxQuantityPerOrderMessage,
  resolveEventServiceFormatId,
} from '@shokujii/common/utils/serviceFormatEvent.js'
import type { ServiceFormatType } from '@shokujii/common/schemas/PartnerServiceFormat.js'
import { isPartnerSuppliedItem } from '@shokujii/common/utils/eventItemType.js'
import type { EventItemTypeType } from '@shokujii/common/schemas/EventItemType.js'
import { Partner } from '../stores/partner.js'

type EventServiceFormatRef = { partner_id: string; shop_id: string; service_format_id?: ServiceFormatType }

/**
 * イベントの業態の「1 注文あたりの最大個数」（#2564）。上限なし・業態が見つからないときは null。
 * 業態のない既存イベントはデリバリー業態の値を使う（15 §4.8）
 */
export async function getEventMaxQuantityPerOrder(
  event: EventServiceFormatRef,
  transaction: Transaction,
): Promise<number | null> {
  const format = await new Partner(event.partner_id).getServiceFormat(
    event.shop_id,
    resolveEventServiceFormatId(event),
    transaction,
  )
  return format?.max_quantity_per_order ?? null
}

/** お店が出すメニューの個数が最大個数を超えていれば failed-precondition */
export function assertWithinMaxQuantityPerOrder(max: number | null, count: number): void {
  if (max != null && exceedsMaxQuantityPerOrder(max, count)) {
    throw new HttpsError('failed-precondition', maxQuantityPerOrderMessage(max))
  }
}

/**
 * 確定・決済する注文が業態の最大個数を超えていれば failed-precondition（#2564）。
 * 数えるのはお店が出すメニューだけ。カート追加後に上限が下がることがあるため、確定と Stripe の決済開始の両方で呼ぶ
 */
export async function assertOrdersWithinServiceFormatMaxQuantity(
  event: EventServiceFormatRef,
  orders: { item_type?: EventItemTypeType }[],
  transaction: Transaction,
): Promise<void> {
  assertWithinMaxQuantityPerOrder(
    await getEventMaxQuantityPerOrder(event, transaction),
    orders.filter((order) => isPartnerSuppliedItem(order.item_type)).length,
  )
}
