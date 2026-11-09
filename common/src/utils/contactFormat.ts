/**
 * メールアドレス・電話番号の形式チェック（UI validators と validateReservationRequest で共通利用）。
 * base/src/composable/validators.ts と同一の正規表現を用いる。
 */

/** @see https://www.oreilly.com/library/view/regular-expressions-cookbook/9781449327453/ch04s01.html */
const EMAIL_PATTERN = /^[\w!#$%&'*+/=?`{|}~^-]+(\.[\w!#$%&'*+/=?`{|}~^-]+)*@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}$/

/** @see https://akinov.hatenablog.com/entry/2017/05/31/194421 */
const PHONE_PATTERNS = [
  /^0(\d{1}[-(]?\d{4}|\d{2}[-(]?\d{3}|\d{3}[-(]?\d{2}|\d{4}[-(]?\d{1})[-)]?\d{4}$/,
  /^0[5789]0[-(]?\d{4}[-)]?\d{4}$/,
  /^0120[-(]?\d{3}[-)]?\d{3}$/,
] as const

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value)
}

export function isValidPhone(value: string): boolean {
  return PHONE_PATTERNS.some((pattern) => pattern.test(value))
}

/** 全角変換後も残る横棒類（ハイフン・ダッシュ・マイナス・長音） */
const PHONE_DASH_LIKE = /[\u2010-\u2015\u2212\u30FC\uFE63\uFF0D\uFF70]/g

/**
 * 入力された電話番号を半角にそろえる（フォーム回答用）。
 * 全角英数字・記号を半角にし、横棒類を `-` に統一し、空白を除く。
 */
export function normalizePhoneInput(value: string): string {
  return value.normalize('NFKC').replace(PHONE_DASH_LIKE, '-').replace(/\s/g, '')
}

/** 入力されたメールアドレスを半角にそろえ、前後の空白を除く（フォーム回答用） */
export function normalizeEmailInput(value: string): string {
  return value.normalize('NFKC').trim()
}
