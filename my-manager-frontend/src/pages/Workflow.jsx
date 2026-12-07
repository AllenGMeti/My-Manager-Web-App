import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useData, useToggleDone } from '../context/Data'
import { fmtDate, fmtDateTime, todayStr } from '../lib/dates'
import TaskModal from '../components/TaskModal'
import StagesModal from '../components/StagesModal'
import Icon from '../components/Icon'

function Card({ task, notes, onOpen, onDragStart, onDragEnd, onDropOn, dragging }) {
  const toggle = useToggleDone()
  const today = todayStr()
  const overdue = task.due && !task.done && task.due < today
  const note = task.note_id && notes.find((n) => n.id === task.note_id)
  return (
    <div className={`card prio-${task.priority} ${task.done ? 'done' : ''} ${dragging ? 'dragging' : ''}`}
      draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(task.id)); onDragStart(task.id) }}
      onDragEnd={onDragEnd}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); e.stopPropagation(); onDropOn(task.id) }}>
      <div className="card-top">
        <button className={`check ${task.done ? 'on' : ''}`} onClick={() => toggle(task)} aria-label={task.done ? 'Mark not done' : 'Mark done'}>
          {task.done && <Icon name="check" size={12} />}
        </button>
        <button className="card-title" onClick={onOpen}>{task.title}</button>
      </div>
      {task.description && <p className="card-desc">{task.description}</p>}
      <div className="chips">
        {task.priority !== 'medium' && <span className={`chip p-${task.priority}`}>{task.priority}</span>}
        {task.due && <span className={`chip ${overdue ? 'bad' : ''}`}><Icon name="calendar" size={11} /> {fmtDate(task.due)}</span>}
        {task.remind_at && <span className={`chip ${task.reminder_fired ? 'faint' : ''}`} title={fmtDateTime(task.remind_at)}>
          <Icon name={task.repeat !== 'none' ? 'repeat' : 'bell'} size={11} /> {fmtDateTime(task.remind_at)}</span>}
        {note && <Link className="chip link" to={`/notes/${note.id}`} onClick={(e) => e.stopPropagation()}><Icon name="notes" size={11} /> {note.title}</Link>}
      </div>
    </div>
  )
}

export default function Workflow() {
  const { boards, tasks, notes, loading, updateTask, createBoard, updateBoard, removeBoard, createTask } = useData()
  const [boardId, setBoardId] = useState(() => Number(localStorage.getItem('boardId')) || null)
  const [modal, setModal] = useState(null) // task object | null
  const [stagesOpen, setStagesOpen] = useState(false)
  const [q, setQ] = useState('')
  const [drag, setDrag] = useState(null)
  const [overStage, setOverStage] = useState(null)
  const [quick, setQuick] = useState({}) // stage -> draft title

  const board = boards.find((b) => b.id === boardId) || boards[0]
  const select = (id) => { setBoardId(id); try { localStorage.setItem('boardId', String(id)) } catch { /* ignore */ } }

  const columns = useMemo(() => {
    if (!board) return []
    const s = q.trim().toLowerCase()
    const mine = tasks.filter((t) => t.board_id === board.id && (!s || t.title.toLowerCase().includes(s) || t.description.toLowerCase().includes(s)))
    return board.stages.map((stage) => ({ stage, items: mine.filter((t) => t.status === stage).sort((a, b) => a.position - b.position || a.id - b.id) }))
  }, [board, tasks, q])

  if (loading) return <div className="center faint">Loading…</div>
  if (!board) return null

  const last = board.stages[board.stages.length - 1]

  function dropAt(stage, beforeId) {
    if (drag == null) return
    const list = tasks.filter((t) => t.board_id === board.id && t.status === stage && t.id !== drag).sort((a, b) => a.position - b.position)
    const idx = beforeId ? list.findIndex((t) => t.id === beforeId) : list.length
    const prev = list[idx - 1]?.position
    const next = list[idx]?.position
    const position = prev == null && next == null ? 1 : prev == null ? next - 1 : next == null ? prev + 1 : (prev + next) / 2
    updateTask(drag, { status: stage, position, done: stage === last })
    setDrag(null); setOverStage(null)
  }

  async function quickAdd(stage, e) {
    e.preventDefault()
    const title = (quick[stage] || '').trim()
    if (!title) return
    setQuick((x) => ({ ...x, [stage]: '' }))
    await createTask({ title, board_id: board.id, status: stage, done: stage === last })
  }

  async function newBoard() {
    const name = prompt('Name for the new board?')
    if (!name?.trim()) return
    const b = await createBoard({ name: name.trim() })
    if (b) select(b.id)
  }

  return (
    <div className="workflow">
      <header className="page-head">
        <div className="board-tabs">
          {boards.map((b) => (
            <button key={b.id} className={b.id === board.id ? 'on' : ''} onClick={() => select(b.id)}>{b.name}</button>
          ))}
          <button className="btn icon ghost" onClick={newBoard} aria-label="New board" title="New board"><Icon name="plus" size={16} /></button>
        </div>
        <div className="grow" />
        <div className="search"><Icon name="search" size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter cards" /></div>
        <button className="btn" onClick={() => setStagesOpen(true)}><Icon name="edit" size={15} /> Stages</button>
        <button className="btn primary" onClick={() => setModal({ board_id: board.id, status: board.stages[0] })}><Icon name="plus" size={15} /> New card</button>
      </header>

      <div className="columns">
        {columns.map(({ stage, items }) => (
          <section key={stage} className={`column ${overStage === stage ? 'over' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setOverStage(stage) }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOverStage(null) }}
            onDrop={(e) => { e.preventDefault(); dropAt(stage, null) }}>
            <h3><span>{stage}{stage === last && <Icon name="check" size={13} />}</span><small>{items.length}</small></h3>
            <div className="cards">
              {items.map((t) => (
                <Card key={t.id} task={t} notes={notes} dragging={drag === t.id}
                  onOpen={() => setModal(t)} onDragStart={setDrag} onDragEnd={() => { setDrag(null); setOverStage(null) }}
                  onDropOn={(id) => dropAt(stage, id)} />
              ))}
              {!items.length && <div className="drop-hint">Drop cards here</div>}
            </div>
            <form className="quick-add" onSubmit={(e) => quickAdd(stage, e)}>
              <input value={quick[stage] || ''} onChange={(e) => setQuick((x) => ({ ...x, [stage]: e.target.value }))} placeholder="+ Add a card" maxLength={255} />
            </form>
          </section>
        ))}
      </div>

      {modal && <TaskModal task={modal} onClose={() => setModal(null)} />}
      {stagesOpen && (
        <StagesModal board={board} canDelete={boards.length > 1}
          onClose={() => setStagesOpen(false)}
          onSave={async (data) => { await updateBoard(board.id, data); setStagesOpen(false) }}
          onDelete={async () => {
            if (!confirm(`Delete “${board.name}” and all its cards?`)) return
            if (await removeBoard(board.id)) { setStagesOpen(false); select(boards.find((b) => b.id !== board.id)?.id) }
          }} />
      )}
    </div>
  )
}
