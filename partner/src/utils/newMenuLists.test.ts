import { describe, expect, it } from 'vitest'
import { FirebaseError } from 'firebase/app'
import { PARTNER_MENU_ERROR_MESSAGES } from '@shokujii/common/apis/partnerMenu.js'
import { PartnerServiceFormat } from '@shokujii/common/schemas/PartnerServiceFormat.js'
import { getDefaultNewMenuListIds, menuSaveErrorKey } from './newMenuLists.js'

describe('getDefaultNewMenuListIds', () => {
  it('デリバリー・テイクアウトのリストだけを、一覧の順で返す', () => {
    const formatsByShop = new Map([
      [
        'shop-1',
        [
          new PartnerServiceFormat('p', 'shop-1', 'delivery', { menu_list_id: 'list-b' }),
          new PartnerServiceFormat('p', 'shop-1', 'eatin', {
            menu_list_ids_by_part: { part1: ['list-c'], part2: [] },
          }),
        ],
      ],
      ['shop-2', [new PartnerServiceFormat('p', 'shop-2', 'takeout', { menu_list_id: 'list-a' })]],
    ])
    expect(getDefaultNewMenuListIds(formatsByShop, ['list-a', 'list-b', 'list-c'])).toEqual(['list-a', 'list-b'])
  })

  it('削除済みのリストや業態が無い店舗は含めない', () => {
    const formatsByShop = new Map([
      ['shop-1', [new PartnerServiceFormat('p', 'shop-1', 'delivery', { menu_list_id: 'deleted' })]],
      ['shop-2', []],
    ])
    expect(getDefaultNewMenuListIds(formatsByShop, ['list-a'])).toEqual([])
  })
})

describe('menuSaveErrorKey', () => {
  it('Functions の文言を画面の文言キーにする', () => {
    expect(
      menuSaveErrorKey(new FirebaseError('functions/failed-precondition', PARTNER_MENU_ERROR_MESSAGES.menuListFull)),
    ).toBe('menu.save_error_menu_list_full')
    expect(
      menuSaveErrorKey(new FirebaseError('functions/failed-precondition', PARTNER_MENU_ERROR_MESSAGES.menuListMissing)),
    ).toBe('menu.save_error_menu_list_missing')
    expect(menuSaveErrorKey(new Error('x'))).toBe('menu.save_error')
  })
})
