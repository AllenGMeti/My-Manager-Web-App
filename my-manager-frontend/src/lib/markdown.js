// Helpers for wikilinks, tags and the remark plugin that renders them.

const WIKILINK_RE = /\[\[([^\[\]\n|]+)(?:\|([^\[\]\n]+))?\]\]/g
const TAG_RE = /(^|[\s(])#([A-Za-z][\w/-]*)/g

// Strip fenced and inline code so links/tags inside code are ignored
function stripCode(text) {
  return text.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '')
}

export const norm = (s) => s.trim().toLowerCase()

export function extractLinks(content) {
  const out = []
  for (const m of stripCode(content).matchAll(WIKILINK_RE)) out.push(m[1].trim())
  return out
}

export function extractTags(content) {
  const out = new Set()
  for (const m of stripCode(content).matchAll(TAG_RE)) out.add(m[2].toLowerCase())
  return [...out]
}

// Notes that link to `note` via [[Title]]
export function backlinksFor(note, notes) {
  const t = norm(note.title)
  return notes.filter((n) => n.id !== note.id && extractLinks(n.content).some((l) => norm(l) === t))
}

// Plain-text snippet around the first match, for search results
export function snippet(content, q, len = 80) {
  const i = content.toLowerCase().indexOf(q.toLowerCase())
  if (i < 0) return ''
  const start = Math.max(0, i - 24)
  return (start > 0 ? '…' : '') + content.slice(start, start + len).replace(/\s+/g, ' ')
}

// remark plugin: turns [[Title|alias]] into links (wikilink:Title) and #tag into links (tag:name)
export function remarkWikiLinks() {
  const SKIP = new Set(['code', 'inlineCode', 'link', 'linkReference'])
  function visit(node) {
    if (!node.children || SKIP.has(node.type)) return
    const next = []
    for (const child of node.children) {
      if (child.type === 'text') next.push(...splitText(child.value))
      else {
        visit(child)
        next.push(child)
      }
    }
    node.children = next
  }
  function splitText(value) {
    const re = new RegExp(`${WIKILINK_RE.source}|${TAG_RE.source}`, 'g')
    const parts = []
    let last = 0
    for (const m of value.matchAll(re)) {
      if (m.index > last) parts.push({ type: 'text', value: value.slice(last, m.index) })
      if (m[1] !== undefined) {
        parts.push({
          type: 'link',
          url: 'wikilink:' + encodeURIComponent(m[1].trim()),
          data: { hProperties: { className: ['wikilink'] } },
          children: [{ type: 'text', value: (m[2] || m[1]).trim() }],
        })
      } else {
        if (m[3]) parts.push({ type: 'text', value: m[3] })
        parts.push({
          type: 'link',
          url: 'tag:' + encodeURIComponent(m[4]),
          data: { hProperties: { className: ['tag'] } },
          children: [{ type: 'text', value: '#' + m[4] }],
        })
      }
      last = m.index + m[0].length
    }
    if (last < value.length) parts.push({ type: 'text', value: value.slice(last) })
    return parts.length ? parts : [{ type: 'text', value }]
  }
  return (tree) => visit(tree)
}
