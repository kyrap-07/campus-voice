import { useEffect, useMemo, useState } from 'react'
import { CATEGORIES, sampleFeedback } from './data/sampleFeedback.js'
import { analyzeFeedback, formatDate, sentimentBadge, topKeywords, withinRange } from './utils/analysis.js'
import { loadSubmissions, loadTheme, saveSubmissions, saveTheme } from './utils/storage.js'
import { clearSession, getSession, login, signUp } from './utils/auth.js'

const TIME_RANGES = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: 'all', label: 'All time' },
]

function uid() {
  return `u_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

export default function App() {
  const [theme, setTheme] = useState(loadTheme())
  const [session, setSession] = useState(getSession()) // {name,email} or null
  const [entered, setEntered] = useState(() => Boolean(getSession())) // landing login unless already logged in
  const [authMode, setAuthMode] = useState('login') // login | signup
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' })
  const [authError, setAuthError] = useState('')
  const [pendingFeedback, setPendingFeedback] = useState(false) // guest tried to give feedback/report

  const [page, setPage] = useState('dashboard')
  const [showForm, setShowForm] = useState(false)
  const [submissions, setSubmissions] = useState(loadSubmissions())
  const [notice, setNotice] = useState('')

  // Filters
  const [range, setRange] = useState('30d')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [sentimentFilter, setSentimentFilter] = useState('All')
  const [search, setSearch] = useState('')
  const [urgentOnly, setUrgentOnly] = useState(false)

  // Form
  const [form, setForm] = useState({
    category: 'Hostel',
    text: '',
    name: '',
    urgent: false,
  })
  const [formError, setFormError] = useState('')

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    saveTheme(theme)
  }, [theme])

  useEffect(() => {
    saveSubmissions(submissions)
  }, [submissions])

  const allFeedback = useMemo(() => {
    return [...submissions, ...sampleFeedback].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  }, [submissions])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return allFeedback.filter((item) => {
      if (!withinRange(item.createdAt, range)) return false
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false
      if (sentimentFilter !== 'All' && item.sentiment !== sentimentFilter) return false
      if (urgentOnly && !item.urgent) return false
      if (q) {
        const hay = `${item.text} ${item.category} ${item.name || ''} ${(item.keywords || []).join(' ')}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [allFeedback, range, categoryFilter, sentimentFilter, search, urgentOnly])

  const stats = useMemo(() => {
    const total = filtered.length
    const positive = filtered.filter((i) => i.sentiment === 'positive').length
    const neutral = filtered.filter((i) => i.sentiment === 'neutral').length
    const negative = filtered.filter((i) => i.sentiment === 'negative').length
    const urgent = filtered.filter((i) => i.urgent).length
    const posPct = total ? Math.round((positive / total) * 100) : 0
    const neuPct = total ? Math.round((neutral / total) * 100) : 0
    const negPct = total ? Math.round((negative / total) * 100) : 0
    return { total, positive, neutral, negative, urgent, posPct, neuPct, negPct }
  }, [filtered])

  const categoryStats = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const items = filtered.filter((i) => i.category === cat)
      const total = items.length
      const positive = items.filter((i) => i.sentiment === 'positive').length
      const neutral = items.filter((i) => i.sentiment === 'neutral').length
      const negative = items.filter((i) => i.sentiment === 'negative').length
      const urgent = items.filter((i) => i.urgent).length
      const mood = !total ? 'neutral' : (negative > positive ? 'negative' : positive > negative ? 'positive' : 'neutral')
      return { cat, total, positive, neutral, negative, urgent, mood }
    }).filter((c) => c.total > 0 || ['Hostel', 'Mess/Food', 'Wi-Fi', 'Teaching/Staff', 'Cleanliness'].includes(c.cat))
  }, [filtered])

  const trend = useMemo(() => buildTrend(filtered, range), [filtered, range])
  const keywords = useMemo(() => topKeywords(filtered, 10), [filtered])
  const alerts = useMemo(() => buildAlerts(filtered), [filtered])

  function openFeedbackForm() {
    if (!session) {
      setPendingFeedback(true)
      setAuthError('')
      setAuthMode('login')
      setEntered(false)
      return
    }
    setFormError('')
    setForm((f) => ({ ...f, name: f.name || session.name || '' }))
    setShowForm(true)
  }

  function goToAuth(mode = 'login') {
    setAuthMode(mode)
    setAuthError('')
    setPendingFeedback(false)
    setEntered(false)
  }

  function handleAuthSubmit(e) {
    e.preventDefault()
    setAuthError('')
    try {
      const nextSession = authMode === 'signup'
        ? signUp(authForm)
        : login({ email: authForm.email, password: authForm.password })
      setSession(nextSession)
      setEntered(true)
      setAuthForm({ name: '', email: '', password: '' })
      if (pendingFeedback) {
        setForm((f) => ({ ...f, name: nextSession.name || '', urgent: false }))
        setFormError('')
        setShowForm(true)
        setPendingFeedback(false)
      }
    } catch (err) {
      setAuthError(err.message || 'Something went wrong.')
    }
  }

  function handleSkip() {
    setAuthError('')
    setPendingFeedback(false)
    setEntered(true)
  }

  function handleLogout() {
    clearSession()
    setSession(null)
    setShowForm(false)
    setPendingFeedback(false)
    setEntered(false)
    setPage('dashboard')
    setNotice('You have been logged out.')
    setTimeout(() => setNotice(''), 2500)
  }

  function onSubmit(e) {
    e.preventDefault()
    setFormError('')
    if (!session) {
      setShowForm(false)
      setPendingFeedback(true)
      setEntered(false)
      return
    }
    const text = form.text.trim()
    if (text.length < 8) {
      setFormError('Please write a bit more detail so we can analyze the feedback.')
      return
    }
    const analysis = analyzeFeedback(text, form.category, form.urgent)
    const name = form.name.trim() || session.name || ''
    const item = {
      id: uid(),
      name: name || 'Anonymous',
      anonymous: !name,
      category: form.category,
      text,
      urgent: analysis.urgent,
      sentiment: analysis.sentiment,
      keywords: analysis.keywords,
      createdAt: new Date().toISOString(),
      source: 'user',
      ownerEmail: session.email,
    }
    setSubmissions((prev) => [item, ...prev])
    setForm({ category: 'Hostel', text: '', name: session.name || '', urgent: false })
    setShowForm(false)
    setPage('dashboard')
    setNotice('Feedback submitted. Dashboard updated.')
    setTimeout(() => setNotice(''), 3000)
  }

  // Login landing page (first screen) or auth gate when guest tries to give feedback
  if (!entered) {
    return (
      <div className="app auth-app">
        <div className="auth-shell">
          <div className="auth-brand-panel">
            <div className="brand auth-brand">CampusVoice</div>
            <p className="eyebrow">Student feedback intelligence</p>
            <h1 className="auth-hero-title">Your campus. Your voice.</h1>
            <p className="auth-hero-text">
              Share feedback on hostels, mess, Wi-Fi, teaching, hygiene and more. See what students feel in one clear dashboard.
            </p>
            <div className="auth-points">
              <div className="auth-point"><span className="point-dot" />Public dashboard with campus mood</div>
              <div className="auth-point"><span className="point-dot" />Anonymous feedback with optional name</div>
              <div className="auth-point"><span className="point-dot" />Give feedback or report a problem safely</div>
            </div>
          </div>

          <div className="auth-card panel">
            <div className="auth-card-head">
              <p className="eyebrow">{pendingFeedback ? 'Login required' : 'Welcome'}</p>
              <h2>{pendingFeedback ? 'Login to continue' : (authMode === 'login' ? 'Log in to CampusVoice' : 'Create your account')}</h2>
              <p className="muted small">
                {pendingFeedback
                  ? 'Please log in or sign up to give feedback / report a problem.'
                  : 'Log in or sign up to give feedback. You can also skip and view the dashboard as a guest.'}
              </p>
            </div>

            <div className="auth-tabs">
              <button className={authMode === 'login' ? 'active' : ''} onClick={() => { setAuthMode('login'); setAuthError('') }}>Login</button>
              <button className={authMode === 'signup' ? 'active' : ''} onClick={() => { setAuthMode('signup'); setAuthError('') }}>Sign up</button>
            </div>

            <form className="form auth-form" onSubmit={handleAuthSubmit}>
              {authMode === 'signup' && (
                <label>
                  Name
                  <input
                    type="text"
                    placeholder="Your name"
                    value={authForm.name}
                    onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                  />
                </label>
              )}
              <label>
                Email
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={authForm.email}
                  onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  placeholder="Enter password"
                  value={authForm.password}
                  onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                />
              </label>
              {authError && <div className="form-error">{authError}</div>}
              <button type="submit" className="btn primary auth-submit">
                {authMode === 'login' ? 'Login' : 'Sign up'}
              </button>
            </form>

            <div className="auth-divider"><span>or</span></div>
            <button className="btn ghost auth-skip" onClick={handleSkip}>Skip for now</button>
            <p className="muted small auth-skip-note">You can view the dashboard as a guest. Login is required to give feedback / report a problem.</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand-wrap">
          <div className="brand">CampusVoice</div>
          <div className="brand-sub">Student feedback intelligence</div>
        </div>
        <nav className="nav">
          <button className={`nav-link ${page === 'dashboard' ? 'active' : ''}`} onClick={() => setPage('dashboard')}>Dashboard</button>
          <button className={`nav-link ${page === 'all' ? 'active' : ''}`} onClick={() => setPage('all')}>All Feedback</button>
          <button className={`nav-link ${page === 'mine' ? 'active' : ''}`} onClick={() => setPage('mine')}>My Submissions</button>
        </nav>
        <div className="top-actions">
          <button className="btn ghost" onClick={() => setTheme((t) => t === 'light' ? 'dark' : 'light')} aria-label="Toggle theme">
            {theme === 'light' ? 'Dark mode' : 'Light mode'}
          </button>
          {session ? (
            <div className="user-area">
              <span className="user-name" title={session.email}>{session.name}</span>
              <button className="btn ghost" onClick={handleLogout}>Logout</button>
            </div>
          ) : (
            <button className="btn ghost" onClick={() => goToAuth('login')}>Login / Sign up</button>
          )}
          <button className="btn primary" onClick={openFeedbackForm}>+ Give Feedback / Report a problem</button>
        </div>
      </header>

      {notice && <div className="notice">{notice}</div>}

      <main className="main">
        {page === 'dashboard' && (
          <>
            <section className="page-head">
              <div>
                <p className="eyebrow">Campus dashboard</p>
                <h1>Campus Mood</h1>
                <p className="muted">See how students feel across hostels, mess, Wi-Fi, teaching, and more.</p>
              </div>
              <div className="head-note">
                <span className="dot-live" /> Demo data + your browser submissions
              </div>
            </section>

            <Filters
              range={range} setRange={setRange}
              categoryFilter={categoryFilter} setCategoryFilter={setCategoryFilter}
              sentimentFilter={sentimentFilter} setSentimentFilter={setSentimentFilter}
              search={search} setSearch={setSearch}
              urgentOnly={urgentOnly} setUrgentOnly={setUrgentOnly}
            />

            <section className="stats-grid">
              <StatCard label="Total feedback" value={stats.total} sub="in selected range" />
              <StatCard label="Positive" value={`${stats.posPct}%`} sub={`${stats.positive} items`} tone="pos" />
              <StatCard label="Neutral" value={`${stats.neuPct}%`} sub={`${stats.neutral} items`} tone="neu" />
              <StatCard label="Negative" value={`${stats.negPct}%`} sub={`${stats.negative} items`} tone="neg" />
              <StatCard label="Urgent / Alerts" value={stats.urgent} sub="needs attention" tone="warn" />
            </section>

            <section className="grid-2">
              <div className="panel">
                <div className="panel-head">
                  <div>
                    <h2>Sentiment trend</h2>
                    <p className="muted small">How campus mood changes over time</p>
                  </div>
                </div>
                <TrendChart data={trend} />
                <div className="legend">
                  <span><i className="dot pos" />Positive</span>
                  <span><i className="dot neu" />Neutral</span>
                  <span><i className="dot neg" />Negative</span>
                </div>
              </div>

              <div className="panel">
                <div className="panel-head">
                  <div>
                    <h2>Category mood</h2>
                    <p className="muted small">Where feedback is coming from</p>
                  </div>
                </div>
                <div className="category-list">
                  {categoryStats.map((c) => (
                    <div className="category-row" key={c.cat}>
                      <div className="category-top">
                        <span className="category-name">{c.cat}</span>
                        <span className={`pill ${c.mood}`}>{c.mood}</span>
                      </div>
                      <div className="bar-track">
                        <div className="bar-pos" style={{ width: pct(c.positive, c.total) }} />
                        <div className="bar-neu" style={{ width: pct(c.neutral, c.total) }} />
                        <div className="bar-neg" style={{ width: pct(c.negative, c.total) }} />
                      </div>
                      <div className="category-meta">
                        <span>{c.total} feedback</span>
                        <span>{c.urgent ? `${c.urgent} urgent` : 'no urgent'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section className="grid-2">
              <div className="panel">
                <div className="panel-head">
                  <div>
                    <h2>Recent feedback</h2>
                    <p className="muted small">Public feedback from students (sample + your submissions)</p>
                  </div>
                  <button className="btn ghost small" onClick={() => setPage('all')}>View all</button>
                </div>
                <FeedbackList items={filtered.slice(0, 6)} emptyText="No feedback matches the selected filters." />
              </div>

              <div className="panel">
                <div className="panel-head">
                  <div>
                    <h2>Needs attention</h2>
                    <p className="muted small">Negative spikes, urgent issues, and common topics</p>
                  </div>
                </div>
                <div className="alerts">
                  {alerts.length === 0 ? <p className="muted">No major alerts right now.</p> : alerts.map((a, i) => (
                    <div className={`alert ${a.level}`} key={i}>
                      <span className="alert-dot" />
                      <div>
                        <div className="alert-title">{a.title}</div>
                        <div className="muted small">{a.detail}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="keywords-block">
                  <h3>Top keywords</h3>
                  <div className="keywords">
                    {keywords.length === 0 ? <span className="muted small">No keywords yet.</span> : keywords.map(([k, n]) => (
                      <span className="keyword" key={k}>{k} <small>{n}</small></span>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            <section className="panel how">
              <h2>How it works</h2>
              <div className="how-grid">
                <div className="how-step"><span className="step-num">1</span><div><strong>Submit</strong><p className="muted small">Students log in and share feedback or report a problem.</p></div></div>
                <div className="how-step"><span className="step-num">2</span><div><strong>AI analyzes</strong><p className="muted small">CampusVoice detects sentiment, urgency, and key topics.</p></div></div>
                <div className="how-step"><span className="step-num">3</span><div><strong>Dashboard updates</strong><p className="muted small">Admins and students see mood, trends, and issues.</p></div></div>
              </div>
            </section>
          </>
        )}

        {page === 'all' && (
          <section className="panel">
            <div className="page-head compact">
              <div>
                <p className="eyebrow">Public feed</p>
                <h1>All Feedback</h1>
                <p className="muted">Browse all campus feedback with filters and search.</p>
              </div>
            </div>
            <Filters
              range={range} setRange={setRange}
              categoryFilter={categoryFilter} setCategoryFilter={setCategoryFilter}
              sentimentFilter={sentimentFilter} setSentimentFilter={setSentimentFilter}
              search={search} setSearch={setSearch}
              urgentOnly={urgentOnly} setUrgentOnly={setUrgentOnly}
            />
            <FeedbackList items={filtered} emptyText="No feedback found." />
          </section>
        )}

        {page === 'mine' && (
          <section className="panel">
            <div className="page-head compact">
              <div>
                <p className="eyebrow">Your history</p>
                <h1>My Submissions</h1>
                <p className="muted">Feedback you submitted from this browser{session ? ` (${session.name})` : ''}.</p>
              </div>
            </div>
            {(() => {
              const mine = session ? submissions.filter((s) => s.ownerEmail === session.email) : submissions
              return mine.length === 0 ? (
                <div className="empty">
                  <p>No submissions yet.</p>
                  <p className="muted small">When you submit feedback, it will appear here.</p>
                  <button className="btn primary" onClick={openFeedbackForm}>+ Give Feedback / Report a problem</button>
                </div>
              ) : (
                <FeedbackList items={mine} emptyText="No submissions yet." />
              )
            })()}
          </section>
        )}
      </main>

      <footer className="footer">
        <span>CampusVoice</span>
        <span className="muted">Built for student feedback clarity • Static demo (always opens)</span>
      </footer>

      {showForm && (
        <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setShowForm(false) }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Give Feedback">
            <div className="modal-head">
              <div>
                <p className="eyebrow">Share your voice</p>
                <h2>Give Feedback / Report a problem</h2>
                <p className="muted small">Your feedback is public on the dashboard. You can post with your name or anonymously.</p>
              </div>
              <button className="btn ghost" onClick={() => setShowForm(false)}>Close</button>
            </div>
            <form className="form" onSubmit={onSubmit}>
              <label>
                Category
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label>
                Feedback / Problem
                <textarea
                  rows={5}
                  placeholder="Tell us what’s happening... (e.g., Wi-Fi in hostel block B disconnects often in the evening)"
                  value={form.text}
                  onChange={(e) => setForm({ ...form, text: e.target.value })}
                />
              </label>
              <div className="form-row">
                <label className="grow">
                  Name (optional)
                  <input
                    type="text"
                    placeholder="Leave blank to post anonymously"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </label>
                <label className="check">
                  <input type="checkbox" checked={form.urgent} onChange={(e) => setForm({ ...form, urgent: e.target.checked })} />
                  Mark as urgent / report problem
                </label>
              </div>
              {formError && <div className="form-error">{formError}</div>}
              <div className="form-actions">
                <button type="button" className="btn ghost" onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" className="btn primary">Submit</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function Filters({ range, setRange, categoryFilter, setCategoryFilter, sentimentFilter, setSentimentFilter, search, setSearch, urgentOnly, setUrgentOnly }) {
  return (
    <section className="filters panel">
      <div className="filter">
        <label>Time range</label>
        <div className="segmented">
          {TIME_RANGES.map((t) => (
            <button key={t.value} className={range === t.value ? 'active' : ''} onClick={() => setRange(t.value)}>{t.label}</button>
          ))}
        </div>
      </div>
      <div className="filter">
        <label>Category</label>
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          <option value="All">All categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      <div className="filter">
        <label>Sentiment</label>
        <select value={sentimentFilter} onChange={(e) => setSentimentFilter(e.target.value)}>
          <option value="All">All sentiments</option>
          <option value="positive">Positive</option>
          <option value="neutral">Neutral</option>
          <option value="negative">Negative</option>
        </select>
      </div>
      <div className="filter grow">
        <label>Search</label>
        <input type="search" placeholder="Search feedback (e.g. wifi, mess, water)" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <div className="filter check-filter">
        <label className="check"><input type="checkbox" checked={urgentOnly} onChange={(e) => setUrgentOnly(e.target.checked)} /> Urgent only</label>
      </div>
    </section>
  )
}

function StatCard({ label, value, sub, tone }) {
  return (
    <div className={`stat-card ${tone || ''}`}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-sub">{sub}</div>
    </div>
  )
}

function FeedbackList({ items, emptyText }) {
  if (!items.length) return <p className="muted">{emptyText}</p>
  return (
    <div className="feedback-list">
      {items.map((item) => {
        const b = sentimentBadge(item.sentiment)
        return (
          <article className="feedback-item" key={item.id}>
            <div className="feedback-top">
              <div className="feedback-meta">
                <span className="pill cat">{item.category}</span>
                <span className={`pill ${b.tone}`}>{b.label}</span>
                {item.urgent && <span className="pill urgent">Urgent</span>}
              </div>
              <span className="muted small">{formatDate(item.createdAt)}</span>
            </div>
            <p className="feedback-text">{item.text}</p>
            <div className="feedback-bottom">
              <span className="muted small">By {item.anonymous ? 'Anonymous' : item.name}</span>
              <div className="mini-keywords">
                {(item.keywords || []).slice(0, 3).map((k) => <span key={k} className="mini-k">{k}</span>)}
              </div>
            </div>
          </article>
        )
      })}
    </div>
  )
}

function TrendChart({ data }) {
  const w = 640
  const h = 240
  const pad = { t: 20, r: 20, b: 30, l: 35 }
  const iw = w - pad.l - pad.r
  const ih = h - pad.t - pad.b
  const maxY = Math.max(1, ...data.flatMap((d) => [d.positive, d.neutral, d.negative]))
  const x = (i) => pad.l + (i * iw) / Math.max(1, data.length - 1)
  const y = (v) => pad.t + ih - (v / maxY) * ih
  const line = (key) => data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(d[key]).toFixed(1)}`).join(' ')

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${w} ${h}`} className="chart" role="img" aria-label="Sentiment trend chart">
        {[0, 1, 2, 3].map((t) => {
          const gy = pad.t + (ih * t) / 3
          const val = Math.round(maxY - (maxY * t) / 3)
          return (
            <g key={t}>
              <line x1={pad.l} y1={gy} x2={w - pad.r} y2={gy} className="grid-line" />
              <text x={pad.l - 8} y={gy + 4} textAnchor="end" className="axis-text">{val}</text>
            </g>
          )
        })}
        {data.map((d, i) => (
          <text key={i} x={x(i)} y={h - 8} textAnchor="middle" className="axis-text">{d.label}</text>
        ))}
        <path d={line('positive')} className="line pos" />
        <path d={line('neutral')} className="line neu" />
        <path d={line('negative')} className="line neg" />
        {data.map((d, i) => (
          <g key={i}>
            <circle cx={x(i)} cy={y(d.positive)} r="3" className="pt pos" />
            <circle cx={x(i)} cy={y(d.neutral)} r="3" className="pt neu" />
            <circle cx={x(i)} cy={y(d.negative)} r="3" className="pt neg" />
          </g>
        ))}
      </svg>
    </div>
  )
}

function buildTrend(items, range) {
  const map = new Map()
  for (const item of items) {
    const d = new Date(item.createdAt)
    const key = d.toISOString().slice(0, 10)
    const label = d.toLocaleDateString([], { month: 'short', day: 'numeric' })
    if (!map.has(key)) map.set(key, { key, label, positive: 0, neutral: 0, negative: 0 })
    map.get(key)[item.sentiment] += 1
  }
  let arr = [...map.values()].sort((a, b) => a.key.localeCompare(b.key))
  if (range === 'today') {
    if (arr.length === 0) return [{ label: 'Today', positive: 0, neutral: 0, negative: 0 }]
  }
  if (arr.length === 0) return [{ label: 'No data', positive: 0, neutral: 0, negative: 0 }]
  if (arr.length > 7) arr = arr.slice(-7)
  return arr
}

function buildAlerts(items) {
  const alerts = []
  const byCat = new Map()
  for (const item of items) {
    if (!byCat.has(item.category)) byCat.set(item.category, [])
    byCat.get(item.category).push(item)
  }
  for (const [cat, list] of byCat.entries()) {
    const total = list.length
    const neg = list.filter((i) => i.sentiment === 'negative').length
    const urgent = list.filter((i) => i.urgent).length
    if (urgent >= 1 && neg >= 1) {
      alerts.push({ level: 'high', title: `${cat}: urgent attention needed`, detail: `${urgent} urgent report(s), ${neg}/${total} negative.` })
    } else if (total >= 2 && neg / total >= 0.5) {
      alerts.push({ level: 'med', title: `${cat}: negative feedback spike`, detail: `${neg} of ${total} feedback items are negative.` })
    }
  }
  const urgentItems = items.filter((i) => i.urgent && i.sentiment === 'negative').slice(0, 1)
  for (const it of urgentItems) {
    if (!alerts.find((a) => a.title.includes(it.category))) {
      alerts.push({ level: 'high', title: `Urgent report: ${it.category}`, detail: it.text.slice(0, 90) + (it.text.length > 90 ? '...' : '') })
    }
  }
  return alerts.slice(0, 4)
}

function pct(n, total) {
  if (!total) return '0%'
  return `${(n / total) * 100}%`
}
