const KEY = 'campusvoice.submissions.v1'
const THEME_KEY = 'campusvoice.theme'

export function loadSubmissions() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveSubmissions(items) {
  localStorage.setItem(KEY, JSON.stringify(items))
}

export function loadTheme() {
  return localStorage.getItem(THEME_KEY) || 'light'
}

export function saveTheme(theme) {
  localStorage.setItem(THEME_KEY, theme)
}
