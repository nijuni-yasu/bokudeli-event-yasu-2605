import DOMPurify from 'dompurify'

/**
 * 開催内容など、利用者が書いたリッチテキスト HTML を表示用に許可リストで絞る。
 * 過去に TinyMCE で保存された HTML（表・色付き span 等）も見た目を保てるよう、表示側は編集側より広く許可する。
 */
const ALLOWED_TAGS = [
  'p',
  'br',
  'div',
  'span',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'strike',
  'del',
  'sub',
  'sup',
  'a',
  'ul',
  'ol',
  'li',
  'img',
  'blockquote',
  'hr',
  'pre',
  'code',
  'table',
  'caption',
  'colgroup',
  'col',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
]

// start / type は番号付きリストの開始番号と番号形式（<ol start="3" type="a">）
const ALLOWED_ATTR = [
  'href',
  'target',
  'rel',
  'src',
  'alt',
  'title',
  'width',
  'height',
  'style',
  'colspan',
  'rowspan',
  'start',
  'type',
]

let hooked = false

const ensureHooks = () => {
  if (hooked) return
  // 別タブで開くリンクから opener を辿られないようにする
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A' && node.getAttribute('target') === '_blank') {
      node.setAttribute('rel', 'noopener noreferrer')
    }
  })
  hooked = true
}

export function sanitizeRichTextHtml(html: string | null | undefined): string {
  if (html == null || html === '') return ''
  ensureHooks()
  return DOMPurify.sanitize(html, { ALLOWED_TAGS, ALLOWED_ATTR })
}
