const express = require('express')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const rateLimit = require('express-rate-limit')
const { pool, DEFAULT_STAGES } = require('../config/db')
const auth = require('../middleware/auth')
const { handle } = require('../lib')

const router = express.Router()

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts, try again later' },
})

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function sign(user) {
  return jwt.sign({ id: user.id, username: user.username }, process.env.JWT_SECRET, { expiresIn: '7d' })
}

router.post('/register', limiter, handle(async (req, res) => {
  const username = String(req.body.username || '').trim()
  const email = String(req.body.email || '').trim().toLowerCase()
  const password = String(req.body.password || '')

  if (!username || !email || !password) return res.status(400).json({ message: 'All fields are required' })
  if (!EMAIL_RE.test(email)) return res.status(400).json({ message: 'Enter a valid email address' })
  if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' })

  const exists = await pool.query('SELECT 1 FROM users WHERE email = $1 OR username = $2', [email, username])
  if (exists.rowCount > 0) return res.status(400).json({ message: 'Email or username already in use' })

  const hash = await bcrypt.hash(password, 10)
  const { rows } = await pool.query(
    'INSERT INTO users (username, email, password) VALUES ($1, $2, $3) RETURNING id, username',
    [username, email, hash]
  )
  const user = rows[0]
  // Starter workspace: a default board and a welcome note
  await pool.query('INSERT INTO boards (user_id, name, stages) VALUES ($1, $2, $3)', [
    user.id, 'My workflow', JSON.stringify(DEFAULT_STAGES),
  ])
  await pool.query('INSERT INTO notes (user_id, title, content) VALUES ($1, $2, $3)', [
    user.id,
    'Welcome',
    '# Welcome 👋\n\nThis is your notes space. Write in **markdown**, link notes with [[wikilinks]], and tag with #ideas.\n\n- [ ] Try creating a new note with `Alt+N`\n- [ ] Jump anywhere with `Ctrl+P` (or `Ctrl+K`)\n- [ ] Add a task with a reminder on the Workflow page\n',
  ])
  res.status(201).json({ token: sign(user), username: user.username })
}))

router.post('/login', limiter, handle(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase()
  const password = String(req.body.password || '')
  if (!email || !password) return res.status(400).json({ message: 'All fields are required' })

  const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email])
  const user = rows[0]
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(400).json({ message: 'Invalid credentials' })
  }
  res.json({ token: sign(user), username: user.username })
}))

router.get('/me', auth, handle(async (req, res) => {
  res.json({ id: req.user.id, username: req.user.username })
}))

module.exports = router
