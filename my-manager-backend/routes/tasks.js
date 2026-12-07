const express = require('express')
const { pool } = require('../config/db')
const auth = require('../middleware/auth')
const { buildUpdate, str, nullable, isoOrNull, dateOrNull, handle } = require('../lib')

const router = express.Router()
router.use(auth)

const PRIORITIES = ['low', 'medium', 'high']
const REPEATS = ['none', 'daily', 'weekly', 'monthly']
const COLS = 'id, board_id, note_id, title, description, priority, status, position, due, remind_at, repeat, reminder_fired, done, created_at, updated_at'

const FIELDS = {
  title: (v) => str(255)(v).trim(),
  description: str(5000),
  priority: (v) => (PRIORITIES.includes(v) ? v : 'medium'),
  status: str(100),
  position: Number,
  due: dateOrNull,
  remind_at: isoOrNull,
  repeat: (v) => (REPEATS.includes(v) ? v : 'none'),
  reminder_fired: Boolean,
  done: Boolean,
  board_id: nullable(Number),
  note_id: nullable(Number),
}

// Confirms a referenced board/note belongs to the caller
async function ownsRefs(userId, body) {
  if (body.board_id) {
    const r = await pool.query('SELECT 1 FROM boards WHERE id = $1 AND user_id = $2', [body.board_id, userId])
    if (!r.rowCount) return false
  }
  if (body.note_id) {
    const r = await pool.query('SELECT 1 FROM notes WHERE id = $1 AND user_id = $2', [body.note_id, userId])
    if (!r.rowCount) return false
  }
  return true
}

router.get('/', handle(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${COLS} FROM tasks WHERE user_id = $1 ORDER BY position, id`, [req.user.id])
  // pg returns DATE as a JS Date; send plain YYYY-MM-DD
  res.json(rows.map(fixDue))
}))

function fixDue(t) {
  if (t.due instanceof Date) {
    const y = t.due.getFullYear(), m = String(t.due.getMonth() + 1).padStart(2, '0'), d = String(t.due.getDate()).padStart(2, '0')
    return { ...t, due: `${y}-${m}-${d}` }
  }
  return t
}

router.post('/', handle(async (req, res) => {
  const b = req.body
  if (!b.title || !String(b.title).trim()) return res.status(400).json({ message: 'Title is required' })
  if (!(await ownsRefs(req.user.id, b))) return res.status(400).json({ message: 'Invalid board or note' })

  // Put new cards at the bottom of their column
  const { rows: pos } = await pool.query(
    'SELECT COALESCE(MAX(position), 0) + 1 AS p FROM tasks WHERE user_id = $1', [req.user.id])
  const body = { position: pos[0].p, ...b }
  const cols = [], vals = []
  for (const [k, fn] of Object.entries(FIELDS)) {
    if (body[k] === undefined) continue
    cols.push(k); vals.push(fn(body[k]))
  }
  const ph = vals.map((_, i) => `$${i + 2}`).join(', ')
  const { rows } = await pool.query(
    `INSERT INTO tasks (user_id, ${cols.join(', ')}) VALUES ($1, ${ph}) RETURNING ${COLS}`,
    [req.user.id, ...vals])
  res.status(201).json(fixDue(rows[0]))
}))

router.put('/:id', handle(async (req, res) => {
  if (!(await ownsRefs(req.user.id, req.body))) return res.status(400).json({ message: 'Invalid board or note' })
  const { sets, values } = buildUpdate(req.body, FIELDS)
  if (!sets.length) return res.status(400).json({ message: 'Nothing to update' })
  values.push(req.params.id, req.user.id)
  const { rows } = await pool.query(
    `UPDATE tasks SET ${sets.join(', ')}, updated_at = now()
     WHERE id = $${values.length - 1} AND user_id = $${values.length} RETURNING ${COLS}`, values)
  if (!rows[0]) return res.status(404).json({ message: 'Task not found' })
  res.json(fixDue(rows[0]))
}))

router.delete('/:id', handle(async (req, res) => {
  await pool.query('DELETE FROM tasks WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id])
  res.json({ message: 'Task deleted' })
}))

module.exports = router
