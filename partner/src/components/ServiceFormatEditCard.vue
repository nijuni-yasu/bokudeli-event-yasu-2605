<script setup lang="ts">
import type { BokudeliPartnerMenuList } from '@shokujii/base/stores/partner.js'
import { useValidators } from '@shokujii/base/composable/validators.js'
import {
  UpsertServiceFormatRequestSchema,
  type UpsertServiceFormatRequest,
} from '@shokujii/common/apis/serviceFormat.js'
import {
  SERVICE_FORMAT_DAYS_BEFORE_MAX,
  SERVICE_FORMAT_MAX_QUANTITY_MAX,
  SERVICE_FORMAT_MENU_LISTS_MAX,
  SERVICE_FORMAT_MINUTES_BEFORE_MAX,
  SERVICE_FORMAT_NAME_MAX,
  SERVICE_FORMAT_VALUES,
  findServiceFormatCombinationError,
} from '@shokujii/common/schemas/PartnerServiceFormat.js'
import { useI18n } from 'vue-i18n'
import { toUpsertServiceFormatRequest, type ServiceFormatForm } from '@/utils/serviceFormatForm'

const { requiredValidator, maxLengthValidator } = useValidators()
const { t: $t } = useI18n()
/** 0 日曜 … 6 土曜 */
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6]

const form = defineModel<ServiceFormatForm>({ required: true })
const saving = defineModel<boolean>('saving', { required: true })

const props = defineProps<{
  shopId: string
  serviceFormatId: string
  create: boolean
  /** 選べるメニューリスト（同じ partner のもの） */
  menuLists: BokudeliPartnerMenuList[]
}>()

const emit = defineEmits<{
  save: [request: UpsertServiceFormatRequest]
  cancel: []
}>()

const isValid = ref(false)

/** 15 分刻み。24:00 は保存できないため 23:45 まで */
const TIME_OPTIONS = [...Array(24 * 4)].map((_, i) => {
  const hours = `${Math.floor(i / 4)}`.padStart(2, '0')
  const minutes = `${(i % 4) * 15}`.padStart(2, '0')
  return `${hours}:${minutes}`
})

const typeOptions = computed(() =>
  SERVICE_FORMAT_VALUES.map((value) => ({ title: $t(`service_formats.types.${value}`), value })),
)

const daysBeforeOptions = computed(() =>
  [...Array(SERVICE_FORMAT_DAYS_BEFORE_MAX + 1)].map((_, days) => ({
    title:
      days === 0
        ? $t('service_format_edit_card.deadline_same_day')
        : $t('service_format_edit_card.deadline_days_before_item', [days]),
    value: days,
  })),
)

const menuListOptions = computed(() =>
  props.menuLists.map((menuList) => ({ title: menuList.menu_list_name, value: menuList.menu_list_id })),
)

const integerRangeRule = (min: number, max: number, optional: boolean) => (value: string) => {
  const trimmed = value.trim()
  if (optional && trimmed === '') {
    return true
  }
  const number = Number(trimmed)
  return (
    (/^\d+$/.test(trimmed) && number >= min && number <= max) || $t('service_format_edit_card.number_range', [min, max])
  )
}

const request = computed(() =>
  toUpsertServiceFormatRequest(form.value, {
    shop_id: props.shopId,
    service_format_id: props.serviceFormatId,
    create: props.create,
  }),
)

const isTimeOrderValid = computed(() => findServiceFormatCombinationError(request.value) !== 'time_order')

const canSave = computed(
  () =>
    !saving.value &&
    isValid.value &&
    isTimeOrderValid.value &&
    UpsertServiceFormatRequestSchema.safeParse(request.value).success,
)

