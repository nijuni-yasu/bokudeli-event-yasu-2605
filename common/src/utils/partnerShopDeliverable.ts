import type { PartnerShop } from '../schemas/PartnerShop.js'
import { isShopClosedOnDay } from './datetime.js'
import { isPickupWindowInShopTime } from './eventPickup.js'

/** 開催地の緯度経度（km 距離計算用） */
export type EventLocationLatLng = {
  longitude: number
  latitude: number
}

export type DeliverablePartnerShop = PartnerShop & {
  distance: number
  min_orders_on_spot: number
}

/**
 * 2 点間の球面距離を km で返す（イベント編集ウィザード従来の Turf 近似に相当）。
 */
export function distanceKmBetween(a: EventLocationLatLng, b: EventLocationLatLng): number {
  const R = 6371
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(b.latitude - a.latitude)
  const dLon = toRad(b.longitude - a.longitude)
  const lat1 = toRad(a.latitude)
  const lat2 = toRad(b.latitude)
  const sinDLat = Math.sin(dLat / 2)
  const sinDLon = Math.sin(dLon / 2)
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
  return R * c
}

/** 店舗の `shop_range_min_orders` の最大 range を距離上限とする配達圏内判定。営業時間や承認状態は見ない */
function isWithinShopDeliveryRange(shop: PartnerShop, eventLocation: EventLocationLatLng): boolean {
  if (shop.shop_address_longitude == null || shop.shop_address_latitude == null) {
    return false
  }
  const dist = distanceKmBetween(eventLocation, {
    longitude: shop.shop_address_longitude,
    latitude: shop.shop_address_latitude,
  })
  let maxRange: number | undefined
  for (const o of shop.shop_range_min_orders) {
    if (o.range != null && (maxRange == null || o.range > maxRange)) {
      maxRange = o.range
    }
  }
  return maxRange != null && dist <= maxRange
}

/**
 * 店舗に注文できない理由。
 * - SHOP_NOT_IN_DELIVERY_AREA: 開催地が配達圏外
 * - SHOP_CLOSED_DAY: 開催日が定休日
 * - SHOP_OUTSIDE_HOURS: 開催日は営業日だが、受取枠（開始 30 分前〜開始時刻）が営業時間に重ならない
 */
export const PARTNER_SHOP_UNAVAILABLE_REASONS = [
  'SHOP_NOT_IN_DELIVERY_AREA',
  'SHOP_CLOSED_DAY',
  'SHOP_OUTSIDE_HOURS',
] as const

export type PartnerShopUnavailableReason = (typeof PARTNER_SHOP_UNAVAILABLE_REASONS)[number]

/** {@link getPartnerShopsWithAvailability} が店舗に付け足す項目 */
export type PartnerShopAvailability = {
  distance: number
  min_orders_on_spot: number
  /** 注文できない理由。空なら注文できる */
  unavailable_reasons: PartnerShopUnavailableReason[]
}

export type PartnerShopWithAvailability = PartnerShop & PartnerShopAvailability

/** 開始日時に対する営業日・営業時間の不可理由（受取枠が営業時間に重なれば空） */
function getShopHoursUnavailableReasons(shop: PartnerShop, eventStartMillis: number): PartnerShopUnavailableReason[] {
  if (isPickupWindowInShopTime(eventStartMillis, shop)) {
    return []
  }
  return [isShopClosedOnDay(eventStartMillis, shop) ? 'SHOP_CLOSED_DAY' : 'SHOP_OUTSIDE_HOURS']
}

/**
 * 承認済みかつ営業中（`is_approved && is_open`）の全店舗に、距離・注文の目安・注文できない理由を付けて返す。
 * 店舗住所の緯度経度が無い店舗は距離を出せないため含めない。
 * 並びは注文できる店舗が先、各グループ内は距離の近い順。
 * eventStartMillis が無いときは営業日・営業時間を判定しない。
 */
export function getPartnerShopsWithAvailability<T extends PartnerShop>(
  eventLocation: EventLocationLatLng | null,
  eventStartMillis: number | null | undefined,
  partnerShops: readonly T[] | null | undefined,
): (T & PartnerShopAvailability)[] {
  if (eventLocation == null || partnerShops == null || partnerShops.length === 0) {
    return []
  }
  const startMillis = eventStartMillis != null && eventStartMillis !== 0 ? eventStartMillis : null

  return partnerShops
    .filter((shop) => shop.is_approved && shop.is_open)
    .map((shop) => {
      if (shop.shop_address_longitude == null || shop.shop_address_latitude == null) {
        return null
      }
      const dist = distanceKmBetween(eventLocation, {
        longitude: shop.shop_address_longitude,
        latitude: shop.shop_address_latitude,
      })
      const rangeIndex = shop.shop_range_min_orders.findIndex((order) => order?.range != null && order.range >= dist)
      const min_orders_on_spot = shop.shop_range_min_orders[rangeIndex]?.min_orders ?? 30
      const unavailable_reasons: PartnerShopUnavailableReason[] = [
        ...(isWithinShopDeliveryRange(shop, eventLocation) ? [] : (['SHOP_NOT_IN_DELIVERY_AREA'] as const)),
        ...(startMillis != null ? getShopHoursUnavailableReasons(shop, startMillis) : []),
      ]
      return Object.assign(Object.create(Object.getPrototypeOf(shop)), shop, {
        distance: dist,
        min_orders_on_spot,
        unavailable_reasons,
      }) as T & PartnerShopAvailability
    })
    .filter((row): row is T & PartnerShopAvailability => row != null)
    .sort((a, b) => {
      const aAvailable = a.unavailable_reasons.length === 0
      const bAvailable = b.unavailable_reasons.length === 0
      if (aAvailable !== bAvailable) {
        return aAvailable ? -1 : 1
      }
      return a.distance - b.distance
    })
}

