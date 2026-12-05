import type { HttpResponse } from '../utils/httpResponse.js'
import { getEventSiteOrigin } from '../utils/urls.js'

const EXCLUDED_HEADER_KEYS = new Set([
  'content-encoding',
  'transfer-encoding',
  'content-length',
  'connection',
  'keep-alive',
  'upgrade',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'etag',
  'last-modified',
])

/**
 * Hosting から取得した index.html のレスポンスヘッダを、圧縮や接続制御に関するものだけ除いて転送する。
 * Content-Security-Policy などのセキュリティ関連ヘッダは維持される。
 */
export const forwardSafeHeaders = (from: Response, to: HttpResponse, options?: { excludeCacheControl?: boolean }) => {
  from.headers.forEach((value, key) => {
    const lowerKey = key.toLowerCase()
    if (EXCLUDED_HEADER_KEYS.has(lowerKey)) return
    if (options?.excludeCacheControl && lowerKey === 'cache-control') return
    to.setHeader(key, value)
  })
}

/** user サイトの index.html を取得する。取得できなければ undefined */
export const fetchIndexHtml = async (): Promise<{ html: string; response: Response } | undefined> => {
  const response = await fetch(`${getEventSiteOrigin()}/index.html`)
  if (!response.ok) {
    return undefined
  }
  const html = await response.text()
  return { html, response }
}
