<script setup lang="ts">
import { getAuth } from 'firebase/auth'
import { useI18n } from 'vue-i18n'
import { mdiDelete, mdiPlus, mdiStorefrontOutline } from '@mdi/js'
import { usePartnerStore } from '@shokujii/base/stores/partner.js'
import { useNotification } from '@shokujii/base/composable/notification.js'
import type { UpsertServiceFormatRequest } from '@shokujii/common/apis/serviceFormat.js'
import {
  SERVICE_FORMATS_PER_SHOP_MAX,
  type PartnerServiceFormat,
} from '@shokujii/common/schemas/PartnerServiceFormat.js'
import ServiceFormatEditCard from '@/components/ServiceFormatEditCard.vue'
import {
  newServiceFormatForm,
  serviceFormatErrorKey,
  toServiceFormatForm,
  type ServiceFormatForm,
} from '@/utils/serviceFormatForm'

/** 業態を設定する店舗（保存済みの店舗だけ） */
const props = defineProps<{ shopId: string }>()

const notification = useNotification()
const { t: $t } = useI18n()

const partnerId = getAuth().currentUser?.uid ?? ''
const partnerStore = usePartnerStore(partnerId)

/**
 * null = 読み込み中。メニューリストも読み込むまで null にする。
 * リストが未取得のまま編集を開くと、すべてのリストを削除済みとみなして選択から外してしまうため（PR #2579 RC-4）
 */
const formats = computed<PartnerServiceFormat[] | null>(() => {
  const byShop = partnerStore.serviceFormatsByShop
  return byShop == null || partnerStore.menuLists == null ? null : (byShop.get(props.shopId) ?? [])
})
const menuLists = computed(() => partnerStore.menuLists ?? [])
const menuListNameById = computed(
  () => new Map(menuLists.value.map((menuList) => [menuList.menu_list_id, menuList.menu_list_name])),
)

const weekdaysLabel = (format: PartnerServiceFormat): string =>
  format.weekdays.map((day) => $t(`day_of_week_short[${day}]`)).join('・')

const deadlineLabel = (format: PartnerServiceFormat): string => {
  const deadline = format.order_deadline
  if (deadline.kind === 'minutes_before') {
    return $t('service_formats.deadline_minutes_before', [deadline.minutes_before])
  }
  return deadline.days_before === 0
    ? $t('service_formats.deadline_same_day', [deadline.time])
    : $t('service_formats.deadline_days_before', [deadline.days_before, deadline.time])
}

const menuListLabel = (menuListId: string): string =>
  menuListNameById.value.get(menuListId) ?? $t('service_formats.menu_list_missing')

type EditTarget = { serviceFormatId: string; create: boolean; form: ServiceFormatForm }
const target = ref<EditTarget | null>(null)
const isSaving = ref(false)
const dialog = computed({
  get: () => target.value != null,
  set: (value) => {
    if (!value) {
      target.value = null
    }
  },
})

const canAdd = computed(() => formats.value != null && formats.value.length < SERVICE_FORMATS_PER_SHOP_MAX)

const openNew = (): void => {
  target.value = {
    serviceFormatId: partnerStore.newServiceFormatId(props.shopId),
    create: true,
    form: newServiceFormatForm(),
  }
}

/** 編集を開くときに、削除されたメニューリストを選択から外しておく */
const openEdit = (format: PartnerServiceFormat): void => {
  if (partnerStore.menuLists == null) {
    return
  }
  const form = toServiceFormatForm(format)
  form.menu_list_ids = form.menu_list_ids.filter((id) => menuListNameById.value.has(id))
  target.value = { serviceFormatId: format.id, create: false, form }
}

const save = async (request: UpsertServiceFormatRequest): Promise<void> => {
  if (isSaving.value) {
    return
  }
  isSaving.value = true
  try {
    await partnerStore.saveServiceFormat(request)
    notification.show($t('service_formats.saved'), 'success')
    dialog.value = false
  } catch (e) {
    console.error(e)
    notification.show(
      $t(serviceFormatErrorKey(e, 'service_formats.errors.save'), [SERVICE_FORMATS_PER_SHOP_MAX]),
      'error',
    )
  } finally {
    isSaving.value = false
  }
}

