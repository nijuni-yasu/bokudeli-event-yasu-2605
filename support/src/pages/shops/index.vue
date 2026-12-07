<script setup lang="ts">
import { orderBy, where, type QueryConstraint } from 'firebase/firestore'
import { useI18n } from 'vue-i18n'
import { useShopListStore } from '@shokujii/base/stores/shopList.js'
import { updateShopStatus } from '@shokujii/base/stores/partner.js'
import type { BokudeliPartnerShop } from '@shokujii/base/stores/partner.js'
import { useServiceFormatListStore } from '@shokujii/base/stores/serviceFormatList.js'
import { serviceFormatDeadlineLabel, serviceFormatWeeklyHours } from '@shokujii/base/utils/serviceFormatLabels.js'
import { serviceFormatOrder, type PartnerServiceFormat } from '@shokujii/common/schemas/PartnerServiceFormat.js'
import { convertToDatetime } from '@shokujii/common/utils/datetime.js'
import ConfirmSwitch from '@/components/ConfirmSwitch.vue'
import SupportFilterChip from '@/components/SupportFilterChip.vue'
import SupportPageHeader from '@/components/SupportPageHeader.vue'
import SupportDetailDrawer from '@/components/SupportDetailDrawer.vue'
import SupportDetailField from '@/components/SupportDetailField.vue'
import type { Notification } from '@shokujii/base/types/index.js'
import { matchesSearch } from '@/utils/search'
import { isQueryFlagActive, withQueryFlag } from '@/utils/queryFlag'

const PAGE_SIZE = 30
const route = useRoute()
const router = useRouter()

const { t: $t, tm: $tm } = useI18n()
const notification = inject<Notification>('notification')

const searchQuery = ref('')
const selected = shallowRef<BokudeliPartnerShop | null>(null)

const drawerOpen = computed({
  get: () => selected.value != null,
  set: (open: boolean) => {
    if (!open) {
      selected.value = null
    }
  },
})

const weekdayLabels = computed((): string[] => {
  const raw = $tm('day_of_week')
  if (!Array.isArray(raw)) {
    return []
  }
  return raw.map((item) => String(item))
})

const buildFilters = (): QueryConstraint[] => {
  const filters: QueryConstraint[] = [orderBy('createdAt', 'desc')]
  if (isQueryFlagActive(route.query.is_approved, 'false')) {
    filters.unshift(where('is_approved', '==', false))
  }
  return filters
}

const shopListStore = shallowRef<ReturnType<typeof useShopListStore>>(useShopListStore(buildFilters(), PAGE_SIZE))

watch(
  () => route.query.is_approved,
  () => {
    shopListStore.value = useShopListStore(buildFilters(), PAGE_SIZE)
  },
)

const showPendingFilter = computed(() => isQueryFlagActive(route.query.is_approved, 'false'))

const shops = computed(() => shopListStore.value.shops)

const filteredShops = computed(() => {
  if (shops.value == null) {
    return null
  }
  return shops.value.filter((shop) =>
    matchesSearch(
      [shop.shop_name, shop.fullAddress, shop.shop_phone, shop.shop_email, shop.shop_postcode],
      searchQuery.value,
    ),
  )
})

const showingCount = computed(() => {
  if (searchQuery.value.trim() === '' || filteredShops.value == null) {
    return null
  }
  return filteredShops.value.length
})

const serviceFormatListStore = useServiceFormatListStore()
void serviceFormatListStore.load()

/** 店舗の業態（デリバリー・テイクアウト・イートインの順）。null = 読み込み中 */
const formatsOf = (shop: BokudeliPartnerShop): PartnerServiceFormat[] | null => {
  const formatsByShopId = serviceFormatListStore.formatsByShopId
  if (formatsByShopId == null) {
    return null
  }
  return [...(formatsByShopId.get(shop.shop_id) ?? [])].sort(
    (a, b) => serviceFormatOrder(a.service_format_id) - serviceFormatOrder(b.service_format_id),
  )
}

/** 一覧の「受け付ける業態」。読み込み中は空 */
const acceptingFormatsLabel = (shop: BokudeliPartnerShop): string => {
  const formats = formatsOf(shop)
  if (formats == null) {
    return ''
  }
  const accepting = formats.filter((format) => format.is_accepting)
  return accepting.length === 0
    ? $t('shops.no_accepting_format')
    : accepting.map((format) => $t(`service_format.types.${format.service_format_id}`)).join('・')
}

const formatTitle = (format: PartnerServiceFormat): string =>
  `${$t(`service_format.types.${format.service_format_id}`)}（${format.is_accepting ? $t('shops.format_accepting') : $t('shops.format_not_accepting')}）`

const weeklyHoursLines = (format: PartnerServiceFormat): string[] =>
  serviceFormatWeeklyHours(format).map(
    (day) =>
      `${weekdayLabels.value[day.dayOfWeek] ?? ''}: ${day.ranges.length === 0 ? $t('service_format.detail.closed_day') : day.ranges.join(' / ')}`,
  )

const updating = ref<Set<string>>(new Set())

const changeStatus = async (
  shop: BokudeliPartnerShop,
  status: { is_open?: boolean; is_approved?: boolean },
): Promise<void> => {
  updating.value = new Set(updating.value).add(shop.shop_id)
  try {
    await updateShopStatus(shop.partner_id, shop.shop_id, status)
    Object.assign(shop, status)
    if (notification != null) {
      notification.message = $t('common.updated')
      notification.color = 'success'
    }
  } catch (error) {
    console.error(error)
    if (notification != null) {
      notification.message = $t('common.update_failed')
      notification.color = 'error'
    }
    shopListStore.value.reload()
  } finally {
    const next = new Set(updating.value)
    next.delete(shop.shop_id)
    updating.value = next
  }
}

