// Minimal allow-list sanitiser for third-party HTML (tafsir text).
// Keeps simple structure/emphasis, drops every attribute, removes active content.

const KEEP = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'SPAN'])
const HEADINGS = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6'])
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META', 'FORM', 'INPUT', 'BUTTON', 'TEMPLATE', 'SVG', 'MATH', 'IMG', 'VIDEO', 'AUDIO'])
const BLOCKS = new Set(['P', 'H3', 'LI', 'BLOCKQUOTE'])

function cleanNode(node: Node, doc: Document): Node[] {
  if (node.nodeType === Node.TEXT_NODE) return [doc.createTextNode(node.textContent ?? '')]
  if (node.nodeType !== Node.ELEMENT_NODE) return []

  const el = node as Element
  const tag = el.tagName.toUpperCase()
  if (DROP.has(tag)) return []

  const children = Array.from(el.childNodes).flatMap((c) => cleanNode(c, doc))
  const outTag = HEADINGS.has(tag) ? 'H3' : KEEP.has(tag) ? tag : tag === 'DIV' ? 'P' : null
  if (!outTag) return children // unwrap unknown elements, keep their text

  const out = doc.createElement(outTag.toLowerCase())
  if (BLOCKS.has(outTag)) out.setAttribute('dir', 'auto')
  children.forEach((c) => out.appendChild(c))
  return [out]
}

export function sanitizeHtml(raw: string): string {
  if (typeof DOMParser === 'undefined') return raw.replace(/<[^>]*>/g, '')
  const doc = new DOMParser().parseFromString(`<body>${raw}</body>`, 'text/html')
  const container = doc.createElement('div')
  Array.from(doc.body.childNodes)
    .flatMap((n) => cleanNode(n, doc))
    .forEach((n) => container.appendChild(n))
  return container.innerHTML
}
