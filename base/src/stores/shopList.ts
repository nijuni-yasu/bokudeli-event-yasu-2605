import {
  query,
  collectionGroup,
  getDocs,
  getCountFromServer,
  startAfter,
  limit,
  QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore'
import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { db } from '@shokujii/base/firebase'
import { shopConverter, type BokudeliPartnerShop } from '@shokujii/base/stores/partner.js'
import { TaskExecutor } from '@shokujii/base/utils/executors'
import { reportClientError } from '@shokujii/base/utils/reportClientError.js'

const buildShopListStoreId = (filters: QueryConstraint[], pageSize?: number): string => {
  const base = `shopList/${JSON.stringify(filters)}`
  return pageSize == null ? base : `${base}/${pageSize}`
}

// EventEdit は Incremental search 向けに出来ていないので pageSize は一旦ペンディング
// EventEdit そのものの構造を変更してからの方が効率的に実装できるはず
export const useShopListStore = (filters: QueryConstraint[], pageSize?: number) => {
  const store = defineStore(buildShopListStoreId(filters, pageSize), () => {
    const paginationExecutor = new TaskExecutor(1)
    const shops = ref<BokudeliPartnerShop[] | null>(null)
    const totalCount = ref<number | null>(null)
    const hasMore = ref(pageSize != null)
    const loadError = ref(false)

    const shopsSnapshot: QueryDocumentSnapshot<BokudeliPartnerShop>[] = []

    const next = () => {
      // 既にタスクが実行中またはキューにある場合は、新しいタスクを追加しない
      if (paginationExecutor.totalTaskLength > 0) {
        return
      }
      paginationExecutor.addTask(async () => {
        try {
          if (totalCount.value == null) {
            const q = query(collectionGroup(db, 'shops'), ...filters)
            totalCount.value = (await getCountFromServer(q)).data().count
          }
          const lastVisibleDocument = shopsSnapshot[shopsSnapshot.length - 1]
          const q = query(
            collectionGroup(db, 'shops'),
            ...filters,
            ...(lastVisibleDocument == null ? [] : [startAfter(lastVisibleDocument)]),
            ...(pageSize == null ? [] : [limit(pageSize)]),
          ).withConverter(shopConverter)
          const querySnapshot = await getDocs(q)
          if (pageSize != null && querySnapshot.docs.length < pageSize) {
            hasMore.value = false
          }
          shopsSnapshot.push(...querySnapshot.docs)
          shops.value = shopsSnapshot.flatMap((shopSnapshot) => {
            const shop = shopSnapshot.data()
            return shop
          })
        } catch (error) {
          console.error('Failed to fetch shops:', error)
          reportClientError(error, { componentInfo: 'shopList', severity: 'error' })
          loadError.value = true
          hasMore.value = false
          if (shops.value == null) {
            shops.value = []
          }
        }
      })
    }

    const reload = () => {
      shopsSnapshot.splice(0) // clear
      shops.value = null
      totalCount.value = null
      hasMore.value = pageSize != null
      loadError.value = false
      next()
    }

    /**
     * @param timeout [ms]
     * @returns 読み込みが終わった店舗一覧（読み込みに失敗したときは空配列）
     * @throws Error 時間内に読み込みが終わらなかったとき
     */
    const getLoadedShops = async (timeout: number = 5000): Promise<BokudeliPartnerShop[]> => {
      return await new Promise((resolve, reject) => {
        let unwatch: (() => void) | undefined
        const timeoutId = setTimeout(() => {
          unwatch?.()
          reject(new Error(`Shops not loaded within ${timeout}ms`))
        }, timeout)
        unwatch = watch(
          shops,
          (s) => {
            if (s != null) {
              clearTimeout(timeoutId)
              unwatch?.()
              resolve(s)
            }
          },
          { immediate: true },
        )
      })
    }

    reload()

    return {
      totalCount,
      shops,
      hasMore,
      loadError,
      reload,
      next,
      getLoadedShops,
    }
  })
  return store()
}
