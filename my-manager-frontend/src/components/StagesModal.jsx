import { useState } from 'react'
import Icon from './Icon'

// Rename, add, remove and reorder the stages (columns) of a board
export default function StagesModal({ board, onSave, onDelete, onClose, canDelete }) {
  const [name, setName] = useState(board.name)
  const [rows, setRows] = useState(board.stages.map((s) => ({ orig: s, name: s })))

  const move = (i, d) => setRows((r) => {
    const j = i + d
    if (j < 0 || j >= r.length) return r
    const c = [...r]; [c[i], c[j]] = [c[j], c[i]]; return c
  })

  const names = rows.map((r) => r.name.trim())
  const valid = names.every(Boolean) && new Set(names).size === names.length && rows.length >= 2 && rows.length <= 12

  function submit(e) {
    e.preventDefault()
    if (!valid) return
    const renames = {}
    rows.forEach((r) => { if (r.orig && r.orig !== r.name.trim()) renames[r.orig] = r.name.trim() })
    onSave({ name: name.trim() || board.name, stages: names, renames })
  }

  return (
    <div className="overlay" onMouseDown={onClose}>
      <form className="modal" onMouseDown={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="modal-head"><h2>Board settings</h2>
          <button type="button" className="btn icon ghost" onClick={onClose} aria-label="Close"><Icon name="x" /></button></div>
        <label>Board name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} /></label>
        <div className="tree-label">Stages (left to right). The last stage counts as “done”.</div>
        <ul className="stage-list">
          {rows.map((r, i) => (
            <li key={i}>
              <input value={r.name} onChange={(e) => setRows((x) => x.map((y, k) => (k === i ? { ...y, name: e.target.value } : y)))} maxLength={100} />
              <button type="button" className="btn ghost small" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move left">↑</button>
              <button type="button" className="btn ghost small" onClick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label="Move right">↓</button>
              <button type="button" className="btn ghost small danger" onClick={() => setRows((x) => x.filter((_, k) => k !== i))} disabled={rows.length <= 2} aria-label="Remove stage"><Icon name="x" size={14} /></button>
            </li>
          ))}
        </ul>
        <button type="button" className="btn small" disabled={rows.length >= 12} onClick={() => setRows((x) => [...x, { orig: null, name: '' }])}><Icon name="plus" size={14} /> Add stage</button>
        {!valid && <p className="error small">Stage names must be unique and not empty (2–12 stages).</p>}
        <p className="faint small">Cards in a removed stage move to the first stage.</p>
        <div className="modal-actions">
          {canDelete && <button type="button" className="btn danger" onClick={onDelete}>Delete board</button>}
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={!valid}>Save</button>
        </div>
      </form>
    </div>
  )
}
