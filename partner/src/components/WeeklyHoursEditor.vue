<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { DayHours } from '@shokujii/common/schemas/shopHours.js'

/**
 * 曜日ごとの営業時間（第1部・第2部）の入力欄。旧店舗設定の「営業曜日・配送時間」と同じ形（03 §4.2.3）。
 * 値の変更後の再検証は親の v-form で行う
 */
const hours = defineModel<DayHours[]>({ required: true })

const { t: $t, tm: $tm } = useI18n()
const dayOfWeek = computed((): string[] => {
  const raw = $tm('day_of_week')
  return Array.isArray(raw) ? raw.map((item) => String(item)) : []
})

/** 6:00 から 15 分刻みで 72 個（翌 0 時まで） */
const makeTimeArray = (start: number, num: number) =>
  [...Array(num)].map((_, i) => {
    const millis = start * 60 * 60 * 1000 + i * 15 * 60 * 1000
    const hour = `${Math.floor(millis / 60 / 60 / 1000)}`
    const minute = `${Math.floor((millis % (60 * 60 * 1000)) / 60 / 1000)}`.padStart(2, '0')
    return { title: `${hour}:${minute}`, value: millis }
  })

const TIME_ARRAY1 = makeTimeArray(6, 72)
const TIME_ARRAY2 = [{ value: null, title: '' }, ...makeTimeArray(6, 72)]

// 終了時刻が開始時刻より後になっているか
const endTimeValidator = (isOpen: boolean, timeStart: number | null) => (timeEnd: number | null) =>
  isOpen && timeStart != null && timeEnd != null && timeEnd <= timeStart ? $t('shop.time_end_after_start') : true

// 第2部の開始時刻が第1部の終了時刻以降か（端が接するのは可）
const start2Validator = (isOpen: boolean, timeEnd: number) => (timeStart2: number | null) =>
  isOpen && timeStart2 != null && timeStart2 < timeEnd ? $t('shop.time_start2_after_end') : true

// 第2部の開始時刻と終了時刻が両方入力されているか
const time2PairValidator = (isOpen: boolean, otherValue: number | null) => (currentValue: number | null) =>
  isOpen && currentValue == null && otherValue != null ? $t('shop.time2_pair_required') : true
</script>

<template>
  <div>
    <div v-for="(item, i) of hours" :key="`hours_${i}`" class="mt-4">
      <v-row class="align-start mb-2">
        <v-col cols="12" sm="3">
          <v-switch v-model="item.is_open" :label="dayOfWeek[i]" hide-details />
        </v-col>
        <v-col cols="12" sm="4">
          <v-select
            v-model="item.time_start"
            :disabled="!item.is_open"
            :items="TIME_ARRAY1"
            density="compact"
            :label="$t('shop.time_start', ['1'])"
          />
        </v-col>
        <v-col cols="12" sm="4">
          <v-select
            v-model="item.time_end"
            :disabled="!item.is_open"
            :items="TIME_ARRAY1"
            density="compact"
            :label="$t('shop.time_end', ['1'])"
            :rules="[endTimeValidator(item.is_open, item.time_start)]"
          />
        </v-col>
      </v-row>
      <v-row class="align-start">
        <v-col cols="12" sm="3" />
        <v-col cols="12" sm="4">
          <v-select
            v-model="item.time_start2"
            :disabled="!item.is_open"
            :items="TIME_ARRAY2"
            density="compact"
            :label="$t('shop.time_start', ['2'])"
            :rules="[start2Validator(item.is_open, item.time_end), time2PairValidator(item.is_open, item.time_end2)]"
          />
        </v-col>
        <v-col cols="12" sm="4">
          <v-select
            v-model="item.time_end2"
            :disabled="!item.is_open"
            :items="TIME_ARRAY2"
            density="compact"
            :label="$t('shop.time_end', ['2'])"
            :rules="[
              endTimeValidator(item.is_open, item.time_start2),
              time2PairValidator(item.is_open, item.time_start2),
            ]"
          />
        </v-col>
      </v-row>
    </div>
  </div>
</template>
