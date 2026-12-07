import { onCall, HttpsError, type CallableRequest } from 'firebase-functions/https'
import { getFirestore, Timestamp } from 'firebase-admin/firestore'
import {
  AddToCartRequest,
  RemoveFromCartRequest,
  ConfirmOrderRequest,
  ConfirmOrderResponse,
} from '@shokujii/common/apis/order.js'
import { formatYearMonth } from '@shokujii/common/utils/datetime.js'
import type { EnterpriseSubsidySettingsType } from '@shokujii/common/schemas/EnterpriseSubsidySettings.js'
import { EventMember } from '@shokujii/common/schemas/EventMemberOrder.js'
import {
  computePaymentCommunityBillOffAmount,
  computeTotalPayment,
  isPaymentCommunityBillOffAmountConsistent,
} from '@shokujii/common/utils/paymentCommunityBillOffAmount.js'
import { findSoldOutMenuIds, SOLD_OUT_MENU_ERROR_MESSAGE } from '@shokujii/common/utils/assertEventMenusOrderable.js'
import { NO_ORDER_PARTICIPATION_MENU_ID } from '@shokujii/common/schemas/EventItemType.js'
import { isPartnerSuppliedItem } from '@shokujii/common/utils/eventItemType.js'
import { resolveEventMenuCartOrder } from '@shokujii/common/utils/menuOption.js'
import {
  NO_ORDER_PARTICIPATION_BLOCKED_PARTNER_IN_CART_MESSAGE,
  NO_ORDER_PARTICIPATION_BLOCKED_PARTNER_ORDERED_MESSAGE,
  NO_ORDER_PARTICIPATION_BLOCKED_PARTNER_PROCESSING_MESSAGE,
} from '@shokujii/common/utils/noOrderParticipationMessages.js'
import { assertMenuLimitsForCartAdd, assertMenuLimitsForConfirm } from './utils/menuLimitValidation.js'
import { writeAuditLog } from './utils/auditLog.js'
import {
  createOrder,
  deleteOrder,
  getOrder,
  getOrdersByIds,
  getOrdersInCart,
  getMemberOrders,
  getMember,
  saveMember,
  saveOrder,
} from './stores/memberOrder.js'
import { getEventInCommunity } from './stores/event.js'
import { createModuleLogger } from './utils/logger.js'
import { assertWithinMaxQuantityPerOrder, getEventMaxQuantityPerOrder } from './utils/serviceFormatOrderLimit.js'
import { applyOrderConfirmedSideEffects } from './orderConfirmedSideEffects.js'
import { applyAttemptToConfirmedResponse, planFormConfirmation } from './utils/formConfirm.js'
import { parseOptionalFormSubmission } from './utils/formAccess.js'
import {
  deleteOrderedNoOrderParticipation,
  findOrderedNoOrderParticipationIdsToDelete,
} from './utils/deleteOrderedNoOrderParticipation.js'
import { inCartNoOrderIdsToReplace } from './utils/replaceInCartNoOrderParticipation.js'
import {
  addEnterpriseSubsidyMenusToCart,
  assertActiveEnterpriseMember,
  assertEnterpriseEventPaymentAllowed,
  finalizeEnterpriseSubsidyZeroPaymentOrder,
  getEventEnterpriseId,
  loadEnterpriseMemberForSubsidy,
  loadResolvedSubsidySettings,
  writeEnterpriseSubsidyRecalculatedAudit,
} from './utils/enterpriseSubsidyOrders.js'

const logger = createModuleLogger('memberOrders')
const db = getFirestore()

