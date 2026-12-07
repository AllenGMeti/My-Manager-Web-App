import { useMemo, useRef } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { markdown } from '@codemirror/lang-markdown'
import { autocompletion } from '@codemirror/autocomplete'
import { EditorView, keymap } from '@codemirror/view'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'

// Colors come from CSS variables so the editor follows the light/dark theme
const theme = EditorView.theme({
  '&': { height: '100%', backgroundColor: 'transparent', color: 'var(--text)' },
  '.cm-scroller': { fontFamily: 'var(--font-mono)', fontSize: '15px', lineHeight: '1.7', padding: '8px 0' },
  '.cm-content': { caretColor: 'var(--accent)', padding: '0 4px' },
  '&.cm-focused': { outline: 'none' },
  '.cm-cursor': { borderLeftColor: 'var(--accent)' },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': { backgroundColor: 'var(--accent-soft) !important' },
  '.cm-tooltip': { background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text)' },
  '.cm-tooltip-autocomplete ul li[aria-selected]': { background: 'var(--accent-soft)', color: 'var(--text)' },
})

const highlight = syntaxHighlighting(HighlightStyle.define([
  { tag: t.heading1, color: 'var(--text)', fontWeight: '700', fontSize: '1.45em' },
  { tag: t.heading2, color: 'var(--text)', fontWeight: '700', fontSize: '1.25em' },
  { tag: [t.heading3, t.heading4, t.heading5, t.heading6], color: 'var(--text)', fontWeight: '700' },
  { tag: t.strong, fontWeight: '700' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.strikethrough, textDecoration: 'line-through' },
  { tag: [t.link, t.url], color: 'var(--accent)' },
  { tag: t.monospace, color: 'var(--green)' },
  { tag: t.quote, color: 'var(--muted)', fontStyle: 'italic' },
  { tag: [t.processingInstruction, t.contentSeparator], color: 'var(--faint)' },
]))

// Wrap the selection (or insert a pair) with markdown markers
function wrap(before, after = before) {
  return (view) => {
    const { from, to } = view.state.selection.main
    const sel = view.state.sliceDoc(from, to)
    view.dispatch({
      changes: { from, to, insert: before + sel + after },
      selection: { anchor: from + before.length, head: from + before.length + sel.length },
    })
    return true
  }
}

export default function Editor({ value, onChange, titles, autoFocus }) {
  const titlesRef = useRef(titles)
  titlesRef.current = titles

  const extensions = useMemo(() => [
    markdown(),
    EditorView.lineWrapping,
    theme,
    highlight,
    keymap.of([
      { key: 'Mod-b', run: wrap('**') },
      { key: 'Mod-i', run: wrap('*') },
      { key: 'Mod-e', run: wrap('`') },
    ]),
    // Typing "[[" offers existing note titles
    autocompletion({
      override: [(ctx) => {
        const m = ctx.matchBefore(/\[\[[^\]\n]*/)
        if (!m) return null
        return {
          from: m.from + 2,
          options: titlesRef.current.map((title) => ({ label: title, apply: title + ']]', type: 'text' })),
          validFor: /^[^\]\n]*$/,
        }
      }],
    }),
  ], [])

  return (
    <CodeMirror
      value={value}
      onChange={onChange}
      extensions={extensions}
      theme="none"
      autoFocus={autoFocus}
      height="100%"
      basicSetup={{ lineNumbers: false, foldGutter: false, highlightActiveLine: false, highlightActiveLineGutter: false }}
      placeholder="Start writing… use [[wikilinks]], #tags and - [ ] tasks"
    />
  )
}
