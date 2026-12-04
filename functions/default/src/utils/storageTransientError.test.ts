import { describe, expect, it } from 'vitest'
import { isTransientStorageError } from './storageTransientError.js'

const withProps = (props: object): Error => Object.assign(new Error('storage error'), props)

describe('isTransientStorageError', () => {
  it.each([
    ['ECONNRESET（#2518 の本番事例）', withProps({ code: 'ECONNRESET' })],
    ['ETIMEDOUT', withProps({ code: 'ETIMEDOUT' })],
    ['EAI_AGAIN', withProps({ code: 'EAI_AGAIN' })],
    ['408', withProps({ code: 408 })],
    ['429', withProps({ code: 429 })],
    ['500', withProps({ code: 500 })],
    ['503', withProps({ code: 503 })],
    ['文字列の "502"', withProps({ code: '502' })],
    ['status が 504', withProps({ status: 504 })],
    ['errors[].reason が接続切れ', withProps({ errors: [{ reason: 'ECONNRESET' }] })],
  ])('%s は一時エラー', (_label, error) => {
    expect(isTransientStorageError(error)).toBe(true)
  })

  it.each([
    ['400', withProps({ code: 400 })],
    ['403', withProps({ code: 403 })],
    ['404', withProps({ code: 404 })],
    ['412', withProps({ code: 412 })],
    ['コードなしの Error', new Error('unexpected')],
    ['TypeError', new TypeError('x is not a function')],
    ['無関係な文字列コード', withProps({ code: 'ERR_INVALID_ARG_TYPE' })],
    ['errors[].reason が notFound', withProps({ errors: [{ reason: 'notFound' }] })],
    ['null', null],
    ['文字列', 'ECONNRESET'],
  ])('%s は一時エラーではない', (_label, error) => {
    expect(isTransientStorageError(error)).toBe(false)
  })
})
