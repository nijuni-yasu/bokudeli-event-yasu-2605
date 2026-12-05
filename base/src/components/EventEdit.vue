<script setup lang="ts">
import { ref, shallowRef, reactive, computed, watch, nextTick, onMounted, onUnmounted, toRaw } from 'vue'
import { DateTime } from 'luxon'
import { isPickupWindowInShopTime } from '@shokujii/common/utils/eventPickup.js'
import {
  validateReservationRequest,
  type ReservationRequestReasonCode,
} from '@shokujii/common/utils/validateReservationRequest.js'
import { getReservationLeadTimeMinDateString } from '@shokujii/common/utils/reservationLeadTime.js'
import { reasonCodesToMessages } from '@shokujii/base/utils/reservationRequestMessages'
import {
  collectEventBasicInfoValidationMessages,
  collectEventDetailValidationMessages,
  isEventStartDatetimeInPast,
} from '@shokujii/base/utils/eventEditValidationMessages'
import EventBasicInfoCard from '@shokujii/base/components/eventcreate/EventBasicInfoCard.vue'
import EventShop from '@shokujii/base/components/eventcreate/EventShop.vue'
import EventMenu from '@shokujii/base/components/eventcreate/EventMenu.vue'
import EventDetailCard from '@shokujii/base/components/eventcreate/EventDetailCard.vue'
import EventFormSelectCard from '@shokujii/base/components/eventcreate/EventFormSelectCard.vue'
import { clearEventFormConfig, setEventFormFromCommunity } from '@shokujii/base/apis/form.js'
import { fetchEventFormSourceId } from '@shokujii/base/stores/eventForm.js'
import type { CommunityFormSummary } from '@shokujii/common/apis/form.js'
import { toCommunityFormSummary } from '@shokujii/common/utils/communityFormSummary.js'
import { isEventFormEditableStatus } from '@shokujii/common/schemas/formFields.js'
import EventShopNotice from '@shokujii/base/components/eventcreate/EventShopNotice.vue'
import EventEditStepNav from '@shokujii/base/components/eventcreate/EventEditStepNav.vue'
import { eventPaymentUiStrategyFromEnterpriseId } from '@shokujii/base/composable/eventPaymentUiStrategy.js'
import { eventDraftPreparerFromEnterpriseId } from '@shokujii/base/stores/eventDraft.js'
import { BokudeliEvent, createNewEvent, updateEventMenus } from '@shokujii/base/stores/event.js'
import { usePartnerStore, type BokudeliPartnerMenu, type BokudeliPartnerShop } from '@shokujii/base/stores/partner.js'
import { BokudeliEventMenu } from '@shokujii/base/stores/event'
import { useAppCommunityStore } from '@shokujii/base/composable/useAppCommunityStore.js'
import { useCreateAppEventStore } from '@shokujii/base/composable/useAppEventStore.js'
import { useCurrentUserStore } from '@shokujii/base/stores/currentUser.js'
import { useShopListStore } from '@shokujii/base/stores/shopList'
import {
  convertPartnerMenusToEventMenus,
  updateEventMenusIsSelected,
  shouldRegenerateFromPartnerMenus,
  shouldUpdateExistingMenusOnly,
} from '@shokujii/common/utils/eventMenuConverter.js'
import { NO_ORDER_PARTICIPATION_MENU_ID } from '@shokujii/common/schemas/EventItemType.js'
import { isPartnerSuppliedItem } from '@shokujii/common/utils/eventItemType.js'
import { useRouter } from 'vue-router'
import { getCommunityPath, getManageCommunityAlbumPath } from '@/router/utils'
import type { ResolveManageCommunityFormsPathFn } from '@shokujii/base/types/profilePathResolvers.js'
import { fetchLocationByPostalcode, LatLogLocation } from '@shokujii/base/utils/fetchLocation'
import { updateEventDeadlineFromShop } from '@shokujii/common/utils/eventShopDeadline.js'
import {
  applyMinimumParticipantsForEventSave,
  MinimumParticipantsSaveError,
} from '@shokujii/common/utils/minimumParticipants.js'
import {
  getPartnerShopsWithAvailability,
  isPartnerShopIdDeliverableAt,
  type PartnerShopAvailability,
} from '@shokujii/common/utils/partnerShopDeliverable.js'
import { isAddressBaseValidForPostalcode } from '@shokujii/base/utils/isAddressBaseValidForPostalcode'
import { useValidators } from '@shokujii/base/composable/validators'
import ConfirmDialog from '@shokujii/base/components/ConfirmDialog.vue'
import { useNotification } from '@shokujii/base/composable/notification'
import { mdiChevronLeft, mdiChevronRight, mdiEmailOutline } from '@mdi/js'

import { useI18n } from 'vue-i18n'
const { t: $t } = useI18n()
const { show: showNotification } = useNotification()

const router = useRouter()

const props = defineProps<{
  communityAccount: string
  eventId?: string
  step?: string
  /** 新規作成で選んでおく店舗（店舗ページから来たとき。#963） */
  initialShopId?: string
  resolveFormsPath: ResolveManageCommunityFormsPathFn
}>()

const emits = defineEmits<{
  updated: [id: string]
}>()

const {
  requiredValidator,
  postalCodeValidator,
  urlValidator,
  requiredHtmlValidator,
  positiveIntegerValidator,
  emailValidator,
} = useValidators()

const alertDialog = reactive({
  visible: false,
  message: '',
  onClose: undefined as (() => void) | undefined,
})

const reserveValidationDialog = reactive({
  visible: false,
  messages: [] as string[],
})

const step1ValidationDialog = reactive({
  visible: false,
  messages: [] as string[],
})

const step4ValidationDialog = reactive({
  visible: false,
  messages: [] as string[],
})

const step1FormRef = ref<{ validate: () => Promise<{ valid: boolean }> }>()
const step4FormRef = ref<{ validate: () => Promise<{ valid: boolean }> }>()

const showAlertDialog = (message: string, onClose?: () => void) => {
  alertDialog.message = message
  alertDialog.visible = true
  alertDialog.onClose = onClose
}

const handleAlertDialogOk = () => {
  const onClose = alertDialog.onClose
  alertDialog.onClose = undefined
  onClose?.()
}

const isValid1 = ref(false)
const isValid4 = ref(false)

type ProcessingState = null | 'creating' | 'saving' | 'submitting' | 'reserving'
const processingState = ref<ProcessingState>(null)
/** 開催内容の画像アップロード中。完了前に保存・遷移すると画像が抜けるため、処理中として扱いボタンを止める */
const isDescImageUploading = ref(false)
const isProcessing = computed(() => processingState.value != null || isDescImageUploading.value)

/** 新規ウィザードで Step 3 の初回 Firestore 作成が完了したか */
const hasFirestoreDraft = ref(false)

const shopNoticeRef = shallowRef<{
  openReserveConfirmDialog: () => void
  validateForm: () => Promise<{ valid: boolean } | undefined>
} | null>(null)

const communityStore = useAppCommunityStore(props.communityAccount)
const createAppEventStore = useCreateAppEventStore()

const paymentUiStrategy = computed(() =>
  eventPaymentUiStrategyFromEnterpriseId(communityStore.community?.enterprise_id),
)

