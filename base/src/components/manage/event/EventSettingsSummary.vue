<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { mdiChevronRight } from '@mdi/js'
import { type BokudeliEvent } from '@shokujii/base/stores/event.js'
import { convertToDatetimeWeekdayShort, convertToDuration } from '@shokujii/common/utils/datetime.js'
import { convertNumberToYen } from '@shokujii/common/utils/converter.js'
import {
  getEventPickupEndDatetime,
  getEventPickupStartDatetime,
  isEventPickupEndSpecified,
} from '@shokujii/common/utils/eventPickup.js'
import { isOrganizerDeadlineApplied } from '@shokujii/common/utils/eventShopDeadline.js'

/**
 * 主催者がイベントに設定した内容の一覧（閲覧専用・#2529）。
 * 管理画面の概要タブに置き、まとまりごとに設定画面の該当ステップへのリンクを付ける。
 * リンク先は各アプリのルーターで作って渡す（base から app の router に依存しないため）。
 */
const props = defineProps<{
  event: BokudeliEvent
  /** 設定画面「イベント詳細」ステップへのパス */
  detailsPath: string
  /** 設定画面「店舗への連絡事項」ステップへのパス */
  shopNoticePath: string
}>()

const { t: $t } = useI18n()

type SummaryRow = { label: string; value: string }
type SummarySection = { title: string; to: string; rows: SummaryRow[] }

const orNotSet = (value: string | undefined | null): string =>
  value != null && value.trim() !== '' ? value : $t('event_settings_summary.not_set')

const paymentText = computed(() => {
  const e = props.event
  if (e.event_payment === 'community_bill') {
    const settings = e.community_bill_settings
    if (settings?.type === 'discount') {
      return $t('event_settings_summary.payment_discount', { amount: convertNumberToYen(settings.off_amount) })
    }
    return $t('event_settings_summary.payment_free')
  }
  return $t(`payment.${e.event_payment}`)
})

const minimumParticipantsText = computed(() => {
  const mp = props.event.minimum_participants
  if (mp == null) {
    return $t('event_settings_summary.minimum_participants_off')
  }
  return $t('event_settings_summary.minimum_participants_value', {
    count: mp.count,
    datetime: convertToDatetimeWeekdayShort(mp.judgment_datetime),
  })
})

const pickupText = computed(() => {
  const e = props.event
  const window = convertToDuration(getEventPickupStartDatetime(e), getEventPickupEndDatetime(e))
  return isEventPickupEndSpecified(e) ? $t('event_settings_summary.pickup_end_specified', { window }) : window
})

const deadlineText = computed(() => {
  const e = props.event
  const deadline = convertToDatetimeWeekdayShort(e.event_deadline_datetime)
  if (isOrganizerDeadlineApplied(e) && e.event_shop_deadline_datetime != null) {
    return $t('event_settings_summary.deadline_specified', {
      datetime: deadline,
      shopDeadline: convertToDatetimeWeekdayShort(e.event_shop_deadline_datetime),
    })
  }
  return deadline
})

const organizerText = computed(() => {
  const e = props.event
  const parts = [e.organizer_fullname, e.organizer_company, e.organizer_email].filter(
    (v): v is string => v != null && v.trim() !== '',
  )
  return orNotSet(parts.join(' / '))
})

const billText = computed(() => {
  const e = props.event
  const parts = [e.bill_fullname, e.bill_email].filter((v): v is string => v != null && v.trim() !== '')
  return orNotSet(parts.join(' / '))
})

const sections = computed<SummarySection[]>(() => {
  const e = props.event
  const detailRows: SummaryRow[] = [
    { label: $t('event_settings_summary.payment'), value: paymentText.value },
    {
      label: $t('event_settings_summary.max_people'),
      value: $t('event_settings_summary.max_people_value', { count: e.event_max_people }),
    },
    { label: $t('event_settings_summary.minimum_participants'), value: minimumParticipantsText.value },
    {
      label: $t('event_settings_summary.visibility'),
      value: e.is_public ? $t('event_detail.public') : $t('event_detail.private'),
    },
  ]
  if (e.event_payment === 'community_bill') {
    detailRows.push({ label: $t('event_settings_summary.bill'), value: billText.value })
  }
  return [
    {
      title: $t('event_settings_summary.section_details'),
      to: props.detailsPath,
      rows: detailRows,
    },
    {
      title: $t('event_settings_summary.section_shop_notice'),
      to: props.shopNoticePath,
      rows: [
        { label: $t('event_settings_summary.pickup_end'), value: pickupText.value },
        { label: $t('event_settings_summary.deadline'), value: deadlineText.value },
        { label: $t('event_settings_summary.organizer_memo'), value: orNotSet(e.organizer_memo) },
        { label: $t('event_settings_summary.organizer'), value: organizerText.value },
        { label: $t('event_settings_summary.phone_personal'), value: orNotSet(e.organizer_phone_personal) },
        { label: $t('event_settings_summary.phone_company'), value: orNotSet(e.organizer_phone_company) },
      ],
    },
  ]
})
</script>

<template>
  <v-card variant="outlined" class="event-settings-summary">
    <v-card-title class="text-h6">{{ $t('event_settings_summary.title') }}</v-card-title>
    <template v-for="section in sections" :key="section.title">
      <v-divider />
      <div class="d-flex align-center justify-space-between px-4 pt-3">
        <span class="text-subtitle-1 font-weight-bold">{{ section.title }}</span>
        <v-btn variant="text" size="small" color="primary" :to="section.to" :append-icon="mdiChevronRight">
          {{ $t('event_settings_summary.open_settings') }}
        </v-btn>
      </div>
      <dl class="px-4 pb-3">
        <div v-for="row in section.rows" :key="row.label" class="event-settings-summary__row">
          <dt class="text-medium-emphasis">{{ row.label }}</dt>
          <dd>{{ row.value }}</dd>
        </div>
      </dl>
    </template>
  </v-card>
</template>

<style scoped>
.event-settings-summary__row {
  display: grid;
  grid-template-columns: 12rem 1fr;
  gap: 0.25rem 1rem;
  padding: 0.375rem 0;
}

.event-settings-summary__row dd {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
}

@media (max-width: 599px) {
  .event-settings-summary__row {
    grid-template-columns: 1fr;
  }
}
</style>
