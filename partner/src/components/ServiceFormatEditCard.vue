<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { mdiBicycle, mdiShoppingOutline, mdiSilverwareForkKnife } from '@mdi/js'
import type { BokudeliPartnerMenuList } from '@shokujii/base/stores/partner.js'
import {
  UpsertServiceFormatRequestSchema,
  type UpsertServiceFormatRequest,
} from '@shokujii/common/apis/serviceFormat.js'
import {
  SERVICE_FORMAT_MAX_QUANTITY_MAX,
  SERVICE_FORMAT_MENU_LISTS_PER_PART_MAX,
  hasPart2Hours,
  type PartnerServiceFormat,
  type ServiceFormatType,
} from '@shokujii/common/schemas/PartnerServiceFormat.js'
import WeeklyHoursEditor from '@/components/WeeklyHoursEditor.vue'
import OrderDeadlineEditor from '@/components/OrderDeadlineEditor.vue'
import RangeMinOrdersEditor from '@/components/RangeMinOrdersEditor.vue'
import {
  findServiceFormatFormError,
  newServiceFormatForm,
  toServiceFormatForm,
  toUpsertServiceFormatRequest,
} from '@/utils/serviceFormatForm'

/**
 * 1 つの種類の業態の設定（03 §4.2.3）。保存済みの業態が無ければ「受け付けない」の初期値から始める。
 * 保存は親が Callable で行う
 */
const props = defineProps<{
  shopId: string
  type: ServiceFormatType
  /** 保存済みの業態。未設定は null */
  format: PartnerServiceFormat | null
  /** 選べるメニューリスト（同じ partner のもの） */
  menuLists: BokudeliPartnerMenuList[]
  saving: boolean
}>()

const emit = defineEmits<{
  save: [request: UpsertServiceFormatRequest]
}>()

const { t: $t } = useI18n()

const TYPE_ICONS: Record<ServiceFormatType, string> = {
  delivery: mdiBicycle,
  takeout: mdiShoppingOutline,
  eatin: mdiSilverwareForkKnife,
}

const form = ref(props.format == null ? newServiceFormatForm() : toServiceFormatForm(props.format))
const formRef = ref<{ validate: () => Promise<{ valid: boolean }> }>()
const isValid = ref(false)

// 曜日の時間・配達距離は前後の欄を見て検証するため、変わったら全体を検証し直す
watch(
  () => [form.value.hours, form.value.range_min_orders],
  () => {
    void formRef.value?.validate()
  },
  { deep: true },
)

const menuListOptions = computed(() =>
  props.menuLists.map((menuList) => ({ title: menuList.menu_list_name, value: menuList.menu_list_id })),
)

const showPart2Lists = computed(() => hasPart2Hours(form.value.hours))

const contentError = computed(() => findServiceFormatFormError(form.value, props.type))

const request = computed(() =>
  toUpsertServiceFormatRequest(form.value, { shop_id: props.shopId, service_format_id: props.type }),
)

const canSave = computed(
  () =>
    !props.saving &&
    isValid.value &&
    contentError.value == null &&
    UpsertServiceFormatRequestSchema.safeParse(request.value).success,
)

const maxQuantityRule = (value: string): true | string => {
  const trimmed = value.trim()
  if (trimmed === '') {
    return true
  }
  const number = Number(trimmed)
  return (
    (/^\d+$/.test(trimmed) && number >= 1 && number <= SERVICE_FORMAT_MAX_QUANTITY_MAX) ||
    $t('service_format_edit_card.number_range', [1, SERVICE_FORMAT_MAX_QUANTITY_MAX])
  )
}

const listCountRule = (ids: string[]): true | string =>
  ids.length <= SERVICE_FORMAT_MENU_LISTS_PER_PART_MAX ||
  $t('service_format_edit_card.menu_lists_max', [SERVICE_FORMAT_MENU_LISTS_PER_PART_MAX])