const isContactDialogOpen = ref(props.eventId == null)

const _event = ref<BokudeliEvent | null>(null)

/** 非同期初期化の取り違え防止（コミュニティ切り替え・二重実行） */
let communityInitSerial = 0

// Initialize _event when community data becomes available
watch(
  () => communityStore.community,
  (community) => {
    if (props.eventId != null || community == null || _event.value != null) {
      return
    }
    const serial = ++communityInitSerial
    const communityName = community.community_name || ''
    const eventName = communityName ? `${communityName}のイベント` : ''
    const eventDesc = communityName ? `${communityName}のイベント` : ''
    const draftStrategy = eventPaymentUiStrategyFromEnterpriseId(community.enterprise_id)
    const draftPayment = draftStrategy.defaultPaymentWhenDraft

    // PostcodeJP 待ちで画面全体がブロックされないよう、先にイベントを生成する
    _event.value = new BokudeliEvent(community.community_id, null, {
      community_id: community.community_id,
      community_name: community.community_name,
      community_account: community.community_account,
      organizer_fullname: community.community_manager_fullname,
      organizer_company: community.community_company,
      organizer_email: community.community_email,
      organizer_phone_company: community.community_phone,
      event_name: eventName,
      event_desc: eventDesc,
      ...(draftPayment != null ? { event_payment: draftPayment } : {}),
    })

    // コミュニティの郵便番号と住所をPostcodeJP APIから取得して、イベントの郵便番号と住所にコピー
    void (async () => {
      const addressBaseValid = await isAddressBaseValidForPostalcode(
        community.community_postalcode,
        community.community_address_base,
      )
      if (!addressBaseValid) {
        return
      }
      // 既存イベントの場合はコミュニティの郵便番号が変わっていたら上書きしない
      if (serial !== communityInitSerial || props.eventId != null) {
        return
      }
      if (_event.value == null) {
        return
      }
      // 非同期完了前にユーザーが郵便番号を入力していたら上書きしない
      if (_event.value.event_postalcode !== '') {
        return
      }
      _event.value.event_postalcode = community.community_postalcode
      _event.value.event_address_base = community.community_address_base
      _event.value.event_address_detail = community.community_address_detail
    })()
  },
  { immediate: true },
)

const event = computed<BokudeliEvent | null>({
  get: () => {
    if (props.eventId != null) {
      const eventStore = createAppEventStore(props.eventId)
      return eventStore.event
    } else {
      return _event.value
    }
  },
  set: (value) => {
    if (value == null) {
      return
    }
    if (props.eventId != null) {
      const eventStore = createAppEventStore(props.eventId)
      eventStore.event = value
    } else {
      _event.value = value
    }
  },
})

const albumManageUrl = computed(() => {
  const e = event.value
  return e != null ? getManageCommunityAlbumPath(e.community_account) : ''
})

const location = ref<LatLogLocation | null>(null)
watch(
  () => event.value?.event_postalcode,
  async (postalcode) => {
    if (requiredValidator(postalcode) !== true || postalCodeValidator(postalcode) !== true) {
      location.value = null
    } else {
      location.value = await fetchLocationByPostalcode(postalcode as string)
    }
  },
  { immediate: true },
)

const coverImage = ref<File | null>(null)

const partnerShopListStore = useShopListStore([])

/** 承認済み・営業中の全店舗（注文できない店舗も理由付きで含む。注文できる店舗が先） */
const shops = computed<(BokudeliPartnerShop & PartnerShopAvailability)[] | undefined>(() => {
  const selectedLocation = location.value
  if (selectedLocation == null) {
    return undefined
  }
  return getPartnerShopsWithAvailability(
    { longitude: selectedLocation.longitude, latitude: selectedLocation.latitude },
    event.value?.event_start_datetime,
    partnerShopListStore.shops ?? [],
  )
})

/** 選択中の店舗（注文できる店舗のみ。注文できない店舗は選択済みでも null） */
const selectedShop = computed((): BokudeliPartnerShop | null => {
  if (event.value == null) {
    return null
  }
  return (
    shops.value?.find((shop) => shop.shop_id === event.value?.shop_id && shop.unavailable_reasons.length === 0) ?? null
  )
})

/** マスタ一覧から event.shop_id に一致する店（一覧未取得時は null） */
const resolvedShopFromMaster = computed((): BokudeliPartnerShop | null => {
  const e = event.value
  if (e == null || e.shop_id === '') {
    return null
  }
  return partnerShopListStore.shops?.find((s) => s.shop_id === e.shop_id) ?? null
})

const handleStep2Next = () => {
  if (selectedShop.value == null) {
    return
  }
  const ev = event.value
  const shop = selectedShop.value
  if (ev != null && ev.event_status.value === 'in_draft') {
    updateEventDeadlineFromShop(ev, shop)
  }
  stepper.value++
}

const currentUserStore = useCurrentUserStore()

/**
 * 予約申請のリードタイム下限（JST 当日 0:00 + N 日後）。EventBasicInfoCard の picker 制約に使う。
 * computed のリアクティブ依存に現在時刻は入らないためマウント中の深夜またぎでは再計算されないが、
 * 送信時は submitReservation が押下時刻ベースで再判定するため UI と乖離しても安全側に倒れる。
 */
const minEventStartDate = computed<string>(() => getReservationLeadTimeMinDateString(Date.now()))

/** 下書きの開始日時が過去のあいだは step=1 の「進む」を押せない */
const isDraftEventStartInPast = computed(() => {
  const ev = event.value
  if (ev == null || ev.event_status.value !== 'in_draft') {
    return false
  }
  return isEventStartDatetimeInPast(ev.event_start_datetime, Date.now())
})

const draftEventStartPastMessages = computed(() =>
  isDraftEventStartInPast.value ? [$t('reservation_request_reason.event_start_past')] : [],
)

/** 予約申請ボタンの追加無効化条件: 必要なデータが未取得なら集約バリデーションを呼ばない */
const isReserveDataMissing = computed(() => {
  return (
    partnerShopListStore.totalCount == null ||
    currentUserStore.user == null ||
    currentUserStore.personalInformation == null ||
    location.value == null
  )
})

// @ts-expect-error parseInt can take no string params, then return NaN
const stepQuery = Number.parseInt(props.step)
const stepper = ref(Number.isNaN(stepQuery) ? 1 : stepQuery)

/** 表示中に親からステップを指定し直されたら（概要の設定一覧のリンク等・#2529）そのステップを開く */
watch(
  () => props.step,
  (next) => {
    const n = Number.parseInt(next ?? '')
    if (!Number.isNaN(n)) {
      stepper.value = n
    }
  },
)

watch(
  stepper,
  (newVal) => {
    if (newVal !== 5 || event.value == null || event.value.organizer_memo !== '') return
    const address = [event.value.event_address_base, event.value.event_address_detail].filter(Boolean).join(' ')
    if (address) {
      event.value.organizer_memo = $t('event_edit.organizer_memo_default', { address })
    }
  },
  { immediate: true },
)

