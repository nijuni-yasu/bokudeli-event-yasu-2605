<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { type BokudeliEvent } from '@shokujii/base/stores/event.js'
import { type BokudeliPartnerShop } from '@shokujii/base/stores/partner.js'
import {
  mdiStorefrontOutline,
  mdiStorefrontRemoveOutline,
  mdiChevronRight,
  mdiHelpCircleOutline,
  mdiInformationOutline,
} from '@mdi/js'
import { convertTruncateText, postalcodeString } from '@shokujii/base/schemes/converter'
import ConfirmDialog from '@shokujii/base/components/ConfirmDialog.vue'
import ServiceFormatFilter from '@shokujii/base/components/eventcreate/ServiceFormatFilter.vue'
import ServiceFormatCardDetail from '@shokujii/base/components/eventcreate/ServiceFormatCardDetail.vue'
import { convertStoragePathToURL } from '@shokujii/base/utils/storage.js'
import {
  serviceFormatDeadlineLabel,
  serviceFormatTimeRangeLabel,
  serviceFormatWeekdaysLabel,
} from '@shokujii/base/utils/serviceFormatLabels.js'
import { getShopCoverStoragePath } from '@shokujii/common/utils/storagePaths.js'
import { convertToTimeString, getShopOpenRangesOnDay, type ShopOpenRange } from '@shokujii/common/utils/datetime.js'
import { getOrderableEventStartRangesOnDay } from '@shokujii/common/utils/eventPickup.js'
import type { PartnerServiceFormat, ServiceFormatType } from '@shokujii/common/schemas/PartnerServiceFormat.js'
import type { ServiceFormatCard } from '@shokujii/common/utils/serviceFormatEvent.js'

/** 「店舗 × 業態」のカード（15 §4.3）。業態のない店舗はデリバリーのカード 1 枚 */
type EventShopCard = ServiceFormatCard<BokudeliPartnerShop, PartnerServiceFormat>

const props = defineProps<{
  cards: EventShopCard[]
  /** 選択中のカードの key。未選択は null */
  selectedKey: string | null
  loading: boolean
  /** 業態の読み込みに失敗した */
  loadFailed: boolean
}>()

const event = defineModel<BokudeliEvent>({ required: true })
/** 業態のフィルタ */
const filter = defineModel<ServiceFormatType[]>('filter', { required: true })
/** 店舗ページから来たときに、その店舗のカードだけを出す（15 §4.3.7）。'' なら絞らない */
const onlyShopId = defineModel<string>('onlyShopId', { required: true })

const emit = defineEmits<{
  select: [card: EventShopCard]
  retry: []
}>()

const { t: $t } = useI18n()

const visibleCards = computed(() =>
  props.cards.filter(
    (card) =>
      filter.value.includes(card.service_format) && (onlyShopId.value === '' || card.shop.shop_id === onlyShopId.value),
  ),
)

const isUnavailable = (card: EventShopCard): boolean => card.unavailable_reasons.length > 0

const formatTimeRanges = (ranges: ShopOpenRange[]): string =>
  ranges.map((r) => `${convertToTimeString(r.start)}〜${convertToTimeString(r.end)}`).join(' / ')

/** 開催日の営業時間（例: 11:00〜14:00 / 17:00〜21:00）。定休日なら null、開始日時が未設定なら '' */
const shopHoursOnEventDay = (shop: BokudeliPartnerShop): string | null => {
  const start = event.value.event_start_datetime
  if (start == null || start === 0) {
    return ''
  }
  const ranges = getShopOpenRangesOnDay(start, shop)
  if (ranges.length === 0) {
    return null
  }
  return formatTimeRanges(ranges)
}

/** 営業時間外の店舗で、注文できる開始時刻の範囲（例: 11:00〜14:30）。開始日時が未設定なら '' */
const orderableStartTimes = (shop: BokudeliPartnerShop): string => {
  const start = event.value.event_start_datetime
  if (start == null || start === 0) {
    return ''
  }
  return formatTimeRanges(getOrderableEventStartRangesOnDay(start, shop))
}

const formatDistance = (distance: number): string => (Math.round(distance * 10) / 10).toFixed(1)

/** 業態のない店舗の注文期限（現行の店舗設定） */
const calculateDeadlineTime = (shop: BokudeliPartnerShop): number => {
  const startDateTime = event.value.event_start_datetime
  const daysBefore = shop.shop_deadline_datetime.days_before
  if (daysBefore == 0) {
    // 締め切り日時が当日の場合、何時間前に設定する
    return startDateTime - shop.shop_deadline_datetime.time
  }
  return shop.shop_deadline_datetime.time
}

const isDraft = computed(() => event.value.event_status.value === 'in_draft')

const detailCard = ref<EventShopCard | null>(null)
const isOpenDetailDialog = computed({
  get: () => detailCard.value != null,
  set: (value) => {
    if (!value) {
      detailCard.value = null
    }
  },
})

const isOpenMinOrdersDialog = ref(false)
const isOpenDeadlineDialog = ref(false)
</script>

