<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { RangeMinOrderRow } from '@/utils/serviceFormatForm'

/**
 * デリバリーの「配送距離＆注文最小個数」の入力欄。旧店舗設定と同じ形・同じ選択肢（03 §4.2.3）。
 * 行は上から順に埋め、距離・個数とも前の行より大きい値だけを選べる
 */
const rows = defineModel<RangeMinOrderRow[]>({ required: true })

const { t: $t } = useI18n()

const MIN_ORDERS_MAX = 15
const MIN_ORDERS_ITEMS = [null, ...[...Array(MIN_ORDERS_MAX)].map((_, i) => i + 1)]
const RANGE_MAX = 50
const RANGE_ITEMS = (() => {
  const items: (number | null)[] = [null]
  let i = 0.5
  while (i <= RANGE_MAX) {
    items.push(i)
    i += i < 10 ? 0.5 : 1
  }
  return items
})()

/** 次の行が空のときだけ空欄を選べる。値は前後の行の間 */
const itemsFor = (items: (number | null)[], index: number, key: keyof RangeMinOrderRow): (number | null)[] =>
  items.filter((v) => {
    const next = rows.value[index + 1]
    if (v == null) {
      return next?.range == null && next?.min_orders == null
    }
    return v > (rows.value[index - 1]?.[key] ?? 0) && v < (next?.[key] ?? Number.MAX_SAFE_INTEGER)
  })

/** 前の行が未入力か上限に達していれば入力できない */
const isDisabled = (index: number): boolean => {
  const prev = rows.value[index - 1]
  return (
    index !== 0 &&
    (prev?.range == null || prev.range === RANGE_MAX || prev.min_orders == null || prev.min_orders === MIN_ORDERS_MAX)
  )
}

const pairValidator = (other: number | null) => (value: number | null) =>
  value == null && other != null ? $t('shop.range_min_orders_pair_required') : true
</script>

<template>
  <div>
    <v-row v-for="(row, i) in rows" :key="`range_${i}`">
      <v-col cols="6">
        <v-select
          v-model="row.range"
          :items="itemsFor(RANGE_ITEMS, i, 'range')"
          density="compact"
          :label="$t('shop.range')"
          :disabled="isDisabled(i)"
          :rules="[pairValidator(row.min_orders)]"
        />
      </v-col>
      <v-col cols="6">
        <v-select
          v-model="row.min_orders"
          :items="itemsFor(MIN_ORDERS_ITEMS, i, 'min_orders')"
          density="compact"
          :label="$t('shop.min_orders')"
          :disabled="isDisabled(i)"
          :rules="[pairValidator(row.range)]"
        />
      </v-col>
    </v-row>
  </div>
</template>
