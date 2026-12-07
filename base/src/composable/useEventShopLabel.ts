import { useI18n } from 'vue-i18n'
import { useServiceFormatListStore } from '@shokujii/base/stores/serviceFormatList.js'
import { resolveEventServiceFormatType } from '@shokujii/base/utils/serviceFormatLabels.js'

type EventShopLabelSource = { shop_id: string; shop_name: string; service_format_id?: string }

/**
 * 参加者向けの「食事の提供」の表示（例: デリバリー（○○店）。15 §5.1・#2565）。
 * 業態のない既存イベントはデリバリー。業態の読み込み中・見つからない業態（開催後に削除されたもの）・店舗未選択は店舗名だけを返す
 */
export function useEventShopLabel(): (event: EventShopLabelSource) => string {
  const { t } = useI18n()
  const serviceFormatListStore = useServiceFormatListStore()
  void serviceFormatListStore.load()
  return (event) => {
    if (event.shop_name === '') {
      return ''
    }
    const type = resolveEventServiceFormatType(event, serviceFormatListStore.formatsByShopId)
    return type == null ? event.shop_name : t(`service_format.provision.${type}`, [event.shop_name])
  }
}
