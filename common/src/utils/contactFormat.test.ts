import { describe, expect, it } from 'vitest'
import { isValidEmail, isValidPhone, normalizeEmailInput, normalizePhoneInput } from './contactFormat.js'

describe('isValidEmail', () => {
  it.each(['user@example.com', 'user.name+tag@example.co.jp'])('有効: %s', (value) => {
    expect(isValidEmail(value)).toBe(true)
  })

  it.each(['', 'abc', 'user@', '@example.com', 'user@example'])('無効: %s', (value) => {
    expect(isValidEmail(value)).toBe(false)
  })
})

describe('isValidPhone', () => {
  it.each(['0312345678', '03-1234-5678', '09012345678', '090-1234-5678', '0120-123-456'])('有効: %s', (value) => {
    expect(isValidPhone(value)).toBe(true)
  })

  it.each(['', '12345', 'abc', '0901234'])('無効: %s', (value) => {
    expect(isValidPhone(value)).toBe(false)
  })
})

describe('normalizePhoneInput', () => {
  it.each([
    ['０９０－１２３４－５６７８', '090-1234-5678'],
    ['090ー1234ー5678', '090-1234-5678'],
    ['090−1234‐5678', '090-1234-5678'],
    [' 090 1234\u30005678 ', '09012345678'],
    ['（03）1234-5678', '(03)1234-5678'],
  ])('%s → %s', (input, expected) => {
    expect(normalizePhoneInput(input)).toBe(expected)
  })
})

describe('normalizeEmailInput', () => {
  it.each([
    ['ｕｓｅｒ＠ｅｘａｍｐｌｅ．ｃｏｍ', 'user@example.com'],
    ['\u3000user@example.com ', 'user@example.com'],
  ])('%s → %s', (input, expected) => {
    expect(normalizeEmailInput(input)).toBe(expected)
  })
})
