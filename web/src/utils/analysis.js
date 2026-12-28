const POSITIVE = [
  'good', 'great', 'excellent', 'amazing', 'helpful', 'supportive', 'clean', 'cleaned', 'improved',
  'love', 'nice', 'quickly', 'appreciate', 'working', 'resolved', 'better', 'safe', 'friendly'
]

const NEGATIVE = [
  'bad', 'poor', 'dirty', 'slow', 'broken', 'issue', 'issues', 'problem', 'problems', 'disconnecting',
  'not', 'no', 'late', 'delay', 'confusing', 'noise', 'leak', 'smell', 'unsafe', 'worst', 'hard', 'long'
]

const URGENT_WORDS = ['urgent', 'immediately', 'unsafe', 'broken', 'leak', 'electric', 'harassment', 'no water', 'emergency']

const STOP = new Set([
  'the','a','an','and','or','but','to','for','of','in','on','at','is','are','was','were','it','this','that','my','our','we',
  'i','me','they','their','there','has','have','had','not','no','very','too','some','during','after','before','with','be',
  'from','up','down','so','do','did','does','please','today','week','still'
])

export function analyzeFeedback(text, category = 'Other', urgentChecked = false) {
  const lower = ` ${String(text || '').toLowerCase()} `
  let score = 0
  POSITIVE.forEach((w) => { if (lower.includes(` ${w} `) || lower.includes(w)) score += 1 })
  NEGATIVE.forEach((w) => { if (lower.includes(` ${w} `) || lower.includes(w)) score -= 1 })

  let sentiment = 'neutral'
  if (score >= 1) sentiment = 'positive'
  if (score <= -1) sentiment = 'negative'

  const urgentByText = URGENT_WORDS.some((w) => lower.includes(w))
  const urgent = Boolean(urgentChecked || urgentByText)

  const keywords = extractKeywords(text, category)
  return { sentiment, urgent, keywords }
}

export function extractKeywords(text, category = '') {
  const counts = new Map()
  const words = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w))

  for (const w of words) counts.set(w, (counts.get(w) || 0) + 1)

  const catWord = String(category).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)[0]
  if (catWord && !counts.has(catWord)) counts.set(catWord, 1)

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 4)
    .map(([w]) => w)
}

export function sentimentBadge(sentiment) {
  if (sentiment === 'positive') return { label: 'Positive', tone: 'pos' }
  if (sentiment === 'negative') return { label: 'Negative', tone: 'neg' }
  return { label: 'Neutral', tone: 'neu' }
}

export function formatDate(iso) {
  try {
    const d = new Date(iso)
    return d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  } catch {
    return iso
  }
}

export function withinRange(iso, range) {
  const now = new Date('2026-12-28T23:59:59.000Z') // fixed for stable demo; keeps sample data visible
  const d = new Date(iso)
  const ms = now - d
  const day = 24 * 60 * 60 * 1000
  if (range === 'today') return d.toDateString() === now.toDateString()
  if (range === '7d') return ms >= 0 && ms <= 7 * day
  if (range === '30d') return ms >= 0 && ms <= 30 * day
  return true
}

export function topKeywords(items, limit = 8) {
  const counts = new Map()
  for (const item of items) {
    for (const k of item.keywords || []) {
      counts.set(k, (counts.get(k) || 0) + 1)
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit)
}
