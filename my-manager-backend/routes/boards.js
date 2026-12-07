const express = require('express')
const { pool, DEFAULT_STAGES } = require('../config/db')
const auth = require('../middleware/auth')
const { str, handle } = require('../lib')

const router = express.Router()
router.use(auth)

function cleanStages(stages) {
  if (!Array.isArray(stages)) return null
  const out = [...new Set(stages.map((s) => str(100)(s).trim()).filter(Boolean))]
  return out.length >= 2 && out.length <= 12 ? out : null
}

router.get('/', handle(async (req, res) => {
  let { rows } = await pool.query('SELECT * FROM boards WHERE user_id = $1 ORDER BY id', [req.user.id])
  if (!rows.length) {
    ;({ rows } = await pool.query(
      'INSERT INTO boards (user_id, name, stages) VALUES ($1, $2, $3) RETURNING *',
      [req.user.id, 'My workflow', JSON.stringify(DEFAULT_STAGES)]))
  }
  res.json(rows)
}))

router.post('/', handle(async (req, res) => {
  const name = str(100)(req.body.name).trim()
  if (!name) return res.status(400).json({ message: 'Name is required' })
  const stages = cleanStages(req.body.stages) || DEFAULT_STAGES
  const { rows } = await pool.query(
    'INSERT INTO boards (user_id, name, stages) VALUES ($1, $2, $3) RETURNING *',
    [req.user.id, name, JSON.stringify(stages)])
  res.status(201).json(rows[0])
}))

// Rename a board and/or change its stages. Tasks in a removed/renamed stage are moved
// to the stage named in `renames` ({ "Old": "New" }) or else to the first stage.
router.put('/:id', handle(async (req, res) => {
  const { rows: found } = await pool.query('SELECT * FROM boards WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id])
  const board = found[0]
  if (!board) return res.status(404).json({ message: 'Board not found' })

  const name = req.body.name !== undefined ? str(100)(req.body.name).trim() || board.name : board.name
  let stages = board.stages
  if (req.body.stages !== undefined) {
    stages = cleanStages(req.body.stages)
    if (!stages) return res.status(400).json({ message: 'A board needs 2 to 12 distinct stages' })
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const renames = req.body.renames || {}
    for (const [from, to] of Object.entries(renames)) {
      if (stages.includes(to)) {
        await client.query('UPDATE tasks SET status = $1 WHERE board_id = $2 AND user_id = $3 AND status = $4',
          [to, board.id, req.user.id, from])
      }
    }
    await client.query(
      'UPDATE tasks SET status = $1 WHERE board_id = $2 AND user_id = $3 AND NOT (status = ANY($4::text[]))',
      [stages[0], board.id, req.user.id, stages])
    await client.query('UPDATE tasks SET done = (status = $1) WHERE board_id = $2 AND user_id = $3',
      [stages[stages.length - 1], board.id, req.user.id])
    const { rows } = await client.query(
      'UPDATE boards SET name = $1, stages = $2 WHERE id = $3 RETURNING *',
      [name, JSON.stringify(stages), board.id])
    await client.query('COMMIT')
    res.json(rows[0])
  } catch (e) {
    await client.query('ROLLBACK')
    throw e
  } finally {
    client.release()
  }
}))

router.delete('/:id', handle(async (req, res) => {
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM boards WHERE user_id = $1', [req.user.id])
  if (rows[0].n <= 1) return res.status(400).json({ message: 'You need at least one board' })
  await pool.query('DELETE FROM boards WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id])
  res.json({ message: 'Board deleted' })
}))

module.exports = router
