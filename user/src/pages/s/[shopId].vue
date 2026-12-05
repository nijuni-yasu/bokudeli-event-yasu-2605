<script setup lang="ts">
import { mdiCalendarPlus, mdiChevronLeft } from '@mdi/js'
import { getShopEventCreatePath, getShopListPath } from '@/router/utils'
import { useShopListStore } from '@shokujii/base/stores/shopList.js'
import { usePartnerStore } from '@shokujii/base/stores/partner.js'
import { convertStoragePathToURL } from '@shokujii/base/utils/storage.js'
import MenuCard from '@shokujii/base/components/MenuCard.vue'
import { getShopCoverStoragePath } from '@shokujii/common/utils/storagePaths.js'
import { getShopDeadlineRule, getShopDeliveryRanges, getShopWeeklyHours } from '@shokujii/common/utils/shopProfile.js'

const route = useRoute()
const router = useRouter()

const shopId = computed(() => (typeof route.params.shopId === 'string' ? route.params.shopId : ''))

// 一覧と同じ店舗一覧を使う（店舗 ID だけでは partner を引けないため）
const shopListStore = useShopListStore([])

/** 表示する店舗。読み込み中は undefined、見つからない・非公開なら null */
const shop = computed(() => {
  if (shopListStore.shops == null) {
    return undefined
  }
  return shopListStore.shops.find((s) => s.shop_id === shopId.value && s.is_approved && s.is_open) ?? null
})

const partnerStore = computed(() => (shop.value == null ? null : usePartnerStore(shop.value.partner_id)))
/** メニュー（読み込み中は null） */
const menus = computed(() => partnerStore.value?.menus ?? null)

const coverUrl = computed(() =>
  shop.value == null ? '' : convertStoragePathToURL(getShopCoverStoragePath(shop.value.partner_id, shop.value.shop_id)),
)
const weeklyHours = computed(() => (shop.value == null ? [] : getShopWeeklyHours(shop.value)))
const deliveryRanges = computed(() => (shop.value == null ? [] : getShopDeliveryRanges(shop.value)))
const maxDeliveryRange = computed(() => deliveryRanges.value[deliveryRanges.value.length - 1]?.range ?? null)
const deadlineRule = computed(() => (shop.value == null ? null : getShopDeadlineRule(shop.value)))
const address = computed(() =>
  shop.value == null ? '' : [shop.value.shop_address_base, shop.value.shop_address_detail].filter(Boolean).join(' '),
)

/** ログインしていなければ、/manage 配下のガードがログインを求め、ログイン後にこの行き先へ戻す */
const createEvent = () => {
  void router.push(getShopEventCreatePath(shopId.value))
}
</script>

<template>
  <v-row v-if="shop === undefined" class="justify-center">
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
      <v-col cols="12" md="5">
        <v-card class="h-100">
          <v-card-title>{{ $t('shop_page.section_info') }}</v-card-title>
          <v-card-text>
            <dl class="shop-page__dl">
              <dt>{{ $t('shop_page.address') }}</dt>
              <dd>{{ address !== '' ? address : '—' }}</dd>
              <dt>{{ $t('shop_page.hours') }}</dt>
              <dd>
                <table class="shop-page__table">
                  <tbody>
                    <tr v-for="day in weeklyHours" :key="day.dayOfWeek">
                      <th>{{ $t(`day_of_week_short[${day.dayOfWeek}]`) }}</th>
                      <td>{{ day.ranges.length > 0 ? day.ranges.join(' / ') : $t('shop_page.closed_day') }}</td>
                    </tr>
                  </tbody>
                </table>
              </dd>
              <dt>{{ $t('shop_page.invoice') }}</dt>
              <dd>{{ shop.shop_invoice_number ? $t('shop_page.invoice_yes') : $t('shop_page.invoice_no') }}</dd>
            </dl>
          </v-card-text>
        </v-card>
      </v-col>
      <v-col cols="12" md="5">
        <v-card class="h-100">
          <v-card-title>{{ $t('shop_page.section_order') }}</v-card-title>
          <v-card-text>
            <dl class="shop-page__dl">
              <dt>{{ $t('shop_page.delivery_area') }}</dt>
              <dd>
                {{
                  maxDeliveryRange != null
                    ? $t('shop_page.delivery_area_value', { range: maxDeliveryRange })
                    : $t('shop_page.delivery_area_unknown')
                }}
              </dd>
              <dt>{{ $t('shop_page.min_orders') }}</dt>
              <dd>
                <table v-if="deliveryRanges.length > 0" class="shop-page__table">
                  <tbody>
                    <tr v-for="range in deliveryRanges" :key="range.range">
                      <th>{{ $t('shop_page.min_orders_range', { range: range.range }) }}</th>
                      <td>{{ $t('shop_page.min_orders_value', { count: range.min_orders }) }}</td>
                    </tr>
                  </tbody>
                </table>
                <template v-else>—</template>
              </dd>
              <dt>{{ $t('shop_page.deadline') }}</dt>
              <dd v-if="deadlineRule != null">
                {{
                  deadlineRule.kind === 'same_day'
                    ? $t('shop_page.deadline_same_day', { hours: deadlineRule.hours, minutes: deadlineRule.minutes })
                    : $t('shop_page.deadline_days_before', { days: deadlineRule.days, time: deadlineRule.time })
                }}
              </dd>
            </dl>
          </v-card-text>
        </v-card>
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

.shop-page__dl {
  dt {
    font-weight: 700;
    margin-block-start: 12px;

    &:first-child {
      margin-block-start: 0;
    }
  }

  dd {
    margin-block-start: 4px;
  }
}

.shop-page__table {
  border-collapse: collapse;

  th {
    padding-inline-end: 16px;
    font-weight: 400;
    text-align: start;
    white-space: nowrap;
  }

  th,
  td {
    padding-block: 2px;
  }
}
</style>
