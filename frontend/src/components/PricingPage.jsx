import { useEffect, useState } from 'react'
import {
  Crown, Sparkles, Check, Zap, CreditCard, Wallet, Gauge, AlertTriangle,
  Loader2, ArrowLeft, ShieldCheck, Users, Handshake, Flame, Gift, Star,
} from 'lucide-react'
import '../css/PricingPage.css'

const API_BASE = import.meta.env.VITE_API_BASE_URL || ''
const getToken = () => { try { return localStorage.getItem('vc_token') || '' } catch { return '' } }

const apiCall = async (path, options = {}) => {
  const token = getToken()
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
  return data
}

const money = (value) => `Rs ${Number(value || 0).toLocaleString('en-PK')}`
const planLabel = (id) => ({ free: 'FREE', monthly: 'MONTHLY', 'half-year': '6 MONTHS', yearly: '1 YEAR' }[id] || String(id || '').toUpperCase())

const FALLBACK = {
  plan: 'free',
  usage: { minutesUsed: 0, minutesLimit: 45, remaining: 45, percent: 0, renewsAt: null },
  credits: { minutes: 0 },
  points: 0,
  billing: { autoTopUp: false, sponsoredMode: 'host' },
  totalRemaining: 45,
  limits: { meetingMinutes: 10, participants: 2, contacts: 4, calls: false, groups: 1, groupMembers: 4, videoSeconds: 60, dubVideos: 3, docFiles: 2, docTexts: 5 },
  tiers: [
    { id: 'free', name: 'Free', price: 0, currency: 'PKR', period: 'forever', tagline: 'Everything free, forever', minutes: 45, badge: 'Always free', features: ['45 free minutes', 'Chat: 4 friends · no calls', '1 group · 4 members', '10-min meetings · 2 people', 'Studio: 60s · 3 dubs', '30-day history'] },
    { id: 'monthly', name: 'Monthly', price: 3000, currency: 'PKR', period: '/month', tagline: 'Full access for one month', minutes: 400, badge: 'Most popular', features: ['Everything in Free, plus', '400 minutes / month', 'Calls + 100 friends', '10 groups · 50 members', '60-min meetings · 10 people', '100 dubs · 100 files'] },
    { id: 'half-year', name: '6 Months', price: 15300, wasPrice: 18000, currency: 'PKR', period: '/6 months', tagline: '15% off — 6 months of access', minutes: 1400, badge: 'Save 15%', features: ['Everything in Monthly, plus', '1,400 minutes / month', '300 friends · 100 members', '120-min meetings · 20 people', '300 dubs · 300 files', 'Priority queue'] },
    { id: 'yearly', name: '1 Year', price: 25200, wasPrice: 36000, currency: 'PKR', period: '/year', tagline: '30% off — a full year', minutes: 4000, badge: 'Save 30%', features: ['Everything in 6 Months, plus', '4,000 minutes / month', '1,000 friends · 200 members', '180-min meetings · 50 people', '1,000 dubs · 1,000 files', 'Lowest latency voice'] },
  ],
  packs: [{ minutes: 100, price: 500 }, { minutes: 300, price: 1200 }, { minutes: 500, price: 1800 }],
}

const fmtDate = (value) => {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' })
}


