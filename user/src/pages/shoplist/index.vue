<script setup lang="ts">
import { getShopPath } from '@/router/utils'
import { useShopListStore } from '@shokujii/base/stores/shopList.js'
import { useValidators } from '@shokujii/base/composable/validators'
import { fetchLocationByPostalcode, type LatLogLocation } from '@shokujii/base/utils/fetchLocation'
import { reportClientError } from '@shokujii/base/utils/reportClientError.js'
import ShopListCard from '@shokujii/base/components/shop/ShopListCard.vue'
import { useServiceFormatListStore } from '@shokujii/base/stores/serviceFormatList.js'
import { getPublicShopList } from '@shokujii/common/utils/partnerShopDeliverable.js'

const { postalCodeValidator } = useValidators()

// イベント編集の店舗選択と同じく全店舗と業態を読み、承認済み・営業中・受け付けている業態があるかは getPublicShopList で絞る
const shopListStore = useShopListStore([])
const serviceFormatListStore = useServiceFormatListStore()
void serviceFormatListStore.load()

const postalcode = ref('')
const location = ref<LatLogLocation | null>(null)
/** 入力した郵便番号から場所を引けなかったか */
const isLocationNotFound = ref(false)

/** 入力中に前の検索結果が後から返ってきても上書きしないための通し番号 */
let locationRequestId = 0

watch(postalcode, async (value) => {
  const requestId = ++locationRequestId
  location.value = null
  isLocationNotFound.value = false
  if (value === '' || postalCodeValidator(value) !== true) {
    return
  }
  try {
    const result = await fetchLocationByPostalcode(value)
    if (requestId !== locationRequestId) {
      return
    }
    location.value = result
    isLocationNotFound.value = result == null
  } catch (error) {
    if (requestId !== locationRequestId) {
      return
    }
    reportClientError(error, { componentInfo: 'shoplist.fetchLocationByPostalcode', severity: 'warn' })
    isLocationNotFound.value = true
  }
})

/** null = 店舗か業態の読み込み中 */
const shops = computed(() => {
  const formatsByShopId = serviceFormatListStore.formatsByShopId
  return shopListStore.shops == null || formatsByShopId == null
    ? null
    : getPublicShopList(location.value, shopListStore.shops, formatsByShopId)
})
const loadError = computed(() => shopListStore.loadError || serviceFormatListStore.loadError)
</script>

<template>
  <v-row class="justify-center">
    <v-col cols="12" md="10">
      <h1 class="pt-4 pb-2 text-sm-h2 text-h4 font-weight-black">{{ $t('shoplist.page_title') }}</h1>
      <p class="text-body-1">{{ $t('shoplist.lead') }}</p>
    </v-col>
  </v-row>
  <v-row class="justify-center">
    <v-col cols="12" md="10">
      <v-text-field
        v-model.trim="postalcode"
        :label="$t('shoplist.postalcode_label')"
        :hint="$t('shoplist.postalcode_hint')"
        :rules="[postalCodeValidator]"
        persistent-hint
        clearable
        inputmode="numeric"
        maxlength="7"
        class="shoplist__postalcode"
        @click:clear="postalcode = ''"
      />
      <p v-if="isLocationNotFound" class="text-body-2 text-error mt-2">{{ $t('shoplist.postalcode_not_found') }}</p>
    </v-col>
  </v-row>
  <v-row v-if="loadError" class="justify-center">
    <v-col cols="12" md="10" class="text-center my-8">{{ $t('shoplist.load_error') }}</v-col>
  </v-row>
  <v-row v-else-if="shops == null" class="justify-center">
    <v-col cols="auto" class="my-8">
      <v-progress-circular indeterminate color="primary" />
    </v-col>
  </v-row>
  <v-row v-else-if="shops.length === 0" class="justify-center">
    <v-col cols="12" md="10" class="text-center my-8">{{ $t('shoplist.empty') }}</v-col>
  </v-row>
  <v-row v-else class="justify-center">
    <v-col cols="12" md="10">
      <v-row>
        <v-col v-for="shop in shops" :key="shop.shop_id" cols="12" sm="6" md="4">
          <router-link :to="getShopPath(shop.shop_id)" class="shoplist__link">
            <ShopListCard :shop="shop" :distance="shop.distance" :is-deliverable="shop.is_deliverable" />
          </router-link>
        </v-col>
      </v-row>
    </v-col>
  </v-row>
</template>

<style lang="scss" scoped>
.shoplist__postalcode {
  max-inline-size: 420px;
}

.shoplist__link {
  display: block;
  block-size: 100%;
  color: inherit;
  text-decoration: none;
}
</style>
