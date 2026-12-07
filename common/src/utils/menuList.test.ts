import { describe, expect, it } from 'vitest'
import { PartnerMenu } from '../schemas/PartnerMenu.js'
import { pickMenusInMenuList } from './menuList.js'

const menu = (menuId: string, overrides: Partial<PartnerMenu> = {}) =>
  new PartnerMenu('partner1', menuId, { menu_name: menuId, menu_price: 500, menu_sort_number: 9, ...overrides })

describe('pickMenusInMenuList', () => {
  it('リストの順に並べ、並び順をリスト内の位置にする。元のメニューは変えない', () => {
    const menus = [menu('a'), menu('b'), menu('c')]
    const result = pickMenusInMenuList(menus, ['c', 'a'])
    expect(result.menus.map((m) => [m.menu_id, m.menu_sort_number])).toEqual([
      ['c', 0],
      ['a', 1],
    ])
    expect(result.menus[0]).toBeInstanceOf(PartnerMenu)
    expect(menus[2]?.menu_sort_number).toBe(9)
    expect(result.missingMenuIds).toEqual([])
  })

  it('削除済み・見つからないメニューは読み飛ばす', () => {
    const result = pickMenusInMenuList([menu('a', { is_deleted: true }), menu('b')], ['a', 'b', 'x'])
    expect(result.menus.map((m) => m.menu_id)).toEqual(['b'])
    expect(result.missingMenuIds).toEqual(['a', 'x'])
  })
})