export default function PricingPage({ onBack, onOpenSettings }) {
  const [data, setData] = useState(FALLBACK)
  const [loading, setLoading] = useState(Boolean(getToken()))
  const [busy, setBusy] = useState('')
  const [toast, setToast] = useState('')
  const [error, setError] = useState('')
  const authed = Boolean(getToken())

  useEffect(() => {
    if (!getToken()) return
    apiCall('/api/billing')
      .then(setData)
      .catch((err) => setError(err.message || 'Could not load billing'))
      .finally(() => setLoading(false))
  }, [])

  const flash = (message) => { setToast(message); setTimeout(() => setToast(''), 3200) }

  const pickPlan = async (planId) => {
    if (!authed) { setError('Log in to activate your plan'); return }
    setBusy(`plan:${planId}`)
    setError('')
    try {
      const next = await apiCall('/api/billing/plan', { method: 'POST', body: JSON.stringify({ plan: planId }) })
      setData(next)
      pushPoints(next)
      flash(`${planLabel(planId)} plan active — ${next.usage.minutesLimit} minutes`)
    } catch (err) {
      setError(err.message || 'Could not change the plan')
    } finally {
      setBusy('')
    }
  }

  const addCredits = async (minutes) => {
    if (!authed) { setError('Log in to buy credit packs'); return }
    setBusy(`topup:${minutes}`)
    setError('')
    try {
      const next = await apiCall('/api/billing/topup', { method: 'POST', body: JSON.stringify({ minutes }) })
      setData(next)
      flash(`+${minutes} minutes added — total ${next.totalRemaining} min`)
    } catch (err) {
      setError(err.message || 'Top-up failed')
    } finally {
      setBusy('')
    }
  }

  const savePrefs = async (patch) => {
    if (!authed) { setError('Log in to save billing preferences'); return }
    setBusy('prefs')
    setError('')
    try {
      const next = await apiCall('/api/billing/prefs', { method: 'PATCH', body: JSON.stringify(patch) })
      setData(next)
      flash('Billing preference saved')
    } catch (err) {
      setError(err.message || 'Could not save preference')
    } finally {
      setBusy('')
    }
  }

  const { usage, credits, billing, tiers, packs, plan } = data
  const limits = data.limits || {}
  const usedPct = Math.min(100, usage.percent || 0)
  const nearLimit = usedPct >= 80
  const points = Number(data.points ?? 0)
  const daysLeft = usage.renewsAt
    ? Math.max(0, Math.ceil((new Date(usage.renewsAt).getTime() - Date.now()) / 86400000))
    : null
  /* device par actual use kitna hua (friends / groups / dubs) */
  const usedOnDevice = (() => {
    try {
      const call = JSON.parse(localStorage.getItem('vc_call_state') || 'null')
      const group = JSON.parse(localStorage.getItem('vc_group_state_v1') || 'null')
      const legacy = JSON.parse(localStorage.getItem('vc_chat_groups_v1') || 'null')
      const groups = Array.isArray(group?.groups) ? group.groups.length : Array.isArray(legacy) ? legacy.length : 0
      return {
        friends: Array.isArray(call?.contacts) ? call.contacts.length : 0,
        groups,
        dubs: Number(localStorage.getItem('vc_studio_dubs') || 0),
      }
    } catch { return { friends: 0, groups: 0, dubs: 0 } }
  })()
  const planStats = [
    { label: 'Days left', value: plan === 'free' ? 'Free plan' : (daysLeft !== null ? `${daysLeft} days` : '—') },
    { label: 'Minutes', value: `${usage.minutesUsed || 0}/${usage.minutesLimit} used` },
    { label: 'Meetings', value: `${limits.meetingMinutes || 10} min · ${limits.participants || 2} people` },
    { label: 'Friends', value: `${usedOnDevice.friends}/${limits.contacts || 4} used` },
    { label: 'Groups', value: `${usedOnDevice.groups}/${limits.groups || 1} · ${limits.groupMembers || 4} members` },
    { label: 'Calls', value: limits.calls ? 'Included' : 'Locked' },
    { label: 'Dubs', value: `${usedOnDevice.dubs}/${limits.dubVideos || 3} used · ${limits.videoSeconds || 60}s max` },
    { label: 'Documents', value: `${limits.docFiles || 2} files · ${limits.docTexts || 5} texts` },
  ]

  /* navbar chip ko turant update karo */
  const pushPoints = (next) => {
    const value = Math.max(0, Number(next?.points ?? 0))
    try { localStorage.setItem('vc_points', String(value)) } catch { /* noop */ }
    window.dispatchEvent(new CustomEvent('vc:points', { detail: { points: value } }))
  }

  const redeemPoints = async () => {
    if (!authed) { setError('Log in to redeem points'); return }
    setBusy('redeem')
    setError('')
    try {
      const next = await apiCall('/api/billing/redeem', { method: 'POST' })
      setData(next)
      pushPoints(next)
      flash('100 points redeemed → +30 minutes')
    } catch (err) {
      setError(err.message || 'Redeem failed')
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="pr-root">
      <div className="pr-shell">
        <header className="pr-head">
          <button className="pr-back" onClick={onBack}><ArrowLeft size={15} /> Dashboard</button>
          <span className="pr-eyebrow"><Sparkles size={12} /> Plans &amp; free trial</span>
          <h1 className="pr-title">Start free, upgrade when you <span>need more minutes</span></h1>
          <p className="pr-sub">
            No card needed for <strong>45 free minutes</strong> — test live translation, then upgrade
            to Pro or Team whenever you like. No automatic charges.
          </p>
          {!authed && <p className="pr-note warn"><ShieldCheck size={13} /> Guest mode — log in to activate your trial.</p>}
          {error && <p className="pr-note error"><AlertTriangle size={13} /> {error}</p>}
        </header>


        <section className={`pr-card pr-usage ${nearLimit ? 'warn' : ''}`}>
          <div className="pr-usage-top">
            <div>
              <span className="pr-label"><Gauge size={13} /> Usage meter</span>
              <h2 className="pr-usage-title">
                {Math.max(0, usage.minutesLimit - usage.minutesUsed)} min left
                {credits.minutes > 0 ? ` + ${credits.minutes} credits` : ''}
              </h2>
              <p className="pr-usage-sub">
                Plan <strong>{plan.toUpperCase()}</strong> · {usage.minutesUsed}/{usage.minutesLimit} used · renews {fmtDate(usage.renewsAt)}
              </p>
            </div>
            <span className={`pr-plan-chip ${plan}`}><Crown size={12} /> {planLabel(plan)}</span>
          </div>
          <div className="pr-meter">
            <span className="pr-meter-fill" style={{ width: `${usedPct}%` }} />
            <span className="pr-meter-mark" style={{ left: '80%' }} title="80% warning" />
          </div>
          <div className="pr-meter-meta">
            <span>{usedPct}% used</span>
            <span>Total available: <strong>{data.totalRemaining} min</strong></span>
          </div>
          <div className="pr-stats">
            {planStats.map((s) => (
              <div className="pr-stat" key={s.label}>
                <span>{s.label}</span>
                <strong>{s.value}</strong>
              </div>
            ))}
          </div>
          {nearLimit && (
            <p className="pr-note warn"><AlertTriangle size={13} /> 80% of your quota is used — top up or upgrade so the session does not break.</p>
          )}
          <div className="pr-usage-actions">
            <button className="pr-btn ghost" onClick={() => document.getElementById('pr-plans')?.scrollIntoView({ behavior: 'smooth' })}>
              <Zap size={13} /> Upgrade plan
            </button>
            
            {onOpenSettings && <button className="pr-btn ghost" onClick={onOpenSettings}><CreditCard size={13} /> Billing settings</button>}
          </div>
          {loading && <p className="pr-loading"><Loader2 size={13} className="pr-spin" /> Loading your plan…</p>}
        </section>

        <section id="pr-plans" className="pr-section">
          <div className="pr-section-head">
            <h2><Crown size={16} /> Choose your plan</h2>
            <p>4 plans in PKR — Free forever, or Monthly Rs 3,000 with 6-month and 1-year discounts.</p>
          </div>
          <div className="pr-plans">
            {tiers.map((t) => {
              const isCurrent = t.id === plan
              const highlight = t.id === 'monthly'
              return (
                <article key={t.id} className={`pr-plan plan-${t.id} ${isCurrent ? 'current' : ''} ${highlight ? 'hot' : ''}`}>
                  <div className="pr-plan-top">
                    <span className="pr-plan-name">{t.name}</span>
                    {t.badge && <span className={`pr-badge ${highlight ? 'hot' : ''}`}>{t.badge}</span>}
                  </div>
                  <p className="pr-plan-tag">{t.tagline}</p>
                  <div className="pr-price">
                    <strong>{t.price === 0 ? 'Rs 0' : money(t.price)}</strong>
                    <span>{t.period || '/month'}</span>
                    {t.wasPrice ? <em className="pr-was">{money(t.wasPrice)}</em> : null}
                  </div>
                  <p className="pr-plan-min"><Flame size={12} /> {t.minutes} minutes / month</p>
                  <ul className="pr-features">
                    {t.features.map((f) => <li key={f}><Check size={13} /> {f}</li>)}
                  </ul>
                  <button
                    className={`pr-btn ${isCurrent ? 'ghost' : highlight ? 'primary' : ''}`}
                    disabled={isCurrent || busy === `plan:${t.id}`}
                    onClick={() => pickPlan(t.id)}
                  >
                    {busy === `plan:${t.id}` ? <Loader2 size={13} className="pr-spin" /> : isCurrent ? <Check size={13} /> : <Zap size={13} />}
                    {isCurrent ? 'Current plan' : busy === `plan:${t.id}` ? 'Activating…' : t.price === 0 ? 'Use free plan' : `Upgrade to ${t.name}`}
                  </button>
                </article>
              )
            })}
          </div>
        </section>


        
      </div>

      {toast && <div className="pr-toast"><Check size={13} /> {toast}</div>}
    </div>
  )
}
