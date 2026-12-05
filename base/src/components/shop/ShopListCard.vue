<script setup lang="ts">
import { computed } from 'vue'
import { mdiMapMarkerOutline } from '@mdi/js'
import { type BokudeliPartnerShop } from '@shokujii/base/stores/partner.js'
import { convertStoragePathToURL } from '@shokujii/base/utils/storage.js'
import { getShopCoverStoragePath } from '@shokujii/common/utils/storagePaths.js'

/**
 * 飲食店一覧（/shoplist）の店舗カード（#963）。
 * リンクやボタンは持たない。遷移は親が router-link で包んで行う。
 */
const props = defineProps<{
  shop: BokudeliPartnerShop
  /** 開催地からの距離（km）。開催地が無いときは null */
  distance: number | null
  /** 開催地が配達圏内か。開催地が無いときは null（判定しない） */
  isDeliverable: boolean | null
}>()

const isUndeliverable = computed(() => props.isDeliverable === false)

const coverUrl = computed(() =>
  convertStoragePathToURL(getShopCoverStoragePath(props.shop.partner_id, props.shop.shop_id)),
)

const formatDistance = (distance: number): string => (Math.round(distance * 10) / 10).toFixed(1)
</script>

<template>
  <v-card class="shop-list-card h-100 d-flex flex-column" :class="{ 'shop-list-card--undeliverable': isUndeliverable }">
    <v-img class="shop-list-card__cover" :src="coverUrl" cover aspect-ratio="1.91" />
    <v-card-title class="text-wrap pb-1">{{ shop.shop_name }}</v-card-title>
    <v-card-text class="pb-2">
      <div class="d-flex flex-wrap align-center ga-2">
        <v-chip v-if="shop.shop_genre" size="small">{{ shop.shop_genre }}</v-chip>
        <span v-if="shop.shop_address_base" class="text-body-2 text-medium-emphasis d-inline-flex align-center">
          <v-icon :icon="mdiMapMarkerOutline" size="16" class="me-1" />
          {{ shop.shop_address_base }}
        </span>
      </div>
      <div v-if="shop.shop_description" class="shop-list-card__description text-body-2 mt-2">
        {{ shop.shop_description }}
      </div>
      <div v-if="distance != null" class="text-body-2 mt-2">
        【{{ $t('shop_card.distance') }}】{{ $t('shop_card.distance_value', { distance: formatDistance(distance) }) }}
      </div>
    </v-card-text>
    <v-spacer />
    <div v-if="isUndeliverable" class="shop-list-card__undeliverable mx-4 mb-4 pa-2 text-body-2">
      <v-chip size="small" label variant="flat" class="shop-list-card__undeliverable-reason me-2">
        {{ $t('shop_card.undeliverable') }}
      </v-chip>
      {{ $t('shop_card.undeliverable_hint') }}
    </div>
  </v-card>
</template>

<style lang="scss" scoped>
.shop-list-card__description {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

/* 配達できない店舗: 画像と本文をグレーアウトし、理由の枠だけは読みやすく残す（EventShop と同じ見た目） */
.shop-list-card--undeliverable {
  .shop-list-card__cover {
    filter: grayscale(1);
    opacity: 0.6;
  }

  :deep(.v-card-title),
  .v-card-text {
    opacity: 0.7;
  }
}

.shop-list-card__undeliverable {
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.06);
  color: rgba(var(--v-theme-on-surface), var(--v-high-emphasis-opacity));
}

.shop-list-card__undeliverable-reason {
  background: rgba(var(--v-theme-on-surface), 0.7);
  color: rgb(var(--v-theme-surface));
}
</style>
