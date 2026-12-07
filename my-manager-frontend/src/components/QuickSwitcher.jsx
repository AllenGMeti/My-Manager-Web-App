import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useData } from '../context/Data'
import { snippet } from '../lib/markdown'
import Icon from './Icon'

// Ctrl/Cmd+P or Ctrl/Cmd+K: jump to a note by title or content, or create one
export default function QuickSwitcher({ onClose }) {
  const { notes, createNote } = useData()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const inputRef = useRef(null)
  useEffect(() => inputRef.current?.focus(), [])

  const results = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s) return notes.slice(0, 8).map((n) => ({ note: n }))
    const scored = []
    for (const n of notes) {
      const inTitle = n.title.toLowerCase().indexOf(s)
      const inBody = n.content.toLowerCase().includes(s)
      if (inTitle >= 0) scored.push({ note: n, score: inTitle === 0 ? 0 : 1 })
      else if (inBody) scored.push({ note: n, score: 2, text: snippet(n.content, s) })
    }
    return scored.sort((a, b) => a.score - b.score).slice(0, 8)
  }, [q, notes])

  const canCreate = q.trim() && !notes.some((n) => n.title.toLowerCase() === q.trim().toLowerCase())
  const total = results.length + (canCreate ? 1 : 0)

  async function choose(i) {
    if (i < results.length) nav(`/notes/${results[i].note.id}`)
    else if (canCreate) {
      const n = await createNote({ title: q.trim() })
      if (n) nav(`/notes/${n.id}`)
    }
    onClose()
  }

  function onKey(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, total - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)) }
    else if (e.key === 'Enter') { e.preventDefault(); choose(sel) }
    else if (e.key === 'Escape') onClose()
  }

  return (
    <div className="overlay top" onMouseDown={onClose}>
      <div className="switcher" onMouseDown={(e) => e.stopPropagation()}>
        <div className="switcher-input">
          <Icon name="search" />
          <input ref={inputRef} value={q} onChange={(e) => { setQ(e.target.value); setSel(0) }}
            onKeyDown={onKey} placeholder="Find or create a note…" />
        </div>
        <ul>
          {results.map((r, i) => (
            <li key={r.note.id} className={i === sel ? 'active' : ''} onMouseEnter={() => setSel(i)} onClick={() => choose(i)}>
              <strong>{r.note.title}</strong>
              {r.note.folder && <span className="faint"> · {r.note.folder}</span>}
              {r.text && <div className="faint small">{r.text}</div>}
            </li>
          ))}
          {canCreate && (
            <li className={sel === results.length ? 'active' : ''} onMouseEnter={() => setSel(results.length)} onClick={() => choose(results.length)}>
              <Icon name="plus" size={14} /> Create “{q.trim()}”
            </li>
          )}
          {!total && <li className="faint">No notes yet</li>}
        </ul>
      </div>
    </div>
  )
}
