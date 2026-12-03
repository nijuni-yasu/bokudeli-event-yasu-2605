/**
 * 開催内容エディタへ貼り付けた HTML を、エディタで付けられる書式に寄せる（#884）。
 * - 見出しはツールバーと同じ h3 にそろえる
 * - 文字色は貼り付け元の色を持ち込まない（エディタで選べる色だけにする）
 * フォント・文字サイズ・背景色・表などは、エディタのスキーマに無いため読み込み時に落ちる。
 */
export function normalizePastedRichTextHtml(html: string): string {
  if (html === '') return html
  const doc = new DOMParser().parseFromString(html, 'text/html')

  for (const heading of doc.body.querySelectorAll('h1, h2, h4, h5, h6')) {
    const h3 = doc.createElement('h3')
    h3.innerHTML = heading.innerHTML
    heading.replaceWith(h3)
  }

  for (const el of doc.body.querySelectorAll<HTMLElement>('[style]')) {
    el.style.removeProperty('color')
    if (el.getAttribute('style')?.trim() === '') {
      el.removeAttribute('style')
    }
  }

  return doc.body.innerHTML
}

/** 貼り付けた HTML に、そのまま表示し続けられる http(s) の画像があるか */
export function hasRemoteImage(html: string): boolean {
  if (html === '') return false
  const doc = new DOMParser().parseFromString(html, 'text/html')
  return Array.from(doc.querySelectorAll('img')).some((img) => /^https?:\/\//i.test(img.getAttribute('src') ?? ''))
}
