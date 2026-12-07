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