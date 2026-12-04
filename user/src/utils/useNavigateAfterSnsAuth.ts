import { nextTick } from 'vue'
import { useRouter, type RouteLocationRaw } from 'vue-router'
import { useNotification } from '@shokujii/base/composable/notification'
import { useCurrentUserStore } from '@shokujii/base/stores/currentUser'
import { consumePendingToast } from '@shokujii/base/utils/pendingToast.js'

/**
 * SNS のポップアップ認証・連携のあと、決めた遷移先へ移る（#1965）。
 *
 * ポップアップでの連携（link）は onAuthStateChanged が発火しないため、遷移前にストアの providerData を同期する。
 * リダイレクト復帰時は、予約トースト（連携完了など）をレイアウトのマウント時に表示している。
 * ポップアップ認証では同じレイアウトのまま遷移することがあるため、遷移後に残っていればここで表示する。
 * setup 内で呼び出すこと。
 */
export const useNavigateAfterSnsAuth = () => {
  const router = useRouter()
  const notification = useNotification()
  const currentUserStore = useCurrentUserStore()

  return async (navigation: RouteLocationRaw | undefined): Promise<void> => {
    currentUserStore.refreshProviderData()
    if (navigation != null) {
      await router.replace(navigation)
      // レイアウトが切り替わった場合は、新しいレイアウトの onMounted が先に予約トーストを表示する
      await nextTick()
    }
    const toast = consumePendingToast()
    if (toast != null) {
      notification.show(toast.message, toast.color)
    }
  }
}
