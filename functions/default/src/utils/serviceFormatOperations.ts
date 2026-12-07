import { HttpsError } from 'firebase-functions/https'
import { getFirestore } from 'firebase-admin/firestore'
import { DateTime } from 'luxon'
import {
  DeleteServiceFormatRequestSchema,
  SERVICE_FORMAT_ERROR_MESSAGES,
  UpsertServiceFormatRequestSchema,
} from '@shokujii/common/apis/serviceFormat.js'
import {
  PartnerServiceFormat,
  SERVICE_FORMATS_PER_SHOP_MAX,
  findServiceFormatCombinationError,
} from '@shokujii/common/schemas/PartnerServiceFormat.js'
import { findOverlappingServiceFormat } from '@shokujii/common/utils/serviceFormat.js'
import { Partner } from '../stores/partner.js'
import { getUnfinishedEventsUsingServiceFormat } from '../stores/event.js'

type PartnerRequest = { auth?: { uid: string }; data: unknown }

function authenticatedPartner(request: PartnerRequest): Partner {
  const uid = request.auth?.uid
  if (uid == null) throw new HttpsError('unauthenticated', '認証が必要です')
  // 保存先をリクエストから受け取らず、認証した店舗に固定する
  return new Partner(uid)
}

/**
 * 業態の作成・更新（03 §5.5・§5.6）
 * - 同じ店舗・同じ種別で曜日と時間帯（半開区間）が重なれば failed-precondition
 * - メニューリストは同じ partner のものだけ（認証した partner の menu_lists を読む）
 * - 期限の種類・配達主体が種別に合わなければ invalid-argument
 * - 未終了イベントが使っている業態は、種別を変えたり、イベントが選んだメニューリストを外したりできない
 */
export async function upsertServiceFormatHandler(request: PartnerRequest): Promise<void> {
  const partner = authenticatedPartner(request)
  const parsed = UpsertServiceFormatRequestSchema.safeParse(request.data)
  if (!parsed.success) throw new HttpsError('invalid-argument', '業態の入力が正しくありません')
  const { shop_id: shopId, service_format_id: serviceFormatId, create, ...content } = parsed.data
  if (findServiceFormatCombinationError(content) != null) {
    throw new HttpsError('invalid-argument', SERVICE_FORMAT_ERROR_MESSAGES.invalidCombination)
  }
  const nowMillis = DateTime.now().toMillis()
  await getFirestore().runTransaction(async (transaction) => {
    const shop = await partner.getShop(shopId, transaction)
    if (shop == null) throw new HttpsError('not-found', '店舗が見つかりません')
    const formats = await partner.getServiceFormats(shopId, transaction)
    const existing = formats.find((format) => format.id === serviceFormatId)
    if (create && existing != null) throw new HttpsError('already-exists', '業態は既に存在します')
    if (!create && existing == null) throw new HttpsError('not-found', '業態は削除されています')
    if (create && formats.length >= SERVICE_FORMATS_PER_SHOP_MAX) {
      throw new HttpsError('failed-precondition', SERVICE_FORMAT_ERROR_MESSAGES.tooMany)
    }
    const menuLists = await Promise.all(content.menu_list_ids.map((id) => partner.getMenuList(id, transaction)))
    if (menuLists.some((menuList) => menuList == null)) {
      throw new HttpsError('failed-precondition', SERVICE_FORMAT_ERROR_MESSAGES.menuListMissing)
    }
    if (existing != null) {
      const events = await getUnfinishedEventsUsingServiceFormat(
        partner.id,
        shopId,
        serviceFormatId,
        nowMillis,
        transaction,
      )
      if (events.length > 0 && existing.service_format !== content.service_format) {
        throw new HttpsError('failed-precondition', SERVICE_FORMAT_ERROR_MESSAGES.inUse)
      }
      const removedInUse = events.some(
        (event) => event.menu_list_id != null && !content.menu_list_ids.includes(event.menu_list_id),
      )
      if (removedInUse) throw new HttpsError('failed-precondition', SERVICE_FORMAT_ERROR_MESSAGES.menuListInUse)
    }
    const format = new PartnerServiceFormat(partner.id, shopId, serviceFormatId, {
      ...content,
      // 任意項目（1 注文の最大個数）は既存値を引き継がず、リクエストの値で置き換える
      created_at: existing?.created_at,
    })
    if (!format.isValidForDatabase()) throw new HttpsError('invalid-argument', '業態の入力が正しくありません')
    if (findOverlappingServiceFormat(format, formats) != null) {
      throw new HttpsError('failed-precondition', SERVICE_FORMAT_ERROR_MESSAGES.overlapping)
    }
    partner.saveServiceFormat(format, transaction)
  })
}

/** 業態の削除。未終了イベントが使っていれば failed-precondition */
export async function deleteServiceFormatHandler(request: PartnerRequest): Promise<void> {
  const partner = authenticatedPartner(request)
  const parsed = DeleteServiceFormatRequestSchema.safeParse(request.data)
  if (!parsed.success) throw new HttpsError('invalid-argument', '業態IDが正しくありません')
  const { shop_id: shopId, service_format_id: serviceFormatId } = parsed.data
  const nowMillis = DateTime.now().toMillis()
  await getFirestore().runTransaction(async (transaction) => {
    const format = await partner.getServiceFormat(shopId, serviceFormatId, transaction)
    if (format == null) return
    const events = await getUnfinishedEventsUsingServiceFormat(
      partner.id,
      shopId,
      serviceFormatId,
      nowMillis,
      transaction,
    )
    if (events.length > 0) throw new HttpsError('failed-precondition', SERVICE_FORMAT_ERROR_MESSAGES.inUse)
    partner.deleteServiceFormat(shopId, serviceFormatId, transaction)
  })
}
