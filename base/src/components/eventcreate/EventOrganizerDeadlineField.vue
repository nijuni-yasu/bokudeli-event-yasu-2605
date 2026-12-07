<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { mdiTimerSand } from '@mdi/js'
import { type BokudeliEvent } from '@shokujii/base/stores/event.js'
import { type BokudeliPartnerShop } from '@shokujii/base/stores/partner.js'
import { SHOP_RESERVATION_APPROVAL_DEADLINE_DAYS } from '@shokujii/common/constants/eventReservation.js'
import {
  convertToDateString,
  convertToDateWeekdayShort,
  convertToDatetimeWeekdayShort,
  convertToTimeString,
} from '@shokujii/common/utils/datetime.js'
import {
  getOrganizerDeadlineOptions,
  isOrganizerDeadlineApplied,
  resolveEventDeadlineMillis,
} from '@shokujii/common/utils/eventShopDeadline.js'
import type { PartnerServiceFormat } from '@shokujii/common/schemas/PartnerServiceFormat.js'
import { computeServiceFormatDeadlineMillis } from '@shokujii/common/utils/serviceFormatEvent.js'

/**
 * 注文期限の指定欄（#1797）。
 * 下書きのあいだだけ、お店の注文期限より早める方向に日付と時刻（15 分刻み）を選べる。予約申請後は表示のみ。
 */
const event = defineModel<BokudeliEvent>({ required: true })
const shop = defineModel<BokudeliPartnerShop | null>('shop', { required: true })

/** 期限は業態の設定から出す（15 §4.6）。読み込み中・未選択は null */
const props = withDefaults(defineProps<{ serviceFormat?: PartnerServiceFormat | null }>(), { serviceFormat: null })

const { t: $t } = useI18n()

/** 日付の選択肢で「お店の注文期限どおり」を表す値 */
const SHOP_DEADLINE_VALUE = 'shop'

const isDraft = computed(() => event.value.event_status.value === 'in_draft')

/** 業態の設定から出した期限。業態が無いときは保存済みの値を使う */
const shopDeadline = computed<number>(() => {
  const format = props.serviceFormat
  const computedDeadline =
    format != null && shop.value != null ? computeServiceFormatDeadlineMillis(format, event.value) : null
  return computedDeadline ?? event.value.event_shop_deadline_datetime ?? event.value.event_deadline_datetime
})

/** 主催者の指定。お店の期限以降になった指定（申請前にお店が締切設定を変えた等）もそのまま見せ、予約申請時のエラーで指定し直してもらう */
const organizerDeadline = computed(() => event.value.event_organizer_deadline_datetime ?? null)

const setOrganizerDeadline = (value: number | undefined): void => {
  event.value.event_organizer_deadline_datetime = value
  event.value.event_shop_deadline_datetime = shopDeadline.value
  event.value.event_deadline_datetime = resolveEventDeadlineMillis(shopDeadline.value, value)
}

/** 申請はいま押す前提で選択肢を出す（予約申請時に申請時刻で判定し直す） */
const options = computed<number[]>(() => getOrganizerDeadlineOptions(shopDeadline.value, Date.now()))

type SelectItem<T> = { title: string; value: T }
type DateItem = SelectItem<string> & { subtitle?: string }

/** 日付の選択肢。お店の注文期限（標準・一番遅い）を先頭に、早める日付を新しい順に並べる */
const dateItems = computed<DateItem[]>(() => {
  const dates = new Map<string, string>()
  for (const t of options.value) {
    const date = convertToDateString(t)
    if (!dates.has(date)) {
      dates.set(date, convertToDateWeekdayShort(t))
    }
  }
  const current = organizerDeadline.value
  if (current != null && !dates.has(convertToDateString(current))) {
    // 範囲外になった指定も選択中として見せる（予約申請時にエラーで指定し直してもらう）
    dates.set(convertToDateString(current), convertToDateWeekdayShort(current))
  }
  // convertToDateString は yyyy-MM-dd なので文字列比較で日付順になる
  const organizerItems = [...dates.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([value, title]) => ({ title, value }))
  return [
    {
      title: convertToDatetimeWeekdayShort(shopDeadline.value),
      value: SHOP_DEADLINE_VALUE,
      subtitle: $t('shop_notice.deadline_option_shop_subtitle'),
    },
    ...organizerItems,
  ]
})

/** プルダウンの行に subtitle を渡す（選択欄には title だけを表示する） */
const dateItemProps = (item: DateItem): { title: string; subtitle?: string } => ({
  title: item.title,
  subtitle: item.subtitle,
})

const selectedDate = computed<string>({
  get: () => {
    const current = organizerDeadline.value
    return current != null ? convertToDateString(current) : SHOP_DEADLINE_VALUE
  },
  set: (date) => {
    if (date === SHOP_DEADLINE_VALUE) {
      setOrganizerDeadline(undefined)
      return
    }
    // 日付を選んだら、その日の一番遅い時刻を初期値にする
    const sameDay = options.value.filter((t) => convertToDateString(t) === date)
    const latest = sameDay[sameDay.length - 1]
    if (latest != null) {
      setOrganizerDeadline(latest)
    }
  },
})

const timeItems = computed<SelectItem<number>[]>(() => {
  const current = organizerDeadline.value
  if (current == null) {
    return []
  }
  const date = convertToDateString(current)
  const values = options.value.filter((t) => convertToDateString(t) === date)
  if (!values.includes(current)) {
    values.push(current)
    values.sort((a, b) => a - b)
  }
  return values.map((t) => ({ title: convertToTimeString(t), value: t }))
})

const selectedTime = computed<number | null>({
  get: () => organizerDeadline.value,
  set: (value) => {
    if (value != null) {
      setOrganizerDeadline(value)
    }
  },
})

const isApplied = computed(() => isOrganizerDeadlineApplied(event.value))

const fixedText = computed(() => {
  const deadline = convertToDatetimeWeekdayShort(event.value.event_deadline_datetime)
  return isApplied.value ? $t('shop_notice.deadline_organizer_specified', { datetime: deadline }) : deadline
})

const draftHint = computed(() =>
  organizerDeadline.value != null
    ? $t('shop_notice.deadline_hint_specified', {
        shopDeadline: convertToDatetimeWeekdayShort(shopDeadline.value),
      })
    : $t('shop_notice.deadline_hint_draft', { days: SHOP_RESERVATION_APPROVAL_DEADLINE_DAYS }),
)
</script>

<template>
  <div v-if="isDraft">
    <v-row>
      <v-col cols="12" :sm="organizerDeadline != null ? 7 : 12">
        <v-select
          v-model="selectedDate"
          :items="dateItems"
          :item-props="dateItemProps"
          :label="$t('event_detail.deadline_date')"
          :prepend-inner-icon="mdiTimerSand"
          variant="outlined"
          :hint="draftHint"
          persistent-hint
        />
      </v-col>
      <v-col v-if="organizerDeadline != null" cols="12" sm="5">
        <v-select
          v-model="selectedTime"
          :items="timeItems"
          :label="$t('shop_notice.deadline_time')"
          variant="outlined"
        />
      </v-col>
    </v-row>
  </div>
  <v-text-field
    v-else
    :model-value="fixedText"
    :label="$t('event_detail.deadline_date')"
    :prepend-inner-icon="mdiTimerSand"
    readonly
    variant="solo-filled"
    :hint="$t('shop_notice.deadline_date_hint')"
    persistent-hint
  />
</template>
