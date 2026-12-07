<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { SERVICE_FORMAT_DAYS_BEFORE_MAX } from '@shokujii/common/schemas/PartnerServiceFormat.js'
import type { OrderDeadline } from '@shokujii/common/schemas/shopHours.js'
import { convertToTimeString, timeOfDayToMillis } from '@shokujii/common/utils/datetime.js'

/**
 * 注文期限「N 日前の HH:mm」の入力欄。旧店舗設定の「注文期限」と同じ形（03 §4.2.3）。
 * 当日（0 日前）は「開始の N 時間前」で、time は開始時刻からのミリ秒
 */
const deadline = defineModel<OrderDeadline>({ required: true })

const { t: $t } = useI18n()

const DATE_ITEMS = [...Array(SERVICE_FORMAT_DAYS_BEFORE_MAX + 1)].map((_, i) => ({
  title: $t('days_before', i),
  value: i,
}))

/** 前日以前: 6:00〜23:59 の 15 分刻み（遅い順） */
const DAYS_BEFORE_TIME_ITEMS = (() => {
  const start = 6
  const num = 18
  const items = [...Array(num * 4)].map((_, i) => {
    const millis = timeOfDayToMillis(start + Math.floor(i / 4), (i % 4) * 15)
    return { title: convertToTimeString(millis), value: millis }
  })
  const endMillis = timeOfDayToMillis(start + num - 1, 59)
  items.push({ title: convertToTimeString(endMillis), value: endMillis })
  return items.reverse()
})()

/** 当日: 開始の 6〜3 時間前 */
const SAME_DAY_TIME_ITEMS = [...Array(4)]
  .map((_, i) => {
    const hours = 3 + i
    return { title: $t('shop.deadline_before_time', [hours]), value: hours * 60 * 60 * 1000 }
  })
  .reverse()

const timeItems = computed(() => (deadline.value.days_before > 0 ? DAYS_BEFORE_TIME_ITEMS : SAME_DAY_TIME_ITEMS))

const daysBefore = computed({
  get: () => deadline.value.days_before,
  set: (value: number) => {
    // 日数を変えたら、時刻を選択肢の一番遅い値にする（旧店舗設定と同じ）
    const items = value > 0 ? DAYS_BEFORE_TIME_ITEMS : SAME_DAY_TIME_ITEMS
    deadline.value = { days_before: value, time: Math.max(...items.map((item) => item.value)) }
  },
})
</script>

<template>
  <v-row>
    <v-col cols="6">
      <v-select v-model="daysBefore" :items="DATE_ITEMS" density="compact" :label="$t('shop.deadline_date')" />
    </v-col>
    <v-col cols="6">
      <v-select v-model="deadline.time" :items="timeItems" density="compact" :label="$t('shop.deadline_time')" />
    </v-col>
  </v-row>
</template>
