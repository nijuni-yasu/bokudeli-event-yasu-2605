<script setup lang="ts">
import { mdiOpenInNew, mdiStorefrontOutline } from '@mdi/js'
import type { ShopDeadlineRule, ShopDeliveryRange } from '@shokujii/common/utils/shopProfile.js'

/**
 * 店舗ページの配達・注文の条件（#963）。配達エリアと注文期限は大きな数字で、距離別の注文の目安は距離のものさしで見せる。
 * 配達エリアの起点になるお店の住所と、インボイス対応の有無（気にする人だけ分かる控えめな表示）も置く。
 */
const props = defineProps<{
  /** 距離の近い順。最後の range が配達エリアの上限 */
  deliveryRanges: ShopDeliveryRange[]
  deadlineRule: ShopDeadlineRule
  address: string
  hasInvoice: boolean
}>()

const maxRange = computed(() => props.deliveryRanges[props.deliveryRanges.length - 1]?.range ?? null)

/** 距離のものさしの区間。幅は区間の距離に比例し、遠いほど濃くする */
const segments = computed(() =>
  props.deliveryRanges.map((range, index, list) => ({
    ...range,
    width: range.range - (index === 0 ? 0 : list[index - 1].range),
    strength: list.length === 1 ? 0.22 : 0.14 + (0.3 * index) / (list.length - 1),
  })),
)

