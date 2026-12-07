<script setup lang="ts">
import {
  mdiStorefrontOutline,
  mdiFileImageOutline,
  mdiEarth,
  mdiEmailMultipleOutline,
  mdiFileDocumentOutline,
} from '@mdi/js'
import { useI18n } from 'vue-i18n'
import { usePartnerStore, BokudeliPartnerShop } from '@shokujii/base/stores/partner.js'
import { useValidators } from '@shokujii/base/composable/validators.js'
import { getAuth } from 'firebase/auth'
import { GENRE_ARRAY } from '@shokujii/common/schemas/PartnerShop.js'
import ImageInput from '@shokujii/base/components/ImageInput.vue'
import { fetchLocationByPostalcode } from '@shokujii/base/utils/fetchLocation.js'
import { useNotification } from '@shokujii/base/composable/notification.js'
import ConfirmDialog from '@shokujii/base/components/ConfirmDialog.vue'
import { getServiceFormatsPath } from '@/navigation/utils'

const notification = useNotification()

const { t: $t } = useI18n()

const {
  requiredValidator,
  postalCodeValidator,
  phoneValidator,
  maxLengthValidator,
  emailValidator,
  invoiceValidatorJapan,
} = useValidators()

const partnerId = getAuth().currentUser?.uid ?? ''
const partnerStore = usePartnerStore(partnerId)

const shop = ref(
  await new Promise<BokudeliPartnerShop>((resolve) => {
    watch(
      () => partnerStore.shops,
      (shops) => {
        if (shops != null) {
          if (shops.length === 0) {
            const shop = new BokudeliPartnerShop(partnerId, null, {})
            shop.shop_email = getAuth().currentUser?.email ?? ''
            resolve(shop)
          } else {
            resolve(Object.assign(Object.create(Object.getPrototypeOf(shops[0])), shops[0]))
          }
          stop()
        }
      },
      { immediate: true },
    )
  }),
)

const isSaving = ref(false)
const imageFile = ref<File | null>(null)

const isValid = ref(false)

// 郵便番号検証と位置情報取得の状態管理
const validatedPostalCode = ref<string | null>(null) // 位置情報取得に成功した郵便番号（成功時のみ値が入る）

// エラーダイアログの状態管理
const showPostalcodeErrorDialog = ref(false)
const postalcodeErrorMessage = ref<string>('')

// 郵便番号の連続入力時、古いリクエストが最新の値に影響しないようdebounceを適用
watchDebounced(
  () => shop.value?.shop_postcode,
  async (requestPostalCode) => {
    if (requestPostalCode == null) {
      return
    }

    // 必須チェックと郵便番号の形式チェック（7桁の数字）
    if (requiredValidator(requestPostalCode) !== true || postalCodeValidator(requestPostalCode) !== true) {
      shop.value.shop_address_base = ''
      shop.value.shop_address_detail = ''
      return
    }

    // 検証済み郵便番号と緯度経度をリセット
    validatedPostalCode.value = null
    shop.value.shop_address_latitude = undefined
    shop.value.shop_address_longitude = undefined

    try {
      // 郵便番号から位置情報を取得（PostcodeJP API 呼び出し）
      const location = await fetchLocationByPostalcode(requestPostalCode)

      // レスポンスが返ってきた時点で、現在の郵便番号と一致するか確認
      // レースコンディション対策: 古いリクエストの結果を無視する
      if (shop.value.shop_postcode !== requestPostalCode) {
        return
      }

      // 位置情報が取得できなかった場合
      if (location?.address == null) {
        postalcodeErrorMessage.value = $t('shop.postalcode_error_not_found')
        showPostalcodeErrorDialog.value = true
        return
      }

      // 位置情報が取得できた場合、検証済み郵便番号と緯度経度を更新
      validatedPostalCode.value = requestPostalCode
      shop.value.shop_address_latitude = location.latitude
      shop.value.shop_address_longitude = location.longitude

      // 住所1（基本）を郵便番号APIの結果で設定
      shop.value.shop_address_base = location.address
    } catch (error) {
      // レスポンスが返ってきた時点で、現在の郵便番号と一致するか確認
      if (shop.value.shop_postcode !== requestPostalCode) {
        return // 既に別の郵便番号が入力されている場合は処理をスキップ
      }

      postalcodeErrorMessage.value = $t('shop.postalcode_error_fetch')
      showPostalcodeErrorDialog.value = true
      console.error('Error fetching postal code data:', error)
    }
  },
  { debounce: 500, immediate: true },
)

const hasInvoice = computed({
  get: () => shop.value?.shop_invoice_number != null,
  set: (value) => {
    if (value) {
      shop.value.shop_invoice_number = ''
    } else {
      delete shop.value.shop_invoice_number
    }
  },
})

watch(
  () => shop.value?.shop_url_twitter,
  (url) => {
    if (url?.startsWith('https://x.com/') ?? false) {
      shop.value.shop_url_twitter = url?.replace('https://x.com/', '')
    }
  },
  { immediate: true },
)

