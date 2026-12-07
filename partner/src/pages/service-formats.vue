<script setup lang="ts">
import { getAuth } from 'firebase/auth'
import { useI18n } from 'vue-i18n'
import { usePartnerStore } from '@shokujii/base/stores/partner.js'
import { useNotification } from '@shokujii/base/composable/notification.js'
import type { UpsertServiceFormatRequest } from '@shokujii/common/apis/serviceFormat.js'
import { SERVICE_FORMAT_VALUES, type ServiceFormatType } from '@shokujii/common/schemas/PartnerServiceFormat.js'
import ServiceFormatEditCard from '@/components/ServiceFormatEditCard.vue'
import { serviceFormatErrorKey } from '@/utils/serviceFormatForm'
import { getShopPath } from '@/navigation/utils'

/**
 * 業態設定（03 §4.2.3）。店舗ごとに、デリバリー・テイクアウト・イートインを 1 つずつ設定する。
 * 受け付ける業態が 1 つも無い店舗は、イベントを作る人に表示されない
 */
const notification = useNotification()
const { t: $t } = useI18n()

const partnerId = getAuth().currentUser?.uid ?? ''
const partnerStore = usePartnerStore(partnerId)

/** null = 読み込み中 */
const shops = computed(() => partnerStore.shops)
const selectedShopId = ref<string | null>(null)
const shopId = computed<string | null>(() => selectedShopId.value ?? shops.value?.[0]?.shop_id ?? null)
const shopItems = computed(() =>
  (shops.value ?? []).map((shop) => ({ title: shop.shop_name ?? '', value: shop.shop_id })),
)

/** 店舗の業態（種類 → 業態）。null = 読み込み中 */
const formatsByType = computed(() => {
  const id = shopId.value
  const formatsByShop = partnerStore.serviceFormatsByShop
  if (id == null || formatsByShop == null) {
    return null
  }
  return new Map((formatsByShop.get(id) ?? []).map((format) => [format.service_format_id, format]))
})

const hasAccepting = computed(() => [...(formatsByType.value?.values() ?? [])].some((format) => format.is_accepting))

const menuLists = computed(() => partnerStore.menuLists)

/** 保存中の種類 */
const savingType = ref<ServiceFormatType | null>(null)

const save = async (request: UpsertServiceFormatRequest): Promise<void> => {
  if (savingType.value != null) {
    return
  }
  savingType.value = request.service_format_id
  try {
    await partnerStore.saveServiceFormat(request)
    notification.show($t('service_formats.saved'), 'success')
  } catch (error) {
    console.error(error)
    notification.show($t(serviceFormatErrorKey(error, 'service_formats.errors.save')), 'error')
  } finally {
    savingType.value = null
  }
}
</script>

<template>
  <v-row class="justify-center">
    <v-col cols="12" sm="12" md="9" class="px-0">
      <p class="ma-4 text-body-2 intro">{{ $t('service_formats.intro') }}</p>
      <div v-if="shops == null" class="text-center my-10">
        <v-progress-circular indeterminate color="primary" />
      </div>
      <p v-else-if="shopId == null" class="ma-4">
        <router-link :to="getShopPath()">{{ $t('service_formats.no_shop') }}</router-link>
      </p>
      <template v-else>
        <v-select
          v-if="shopItems.length > 1"
          v-model="selectedShopId"
          class="mx-4"
          :items="shopItems"
          :label="$t('service_formats.shop')"
        />
        <div v-if="formatsByType == null || menuLists == null" class="text-center my-10">
          <v-progress-circular indeterminate color="primary" />
        </div>
        <template v-else>
          <v-alert v-if="!hasAccepting" type="warning" variant="tonal" class="mx-4">
            {{ $t('service_formats.no_accepting') }}
          </v-alert>
          <!-- 保存すると key が変わり、保存済みの内容でフォームを作り直す -->
          <service-format-edit-card
            v-for="type in SERVICE_FORMAT_VALUES"
            :key="`${shopId}/${type}/${formatsByType.get(type)?.updated_at ?? 'new'}`"
            :shop-id="shopId"
            :type="type"
            :format="formatsByType.get(type) ?? null"
            :menu-lists="menuLists"
            :saving="savingType === type"
            @save="save"
          />
        </template>
      </template>
    </v-col>
  </v-row>
</template>

<style lang="css" scoped>
.intro {
  white-space: pre-line;
}
</style>
