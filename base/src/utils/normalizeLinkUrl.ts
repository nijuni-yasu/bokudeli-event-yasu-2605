/**
 * リンク挿入ダイアログの入力を、http / https の URL にそろえる。
 * スキームが無ければ https:// を補う。それ以外のスキームや不正な形式は null。
 */
export function normalizeLinkUrl(input: string): string | null {
  const trimmed = input.trim()
  if (trimmed === '') return null
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const url = new URL(withScheme)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return withScheme
  } catch {
    return null
  }
}