/**
 * 店舗選択（ステップ 2）→ メニュー（ステップ 3）で離れたときのスクロール位置。
 * ステップ 3 → 2 で戻ったときに、選択中の店舗カードへスクロールする。カードが見つからなければ位置を復元する（#1534）。
 */
const shopStepScrollY = ref<number | null>(null)
const eventEditPageRef = ref<HTMLElement | null>(null)

/** 画面切り替えの完了を待つ上限。Vuetify の切り替えは 0.3 秒 */
const STEPPER_TRANSITION_TIMEOUT_MS = 1000

/**
 * ステッパーの画面切り替えが終わるまで待つ。
 * Vuetify は切り替え中だけコンテナに高さを直接指定し、終わると外す。
 * 高さが固定されている間にスクロールすると、短いままの領域の末尾で止まってしまう。
 */
const waitForStepperTransitionEnd = async (): Promise<void> => {
  await nextTick()
  const startedAt = performance.now()
  await new Promise<void>((resolve) => {
    const check = () => {
      const container = eventEditPageRef.value?.querySelector<HTMLElement>('.v-window__container')
      const isTransitioning = container != null && container.style.height !== ''
      if (!isTransitioning || performance.now() - startedAt > STEPPER_TRANSITION_TIMEOUT_MS) {
        resolve()
      } else {
        requestAnimationFrame(check)
      }
    }
    requestAnimationFrame(check)
  })
}

watch(stepper, async (newStep, oldStep) => {
  if (oldStep === 2 && newStep === 3) {
    shopStepScrollY.value = window.scrollY
    return
  }
  if (oldStep !== 3 || newStep !== 2) {
    return
  }
  await waitForStepperTransitionEnd()
  if (stepper.value !== 2) {
    return
  }
  const shopId = event.value?.shop_id ?? ''
  const card = shopId !== '' ? document.querySelector<HTMLElement>(`[data-shop-id="${CSS.escape(shopId)}"]`) : null
  if (card != null) {
    card.scrollIntoView({ block: 'center' })
  } else if (shopStepScrollY.value != null) {
    window.scrollTo({ top: shopStepScrollY.value })
  }
})

/**
 * 店舗ページから来たときの店舗（#963）。ステップ 2 に初めて入り、店舗一覧がそろった時点で一度だけ選ぶ。
 * 開催地・日時で注文できないときは選ばず、理由付きの店舗カードへスクロールして選び直してもらう。
 * 初期化時に選ぶと、あとから入る郵便番号の反映で選択が外れるため、ステップ 2 まで待つ。
 */
const pendingInitialShopId = ref(props.eventId == null ? (props.initialShopId ?? '') : '')
watch([stepper, shops], async ([step, list]) => {
  const shopId = pendingInitialShopId.value
  // shops は店舗マスタの読み込み中も空配列になりうるため、マスタ自体の読み込み完了を待つ
  if (shopId === '' || step !== 2 || list == null || partnerShopListStore.shops == null || event.value == null) {
    return
  }
  pendingInitialShopId.value = ''
  const shop = list.find((s) => s.shop_id === shopId)
  if (shop != null && shop.unavailable_reasons.length === 0) {
    event.value.shop_id = shop.shop_id
    event.value.partner_id = shop.partner_id
    event.value.shop_name = shop.shop_name ?? ''
    updateEventDeadlineFromShop(event.value, shop)
  } else {
    showNotification(
      shop != null ? $t('event_edit.initial_shop_unavailable') : $t('event_edit.initial_shop_not_found'),
      'warning',
    )
  }
  await waitForStepperTransitionEnd()
  if (stepper.value === 2) {
    document.querySelector<HTMLElement>(`[data-shop-id="${CSS.escape(shopId)}"]`)?.scrollIntoView({ block: 'center' })
  }
})

// partner_id に基づいて PartnerMenu を取得（null = 未取得）
const partnerMenus = computed<BokudeliPartnerMenu[] | null>(() => {
  const partnerId = event.value?.partner_id
  if (partnerId == null || partnerId === '') {
    return []
  }
  const partnerStore = usePartnerStore(partnerId)
  return partnerStore.menus ?? null
})

const partnerOptions = computed(() => {
  const partnerId = event.value?.partner_id
  if (partnerId == null || partnerId === '') {
    return []
  }
  return usePartnerStore(partnerId).options
})

const persistedEventIdForMenus = computed(() => {
  if (props.eventId != null) {
    return props.eventId
  }
  if (hasFirestoreDraft.value && event.value != null) {
    return event.value.event_id
  }
  return null
})

// 既存EventMenusを取得（null = 未取得）
const existingMenus = computed<BokudeliEventMenu[] | null>(() => {
  const id = persistedEventIdForMenus.value
  if (id == null) {
    return []
  }
  const eventStore = createAppEventStore(id)
  return eventStore.menus ?? null
})

// ステータスに応じたメニューソースが未取得（null）の場合にローディング中と判定
const isLoadingMenu = computed(() => {
  const eventStatus = event.value?.event_status?.value
  if (shouldUpdateExistingMenusOnly(eventStatus)) {
    return existingMenus.value === null
  }
  if (shouldRegenerateFromPartnerMenus(eventStatus)) {
    return partnerMenus.value === null || partnerOptions.value === null || existingMenus.value === null
  }
  return false
})

// ユーザーのメニュー選択状態を管理
const _userSelectedMenuIds = ref<string[] | null>(null)
const userSelectedMenuIds = computed<string[]>({
  get: () => {
    // _userSelectedMenuIds が null の場合は existingMenus から初期値を取得
    if (_userSelectedMenuIds.value === null) {
      const menuEventId = persistedEventIdForMenus.value
      if (menuEventId == null) {
        return []
      }
      return existingMenus.value?.filter((m) => m.is_selected).map((m) => m.menu_id) ?? []
    }
    return _userSelectedMenuIds.value
  },
  set: (value: string[]) => {
    _userSelectedMenuIds.value = value
  },
})

const _noOrderParticipationSelected = ref<boolean | null>(null)
const noOrderParticipationSelected = computed<boolean>({
  get: () => {
    if (_noOrderParticipationSelected.value !== null) {
      return _noOrderParticipationSelected.value
    }
    const reservation = existingMenus.value?.find((m) => m.menu_id === NO_ORDER_PARTICIPATION_MENU_ID)
    return reservation?.is_selected ?? false
  },
  set: (value: boolean) => {
    _noOrderParticipationSelected.value = value
  },
})

const normalizePostalDigits = (p: string | undefined): string => (p ?? '').replace(/\D/g, '')

/** 下書き時に店舗・メニュー選択を外し、締切を開始日時に揃える（店舗再選択後に updateEventDeadlineFromShop で上書き） */
const clearShopSelectionForDraft = (reason: 'postal' | 'incompatible_datetime'): void => {
  const e = event.value
  if (e == null || e.event_status?.value !== 'in_draft') {
    return
  }
  if (e.shop_id === '') {
    return
  }
  e.shop_id = ''
  e.partner_id = ''
  e.shop_name = ''
  _userSelectedMenuIds.value = null
  _noOrderParticipationSelected.value = null
  const start = e.event_start_datetime
  if (start != null && start > 0) {
    e.event_deadline_datetime = start
  }
  showNotification(
    reason === 'postal'
      ? $t('event_edit.shop_cleared_postal_changed')
      : $t('event_edit.shop_cleared_incompatible_datetime'),
    'warning',
  )
}