<template>
  <section>
    <v-row v-if="props.loading === false" class="justify-center">
      <v-col cols="12" sm="12" md="11">
        <v-card flat class="pa-3 mt-2">
          <v-card-title class="pa-3 text-h5 text-wrap">
            <v-icon size="50" class="text--primary me-3" :icon="mdiStorefrontOutline" />
            <span>{{ postalcodeString(event.event_postalcode) }}</span>
            <span>{{ $t('event_shop.event_postalcode_desc') }}</span>
          </v-card-title>
          <service-format-filter v-model="filter" class="px-3 pb-2" />
          <v-alert v-if="onlyShopId !== ''" type="info" variant="tonal" density="compact" class="mx-3 my-2">
            <div class="d-flex flex-wrap align-center ga-2">
              <span>{{ $t('event_shop.only_initial_shop') }}</span>
              <v-btn size="small" variant="outlined" color="primary" @click="onlyShopId = ''">
                {{ $t('event_shop.show_other_shops') }}
              </v-btn>
            </div>
          </v-alert>
          <v-row>
            <v-col v-for="item of visibleCards" :key="`card_${item.key}`" md="4" sm="4" cols="12" class="d-flex">
              <v-card
                :class="{
                  'select-border': item.key === props.selectedKey,
                  'event-shop-card--unavailable': isUnavailable(item),
                }"
                :data-shop-id="item.shop.shop_id"
                class="event-shop-card mb-3 mx-0 d-flex flex-column flex-grow-1"
                color="text-center"
                min-height="400px"
              >
                <v-img
                  class="event-shop-card__cover"
                  :src="convertStoragePathToURL(getShopCoverStoragePath(item.shop.partner_id, item.shop.shop_id))"
                  cover
                  aspect-ratio="1.91"
                />

                <v-card-title class="justify-center pb-1">
                  {{ item.shop.shop_name }}
                </v-card-title>
                <div class="d-flex justify-center flex-wrap ga-1 px-4">
                  <v-chip size="small" label color="primary" variant="flat">
                    {{ $t(`service_format.types.${item.service_format}`) }}
                  </v-chip>
                  <v-chip v-if="item.format != null" size="small" label variant="tonal">
                    {{ item.format.name }}
                  </v-chip>
                </div>
                <v-card-text class="text-left pb-3 pt-3 text-subtitle-2 shop-description text-truncate">
                  {{ convertTruncateText(item.shop.shop_description ?? '', 40) }}
                </v-card-text>
                <v-card-text v-if="item.shop.shop_genre" class="text-left pb-1 pt-0">
                  <v-chip size="small" class="me-1 mb-1">
                    {{ item.shop.shop_genre }}
                  </v-chip>
                </v-card-text>
                <template v-if="item.format != null">
                  <v-card-text class="text-left text-subtitle-2 pb-1">
                    【{{ $t('service_format.detail.time_range') }}】
                    {{ serviceFormatWeekdaysLabel(item.format, $t) }}
                    {{ serviceFormatTimeRangeLabel(item.format, $t) }}
                  </v-card-text>
                  <v-card-text class="text-left text-subtitle-2 pb-1">
                    【{{ $t('order_deadline') }}】 {{ serviceFormatDeadlineLabel(item.format, $t) }}
                  </v-card-text>
                </template>
                <template v-else>
                  <v-card-text class="text-left text-subtitle-2 pb-1">
                    【{{ $t('event_shop.shop_hours_on_event_day') }}】
                    {{ shopHoursOnEventDay(item.shop) ?? $t('event_shop.shop_closed_day') }}
                  </v-card-text>
                  <v-card-text class="text-left text-subtitle-2 pb-1">
                    【{{ $t('order_deadline') }}】 {{ $t('days_before', item.shop.shop_deadline_datetime.days_before) }}
                    {{ convertToTimeString(calculateDeadlineTime(item.shop)) }}
                    <v-btn
                      color="primary"
                      class="ma-0"
                      :icon="mdiHelpCircleOutline"
                      size="small"
                      density="compact"
                      variant="text"
                      @click="isOpenDeadlineDialog = true"
                    />
                  </v-card-text>
                </template>
                <v-card-text class="text-left text-subtitle-2 pb-1">
                  【{{ item.service_format === 'delivery' ? $t('event_shop.distance') : $t('shop_card.distance') }}】
                  {{ $t('event_shop.distance_value', { distance: formatDistance(item.shop.distance) }) }}
                </v-card-text>
                <v-card-text v-if="item.service_format === 'delivery'" class="text-left text-subtitle-2 pb-1">
                  【{{ $t('shop_range_min_orders') }}】{{ item.shop.min_orders_on_spot }}
                  {{ $t('shop_range_min_orders_unit') }}
                  <v-btn
                    color="primary"
                    class="ma-0"
                    :icon="mdiHelpCircleOutline"
                    size="small"
                    density="compact"
                    variant="text"
                    @click="isOpenMinOrdersDialog = true"
                  />
                </v-card-text>
                <v-card-text class="text-left text-subtitle-2 pb-1">
                  【{{ $t('event_shop.invoice') }}】{{
                    item.shop.shop_invoice_number ? $t('event_shop.invoice_yes') : $t('event_shop.invoice_no')
                  }}
                </v-card-text>
                <div v-if="isUnavailable(item)" class="event-shop-card__unavailable mx-4 mt-2 mb-1 pa-3 text-left">
                  <div class="event-shop-card__unavailable-title">
                    <v-icon :icon="mdiStorefrontRemoveOutline" size="18" class="me-1" />
                    {{ $t('event_shop.unavailable_title') }}
                  </div>
                  <div class="d-flex flex-wrap ga-1 mt-2">
                    <v-chip
                      v-for="reason in item.unavailable_reasons"
                      :key="reason"
                      size="small"
                      label
                      variant="flat"
                      class="event-shop-card__unavailable-reason"
                    >
                      {{ $t(`event_shop.unavailable_reason.${reason}`) }}
                    </v-chip>
                  </div>
                  <template v-if="item.format == null && item.unavailable_reasons.includes('SHOP_OUTSIDE_HOURS')">
                    <div v-if="orderableStartTimes(item.shop) !== ''" class="event-shop-card__orderable-time mt-2">
                      {{ $t('event_shop.orderable_start_times', { times: orderableStartTimes(item.shop) }) }}
                    </div>
                    <div class="text-caption text-medium-emphasis mt-1">
                      {{ $t('event_shop.unavailable_pickup_window_hint') }}
                    </div>
                  </template>
                </div>
                <v-spacer />
                <div class="d-flex justify-center align-center flex-wrap">
                  <v-btn
                    variant="text"
                    color="primary"
                    class="ma-3"
                    :prepend-icon="mdiInformationOutline"
                    @click="detailCard = item"
                  >
                    {{ $t('event_shop.button_detail') }}
                  </v-btn>
                  <v-btn
                    v-if="item.key === props.selectedKey"
                    class="ma-3"
                    size="large"
                    elevation="5"
                    :disabled="!isDraft || isUnavailable(item)"
                    @click="emit('select', item)"
                  >
                    {{ $t('event_shop.button_selected') }}
                  </v-btn>
                  <v-btn
                    v-else
                    color="primary"
                    variant="outlined"
                    class="ma-3"
                    :append-icon="mdiChevronRight"
                    :disabled="!isDraft || isUnavailable(item)"
                    @click="emit('select', item)"
                  >
                    {{ $t('event_shop.button_select') }}
                  </v-btn>
                </div>
              </v-card>
            </v-col>

            <!-- no result found -->
            <v-col v-show="!visibleCards.length" cols="12" class="text-center">
              <h4 class="mt-4">{{ $t('event_shop.shop_not_found') }}</h4>
            </v-col>
          </v-row>
        </v-card>
      </v-col>
    </v-row>
    <v-row v-else-if="props.loadFailed" class="justify-center">
      <v-col cols="10" class="text-center">
        <p class="mb-3">{{ $t('event_shop.load_failed') }}</p>
        <v-btn color="primary" variant="outlined" @click="emit('retry')">{{ $t('event_shop.retry') }}</v-btn>
      </v-col>
    </v-row>
    <v-row v-else class="justify-center">
      <v-col cols="10" class="text-center">
        <v-progress-circular indeterminate color="primary"></v-progress-circular>
      </v-col>
    </v-row>
    <v-dialog v-if="detailCard != null" v-model="isOpenDetailDialog" max-width="600px">
      <service-format-card-detail :card="detailCard" />
    </v-dialog>
    <confirm-dialog v-model="isOpenDeadlineDialog" :is-confirm="false">
      <div v-html="$t('hint_dialog.deadline')"></div>
    </confirm-dialog>
    <confirm-dialog v-model="isOpenMinOrdersDialog" :is-confirm="false">
      {{ $t('hint_dialog.min_orders') }}
    </confirm-dialog>
  </section>
