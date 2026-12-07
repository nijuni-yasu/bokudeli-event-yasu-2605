import { ref, computed, watch } from 'vue'
import type {
  DocumentData,
  DocumentReference,
  FirestoreDataConverter,
  QueryDocumentSnapshot,
  SnapshotOptions,
  Unsubscribe,
} from 'firebase/firestore'
import { PartnerShop } from '@shokujii/common/schemas/PartnerShop.js'
import { PartnerMenu } from '@shokujii/common/schemas/PartnerMenu.js'
import { PartnerOption } from '@shokujii/common/schemas/PartnerOption.js'
import { PartnerMenuList } from '@shokujii/common/schemas/PartnerMenuList.js'
import { PartnerServiceFormat } from '@shokujii/common/schemas/PartnerServiceFormat.js'
import type { UpsertServiceFormatRequest } from '@shokujii/common/apis/serviceFormat.js'
import { defineStore } from 'pinia'
import {
  savePartnerMenu,
  savePartnerOption,
  deletePartnerOption,
  deletePartnerMenu,
  sortPartnerMenus,
} from '../apis/partnerMenu.js'
import { upsertServiceFormat, deleteServiceFormat } from '../apis/serviceFormat.js'
import { collection, deleteDoc, doc, getFirestore, onSnapshot, setDoc, Timestamp, updateDoc } from 'firebase/firestore'
import { getMenuImageStoragePath, getShopCoverStoragePath } from '@shokujii/common/utils/storagePaths.js'
import { uploadImage, convertStoragePathToURL } from '@shokujii/base/utils/storage.js'
import { reportClientError } from '@shokujii/base/utils/reportClientError.js'

export class BokudeliPartnerShop extends PartnerShop {
  constructor(partner_id: string, shop_id: string | null, src: Partial<PartnerShop>) {
    shop_id = shop_id ?? doc(collection(db, 'partners', partner_id, 'shops')).id
    super(partner_id, shop_id, { ...src, partner_id })
  }
}

export class BokudeliPartnerMenu extends PartnerMenu {
  constructor(partner_id: string, menu_id: string | null, src: Partial<PartnerMenu>) {
    menu_id = menu_id ?? doc(collection(db, 'partners', partner_id, 'menus')).id
    super(partner_id, menu_id, { ...src })
  }
}

export class BokudeliPartnerOption extends PartnerOption {
  constructor(partner_id: string, option_id: string | null, src: Partial<PartnerOption>) {
    option_id = option_id ?? doc(collection(db, 'partners', partner_id, 'options')).id
    super(partner_id, option_id, { ...src })
  }
}

export class BokudeliPartnerMenuList extends PartnerMenuList {
  constructor(partner_id: string, menu_list_id: string | null, src: Partial<PartnerMenuList>) {
    menu_list_id = menu_list_id ?? doc(collection(db, 'partners', partner_id, 'menu_lists')).id
    super(partner_id, menu_list_id, { ...src })
  }
}

/**
 * shopList で使用するので export するが、他では使用しないこと
 */
export const shopConverter: FirestoreDataConverter<BokudeliPartnerShop> = {
  toFirestore(shop: BokudeliPartnerShop): DocumentData {
    return shop.toFirestore()
  },
  fromFirestore(snapshot: QueryDocumentSnapshot, options: SnapshotOptions): BokudeliPartnerShop {
    const data = snapshot.data(options)
    const partner_id = snapshot.ref.parent.parent!.id
    return new BokudeliPartnerShop(partner_id, snapshot.id, data)
  },
}
const optionConverter: FirestoreDataConverter<BokudeliPartnerOption> = {
  toFirestore: (option: BokudeliPartnerOption): DocumentData => {
    return option.toFirestore()
  },
  fromFirestore: (snapshot: QueryDocumentSnapshot, options: SnapshotOptions) => {
    const data = snapshot.data(options)
    const partner_id = snapshot.ref.parent.parent!.id
    return new BokudeliPartnerOption(partner_id, snapshot.id, data)
  },
}

const menuConverter: FirestoreDataConverter<BokudeliPartnerMenu> = {
  toFirestore: (menu: BokudeliPartnerMenu): DocumentData => {
    return menu.toFirestore()
  },
  fromFirestore: (snapshot: QueryDocumentSnapshot, options: SnapshotOptions) => {
    const data = snapshot.data(options)
    const partner_id = snapshot.ref.parent.parent!.id
    return new BokudeliPartnerMenu(partner_id, snapshot.id, data)
  },
}