watch(
  () => event.value?.event_postalcode,
  (newPc, oldPc) => {
    const e = event.value
    if (e == null || e.event_status?.value !== 'in_draft') {
      return
    }
    if (oldPc === undefined) {
      return
    }
    if (normalizePostalDigits(newPc) === normalizePostalDigits(oldPc)) {
      return
    }
    if (e.shop_id === '') {
      return
    }
    clearShopSelectionForDraft('postal')
  },
)

watch(
  () => ({
    start: event.value?.event_start_datetime,
    shopId: event.value?.shop_id ?? '',
    shop: resolvedShopFromMaster.value,
    listLen: partnerShopListStore.shops?.length ?? 0,
  }),
  ({ start, shopId, shop }) => {
    const e = event.value
    if (e == null || shopId === '') {
      return
    }
    if (e.event_status?.value !== 'in_draft') {
      return
    }
    if (start == null || start === 0) {
      return
    }
    if (shop == null) {
      return
    }
    if (isPickupWindowInShopTime(start, shop)) {
      return
    }
    clearShopSelectionForDraft('incompatible_datetime')
  },
)

/**
 * 下書きで開催日時またはお店を変えたら、主催者が指定した受取時刻（#1427）と注文期限（#1797）を取り消して指定し直してもらう。
 * イベントの読み込み・購読でオブジェクトが入れ替わったときは主催者の変更ではないので対象外。
 */
watch(
  () => {
    const e = event.value
    return {
      target: e,
      start: e?.event_start_datetime,
      end: e?.event_end_datetime,
      shopId: e?.shop_id ?? '',
    }
  },
  (next, prev) => {
    const e = next.target
    if (e == null || e !== prev.target || e.event_status?.value !== 'in_draft') {
      return
    }
    if (next.start === prev.start && next.end === prev.end && next.shopId === prev.shopId) {
      return
    }
    const pickupCleared = e.event_pickup_end_datetime != null
    const deadlineCleared = e.event_organizer_deadline_datetime != null
    if (!pickupCleared && !deadlineCleared) {
      return
    }
    e.event_pickup_end_datetime = undefined
    if (deadlineCleared) {
      e.event_organizer_deadline_datetime = undefined
      // 実際の期限をお店の設定から出した期限に戻す。お店を外した場合は店舗選択のときに計算し直す
      const shop = resolvedShopFromMaster.value
      if (shop != null) {
        updateEventDeadlineFromShop(e, shop)
      }
    }
    const messageKey =
      pickupCleared && deadlineCleared
        ? 'event_edit.pickup_end_and_deadline_cleared'
        : pickupCleared
          ? 'event_edit.pickup_end_cleared'
          : 'event_edit.organizer_deadline_cleared'
    showNotification($t(messageKey), 'warning')
  },
)

// 終了またはキャンセル済みのイベントは編集不可
const isFinished = computed(
  () => event.value?.calculatedEventStatus === 'finished' || event.value?.calculatedEventStatus === 'event_canceled',
)

// 表示用のEventMenus（converter経由で変換）
const eventMenus = computed(() => {
  const eventId = event.value?.event_id ?? 'temp'
  const eventStartDatetime = event.value?.event_start_datetime ?? null
  const eventStatus = event.value?.event_status?.value

  if (shouldUpdateExistingMenusOnly(eventStatus)) {
    if (existingMenus.value === null) return []
    const { updatedMenus } = updateEventMenusIsSelected(existingMenus.value, userSelectedMenuIds.value)
    return updatedMenus
  }

  if (shouldRegenerateFromPartnerMenus(eventStatus)) {
    if (partnerMenus.value === null || partnerOptions.value === null) return []
    return convertPartnerMenusToEventMenus(
      partnerMenus.value,
      eventId,
      eventStartDatetime,
      userSelectedMenuIds.value,
      partnerOptions.value,
    )
  }

  return []
})

const partnerEventMenus = computed(() => eventMenus.value.filter((m) => isPartnerSuppliedItem(m.item_type)))

// 保存時はこのselectedMenuIdsForSave.valueをバックエンドに送信する
const selectedMenuIdsForSave = computed(() => {
  const partnerIds = partnerEventMenus.value.filter((m) => m.is_selected).map((m) => m.menu_id)
  if (noOrderParticipationSelected.value) {
    return [...partnerIds, NO_ORDER_PARTICIPATION_MENU_ID]
  }
  return partnerIds
})

const selectedMenuCount = computed(() => partnerEventMenus.value.filter((m) => m.is_selected).length)

/** 予約申請ボタンの事前無効化（データ未取得・処理中・下書き以外） */
const isReserveButtonDisabled = computed(() => {
  return (
    event.value?.event_status?.value !== 'in_draft' ||
    isProcessing.value ||
    isLoadingMenu.value ||
    isReserveDataMissing.value
  )
})

const showReserveValidationFailure = (reasonCodes: ReservationRequestReasonCode[]) => {
  reserveValidationDialog.messages = reasonCodesToMessages(reasonCodes, $t)
  reserveValidationDialog.visible = true
}

const validateCurrentReservationRequest = (ev: BokudeliEvent) => {
  const handleUserId = currentUserStore.firebaseUser?.uid ?? ''
  const user = currentUserStore.user
  const personalInformation = currentUserStore.personalInformation
  const loc = location.value
  if (handleUserId === '' || user == null || personalInformation == null || loc == null) {
    return null
  }
  return validateReservationRequest({
    event: ev,
    handleUserId,
    user,
    personalInformation,
    authEmail: currentUserStore.firebaseUser?.email ?? null,
    eventMenus: eventMenus.value,
    partnerShops: partnerShopListStore.shops ?? [],
    location: { latitude: loc.latitude, longitude: loc.longitude },
    nowMillis: DateTime.now().toMillis(),
  })
}

const canUseSecondarySave = computed(() => {
  if (event.value == null) {
    return false
  }
  if (props.eventId != null) {
    return true
  }
  return hasFirestoreDraft.value
})

const selectedCommunityFormId = ref('')
const persistedCommunityFormId = ref<string | null>(null)
const eventFormConfigLoading = ref(false)
const eventFormConfigLoadFailed = ref(false)
// フォーム一覧は既存のコミュニティ store の購読を使う（Functions を経由しない。#2492）
const communityForms = computed<CommunityFormSummary[]>(() => {
  if (paymentUiStrategy.value.isEnterpriseMode) {
    return []
  }
  const assigned = persistedCommunityFormId.value ?? ''
  return (communityStore.communityForms ?? [])
    .map((form) => toCommunityFormSummary(form))
    .filter((form) => !form.archived || form.form_id === assigned)
})
const eventFormLoading = computed(
  () =>
    eventFormConfigLoading.value ||
    (!paymentUiStrategy.value.isEnterpriseMode &&
      communityStore.community != null &&
      communityStore.communityForms == null),
)
const eventFormLoadFailed = computed(
  () =>
    eventFormConfigLoadFailed.value ||
    (!paymentUiStrategy.value.isEnterpriseMode && communityStore.communityFormsLoadFailed),
)

