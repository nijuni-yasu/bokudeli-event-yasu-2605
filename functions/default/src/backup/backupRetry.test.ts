import { IdempotencyStrategy } from '@google-cloud/storage'
import { describe, expect, it } from 'vitest'
import {
  firestoreExportDaily,
  firestoreExportMonthly,
  firestoreExportWeekly,
  storageBackupDaily,
  storageBackupMonthly,
  storageBackupWeekly,
} from './scheduled.js'
import { createBackupStorageClient, waitAllThenThrow } from './storageCopy.js'

describe('backup retry settings (#2514)', () => {
  it('バックアップのコピーに使う Storage クライアントは、事前条件が無くても再試行する', () => {
    expect(createBackupStorageClient().retryOptions.idempotencyStrategy).toBe(IdempotencyStrategy.RetryAlways)
  })

  it.each([
    ['firestoreExportDaily', firestoreExportDaily],
    ['firestoreExportWeekly', firestoreExportWeekly],
    ['firestoreExportMonthly', firestoreExportMonthly],
    ['storageBackupDaily', storageBackupDaily],
    ['storageBackupWeekly', storageBackupWeekly],
    ['storageBackupMonthly', storageBackupMonthly],
  ])('%s は失敗したとき Cloud Scheduler が 2 回までやり直す', (_name, fn) => {
    expect(fn.__endpoint.scheduleTrigger?.retryConfig).toMatchObject({ retryCount: 2, minBackoffSeconds: 60 })
  })
})

describe('waitAllThenThrow (#2514)', () => {
  it('1 件が先に失敗しても、残りの処理が終わるまで待ってから最初のエラーを投げる', async () => {
    let slowDone = false
    const slow = new Promise<void>((resolve) => {
      setTimeout(() => {
        slowDone = true
        resolve()
      }, 20)
    })
    const failed = Promise.reject(new Error('GCS 500'))

    await expect(waitAllThenThrow([failed, slow])).rejects.toThrow('GCS 500')
    expect(slowDone).toBe(true)
  })

  it('すべて成功したときは何も投げない', async () => {
    await expect(waitAllThenThrow([Promise.resolve(), Promise.resolve(1)])).resolves.toBeUndefined()
  })
})
