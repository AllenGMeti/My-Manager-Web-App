import { useEffect, useMemo, useState } from 'react'
import { useData, useToggleDone } from '../context/Data'
import { addDays, fmtDate, fmtDateTime, pad, relativeTime, todayStr } from '../lib/dates'
import TaskModal from '../components/TaskModal'
import Icon from '../components/Icon'

function tomorrowAt9() {
  const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return d.toISOString()
}

export default function Reminders() {
  const { tasks, loading, updateTask } = useData()
  const toggle = useToggleDone()
  const [modal, setModal] = useState(null)
  const [perm, setPerm] = useState('Notification' in window ? Notification.permission : 'unsupported')
  const [, tick] = useState(0)
  useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 30000); return () => clearInterval(i) }, [])

  const today = todayStr()
  const week = addDays(today, 7)
  const open = tasks.filter((t) => !t.done)

  const { attention, upcoming, dueSoon } = useMemo(() => ({
    attention: open.filter((t) => (t.remind_at && t.reminder_fired) || (t.due && t.due < today))
      .sort((a, b) => (a.remind_at || a.due).localeCompare(b.remind_at || b.due)),
    upcoming: open.filter((t) => t.remind_at && !t.reminder_fired).sort((a, b) => a.remind_at.localeCompare(b.remind_at)),
    dueSoon: open.filter((t) => t.due && t.due >= today && t.due <= week).sort((a, b) => a.due.localeCompare(b.due)),
  }), [open, today, week])

  const snooze = (t, ms) => updateTask(t.id, { remind_at: ms ? new Date(Date.now() + ms).toISOString() : tomorrowAt9(), reminder_fired: false })

  async function enable() {
    const p = await Notification.requestPermission()
    setPerm(p)
  }

  if (loading) return <div className="center faint">Loading…</div>

  const Row = ({ t, actions }) => (
    <li className="row">
      <button className={`check ${t.done ? 'on' : ''}`} onClick={() => toggle(t)} aria-label="Mark done" />
      <button className="row-main" onClick={() => setModal(t)}>
        <strong>{t.title}</strong>
        <span className="faint small">
          {t.remind_at && <><Icon name={t.repeat !== 'none' ? 'repeat' : 'bell'} size={11} /> {fmtDateTime(t.remind_at)} ({relativeTime(t.remind_at)}){t.repeat !== 'none' ? ` · ${t.repeat}` : ''} </>}
          {t.due && <><Icon name="calendar" size={11} /> due {fmtDate(t.due)}</>}
        </span>
      </button>
      {actions}
    </li>
  )

  const Section = ({ title, items, empty, actions, count }) => (
    <section className="rem-section">
      <h3>{title} {count !== false && <small>{items.length}</small>}</h3>
      {items.length ? <ul>{items.map((t) => <Row key={t.id} t={t} actions={actions?.(t)} />)}</ul> : <p className="faint small pad">{empty}</p>}
    </section>
  )

  return (
    <div className="reminders">
      <header className="page-head"><h1>Reminders</h1><div className="grow" />
        <button className="btn primary" onClick={() => setModal({})}><Icon name="plus" size={15} /> New card</button></header>

      {perm === 'default' && (
        <div className="banner"><Icon name="bell" /> <span>Turn on browser notifications so reminders can alert you while the app is open in a tab.</span>
          <button className="btn primary small" onClick={enable}>Enable</button></div>
      )}
      {perm === 'denied' && <div className="banner warn">Notifications are blocked in your browser settings. You’ll still see in-app alerts.</div>}

      <Section title="Needs attention" items={attention} empty="You’re all caught up. 🎉"
        actions={(t) => (
          <div className="row-actions">
            {t.remind_at && t.reminder_fired && (<>
              <button className="btn small" onClick={() => snooze(t, 10 * 60000)}>+10m</button>
              <button className="btn small" onClick={() => snooze(t, 60 * 60000)}>+1h</button>
              <button className="btn small" onClick={() => snooze(t, 0)}>Tomorrow</button>
            </>)}
            {t.due && t.due < today && !t.reminder_fired && <button className="btn small" onClick={() => updateTask(t.id, { due: addDays(today, 1) })}>Due tomorrow</button>}
          </div>
        )} />
      <Section title="Upcoming reminders" items={upcoming} empty="No reminders scheduled. Add one from any card." />
      <Section title="Due in the next 7 days" items={dueSoon} empty="Nothing due this week." />
      {modal && <TaskModal task={modal} onClose={() => setModal(null)} />}
    </div>
  )
}
