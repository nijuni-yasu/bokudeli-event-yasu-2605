import { collectionGroup, getDocs, query } from 'firebase/firestore'
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { db } from '@shokujii/base/firebase'
import { serviceFormatConverter } from '@shokujii/base/stores/partner.js'
import type { PartnerServiceFormat } from '@shokujii/common/schemas/PartnerServiceFormat.js'
import { reportClientError } from '@shokujii/base/utils/reportClientError.js'

/**
 * すべての店舗の業態（イベント作成のステップ 2 のカードと予約申請の検査に使う。#2564）。
 * 店舗一覧（shopList）と同じく、画面を開いたときに一度だけ読む
 */
export const useServiceFormatListStore = defineStore('serviceFormatList', () => {
  /** 店舗 ID → 業態。null = 読み込み中 */
  const formatsByShopId = ref<Map<string, PartnerServiceFormat[]> | null>(null)
  const loadError = ref(false)
  let loading: Promise<void> | null = null

  const load = (): Promise<void> => {
    loading ??= (async () => {
      try {
        const snapshot = await getDocs(
          query(collectionGroup(db, 'service_formats')).withConverter(serviceFormatConverter),
        )
        const result = new Map<string, PartnerServiceFormat[]>()
        for (const formatDoc of snapshot.docs) {
          try {
            const format = formatDoc.data()
            result.set(format.shop_id, [...(result.get(format.shop_id) ?? []), format])
          } catch (error) {
            console.error(error)
            reportClientError(error, { documentPath: formatDoc.ref.path, severity: 'warn' })
          }
        }
        formatsByShopId.value = result
        loadError.value = false
      } catch (error) {
        console.error('Failed to fetch service formats:', error)
        reportClientError(error, { componentInfo: 'serviceFormatList', severity: 'error' })
        loadError.value = true
        loading = null
      }
    })()
    return loading
  }

  /** 読み込み失敗後に読み直す */
  const reload = (): Promise<void> => {
    loading = null
    formatsByShopId.value = null
    return load()
  }

  return { formatsByShopId, loadError, load, reload }
})
