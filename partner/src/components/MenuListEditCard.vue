<script setup lang="ts">
import type { BokudeliPartnerMenu, BokudeliPartnerMenuList } from '@shokujii/base/stores/partner.js'
import { useValidators } from '@shokujii/base/composable/validators.js'
import { MENU_LIST_MENUS_MAX, MENU_LIST_NAME_MAX } from '@shokujii/common/schemas/PartnerMenuList.js'
import { priceString } from '@shokujii/base/schemes/converter'
import { mdiArrowDown, mdiArrowUp, mdiClose } from '@mdi/js'
import { useI18n } from 'vue-i18n'

const { requiredValidator, maxLengthValidator } = useValidators()
const { t: $t } = useI18n()

const menuList = defineModel<BokudeliPartnerMenuList>({ required: true })
const saving = defineModel<boolean>('saving', { required: true })

/** 選べるメニュー（同じ店舗の、削除されていないメニュー） */
const props = defineProps<{ menus: BokudeliPartnerMenu[] }>()

const emit = defineEmits<{
  save: [menuList: BokudeliPartnerMenuList]
  cancel: []
}>()

const isValid = ref(false)

const menuById = computed(() => new Map(props.menus.map((menu) => [menu.menu_id, menu])))

const selectedMenus = computed(() =>
  menuList.value.menu_ids.flatMap((menuId) => {
    const menu = menuById.value.get(menuId)
    return menu == null ? [] : [menu]
  }),
)

const isSelected = (menuId: string): boolean => menuList.value.menu_ids.includes(menuId)

const isFull = computed(() => menuList.value.menu_ids.length >= MENU_LIST_MENUS_MAX)

const toggleMenu = (menuId: string, selected: boolean | null): void => {
  if (selected === true) {
    if (isSelected(menuId) || isFull.value) {
      return
    }
    menuList.value.menu_ids = [...menuList.value.menu_ids, menuId]
    return
  }
  menuList.value.menu_ids = menuList.value.menu_ids.filter((id) => id !== menuId)
}

const moveMenu = (index: number, offset: -1 | 1): void => {
  const target = index + offset
  const ids = [...menuList.value.menu_ids]
  if (target < 0 || target >= ids.length) {
    return
  }
  const current = ids[index]
  const swapped = ids[target]
  if (current == null || swapped == null) {
    return
  }
  ids[index] = swapped
  ids[target] = current
  menuList.value.menu_ids = ids
}

const menuCountMessage = computed(() => {
  if (menuList.value.menu_ids.length === 0) {
    return $t('menu_list_edit_card.error_menu_required')
  }
  if (isFull.value) {
    return $t('menu_list_edit_card.menu_limit', [MENU_LIST_MENUS_MAX])
  }
  return ''
})

const canSave = computed(() => !saving.value && isValid.value && menuList.value.isValidForDatabase())

const handleSubmit = (): void => {
  if (!canSave.value) {
    return
  }
  emit('save', menuList.value)
}
</script>

<template>
  <v-form v-model="isValid" @submit.prevent="handleSubmit">
    <v-card class="pa-4">
      <template #title>
        <div class="text-h4">
          <slot name="title" />
        </div>
      </template>
      <v-card-text>
        <div class="d-flex flex-column ga-4" :inert="saving">
          <v-text-field
            v-model="menuList.menu_list_name"
            :label="$t('menu_list_edit_card.name')"
            :hint="$t('menu_list_edit_card.name_hint')"
            persistent-hint
            :rules="[requiredValidator, (v: string) => maxLengthValidator(v, MENU_LIST_NAME_MAX)]"
          />
          <div>
            <div class="text-subtitle-1 mb-1">{{ $t('menu_list_edit_card.selected_menus') }}</div>
            <p v-if="selectedMenus.length === 0" class="text-body-2 text-medium-emphasis">
              {{ $t('menu_list_edit_card.selected_empty') }}
            </p>
            <v-list v-else density="compact" class="menu-list-edit-card__selected">
              <v-list-item
                v-for="(menu, index) in selectedMenus"
                :key="menu.menu_id"
                :title="`${index + 1}. ${menu.menu_name}`"
              >
                <template #append>
                  <v-btn
                    :icon="mdiArrowUp"
                    :aria-label="$t('menu_list_edit_card.move_up')"
                    :disabled="index === 0"
                    variant="text"
                    size="small"
                    @click="moveMenu(index, -1)"
                  />
                  <v-btn
                    :icon="mdiArrowDown"
                    :aria-label="$t('menu_list_edit_card.move_down')"
                    :disabled="index === selectedMenus.length - 1"
                    variant="text"
                    size="small"
                    @click="moveMenu(index, 1)"
                  />
                  <v-btn
                    :icon="mdiClose"
                    :aria-label="$t('menu_list_edit_card.remove')"
                    variant="text"
                    size="small"
                    @click="toggleMenu(menu.menu_id, false)"
                  />
                </template>
              </v-list-item>
            </v-list>
            <p class="text-caption text-error mt-1">{{ menuCountMessage }}</p>
          </div>
          <div>
            <div class="text-subtitle-1 mb-1">{{ $t('menu_list_edit_card.all_menus') }}</div>
            <p v-if="menus.length === 0" class="text-body-2 text-medium-emphasis">
              {{ $t('menu_list_edit_card.no_menus') }}
            </p>
            <v-checkbox
              v-for="menu in menus"
              :key="menu.menu_id"
              :model-value="isSelected(menu.menu_id)"
              :disabled="!isSelected(menu.menu_id) && isFull"
              density="compact"
              hide-details
              @update:model-value="toggleMenu(menu.menu_id, $event)"
            >
              <template #label>
                <span>{{ menu.menu_name }}</span>
                <span class="text-medium-emphasis ms-2">¥{{ priceString(menu.menu_price) }}</span>
              </template>
            </v-checkbox>
          </div>
        </div>
      </v-card-text>
      <template #actions>
        <v-spacer />
        <v-btn variant="plain" :disabled="saving" @click="emit('cancel')">{{ $t('menu_list_edit_card.close') }}</v-btn>
        <v-btn type="submit" :disabled="!canSave" :loading="saving" variant="tonal">
          {{ $t('menu_list_edit_card.submit') }}
        </v-btn>
      </template>
    </v-card>
  </v-form>
</template>

<style scoped lang="scss">
.menu-list-edit-card__selected {
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 4px;
}
</style>
