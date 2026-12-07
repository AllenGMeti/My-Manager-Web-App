export const pad = (n) => String(n).padStart(2, '0')

// ISO string -> value for <input type="datetime-local"> in local time
export function toLocalInput(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null)

export function todayStr(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return todayStr(new Date(y, m - 1, d + n))
}

export function fmtDate(dateStr) {
  if (!dateStr) return ''
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function fmtDateTime(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

// Next occurrence of a repeating reminder strictly after `after`
export function nextOccurrence(iso, repeat, after = new Date()) {
  const d = new Date(iso)
  let guard = 0
  while (d <= after && guard++ < 1000) {
    if (repeat === 'daily') d.setDate(d.getDate() + 1)
    else if (repeat === 'weekly') d.setDate(d.getDate() + 7)
    else if (repeat === 'monthly') d.setMonth(d.getMonth() + 1)
    else break
  }
  return d.toISOString()
}

export function relativeTime(iso) {
  const diff = new Date(iso).getTime() - Date.now()
  const abs = Math.abs(diff)
  const mins = Math.round(abs / 60000)
  let s
  if (mins < 1) s = 'now'
  else if (mins < 60) s = `${mins}m`
  else if (mins < 60 * 24) s = `${Math.round(mins / 60)}h`
  else s = `${Math.round(mins / 1440)}d`
  if (s === 'now') return 'now'
  return diff < 0 ? `${s} ago` : `in ${s}`
}