export const addToCart = onCall<AddToCartRequest, Promise<void>>(async (request) => {
  const uid = request.auth?.uid
  if (uid == null) {
    throw new HttpsError('unauthenticated', '認証が必要です')
  }

  const { community_id, event_id, menus } = request.data

  if (!community_id || !event_id || !Array.isArray(menus) || menus.length === 0) {
    throw new HttpsError('invalid-argument', '必須パラメータが不足しています')
  }

  const usageExceededDetails = await db.runTransaction(async (transaction) => {
    const eventData = await getEventInCommunity(community_id, event_id, transaction)
    if (eventData == null) {
      throw new HttpsError('not-found', 'イベントが見つかりません')
    }

    assertEnterpriseEventPaymentAllowed(eventData)
    const enterpriseId = getEventEnterpriseId(eventData)
    const enterpriseMember = await assertActiveEnterpriseMember(enterpriseId, request.auth, transaction)

    if (eventData.isCanceled()) {
      throw new HttpsError('failed-precondition', 'イベントがキャンセルされたため、カートに追加できません')
    }

    const now = Timestamp.now().toMillis()
    if (eventData.event_deadline_datetime < now) {
      throw new HttpsError('failed-precondition', '注文期限を過ぎています')
    }

    if (eventData.members.length >= eventData.event_max_people) {
      throw new HttpsError('failed-precondition', '定員に達しています')
    }

    const eventMenus = await eventData.getMenus(transaction)
    for (const menu of menus) {
      const eventMenu = eventMenus.find((m) => m.id === menu.menu_id)
      if (eventMenu == null || !eventMenu.is_selected) {
        throw new HttpsError('failed-precondition', `メニューが選択されていません: ${menu.menu_id}`)
      }
      if (eventMenu.is_sold_out) {
        throw new HttpsError('failed-precondition', SOLD_OUT_MENU_ERROR_MESSAGE)
      }
    }

    await assertMenuLimitsForCartAdd({
      eventId: event_id,
      eventMenus,
      menus,
      transaction,
    })
    const maxQuantityPerOrder = await getEventMaxQuantityPerOrder(eventData, transaction)

    const existingMember = await getMember(community_id, event_id, uid, transaction)

    const addingNoOrder = menus.some((m) => m.menu_id === NO_ORDER_PARTICIPATION_MENU_ID)
    const addingPartnerMenu = menus.some((m) => {
      const eventMenu = eventMenus.find((em) => em.id === m.menu_id)
      return eventMenu != null && isPartnerSuppliedItem(eventMenu.item_type)
    })

    let resolvedSubsidySettings: EnterpriseSubsidySettingsType | undefined
    if (eventData.event_payment === 'enterprise_subsidy' && addingPartnerMenu) {
      if (enterpriseId == null || enterpriseMember == null) {
        throw new HttpsError('failed-precondition', 'enterprise_id is required for enterprise_subsidy')
      }
      const eventMonth = formatYearMonth(eventData.event_start_datetime)
      resolvedSubsidySettings = await loadResolvedSubsidySettings(enterpriseId, eventMonth, transaction)
    }

    const existingCartOrders = await getOrdersInCart(community_id, event_id, uid, transaction)

    // 業態の 1 注文あたりの最大個数（#2564）。カートに入っている分と今回足す分の、お店が出すメニューの合計
    const addingPartnerCount = menus.reduce((sum, menu) => {
      const eventMenu = eventMenus.find((em) => em.id === menu.menu_id)
      return eventMenu != null && isPartnerSuppliedItem(eventMenu.item_type) ? sum + menu.count : sum
    }, 0)
    if (addingPartnerCount > 0) {
      const inCartPartnerCount = existingCartOrders.filter((order) => isPartnerSuppliedItem(order.item_type)).length
      assertWithinMaxQuantityPerOrder(maxQuantityPerOrder, inCartPartnerCount + addingPartnerCount)
    }

    const noOrderLines = menus.filter((menu) => menu.menu_id === NO_ORDER_PARTICIPATION_MENU_ID)
    if (noOrderLines.length > 1 || noOrderLines.some((menu) => !Number.isInteger(menu.count) || menu.count !== 1)) {
      throw new HttpsError('failed-precondition', '注文なし参加は数量1のみ指定できます')
    }

    const hasExistingPartnerInCart = existingCartOrders.some((o) => isPartnerSuppliedItem(o.item_type))
    const replacedNoOrderIds = inCartNoOrderIdsToReplace(menus, eventMenus, existingCartOrders)

    if (addingNoOrder && hasExistingPartnerInCart) {
      throw new HttpsError('failed-precondition', NO_ORDER_PARTICIPATION_BLOCKED_PARTNER_IN_CART_MESSAGE)
    }
    if (addingNoOrder && addingPartnerMenu) {
      throw new HttpsError('failed-precondition', NO_ORDER_PARTICIPATION_BLOCKED_PARTNER_IN_CART_MESSAGE)
    }

    const deleteReplacedNoOrders = async () => {
      for (const orderId of replacedNoOrderIds) {
        await deleteOrder(community_id, event_id, uid, orderId, transaction)
      }
    }

    if (addingNoOrder) {
      const memberOrders = await getMemberOrders(community_id, event_id, uid, transaction)
      const hasPartnerOrderProcessing = memberOrders.some(
        (order) => isPartnerSuppliedItem(order.item_type) && order.status === 'processing',
      )
      if (hasPartnerOrderProcessing) {
        throw new HttpsError('failed-precondition', NO_ORDER_PARTICIPATION_BLOCKED_PARTNER_PROCESSING_MESSAGE)
      }
      const hasPartnerOrderOrdered = memberOrders.some(
        (order) => isPartnerSuppliedItem(order.item_type) && order.status === 'ordered',
      )
      if (hasPartnerOrderOrdered) {
        throw new HttpsError('failed-precondition', NO_ORDER_PARTICIPATION_BLOCKED_PARTNER_ORDERED_MESSAGE)
      }
      const existingNoOrders = memberOrders.filter(
        (o) => o.menu_id === NO_ORDER_PARTICIPATION_MENU_ID && (o.status === 'in_cart' || o.status === 'ordered'),
      )
      if (existingNoOrders.some((o) => o.status === 'in_cart')) {
        return null
      }
      if (existingNoOrders.length > 0) {
        throw new HttpsError('failed-precondition', '注文なし参加は既に追加されています')
      }
    }

    if (existingMember == null) {
      const member = new EventMember(uid, {
        user_id: uid,
        event_id,
        community_id,
        enterprise_id: enterpriseId ?? null,
      })
      await saveMember(community_id, event_id, member, transaction)
    } else if (enterpriseId != null && existingMember.enterprise_id == null) {
      existingMember.enterprise_id = enterpriseId
      await saveMember(community_id, event_id, existingMember, transaction)
    }

    const isEnterpriseSubsidyOnlyPartnerMenus = eventData.event_payment === 'enterprise_subsidy' && !addingNoOrder

    if (isEnterpriseSubsidyOnlyPartnerMenus) {
      if (resolvedSubsidySettings == null || enterpriseId == null || enterpriseMember == null) {
        throw new HttpsError(
          'failed-precondition',
          'enterprise_id and resolved subsidy settings are required for enterprise_subsidy',
        )
      }
      const subsidyResult = await addEnterpriseSubsidyMenusToCart({
        communityId: community_id,
        eventId: event_id,
        userId: uid,
        enterpriseId,
        event: eventData,
        settings: resolvedSubsidySettings,
        menus,
        eventMenus,
        transaction,
        enterpriseMember,
        existingInCart: existingCartOrders.filter((order) => order.menu_id !== NO_ORDER_PARTICIPATION_MENU_ID),
      })
      await deleteReplacedNoOrders()
      return subsidyResult
    }

    await deleteReplacedNoOrders()

    for (const menu of menus) {
      const masterMenu = eventMenus.find((m) => m.id === menu.menu_id)
      if (masterMenu == null) {
        throw new HttpsError('failed-precondition', `メニューが見つかりません: ${menu.menu_id}`)
      }

      const resolved = resolveEventMenuCartOrder({
        eventMenu: masterMenu,
        selectedItems: menu.selected_items,
        presentedMenuPrice: menu.presented_menu_price,
      })
      if (!resolved.ok) {
        throw new HttpsError(resolved.httpsCode, resolved.reason)
      }

      const discount = isPartnerSuppliedItem(masterMenu.item_type)
        ? computePaymentCommunityBillOffAmount(
            eventData.event_payment,
            eventData.community_bill_settings,
            resolved.menu_price,
          )
        : undefined
      for (let i = 0; i < menu.count; i++) {
        await createOrder(
          community_id,
          event_id,
          uid,
          {
            user_id: uid,
            event_id,
            community_id,
            status: 'in_cart',
            menu_id: masterMenu.id,
            menu_name: masterMenu.menu_name,
            menu_price: resolved.menu_price,
            item_type: masterMenu.item_type,
            enterprise_id: enterpriseId ?? null,
            ...(resolved.selected_options.length > 0 ? { selected_options: resolved.selected_options } : {}),
            ...(discount !== undefined ? { pay_community_bill_off_amount: discount } : {}),
          },
          transaction,
        )
      }
    }

    return null
  })

  if (usageExceededDetails != null) {
    await writeAuditLog({
      enterpriseId: usageExceededDetails.enterpriseId,
      userId: uid,
      action: 'monthly_usage_exceeded',
      targetType: 'order_session',
      details: {
        event_id,
        year_month: usageExceededDetails.eventMonth,
        requested_amount: usageExceededDetails.requestedTotal,
        granted_amount: usageExceededDetails.grantedTotal,
        unfilled_count: usageExceededDetails.unfilledCount,
      },
    })
  }

  logger.info('カートに追加', {
    eventId: event_id,
    communityId: community_id,
    userId: uid,
    menuCount: menus.reduce((sum, m) => sum + m.count, 0),
  })
})

