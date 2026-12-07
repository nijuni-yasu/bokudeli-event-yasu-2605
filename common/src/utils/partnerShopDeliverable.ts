import type { PartnerShop } from '../schemas/PartnerShop.js'
import type { PartnerServiceFormat } from '../schemas/PartnerServiceFormat.js'

/** 開催地の緯度経度（km 距離計算用） */
export type EventLocationLatLng = {
  longitude: number
  latitude: number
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

/** 配達圏内判定に使う店舗の位置 */
export type ShopLocationSource = Pick<PartnerShop, 'shop_address_longitude' | 'shop_address_latitude'>

/** 配達距離ごとの最小注文数（デリバリー業態の `range_min_orders`）。未入力の行は null */
export type RangeMinOrdersSource = readonly { range: number | null; min_orders: number | null }[]

/** 距離帯から、その距離の注文の目安（最小個数）。距離帯に入らなければ 30 */
export function getMinOrdersForDistance(rangeMinOrders: RangeMinOrdersSource, distance: number): number {
  const rangeIndex = rangeMinOrders.findIndex((order) => order?.range != null && order.range >= distance)
  return rangeMinOrders[rangeIndex]?.min_orders ?? 30
}

/** 距離帯の最大 range を距離上限とする配達圏内判定。営業時間や承認状態は見ない */
export function isWithinShopDeliveryRange(
  shop: ShopLocationSource,
  rangeMinOrders: RangeMinOrdersSource,
  eventLocation: EventLocationLatLng,
): boolean {
  if (shop.shop_address_longitude == null || shop.shop_address_latitude == null) {
    return false
  }
  const dist = distanceKmBetween(eventLocation, {
    longitude: shop.shop_address_longitude,
    latitude: shop.shop_address_latitude,
  })
  let maxRange: number | undefined
  for (const o of rangeMinOrders) {
    if (o.range != null && (maxRange == null || o.range > maxRange)) {
      maxRange = o.range
    }
  }
  return maxRange != null && dist <= maxRange
}

/** {@link getPublicShopList} が店舗に付け足す項目 */
export type PublicShopListAvailability = {
  /** 開催地からの距離（km）。開催地が無い、または店舗の緯度経度が無いときは null */
  distance: number | null
  /** 開催地が配達圏内か。開催地が無い・デリバリーを受け付けていないときは null（判定しない） */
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

/** 配達できる店舗、判定しない店舗、配達できない店舗の順 */
const deliverableOrder = (value: boolean | null): number => (value === true ? 0 : value == null ? 1 : 2)

/**
 * 飲食店一覧（/shoplist）向けに、承認済みかつ営業中（`is_approved && is_open`）で、受け付けている業態がある店舗を返す（#963・03 §4.2.3）。
 * 開催日時が無いため営業日・営業時間は判定せず、開催地があるときだけデリバリー業態の距離帯で配達圏内かを判定する。
 * 並びは、開催地があるときは配達できる店舗が先、各グループ内は開催地から近い順。
 * 開催地が無いときは {@link PUBLIC_SHOP_LIST_DEFAULT_ORIGIN} から近い順（距離は返さない）。距離不明は最後。
 */
export function getPublicShopList<T extends PartnerShop>(
  eventLocation: EventLocationLatLng | null,
  partnerShops: readonly T[] | null | undefined,
  formatsByShopId: ReadonlyMap<
    string,
    readonly Pick<PartnerServiceFormat, 'service_format_id' | 'is_accepting' | 'range_min_orders'>[]
  >,
): (T & PublicShopListAvailability)[] {
  if (partnerShops == null) {
    return []
  }
  const sortOrigin = eventLocation ?? PUBLIC_SHOP_LIST_DEFAULT_ORIGIN
  return partnerShops
    .filter((shop) => shop.is_approved && shop.is_open)
    .flatMap((shop) => {
      const formats = (formatsByShopId.get(shop.shop_id) ?? []).filter((format) => format.is_accepting)
      if (formats.length === 0) {
        return []
      }
      const delivery = formats.find((format) => format.service_format_id === 'delivery')
      const sortDistance = distanceFromShop(sortOrigin, shop)
      const row = Object.assign(Object.create(Object.getPrototypeOf(shop)), shop, {
        distance: eventLocation == null ? null : sortDistance,
        is_deliverable:
          eventLocation == null || delivery == null
            ? null
            : isWithinShopDeliveryRange(shop, delivery.range_min_orders ?? [], eventLocation),
      }) as T & PublicShopListAvailability
      return [{ row, sortDistance }]
    })
    .sort(
      (a, b) =>
        deliverableOrder(a.row.is_deliverable) - deliverableOrder(b.row.is_deliverable) ||
        compareByDistance(
          { distance: a.sortDistance, name: a.row.shop_name ?? '' },
          { distance: b.sortDistance, name: b.row.shop_name ?? '' },
        ),
    )
    .map(({ row }) => row)
}
