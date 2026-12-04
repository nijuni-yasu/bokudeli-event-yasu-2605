/** 時間をおけば通る HTTP ステータス（5xx は別途すべて含める） */
const TRANSIENT_HTTP_STATUSES: readonly number[] = [408, 429]

/** 通信が途中で切れた・つながらなかったときのエラーコード・理由（小文字で比較する） */
const TRANSIENT_NETWORK_REASONS: readonly string[] = [
  'econnreset',
  'econnrefused',
  'etimedout',
  'esockettimedout',
  'epipe',
  'eai_again',
  'unexpected connection closure',
  'socket connection timeout',
]

const isTransientStatus = (status: number): boolean => {
  return TRANSIENT_HTTP_STATUSES.includes(status) || (status >= 500 && status <= 599)
}

const isTransientCode = (code: unknown): boolean => {
  if (typeof code === 'number') {
    return isTransientStatus(code)
  }
  if (typeof code !== 'string') {
    return false
  }
  if (/^\d{3}$/.test(code)) {
    return isTransientStatus(Number(code))
  }
  return TRANSIENT_NETWORK_REASONS.includes(code.toLowerCase())
}

const isTransientReason = (item: unknown): boolean => {
  if (typeof item !== 'object' || item == null || !('reason' in item) || typeof item.reason !== 'string') {
    return false
  }
  return TRANSIENT_NETWORK_REASONS.includes(item.reason.toLowerCase())
}

/**
 * Cloud Storage の操作で起きたエラーが、時間をおいて再実行すれば通る一時的なものか。
 * 通信の切断（ECONNRESET 等）・408・429・5xx を一時エラーとする（`@google-cloud/storage` の既定の判定に準じる）。
 * 404・412・403 などの HTTP エラーや、Storage 以外の例外は一時エラーではない。
 */
export const isTransientStorageError = (error: unknown): boolean => {
  if (typeof error !== 'object' || error == null) {
    return false
  }
  if (('code' in error && isTransientCode(error.code)) || ('status' in error && isTransientCode(error.status))) {
    return true
  }
  return 'errors' in error && Array.isArray(error.errors) && error.errors.some(isTransientReason)
}
