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

/** value が null のときは「未設定」を薄く出す。note は値の下に小さく添える補足 */
type SummaryRow = { label: string; value: string | null; note?: string }
type SummarySection = { title: string; to: string; rows: SummaryRow[] }

const orNull = (value: string | undefined | null): string | null =>
  value != null && value.trim() !== '' ? value : null

/** 空でない値だけを改行でつなぐ（主催者・請求先を 1 行 1 項目で見せる） */
const joinLines = (values: (string | undefined | null)[]): string | null => {
  const lines = values.filter((v): v is string => orNull(v) != null)
  return lines.length > 0 ? lines.join('\n') : null
}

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

const pickupRow = computed<SummaryRow>(() => {
  const e = props.event
  return {
    label: $t('event_settings_summary.pickup_end'),
    value: convertToDuration(getEventPickupStartDatetime(e), getEventPickupEndDatetime(e)),
    note: isEventPickupEndSpecified(e) ? $t('event_settings_summary.pickup_end_note') : undefined,
  }
})

const deadlineRow = computed<SummaryRow>(() => {
  const e = props.event
  const shopDeadline = e.event_shop_deadline_datetime
  return {
    label: $t('event_settings_summary.deadline'),
    value: convertToDatetimeWeekdayShort(e.event_deadline_datetime),
    note:
      isOrganizerDeadlineApplied(e) && shopDeadline != null
        ? $t('event_settings_summary.deadline_note', { shopDeadline: convertToDatetimeWeekdayShort(shopDeadline) })
        : undefined,
  }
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
    detailRows.push({ label: $t('event_settings_summary.bill'), value: joinLines([e.bill_fullname, e.bill_email]) })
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
        pickupRow.value,
        deadlineRow.value,
        { label: $t('event_settings_summary.organizer_memo'), value: orNull(e.organizer_memo) },
        {
          label: $t('event_settings_summary.organizer'),
          value: joinLines([e.organizer_fullname, e.organizer_company, e.organizer_email]),
        },
        { label: $t('event_settings_summary.phone_personal'), value: orNull(e.organizer_phone_personal) },
        { label: $t('event_settings_summary.phone_company'), value: orNull(e.organizer_phone_company) },
      ],
    },
  ]
})
</script>

<template>
  <v-card variant="outlined" class="event-settings-summary">
    <v-card-title class="text-h5 pb-1">{{ $t('event_settings_summary.title') }}</v-card-title>
    <section v-for="section in sections" :key="section.title" class="event-settings-summary__section">
      <div class="event-settings-summary__section-head">
        <h3 class="event-settings-summary__section-title">{{ section.title }}</h3>
        <v-btn variant="text" size="small" color="primary" :to="section.to" :append-icon="mdiChevronRight">
          {{ $t('event_settings_summary.open_settings') }}
        </v-btn>
      </div>
      <dl class="event-settings-summary__list">
        <div v-for="row in section.rows" :key="row.label" class="event-settings-summary__row">
          <dt class="text-body-2 text-medium-emphasis">{{ row.label }}</dt>
          <dd>
            <span v-if="row.value != null" class="event-settings-summary__value text-high-emphasis">{{
              row.value
            }}</span>
            <span v-else class="text-disabled">{{ $t('event_settings_summary.not_set') }}</span>
            <span v-if="row.note != null" class="event-settings-summary__note text-caption text-medium-emphasis">
              {{ row.note }}
            </span>
          </dd>
        </div>
      </dl>
    </section>
  </v-card>
</template>

<style scoped>
.event-settings-summary__section {
  padding: 0.75rem 1rem 0.5rem;
}

.event-settings-summary__section + .event-settings-summary__section {
  border-block-start: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.event-settings-summary__section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-block-end: 0.25rem;
}

/* 見出しの左に primary の縦線を付け、まとまりの区切りを見つけやすくする */
.event-settings-summary__section-title {
  border-inline-start: 3px solid rgb(var(--v-theme-primary));
  font-size: 1rem;
  font-weight: 600;
  line-height: 1.5;
  padding-inline-start: 0.5rem;
}

.event-settings-summary__list {
  margin: 0;
}

.event-settings-summary__row {
  display: grid;
  grid-template-columns: 10rem minmax(0, 1fr);
  gap: 0.25rem 1rem;
  align-items: baseline;
  padding-block: 0.625rem;
}

.event-settings-summary__row + .event-settings-summary__row {
  border-block-start: 1px dashed rgba(var(--v-border-color), var(--v-border-opacity));
}

.event-settings-summary__row dd {
  margin: 0;
  word-break: break-word;
}

.event-settings-summary__value {
  white-space: pre-wrap;
}

.event-settings-summary__note {
  display: block;
  margin-block-start: 0.125rem;
}

@media (max-width: 599px) {
  .event-settings-summary__row {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
