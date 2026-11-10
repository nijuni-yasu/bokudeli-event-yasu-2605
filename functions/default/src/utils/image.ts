import sharp from 'sharp'

/**
 * Resize image to fit within the given size while maintaining aspect ratio.
 * @param imageBuffer The image buffer to resize.
 * @param size The maximum width or height of the resized image.
 * @returns The resized image buffer.
 *
 * @throws Error if the image buffer is not a valid image.
 */
export const resizeImage = async (imageBuffer: Buffer, size: number): Promise<Buffer> => {
  // autoOrient: true は EXIF Orientation を読み取り、metadata() / resize() / toBuffer() の
  // すべての段階で論理的な向き（縦・横）を基準に動作させる。これがないと iPhone で撮影した
  // 縦画像（物理ピクセルは横向き + EXIF Orientation = 6）のサムネが回転して保存される。
  const image = sharp(imageBuffer, { autoOrient: true })
  const metadata = await image.metadata()
  // image.metadata() throws error if the image buffer is not a valid image and defines width and height as number.
  // It means metadata.width and metadata.height are guaranteed to be defined as number and not null or undefined.
  const width = metadata.width
  const height = metadata.height
  const options: sharp.ResizeOptions = {
    withoutEnlargement: true,
  }
  if (width > height) {
    options.width = size
  } else {
    options.height = size
  }

  const thumbnailImage = image.resize(options)
  return await thumbnailImage.toBuffer()
}

export type OptimizableImageFormat = 'jpeg' | 'png' | 'webp'

export type ImageInspection = {
  /** sharp が判定した形式（例: 'jpeg' / 'png' / 'webp' / 'gif'） */
  format: string
  width: number
  height: number
  /** 複数フレーム（アニメーション GIF / WebP 等） */
  isAnimated: boolean
}

/**
 * 画像の形式・寸法・アニメーション有無を調べる。
 * @throws Error 画像として読めない場合
 */
export const inspectImage = async (imageBuffer: Buffer): Promise<ImageInspection> => {
  const metadata = await sharp(imageBuffer).metadata()
  return {
    format: metadata.format,
    // width / height は EXIF Orientation を反映しないため、反映後の寸法を使う
    width: metadata.autoOrient.width,
    height: metadata.autoOrient.height,
    isAnimated: (metadata.pages ?? 1) > 1,
  }
}

export const isOptimizableImageFormat = (format: string): format is OptimizableImageFormat => {
  return format === 'jpeg' || format === 'png' || format === 'webp'
}

/**
 * 長辺が maxSize 以下になるよう縮小し、同じ形式で再エンコードする（拡大はしない）。
 * EXIF Orientation はピクセルに反映し、EXIF（位置情報を含む）は書き出さない。
 * @throws Error 画像として読めない場合
 */
export const optimizeImage = async (
  imageBuffer: Buffer,
  maxSize: number,
  format: OptimizableImageFormat,
): Promise<Buffer> => {
  const image = sharp(imageBuffer, { autoOrient: true }).resize({
    width: maxSize,
    height: maxSize,
    fit: 'inside',
    withoutEnlargement: true,
  })
  switch (format) {
    case 'jpeg':
      return await image.jpeg({ quality: 80, mozjpeg: true }).toBuffer()
    case 'png':
      return await image.png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer()
    case 'webp':
      return await image.webp({ quality: 80 }).toBuffer()
  }
}
