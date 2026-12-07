<script setup lang="ts">
import { getAuth } from 'firebase/auth'
import { useI18n } from 'vue-i18n'
import { usePartnerStore, BokudeliPartnerMenu, BokudeliPartnerMenuList } from '@shokujii/base/stores/partner.js'
import { hasUnfinishedEventUsingMenuList } from '@shokujii/base/stores/event.js'
import MenuListEditCard from '@/components/MenuListEditCard.vue'
import { mdiPlus, mdiDelete } from '@mdi/js'
import { useNotification } from '@shokujii/base/composable/notification.js'
import { getServiceFormatMenuListIds } from '@shokujii/common/schemas/PartnerServiceFormat.js'

const notification = useNotification()
const { t: $t } = useI18n()

const partnerId = getAuth().currentUser?.uid ?? ''
const partnerStore = usePartnerStore(partnerId)

const menus = computed<BokudeliPartnerMenu[]>(() => partnerStore.menus ?? [])
/**
 * null = 読み込み中。メニューも読み込むまで null にする。
 * メニューが未取得のまま編集を開くと、すべてのメニューを削除済みとみなしてリストを空にしてしまうため（PR #2579 RC-1）
 */
const menuLists = computed<BokudeliPartnerMenuList[] | null>(() =>
  partnerStore.menus == null ? null : partnerStore.menuLists,
)

const menuById = computed(() => new Map(menus.value.map((menu) => [menu.menu_id, menu])))

/**
 * リスト ID → そのリストを使っている業態の名前（例: デリバリー（○○店））。null = 業態の読み込み中。
 * 受け付けていない業態も数える。画面で使用中の表示に使い、購読も画面を開いた時点で始める
 */
const formatNamesByMenuList = computed<Map<string, string[]> | null>(() => {
  const formatsByShop = partnerStore.serviceFormatsByShop
  if (formatsByShop == null) {
    return null
  }
  const shopNames = new Map((partnerStore.shops ?? []).map((shop) => [shop.shop_id, shop.shop_name ?? '']))
  const result = new Map<string, string[]>()
  for (const format of [...formatsByShop.values()].flat()) {
    const name = $t('menu_lists.format_name', [
      $t(`service_formats.types.${format.service_format_id}`),
      shopNames.get(format.shop_id) ?? '',
    ])
    for (const menuListId of getServiceFormatMenuListIds(format)) {
      result.set(menuListId, [...(result.get(menuListId) ?? []), name])
    }
  }
  return result
})

/** リスト内のメニューのうち、今もあるもの（削除されたメニューは表示しない） */
const activeMenusOf = (menuList: BokudeliPartnerMenuList): BokudeliPartnerMenu[] =>
  menuList.menu_ids.flatMap((menuId) => {
    const menu = menuById.value.get(menuId)
    return menu == null ? [] : [menu]
  })

const hasMissingMenus = (menuList: BokudeliPartnerMenuList): boolean =>
  partnerStore.menus != null && activeMenusOf(menuList).length < menuList.menu_ids.length

const targetMenuList: Ref<BokudeliPartnerMenuList | null> = ref(null)
const isCreating = ref(false)
const isSaving = ref(false)
const menuListDialog = computed({
  get: () => targetMenuList.value != null,
  set: (value) => {
    if (!value) {
      targetMenuList.value = null
    }
  },
})

const openNewMenuList = (): void => {
  isCreating.value = true
  targetMenuList.value = new BokudeliPartnerMenuList(partnerId, null, {})
}

/** 編集を開くときに、削除されたメニューをリストから外しておく */
const openMenuList = (menuList: BokudeliPartnerMenuList): void => {
  if (partnerStore.menus == null) {
    return
  }
  isCreating.value = false
  targetMenuList.value = new BokudeliPartnerMenuList(partnerId, menuList.menu_list_id, {
    ...menuList,
    menu_ids: activeMenusOf(menuList).map((menu) => menu.menu_id),
  })
}

const saveMenuList = async (menuList: BokudeliPartnerMenuList): Promise<void> => {
  if (isSaving.value) {
    return
  }
  isSaving.value = true
  try {
    // 同じ店舗の、削除されていないメニューだけを保存できる（03 §5.5）
    if (partnerStore.menus == null || menuList.menu_ids.some((menuId) => !menuById.value.has(menuId))) {
      notification.show($t('menu_lists.save_error_missing_menu'), 'error')
      return
    }
    if (!menuList.isValidForDatabase()) {
      notification.show($t('menu_lists.save_error'), 'error')
      return
    }
    await partnerStore.saveMenuList(menuList)
    notification.show($t('menu_lists.saved'), 'success')
    menuListDialog.value = false
  } catch (e) {
    console.error(e)
    notification.show($t('menu_lists.save_error'), 'error')
  } finally {
    isSaving.value = false
  }
}

