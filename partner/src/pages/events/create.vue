<script setup lang="ts">
import { where, orderBy } from 'firebase/firestore'
import { getAuth } from 'firebase/auth'
import { usePartnerStore, type BokudeliPartnerShop } from '@shokujii/base/stores/partner.js'
import { useCommunityStore, type CommunityStore } from '@shokujii/base/stores/community.js'
import { getCommunityPath, getShopPath, getEventPath, getUserEventUrl } from '@/navigation/utils'
import { useEventStore, type EventStore, BokudeliEvent, createNewEvent } from '@shokujii/base/stores/event.js'
import { useEventListStore } from '@shokujii/base/stores/eventList.js'
import EventDetailCard from '@shokujii/base/components/eventcreate/EventDetailCard.vue'
import EventBasicInfoCard from '@shokujii/base/components/eventcreate/EventBasicInfoCard.vue'
import { eventPaymentUiStrategyFromEnterpriseId } from '@shokujii/base/composable/eventPaymentUiStrategy.js'
import { type BokudeliCommunity } from '@shokujii/base/stores/community.js'
import { mdiOpenInNew } from '@mdi/js'
import { useNotification } from '@shokujii/base/composable/notification.js'
import { useDisplay } from 'vuetify'
import { computeServiceFormatDeadlineMillis } from '@shokujii/common/utils/serviceFormatEvent.js'

const notification = useNotification()
const display = useDisplay()

const router = useRouter()
const route = useRoute()
const { t: $t } = useI18n()

const partnerId = getAuth().currentUser?.uid ?? ''
const partnerStore = usePartnerStore(partnerId)

const shop = await new Promise<BokudeliPartnerShop | null>((resolve) => {
  watch(
    () => partnerStore.shops,
    (shops) => {
      if (shops != null) {
        if (shops.length === 0) {
          resolve(null)
        } else {
          resolve(shops[0])
        }
        stop()
      }
    },
    { immediate: true },
  )
})

if (shop == null) {
  window.alert($t('alert.make_shop'))
  router.push(getShopPath())
  throw new Error()
}
const communityAccount = shop.community_account
if (communityAccount == null) {
  window.alert($t('alert.make_community_account'))
  router.push(getCommunityPath())
  throw new Error()
}
const communityStore = useCommunityStore(communityAccount) as CommunityStore
const community = await new Promise<BokudeliCommunity>((resolve) => {
  watch(
    () => communityStore.community,
    (community) => {
      if (community != null) {
        resolve(community)
        stop()
      }
    },
    { immediate: true },
  )
})

const communityId = community.community_id
const communityName = community.community_name
const paymentUiStrategy = eventPaymentUiStrategyFromEnterpriseId(community.enterprise_id)

const numOfColumns = computed(() => {
  switch (display.name.value) {
    case 'xs':
      return 1
    case 'sm':
      return 2
    case 'md':
      return 3
    default:
      return 4
  }
})

const communityEventListStore = useEventListStore(
  [where('community_account', '==', communityAccount), orderBy('event_start_datetime', 'desc')],
  numOfColumns.value,
)

const reloadCommunityEventList = (): void => {
  communityEventListStore.reload()
}

let _event: BokudeliEvent
if (route.query.id != null) {
  const eventStore = useEventStore(route.query.id as string) as EventStore
  _event = await new Promise<BokudeliEvent>((resolve) => {
    watch(
      () => eventStore.event,
      (event) => {
        if (event != null) {
          resolve(event)
          stop()
        }
      },
      { immediate: true },
    )
  })
  if (eventStore.event?.community_account !== communityAccount) {
    window.alert($t('alert.invalid_account'))
    router.push(getEventPath())
    throw new Error()
  }
} else {
  _event = new BokudeliEvent(communityId, null, {
    community_account: communityAccount,
    community_id: communityId,
    community_name: communityName,
    event_postalcode: shop.shop_postcode ?? '',
    event_address_base: shop.shop_address_base ?? '',
    event_address_detail: shop.shop_address_detail ?? '',
    event_place: shop.shop_name ?? '',
    event_place_url: shop.shop_url ?? '',
    partner_id: partnerId,
    shop_id: shop.shop_id,
    shop_name: shop.shop_name ?? '',
    event_status: { value: 'in_draft', shop_comment: '' },
  })
}