watch(
  () => shop.value?.shop_url_facebook,
  (url) => {
    if (url?.startsWith('https://www.facebook.com/') ?? false) {
      shop.value.shop_url_facebook = url?.replace('https://www.facebook.com/', '')
    }
  },
  { immediate: true },
)

watch(
  () => shop.value?.shop_url_instagram,
  (url) => {
    if (url?.startsWith('https://www.instagram.com/') ?? false) {
      shop.value.shop_url_instagram = url?.replace('https://www.instagram.com/', '')
    }
  },
  { immediate: true },
)

const handlePostalCodeErrorDialogOk = () => {
  if (shop.value != null) {
    shop.value.shop_postcode = ''
    shop.value.shop_address_base = ''
    shop.value.shop_address_detail = ''
  }
  showPostalcodeErrorDialog.value = false
}

const submit = async () => {
  isSaving.value = true
  try {
    await partnerStore.updateShop(toRaw(shop.value), imageFile.value ?? undefined)
    notification.show($t('shop.saved'), 'success')
  } catch (e) {
    console.error(e)
    notification.show($t('shop.save_error'), 'error')
  } finally {
    isSaving.value = false
  }
}
</script>

<template>
  <v-form v-model="isValid" @submit.prevent="submit">
    <v-row class="justify-center">
      <v-col cols="12" sm="12" md="9" class="px-0">
        <v-card class="mb-10" flat>
          <template v-slot:title>
            <v-icon size="40" class="text--primary me-3" :icon="mdiStorefrontOutline" />
            <span>{{ $t('shop.info') }}</span>
          </template>
          <v-card-text>
            <v-text-field
              v-model="shop.shop_name"
              outlined
              dense
              :label="$t('shop.name')"
              :rules="[requiredValidator]"
            />
          </v-card-text>
          <v-card-text>
            <v-text-field
              v-model="shop.shop_postcode"
              outlined
              dense
              :label="$t('postal_code')"
              :rules="[requiredValidator, postalCodeValidator]"
            />
          </v-card-text>
          <v-card-text>
            <v-text-field
              v-model="shop.shop_address_base"
              outlined
              dense
              readonly
              :label="$t('address')"
              :hint="$t('address_hint')"
              persistent-hint
              :rules="[requiredValidator]"
            />
          </v-card-text>
          <v-card-text>
            <v-text-field
              v-model="shop.shop_address_detail"
              outlined
              dense
              :label="$t('detail_address')"
              :hint="$t('detail_address_hint')"
              persistent-hint
              :rules="[requiredValidator]"
            />
          </v-card-text>
          <v-card-text>
            <v-text-field
              v-model="shop.shop_phone"
              outlined
              dense
              :label="$t('phone_number')"
              :rules="[requiredValidator, phoneValidator]"
            />
          </v-card-text>
          <v-card-text>
            <v-select
              v-model="shop.shop_genre"
              :items="GENRE_ARRAY"
              outlined
              dense
              :label="$t('shop.genre')"
              :rules="[requiredValidator]"
            />
          </v-card-text>
          <v-card-text>
            <v-textarea
              v-model="shop.shop_description"
              outlined
              dense
              :label="$t('shop.description')"
              :rules="[requiredValidator, (v: string) => maxLengthValidator(v, 300)]"
            />
          </v-card-text>
          <v-card-text>
            <v-text-field v-model="shop.shop_url" outlined dense :label="$t('shop.url')" :hint="$t('shop.url_hint')" />
          </v-card-text>
          <v-card-text>
            <v-text-field
              v-model="shop.shop_url_twitter"
              outlined
              dense
              :label="$t('shop.url_twitter')"
              :hint="$t('shop.url_twitter_hint')"
              prefix="https://x.com/"
            />
          </v-card-text>
          <v-card-text>
            <v-text-field
              v-model="shop.shop_url_facebook"
              outlined
              dense
              :label="$t('shop.url_facebook')"
              :hint="$t('shop.url_facebook_hint')"
              prefix="https://www.facebook.com/"
            />
          </v-card-text>
          <v-card-text>
            <v-text-field
              v-model="shop.shop_url_instagram"
              outlined
              dense
              :label="$t('shop.url_instagram')"
              :hint="$t('shop.url_instagram_hint')"
              prefix="https://www.instagram.com/"
            />
          </v-card-text>
          <v-card-text>
            <v-btn type="submit" :disabled="!isValid" :loading="isSaving">{{ $t('shop.submit') }}</v-btn>
          </v-card-text>
        </v-card>
        <v-card class="my-10" flat>
          <template v-slot:title>
            <v-icon size="40" class="text--primary me-3" :icon="mdiFileImageOutline" />
            <span>{{ $t('shop.image') }}</span>
          </template>
          <v-card-text class="hint-text">
            <ImageInput
              :urls="[partnerStore.shopImageUrls.get(shop.shop_id)]"
              :rules="[requiredValidator]"
              style="width: 100%; aspect-ratio: 120/63"
              :cover="true"
              @fileSelected="(f) => (imageFile = f)"
            />
            {{ $t('shop.image_hint') }}
          </v-card-text>
          <v-card-text>
            <v-btn type="submit" :disabled="!isValid" :loading="isSaving">{{ $t('shop.submit') }}</v-btn>
          </v-card-text>
        </v-card>
        <v-card v-if="validatedPostalCode != null" class="my-10" flat>
          <template v-slot:title>
            <v-icon size="40" class="text--primary me-3" :icon="mdiEarth" />
            <span>{{ $t('shop.base_point') }}</span>
          </template>
          <v-card-text>
            <v-row>
              <v-col cols="6">
                <v-text-field v-model="shop.shop_address_latitude" outlined dense readonly :label="$t('latitude')" />
              </v-col>
              <v-col cols="6">
                <v-text-field v-model="shop.shop_address_longitude" outlined dense readonly :label="$t('longitude')" />
              </v-col>
            </v-row>
          </v-card-text>
          <v-card-text class="hint-text">
            <div v-html="$t('shop.base_point_hint', [validatedPostalCode])"></div>
          </v-card-text>
        </v-card>
        <v-alert type="info" variant="tonal" class="my-10">
          {{ $t('shop.service_formats_moved') }}
          <router-link :to="getServiceFormatsPath()">{{ $t('navigation.service_formats') }}</router-link>
        </v-alert>
        <v-card class="my-10" flat>
          <template v-slot:title>
            <v-icon size="40" class="text--primary me-3" :icon="mdiEmailMultipleOutline" />
            <span>{{ $t('shop.email_sub') }}</span>
          </template>
          <v-card-text>
            <v-text-field v-model="shop.shop_email" readonly outlined dense :label="$t('email')" />
          </v-card-text>
          <v-card-text>
            <v-text-field
              v-model="shop['shop_email_sub1']"
              outlined
              dense
              :label="$t('shop.email_sub_n', [1])"
              :rules="[emailValidator]"
            />
          </v-card-text>
          <v-card-text>
            <v-text-field
              v-model="shop['shop_email_sub2']"
              outlined
              dense
              :label="$t('shop.email_sub_n', [2])"
              :rules="[emailValidator]"
            />
          </v-card-text>
          <v-card-text>
            <v-text-field
              v-model="shop['shop_email_sub3']"
              outlined
              dense
              :label="$t('shop.email_sub_n', [3])"
              :rules="[emailValidator]"
            />
          </v-card-text>
          <v-card-text class="hint-text">
            <div v-html="$t('shop.email_sub_hint')"></div>
          </v-card-text>
          <v-card-text>
            <v-btn type="submit" :disabled="!isValid" :loading="isSaving">{{ $t('shop.submit') }}</v-btn>
          </v-card-text>
        </v-card>
        <v-card class="my-10" flat>
          <template v-slot:title>
            <v-icon size="40" class="text--primary me-3" :icon="mdiFileDocumentOutline" />
            <span>{{ $t('shop.invoice') }}</span>
          </template>
          <v-card-text>
            <v-switch v-model="hasInvoice" :label="`${hasInvoice ? $t('shop.has_invoice') : $t('shop.no_invoice')}`" />
            <v-text-field
              class="mt-3"
              :key="hasInvoice ? 'hasInvoice' : 'noInvoice'"
              v-model="shop.shop_invoice_number"
              outlined
              dense
              :disabled="!hasInvoice"
              :label="$t('invoice_number')"
              :rules="hasInvoice ? [invoiceValidatorJapan, requiredValidator] : [invoiceValidatorJapan]"
            />
          </v-card-text>
          <v-card-text class="hint-text">
            <div v-html="$t('shop.invoice_hint')"></div>
          </v-card-text>
          <v-card-text>
            <v-btn type="submit" :disabled="!isValid" :loading="isSaving">{{ $t('shop.submit') }}</v-btn>
          </v-card-text>
        </v-card>
        <v-card class="mt-2" flat>
          <template v-slot:title>
            <v-icon size="40" class="text--primary me-3" :icon="mdiStorefrontOutline" />
            <span>{{ $t('shop.is_open') }}</span>
          </template>
          <v-card-text>
            <v-switch
              v-model="shop.is_open"
              :label="`${shop.is_open ? $t('shop.label_open') : $t('shop.label_close')}`"
            />
          </v-card-text>
          <v-card-text class="hint-text">
            <div v-html="$t('shop.is_open_hint')"></div>
          </v-card-text>
          <v-card-text>
            <v-btn type="submit" :disabled="!isValid" :loading="isSaving">{{ $t('shop.submit') }}</v-btn>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>
  </v-form>

  <!-- エラーダイアログ -->
  <ConfirmDialog
    v-model="showPostalcodeErrorDialog"
    :title="$t('shop.postalcode_error_title')"
    ok-text="OK"
    :ok-click="handlePostalCodeErrorDialogOk"
  >
    {{ postalcodeErrorMessage }}
  </ConfirmDialog>
</template>
<style lang="css" scoped>
.hint-text {
  font-size: 13px;
  margin-left: 10px;
  margin-bottom: 10px;
}
</style>