/** 業態・未終了のイベントで使っているリストは削除できない（03 §5.5） */
const onDeleteMenuList = async (menuList: BokudeliPartnerMenuList): Promise<void> => {
  if (formatNamesByMenuList.value == null) {
    notification.show($t('menu_lists.delete_error_loading'), 'error')
    return
  }
  const usingFormatNames = formatNamesByMenuList.value.get(menuList.menu_list_id) ?? []
  if (usingFormatNames.length > 0) {
    notification.show($t('menu_lists.delete_error_in_use', [usingFormatNames.join('」「')]), 'error')
    return
  }
  if (!window.confirm($t('menu_lists.delete_confirm', [menuList.menu_list_name]))) {
    return
  }
  try {
    // 申請後のイベントはリストを変えられないため、承認時にメニューが空にならないよう残す（03 §5.5）
    if (await hasUnfinishedEventUsingMenuList(partnerId, menuList.menu_list_id)) {
      notification.show($t('menu_lists.delete_error_in_event'), 'error')
      return
    }
    await partnerStore.deleteMenuList(menuList.menu_list_id)
    notification.show($t('menu_lists.deleted'), 'success')
  } catch (e) {
    console.error(e)
    notification.show($t('menu_lists.delete_error'), 'error')
  }
}
</script>

<template>
  <v-row class="justify-center">
    <v-col cols="12" class="px-0">
      <div class="ma-4 d-flex justify-start align-center">
        <v-btn color="primary" size="x-large" :prepend-icon="mdiPlus" @click="openNewMenuList">
          {{ $t('menu_lists.add') }}
        </v-btn>
      </div>
      <p class="menu-lists-intro mx-4 text-body-2 text-medium-emphasis">{{ $t('menu_lists.intro') }}</p>
      <div class="ma-4">
        <v-progress-circular v-if="menuLists == null" indeterminate color="primary" />
        <p v-else-if="menuLists.length === 0" class="text-medium-emphasis">{{ $t('menu_lists.empty') }}</p>
        <div v-else class="d-flex flex-column ga-3">
          <v-card
            v-for="menuList in menuLists"
            :key="menuList.menu_list_id"
            class="menu-list-row"
            tabindex="0"
            role="button"
            @click="openMenuList(menuList)"
            @keydown.enter="openMenuList(menuList)"
          >
            <div class="d-flex align-start ga-2 pa-4">
              <div class="menu-list-row__body">
                <div class="text-h6">{{ menuList.menu_list_name }}</div>
                <div class="text-body-2 text-medium-emphasis">
                  {{ $t('menu_lists.menu_count', [activeMenusOf(menuList).length]) }}
                </div>
                <div class="d-flex flex-wrap ga-1 mt-2">
                  <v-chip
                    v-for="menu in activeMenusOf(menuList)"
                    :key="menu.menu_id"
                    size="small"
                    label
                    color="primary"
                    variant="tonal"
                  >
                    {{ menu.menu_name }}
                  </v-chip>
                </div>
                <div v-if="hasMissingMenus(menuList)" class="text-body-2 text-warning mt-2">
                  {{ $t('menu_lists.missing_menus') }}
                </div>
                <div
                  v-if="(formatNamesByMenuList?.get(menuList.menu_list_id) ?? []).length > 0"
                  class="text-body-2 text-medium-emphasis mt-2"
                >
                  {{ $t('menu_lists.used_by', [formatNamesByMenuList?.get(menuList.menu_list_id)?.join('、')]) }}
                </div>
              </div>
              <v-btn
                :icon="mdiDelete"
                :aria-label="$t('menu_lists.delete')"
                variant="text"
                size="small"
                @click.stop="onDeleteMenuList(menuList)"
                @keydown.enter.stop
              />
            </div>
          </v-card>
        </div>
      </div>
    </v-col>
  </v-row>
  <v-dialog v-if="targetMenuList != null" v-model="menuListDialog" :persistent="isSaving" max-width="600px">
    <MenuListEditCard
      v-model="targetMenuList"
      v-model:saving="isSaving"
      :menus="menus"
      @save="saveMenuList"
      @cancel="menuListDialog = false"
    >
      <template #title>
        {{ isCreating ? $t('menu_lists.add') : $t('menu_lists.edit') }}
      </template>
    </MenuListEditCard>
  </v-dialog>
</template>

<style scoped lang="scss">
.menu-list-row {
  cursor: pointer;
}

.menu-lists-intro {
  white-space: pre-line;
}

.menu-list-row__body {
  flex-grow: 1;
  min-width: 0;
}
</style>
