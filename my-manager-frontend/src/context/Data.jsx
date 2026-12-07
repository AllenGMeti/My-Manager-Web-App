import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import * as api from '../services/api'
import { useToast } from './Toasts'

const DataCtx = createContext(null)
export const useData = () => useContext(DataCtx)

export function DataProvider({ children }) {
  const toast = useToast()
  const [notes, setNotes] = useState([])
  const [boards, setBoards] = useState([])
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const tasksRef = useRef(tasks)
  tasksRef.current = tasks

  const fail = useCallback((err) => toast(api.errorMessage(err), { kind: 'error' }), [toast])

  useEffect(() => {
    Promise.all([api.getNotes(), api.getBoards(), api.getTasks()])
      .then(([n, b, t]) => { setNotes(n.data); setBoards(b.data); setTasks(t.data) })
      .catch(fail)
      .finally(() => setLoading(false))
  }, [fail])

  /* ---------- notes ---------- */
  const createNote = useCallback(async (data = {}) => {
    try {
      const { data: note } = await api.createNote({ title: 'Untitled', content: '', ...data })
      setNotes((n) => [note, ...n])
      return note
    } catch (e) { fail(e) }
  }, [fail])

  // Local-only update: used on every keystroke
  const patchNoteLocal = useCallback((id, patch) => {
    setNotes((n) => n.map((x) => (x.id === id ? { ...x, ...patch } : x)))
  }, [])

  // Persist to the server; only take back updated_at so we never clobber the editor
  const saveNote = useCallback(async (id, patch) => {
    try {
      const { data } = await api.updateNote(id, patch)
      setNotes((n) => n.map((x) => (x.id === id ? { ...x, updated_at: data.updated_at } : x)))
      return true
    } catch (e) { fail(e); return false }
  }, [fail])

  const removeNote = useCallback(async (id) => {
    try {
      await api.deleteNote(id)
      setNotes((n) => n.filter((x) => x.id !== id))
      setTasks((t) => t.map((x) => (x.note_id === id ? { ...x, note_id: null } : x)))
    } catch (e) { fail(e) }
  }, [fail])

  /* ---------- tasks ---------- */
  const createTask = useCallback(async (data) => {
    try {
      const { data: task } = await api.createTask(data)
      setTasks((t) => [...t, task])
      return task
    } catch (e) { fail(e) }
  }, [fail])

  // Optimistic: update UI first, roll back if the server refuses
  const updateTask = useCallback(async (id, patch) => {
    const before = tasksRef.current.find((t) => t.id === id)
    setTasks((t) => t.map((x) => (x.id === id ? { ...x, ...patch } : x)))
    try {
      const { data } = await api.updateTask(id, patch)
      setTasks((t) => t.map((x) => (x.id === id ? data : x)))
    } catch (e) {
      if (before) setTasks((t) => t.map((x) => (x.id === id ? before : x)))
      fail(e)
    }
  }, [fail])

  const removeTask = useCallback(async (id) => {
    const before = tasksRef.current
    setTasks((t) => t.filter((x) => x.id !== id))
    try { await api.deleteTask(id) } catch (e) { setTasks(before); fail(e) }
  }, [fail])

  /* ---------- boards ---------- */
  const createBoard = useCallback(async (data) => {
    try {
      const { data: board } = await api.createBoard(data)
      setBoards((b) => [...b, board])
      return board
    } catch (e) { fail(e) }
  }, [fail])

  const updateBoard = useCallback(async (id, data) => {
    try {
      const { data: board } = await api.updateBoard(id, data)
      setBoards((b) => b.map((x) => (x.id === id ? board : x)))
      const { data: t } = await api.getTasks() // stages may have moved cards
      setTasks(t)
      return board
    } catch (e) { fail(e) }
  }, [fail])

  const removeBoard = useCallback(async (id) => {
    try {
      await api.deleteBoard(id)
      setBoards((b) => b.filter((x) => x.id !== id))
      setTasks((t) => t.filter((x) => x.board_id !== id))
      return true
    } catch (e) { fail(e) }
  }, [fail])

  const value = useMemo(() => ({
    notes, boards, tasks, loading,
    createNote, patchNoteLocal, saveNote, removeNote,
    createTask, updateTask, removeTask,
    createBoard, updateBoard, removeBoard,
  }), [notes, boards, tasks, loading, createNote, patchNoteLocal, saveNote, removeNote,
    createTask, updateTask, removeTask, createBoard, updateBoard, removeBoard])

  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>
}

// Completing a card moves it to its board's last stage; reopening moves it to the first
export function useToggleDone() {
  const { boards, updateTask } = useData()
  return useCallback((task) => {
    const stages = boards.find((b) => b.id === task.board_id)?.stages
    if (task.done) updateTask(task.id, { done: false, ...(stages ? { status: stages[0] } : {}) })
    else updateTask(task.id, { done: true, ...(stages ? { status: stages[stages.length - 1] } : {}) })
  }, [boards, updateTask])
}
