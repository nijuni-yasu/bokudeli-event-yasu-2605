import { describe, expect, it } from 'vitest'
import { PartnerMenuList } from './PartnerMenuList.js'

const menuIds = (count: number) => Array.from({ length: count }, (_, index) => `menu-${index}`)

describe('PartnerMenuList', () => {
  it('名前とメニューが揃えば toFirestore でき、メニューの順を保つ', () => {
    const list = new PartnerMenuList('partner-1', 'list-1', {
      menu_list_name: '平日ランチ',
      menu_ids: ['menu-b', 'menu-a'],
    })
    expect(list.isValidForDatabase()).toBe(true)
    const out = list.toFirestore()
    expect(out.partner_id).toBe('partner-1')
    expect(out.menu_list_name).toBe('平日ランチ')
    expect(out.menu_ids).toEqual(['menu-b', 'menu-a'])
  })

  it('編集中の空のリストは構築でき、保存はできない', () => {
    const list = new PartnerMenuList('partner-1', 'list-new', {})
    expect(list.menu_list_name).toBe('')
    expect(list.menu_ids).toEqual([])
    expect(list.isValidForDatabase()).toBe(false)
  })

  it('メニューが 0 件なら保存できない', () => {
    const list = new PartnerMenuList('partner-1', 'list-1', { menu_list_name: '空', menu_ids: [] })
    expect(list.isValidForDatabase()).toBe(false)
  })

  it('メニューは 100 件まで保存でき、101 件は構築できない', () => {
    expect(
      new PartnerMenuList('partner-1', 'list-1', {
        menu_list_name: '上限',
        menu_ids: menuIds(100),
      }).isValidForDatabase(),
    ).toBe(true)
    expect(
      () => new PartnerMenuList('partner-1', 'list-1', { menu_list_name: '超過', menu_ids: menuIds(101) }),
    ).toThrow()
  })

  it('同じメニューが 2 度入っていれば保存できない', () => {
    const list = new PartnerMenuList('partner-1', 'list-1', {
      menu_list_name: '重複',
      menu_ids: ['menu-a', 'menu-a'],
    })
    expect(list.isValidForDatabase()).toBe(false)
  })

  it('名前は前後の空白を除いて 1〜80 文字', () => {
    expect(
      new PartnerMenuList('partner-1', 'list-1', { menu_list_name: '   ', menu_ids: ['menu-a'] }).isValidForDatabase(),
    ).toBe(false)
    expect(
      new PartnerMenuList('partner-1', 'list-1', {
        menu_list_name: 'あ'.repeat(80),
        menu_ids: ['menu-a'],
      }).isValidForDatabase(),
    ).toBe(true)
    const trimmed = new PartnerMenuList('partner-1', 'list-1', { menu_list_name: ' 夜 ', menu_ids: ['menu-a'] })
    expect(trimmed.toFirestore().menu_list_name).toBe('夜')
  })
})