const canEditEventForm = computed(() => {
  const status = event.value?.event_status.value
  return status != null && isEventFormEditableStatus(status)
})

let eventFormLoadSeq = 0
let eventFormLoadPromise: Promise<void> | null = null

const loadEventFormSelection = async () => {
  const seq = ++eventFormLoadSeq
  const run = async () => {
    if (paymentUiStrategy.value.isEnterpriseMode) {
      if (seq !== eventFormLoadSeq) {
        return
      }
      persistedCommunityFormId.value = ''
      selectedCommunityFormId.value = ''
      eventFormConfigLoadFailed.value = false
      return
    }
    const communityId = communityStore.community?.community_id
    if (communityId == null || communityId === '') {
      return
    }
    eventFormConfigLoading.value = true
    eventFormConfigLoadFailed.value = false
    try {
      const eventId = persistedEventIdForMenus.value
      // 設定中のフォームは form_configs を直接読む（#2492）
      const assigned = eventId != null && eventId !== '' ? await fetchEventFormSourceId(communityId, eventId) : ''
      if (seq !== eventFormLoadSeq) {
        return
      }
      persistedCommunityFormId.value = assigned
      selectedCommunityFormId.value = assigned
    } catch {
      if (seq !== eventFormLoadSeq) {
        return
      }
      eventFormConfigLoadFailed.value = true
    } finally {
      if (seq === eventFormLoadSeq) {
        eventFormConfigLoading.value = false
      }
    }
  }
  const pending = run()
  eventFormLoadPromise = pending
  await pending
}

const retryEventFormSelection = () => {
  if (communityStore.communityFormsLoadFailed) {
    communityStore.retryCommunityForms()
  }
  void loadEventFormSelection()
}

watch(
  () => [
    communityStore.community?.community_id,
    persistedEventIdForMenus.value,
    paymentUiStrategy.value.isEnterpriseMode,
  ],
  () => {
    void loadEventFormSelection()
  },
  { immediate: true },
)

const persistEventFormSelection = async (eventId: string): Promise<boolean> => {
  if (paymentUiStrategy.value.isEnterpriseMode) {
    return true
  }
  if (!canEditEventForm.value) {
    return true
  }
  let pending = eventFormLoadPromise
  while (pending != null) {
    await pending
    if (eventFormLoadPromise === pending) {
      break
    }
    pending = eventFormLoadPromise
  }
  if (persistedCommunityFormId.value == null || eventFormConfigLoadFailed.value) {
    return true
  }
  const communityId = communityStore.community?.community_id
  if (communityId == null || communityId === '') {
    return false
  }
  const selected = selectedCommunityFormId.value
  if (selected === persistedCommunityFormId.value) {
    return true
  }
  try {
    if (selected === '') {
      await clearEventFormConfig({ community_id: communityId, event_id: eventId })
    } else {
      await setEventFormFromCommunity({ community_id: communityId, event_id: eventId, form_id: selected })
    }
    persistedCommunityFormId.value = selected
    return true
  } catch {
    showNotification($t('event_edit.form_save_failed'), 'error')
    return false
  }
}

watch(
  () => communityStore.community?.is_approved,
  (is_approved) => {
    if (is_approved === false) {
      showAlertDialog($t('manage.event.community_not_approved'), () => {
        router.push(getCommunityPath(props.communityAccount))
      })
    }
  },
  { immediate: true },
)

// メニュー選択IDの更新ハンドラ
const handleMenuIdsUpdate = (ids: string[]) => {
  userSelectedMenuIds.value = ids
}

const handleNoOrderParticipationUpdate = (selected: boolean) => {
  noOrderParticipationSelected.value = selected
}

onMounted(async () => {
  const roles = await communityStore.getCurrentUserRoles()
  if (roles == null || !roles.includes('manager')) {
    showAlertDialog($t('manage.event.not_manager'), () => {
      router.push(getCommunityPath(props.communityAccount))
    })
  }
})

onUnmounted(() => {
  if (props.eventId != null) {
    const eventStore = createAppEventStore(props.eventId)
    eventStore.$reset()
  } else if (hasFirestoreDraft.value && _event.value?.event_id != null) {
    const eventStore = createAppEventStore(_event.value.event_id)
    eventStore.$reset()
  }
})

/** 店舗一覧取得完了後のみ検証。未完了時は保存・申請を止める */
const assertCurrentShopDeliverable = (forReserve: boolean): boolean => {
  const e = event.value
  if (e == null || e.shop_id === '') {
    return true
  }
  if (partnerShopListStore.totalCount == null) {
    const msg = $t('event_edit.shop_list_loading')
    if (forReserve) {
      showAlertDialog(msg)
    } else {
      showNotification(msg, 'warning')
    }
    return false
  }
  const loc = location.value
  const pos = loc != null ? { longitude: loc.longitude, latitude: loc.latitude } : null
  if (!isPartnerShopIdDeliverableAt(e.shop_id, pos, e.event_start_datetime, partnerShopListStore.shops ?? [])) {
    const msg = $t('event_edit.shop_not_deliverable_before_save')
    if (forReserve) {
      showAlertDialog(msg)
    } else {
      showNotification(msg, 'error')
    }
    return false
  }
  return true
}

const createEventDraft = async (): Promise<BokudeliEvent | null> => {
  const communityId = communityStore.community?.community_id
  if (event.value == null || communityId == null) {
    return null
  }
  if (!assertCurrentShopDeliverable(false)) {
    return null
  }
  const shop = selectedShop.value
  // 注文期限は下書きのあいだだけお店の設定から計算し直す。承認後は承認時の期限で固定する（#1797）
  if (shop != null && event.value.shop_id !== '' && event.value.event_status.value === 'in_draft') {
    updateEventDeadlineFromShop(event.value, shop)
  }
  const handleUserId = currentUserStore.firebaseUser?.uid ?? ''
  event.value.community_id = communityId
  event.value.created_by = handleUserId
  event.value.updated_by = handleUserId
  if (!persistMinimumParticipantsOnSave()) {
    return null
  }
  const newEvent = await createNewEvent(toRaw(event.value), coverImage.value, {
    draftPreparer: eventDraftPreparerFromEnterpriseId(communityStore.community?.enterprise_id),
  })
  if (newEvent.event_id !== '') {
    try {
      await updateEventMenus(newEvent.event_id, communityId, selectedMenuIdsForSave.value)
    } catch (error) {
      console.error('Failed to update event menus:', error)
      throw error
    }
  }
  hasFirestoreDraft.value = true
  return newEvent
}

const persistMinimumParticipantsOnSave = (): boolean => {
  if (event.value == null) {
    return false
  }
  try {
    applyMinimumParticipantsForEventSave(event.value)
    return true
  } catch (error) {
    if (error instanceof MinimumParticipantsSaveError) {
      showAlertDialog(error.message)
      return false
    }
    throw error
  }
}

