/**
 * リンク挿入ダイアログの入力を、http / https の URL にそろえる。
 * スキームが無ければ https:// を補う。http:// / https:// 以外のスキームや、
 * `https:example.com` のように区切りが不完全な入力（href では相対 URL として解決される）は null。
 */
export function normalizeLinkUrl(input: string): string | null {
  const trimmed = input.trim()
  if (trimmed === '') return null
  let candidate: string
  if (/^https?:\/\//i.test(trimmed)) {
    candidate = trimmed
  } else if (/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(trimmed)) {
    // javascript: / mailto: / https:example.com 等。host:port（例: localhost:3000）は除く
    return null
  } else {
    candidate = `https://${trimmed}`
  }
  try {
    const url = new URL(candidate)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return candidate
  } catch {
    return null
  }
}
