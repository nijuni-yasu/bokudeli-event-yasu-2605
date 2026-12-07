import { FirebaseError } from 'firebase/app'
import { PARTNER_MENU_ERROR_MESSAGES } from '@shokujii/common/apis/partnerMenu.js'
import {
  getServiceFormatMenuListIds,
  type PartnerServiceFormat,
} from '@shokujii/common/schemas/PartnerServiceFormat.js'

/**
 * メニュー作成時に「入れるメニューリスト」へはじめからチェックを入れるリスト（#2562・03 §4.2.2）。
 * いずれかの店舗のデリバリー・テイクアウトが使っているリストを、メニューリスト一覧の順で返す
 */
export const getDefaultNewMenuListIds = (
  formatsByShop: ReadonlyMap<string, readonly PartnerServiceFormat[]>,
  menuListIds: readonly string[],
): string[] => {
  const used = new Set(
    [...formatsByShop.values()]
      .flat()
      .filter((format) => format.service_format_id !== 'eatin')
      .flatMap((format) => getServiceFormatMenuListIds(format)),
  )
  return menuListIds.filter((id) => used.has(id))
}

const ERROR_KEYS: Record<string, string> = {
  [PARTNER_MENU_ERROR_MESSAGES.menuListMissing]: 'menu.save_error_menu_list_missing',
  [PARTNER_MENU_ERROR_MESSAGES.menuListFull]: 'menu.save_error_menu_list_full',
}

/** メニュー保存の失敗を画面の文言キーにする */
export const menuSaveErrorKey = (error: unknown): string =>
  error instanceof FirebaseError ? (ERROR_KEYS[error.message] ?? 'menu.save_error') : 'menu.save_error'