const updateEventDraft = async (): Promise<BokudeliEvent | null> => {
  const communityId = communityStore.community?.community_id
  if (event.value == null || communityId == null) {
    return null
  }
  const status = event.value.event_status?.value
  // 参加受付中中など下書き以外では配達可否で保存を阻害しない。店舗が設定変更可能性を考慮
  if (status == null || status === 'in_draft') {
    if (!assertCurrentShopDeliverable(false)) {
      return null
    }
  }
  const shop = selectedShop.value
  // 注文期限は下書きのあいだだけお店の設定から計算し直す。承認後は承認時の期限で固定する（#1797）
  if (shop != null && event.value.shop_id !== '' && event.value.event_status.value === 'in_draft') {
    updateEventDeadlineFromShop(event.value, shop)
  }
  const handleUserId = currentUserStore.firebaseUser?.uid ?? ''
  event.value.updated_by = handleUserId

  // 既存編集は props.eventId、新規ウィザードの仮保存済みは event.value.event_id を store キーにする
  const persistId = props.eventId ?? (hasFirestoreDraft.value ? event.value.event_id : null)
  if (persistId == null || persistId === '') {
    return null
  }

  if (!persistMinimumParticipantsOnSave()) {
    return null
  }

  const eventStore = createAppEventStore(persistId)
  await eventStore.updateEvent(event.value)
  if (coverImage.value != null) {
    await eventStore.updateCoverImage(coverImage.value)
  }
  if (event.value.calculatedEventStatus !== 'finished') {
    try {
      await updateEventMenus(event.value.event_id, communityId, selectedMenuIdsForSave.value)
    } catch (error) {
      console.error('Failed to update event menus:', error)
      throw error
    }
  }
  return event.value
}

const submitReservation = async () => {
  const communityId = communityStore.community?.community_id
  if (event.value == null || communityId == null) {
    showAlertDialog($t('manage.event.save_failed'))
    return
  }
  const handleUserId = currentUserStore.firebaseUser?.uid ?? ''
  if (handleUserId === '') {
    showAlertDialog($t('manage.event.save_failed'))
    return
  }
  if (isReserveDataMissing.value) {
    showAlertDialog($t('event_edit.shop_list_loading'))
    return
  }

  processingState.value = 'reserving'
  try {
    const ev = await updateEventDraft()
    if (ev?.event_id == null || ev.community_id === '' || ev.community_account === '') {
      console.warn('The event does not have enough information.', ev)
      showAlertDialog($t('manage.event.save_failed'))
      return
    }
    const result = validateCurrentReservationRequest(ev)
    if (result == null) {
      showAlertDialog($t('event_edit.shop_list_loading'))
      return
    }
    if (!result.ok) {
      showReserveValidationFailure(result.reasonCodes)
      return
    }
    // 申請メールはステータス更新で送る。フォーム選択の失敗で申請だけ先に確定しないよう、先に保存する。
    if (!(await persistEventFormSelection(ev.event_id))) {
      return
    }
    ev.event_status = { value: 'applying_reservation', shop_comment: '' }
    const eventStore = createAppEventStore(ev.event_id)
    await eventStore.updateEvent(ev)
    showNotification($t('manage.event.reserve_success', { name: ev.shop_name }), 'success')
    emits('updated', ev.event_id)
  } catch (error) {
    console.error('Failed to send reserve mail:', error)
    const errorMessage = error instanceof Error ? error.message : String(error)
    showAlertDialog($t('manage.event.reserve_error', { error: errorMessage }))
  } finally {
    processingState.value = null
  }
}

const handleStep3Primary = async () => {
  if (props.eventId != null) {
    stepper.value++
    return
  }
  if (hasFirestoreDraft.value) {
    stepper.value++
    return
  }
  processingState.value = 'creating'
  try {
    const ev = await createEventDraft()
    if (ev == null) {
      showNotification($t('event_edit.draft_save_failed'), 'error')
      return
    }
    showNotification($t('event_edit.draft_saved'), 'success')
    stepper.value++
  } catch (error) {
    console.error('Failed to create event draft:', error)
    showNotification($t('event_edit.draft_save_failed'), 'error')
  } finally {
    processingState.value = null
  }
}

const handleSecondarySave = async () => {
  processingState.value = 'saving'
  try {
    const ev = await updateEventDraft()
    if (ev == null) {
      showNotification($t('event_edit.draft_save_failed'), 'error')
      return
    }
    if (!(await persistEventFormSelection(ev.event_id))) {
      return
    }
    showNotification($t('event_edit.saved'), 'success')
  } catch (error) {
    console.error('Failed to save draft:', error)
    showNotification($t('event_edit.draft_save_failed'), 'error')
  } finally {
    processingState.value = null
  }
}

const secondarySaveDisabledForStep = (step: number): boolean => {
  if (isProcessing.value) {
    return true
  }
  if (isLoadingMenu.value) {
    return true
  }
  if (eventFormLoading.value) {
    return true
  }
  const e = event.value
  if (e == null) {
    return true
  }
  // 下書き保存の Zod が店舗を必須とするため、未選択の間は仮保存を押せないようにする
  if (e.shop_id === '') {
    return true
  }
  switch (step) {
    case 1:
      return !isValid1.value
    case 2:
      return false
    case 3:
      return selectedMenuCount.value === 0
    case 4:
      return !isValid4.value || eventFormLoading.value
    default:
      return true
  }
}

const submit = async () => {
  processingState.value = 'submitting'
  try {
    const ev = props.eventId != null || hasFirestoreDraft.value ? await updateEventDraft() : await createEventDraft()
    if (ev == null) {
      showNotification($t('manage.event.save_failed'), 'error')
      return
    }
    if (!(await persistEventFormSelection(ev.event_id))) {
      return
    }
    showNotification($t('manage.event.updated_success', { name: ev.event_name }), 'success')
    emits('updated', ev.event_id)
  } catch (error) {
    console.error('Failed to save event:', error)
    const errorMessage = error instanceof Error ? error.message : String(error)
    showAlertDialog($t('manage.event.save_error', { error: errorMessage }))
  } finally {
    processingState.value = null
  }
}

const openReserveConfirm = () => {
  shopNoticeRef.value?.openReserveConfirmDialog()
}

const resolveHasEventCoverImage = (): boolean => {
  if (coverImage.value != null) {
    return true
  }
  const communityCover = communityStore.coverImageUrl
  if (communityCover != null && communityCover !== '') {
    return true
  }
  const eventId = props.eventId ?? (hasFirestoreDraft.value && event.value != null ? event.value.event_id : null)
  if (eventId == null) {
    return false
  }
  const eventStore = createAppEventStore(eventId)
  const eventCover = eventStore.coverImageUrl
  return eventCover != null && eventCover !== ''
}

const handleStep1Next = async () => {
  if (isProcessing.value) {
    return
  }
  const ev = event.value
  if (ev == null) {
    return
  }

  try {
    const formResult = await step1FormRef.value?.validate?.()

    const messages = collectEventBasicInfoValidationMessages({
      event: ev,
      requiredValidator,
      postalCodeValidator,
      urlValidator,
      t: $t,
      rejectPastStartDatetime: ev.event_status.value === 'in_draft',
      nowMillis: Date.now(),
    })
    if (messages.length > 0) {
      step1ValidationDialog.messages = messages
      step1ValidationDialog.visible = true
      return
    }
    if (formResult?.valid !== true) {
      step1ValidationDialog.messages = [$t('event_edit.form_fields_invalid')]
      step1ValidationDialog.visible = true
      return
    }
    stepper.value++
  } catch (error) {
    console.error('Failed to validate step 1:', error)
    showAlertDialog($t('manage.event.save_failed'))
  }
}

