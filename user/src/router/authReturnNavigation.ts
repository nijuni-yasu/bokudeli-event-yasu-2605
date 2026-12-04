import { FirebaseError } from 'firebase/app'
import { fetchSignInMethodsForEmail, getAdditionalUserInfo, getAuth, type UserCredential } from 'firebase/auth'
import type { LocationQuery, RouteLocationRaw } from 'vue-router'
import { getI18n } from '@shokujii/base/plugins/i18n/index.js'
import { credentialFromError, updateProfileFromProviders } from '@shokujii/base/utils/providerService'
import { recordLastLoginFromCredential } from '@shokujii/base/utils/lastLoginProvider.js'
import { setPendingToast } from '@shokujii/base/utils/pendingToast.js'
import {
  clearPendingLinkRequest,
  getRedirectPath,
  isProviderIdType,
  resolveLinkageCompletedProviderId,
} from '@shokujii/base/utils/redirect'
import {
  rejectNewUserOnLogin,
  alertExistsCredential,
  alertProfileLinkageFailed,
  handleProfileUpdateFailure,
  signOutBestEffort,
} from './authEntryGuards.js'
import { getUnauthenticatedEntry } from './utils'

/**
 * SNS 認証のあとに遷移を決めるための画面情報。
 * リダイレクト復帰時は遷移先（to）、ポップアップ認証時は現在の画面を渡す。
 */
export type AuthReturnRoute = {
  path: string
  query: LocationQuery
}

type AuthReturnTranslate = (key: string, values?: Record<string, string>) => string

const translate = (): AuthReturnTranslate => getI18n().global.t as AuthReturnTranslate

const setLinkageCompletedPendingToast = (providerId: string): void => {
  const t = translate()
  setPendingToast(
    t('profile.linkage_completed', {
      snsName: t(`sns_name['${providerId}']`),
    }),
    'success',
  )
}

const alertLoginFail = (providerId: string | undefined): void => {
  const t = translate()
  if (providerId != null) {
    window.alert(t('login.login_fail', { sns_name: t(`sns_name['${providerId}']`) }))
    return
  }
  window.alert(t('login.login_fail_generic'))
}

/**
 * SNS 認証（リダイレクト復帰・ポップアップ）が失敗したときの案内を出し、遷移先を返す。
 * undefined のときは遷移しない。
 *
 * @param userCredential 連携処理の途中で失敗した場合の認証結果（無ければ null）
 */
export async function resolveAuthErrorNavigation(
  to: AuthReturnRoute,
  err: unknown,
  userCredential: UserCredential | null,
): Promise<RouteLocationRaw | undefined> {
  if (err instanceof FirebaseError && err.code === 'auth/account-exists-with-different-credential') {
    if (to.path === '/profile') {
      clearPendingLinkRequest()
      const pendingCred = credentialFromError(err)
      alertExistsCredential(pendingCred?.providerId)
      return undefined
    }
    const pendingCred = credentialFromError(err)
    // email が同じ時に発生するエラーなので、email は必ず存在する
    const email = err.customData!.email as string
    const methods = await fetchSignInMethodsForEmail(getAuth(), email)
    const existingProviderId = methods[0]
    if (existingProviderId == null || !isProviderIdType(existingProviderId)) {
      // 既存がメールのみ、またはカスタムトークンログインで methods が空の場合
      const pendingProviderId = pendingCred?.providerId
      return {
        path: '/pass-code',
        state: { email, mode: 'login' },
        ...(pendingProviderId != null && isProviderIdType(pendingProviderId)
          ? { query: { pid: pendingProviderId } }
          : {}),
      }
    }
    return {
      path: getUnauthenticatedEntry(),
      query: { ...to.query, pid1: pendingCred?.providerId, pid2: existingProviderId },
    }
  }
  console.error(err)
  if (to.path === '/profile') {
    clearPendingLinkRequest()
    if (err instanceof FirebaseError) {
      if (err.code === 'auth/credential-already-in-use') {
        alertExistsCredential(credentialFromError(err)?.providerId)
      } else {
        const pendingCred = credentialFromError(err)
        alertProfileLinkageFailed(pendingCred?.providerId ?? userCredential?.providerId ?? undefined)
      }
    } else {
      alertProfileLinkageFailed(userCredential?.providerId ?? undefined)
    }
    return undefined
  }
  if (err instanceof FirebaseError) {
    const pendingCred = credentialFromError(err)
    if (err.code === 'auth/credential-already-in-use') {
      alertExistsCredential(pendingCred?.providerId)
    } else {
      alertLoginFail(pendingCred?.providerId)
    }
  } else {
    window.alert('Error')
  }
  return undefined
}

/**
 * SNS 認証（リダイレクト復帰・ポップアップ）が成功したあとの処理をして、遷移先を返す。
 * - /login で新規ユーザーだった場合は Auth ユーザーを削除して /register へ
 * - プロフィールを SNS の情報で更新し、未設定項目に応じて登録画面へ
 * undefined のときは遷移しない（/profile での連携など）。
 *
 * @param historyIsNewUser 遷移元の history.state に積まれた新規ユーザーフラグ
 */
export async function resolveAuthSuccessNavigation(
  to: AuthReturnRoute,
  userCredential: UserCredential | null,
  historyIsNewUser: boolean,
): Promise<RouteLocationRaw | undefined> {
  if (to.path === '/login' && userCredential != null) {
    const aui = getAdditionalUserInfo(userCredential)
    if (aui?.isNewUser === true) {
      try {
        await rejectNewUserOnLogin(userCredential)
      } catch (err) {
        console.error(err)
        await signOutBestEffort()
        alertLoginFail(userCredential.providerId ?? undefined)
        return undefined
      }
      window.alert(translate()('login.not_registered'))
      return { path: '/register', query: to.query }
    }
  }

  let shokujiiUser = null
  try {
    const response = await updateProfileFromProviders(userCredential)
    shokujiiUser = response?.data?.user ?? null
  } catch (err) {
    return await handleProfileUpdateFailure(to.path, to.query, userCredential, err)
  }

  if (shokujiiUser == null) {
    return await handleProfileUpdateFailure(to.path, to.query, userCredential)
  }

  const providerIdForToast = resolveLinkageCompletedProviderId(userCredential, to.path)
  if (providerIdForToast != null) {
    setLinkageCompletedPendingToast(providerIdForToast)
  }

  // profile に戻ってきた場合はリンクなので画面はそのまま
  if (to.path === '/profile') {
    return undefined
  }

  if (userCredential != null) {
    recordLastLoginFromCredential(userCredential)
  }

  // メールアドレスが無い場合はメールアドレス設定へ
  if (!shokujiiUser.user_email) {
    return {
      path: '/register/email',
    }
  }

  let isNewUser = historyIsNewUser
  // プロフィールが埋まっていても新規ユーザーのときだけ動作を変える
  if (userCredential != null) {
    const aui = getAdditionalUserInfo(userCredential)
    isNewUser ||= aui?.isNewUser ?? false
  }

  // プロフィール名かアイコンが設定されていなければ、登録完了（プロフィール登録誘導）へ
  if (!shokujiiUser.user_name || !shokujiiUser.user_image_url) {
    return {
      path: '/register/complete',
      state: { isNewUser },
    }
  }

  if (isNewUser) {
    return {
      path: '/profile',
      state: { isNewUser },
    }
  }
  // 元いたページへ
  return getRedirectPath() ?? '/'
}
