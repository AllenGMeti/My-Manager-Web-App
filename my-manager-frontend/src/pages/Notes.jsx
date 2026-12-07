import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useData } from '../context/Data'
import { useToast } from '../context/Toasts'
import { backlinksFor, extractTags, norm, snippet } from '../lib/markdown'
import { fmtDateTime } from '../lib/dates'
import Editor from '../components/Editor'
import Preview from '../components/Preview'
import Icon from '../components/Icon'

export default function Notes() {
  const { id } = useParams()
  const nav = useNavigate()
  const toast = useToast()
  const { notes, loading, createNote, patchNoteLocal, saveNote, removeNote } = useData()
  const [filter, setFilter] = useState('')
  const [tagFilter, setTagFilter] = useState(null)
  const [mode, setMode] = useState(() => localStorage.getItem('editorMode') || 'edit')
  const [saveState, setSaveState] = useState('saved')
  const [listOpen, setListOpen] = useState(false)
  const [collapsed, setCollapsed] = useState({})

  const note = notes.find((n) => String(n.id) === id)

  /* ---- debounced autosave ---- */
  const pending = useRef({ id: null, patch: {}, timer: null })
  const flush = useCallback(async () => {
    const p = pending.current
    clearTimeout(p.timer)
    if (!p.id || !Object.keys(p.patch).length) return
    const { id: nid, patch } = p
    p.patch = {}
    setSaveState('saving')
    const ok = await saveNote(nid, patch)
    setSaveState(ok ? 'saved' : 'error')
  }, [saveNote])

  const edit = useCallback((nid, patch) => {
    const p = pending.current
    if (p.id !== nid) { flush(); p.id = nid }
    p.patch = { ...p.patch, ...patch }
    patchNoteLocal(nid, patch)
    setSaveState('dirty')
    clearTimeout(p.timer)
    p.timer = setTimeout(flush, 800)
  }, [flush, patchNoteLocal])

  // Save when leaving a note / the page, or closing the tab
  useEffect(() => () => { flush() }, [id, flush])
  useEffect(() => {
    const warn = (e) => { if (pending.current.timer && Object.keys(pending.current.patch).length) e.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])

  useEffect(() => { try { localStorage.setItem('editorMode', mode) } catch { /* ignore */ } }, [mode])

  // Alt+N creates a note
  const newNote = useCallback(async (data) => {
    const n = await createNote(data)
    if (n) { nav(`/notes/${n.id}`); setListOpen(false) }
  }, [createNote, nav])
  useEffect(() => {
    const onKey = (e) => { if (e.altKey && e.key.toLowerCase() === 'n') { e.preventDefault(); newNote({}) } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [newNote])

  // Open the most recent note if none is selected
  useEffect(() => {
    if (!loading && !id && notes.length) nav(`/notes/${notes[0].id}`, { replace: true })
  }, [loading, id, notes, nav])

  /* ---- derived ---- */
  const allTags = useMemo(() => {
    const counts = {}
    notes.forEach((n) => extractTags(n.content).forEach((t) => { counts[t] = (counts[t] || 0) + 1 }))
    return Object.entries(counts).sort((a, b) => b[1] - a[1])
  }, [notes])

  const visible = useMemo(() => {
    const q = filter.trim().toLowerCase()
    return notes.filter((n) => {
      if (tagFilter && !extractTags(n.content).includes(tagFilter)) return false
      if (!q) return true
      return n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q) || n.folder.toLowerCase().includes(q)
    })
  }, [notes, filter, tagFilter])

  const groups = useMemo(() => {
    const g = {}
    visible.forEach((n) => { (g[n.folder || ''] ||= []).push(n) })
    const pinned = visible.filter((n) => n.pinned)
    const folders = Object.keys(g).sort((a, b) => (a === '' ? -1 : b === '' ? 1 : a.localeCompare(b)))
    return { g, pinned, folders }
  }, [visible])

  const backlinks = useMemo(() => (note ? backlinksFor(note, notes) : []), [note, notes])
  const folderNames = useMemo(() => [...new Set(notes.map((n) => n.folder).filter(Boolean))], [notes])

  async function openByTitle(title) {
    const existing = notes.find((n) => norm(n.title) === norm(title))
    if (existing) return nav(`/notes/${existing.id}`)
    await flush()
    newNote({ title, folder: note?.folder || '' })
  }

  async function onDelete() {
    if (!note || !confirm(`Delete “${note.title}”? This can’t be undone.`)) return
    pending.current.patch = {}
    clearTimeout(pending.current.timer)
    const next = notes.find((n) => n.id !== note.id)
    await removeNote(note.id)
    nav(next ? `/notes/${next.id}` : '/notes')
    toast('Note deleted')
  }

  const renderItem = (n) => (
    <li key={n.id} className={String(n.id) === id ? 'active' : ''}>
      <button onClick={() => { nav(`/notes/${n.id}`); setListOpen(false) }}>
        {n.pinned && <Icon name="pin" size={12} />}
        <span className="grow ellipsis">{n.title}</span>
        {filter && <small className="faint ellipsis">{snippet(n.content, filter, 40)}</small>}
      </button>
    </li>
  )

  if (loading) return <div className="center faint">Loading…</div>

  return (
    <div className={`notes-page ${listOpen ? 'list-open' : ''}`}>
      <aside className="note-list">
        <div className="note-list-head">
          <div className="search">
            <Icon name="search" size={15} />
            <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search notes" />
          </div>
          <button className="btn icon primary" onClick={() => newNote({})} title="New note (Alt+N)" aria-label="New note"><Icon name="plus" /></button>
        </div>

        {tagFilter && (
          <div className="active-filter">
            <span className="tag">#{tagFilter}</span>
            <button className="btn ghost small" onClick={() => setTagFilter(null)}>Clear</button>
          </div>
        )}

        <div className="note-tree">
          {!!groups.pinned.length && (<><div className="tree-label">Pinned</div><ul>{groups.pinned.map(renderItem)}</ul></>)}
          {groups.folders.map((f) => (
            <div key={f || '__root'}>
              {f && (
                <button className="tree-label folder" onClick={() => setCollapsed((c) => ({ ...c, [f]: !c[f] }))}>
                  <span style={{ transform: collapsed[f] ? 'none' : 'rotate(90deg)', display: 'inline-flex' }}><Icon name="chevron" size={12} /></span>
                  {f} <span className="faint">{groups.g[f].length}</span>
                </button>
              )}
              {!collapsed[f] && <ul>{groups.g[f].map(renderItem)}</ul>}
            </div>
          ))}
          {!visible.length && <p className="faint pad">{notes.length ? 'No matches.' : 'No notes yet. Press Alt+N to create one.'}</p>}
        </div>

        {!!allTags.length && (
          <div className="tag-cloud">
            {allTags.slice(0, 20).map(([t, c]) => (
              <button key={t} className={`tag ${tagFilter === t ? 'on' : ''}`} onClick={() => setTagFilter(tagFilter === t ? null : t)}>#{t} <small>{c}</small></button>
            ))}
          </div>
        )}
      </aside>

      <section className="editor-pane">
        {!note ? (
          <div className="empty">
            <h2>No note open</h2>
            <p className="faint">Create a note, or press <kbd>Ctrl</kbd>+<kbd>P</kbd> to jump to one.</p>
            <button className="btn primary" onClick={() => newNote({})}>New note</button>
          </div>
        ) : (
          <>
            <header className="editor-head">
              <button className="btn icon ghost list-toggle" onClick={() => setListOpen((o) => !o)} aria-label="Toggle note list"><Icon name="menu" /></button>
              <input className="title-input" value={note.title} key={`t${note.id}`}
                onChange={(e) => edit(note.id, { title: e.target.value })}
                onBlur={() => { if (!note.title.trim()) edit(note.id, { title: 'Untitled' }) }}
                placeholder="Untitled" />
              <div className="seg" role="tablist" aria-label="Editor mode">
                {[['edit', 'code', 'Edit'], ['split', 'split', 'Split'], ['preview', 'eye', 'Preview']].map(([m, ic, label]) => (
                  <button key={m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)} title={label} aria-label={label}><Icon name={ic} size={15} /></button>
                ))}
              </div>
              <button className={`btn icon ghost ${note.pinned ? 'on' : ''}`} onClick={() => edit(note.id, { pinned: !note.pinned })} title={note.pinned ? 'Unpin' : 'Pin'} aria-label="Pin note"><Icon name="pin" /></button>
              <button className="btn icon ghost danger" onClick={onDelete} title="Delete note" aria-label="Delete note"><Icon name="trash" /></button>
            </header>

            <div className="meta-row">
              <label className="folder-input"><Icon name="folder" size={14} />
                <input list="folders" value={note.folder} onChange={(e) => edit(note.id, { folder: e.target.value })} placeholder="No folder" />
                <datalist id="folders">{folderNames.map((f) => <option key={f} value={f} />)}</datalist>
              </label>
              <span className="faint small">
                {saveState === 'saving' ? 'Saving…' : saveState === 'dirty' ? 'Unsaved changes' : saveState === 'error' ? 'Save failed — retrying on next edit' : `Saved · ${fmtDateTime(note.updated_at)}`}
              </span>
              <span className="faint small">{note.content.trim() ? note.content.trim().split(/\s+/).length : 0} words</span>
            </div>

            <div className={`editor-body mode-${mode}`}>
              {mode !== 'preview' && (
                <div className="cm-wrap">
                  <Editor key={note.id} value={note.content} autoFocus={false}
                    titles={notes.map((n) => n.title)}
                    onChange={(v) => edit(note.id, { content: v })} />
                </div>
              )}
              {mode !== 'edit' && (
                <div className="preview-wrap">
                  <Preview content={note.content} notes={notes} onOpenNote={openByTitle} onTag={(t) => { setTagFilter(t); setListOpen(true) }} />
                </div>
              )}
            </div>

            <footer className="backlinks">
              <div className="tree-label"><Icon name="link" size={13} /> Backlinks <span className="faint">{backlinks.length}</span></div>
              {backlinks.length ? (
                <ul>{backlinks.map((b) => (
                  <li key={b.id}><button onClick={() => nav(`/notes/${b.id}`)}>{b.title}</button></li>
                ))}</ul>
              ) : <p className="faint small">No other notes link here. Use <code>[[{note.title}]]</code> from another note.</p>}
            </footer>
          </>
        )}
      </section>
    </div>
  )
}