const handleSubmit = (): void => {
  if (!canSave.value) {
    return
  }
  emit('save', request.value)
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
            v-model="form.name"
            :label="$t('service_format_edit_card.name')"
            :hint="$t('service_format_edit_card.name_hint')"
            persistent-hint
            :rules="[requiredValidator, (v: string) => maxLengthValidator(v, SERVICE_FORMAT_NAME_MAX)]"
          />
          <div>
            <div class="text-subtitle-1 mb-1">{{ $t('service_format_edit_card.type') }}</div>
            <v-btn-toggle v-model="form.service_format" mandatory color="primary" variant="outlined" divided>
              <v-btn v-for="option in typeOptions" :key="option.value" :value="option.value">
                {{ option.title }}
              </v-btn>
            </v-btn-toggle>
          </div>
          <div>
            <div class="text-subtitle-1 mb-1">{{ $t('service_format_edit_card.weekdays') }}</div>
            <v-chip-group v-model="form.weekdays" multiple column selected-class="text-primary">
              <v-chip v-for="day in WEEKDAYS" :key="day" :value="day" filter variant="outlined">
                {{ $t(`day_of_week_short[${day}]`) }}
              </v-chip>
            </v-chip-group>
            <p v-if="form.weekdays.length === 0" class="text-caption text-error">
              {{ $t('service_format_edit_card.weekdays_required') }}
            </p>
          </div>
          <div class="d-flex ga-4">
            <v-select
              v-model="form.time_start"
              :items="TIME_OPTIONS"
              :label="$t('service_format_edit_card.time_start')"
              hide-details
            />
            <v-select
              v-model="form.time_end"
              :items="TIME_OPTIONS"
              :label="$t('service_format_edit_card.time_end')"
              hide-details
            />
          </div>
          <p v-if="!isTimeOrderValid" class="text-caption text-error mt-n2">
            {{ $t('service_format_edit_card.time_end_after_start') }}
          </p>
          <div>
            <p v-if="menuLists.length === 0" class="text-body-2 text-error">
              {{ $t('service_format_edit_card.menu_lists_empty') }}
            </p>
            <v-select
              v-else
              v-model="form.menu_list_ids"
              :items="menuListOptions"
              :label="$t('service_format_edit_card.menu_lists')"
              :hint="$t('service_format_edit_card.menu_lists_hint')"
              persistent-hint
              multiple
              chips
              closable-chips
              :rules="[
                (v: string[]) => v.length > 0 || $t('service_format_edit_card.menu_lists_required'),
                (v: string[]) =>
                  v.length <= SERVICE_FORMAT_MENU_LISTS_MAX ||
                  $t('service_format_edit_card.number_range', [1, SERVICE_FORMAT_MENU_LISTS_MAX]),
              ]"
            />
          </div>
          <div>
            <div class="text-subtitle-1 mb-1">{{ $t('service_format_edit_card.deadline') }}</div>
            <div v-if="form.service_format === 'delivery'" class="d-flex ga-4">
              <v-select
                v-model="form.days_before"
                :items="daysBeforeOptions"
                :label="$t('service_format_edit_card.deadline_days_before')"
                hide-details
              />
              <v-select
                v-model="form.deadline_time"
                :items="TIME_OPTIONS"
                :label="$t('service_format_edit_card.deadline_time')"
                hide-details
              />
            </div>
            <v-text-field
              v-else
              v-model="form.minutes_before"
              inputmode="numeric"
              :label="$t('service_format_edit_card.deadline_minutes_before')"
              :hint="$t('service_format_edit_card.deadline_minutes_before_hint')"
              persistent-hint
              :rules="[integerRangeRule(1, SERVICE_FORMAT_MINUTES_BEFORE_MAX, false)]"
            />
          </div>
          <v-text-field
            v-model="form.max_quantity_per_order"
            inputmode="numeric"
            :label="$t('service_format_edit_card.max_quantity')"
            :hint="$t('service_format_edit_card.max_quantity_hint')"
            persistent-hint
            :rules="[integerRangeRule(1, SERVICE_FORMAT_MAX_QUANTITY_MAX, true)]"
          />
        </div>
      </v-card-text>
      <template #actions>
        <v-spacer />
        <v-btn variant="plain" :disabled="saving" @click="emit('cancel')">
          {{ $t('service_format_edit_card.cancel') }}
        </v-btn>
        <v-btn type="submit" :disabled="!canSave" :loading="saving" variant="tonal">
          {{ $t('service_format_edit_card.save') }}
        </v-btn>
      </template>
    </v-card>
  </v-form>
</template>
