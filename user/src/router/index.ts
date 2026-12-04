import { type User, type UserCredential, getAuth, onAuthStateChanged } from 'firebase/auth'
import type { Router } from 'vue-router'
import * as ChannelService from '@channel.io/channel-web-sdk-loader'
import { useCommunityStore, type CommunityStore } from '@shokujii/base/stores/community.js'
import { useConfigStore } from '@shokujii/base/stores/config.js'
import { useEventStore, type EventStore } from '@shokujii/base/stores/event.js'
import { FIRESTORE_LOADING } from '@shokujii/base/utils/const.js'
import { reportClientError } from '@shokujii/base/utils/reportClientError.js'
import { isInAppBrowser } from '@shokujii/base/utils/browser'
import { getRedirectPath, handleRedirect, setRedirectPath } from '@shokujii/base/utils/redirect'
import { resolveAuthErrorNavigation, resolveAuthSuccessNavigation } from './authReturnNavigation.js'
import { getManageCommunityListPath, getUnauthenticatedEntry } from './utils'
import { isEnterpriseUserFromClaims } from '@shokujii/base/utils/enterpriseUserClaims.js'
import { resolveDocumentTitle } from './documentTitle.js'
import { resolveEventLoadFailureRedirect } from './eventRouteGuard.js'

const waitAdminAuthentication = async (): Promise<User | null> => {
  return new Promise<User | null>((resolve) => {
    const unsubscribe = onAuthStateChanged(getAuth(), async (user: User | null) => {
      unsubscribe()
      resolve(user)
    })
  })
}

const isLoginRequired = (path: string) => {
  const paths = path.split('/')
  return (
    ['/profile', '/register/complete', '/register/email'].includes(path) ||
    paths[1] === 'manage' ||
    paths[1] === 'chat' ||
    paths[1] === 'orders' ||
    (paths[1] === 'c' && paths[3] === 'invites')
  )
}

