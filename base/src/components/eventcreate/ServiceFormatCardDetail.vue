<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePartnerStore, type BokudeliPartnerShop } from '@shokujii/base/stores/partner.js'
import type { PartnerServiceFormat } from '@shokujii/common/schemas/PartnerServiceFormat.js'
import type { ServiceFormatCard } from '@shokujii/common/utils/serviceFormatEvent.js'
import {
  serviceFormatDeadlineLabel,
  serviceFormatTimeRangeLabel,
  serviceFormatWeekdaysLabel,
} from '@shokujii/base/utils/serviceFormatLabels.js'

/** 「店舗 × 業態」カードの詳細（15 §4.3.5）。選択はしない */
const props = defineProps<{
  card: ServiceFormatCard<BokudeliPartnerShop, PartnerServiceFormat>
}>()

const { t: $t } = useI18n()

/** 業態のメニューリスト名。null = 読み込み中。削除されたリストは出さない */
const menuListNames = computed<string[] | null>(() => {
  const format = props.card.format
  if (format == null) {
    return []
  }
  const menuLists = usePartnerStore(props.card.shop.partner_id).menuLists
  if (menuLists == null) {
    return null
  }
  return format.menu_list_ids.flatMap((id) => menuLists.find((list) => list.menu_list_id === id)?.menu_list_name ?? [])
})

/** デリバリーの距離帯ごとの注文の目安（例: 3km まで 10 個以上） */
const rangeMinOrders = computed(() =>
  props.card.service_format === 'delivery'
    ? props.card.shop.shop_range_min_orders.map((range) =>
        $t('service_format.range_min_orders', [range.range, range.min_orders]),
      )
    : [],
)
</script>

<template>
  <v-card>
    <v-card-title class="text-wrap">
      <v-chip size="small" label color="primary" class="me-2">
        {{ $t(`service_format.types.${card.service_format}`) }}
      </v-chip>
      {{ card.shop.shop_name }}
    </v-card-title>
    <v-card-text>
      <v-table density="compact">
        <tbody>
          <template v-if="card.format != null">
            <tr>
              <th>{{ $t('service_format.detail.name') }}</th>
              <td>{{ card.format.name }}</td>
            </tr>
            <tr>
              <th>{{ $t('service_format.detail.weekdays') }}</th>
              <td>{{ serviceFormatWeekdaysLabel(card.format, $t) }}</td>
            </tr>
            <tr>
              <th>{{ $t('service_format.detail.time_range') }}</th>
              <td>{{ serviceFormatTimeRangeLabel(card.format, $t) }}</td>
            </tr>
            <tr>
              <th>{{ $t('service_format.detail.deadline') }}</th>
              <td>{{ serviceFormatDeadlineLabel(card.format, $t) }}</td>
            </tr>
            <tr>
              <th>{{ $t('service_format.detail.max_quantity') }}</th>
              <td>
                {{
                  card.format.max_quantity_per_order != null
                    ? $t('service_format.max_quantity', [card.format.max_quantity_per_order])
                    : $t('service_format.no_max_quantity')
                }}
              </td>
            </tr>
            <tr>
              <th>{{ $t('service_format.detail.menu_lists') }}</th>
              <td>
                <v-progress-circular v-if="menuListNames == null" indeterminate size="16" width="2" />
                <span v-else>{{ menuListNames.join('、') }}</span>
              </td>
            </tr>
          </template>
          <tr v-if="rangeMinOrders.length > 0">
            <th>{{ $t('shop_range_min_orders') }}</th>
            <td>
              <div v-for="line in rangeMinOrders" :key="line">{{ line }}</div>
            </td>
          </tr>
        </tbody>
      </v-table>
    </v-card-text>
  </v-card>
</template>

<style scoped lang="scss">
th {
  white-space: nowrap;
  width: 1%;
}
</style>
