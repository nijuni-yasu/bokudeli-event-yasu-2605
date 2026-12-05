<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { mdiHandExtendedOutline } from '@mdi/js'
import { type BokudeliEvent } from '@shokujii/base/stores/event.js'
import { type BokudeliPartnerShop } from '@shokujii/base/stores/partner.js'
import { convertToDuration, convertToTimeString } from '@shokujii/common/utils/datetime.js'
import { PICKUP_WINDOW_MILLIS } from '@shokujii/common/constants/eventPickup.js'
import {
  getEventPickupEndDatetime,
  getEventPickupEndOptions,
  isEventPickupEndSpecified,
} from '@shokujii/common/utils/eventPickup.js'

/**
 * 受取時刻（受取枠の終わり）の指定欄（#1427）。
 * 下書きのあいだだけ選べる。お店の承認後（予約申請後）は表示のみ。
 */
const event = defineModel<BokudeliEvent>({ required: true })
const shop = defineModel<BokudeliPartnerShop | null>('shop', { required: true })

const { t: $t } = useI18n()

const isDraft = computed(() => event.value.event_status.value === 'in_draft')

const pickupEnd = computed(() => getEventPickupEndDatetime(event.value))

const formatWindow = (end: number): string => convertToDuration(end - PICKUP_WINDOW_MILLIS, end)

type PickupItem = { title: string; value: number; subtitle?: string }

const items = computed<PickupItem[]>(() => {
  const start = event.value.event_start_datetime
  const options =
    shop.value != null
      ? getEventPickupEndOptions(
          {
            event_start_datetime: start,
            event_end_datetime: event.value.event_end_datetime,
            event_deadline_datetime: event.value.event_deadline_datetime,
          },
          shop.value,
        )
      : []
  const values = options.includes(start) ? options : [start, ...options].sort((a, b) => a - b)
  const current = pickupEnd.value
  if (!values.includes(current)) {
    // 範囲外になった指定も選択中として見せる（予約申請時にエラーで指定し直してもらう）
    values.push(current)
    values.sort((a, b) => a - b)
  }
  return values.map((value) => {
    const title = $t('shop_notice.pick_up_time_option', {
      start: convertToTimeString(value - PICKUP_WINDOW_MILLIS),
      end: convertToTimeString(value),
    })
    // 初期値（イベント開始時刻に届け終わる枠）だけ、プルダウンの 2 行目で意味を添える
    return value === start
      ? { value, title, subtitle: $t('shop_notice.pick_up_time_option_default_subtitle') }
      : { value, title }
  })
})

/** プルダウンの行に subtitle を渡す（選択欄には title だけを表示する） */
const itemProps = (item: PickupItem): { title: string; subtitle?: string } => ({
  title: item.title,
  subtitle: item.subtitle,
})

const selected = computed<number>({
  get: () => pickupEnd.value,
  set: (value) => {
    // 開始時刻を選んだら未指定（初期値）に戻す
    event.value.event_pickup_end_datetime = value === event.value.event_start_datetime ? undefined : value
  },
})

const windowText = computed(() => formatWindow(pickupEnd.value))

const hint = computed(() => {
  if (!isEventPickupEndSpecified(event.value)) {
    return $t('shop_notice.pick_up_time_hint', { window: windowText.value })
  }
  // 指定した受取時刻を、イベント開始時刻に届け終わる受取枠と比べて伝える
  const start = event.value.event_start_datetime
  const defaultWindow = $t('shop_notice.pick_up_time_option', {
    start: convertToTimeString(start - PICKUP_WINDOW_MILLIS),
    end: convertToTimeString(start),
  })
  return pickupEnd.value < start
    ? $t('shop_notice.pick_up_time_hint_earlier', { window: windowText.value, defaultWindow })
    : $t('shop_notice.pick_up_time_hint_later', { window: windowText.value, defaultWindow })
})
</script>

<template>
  <v-select
    v-if="isDraft"
    v-model="selected"
    :items="items"
    :item-props="itemProps"
    :label="$t('shop_notice.pick_up_time')"
    :prepend-inner-icon="mdiHandExtendedOutline"
    :disabled="shop == null"
    variant="outlined"
    :hint="hint"
    persistent-hint
  />
  <v-text-field
    v-else
    :model-value="windowText"
    :label="$t('shop_notice.pick_up_time')"
    :prepend-inner-icon="mdiHandExtendedOutline"
    readonly
    variant="solo-filled"
    :hint="$t('shop_notice.pick_up_time_hint_fixed')"
    persistent-hint
  />
</template>
