import type { UserCredential } from 'firebase/auth'
import type { LocationQuery, RouteLocationRaw } from 'vue-router'
import {
  isPopupCancelledError,
  signInByProviderService,
  type ProviderIdType,
} from '@shokujii/base/utils/providerService'
import { signInWithPendingProviderLink } from '@shokujii/base/utils/redirect'
import { resolveAuthErrorNavigation, resolveAuthSuccessNavigation } from '@/router/authReturnNavigation'

export type SnsAuthEntryPath = '/login' | '/register'

export type SnsAuthEntryResult =
  | { status: 'cancelled' }
  | { status: 'completed'; navigation: RouteLocationRaw | undefined }

/**
 * /login・/register の SNS ボタンから認証する（#1965）。
 *
 * - ポップアップで認証し、ブロックされたときだけリダイレクトでやり直す（providerService）
 * - 利用者がポップアップを閉じたときは `cancelled` を返す（リダイレクトには切り替えない）
 * - 成功・失敗の後処理は、リダイレクト復帰時（router/index.ts）と同じ関数で行い、遷移先を返す
 *
 * ポップアップがブロックされないよう、呼び出し側はボタン押下から本関数まで await を挟まないこと。
 */
export const startSnsAuthEntry = async (
  path: SnsAuthEntryPath,
  query: LocationQuery,
  providerId: ProviderIdType,
): Promise<SnsAuthEntryResult> => {
  const route = { path, query }
  let userCredential: UserCredential
  try {
    userCredential = await signInWithPendingProviderLink(() => signInByProviderService(providerId))
  } catch (err: unknown) {
    if (isPopupCancelledError(err)) {
      return { status: 'cancelled' }
    }
    return { status: 'completed', navigation: await resolveAuthErrorNavigation(route, err, null) }
  }
  // ポップアップ認証は画面遷移を伴わないため、history.state 由来の新規ユーザーフラグは無い
  return { status: 'completed', navigation: await resolveAuthSuccessNavigation(route, userCredential, false) }
}
