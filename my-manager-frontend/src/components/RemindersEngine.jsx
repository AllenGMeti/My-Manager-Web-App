import { useEffect, useRef } from 'react'
import { useData } from '../context/Data'
import { useToast } from '../context/Toasts'
import { nextOccurrence } from '../lib/dates'

// Mounted once while logged in. Every 15s (and when the tab regains focus) it fires any
// reminder whose time has passed: browser notification + in-app toast, then either
// advances a repeating reminder or marks a one-off as fired.
export default function RemindersEngine() {
  const { tasks, updateTask, loading } = useData()
  const toast = useToast()
  const tasksRef = useRef(tasks)
  tasksRef.current = tasks
  const inFlight = useRef(new Set())

  useEffect(() => {
    if (loading) return
    function check() {
      const now = new Date()
      const due = tasksRef.current.filter((t) =>
        t.remind_at && !t.reminder_fired && !t.done && new Date(t.remind_at) <= now && !inFlight.current.has(t.id))
      if (!due.length) return

      due.forEach((t) => {
        inFlight.current.add(t.id)
        const patch = t.repeat !== 'none'
          ? { remind_at: nextOccurrence(t.remind_at, t.repeat, now), reminder_fired: false }
          : { reminder_fired: true }
        updateTask(t.id, patch).finally(() => inFlight.current.delete(t.id))
      })

      if (due.length === 1) toast(`⏰ ${due[0].title}`, { duration: 12000, kind: 'reminder' })
      else toast(`⏰ ${due.length} reminders: ${due.map((t) => t.title).slice(0, 3).join(', ')}${due.length > 3 ? '…' : ''}`, { duration: 12000, kind: 'reminder' })

      if ('Notification' in window && Notification.permission === 'granted') {
        due.slice(0, 5).forEach((t) => {
          try { new Notification('Reminder', { body: t.title, tag: `task-${t.id}` }) } catch { /* ignore */ }
        })
      }
    }
    check()
    const id = setInterval(check, 15000)
    const onVis = () => document.visibilityState === 'visible' && check()
    document.addEventListener('visibilitychange', onVis)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVis) }
  }, [loading, updateTask, toast])

  return null
}
