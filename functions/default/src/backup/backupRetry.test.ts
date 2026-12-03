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
import { createBackupStorageClient } from './storageCopy.js'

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
