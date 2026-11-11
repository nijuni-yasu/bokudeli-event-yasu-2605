import { describe, expect, it } from 'vitest'
import { crc32 } from 'node:zlib'
import sharp from 'sharp'
import { getImageMimeType, inspectImage, isAnimatedPng, optimizeImage } from './image.js'

const createImage = async (width: number, height: number, format: 'jpeg' | 'png' | 'webp' | 'gif') => {
  const image = sharp({ create: { width, height, channels: 3, background: { r: 200, g: 100, b: 50 } } })
  return await image.toFormat(format).toBuffer()
}

const PNG_SIGNATURE_LENGTH = 8
const IHDR_CHUNK_LENGTH = 8 + 13 + 4

/** IHDR の直後に acTL チャンクを差し込み、APNG と同じチャンク構成にする */
const toApng = (pngBuffer: Buffer): Buffer => {
  const type = Buffer.from('acTL', 'ascii')
  const data = Buffer.alloc(8)
  data.writeUInt32BE(2, 0) // num_frames
  data.writeUInt32BE(0, 4) // num_plays
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([type, data])), 0)
  const insertAt = PNG_SIGNATURE_LENGTH + IHDR_CHUNK_LENGTH
  return Buffer.concat([pngBuffer.subarray(0, insertAt), length, type, data, crc, pngBuffer.subarray(insertAt)])
}

describe('isAnimatedPng', () => {
  it('acTL があれば APNG', async () => {
    expect(isAnimatedPng(toApng(await createImage(10, 10, 'png')))).toBe(true)
  })

  it('通常の PNG は APNG ではない', async () => {
    expect(isAnimatedPng(await createImage(10, 10, 'png'))).toBe(false)
  })

  it('途中で切れたデータでも例外を投げない', () => {
    expect(isAnimatedPng(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]))).toBe(false)
  })
})

describe('getImageMimeType', () => {
  it.each([
    ['jpeg', 'image/jpeg'],
    ['png', 'image/png'],
    ['webp', 'image/webp'],
  ] as const)('%s → %s', (format, mimeType) => {
    expect(getImageMimeType(format)).toBe(mimeType)
  })
})

describe('inspectImage', () => {
  it('image/png としてアップロードされた APNG をアニメーションと判定する', async () => {
    const result = await inspectImage(toApng(await createImage(3000, 2000, 'png')))
    expect(result.isAnimated).toBe(true)
  })

  it('形式と寸法を返す', async () => {
    const buffer = await createImage(320, 200, 'png')
    expect(await inspectImage(buffer)).toEqual({ format: 'png', width: 320, height: 200, isAnimated: false })
  })

  it('EXIF Orientation を反映した寸法を返す', async () => {
    // 物理ピクセルは横長 + Orientation=6（90 度回転）→ 論理的には縦長
    const buffer = await sharp(await createImage(400, 200, 'jpeg'))
      .withMetadata({ orientation: 6 })
      .toBuffer()
    const result = await inspectImage(buffer)
    expect([result.width, result.height]).toEqual([200, 400])
  })

  it('画像でなければ例外を投げる', async () => {
    await expect(inspectImage(Buffer.from('not an image'))).rejects.toThrow()
  })
})

describe('optimizeImage', () => {
  it.each(['jpeg', 'png', 'webp'] as const)('%s は長辺を上限まで縮小し、形式を保つ', async (format) => {
    const buffer = await createImage(2000, 1000, format)
    const result = await sharp(await optimizeImage(buffer, 800, format)).metadata()
    expect([result.format, result.width, result.height]).toEqual([format, 800, 400])
  })

  it('縦長は高さを上限に合わせる', async () => {
    const buffer = await createImage(500, 1000, 'jpeg')
    const result = await sharp(await optimizeImage(buffer, 400, 'jpeg')).metadata()
    expect([result.width, result.height]).toEqual([200, 400])
  })

  it('上限より小さい画像は拡大しない', async () => {
    const buffer = await createImage(300, 200, 'jpeg')
    const result = await sharp(await optimizeImage(buffer, 1600, 'jpeg')).metadata()
    expect([result.width, result.height]).toEqual([300, 200])
  })

  it('末尾が欠けた JPEG は、ヘッダは読めても縮小で例外を投げる（トリガーは undecodable としてマーカーだけ付ける）', async () => {
    const buffer = await createImage(2000, 1000, 'jpeg')
    const truncated = buffer.subarray(0, Math.floor(buffer.length / 2))
    await expect(inspectImage(truncated)).resolves.toMatchObject({ format: 'jpeg', width: 2000 })
    await expect(optimizeImage(truncated, 800, 'jpeg')).rejects.toThrow()
  })

  it('EXIF Orientation をピクセルに反映し、EXIF は書き出さない', async () => {
    const buffer = await sharp(await createImage(400, 200, 'jpeg'))
      .withMetadata({ orientation: 6 })
      .toBuffer()
    const result = await sharp(await optimizeImage(buffer, 1600, 'jpeg')).metadata()
    expect([result.width, result.height, result.orientation, result.exif]).toEqual([200, 400, undefined, undefined])
  })
})
