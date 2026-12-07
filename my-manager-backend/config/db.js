// Postgres connection pool + schema bootstrap.
// Works with any Postgres host (Neon, Supabase, Render, local).
const { Pool } = require('pg')
require('dotenv').config()

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set. See .env.example')
  process.exit(1)
}

const useSsl = process.env.DATABASE_SSL !== 'false'

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: useSsl ? { rejectUnauthorized: false } : false,
  max: 10,
})

const DEFAULT_STAGES = ['To do', 'In progress', 'Review', 'Done']

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(100) NOT NULL UNIQUE,
  email VARCHAR(255) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notes (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL DEFAULT 'Untitled',
  content TEXT NOT NULL DEFAULT '',
  folder VARCHAR(255) NOT NULL DEFAULT '',
  pinned BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notes_user_idx ON notes(user_id);

CREATE TABLE IF NOT EXISTS boards (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  stages JSONB NOT NULL DEFAULT '["To do","In progress","Review","Done"]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS boards_user_idx ON boards(user_id);

CREATE TABLE IF NOT EXISTS tasks (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  board_id INT REFERENCES boards(id) ON DELETE CASCADE,
  note_id INT REFERENCES notes(id) ON DELETE SET NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  priority VARCHAR(20) NOT NULL DEFAULT 'medium',
  status VARCHAR(100) NOT NULL DEFAULT 'To do',
  position DOUBLE PRECISION NOT NULL DEFAULT 0,
  due DATE,
  remind_at TIMESTAMPTZ,
  repeat VARCHAR(20) NOT NULL DEFAULT 'none',
  reminder_fired BOOLEAN NOT NULL DEFAULT false,
  done BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tasks_user_idx ON tasks(user_id);
CREATE INDEX IF NOT EXISTS tasks_board_idx ON tasks(board_id);
`

async function initDB() {
  try {
    await pool.query(SCHEMA)
    console.log('Database ready')
  } catch (err) {
    console.error('Database initialisation failed:', err.message)
    process.exit(1)
  }
}

module.exports = { pool, initDB, DEFAULT_STAGES }
