<script setup lang="ts">
import { mdiCalendarPlus, mdiChevronLeft, mdiClockOutline, mdiMopedOutline } from '@mdi/js'
import { getShopEventCreatePath, getShopListPath } from '@/router/utils'
import ShopHoursTimeline from '@/components/shop/ShopHoursTimeline.vue'
import ShopOrderTerms from '@/components/shop/ShopOrderTerms.vue'
import { useShopListStore } from '@shokujii/base/stores/shopList.js'
import { usePartnerStore } from '@shokujii/base/stores/partner.js'
import { useServiceFormatListStore } from '@shokujii/base/stores/serviceFormatList.js'
import { serviceFormatOrder, type ServiceFormatType } from '@shokujii/common/schemas/PartnerServiceFormat.js'
import { convertStoragePathToURL } from '@shokujii/base/utils/storage.js'
import MenuCard from '@shokujii/base/components/MenuCard.vue'
import { getShopCoverStoragePath } from '@shokujii/common/utils/storagePaths.js'
import {
  getShopDeadlineRule,
  getShopDeliveryRanges,
  getShopWeeklyHours,
  getTodayDayOfWeek,
} from '@shokujii/common/utils/shopProfile.js'

const route = useRoute()
const router = useRouter()

const shopId = computed(() => (typeof route.params.shopId === 'string' ? route.params.shopId : ''))

// 一覧と同じ店舗一覧・業態を使う（店舗 ID だけでは partner を引けないため）
const shopListStore = useShopListStore([])
const serviceFormatListStore = useServiceFormatListStore()
void serviceFormatListStore.load()

/** 店舗の受け付けている業態（デリバリー → テイクアウト → イートイン）。読み込み中は null */
const acceptingFormats = computed(() => {
  const formatsByShopId = serviceFormatListStore.formatsByShopId
  if (formatsByShopId == null) {
    return null
  }
  return (formatsByShopId.get(shopId.value) ?? [])
    .filter((format) => format.is_accepting)
    .sort((a, b) => serviceFormatOrder(a.service_format_id) - serviceFormatOrder(b.service_format_id))
})

/** 表示する店舗。読み込み中は undefined、見つからない・非公開・受け付けている業態が無いなら null */
const shop = computed(() => {
  if (shopListStore.shops == null || acceptingFormats.value == null) {
    return undefined
  }
  if (acceptingFormats.value.length === 0) {
    return null
  }
  return shopListStore.shops.find((s) => s.shop_id === shopId.value && s.is_approved && s.is_open) ?? null
})
const loadError = computed(() => shopListStore.loadError || serviceFormatListStore.loadError)

/** 営業時間・注文条件を表示する業態（15 §4.3.7）。初期値は先頭の業態 */
const selectedType = ref<ServiceFormatType | null>(null)
const selectedFormat = computed(
  () =>
    acceptingFormats.value?.find((format) => format.service_format_id === selectedType.value) ??
    acceptingFormats.value?.[0] ??
    null,
)

const partnerStore = computed(() => (shop.value == null ? null : usePartnerStore(shop.value.partner_id)))
/** メニュー（読み込み中は null） */
const menus = computed(() => partnerStore.value?.menus ?? null)

const coverUrl = computed(() =>
  shop.value == null ? '' : convertStoragePathToURL(getShopCoverStoragePath(shop.value.partner_id, shop.value.shop_id)),
)
const weeklyHours = computed(() =>
  selectedFormat.value == null ? [] : getShopWeeklyHours({ shop_time: selectedFormat.value.hours }),
)
/** 配達距離ごとの注文の目安。デリバリー以外は出さない */
const deliveryRanges = computed(() =>
  selectedFormat.value?.service_format_id === 'delivery'
    ? getShopDeliveryRanges(selectedFormat.value.range_min_orders ?? [])
    : [],
)
const deadlineRule = computed(() =>
  selectedFormat.value == null
    ? null
    : getShopDeadlineRule({ shop_deadline_datetime: selectedFormat.value.order_deadline }),
)
const todayDayOfWeek = getTodayDayOfWeek()
const address = computed(() =>
  shop.value == null ? '' : [shop.value.shop_address_base, shop.value.shop_address_detail].filter(Boolean).join(' '),
)

/** ログインしていなければ、/manage 配下のガードがログインを求め、ログイン後にこの行き先へ戻す */
const createEvent = () => {
  void router.push(getShopEventCreatePath(shopId.value))
}
</script>

