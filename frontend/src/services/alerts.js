/* ── Alerts: sounds + notifications ──────────────────────────────────────────
   Settings → "Appearance & Alerts" ke toggles yahan se padhe jate hain:
   ringtone, connect beep, end sound, invite / credit / transcript alerts.      */

const PREFS_KEY = 'vc_prefs'
export const ALERTS_EVENT = 'vc:alerts'
export const NOTIFY_EVENT = 'vc:notify'

export const DEFAULT_ALERTS = {
  sfxRing: true,
  sfxConnect: true,
  sfxEnd: true,
  notifyInvites: true,
  notifyCredits: true,
  notifyTranscripts: true,
}

export const getAlertPrefs = () => {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') || {}
    const pick = (key) => (p[key] === undefined ? DEFAULT_ALERTS[key] : Boolean(p[key]))
    return {
      sfxRing: pick('sfxRing'),
      sfxConnect: pick('sfxConnect'),
      sfxEnd: pick('sfxEnd'),
      notifyInvites: pick('notifyInvites'),
      notifyCredits: pick('notifyCredits'),
      notifyTranscripts: pick('notifyTranscripts'),
    }
  } catch {
    return { ...DEFAULT_ALERTS }
  }
}

export const setAlertPrefs = (patch = {}) => {
  const next = { ...getAlertPrefs(), ...patch }
  try {
    const prefs = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') || {}
    localStorage.setItem(PREFS_KEY, JSON.stringify({ ...prefs, ...next }))
  } catch { /* noop */ }
  try { window.dispatchEvent(new CustomEvent(ALERTS_EVENT, { detail: next })) } catch { /* noop */ }
  return next
}

/* ── chhote synthesized tones (koi audio file nahi chahiye) ── */
let audioCtx = null
const ctx = () => {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext || window.webkitAudioContext
  if (!Ctor) return null
  if (!audioCtx) {
    try { audioCtx = new Ctor() } catch { return null }
  }
  if (audioCtx.state === 'suspended') { audioCtx.resume().catch(() => {}) }
  return audioCtx
}

const tone = ({ freq = 660, dur = 0.16, type = 'sine', at = 0, gain = 0.16 }) => {
  const c = ctx()
  if (!c) return
  try {
    const t0 = c.currentTime + at
    const osc = c.createOscillator()
    const g = c.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t0)
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    osc.connect(g)
    g.connect(c.destination)
    osc.start(t0)
    osc.stop(t0 + dur + 0.04)
  } catch { /* noop */ }
}

/* call connect — do chhote rising beeps */
export const playConnectBeep = () => {
  if (!getAlertPrefs().sfxConnect) return false
  tone({ freq: 740, dur: 0.12 })
  tone({ freq: 988, dur: 0.16, at: 0.13 })
  return true
}

/* call end — descending tone */
export const playEndSound = () => {
  if (!getAlertPrefs().sfxEnd) return false
  tone({ freq: 520, dur: 0.16, type: 'triangle' })
  tone({ freq: 392, dur: 0.24, type: 'triangle', at: 0.15 })
  return true
}

/* incoming call / invite ringtone — loop, stop() se band */
export const playRingtone = (times = 2) => {
  if (!getAlertPrefs().sfxRing) return () => {}
  const ring = () => {
    tone({ freq: 880, dur: 0.16, type: 'square', gain: 0.1 })
    tone({ freq: 1046, dur: 0.16, type: 'square', at: 0.18, gain: 0.1 })
  }
  ring()
  if (times <= 1) return () => {}
  let count = 1
  const timer = setInterval(() => {
    count += 1
    if (count > times) { clearInterval(timer); return }
    ring()
  }, 900)
  return () => clearInterval(timer)
}

const ping = () => tone({ freq: 1046, dur: 0.1, gain: 0.09 })

/* ── notifications (in-app toast + browser notification) ── */
export const canNotify = () => typeof window !== 'undefined' && 'Notification' in window
export const notifyPermission = () => (canNotify() ? Notification.permission : 'denied')
export const askNotifyPermission = async () => {
  if (!canNotify() || Notification.permission !== 'default') return notifyPermission()
  try { return await Notification.requestPermission() } catch { return 'denied' }
}

export const notify = ({ title = 'Voice Converter', body = '', kind = 'info', sound = true, native = true } = {}) => {
  if (sound) ping()
  try { window.dispatchEvent(new CustomEvent(NOTIFY_EVENT, { detail: { title, body, kind } })) } catch { /* noop */ }
  if (native && canNotify() && Notification.permission === 'granted') {
    try {
      // eslint-disable-next-line no-new
      new Notification(title, { body, tag: `vc-${kind}`, silent: true })
    } catch { /* noop */ }
  }
}

/* category-wise helpers — Settings ke toggles respect karte hain */
export const alertInvite = (title, body) => {
  if (!getAlertPrefs().notifyInvites) return false
  notify({ title, body, kind: 'invite' })
  return true
}
export const alertCredit = (title, body) => {
  if (!getAlertPrefs().notifyCredits) return false
  notify({ title, body, kind: 'credit' })
  return true
}
export const alertTranscript = (title, body) => {
  if (!getAlertPrefs().notifyTranscripts) return false
  notify({ title, body, kind: 'transcript' })
  return true
}
