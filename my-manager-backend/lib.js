// Small helpers shared by the routes

// Build a partial UPDATE from the allowed fields actually present in the body.
// `fields` maps body key -> optional transform.
function buildUpdate(body, fields) {
  const sets = []
  const values = []
  for (const [key, transform] of Object.entries(fields)) {
    if (body[key] === undefined) continue
    values.push(transform ? transform(body[key]) : body[key])
    sets.push(`${key} = $${values.length}`)
  }
  return { sets, values }
}

const str = (max) => (v) => String(v ?? '').slice(0, max)
const nullable = (fn) => (v) => (v === '' || v === null ? null : fn(v))
const isoOrNull = (v) => {
  if (v === '' || v == null) return null
  const d = new Date(v)
  if (Number.isNaN(d.getTime())) throw Object.assign(new Error('Invalid date'), { status: 400 })
  return d.toISOString()
}
const dateOrNull = (v) => {
  if (v === '' || v == null) return null
  if (!/^\d{4}-\d{2}-\d{2}/.test(String(v))) throw Object.assign(new Error('Invalid date'), { status: 400 })
  return String(v).slice(0, 10)
}

// Wrap async handlers so thrown errors reach the error middleware (Express 5 does this too,
// but we also want to translate our `status` errors).
function handle(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)
}

module.exports = { buildUpdate, str, nullable, isoOrNull, dateOrNull, handle }
