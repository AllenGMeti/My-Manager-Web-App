import axios from 'axios'

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
})

// Attach the JWT to every request
API.interceptors.request.use((req) => {
  const token = localStorage.getItem('token')
  if (token) req.headers.Authorization = `Bearer ${token}`
  return req
})

// A rejected token means the session is over: clear it and go to login
API.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401 && localStorage.getItem('token')) {
      localStorage.removeItem('token')
      localStorage.removeItem('username')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export const errorMessage = (err) => err?.response?.data?.message || err?.message || 'Something went wrong'

export const register = (data) => API.post('/auth/register', data)
export const login = (data) => API.post('/auth/login', data)

export const getNotes = () => API.get('/notes')
export const createNote = (data) => API.post('/notes', data)
export const updateNote = (id, data) => API.put(`/notes/${id}`, data)
export const deleteNote = (id) => API.delete(`/notes/${id}`)

export const getBoards = () => API.get('/boards')
export const createBoard = (data) => API.post('/boards', data)
export const updateBoard = (id, data) => API.put(`/boards/${id}`, data)
export const deleteBoard = (id) => API.delete(`/boards/${id}`)

export const getTasks = () => API.get('/tasks')
export const createTask = (data) => API.post('/tasks', data)
export const updateTask = (id, data) => API.put(`/tasks/${id}`, data)
export const deleteTask = (id) => API.delete(`/tasks/${id}`)