/**
 * 郵便番号から解決した位置と開催開始日時に対し、配達・営業条件を満たす店のみを返す。
 * 営業条件は受取枠（開始 30 分前〜開始時刻）が営業時間に少しでも重なるか。
 * 並びは距離の近い順（{@link getPartnerShopsWithAvailability} の注文できる店舗のみ）。
 */
export function getDeliverablePartnerShopsSorted(
  eventLocation: EventLocationLatLng | null,
  eventStartMillis: number | null | undefined,
  partnerShops: readonly PartnerShop[] | null | undefined,
): DeliverablePartnerShop[] {
  if (eventStartMillis == null || eventStartMillis === 0) {
    return []
  }
  return getPartnerShopsWithAvailability(eventLocation, eventStartMillis, partnerShops).filter(
    (shop) => shop.unavailable_reasons.length === 0,
  )
}

/**
 * 指定した shop_id が、開催地・開始日時において配達可能店リストに含まれるか。
 * shop_id が空のときは true（店未選択は別バリデーション）。
 */
export function isPartnerShopIdDeliverableAt(
  shopId: string,
  eventLocation: EventLocationLatLng | null,
  eventStartMillis: number | null | undefined,
  partnerShops: readonly PartnerShop[] | null | undefined,
): boolean {
  if (shopId === '') {
    return true
  }
  const list = getDeliverablePartnerShopsSorted(eventLocation, eventStartMillis, partnerShops)
  return list.some((s) => s.shop_id === shopId)
}

/**
 * 指定した shop_id が距離だけで見て配達圏内に含まれるか（営業時間 / is_approved / is_open は判定しない）。
 * 集約バリデーションで「営業時間外」と「配達圏外」を独立した理由コードに分離するために使う。
 * shop_id が空のときは true（店未選択は別バリデーション）。
 */
export function isPartnerShopIdInDeliveryRange(
  shopId: string,
  eventLocation: EventLocationLatLng | null,
  partnerShops: readonly PartnerShop[] | null | undefined,
): boolean {
  if (shopId === '') {
    return true
  }
  if (eventLocation == null || partnerShops == null) {
    return false
  }
  const shop = partnerShops.find((s) => s.shop_id === shopId)
  if (shop == null) {
    return false
  }
  return isWithinShopDeliveryRange(shop, eventLocation)
}

/** {@link getPublicShopList} が店舗に付け足す項目 */
export type PublicShopListAvailability = {
  /** 開催地からの距離（km）。開催地が無い、または店舗の緯度経度が無いときは null */
  distance: number | null
  /** 開催地が配達圏内か。開催地が無いときは null（判定しない） */
  is_deliverable: boolean | null
}

/**
 * 飲食店一覧で郵便番号が未入力のときに、並び順の基準にする地点（〒100-0001 東京都千代田区千代田）。
 * 並べるためだけに使い、距離は画面に出さない。
 */
const PUBLIC_SHOP_LIST_DEFAULT_ORIGIN: EventLocationLatLng = { longitude: 139.752145, latitude: 35.684052 }

const distanceFromShop = (origin: EventLocationLatLng, shop: PartnerShop): number | null =>
  shop.shop_address_longitude != null && shop.shop_address_latitude != null
    ? distanceKmBetween(origin, { longitude: shop.shop_address_longitude, latitude: shop.shop_address_latitude })
    : null

/** 距離の近い順。距離不明は最後、同じなら店舗名順 */
const compareByDistance = (
  a: { distance: number | null; name: string },
  b: { distance: number | null; name: string },
): number => {
  if (a.distance !== b.distance) {
    if (a.distance == null || b.distance == null) {
      return a.distance == null ? 1 : -1
    }
    return a.distance - b.distance
  }
  return a.name.localeCompare(b.name, 'ja')
}

/**
 * 飲食店一覧（/shoplist）向けに、承認済みかつ営業中（`is_approved && is_open`）の店舗を返す（#963）。
 * 開催日時が無いため営業日・営業時間は判定せず、開催地があるときだけ距離で配達圏内かを判定する。
 * 並びは、開催地があるときは配達できる店舗が先、各グループ内は開催地から近い順。
 * 開催地が無いときは {@link PUBLIC_SHOP_LIST_DEFAULT_ORIGIN} から近い順（距離は返さない）。距離不明は最後。
 */
export function getPublicShopList<T extends PartnerShop>(
  eventLocation: EventLocationLatLng | null,
  partnerShops: readonly T[] | null | undefined,
): (T & PublicShopListAvailability)[] {
  if (partnerShops == null) {
    return []
  }
  const sortOrigin = eventLocation ?? PUBLIC_SHOP_LIST_DEFAULT_ORIGIN
  return partnerShops
    .filter((shop) => shop.is_approved && shop.is_open)
    .map((shop) => {
      const sortDistance = distanceFromShop(sortOrigin, shop)
      const row = Object.assign(Object.create(Object.getPrototypeOf(shop)), shop, {
        distance: eventLocation == null ? null : sortDistance,
        is_deliverable: eventLocation == null ? null : isWithinShopDeliveryRange(shop, eventLocation),
      }) as T & PublicShopListAvailability
      return { row, sortDistance }
    })
    .sort((a, b) => {
      if (a.row.is_deliverable !== b.row.is_deliverable) {
        return a.row.is_deliverable === true ? -1 : 1
      }
      return compareByDistance(
        { distance: a.sortDistance, name: a.row.shop_name ?? '' },
        { distance: b.sortDistance, name: b.row.shop_name ?? '' },
      )
    })
    .map(({ row }) => row)
}