const remove = async (format: PartnerServiceFormat): Promise<void> => {
  if (!window.confirm($t('service_formats.delete_confirm', [format.name]))) {
    return
  }
  try {
    await partnerStore.removeServiceFormat(props.shopId, format.id)
    notification.show($t('service_formats.deleted'), 'success')
  } catch (e) {
    console.error(e)
    notification.show($t(serviceFormatErrorKey(e, 'service_formats.errors.delete')), 'error')
  }
}
</script>

<template>
  <v-card class="my-10" flat>
    <template #title>
      <v-icon size="40" class="text--primary me-3" :icon="mdiStorefrontOutline" />
      <span>{{ $t('service_formats.title') }}</span>
    </template>
    <v-card-text>
      <p class="service-formats-intro text-body-2 text-medium-emphasis">{{ $t('service_formats.intro') }}</p>
      <v-btn class="mt-4" color="primary" :prepend-icon="mdiPlus" :disabled="!canAdd" @click="openNew">
        {{ $t('service_formats.add') }}
      </v-btn>
    </v-card-text>
    <v-card-text>
      <v-progress-circular v-if="formats == null" indeterminate color="primary" />
      <template v-else-if="formats.length === 0">
        <p class="text-medium-emphasis">{{ $t('service_formats.empty') }}</p>
        <p class="text-body-2 text-medium-emphasis">{{ $t('service_formats.intro_no_format') }}</p>
      </template>
      <div v-else class="d-flex flex-column ga-3">
        <v-card
          v-for="format in formats"
          :key="format.id"
          class="service-format-row"
          variant="outlined"
          tabindex="0"
          role="button"
          @click="openEdit(format)"
          @keydown.enter="openEdit(format)"
        >
          <div class="d-flex align-start ga-2 pa-4">
            <div class="service-format-row__body">
              <div class="d-flex align-center ga-2">
                <v-chip size="small" label color="primary">
                  {{ $t(`service_formats.types.${format.service_format}`) }}
                </v-chip>
                <span class="text-h6">{{ format.name }}</span>
              </div>
              <div class="text-body-2 mt-1">
                {{ weekdaysLabel(format) }}
                {{ $t('service_formats.time_range', [format.time_start, format.time_end]) }}
                ／ {{ deadlineLabel(format) }}
                <template v-if="format.max_quantity_per_order != null">
                  ／ {{ $t('service_formats.max_quantity', [format.max_quantity_per_order]) }}
                </template>
              </div>
              <div class="d-flex flex-wrap ga-1 mt-2">
                <v-chip
                  v-for="menuListId in format.menu_list_ids"
                  :key="menuListId"
                  size="small"
                  label
                  variant="tonal"
                  :color="menuListNameById.has(menuListId) ? undefined : 'warning'"
                >
                  {{ menuListLabel(menuListId) }}
                </v-chip>
              </div>
            </div>
            <v-btn
              :icon="mdiDelete"
              :aria-label="$t('service_formats.delete')"
              variant="text"
              size="small"
              @click.stop="remove(format)"
              @keydown.enter.stop
            />
          </div>
        </v-card>
      </div>
    </v-card-text>
  </v-card>
  <v-dialog v-if="target != null" v-model="dialog" :persistent="isSaving" max-width="600px">
    <ServiceFormatEditCard
      v-model="target.form"
      v-model:saving="isSaving"
      :shop-id="shopId"
      :service-format-id="target.serviceFormatId"
      :create="target.create"
      :menu-lists="menuLists"
      @save="save"
      @cancel="dialog = false"
    >
      <template #title>
        {{ target.create ? $t('service_formats.add') : $t('service_formats.edit') }}
      </template>
    </ServiceFormatEditCard>
  </v-dialog>
</template>

<style scoped lang="scss">
.service-format-row {
  cursor: pointer;
}

.service-formats-intro {
  white-space: pre-line;
}

.service-format-row__body {
  flex-grow: 1;
  min-width: 0;
}
</style>
