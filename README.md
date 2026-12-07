# My Manager

Notes, workflow boards and reminders in one app.

- **Notes**: markdown editor (CodeMirror) with Edit / Split / Preview, `[[wikilinks]]` with autocomplete, backlinks, `#tags`, folders, pinning, search, autosave, and a quick switcher (`Ctrl/Cmd+P` or `Ctrl/Cmd+K`). `Alt+N` creates a note.
- **Workflow**: drag-and-drop kanban boards with custom stages (the last stage counts as "done"), multiple boards, priorities, due dates, and cards that link to notes.
- **Reminders**: per-card reminder time with daily/weekly/monthly repeat, browser notifications + in-app alerts, snooze, and an overview page (needs attention / upcoming / due this week).

Reminders fire while the app is open in a browser tab (a background tab is fine). They are not push notifications; nothing fires if every tab is closed.

## Stack

React 19 + Vite (frontend, Vercel) · Express 5 + Postgres (backend, Render) · JWT auth.

## Run locally

```bash
# 1. backend
cd my-manager-backend
cp .env.example .env        # fill in DATABASE_URL and JWT_SECRET
npm install
npm run dev                 # http://localhost:5000

# 2. frontend
cd ../my-manager-frontend
npm install
npm run dev                 # http://localhost:5173
```

For a local Postgres without TLS set `DATABASE_SSL=false`. Tables are created automatically on start.

## Moving off Railway (free Postgres)

The backend now uses **Postgres** instead of MySQL, so any free Postgres host works. Neon is a good fit (free tier does not expire):

1. Create a project at [neon.tech](https://neon.tech) and copy the connection string.
2. On Render → your backend service → Environment, set:
   - `DATABASE_URL` = the Neon connection string
   - `JWT_SECRET` = a new long random string (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`)
   - `CLIENT_ORIGIN` = `https://my-manager-alpha.vercel.app` (comma-separate extra origins)
   - remove the old `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`
3. Redeploy. The schema is created on first boot.
4. On Vercel, optionally set `VITE_API_URL` to your Render URL + `/api` (it is read at build time).

Accounts from the old MySQL database are not carried over; register again.

## API

| Route | |
|---|---|
| `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` | auth (rate limited) |
| `GET/POST /api/notes`, `PUT/DELETE /api/notes/:id` | notes |
| `GET/POST /api/boards`, `PUT/DELETE /api/boards/:id` | boards and stages |
| `GET/POST /api/tasks`, `PUT/DELETE /api/tasks/:id` | cards (status, position, due, remind_at, repeat, note_id) |

All routes except register/login need `Authorization: Bearer <token>`.