export const setupRouter = (router: Router) => {
  // 初期化時かログアウト時かを識別するため、前回のユーザー状態を保持
  let lastUser: User | null = null

  router.beforeEach(async (to) => {
    // メンテ中はログイン画面も含めブロックする。サポートはメンテ開始前にログイン済みでバイパスする。
    await waitAdminAuthentication()

    const configStore = useConfigStore()
    const config = await configStore.getResolvedConfig()

    if (to.path === '/maintenance') {
      if (config?.isMaintenanceMode()) {
        return
      }
      return '/'
    }

    if (config?.isMaintenanceMode()) {
      const currentUser = getAuth().currentUser
      if (currentUser != null && config.isSupport(currentUser.uid)) {
        return
      }
      return '/maintenance'
    }
  })

  onAuthStateChanged(getAuth(), (user) => {
    const path = router.currentRoute.value.path
    const fullPath = router.currentRoute.value.fullPath

    // ログアウト or 初期化時の処理
    if (user === null) {
      // ログイン必須ページの場合は未ログイン入口（/register）へ
      if (isLoginRequired(path)) {
        router.replace({ path: getUnauthenticatedEntry(), state: { redirect: fullPath } })
        // ログイン状態 → ログアウト時のみ
      } else if (lastUser !== null) {
        router.replace('/')
      }
    }

    // 現在の状態を保存
    lastUser = user
  })

  let documentTitleUpdateSeq = 0

  router.afterEach(async (to, from) => {
    // in-app ガードで setRedirectPath 済みの /inapp-login 遷移では上書きしない（RC-9）
    if (to.path !== '/inapp-login') {
      // 遷移先(to.path)が、ログインページまたはアプリ内ログインページの場合かつ、
      // 遷移元(from.path)が、ログインページまたはアプリ内ログインページでない場合にのみ、リダイレクトのパスを保存する
      // sessionStorageには、招待URLを考慮し、クエリパラメータも含めてfrom.fullPathで保存
      if (
        ['/login', '/register', '/inapp-login'].includes(to.path) &&
        !['/login', '/register', '/inapp-login'].includes(from.path)
      ) {
        setRedirectPath(history.state?.redirect ?? from.fullPath)
      }
    }

    const seq = ++documentTitleUpdateSeq
    try {
      const title = await resolveDocumentTitle(to)
      if (seq === documentTitleUpdateSeq) {
        document.title = title
      }
    } catch {
      // title 更新失敗はナビゲーションを妨げない
    }
  })

  // アプリ内ブラウザでログインページにアクセスした場合は専用ページにリダイレクト
  // 通常のブラウザでアプリ内ログインページにアクセスした場合は通常のログインページにリダイレクト
  const isInApp = isInAppBrowser(navigator.userAgent)
  router.beforeEach((to) => {
    if ((to.path === '/login' || to.path === '/register') && isInApp) {
      setRedirectPath((history.state?.redirect as string | undefined) ?? to.fullPath)
      return {
        path: '/inapp-login',
        query: to.query,
      }
    }
    if (to.path === '/inapp-login' && !isInApp) {
      return {
        path: getRedirectPath(false) ?? getUnauthenticatedEntry(),
        query: to.query,
      }
    }
  })

  // Docs: https://router.vuejs.org/guide/advanced/navigation-guards.html#global-before-guards
  let isFirstTime = true
  router.beforeEach(async (to) => {
    if (!isFirstTime) {
      return
    }
    isFirstTime = false

    // リダイレクトで戻ってきた場合の処理
    // TODO リダイレクトの返りは一つのページにまとめた方がよいかもしれない
    if (['/login', '/register', '/register/complete', '/profile', '/pass-code'].includes(to.path)) {
      let user = null
      let userCredential: UserCredential | null = null
      try {
        user = await waitAdminAuthentication()
        userCredential = await handleRedirect(user)
      } catch (err: unknown) {
        return await resolveAuthErrorNavigation(to, err, userCredential)
      }

      // 未ログインのときは無駄な通信が発生するのでここで終了
      // userCredential は null でも意味がある（passcode の初回ログイン時など）
      if (user == null) {
        if (to.path === '/pass-code') {
          return undefined
        }
        return getRedirectPath() ?? undefined
      }

      // OAuth 復帰でない /pass-code（メール変更 OTP 等）はガード処理をスキップする
      if (to.path === '/pass-code' && userCredential == null) {
        return undefined
      }

      return await resolveAuthSuccessNavigation(to, userCredential, history.state?.isNewUser ?? false)
    }
  })

  // エンタープライズユーザーが PF 版に入らないよう暫定ガード（PA-03d / A-3）
  router.beforeEach(async (to) => {
    if (to.path === '/maintenance') {
      return
    }
    let user: User | null = null
    try {
      user = await waitAdminAuthentication()
    } catch {
      return
    }
    if (user == null) {
      return
    }
    try {
      const token = await user.getIdTokenResult()
      if (isEnterpriseUserFromClaims(token.claims)) {
        if (to.path === '/') {
          return
        }
        return { path: '/', query: { ...to.query, enterprise_blocked: '1' } }
      }
    } catch (err) {
      reportClientError(err, {
        componentInfo: 'router/enterprise-guard',
        severity: 'warn',
        route: to.fullPath,
      })
    }
  })

  // ログイン状態に応じてページアクセスを制御
  // 未ログインユーザーはログイン必須ページからリダイレクト
  // ログイン済みユーザーはログインページ/アプリ内ログインページからリダイレクト
  router.beforeEach(async (to) => {
    let user: User | null = null
    try {
      user = await waitAdminAuthentication()
    } catch {
      // Do nothing
    }
    if (user == null) {
      if (isLoginRequired(to.path)) {
        return { path: getUnauthenticatedEntry(), state: { redirect: to.fullPath } }
      }
    } else {
      if (['/login', '/register', '/inapp-login'].includes(to.path)) {
        return (to.query?.redirect as string) ?? '/'
      }
    }
  })

  router.beforeEach((to) => {
    const paths = to.path.split('/')
    let redirect = false
    if (paths[1] === 'community') {
      if (paths[2]) {
        paths[1] = 'c'
      } else {
        paths[1] = 'communitylist'
      }
      redirect = true
    }
    if (paths[1] === 'users') {
      paths[1] = 'u'
      redirect = true
    }
    if (paths[3] === 'events') {
      paths[3] = 'e'
      redirect = true
    }
    if (paths[1] === 'c' && paths[2] !== paths[2]?.toLowerCase()) {
      paths[2] = paths[2]?.toLowerCase()
      redirect = true
    }
    if (redirect) {
      return {
        path: paths.join('/'),
        query: to.query,
      }
    }
  })

  router.beforeEach(async (to) => {
    let communityAccount: string | null = null
    // イベント管理ページのみ: 削除済みイベントは404へリダイレクト
    // 公開 /c/**/e/** は ogpRequest 側で404済みのためクライアント存在チェックは行わない
    // （getLoadedEvent タイムアウト時の誤404→noindex を防ぐ）
    const manageEventMatch = to.path.match(/^\/manage\/event\/([^/]+)/)
    if (manageEventMatch) {
      const eventId = manageEventMatch[1]
      const eventStore = useEventStore(eventId) as EventStore
      try {
        const event = await eventStore.getLoadedEvent(5000)
        if (event.is_deleted) {
          return '/404'
        }
        communityAccount = event.community_account
      } catch (err) {
        const redirect = resolveEventLoadFailureRedirect(to.path, err)
        if (redirect != null) {
          return redirect
        }
      }
    } else if (to.path.startsWith('/manage/community/')) {
      communityAccount = to.params.communityAccount as string
    }
    // コミュニティアカウントを取得できた場合は、コミュニティ管理権限をチェック
    if (communityAccount != null) {
      const configStore = useConfigStore()
      const communityStore = useCommunityStore(communityAccount) as CommunityStore
      const canView = await new Promise<boolean>((resolve) => {
        let unwatch: (() => void) | undefined
        unwatch = watch(
          () => [configStore.config, communityStore.community],
          () => {
            if (
              configStore.config !== FIRESTORE_LOADING &&
              configStore.config?.isSupport(getAuth().currentUser?.uid as string) === true
            ) {
              unwatch?.()
              resolve(true)
              return
            }
            const community = communityStore.community
            const currentUserId = getAuth().currentUser?.uid

            if (community != null && currentUserId != null) {
              const canView = community.managers.some((managerRef) => managerRef.id === currentUserId)
              unwatch?.()
              resolve(canView)
            }
          },
          { immediate: true },
        )
      })
      return canView ? true : { path: getManageCommunityListPath() }
    }
  })

  // 管理ページ以下にチャネルトークのボタンを表示する
  router.beforeEach((to) => {
    const paths = to.path.split('/')
    if (paths.length > 1 && paths[1] === 'manage') {
      ChannelService.showChannelButton()
    } else {
      ChannelService.hideChannelButton()
    }
  })
}
