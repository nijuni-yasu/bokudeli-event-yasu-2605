import { type FirebaseError } from 'firebase/app'
import {
  getAuth,
  FacebookAuthProvider,
  GoogleAuthProvider,
  TwitterAuthProvider,
  signInWithRedirect,
  signInWithPopup,
  type User,
  linkWithPopup,
  linkWithRedirect,
  reauthenticateWithPopup,
  reauthenticateWithRedirect,
  UserCredential,
  getAdditionalUserInfo,
  type OAuthCredential,
  OAuthProvider,
} from 'firebase/auth'
import { updateProfileFromProviders as _updateProfileFromProviders } from '@shokujii/base/apis/user'
import { User as ShokujiiUser } from '@shokujii/common/schemas/User.js'

export type ProviderIdType = 'facebook.com' | 'google.com' | 'twitter.com'

const getProvider = (providerService: ProviderIdType) => {
  let provider: FacebookAuthProvider | GoogleAuthProvider | TwitterAuthProvider | null = null
  switch (providerService) {
    case 'facebook.com':
      provider = new FacebookAuthProvider()
      provider.addScope('email')
      provider.addScope('public_profile')
      break
    case 'google.com':
      provider = new GoogleAuthProvider()
      provider.addScope('profile')
      provider.addScope('openid')
      // 毎回アカウント選択画面を表示する（スマホで前回のアカウントが自動選択される問題への対応）
      provider.setCustomParameters({ prompt: 'select_account' })
      break
    case 'twitter.com':
      provider = new TwitterAuthProvider()
      break
    default:
      throw new Error(`Invalid provider service: ${providerService}`)
  }
  return provider
}

/** 利用者がポップアップを閉じた・別のポップアップで置き換えられたときのエラーコード */
const POPUP_CANCELLED_ERROR_CODES: readonly string[] = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request']

const getErrorCode = (error: unknown): string | null => {
  if (typeof error !== 'object' || error == null || !('code' in error)) {
    return null
  }
  return typeof error.code === 'string' ? error.code : null
}

/** 利用者がポップアップを閉じたなど、SNS 認証がキャンセルされたときは true */
export const isPopupCancelledError = (error: unknown): boolean => {
  const code = getErrorCode(error)
  return code != null && POPUP_CANCELLED_ERROR_CODES.includes(code)
}

/** ブラウザがポップアップをブロックしたときは true */
export const isPopupBlockedError = (error: unknown): boolean => getErrorCode(error) === 'auth/popup-blocked'

/**
 * ポップアップ方式で認証し、ポップアップがブロックされたときだけリダイレクト方式でやり直す（#1965）。
 *
 * - `openPopup` は await を挟まず同期的に呼び出す（ボタン押下の直後に window.open させ、ブロッカーに止められないため）。
 *   呼び出し側もボタン押下から本関数までの間に await を挟まないこと。
 * - 利用者がポップアップを閉じた場合（`auth/popup-closed-by-user` 等）はリダイレクトに切り替えず、そのまま throw する。
 * - リダイレクトに切り替えた場合はページを離れるため、返る Promise は解決しない。
 *   戻ってきたあとの処理は `getRedirectResult`（`redirect.ts` の `handleRedirect`）が担う。
 */
export const runPopupWithRedirectFallback = async <T>(
  openPopup: () => Promise<T>,
  startRedirect: () => Promise<never>,
): Promise<T> => {
  try {
    return await openPopup()
  } catch (error: unknown) {
    if (isPopupBlockedError(error)) {
      return await startRedirect()
    }
    throw error
  }
}

export const signInByProviderService = (providerService: ProviderIdType): Promise<UserCredential> => {
  const provider = getProvider(providerService)
  const auth = getAuth()
  return runPopupWithRedirectFallback(
    () => signInWithPopup(auth, provider),
    () => signInWithRedirect(auth, provider),
  )
}

/** 既存ユーザーに SNS アカウントを連携する（ポップアップ基本・ブロック時のみリダイレクト） */
export const linkByProviderService = (user: User, providerService: ProviderIdType): Promise<UserCredential> => {
  const provider = getProvider(providerService)
  return runPopupWithRedirectFallback(
    () => linkWithPopup(user, provider),
    () => linkWithRedirect(user, provider),
  )
}

/** SNS アカウントで再認証する（ポップアップ基本・ブロック時のみリダイレクト） */
export const reauthenticateByProviderService = (
  user: User,
  providerService: ProviderIdType,
): Promise<UserCredential> => {
  const provider = getProvider(providerService)
  return runPopupWithRedirectFallback(
    () => reauthenticateWithPopup(user, provider),
    () => reauthenticateWithRedirect(user, provider),
  )
}

export const credentialFromError = (error: FirebaseError): OAuthCredential | null => {
  const providerId = OAuthProvider.credentialFromError(error)?.providerId
  switch (providerId) {
    case 'facebook.com':
      return FacebookAuthProvider.credentialFromError(error)
    case 'google.com':
      return GoogleAuthProvider.credentialFromError(error)
    case 'twitter.com':
      return TwitterAuthProvider.credentialFromError(error)
    default:
      return null
  }
}

export const updateProfileFromProviders = async (userCredential: UserCredential | null) => {
  // updateProfileFromProviders で情報は一括更新したいところだが、
  // 一部の情報はクライアントでしか取得できないため、ここで取得して functions に送る
  let additionalInfo: Partial<ShokujiiUser> | null = null
  if (userCredential != null) {
    const additionalUserInfo = getAdditionalUserInfo(userCredential)
    switch (userCredential.providerId) {
      case TwitterAuthProvider.PROVIDER_ID: {
        if (additionalUserInfo != null) {
          const info: Partial<ShokujiiUser> = {}
          // user_description は Functions 側で空のときのみ反映（既存の自己紹介は保護）
          const description = additionalUserInfo.profile?.description
          if (typeof description === 'string') {
            info.user_description = description
          }
          const username = additionalUserInfo.username
          if (username != null) {
            info.user_sns_twitter = username
          }
          if (Object.keys(info).length > 0) {
            additionalInfo = info
          }
        }
        break
      }
    }
  }
  additionalInfo = additionalInfo ?? {}
  return await _updateProfileFromProviders({ additionalInfo })
}
