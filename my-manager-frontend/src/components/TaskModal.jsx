import { useEffect, useRef, useState } from 'react'
import { useData } from '../context/Data'
import { fromLocalInput, toLocalInput } from '../lib/dates'
import Icon from './Icon'

// Create or edit a card. `task` is an existing task or a partial default ({ board_id, status }).
export default function TaskModal({ task, onClose }) {
  const { boards, notes, createTask, updateTask, removeTask } = useData()
  const isNew = !task.id
  const [f, setF] = useState({
    title: task.title || '',
    description: task.description || '',
    priority: task.priority || 'medium',
    board_id: task.board_id ?? boards[0]?.id ?? null,
    status: task.status || boards.find((b) => b.id === (task.board_id ?? boards[0]?.id))?.stages[0] || 'To do',
    due: task.due || '',
    remind_at: toLocalInput(task.remind_at),
    repeat: task.repeat || 'none',
    note_id: task.note_id ?? '',
  })
  const [busy, setBusy] = useState(false)
  const titleRef = useRef(null)
  useEffect(() => titleRef.current?.focus(), [])
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const board = boards.find((b) => b.id === Number(f.board_id))
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))

  function onBoardChange(e) {
    const b = boards.find((x) => x.id === Number(e.target.value))
    setF((s) => ({ ...s, board_id: b.id, status: b.stages[0] }))
  }

  async function submit(e) {
    e.preventDefault()
    if (!f.title.trim()) return titleRef.current?.focus()
    setBusy(true)
    const stages = board?.stages || []
    const remindChanged = fromLocalInput(f.remind_at) !== (task.remind_at || null)
    const payload = {
      title: f.title.trim(),
      description: f.description,
      priority: f.priority,
      board_id: board?.id ?? null,
      status: f.status,
      done: stages.length ? f.status === stages[stages.length - 1] : !!task.done,
      due: f.due || null,
      remind_at: fromLocalInput(f.remind_at),
      repeat: f.remind_at ? f.repeat : 'none',
      note_id: f.note_id ? Number(f.note_id) : null,
      ...(remindChanged ? { reminder_fired: false } : {}),
    }
    if (isNew) await createTask(payload)
    else await updateTask(task.id, payload)
    onClose()
  }

  return (
    <div className="overlay" onMouseDown={onClose}>
      <form className="modal" onMouseDown={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="modal-head">
          <h2>{isNew ? 'New card' : 'Edit card'}</h2>
          <button type="button" className="btn icon ghost" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        </div>

        <label>Title
          <input ref={titleRef} value={f.title} onChange={set('title')} maxLength={255} placeholder="What needs doing?" />
        </label>
        <label>Details
          <textarea rows={3} value={f.description} onChange={set('description')} placeholder="Optional notes (markdown works in linked notes)" />
        </label>

        <div className="grid2">
          <label>Board
            <select value={f.board_id ?? ''} onChange={onBoardChange}>
              {boards.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
          <label>Stage
            <select value={f.status} onChange={set('status')}>
              {(board?.stages || []).map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <label>Priority
            <select value={f.priority} onChange={set('priority')}>
              <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
            </select>
          </label>
          <label>Due date
            <input type="date" value={f.due} onChange={set('due')} />
          </label>
          <label>Remind me
            <input type="datetime-local" value={f.remind_at} onChange={set('remind_at')} />
          </label>
          <label>Repeat
            <select value={f.repeat} onChange={set('repeat')} disabled={!f.remind_at}>
              <option value="none">Does not repeat</option><option value="daily">Daily</option>
              <option value="weekly">Weekly</option><option value="monthly">Monthly</option>
            </select>
          </label>
        </div>

        <label>Linked note
          <select value={f.note_id} onChange={set('note_id')}>
            <option value="">None</option>
            {notes.map((n) => <option key={n.id} value={n.id}>{n.title}</option>)}
          </select>
        </label>

        <div className="modal-actions">
          {!isNew && <button type="button" className="btn danger" onClick={async () => { if (confirm('Delete this card?')) { await removeTask(task.id); onClose() } }}>Delete</button>}
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy}>{isNew ? 'Add card' : 'Save'}</button>
        </div>
      </form>
    </div>
  )
}