const menuListConverter: FirestoreDataConverter<BokudeliPartnerMenuList> = {
  toFirestore: (menuList: BokudeliPartnerMenuList): DocumentData => {
    return menuList.toFirestore()
  },
  fromFirestore: (snapshot: QueryDocumentSnapshot, options: SnapshotOptions) => {
    const data = snapshot.data(options)
    const partner_id = snapshot.ref.parent.parent!.id
    return new BokudeliPartnerMenuList(partner_id, snapshot.id, data)
  },
}

/**
 * 業態は Callable だけが書くため、読み取り専用の converter。
 * serviceFormatList で使用するので export するが、他では使用しないこと
 */
export const serviceFormatConverter: FirestoreDataConverter<PartnerServiceFormat> = {
  toFirestore: (format: PartnerServiceFormat): DocumentData => {
    return format.toFirestore()
  },
  fromFirestore: (snapshot: QueryDocumentSnapshot, options: SnapshotOptions) => {
    const data = snapshot.data(options)
    const shopRef = snapshot.ref.parent.parent!
    const partner_id = shopRef.parent.parent!.id
    return new PartnerServiceFormat(partner_id, shopRef.id, snapshot.id, data)
  },
}

const db = getFirestore()

/**
 * 店舗の開店設定・運営承認だけを更新する。運営管理画面（support）の一覧スイッチ用。
 *
 * `updateShop()` は converter 経由でドキュメント全体を書き戻すため、レガシーデータでは
 * Zod バリデーションに落ちうる。スイッチ 2 項目の切り替えでは本関数を使うこと。
 * Rules 上 `partners/{id}/shops` の update は店舗本人または `isSupport()` に限定されている。
 */
export const updateShopStatus = async (
  partnerId: string,
  shopId: string,
  status: { is_open?: boolean; is_approved?: boolean },
): Promise<void> => {
  const shopRef = doc(db, 'partners', partnerId, 'shops', shopId).withConverter(shopConverter)
  await updateDoc(shopRef, { ...status, updatedAt: Timestamp.now() })
}

export type PartnerStore = ReturnType<typeof usePartnerStore>

