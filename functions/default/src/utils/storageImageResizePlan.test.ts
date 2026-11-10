import { describe, expect, it } from 'vitest'
import {
  buildOriginalImageCustomMetadata,
  isOriginalImageStale,
  isSkippedImageContentType,
  planImageProcessing,
  shouldReplaceWithOptimized,
} from './storageImageResizePlan.js'
import { IMAGE_RECOMPRESS_THRESHOLD_BYTES } from './imageResizeTargets.js'

const inspection = (
  overrides: Partial<{ format: string; width: number; height: number; isAnimated: boolean }> = {},
) => ({
  format: 'jpeg',
  width: 1000,
  height: 800,
  isAnimated: false,
  ...overrides,
})

describe('isSkippedImageContentType', () => {
  it.each([
    ['image/gif', true],
    ['image/apng', true],
    ['image/jpeg', false],
    ['image/png', false],
    [undefined, false],
  ])('%s → %s', (contentType, expected) => {
    expect(isSkippedImageContentType(contentType)).toBe(expected)
  })
})

describe('planImageProcessing', () => {
  it('長辺が上限を超えたら縮小する', () => {
    expect(
      planImageProcessing({ inspection: inspection({ width: 3000, height: 2000 }), byteSize: 500_000, maxSize: 1600 }),
    ).toEqual({
      action: 'optimize',
      format: 'jpeg',
      needsResize: true,
    })
  })

  it('縦長でも長辺で判定する', () => {
    expect(
      planImageProcessing({ inspection: inspection({ width: 900, height: 1700 }), byteSize: 1000, maxSize: 1600 }),
    ).toEqual({
      action: 'optimize',
      format: 'jpeg',
      needsResize: true,
    })
  })

  it('長辺がちょうど上限なら縮小しない', () => {
    expect(
      planImageProcessing({ inspection: inspection({ width: 1600, height: 900 }), byteSize: 1000, maxSize: 1600 }),
    ).toEqual({
      action: 'markOnly',
      reason: 'withinLimit',
    })
  })

  it('上限以下でもサイズが閾値を超えたら同寸で再エンコードする', () => {
    expect(
      planImageProcessing({
        inspection: inspection({ format: 'png' }),
        byteSize: IMAGE_RECOMPRESS_THRESHOLD_BYTES + 1,
        maxSize: 1600,
      }),
    ).toEqual({ action: 'optimize', format: 'png', needsResize: false })
  })

  it('閾値ちょうどなら再エンコードしない', () => {
    expect(
      planImageProcessing({ inspection: inspection(), byteSize: IMAGE_RECOMPRESS_THRESHOLD_BYTES, maxSize: 1600 }),
    ).toEqual({
      action: 'markOnly',
      reason: 'withinLimit',
    })
  })

  it('アニメーション画像は書き換えない', () => {
    expect(
      planImageProcessing({
        inspection: inspection({ format: 'webp', width: 4000, isAnimated: true }),
        byteSize: 5_000_000,
        maxSize: 1600,
      }),
    ).toEqual({ action: 'markOnly', reason: 'animated' })
  })

  it.each(['gif', 'heif', 'svg', 'tiff'])('%s は書き換えない', (format) => {
    expect(
      planImageProcessing({ inspection: inspection({ format, width: 4000 }), byteSize: 5_000_000, maxSize: 1600 }),
    ).toEqual({
      action: 'markOnly',
      reason: 'unsupportedFormat',
    })
  })
})

describe('shouldReplaceWithOptimized', () => {
  it('縮小したなら、サイズが増えても置き換える', () => {
    expect(shouldReplaceWithOptimized({ needsResize: true, originalByteSize: 100, optimizedByteSize: 200 })).toBe(true)
  })

  it('再エンコードだけで小さくならなければ置き換えない', () => {
    expect(shouldReplaceWithOptimized({ needsResize: false, originalByteSize: 100, optimizedByteSize: 100 })).toBe(
      false,
    )
  })

  it('再エンコードで小さくなれば置き換える', () => {
    expect(shouldReplaceWithOptimized({ needsResize: false, originalByteSize: 100, optimizedByteSize: 99 })).toBe(true)
  })
})

describe('isOriginalImageStale', () => {
  const referenceAt = '2026-11-10T10:00:00.000Z'

  it('基準時刻より前に退避した元画像は古い', () => {
    expect(isOriginalImageStale({ originalUpdatedAt: '2026-11-10T09:59:59.000Z', referenceAt })).toBe(true)
  })

  it('基準時刻より後に退避し直した元画像は古くない', () => {
    expect(isOriginalImageStale({ originalUpdatedAt: '2026-11-10T10:00:01.000Z', referenceAt })).toBe(false)
  })

  it('基準時刻が Date でも判定できる', () => {
    expect(
      isOriginalImageStale({ originalUpdatedAt: '2026-11-10T09:59:59.000Z', referenceAt: new Date(referenceAt) }),
    ).toBe(true)
  })

  it('時刻が不明・不正なら古いとみなさない', () => {
    expect(isOriginalImageStale({ originalUpdatedAt: undefined, referenceAt })).toBe(false)
    expect(isOriginalImageStale({ originalUpdatedAt: 'invalid', referenceAt })).toBe(false)
    expect(isOriginalImageStale({ originalUpdatedAt: referenceAt, referenceAt: undefined })).toBe(false)
  })
})

describe('buildOriginalImageCustomMetadata', () => {
  it('ダウンロードトークンだけ除く', () => {
    expect(
      buildOriginalImageCustomMetadata({ firebaseStorageDownloadTokens: 'token', resize_backfill_requested_at: 't' }),
    ).toEqual({ resize_backfill_requested_at: 't' })
  })

  it('metadata が無ければ空', () => {
    expect(buildOriginalImageCustomMetadata(undefined)).toEqual({})
  })
})