const event = ref<BokudeliEvent>(_event)

const isLoading = ref(false)
/** 開催内容の画像アップロード中。完了前に保存すると画像が抜けるため、保存ボタンを止める */
const isDescImageUploading = ref(false)
const isValid = ref(false)
const coverImage = ref<File | null>(null)

/** 注文期限はデリバリー業態の設定から出す（店舗の注文期限は v2.18 で業態に移した。03 §5.7） */
const deliveryFormat = computed(
  () =>
    partnerStore.serviceFormatsByShop?.get(shop.shop_id)?.find((format) => format.service_format_id === 'delivery') ??
    null,
)

/** 業態を読み込む前に開始日時を変えたとき true。読み込み後に注文期限を出し直す */
let deadlineWaitingForFormat = false

const updateDeadline = (startTime: number | null | undefined): void => {
  if (startTime == null) {
    event.value.event_deadline_datetime = Date.now()
    return
  }
  const format = deliveryFormat.value
  deadlineWaitingForFormat = format == null
  event.value.event_deadline_datetime =
    (format == null ? null : computeServiceFormatDeadlineMillis(format, { event_start_datetime: startTime })) ??
    startTime
}

watch(() => event.value.event_start_datetime, updateDeadline)

// 業態の購読は deliveryFormat を参照したときに始まる。画面を開いた時点から参照し、読み終えたら出し直す
watch(deliveryFormat, (format) => {
  if (format != null && deadlineWaitingForFormat) {
    updateDeadline(event.value.event_start_datetime)
  }
})

const submit = async (apply: boolean) => {
  isLoading.value = true
  if (apply) {
    event.value.event_status = { value: 'applying_to_admin', shop_comment: '' }
  }
  try {
    if (route.query.id != null) {
      const eventStore = useEventStore(route.query.id as string) as EventStore
      await eventStore.updateEvent(toRaw(event.value))
      if (coverImage.value != null) {
        await eventStore.updateCoverImage(coverImage.value)
      }
      notification.show($t('event.updated'), 'success')
    } else {
      await createNewEvent(toRaw(event.value), coverImage.value)
      notification.show($t('event.created'), 'success')
    }
    reloadCommunityEventList()
    router.push('/events')
  } catch (err) {
    console.error(err)
    notification.show($t('event.error'), 'error')
  } finally {
    isLoading.value = false
  }
}

onUnmounted(() => {
  reloadCommunityEventList()
})
</script>

<template>
  <v-row class="justify-center">
    <v-col cols="12" sm="12" md="9" class="px-0">
      <div>
        <a :href="getUserEventUrl(event.community_account, event.event_id)" target="_blank">
          {{ $t('event.user_event_page') }} <v-icon :icon="mdiOpenInNew" />
        </a>
      </div>
      <v-form v-model="isValid">
        <EventBasicInfoCard v-model="event" class="my-10" :readonly="event.event_status.value !== 'in_draft'" />
        <EventDetailCard
          v-model="event"
          v-model:coverImage="coverImage"
          v-model:descImageUploading="isDescImageUploading"
          :readonly-pf-members-visible-settings="event.event_status.value !== 'in_draft'"
          :readonlyDeadline="event.event_status.value !== 'in_draft'"
          :subdomainTags="community.subdomain_tags"
          :show-album-preview="false"
          :is-new="route.query.id == null"
          :payment-ui-strategy="paymentUiStrategy"
        />
        <v-card-text class="text-end mt-10">
          <v-btn
            color="primary"
            size="large"
            variant="tonal"
            :disabled="!isValid || isDescImageUploading"
            :loading="isLoading"
            @click="submit(false)"
          >
            {{ event.event_id == '' ? $t('event.save_draft') : $t('event.update') }}
          </v-btn>
          <v-btn
            v-if="event.event_status.value === 'in_draft'"
            class="ml-4"
            color="primary"
            size="large"
            :disabled="!isValid || isDescImageUploading"
            :loading="isLoading"
            @click="submit(true)"
          >
            {{ $t('event.apply') }}
          </v-btn>
        </v-card-text>
      </v-form>
    </v-col>
  </v-row>
</template>