const handleStep4Next = async () => {
  if (isProcessing.value || eventFormLoading.value) {
    return
  }
  const ev = event.value
  if (ev == null) {
    return
  }

  try {
    const formResult = await step4FormRef.value?.validate?.()

    const messages = collectEventDetailValidationMessages({
      event: ev,
      hasCoverImage: resolveHasEventCoverImage(),
      isEnterpriseMode: paymentUiStrategy.value.isEnterpriseMode,
      requiredValidator,
      requiredHtmlValidator,
      positiveIntegerValidator,
      emailValidator,
      t: $t,
    })
    if (messages.length > 0) {
      step4ValidationDialog.messages = messages
      step4ValidationDialog.visible = true
      return
    }
    if (formResult?.valid !== true) {
      step4ValidationDialog.messages = [$t('event_edit.form_fields_invalid')]
      step4ValidationDialog.visible = true
      return
    }
    stepper.value++
  } catch (error) {
    console.error('Failed to validate step 4:', error)
    showAlertDialog($t('manage.event.save_failed'))
  }
}

const handleReserveButtonClick = async () => {
  if (isReserveButtonDisabled.value) {
    return
  }
  const ev = event.value
  if (ev == null) {
    return
  }
  const handleUserId = currentUserStore.firebaseUser?.uid ?? ''
  if (handleUserId === '') {
    showAlertDialog($t('manage.event.save_failed'))
    return
  }
  if (isReserveDataMissing.value) {
    showAlertDialog($t('event_edit.shop_list_loading'))
    return
  }

  try {
    const formResult = await shopNoticeRef.value?.validateForm?.()

    const result = validateCurrentReservationRequest(ev)
    if (result == null) {
      showAlertDialog($t('event_edit.shop_list_loading'))
      return
    }
    if (!result.ok) {
      showReserveValidationFailure(result.reasonCodes)
      return
    }
    if (formResult?.valid !== true) {
      reserveValidationDialog.messages = [$t('event_edit.form_fields_invalid')]
      reserveValidationDialog.visible = true
      return
    }
    openReserveConfirm()
  } catch (error) {
    console.error('Failed to validate reservation request:', error)
    showAlertDialog($t('manage.event.save_failed'))
  }
}

const stepperItems = computed(() => [
  {
    title: '場所・日時',
  },
  {
    title: '店舗選択',
  },
  {
    title: 'メニュー',
  },
  {
    title: 'イベント詳細',
  },
  {
    title: '店舗への連絡事項',
  },
])
</script>

