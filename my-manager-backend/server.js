const express = require('express')
const cors = require('cors')
require('dotenv').config()

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set. See .env.example')
  process.exit(1)
}

const { initDB } = require('./config/db')
const app = express()

// Allowed frontend origins (comma-separated in CLIENT_ORIGIN)
const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',').map((s) => s.trim()).filter(Boolean)
app.use(cors({ origin: origins, credentials: true }))

app.set('trust proxy', 1) // behind Render's proxy: correct client IPs for rate limiting
app.use(express.json({ limit: '2mb' }))

app.use('/api/auth', require('./routes/auth'))
app.use('/api/notes', require('./routes/notes'))
app.use('/api/boards', require('./routes/boards'))
app.use('/api/tasks', require('./routes/tasks'))

app.get('/', (req, res) => res.json({ message: 'My Manager API is running' }))

// Central error handler: never leak internals to the client
app.use((err, req, res, next) => {
  if (err.status) return res.status(err.status).json({ message: err.message })
  if (err.code === '22P02') return res.status(400).json({ message: 'Invalid input' })
  console.error(err)
  res.status(500).json({ message: 'Server error' })
})

const PORT = process.env.PORT || 5000
initDB().then(() => app.listen(PORT, () => console.log(`Server running on port ${PORT}`)))