const setPendingFilter = (active: boolean): void => {
  void router.replace({ query: withQueryFlag(route.query, 'is_approved', 'false', active) })
}
</script>

<template>
  <div class="support-page">
    <v-card class="support-sheet" elevation="0" rounded="0">
      <SupportPageHeader
        v-model:search="searchQuery"
        :title="$t('shops.title')"
        :total-count="shopListStore.totalCount"
        :showing-count="showingCount"
      >
        <template #filters>
          <SupportFilterChip
            :active="showPendingFilter"
            :label="$t('filter.pending_approval')"
            @update:active="setPendingFilter"
          />
        </template>
      </SupportPageHeader>

      <v-alert v-if="shopListStore.loadError" type="error" variant="tonal" class="ma-4">
        {{ $t('common.load_failed') }}
        <v-btn variant="text" size="small" @click="shopListStore.reload()">{{ $t('common.retry') }}</v-btn>
      </v-alert>
      <v-alert v-if="serviceFormatListStore.loadError" type="error" variant="tonal" class="ma-4">
        {{ $t('shops.service_formats_load_failed') }}
        <v-btn variant="text" size="small" @click="serviceFormatListStore.reload()">{{ $t('common.retry') }}</v-btn>
      </v-alert>

      <div class="support-table-wrap">
        <v-table density="compact" class="support-table">
          <thead>
            <tr>
              <th>{{ $t('shops.name') }}</th>
              <th>{{ $t('shops.address') }}</th>
              <th>{{ $t('shops.service_formats') }}</th>
              <th>{{ $t('shops.created_at') }}</th>
              <th>{{ $t('shops.is_open') }}</th>
              <th>{{ $t('shops.is_approved') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="shop in filteredShops ?? []"
              :key="`${shop.partner_id}/${shop.shop_id}`"
              class="support-row-clickable"
              :class="{ 'support-row--pending': !shop.is_approved }"
              @click="selected = shop"
            >
              <td>
                <div class="support-cell-primary">{{ shop.shop_name }}</div>
                <div class="support-cell-sub support-mono-id">{{ shop.shop_email }}</div>
              </td>
              <td>
                <span class="line-clamp-2">{{ shop.shop_postcode }} {{ shop.fullAddress }}</span>
              </td>
              <td class="support-table-col-nowrap">{{ acceptingFormatsLabel(shop) }}</td>
              <td class="support-table-col-nowrap">{{ convertToDatetime(shop.createdAt) }}</td>
              <td>
                <ConfirmSwitch
                  :model-value="shop.is_open"
                  :on-label="$t('shops.is_open_on')"
                  :off-label="$t('shops.is_open_off')"
                  :disabled="updating.has(shop.shop_id)"
                  @update:model-value="(value) => changeStatus(shop, { is_open: value })"
                />
              </td>
              <td>
                <ConfirmSwitch
                  :model-value="shop.is_approved"
                  :on-label="$t('shops.is_approved_on')"
                  :off-label="$t('shops.is_approved_off')"
                  tone="pending"
                  :disabled="updating.has(shop.shop_id)"
                  @update:model-value="(value) => changeStatus(shop, { is_approved: value })"
                />
              </td>
            </tr>
            <tr v-if="filteredShops != null && filteredShops.length === 0">
              <td colspan="6" class="text-center py-6">
                {{ shops != null && shops.length > 0 ? $t('common.search_no_match') : $t('common.no_data') }}
              </td>
            </tr>
          </tbody>
        </v-table>
      </div>

      <div v-if="shops == null" class="d-flex justify-center py-8">
        <v-progress-circular indeterminate />
      </div>

      <v-card-actions v-if="shopListStore.hasMore" class="justify-center">
        <v-btn variant="tonal" @click="shopListStore.next()">{{ $t('common.load_more') }}</v-btn>
      </v-card-actions>
    </v-card>

    <SupportDetailDrawer v-model="drawerOpen" :title="selected?.shop_name ?? $t('shops.title')">
      <dl v-if="selected != null" class="support-detail-list">
        <SupportDetailField :label="$t('shops.address')">
          {{ selected.shop_postcode }} {{ selected.fullAddress }}
        </SupportDetailField>
        <SupportDetailField :label="$t('shops.contact')">
          <div>{{ selected.shop_phone }}</div>
          <div>{{ selected.shop_email }}</div>
        </SupportDetailField>
        <SupportDetailField
          v-for="format in formatsOf(selected) ?? []"
          :key="format.service_format_id"
          :label="formatTitle(format)"
        >
          <div v-for="line in weeklyHoursLines(format)" :key="line">{{ line }}</div>
          <div>{{ $t('service_format.detail.deadline') }}: {{ serviceFormatDeadlineLabel(format, $t) }}</div>
          <div v-for="(item, index) in format.range_min_orders ?? []" :key="index">
            {{ $t('shops.range_min_orders_item', { range: item.range, count: item.min_orders }) }}
          </div>
        </SupportDetailField>
        <SupportDetailField v-if="formatsOf(selected)?.length === 0" :label="$t('shops.service_formats')">
          {{ $t('shops.no_format') }}
        </SupportDetailField>
        <SupportDetailField :label="$t('shops.created_at')">
          {{ convertToDatetime(selected.createdAt) }}
        </SupportDetailField>
      </dl>
    </SupportDetailDrawer>
  </div>
</template>