export const usePartnerStore = (partnerId: string) => {
  const store = defineStore(`/partners/${partnerId}`, () => {
    const partnerRef: DocumentReference = doc(db, 'partners', partnerId)
    const _shops = ref<BokudeliPartnerShop[] | null>(null)
    const _menus = ref<BokudeliPartnerMenu[] | null>(null)
    const _options = ref<BokudeliPartnerOption[] | null>(null)
    const _menuLists = ref<BokudeliPartnerMenuList[] | null>(null)
    const _serviceFormats = ref<Map<string, PartnerServiceFormat[]>>(new Map())
    const _shopImageCacheBusters = ref<Map<string, number>>(new Map())
    const _menuImageCacheBusters = ref<Map<string, number>>(new Map())

    let unsubscribeShops: Unsubscribe | null = null
    const subscribeShops = () => {
      if (unsubscribeShops == null) {
        unsubscribeShops = onSnapshot(collection(partnerRef, 'shops').withConverter(shopConverter), (shopsSnapshot) => {
          _shops.value = shopsSnapshot.docs.flatMap((shopDoc) => {
            try {
              return shopDoc.data()
            } catch (err) {
              console.error(err)
              reportClientError(err, { documentPath: shopDoc.ref.path, severity: 'warn' })
              return []
            }
          })
        })
      }
    }

    const shops = computed(() => {
      subscribeShops()
      return _shops.value
    })

    let unsubscribeMenus: Unsubscribe | null = null
    const subscribeMenus = () => {
      if (unsubscribeMenus == null) {
        unsubscribeMenus = onSnapshot(collection(partnerRef, 'menus').withConverter(menuConverter), (menusSnapshot) => {
          _menus.value = menusSnapshot.docs.flatMap((menuDoc) => {
            try {
              return menuDoc.data()
            } catch (err) {
              console.error(err)
              reportClientError(err, { documentPath: menuDoc.ref.path, severity: 'warn' })
              return []
            }
          })
        })
      }
    }

    let unsubscribeOptions: Unsubscribe | null = null
    const subscribeOptions = () => {
      if (unsubscribeOptions == null) {
        unsubscribeOptions = onSnapshot(
          collection(partnerRef, 'options').withConverter(optionConverter),
          (optionsSnapshot) => {
            _options.value = optionsSnapshot.docs.flatMap((optionDoc) => {
              try {
                return optionDoc.data()
              } catch (err) {
                console.error(err)
                reportClientError(err, { documentPath: optionDoc.ref.path, severity: 'warn' })
                return []
              }
            })
          },
        )
      }
    }

    const options = computed(() => {
      subscribeOptions()
      return _options.value
    })

    let unsubscribeMenuLists: Unsubscribe | null = null
    const subscribeMenuLists = () => {
      if (unsubscribeMenuLists == null) {
        unsubscribeMenuLists = onSnapshot(
          collection(partnerRef, 'menu_lists').withConverter(menuListConverter),
          (menuListsSnapshot) => {
            _menuLists.value = menuListsSnapshot.docs.flatMap((menuListDoc) => {
              try {
                return menuListDoc.data()
              } catch (err) {
                console.error(err)
                reportClientError(err, { documentPath: menuListDoc.ref.path, severity: 'warn' })
                return []
              }
            })
          },
        )
      }
    }

    /** メニューリスト。作成日の古い順 */
    const menuLists = computed(() => {
      subscribeMenuLists()
      if (_menuLists.value == null) {
        return null
      }
      return [..._menuLists.value].sort((a, b) => a.created_at - b.created_at)
    })

    // 業態は店舗ごとのサブコレクション。店舗一覧に合わせて購読する
    const unsubscribeServiceFormats = new Map<string, Unsubscribe>()
    const subscribeServiceFormats = (shopId: string) => {
      if (unsubscribeServiceFormats.has(shopId)) {
        return
      }
      const formatsRef = collection(partnerRef, 'shops', shopId, 'service_formats').withConverter(
        serviceFormatConverter,
      )
      const unsubscribe = onSnapshot(formatsRef, (formatsSnapshot) => {
        const formats = formatsSnapshot.docs.flatMap((formatDoc) => {
          try {
            return formatDoc.data()
          } catch (err) {
            console.error(err)
            reportClientError(err, { documentPath: formatDoc.ref.path, severity: 'warn' })
            return []
          }
        })
        _serviceFormats.value = new Map(_serviceFormats.value).set(shopId, formats)
      })
      unsubscribeServiceFormats.set(shopId, unsubscribe)
    }

    /**
     * 店舗ごとの業態（店舗 ID → 業態）。種別 → 開始時刻の順。
     * 店舗一覧と、すべての店舗の業態を読み終えるまで null
     */
    const serviceFormatsByShop = computed<Map<string, PartnerServiceFormat[]> | null>(() => {
      const loadedShops = shops.value
      if (loadedShops == null) {
        return null
      }
      loadedShops.forEach((shop) => subscribeServiceFormats(shop.shop_id))
      const result = new Map<string, PartnerServiceFormat[]>()
      for (const shop of loadedShops) {
        const formats = _serviceFormats.value.get(shop.shop_id)
        if (formats == null) {
          return null
        }
        result.set(
          shop.shop_id,
          [...formats].sort(
            (a, b) => a.service_format.localeCompare(b.service_format) || a.time_start.localeCompare(b.time_start),
          ),
        )
      }
      return result
    })

    const menus = computed(() => {
      subscribeMenus()
      if (_menus.value == null) {
        return null
      }
      // 論理削除されたメニューを除外
      const activeMenus = _menus.value.filter((menu) => !menu.is_deleted)
      // menu_sort_numberでソート（昇順）、未設定の場合はupdatedAtでソート（降順）
      const sortedMenus = [...activeMenus].sort((a, b) => {
        if (a.menu_sort_number != null && b.menu_sort_number != null) {
          return a.menu_sort_number - b.menu_sort_number
        }
        if (a.menu_sort_number != null) return -1
        if (b.menu_sort_number != null) return 1
        return (b.updatedAt ?? 0) - (a.updatedAt ?? 0)
      })
      return sortedMenus
    })

    const shopImageUrls = computed<Map<string, string>>(() => {
      const map = new Map<string, string>()
      _shops.value?.forEach((shop) => {
        const base = convertStoragePathToURL(getShopCoverStoragePath(partnerRef.id, shop.shop_id))
        const buster = _shopImageCacheBusters.value.get(shop.shop_id) ?? 0
        map.set(shop.shop_id, buster > 0 ? `${base}&t=${buster}` : base)
      })
      return map
    })

    const menuImageUrls = computed<Map<string, string>>(() => {
      const map = new Map<string, string>()
      _menus.value?.forEach((menu) => {
        const base = convertStoragePathToURL(getMenuImageStoragePath(partnerRef.id, menu.menu_id))
        const buster = _menuImageCacheBusters.value.get(menu.menu_id) ?? 0
        map.set(menu.menu_id, buster > 0 ? `${base}&t=${buster}` : base)
      })
      return map
    })

    /**
     * @param timeout [ms]
     * @returns Promise<BokudeliPartnerShop[]> when the shops are loaded
     * @throws Error when the shops are not loaded within the timeout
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

    const updateShop = async (data: BokudeliPartnerShop, image?: File) => {
      if (image != null) {
        await uploadImage(image, getShopCoverStoragePath(partnerRef.id, data.shop_id))
        _shopImageCacheBusters.value = new Map(_shopImageCacheBusters.value).set(data.shop_id, Date.now())
      }
      const shopRef = doc(partnerRef, 'shops', data.shop_id).withConverter(shopConverter)
      return await setDoc(shopRef, data, { merge: true })
    }

    const updateMenu = async (data: BokudeliPartnerMenu, image?: File) => {
      if (image != null) {
        await uploadImage(image, getMenuImageStoragePath(partnerRef.id, data.menu_id))
        _menuImageCacheBusters.value = new Map(_menuImageCacheBusters.value).set(data.menu_id, Date.now())
      }
      return await savePartnerMenu({
        menu_id: data.menu_id,
        menu_name: data.menu_name,
        menu_description: data.menu_description,
        menu_price: data.menu_price,
        is_sold_out: data.is_sold_out,
        menu_sort_number: data.menu_sort_number,
        limit_per_event: data.limit_per_event,
        menu_date_start: data.menu_date_start,
        menu_date_end: data.menu_date_end,
        option_ids: data.option_ids,
      })
    }

    const deleteMenu = async (menuId: string) => await deletePartnerMenu({ menu_id: menuId })

    const updateOption = async (data: BokudeliPartnerOption, create: boolean) => {
      return await savePartnerOption({
        option_id: data.option_id,
        create,
        option_name: data.option_name,
        ...(data.option_description != null ? { option_description: data.option_description } : {}),
        selection: data.selection,
        required: data.required,
        option_items: data.option_items.map((item) => ({ ...item })),
      })
    }

    const deleteOption = async (optionId: string) => await deletePartnerOption({ option_id: optionId })

    const updateMenuSortOrder = async (menuIds: string[]) => await sortPartnerMenus({ menu_ids: menuIds })

    /** メニューの所属・削除済みの検査は呼び出し側で行う（03 §5.5） */
    const saveMenuList = async (data: BokudeliPartnerMenuList): Promise<void> => {
      const menuListRef = doc(partnerRef, 'menu_lists', data.menu_list_id).withConverter(menuListConverter)
      return await setDoc(menuListRef, data)
    }

    const deleteMenuList = async (menuListId: string): Promise<void> => {
      const menuListRef = doc(partnerRef, 'menu_lists', menuListId).withConverter(menuListConverter)
      return await deleteDoc(menuListRef)
    }

    /** 新しい業態の ID（保存は Callable が行う） */
    const newServiceFormatId = (shopId: string): string =>
      doc(collection(partnerRef, 'shops', shopId, 'service_formats')).id

    /** 時間帯の重なり・メニューリストの所属・使用中イベントの検査は Callable が行う（03 §5.6） */
    const saveServiceFormat = async (input: UpsertServiceFormatRequest): Promise<void> => {
      await upsertServiceFormat(input)
    }

    const removeServiceFormat = async (shopId: string, serviceFormatId: string): Promise<void> => {
      await deleteServiceFormat({ shop_id: shopId, service_format_id: serviceFormatId })
    }

    return {
      shops,
      menus,
      options,
      menuLists,
      serviceFormatsByShop,
      shopImageUrls,
      menuImageUrls,
      getLoadedShops,
      updateShop,
      updateMenu,
      deleteMenu,
      updateOption,
      deleteOption,
      updateMenuSortOrder,
      saveMenuList,
      deleteMenuList,
      newServiceFormatId,
      saveServiceFormat,
      removeServiceFormat,
      unsubscribe: () => {
        unsubscribeShops?.()
        unsubscribeShops = null
        unsubscribeMenus?.()
        unsubscribeMenus = null
        unsubscribeOptions?.()
        unsubscribeOptions = null
        unsubscribeMenuLists?.()
        unsubscribeMenuLists = null
        unsubscribeServiceFormats.forEach((unsubscribe) => unsubscribe())
        unsubscribeServiceFormats.clear()
      },
    }
  })

  return store()
}