<template>
  <div v-if="event" ref="eventEditPageRef" class="event-edit-page">
    <v-stepper v-model="stepper" :items="stepperItems" hide-actions>
      <template #[`item.1`]>
        <v-form ref="step1FormRef" v-model="isValid1">
          <v-row class="justify-center">
            <v-col cols="12" sm="12" md="9">
              <event-basic-info-card
                v-model="event"
                :min-start-date="minEventStartDate"
                :start-date-error-messages="draftEventStartPastMessages"
              />
              <event-edit-step-nav :visible="stepper === 1">
                <v-btn
                  color="primary"
                  size="x-large"
                  rounded="xl"
                  min-width="168"
                  :append-icon="mdiChevronRight"
                  :disabled="isProcessing || isDraftEventStartInPast"
                  @click="handleStep1Next"
                >
                  {{ $t('event_edit.next') }}
                </v-btn>
                <template v-if="canUseSecondarySave" #secondary>
                  <v-btn
                    color="primary"
                    variant="tonal"
                    size="x-large"
                    rounded="xl"
                    min-width="168"
                    :disabled="secondarySaveDisabledForStep(1)"
                    @click="handleSecondarySave"
                  >
                    {{ $t('event_edit.save_draft') }}
                  </v-btn>
                </template>
              </event-edit-step-nav>
            </v-col>
          </v-row>
        </v-form>
      </template>
      <template #[`item.2`]>
        <event-shop v-model="event" :shops="shops ?? []" :loading="shops == null" @submit="stepper++" />
        <event-edit-step-nav :visible="stepper === 2">
          <v-btn
            color="primary"
            size="x-large"
            rounded="xl"
            min-width="168"
            :prepend-icon="mdiChevronLeft"
            :disabled="isProcessing"
            @click="stepper--"
          >
            {{ $t('event_edit.back') }}
          </v-btn>
          <v-btn
            v-if="event.shop_id !== ''"
            color="primary"
            size="x-large"
            rounded="xl"
            min-width="168"
            :append-icon="mdiChevronRight"
            :disabled="isProcessing || selectedShop == null"
            @click="handleStep2Next"
          >
            {{ $t('event_edit.next') }}
          </v-btn>
          <template v-if="canUseSecondarySave" #secondary>
            <v-btn
              color="primary"
              variant="tonal"
              size="x-large"
              rounded="xl"
              min-width="168"
              :disabled="secondarySaveDisabledForStep(2)"
              @click="handleSecondarySave"
            >
              {{ $t('event_edit.save_draft') }}
            </v-btn>
          </template>
        </event-edit-step-nav>
      </template>
      <template #[`item.3`]>
        <event-menu
          :menus="partnerEventMenus"
          :event="event"
          :shop="selectedShop"
          :loading="isLoadingMenu"
          :disabled="isFinished"
          :no-order-participation-selected="noOrderParticipationSelected"
          @update:selectedMenuIds="handleMenuIdsUpdate"
          @update:noOrderParticipationSelected="handleNoOrderParticipationUpdate"
        />
        <event-edit-step-nav :visible="stepper === 3">
          <v-btn
            color="primary"
            size="x-large"
            rounded="xl"
            min-width="168"
            :prepend-icon="mdiChevronLeft"
            :disabled="isProcessing"
            @click="stepper--"
          >
            {{ $t('event_edit.back') }}
          </v-btn>
          <v-btn
            color="primary"
            size="x-large"
            rounded="xl"
            min-width="168"
            :append-icon="mdiChevronRight"
            :disabled="(props.eventId == null && selectedMenuCount === 0) || isProcessing || isLoadingMenu"
            :loading="processingState === 'creating'"
            @click="handleStep3Primary"
          >
            {{ props.eventId != null || hasFirestoreDraft ? $t('event_edit.next') : $t('event_edit.save_and_proceed') }}
          </v-btn>
          <template v-if="canUseSecondarySave" #secondary>
            <v-btn
              color="primary"
              variant="tonal"
              size="x-large"
              rounded="xl"
              min-width="168"
              :disabled="secondarySaveDisabledForStep(3)"
              @click="handleSecondarySave"
            >
              {{ $t('event_edit.save_draft') }}
            </v-btn>
          </template>
        </event-edit-step-nav>
      </template>
      <template #[`item.4`]>
        <v-form ref="step4FormRef" v-model="isValid4">
          <v-row class="justify-center">
            <v-col cols="12" sm="12" md="9">
              <event-detail-card
                v-model="event"
                v-model:cover-image="coverImage"
                v-model:desc-image-uploading="isDescImageUploading"
                :subdomain-tags="communityStore.community?.subdomain_tags"
                :album-manage-url="albumManageUrl"
                :is-new="props.eventId == null && !hasFirestoreDraft"
                :payment-ui-strategy="paymentUiStrategy"
              />
              <event-form-select-card
                v-model="selectedCommunityFormId"
                :items="communityForms"
                :loading="eventFormLoading"
                :load-failed="eventFormLoadFailed"
                :disabled="isProcessing"
                :forms-path="props.resolveFormsPath(props.communityAccount)"
                :is-enterprise="paymentUiStrategy.isEnterpriseMode"
                :canceled="event?.event_status.value === 'event_canceled'"
                :not-editable="event != null && !canEditEventForm && event.event_status.value !== 'event_canceled'"
                @retry="retryEventFormSelection"
              />
              <event-edit-step-nav :visible="stepper === 4">
                <v-btn
                  color="primary"
                  size="x-large"
                  rounded="xl"
                  min-width="168"
                  :prepend-icon="mdiChevronLeft"
                  :disabled="isProcessing"
                  @click="stepper--"
                >
                  {{ $t('event_edit.back') }}
                </v-btn>
                <v-btn
                  color="primary"
                  size="x-large"
                  rounded="xl"
                  min-width="168"
                  :append-icon="mdiChevronRight"
                  :disabled="isProcessing || eventFormLoading"
                  @click="handleStep4Next"
                >
                  {{ $t('event_edit.next') }}
                </v-btn>
                <template v-if="canUseSecondarySave" #secondary>
                  <v-btn
                    color="primary"
                    variant="tonal"
                    size="x-large"
                    rounded="xl"
                    min-width="168"
                    :disabled="secondarySaveDisabledForStep(4)"
                    @click="handleSecondarySave"
                  >
                    {{ $t('event_edit.save_draft') }}
                  </v-btn>
                </template>
              </event-edit-step-nav>
            </v-col>
          </v-row>
        </v-form>
      </template>
      <template #[`item.5`]>
        <event-shop-notice
          ref="shopNoticeRef"
          v-model="event"
          v-model:shop="selectedShop"
          @send-reserve-mail="submitReservation"
        />
        <event-edit-step-nav :visible="stepper === 5">
          <div class="event-edit-step-nav__step5-top-row">
            <v-btn
              color="primary"
              size="x-large"
              rounded="xl"
              min-width="168"
              :prepend-icon="mdiChevronLeft"
              :disabled="isProcessing"
              @click="stepper--"
            >
              {{ $t('event_edit.back') }}
            </v-btn>
            <v-btn
              color="primary"
              size="x-large"
              rounded="xl"
              min-width="168"
              :append-icon="mdiChevronRight"
              :disabled="isProcessing || isLoadingMenu || event.shop_id === ''"
              :loading="processingState === 'submitting'"
              @click="submit"
            >
              {{ $t('event_edit.save_and_preview') }}
            </v-btn>
          </div>
          <template v-if="props.eventId != null || hasFirestoreDraft" #secondary>
            <div class="event-edit-step-nav__step5-reserve-row">
              <v-btn
                class="event-shop-notice-footer__reserve"
                :disabled="isReserveButtonDisabled"
                :loading="processingState === 'reserving'"
                color="grey-900"
                size="x-large"
                rounded="xl"
                :prepend-icon="mdiEmailOutline"
                @click="handleReserveButtonClick"
              >
                {{ $t('shop_notice.send_reserve_mail') }}
              </v-btn>
            </div>
          </template>
        </event-edit-step-nav>
      </template>
    </v-stepper>
  </div>
  <confirm-dialog v-model="isContactDialogOpen" :ok-text="'OK'" max-width="800px">
    <div class="text-center py-6 text-h4">
      {{ $t('event_create_modal.title') }}
    </div>
    <div class="pb-0" style="line-height: 2.4rem">
      <div v-html="$t('event_create_modal.desc')" />
    </div>
  </confirm-dialog>

  <confirm-dialog v-model="alertDialog.visible" :ok-click="handleAlertDialogOk" ok-text="OK">
    {{ alertDialog.message }}
  </confirm-dialog>

  <confirm-dialog
    v-model="step4ValidationDialog.visible"
    :title="$t('event_edit.validation_modal_title')"
    role="alertdialog"
    :ok-text="$t('ok')"
    ok-variant="text"
  >
    <v-alert type="error" variant="tonal" density="compact" :icon="false" class="mb-0">
      <ul class="event-edit-reserve-validation-list mb-0">
        <li v-for="(message, idx) in step4ValidationDialog.messages" :key="idx">{{ message }}</li>
      </ul>
    </v-alert>
  </confirm-dialog>

  <confirm-dialog
    v-model="step1ValidationDialog.visible"
    :title="$t('event_edit.validation_modal_title')"
    role="alertdialog"
    :ok-text="$t('ok')"
    ok-variant="text"
  >
    <v-alert type="error" variant="tonal" density="compact" :icon="false" class="mb-0">
      <ul class="event-edit-reserve-validation-list mb-0">
        <li v-for="(message, idx) in step1ValidationDialog.messages" :key="idx">{{ message }}</li>
      </ul>
    </v-alert>
  </confirm-dialog>

  <confirm-dialog
    v-model="reserveValidationDialog.visible"
    :title="$t('manage.event.reserve_validation_modal_title')"
    role="alertdialog"
    :ok-text="$t('ok')"
    ok-variant="text"
  >
    <p class="mb-3">{{ $t('manage.event.reserve_validation_intro') }}</p>
    <v-alert type="error" variant="tonal" density="compact" :icon="false" class="mb-0">
      <ul class="event-edit-reserve-validation-list mb-0">
        <li v-for="(message, idx) in reserveValidationDialog.messages" :key="idx">{{ message }}</li>
      </ul>
    </v-alert>
  </confirm-dialog>
</template>

<style lang="scss" scoped>
.event-edit-page {
  /* 最終ステップの2段フッター（戻る・保存 + 予約申請）用に余白を確保 */
  padding-bottom: calc(9rem + env(safe-area-inset-bottom, 0px));
}

.event-edit-step-nav__step5-top-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 10px 12px;
  width: 100%;
}

.event-edit-step-nav__step5-reserve-row {
  display: flex;
  justify-content: center;
  width: 100%;
}

.event-edit-reserve-validation-list {
  margin: 0;
  padding-left: 1.25rem;
  list-style: disc;

  li + li {
    margin-top: 0.25rem;
  }
}

.event-shop-notice-footer__reserve {
  min-width: 0;
  font-size: 1.2rem;
  font-weight: 700;
  letter-spacing: 0.02em;

  :deep(.v-btn__content) {
    font-size: inherit;
    font-weight: inherit;
    letter-spacing: inherit;
  }
}

@media (max-width: 600px) {
  :deep(.v-stepper-window) {
    margin: 0;
  }
}
</style>
