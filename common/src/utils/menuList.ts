/** メニューリストで絞るメニューの項目 */
type MenuInList = { menu_id: string; menu_sort_number?: number | null; is_deleted?: boolean }

/**
 * メニューリスト（`menu_ids` の順）に含まれるメニューだけを、リストの順に返す（03 §5.2・15 §6.2）。
 * 並び順はリストの順にそろえるため `menu_sort_number` をリスト内の位置で上書きした複製を返す。
 * 削除済み・見つからないメニューは読み飛ばし、`missingMenuIds` に入れる
 */
export function pickMenusInMenuList<T extends MenuInList>(
  menus: readonly T[],
  menuIds: readonly string[],
): { menus: T[]; missingMenuIds: string[] } {
  const byId = new Map(menus.filter((menu) => menu.is_deleted !== true).map((menu) => [menu.menu_id, menu]))
  const picked: T[] = []
  const missingMenuIds: string[] = []
  menuIds.forEach((menuId) => {
    const menu = byId.get(menuId)
    if (menu == null) {
      missingMenuIds.push(menuId)
      return
    }
    const copy: T = Object.assign(Object.create(Object.getPrototypeOf(menu)), menu, {
      menu_sort_number: picked.length,
    })
    picked.push(copy)
  })
  return { menus: picked, missingMenuIds }
}
