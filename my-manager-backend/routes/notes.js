const express = require('express')
const { pool } = require('../config/db')
const auth = require('../middleware/auth')
const { buildUpdate, str, handle } = require('../lib')

const router = express.Router()
router.use(auth)

const COLS = 'id, title, content, folder, pinned, created_at, updated_at'

router.get('/', handle(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${COLS} FROM notes WHERE user_id = $1 ORDER BY updated_at DESC`, [req.user.id])
  res.json(rows)
}))

router.post('/', handle(async (req, res) => {
  const { title, content, folder } = req.body
  const { rows } = await pool.query(
    `INSERT INTO notes (user_id, title, content, folder) VALUES ($1, $2, $3, $4) RETURNING ${COLS}`,
    [req.user.id, str(255)(title || 'Untitled') || 'Untitled', String(content ?? ''), str(255)(folder)]
  )
  res.status(201).json(rows[0])
}))

router.put('/:id', handle(async (req, res) => {
  const { sets, values } = buildUpdate(req.body, {
    title: (v) => str(255)(v).trim() || 'Untitled',
    content: (v) => String(v ?? ''),
    folder: str(255),
    pinned: Boolean,
  })
  if (!sets.length) return res.status(400).json({ message: 'Nothing to update' })
  values.push(req.params.id, req.user.id)
  const { rows } = await pool.query(
    `UPDATE notes SET ${sets.join(', ')}, updated_at = now()
     WHERE id = $${values.length - 1} AND user_id = $${values.length} RETURNING ${COLS}`, values)
  if (!rows[0]) return res.status(404).json({ message: 'Note not found' })
  res.json(rows[0])
}))

router.delete('/:id', handle(async (req, res) => {
  await pool.query('DELETE FROM notes WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id])
  res.json({ message: 'Note deleted' })
}))

module.exports = router
