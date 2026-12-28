const USERS_KEY = 'campusvoice.users.v1'
const SESSION_KEY = 'campusvoice.session.v1'

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function write(key, value) {
  localStorage.setItem(key, JSON.stringify(value))
}

export function getUsers() {
  return read(USERS_KEY, [])
}

export function getSession() {
  return read(SESSION_KEY, null)
}

export function saveSession(user) {
  const session = { email: user.email, name: user.name }
  write(SESSION_KEY, session)
  return session
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY)
}

export function signUp({ name, email, password }) {
  const users = getUsers()
  const normalized = email.trim().toLowerCase()
  if (!name.trim()) throw new Error('Please enter your name.')
  if (!normalized) throw new Error('Please enter your email.')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) throw new Error('Please enter a valid email.')
  if (!password || password.length < 4) throw new Error('Password must be at least 4 characters.')
  if (users.some((u) => u.email === normalized)) throw new Error('An account with this email already exists.')

  const user = { name: name.trim(), email: normalized, password }
  users.push(user)
  write(USERS_KEY, users)
  return saveSession(user)
}

export function login({ email, password }) {
  const users = getUsers()
  const normalized = email.trim().toLowerCase()
  const user = users.find((u) => u.email === normalized && u.password === password)
  if (!user) throw new Error('Invalid email or password.')
  return saveSession(user)
}
