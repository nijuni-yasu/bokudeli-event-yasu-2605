import { nextTick } from 'vue'
import { useRouter, type RouteLocationRaw } from 'vue-router'
import { useNotification } from '@shokujii/base/composable/notification'
import { consumePendingToast } from '@shokujii/base/utils/pendingToast.js'

/**
 * SNS のポップアップ認証のあと、startSnsAuthEntry が返した遷移先へ移る（#1965）。
 *
 * リダイレクト復帰時は、予約トースト（連携完了など）をレイアウトのマウント時に表示している。
 * ポップアップ認証では同じレイアウトのまま遷移することがあるため、遷移後に残っていればここで表示する。
 * setup 内で呼び出すこと。
 */
export const useNavigateAfterSnsAuth = () => {
  const router = useRouter()
  const notification = useNotification()

  return async (navigation: RouteLocationRaw | undefined): Promise<void> => {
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
