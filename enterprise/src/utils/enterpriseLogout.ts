import { getAuth, type User } from 'firebase/auth'
import { logEnterpriseLogout } from '@/apis/enterprise'
import { setEnterpriseAuthTenantId } from '@/utils/enterpriseAuth'

/**
 * 並行ナビゲーション等で auth.tenantId が外れていても、マルチテナント従業員の signOut が
 * 不完全にならないよう、signOut 前にユーザーの tenantId を auth へ戻す（#2348）。
 */
function ensureAuthTenantIdBeforeSignOut(user: User): void {
  if (user.tenantId != null && user.tenantId !== '') {
    setEnterpriseAuthTenantId(user.tenantId)
  }
}

export async function performEnterpriseLogout(action: 'logout' | 'session_timeout'): Promise<void> {
  const auth = getAuth()
  const user = auth.currentUser
  if (user != null) {
    ensureAuthTenantIdBeforeSignOut(user)
    try {
      const tokenResult = await user.getIdTokenResult()
      const rawEnterpriseId = tokenResult.claims.enterprise_id
      const enterpriseId = typeof rawEnterpriseId === 'string' ? rawEnterpriseId : undefined
      if (enterpriseId != null) {
        try {
          await logEnterpriseLogout({ enterprise_id: enterpriseId, action })
        } catch {
          // 監査ログ失敗時は握りつぶしてログアウトを継続
        }
      }
    } catch {
      // token 取得失敗時も signOut を継続（監査ログはベストエフォート）
    }
  }
  await auth.signOut()
}