export const removeFromCart = onCall<RemoveFromCartRequest, Promise<void>>(async (request) => {
  const uid = request.auth?.uid
  if (uid == null) {
    throw new HttpsError('unauthenticated', '認証が必要です')
  }

  const { community_id, event_id, order_id } = request.data

  if (!community_id || !event_id || !order_id) {
    throw new HttpsError('invalid-argument', '必須パラメータが不足しています')
  }

  const order = await getOrder(community_id, event_id, uid, order_id)
  if (order == null) {
    throw new HttpsError('not-found', '注文が見つかりません')
  }

  if (order.user_id !== uid) {
    throw new HttpsError('permission-denied', 'この注文にアクセスできません')
  }

  if (order.status !== 'in_cart') {
    throw new HttpsError('failed-precondition', 'カート内の注文のみ削除できます')
  }

  await deleteOrder(community_id, event_id, uid, order_id)

  logger.info('カートから削除', {
    eventId: event_id,
    communityId: community_id,
    userId: uid,
    orderId: order_id,
  })
})

export async function confirmOrderHandler(
  request: Pick<CallableRequest<ConfirmOrderRequest>, 'auth' | 'data'>,
): Promise<ConfirmOrderResponse> {
  const uid = request.auth?.uid
  if (uid == null) {
    throw new HttpsError('unauthenticated', '認証が必要です')
  }

  const { community_id, event_id, order_ids, form_attempt_id } = request.data

  if (!community_id || !event_id || !Array.isArray(order_ids) || order_ids.length === 0) {
    throw new HttpsError('invalid-argument', '必須パラメータが不足しています')
  }
  const formSubmission = parseOptionalFormSubmission(request.data.form_submission)

  const enterpriseOrderCreateLog = await db.runTransaction(async (transaction) => {
    const eventData = await getEventInCommunity(community_id, event_id, transaction)
    if (eventData == null) {
      throw new HttpsError('not-found', 'イベントが見つかりません')
    }

    assertEnterpriseEventPaymentAllowed(eventData)
    const enterpriseId = getEventEnterpriseId(eventData)
    await assertActiveEnterpriseMember(enterpriseId, request.auth, transaction)

    if (eventData.isCanceled()) {
      throw new HttpsError('failed-precondition', 'イベントがキャンセルされたため、注文を確定できません')
    }

    const now = Timestamp.now().toMillis()
    if (eventData.event_deadline_datetime < now) {
      throw new HttpsError('failed-precondition', '注文期限を過ぎています')
    }

    if (eventData.members.length >= eventData.event_max_people) {
      throw new HttpsError('failed-precondition', '定員に達しています')
    }

    const orders = await getOrdersByIds(community_id, event_id, uid, order_ids, transaction)

    if (orders.length !== order_ids.length) {
      throw new HttpsError('not-found', '一部の注文が見つかりません')
    }

    for (const order of orders) {
      if (order.user_id !== uid) {
        throw new HttpsError('permission-denied', 'この注文にアクセスできません')
      }
      if (order.status !== 'in_cart') {
        throw new HttpsError('failed-precondition', 'カート内の注文のみ確定できます')
      }
    }

    const eventMenus = await eventData.getMenus(transaction)
    const soldOutMenuIds = findSoldOutMenuIds(
      eventMenus,
      orders.map((order) => order.menu_id),
    )
    if (soldOutMenuIds.length > 0) {
      throw new HttpsError('failed-precondition', SOLD_OUT_MENU_ERROR_MESSAGE)
    }

    await assertMenuLimitsForConfirm({
      eventId: event_id,
      eventMenus,
      orders,
      transaction,
    })
    assertWithinMaxQuantityPerOrder(
      await getEventMaxQuantityPerOrder(eventData, transaction),
      orders.filter((order) => isPartnerSuppliedItem(order.item_type)).length,
    )

    const noOrderIdsToDelete = await findOrderedNoOrderParticipationIdsToDelete(
      community_id,
      event_id,
      uid,
      orders,
      transaction,
    )

    if (eventData.event_payment === 'enterprise_subsidy') {
      const allOrganizerOnly = orders.every((o) => !isPartnerSuppliedItem(o.item_type))
      if (!allOrganizerOnly) {
        if (enterpriseId == null) {
          throw new HttpsError('failed-precondition', 'enterprise_id is required for enterprise_subsidy')
        }
        const entMember = await loadEnterpriseMemberForSubsidy(enterpriseId, uid, transaction)
        if (entMember == null) {
          throw new HttpsError('failed-precondition', '企業メンバー情報が見つかりません')
        }
        const orderedAt = Timestamp.now().toMillis()
        const finalized = await finalizeEnterpriseSubsidyZeroPaymentOrder({
          enterpriseId,
          userId: uid,
          communityId: community_id,
          eventId: event_id,
          event: eventData,
          orders,
          orderIds: order_ids,
          member: entMember,
          transaction,
          orderedAt,
        })
        if (!finalized.recalculated) {
          await deleteOrderedNoOrderParticipation(community_id, event_id, uid, noOrderIdsToDelete, transaction)
        }
        return finalized
      }
    }

    for (const order of orders) {
      if (
        isPartnerSuppliedItem(order.item_type) &&
        !isPaymentCommunityBillOffAmountConsistent(eventData.event_payment, eventData.community_bill_settings, order)
      ) {
        throw new HttpsError('failed-precondition', '割引金額が一致しません')
      }
    }

    const totalPayment = computeTotalPayment(orders, eventData.event_payment, eventData.community_bill_settings)
    if (totalPayment < 0) {
      throw new HttpsError('internal', '支払額が負になっています')
    }
    if (eventData.event_payment === 'user_advance' && totalPayment !== 0) {
      throw new HttpsError('failed-precondition', '支払額がある注文は Stripe Checkout で決済してください')
    }
    if (eventData.event_payment === 'community_bill' && totalPayment > 0) {
      throw new HttpsError('failed-precondition', '差額のある割引参加は Stripe Checkout で決済してください')
    }

    const formPlan = await planFormConfirmation({
      event: eventData,
      userId: uid,
      attemptId: form_attempt_id,
      submission: formSubmission,
      transaction,
    })
    if (formPlan.kind === 'apply') {
      await applyAttemptToConfirmedResponse({
        event: eventData,
        userId: uid,
        attempt: formPlan.attempt,
        transaction,
        existing: formPlan.existing,
      })
    }

    const orderedAt = Timestamp.now().toMillis()
    for (const order of orders) {
      order.status = 'ordered'
      order.ordered_at = orderedAt
      saveOrder(community_id, event_id, uid, order, transaction)
    }
    await deleteOrderedNoOrderParticipation(community_id, event_id, uid, noOrderIdsToDelete, transaction)
    return null
  })

  if (enterpriseOrderCreateLog?.recalculated) {
    if (enterpriseOrderCreateLog.recalculatedAudit != null) {
      await writeEnterpriseSubsidyRecalculatedAudit(enterpriseOrderCreateLog.recalculatedAudit)
    }
    return { subsidy_recalculated: true }
  }

  if (enterpriseOrderCreateLog != null) {
    await writeAuditLog({
      enterpriseId: enterpriseOrderCreateLog.enterpriseId,
      userId: uid,
      action: 'order_create',
      targetType: 'order_session',
      details: {
        order_ids,
        total_payment: 0,
        pay_enterprise_subsidy_amount: enterpriseOrderCreateLog.subsidyTotal,
      },
    })
  }

  const eventForSideEffects = await getEventInCommunity(community_id, event_id)
  if (eventForSideEffects != null) {
    await applyOrderConfirmedSideEffects({ event: eventForSideEffects, userId: uid })
  } else {
    logger.warn('Skipping side effects: event not found', {
      eventId: event_id,
      userId: uid,
    })
  }

  logger.info('注文確定', {
    eventId: event_id,
    communityId: community_id,
    userId: uid,
    orderCount: order_ids.length,
  })

  return {}
}

export const confirmOrder = onCall({ secrets: ['SENDGRID_API_KEY'] }, confirmOrderHandler)