const mapUrl = computed(() => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(props.address)}`)
</script>

<template>
  <div class="order-terms">
    <div class="order-terms__stats">
      <div class="order-terms__stat">
        <span class="order-terms__label">{{ $t('shop_page.delivery_area') }}</span>
        <div v-if="maxRange != null" class="order-terms__figure">
          <span class="order-terms__lead">{{ $t('shop_page.delivery_area_lead') }}</span>
          <span class="order-terms__number">{{ maxRange }}</span>
          <span class="order-terms__unit">{{ $t('shop_page.delivery_area_unit') }}</span>
        </div>
        <div v-else class="order-terms__figure text-medium-emphasis">{{ $t('shop_page.delivery_area_unknown') }}</div>
      </div>
      <div class="order-terms__stat">
        <span class="order-terms__label">{{ $t('shop_page.deadline') }}</span>
        <div v-if="deadlineRule.kind === 'days_before'" class="order-terms__figure">
          <span class="order-terms__lead">{{ $t('shop_page.deadline_days_before_lead') }}</span>
          <span class="order-terms__number">{{ deadlineRule.days }}</span>
          <span class="order-terms__unit">{{ $t('shop_page.deadline_days_unit') }}</span>
          <span class="order-terms__time">{{ $t('shop_page.deadline_time', { time: deadlineRule.time }) }}</span>
        </div>
        <div v-else class="order-terms__figure">
          <span class="order-terms__lead">{{ $t('shop_page.deadline_same_day_lead') }}</span>
          <template v-if="deadlineRule.hours > 0">
            <span class="order-terms__number">{{ deadlineRule.hours }}</span>
            <span class="order-terms__unit">{{ $t('shop_page.deadline_hours_unit') }}</span>
          </template>
          <template v-if="deadlineRule.minutes > 0 || deadlineRule.hours === 0">
            <span class="order-terms__number">{{ deadlineRule.minutes }}</span>
            <span class="order-terms__unit">{{ $t('shop_page.deadline_minutes_unit') }}</span>
          </template>
          <span class="order-terms__unit">{{ $t('shop_page.deadline_same_day_trail') }}</span>
        </div>
      </div>
    </div>

    <div v-if="segments.length > 0" class="order-terms__section">
      <span class="order-terms__label">{{ $t('shop_page.min_orders') }}</span>
      <div class="order-terms__ladder">
        <div
          v-for="(segment, index) in segments"
          :key="segment.range"
          class="order-terms__segment"
          :style="{ flexGrow: segment.width, '--segment-strength': segment.strength, '--segment-index': index }"
        >
          <div class="order-terms__block">
            {{ $t('shop_page.min_orders_value', { count: segment.min_orders }) }}
          </div>
          <div class="order-terms__axis">
            <span v-if="index === 0">{{ $t('shop_page.min_orders_origin') }}</span>
            <span class="order-terms__axis-end">{{ $t('shop_page.min_orders_axis', { range: segment.range }) }}</span>
          </div>
        </div>
      </div>
    </div>

    <div v-if="address !== ''" class="order-terms__section order-terms__address">
      <v-icon :icon="mdiStorefrontOutline" size="18" class="order-terms__address-icon" />
      <div>
        <div class="text-body-2">{{ address }}</div>
        <a :href="mapUrl" target="_blank" rel="noopener noreferrer" class="order-terms__map-link">
          {{ $t('shop_page.map_link') }}
          <v-icon :icon="mdiOpenInNew" size="12" />
        </a>
      </div>
    </div>

    <p class="order-terms__invoice">
      {{ $t('shop_page.invoice') }}：{{ hasInvoice ? $t('shop_page.invoice_yes') : $t('shop_page.invoice_no') }}
    </p>
  </div>
</template>

<style lang="scss" scoped>
.order-terms {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 20px;
}

.order-terms__stats {
  display: grid;
  gap: 12px;
  grid-template-columns: repeat(auto-fit, minmax(8.5rem, 1fr));
}

.order-terms__stat {
  border-radius: 12px;
  background: rgba(var(--v-theme-on-surface), 0.04);
  padding-block: 12px 14px;
  padding-inline: 14px;
}

.order-terms__label {
  display: block;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  margin-block-end: 6px;
}

.order-terms__figure {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 2px;
  font-variant-numeric: tabular-nums;
}

/* 前置き（お店から・開催日の）は数字の上の行に置き、数字と単位が折り返さないようにする */
.order-terms__lead {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  flex-basis: 100%;
  font-size: 0.75rem;
}

.order-terms__number {
  color: rgba(var(--v-theme-on-surface), var(--v-high-emphasis-opacity));
  font-size: 2rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.1;
}

.order-terms__unit {
  font-size: 0.9375rem;
  font-weight: 700;
}

.order-terms__time {
  flex-basis: 100%;
  font-size: 0.9375rem;
  font-weight: 700;
}

.order-terms__ladder {
  display: flex;
  gap: 3px;
}

.order-terms__segment {
  display: flex;
  flex-direction: column;
  flex-basis: 0;
  gap: 4px;
  min-inline-size: 4.75rem;
}

.order-terms__block {
  display: flex;
  align-items: center;
  justify-content: center;
  animation: order-terms-rise 480ms cubic-bezier(0.22, 1, 0.36, 1) both;
  animation-delay: calc(var(--segment-index) * 70ms);
  background: rgba(var(--v-theme-primary), var(--segment-strength));
  block-size: 2.25rem;
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  white-space: nowrap;
}

.order-terms__segment:first-child .order-terms__block {
  border-end-start-radius: 10px;
  border-start-start-radius: 10px;
}

.order-terms__segment:last-child .order-terms__block {
  border-end-end-radius: 10px;
  border-start-end-radius: 10px;
}

.order-terms__axis {
  display: flex;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.6875rem;
  font-variant-numeric: tabular-nums;
}

.order-terms__axis-end {
  margin-inline-start: auto;
}

.order-terms__address {
  display: flex;
  align-items: flex-start;
  border-block-start: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  gap: 10px;
  padding-block-start: 16px;
}

.order-terms__address-icon {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  margin-block-start: 2px;
}

.order-terms__map-link {
  display: inline-flex;
  align-items: center;
  color: rgb(var(--v-theme-primary));
  font-size: 0.75rem;
  gap: 2px;
  text-decoration: none;
}

/* インボイスは気にする人だけ分かればよいので、末尾に小さく薄く置く */
.order-terms__invoice {
  color: rgba(var(--v-theme-on-surface), var(--v-disabled-opacity));
  font-size: 0.75rem;
  margin-block: auto 0;
}

@keyframes order-terms-rise {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .order-terms__block {
    animation: none;
  }
}
</style>
