import { describe, expect, it } from 'vitest'
import sharp from 'sharp'
import { inspectImage, optimizeImage } from './image.js'

const createImage = async (width: number, height: number, format: 'jpeg' | 'png' | 'webp' | 'gif') => {
  const image = sharp({ create: { width, height, channels: 3, background: { r: 200, g: 100, b: 50 } } })
  return await image.toFormat(format).toBuffer()
}

describe('inspectImage', () => {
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

  it('EXIF Orientation をピクセルに反映し、EXIF は書き出さない', async () => {
    const buffer = await sharp(await createImage(400, 200, 'jpeg'))
      .withMetadata({ orientation: 6 })
      .toBuffer()
    const result = await sharp(await optimizeImage(buffer, 1600, 'jpeg')).metadata()
    expect([result.width, result.height, result.orientation, result.exif]).toEqual([200, 400, undefined, undefined])
  })
})