<template>
  <v-row v-if="loadError" class="justify-center">
    <v-col cols="12" md="10" class="text-center my-12">
      <p class="text-h6 mb-4">{{ $t('shop_page.load_error') }}</p>
      <v-btn variant="outlined" color="primary" :to="getShopListPath()">{{ $t('shop_page.back_to_list') }}</v-btn>
    </v-col>
  </v-row>
  <v-row v-else-if="shop === undefined" class="justify-center">
    <v-col cols="auto" class="my-12">
      <v-progress-circular indeterminate color="primary" />
    </v-col>
  </v-row>
  <v-row v-else-if="shop === null" class="justify-center">
    <v-col cols="12" md="10" class="text-center my-12">
      <p class="text-h6 mb-4">{{ $t('shop_page.not_found') }}</p>
      <v-btn variant="outlined" color="primary" :to="getShopListPath()">{{ $t('shop_page.back_to_list') }}</v-btn>
    </v-col>
  </v-row>
  <template v-else>
    <v-row class="justify-center">
      <v-col cols="12" md="10">
        <router-link :to="getShopListPath()" class="shop-page__back text-body-2">
          <v-icon :icon="mdiChevronLeft" size="18" />{{ $t('shop_page.back_to_list') }}
        </router-link>
      </v-col>
    </v-row>
    <v-row class="justify-center">
      <v-col cols="12" md="10">
        <v-card>
          <v-img :src="coverUrl" cover aspect-ratio="2.4" />
          <v-card-text class="pt-4">
            <v-chip v-if="shop.shop_genre" size="small" class="mb-2">{{ shop.shop_genre }}</v-chip>
            <h1 class="text-h4 font-weight-black text-high-emphasis">{{ shop.shop_name }}</h1>
            <div class="d-flex flex-wrap ga-1 mt-2">
              <v-chip
                v-for="format in acceptingFormats"
                :key="format.service_format_id"
                size="small"
                label
                color="primary"
                variant="flat"
              >
                {{ $t(`service_format.types.${format.service_format_id}`) }}
              </v-chip>
            </div>
            <p v-if="shop.shop_description" class="shop-page__description text-body-1 mt-3">
              {{ shop.shop_description }}
            </p>
            <div class="mt-5">
              <v-btn color="primary" size="large" :prepend-icon="mdiCalendarPlus" @click="createEvent">
                {{ $t('shop_page.create_event') }}
              </v-btn>
              <p class="text-body-2 text-medium-emphasis mt-2">{{ $t('shop_page.create_event_hint') }}</p>
            </div>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>

    <v-row class="justify-center">
      <v-col cols="12" md="10">
        <v-btn-toggle
          v-if="(acceptingFormats?.length ?? 0) > 1"
          :model-value="selectedFormat?.service_format_id"
          mandatory
          color="primary"
          variant="outlined"
          density="comfortable"
          divided
          class="mb-4"
          @update:model-value="(value: ServiceFormatType) => (selectedType = value)"
        >
          <v-btn v-for="format in acceptingFormats" :key="format.service_format_id" :value="format.service_format_id">
            {{ $t(`service_format.types.${format.service_format_id}`) }}
          </v-btn>
        </v-btn-toggle>
        <v-row>
          <v-col cols="12" md="7">
            <v-card class="shop-page__panel h-100">
              <h2 class="shop-page__panel-title">
                <v-icon :icon="mdiClockOutline" size="20" />{{ $t('shop_page.hours') }}
              </h2>
              <ShopHoursTimeline :weekly-hours="weeklyHours" :today-day-of-week="todayDayOfWeek" />
            </v-card>
          </v-col>
          <v-col cols="12" md="5">
            <v-card class="shop-page__panel h-100">
              <h2 class="shop-page__panel-title">
                <v-icon :icon="mdiMopedOutline" size="20" />{{ $t('shop_page.section_order') }}
              </h2>
              <ShopOrderTerms
                v-if="deadlineRule != null"
                :delivery-ranges="deliveryRanges"
                :deadline-rule="deadlineRule"
                :address="address"
                :has-invoice="(shop.shop_invoice_number ?? '') !== ''"
              />
            </v-card>
          </v-col>
        </v-row>
      </v-col>
    </v-row>

    <v-row class="justify-center">
      <v-col cols="12" md="10">
        <h2 class="text-h5 font-weight-bold mt-4">{{ $t('shop_page.section_menu') }}</h2>
      </v-col>
    </v-row>
    <v-row v-if="menus == null" class="justify-center">
      <v-col cols="auto" class="my-6">
        <v-progress-circular indeterminate color="primary" />
      </v-col>
    </v-row>
    <v-row v-else-if="menus.length === 0" class="justify-center">
      <v-col cols="12" md="10">{{ $t('shop_page.menu_empty') }}</v-col>
    </v-row>
    <v-row v-else class="justify-center">
      <v-col cols="12" md="10">
        <v-row>
          <v-col v-for="menu in menus" :key="menu.menu_id" cols="12" sm="6" md="4" class="d-flex">
            <MenuCard
              class="flex-grow-1"
              :menu="menu"
              :image-url="partnerStore?.menuImageUrls.get(menu.menu_id) ?? ''"
            />
          </v-col>
        </v-row>
      </v-col>
    </v-row>
  </template>
</template>

<style lang="scss" scoped>
.shop-page__back {
  display: inline-flex;
  align-items: center;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  text-decoration: none;
}

.shop-page__description {
  white-space: pre-wrap;
}

.shop-page__panel {
  display: flex;
  flex-direction: column;
  padding-block: 20px;
  padding-inline: 20px;
}

.shop-page__panel-title {
  display: flex;
  align-items: center;
  color: rgba(var(--v-theme-on-surface), var(--v-high-emphasis-opacity));
  font-size: 1.0625rem;
  font-weight: 700;
  gap: 8px;
  margin-block-end: 16px;

  .v-icon {
    color: rgb(var(--v-theme-primary));
  }
}
</style>
