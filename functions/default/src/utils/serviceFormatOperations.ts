import { HttpsError } from 'firebase-functions/https'
import { getFirestore } from 'firebase-admin/firestore'
import { SERVICE_FORMAT_ERROR_MESSAGES, UpsertServiceFormatRequestSchema } from '@shokujii/common/apis/serviceFormat.js'
import { PartnerServiceFormat, getServiceFormatMenuListIds } from '@shokujii/common/schemas/PartnerServiceFormat.js'
import { Partner } from '../stores/partner.js'

type PartnerRequest = { auth?: { uid: string }; data: unknown }

/**
 * 業態の保存（03 §4.2.3・§5.6）。店舗ごとに種類ごとに 1 つで、ドキュメント ID は種類。
 * - 保存先はリクエストから受け取らず、認証した partner の店舗に固定する
 * - メニューリストは同じ partner のものだけ（認証した partner の menu_lists を読む）
 * - 受付の停止や営業時間の変更は既存イベントに影響しないため、イベントの参照は確認しない
 */
export async function upsertServiceFormatHandler(request: PartnerRequest): Promise<void> {
  const uid = request.auth?.uid
  if (uid == null) throw new HttpsError('unauthenticated', '認証が必要です')
  const partner = new Partner(uid)
  const parsed = UpsertServiceFormatRequestSchema.safeParse(request.data)
  if (!parsed.success) throw new HttpsError('invalid-argument', '業態の入力が正しくありません')
  const { shop_id: shopId, service_format_id: serviceFormatId, ...content } = parsed.data
  await getFirestore().runTransaction(async (transaction) => {
    const shop = await partner.getShop(shopId, transaction)
    if (shop == null) throw new HttpsError('not-found', '店舗が見つかりません')
    const existing = await partner.getServiceFormat(shopId, serviceFormatId, transaction)
    const menuLists = await Promise.all(
      getServiceFormatMenuListIds(content).map((id) => partner.getMenuList(id, transaction)),
    )
    if (menuLists.some((menuList) => menuList == null)) {
      throw new HttpsError('failed-precondition', SERVICE_FORMAT_ERROR_MESSAGES.menuListMissing)
    }
    const format = new PartnerServiceFormat(partner.id, shopId, serviceFormatId, {
      ...content,
      // 任意項目（1 注文の最大個数）は既存値を引き継がず、リクエストの値で置き換える
      created_at: existing?.created_at,
    })
    if (!format.isValidForDatabase()) {
      throw new HttpsError('invalid-argument', SERVICE_FORMAT_ERROR_MESSAGES.invalidContent)
    }
    partner.saveServiceFormat(format, transaction)
  })
}
