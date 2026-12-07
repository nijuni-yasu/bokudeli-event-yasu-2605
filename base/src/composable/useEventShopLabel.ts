import { useI18n } from 'vue-i18n'
import type { ServiceFormatType } from '@shokujii/common/schemas/PartnerServiceFormat.js'
import { resolveEventServiceFormatId } from '@shokujii/common/utils/serviceFormatEvent.js'

type EventShopLabelSource = { shop_name: string; service_format_id?: ServiceFormatType }

/**
 * 参加者向けの「食事の提供」の表示（例: デリバリー（○○店）。15 §5.1・#2565）。
 * 業態のない既存イベントはデリバリー。店舗未選択は ''
 */
export function useEventShopLabel(): (event: EventShopLabelSource) => string {
  const { t } = useI18n()
  return (event) =>
    event.shop_name === '' ? '' : t(`service_format.provision.${resolveEventServiceFormatId(event)}`, [event.shop_name])
}