</template>
<style lang="scss" scoped>
.select-border {
  border: 5px solid rgb(var(--v-theme-primary));
}

/* flex 子要素内で 1 行省略（text-truncate）が効くようにする */
.shop-description {
  min-width: 0;
}

/* 注文できない店舗: 画像と本文をグレーアウトし、理由の枠だけは読みやすく残す */
.event-shop-card--unavailable {
  .event-shop-card__cover {
    filter: grayscale(1);
    opacity: 0.6;
  }

  :deep(.v-card-title),
  .v-card-text {
    opacity: 0.7;
  }
}

/* 理由の枠は赤ではなく濃い灰色で、グレーアウトしたカードになじませる */
.event-shop-card__unavailable {
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.06);
  color: rgba(var(--v-theme-on-surface), var(--v-high-emphasis-opacity));
}

.event-shop-card__unavailable-title {
  display: flex;
  align-items: center;
  font-size: 0.875rem;
  font-weight: 700;
  line-height: 1.4;
}

.event-shop-card__unavailable-reason {
  background: rgba(var(--v-theme-on-surface), 0.7);
  color: rgb(var(--v-theme-surface));
}

.event-shop-card__orderable-time {
  font-size: 0.8125rem;
  font-weight: 700;
  line-height: 1.4;
}
</style>
