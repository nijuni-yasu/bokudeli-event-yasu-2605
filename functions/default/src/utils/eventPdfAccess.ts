import { getAuth, type DecodedIdToken } from 'firebase-admin/auth'
import type { Request } from 'firebase-functions/https'
import { getCommunity } from '../stores/community.js'
import { getConfigGlobal } from '../stores/config.js'
import { getEnterpriseById, getEnterpriseMember } from '../stores/enterprise.js'
import { getPathConsistentEventsById, type ShokujiiEvent } from '../stores/event.js'
import { createModuleLogger } from './logger.js'

const logger = createModuleLogger('eventPdfAccess')

/**
 * `Authorization: JWT <ID トークン>` を検証する。ヘッダが無い・検証に失敗したときは null。
 */
export const verifyJwtAuthorization = async (req: Pick<Request, 'headers'>): Promise<DecodedIdToken | null> => {
  const authHeader = req.headers.authorization ?? ''
  if (!authHeader.startsWith('JWT ')) {
    return null
  }
  const idToken = authHeader.slice('JWT '.length)
  if (idToken === '') {
    return null
  }
  try {
    return await getAuth().verifyIdToken(idToken)
  } catch (error) {
    logger.warn('verifyIdToken failed', { error: String(error) })
    return null
  }
}

type EventPdfTarget = {
  community_id: string
  partner_id?: string | null
}

export type EventPdfAccessOptions = {
  /** イベントの店舗（event.partner_id）にも許可するか。名簿は true、チラシは false */
  allowPartner: boolean
}

const getTokenString = (token: DecodedIdToken, key: string): string | undefined => {
  const value: unknown = token[key]
  return typeof value === 'string' && value !== '' ? value : undefined
}

/**
 * enterprise コミュニティのマネージャーが、同じテナントの有効な従業員としてアクセスしているか。
 * Rules の isSameEnterprise と同じく、claims の enterprise_id と Identity Platform の tenant を両方見る。
 */
const isSameEnterpriseActiveMember = async (token: DecodedIdToken, enterpriseId: string): Promise<boolean> => {
  if (getTokenString(token, 'enterprise_id') !== enterpriseId) {
    return false
  }
  const tokenTenantId = token.firebase.tenant
  if (tokenTenantId == null || tokenTenantId === '') {
    return false
  }
  const [enterprise, member] = await Promise.all([
    getEnterpriseById(enterpriseId),
    getEnterpriseMember(enterpriseId, token.uid),
  ])
  if (enterprise == null || enterprise.tenant_id === '' || enterprise.tenant_id !== tokenTenantId) {
    return false
  }
  return member != null && member.is_active
}

/**
 * イベントの PDF（名簿・チラシ）を取得できるか（#2440）。
 *
 * - support: 常に可
 * - イベントの店舗（event.partner_id）: allowPartner のときだけ可
 * - コミュニティのマネージャー: PF コミュニティは可。enterprise コミュニティは同じテナントの有効な従業員に限る
 */
export const canAccessEventPdf = async (
  token: DecodedIdToken,
  event: EventPdfTarget,
  options: EventPdfAccessOptions,
): Promise<boolean> => {
  const uid = token.uid
  const config = await getConfigGlobal()
  if (config?.isSupport(uid) ?? false) {
    return true
  }

  if (options.allowPartner && event.partner_id != null && event.partner_id !== '' && event.partner_id === uid) {
    return true
  }

  const community = await getCommunity(event.community_id)
  if (community == null) {
    return false
  }
  if (!(await community.hasRole(uid, 'manager'))) {
    return false
  }

  const enterpriseId = community.enterprise_id
  if (enterpriseId == null || enterpriseId === '') {
    return true
  }
  return isSameEnterpriseActiveMember(token, enterpriseId)
}

export type EventPdfTargetResolution =
  | { status: 'not-found' }
  | { status: 'forbidden' }
  | { status: 'ok'; event: ShokujiiEvent }

/**
 * PDF の対象イベントを解決し、呼び出しユーザーが取得できるかを判定する。
 * 候補はパスと保存値が一致するイベントだけ（getPathConsistentEventsById）。権限判定と注文取得を同じ実在イベントに結び付ける。
 */
export const resolveEventForPdf = async (
  token: DecodedIdToken,
  eventId: string,
  options: EventPdfAccessOptions,
): Promise<EventPdfTargetResolution> => {
  const candidates = await getPathConsistentEventsById(eventId)
  if (candidates.length === 0) {
    return { status: 'not-found' }
  }
  for (const event of candidates) {
    if (await canAccessEventPdf(token, event, options)) {
      return { status: 'ok', event }
    }
  }
  return { status: 'forbidden' }
}