const handleSubmit = (): void => {
  if (canSave.value) {
    emit('save', request.value)
  }
}
</script>

<template>
  <v-form ref="formRef" v-model="isValid" @submit.prevent="handleSubmit">
    <v-card class="my-6" flat>
      <template #title>
        <v-icon size="40" class="text--primary me-3" :icon="TYPE_ICONS[type]" />
        <span>{{ $t(`service_formats.types.${type}`) }}</span>
      </template>
      <v-card-text>
        <v-switch
          v-model="form.is_accepting"
          color="primary"
          :label="
            form.is_accepting ? $t('service_format_edit_card.accepting') : $t('service_format_edit_card.not_accepting')
          "
          :hint="$t(`service_format_edit_card.accepting_hint.${type}`)"
          persistent-hint
        />
      </v-card-text>
      <div :inert="saving">
        <v-card-text>
          <div class="text-subtitle-1">{{ $t(`service_format_edit_card.hours.${type}`) }}</div>
          <weekly-hours-editor v-model="form.hours" />
          <div class="hint-text" v-html="$t('shop.time_hint')"></div>
        </v-card-text>
        <v-card-text>
          <div class="text-subtitle-1 mb-2">{{ $t('service_format_edit_card.deadline') }}</div>
          <order-deadline-editor v-model="form.order_deadline" />
          <div class="hint-text" v-html="$t('shop.deadline_hint')"></div>
        </v-card-text>
        <v-card-text v-if="type === 'delivery'">
          <div class="text-subtitle-1 mb-2">{{ $t('shop.range_min_orders') }}</div>
          <range-min-orders-editor v-model="form.range_min_orders" />
          <div class="hint-text" v-html="$t('shop.range_min_orders_hint')"></div>
        </v-card-text>
        <v-card-text>
          <p v-if="menuLists.length === 0" class="text-body-2 text-error">
            {{ $t('service_format_edit_card.menu_lists_empty') }}
          </p>
          <v-select
            v-else-if="type !== 'eatin'"
            v-model="form.menu_list_id"
            :items="menuListOptions"
            :label="$t('service_format_edit_card.menu_list')"
            :hint="$t('service_format_edit_card.menu_list_hint')"
            persistent-hint
            clearable
          />
          <template v-else>
            <v-select
              v-model="form.menu_list_ids_by_part.part1"
              :items="menuListOptions"
              :label="$t('service_format_edit_card.menu_lists_part', [1])"
              :hint="$t('service_format_edit_card.menu_lists_part_hint')"
              persistent-hint
              multiple
              chips
              closable-chips
              :rules="[listCountRule]"
            />
            <v-select
              v-if="showPart2Lists"
              v-model="form.menu_list_ids_by_part.part2"
              class="mt-4"
              :items="menuListOptions"
              :label="$t('service_format_edit_card.menu_lists_part', [2])"
              :hint="$t('service_format_edit_card.menu_lists_part_hint')"
              persistent-hint
              multiple
              chips
              closable-chips
              :rules="[listCountRule]"
            />
          </template>
        </v-card-text>
        <v-card-text>
          <v-text-field
            v-model="form.max_quantity_per_order"
            inputmode="numeric"
            :label="$t('service_format_edit_card.max_quantity')"
            :hint="$t('service_format_edit_card.max_quantity_hint')"
            persistent-hint
            :rules="[maxQuantityRule]"
          />
        </v-card-text>
      </div>
      <v-card-text>
        <p v-if="contentError != null" class="text-body-2 text-error mb-2" role="alert">
          {{ $t(`service_format_edit_card.content_errors.${contentError}`) }}
        </p>
        <v-btn type="submit" :disabled="!canSave" :loading="saving">{{ $t('service_format_edit_card.save') }}</v-btn>
      </v-card-text>
    </v-card>
  </v-form>
</template>

<style lang="css" scoped>
.hint-text {
  font-size: 13px;
  margin-top: 8px;
}
</style>
