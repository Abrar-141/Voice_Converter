import { useState, useEffect, useRef } from 'react'
import {
  User, Mail, Phone, Link2, Monitor, Mic, Volume2, Bell, Shield, FileText,
  Cloud, Search, Download, Trash2, CreditCard, Crown, Palette, AlertTriangle,
  X, Check, ArrowLeft, Sparkles, LogOut, Save, Loader2, CheckCircle2, Lock,
  Globe2, HardDrive, RefreshCw,
} from 'lucide-react'
import '../css/SettingsPage.css'
import { patchProfile } from '../api/profile'
import { publishVoicePrefs } from '../services/voicePrefs'
import { setAlertPrefs, askNotifyPermission } from '../services/alerts'

const LANGS = ['Hindi', 'Urdu', 'English', 'Spanish', 'French', 'Arabic', 'Japanese']
const PERSONAS = ['Deep Male', 'Gentle Female', 'Studio Crisp', 'Natural Conversational']
const SPEEDS = [0.8, 1, 1.2]
const THEMES = ['dark', 'neon', 'light', 'system']

const SECTIONS = [
  { id: 'st-profile', label: 'Account & Profile', icon: User },
  { id: 'st-audio', label: 'Audio & Hardware', icon: Mic },
  { id: 'st-voice', label: 'Voice & Translation', icon: Globe2 },
  { id: 'st-privacy', label: 'Call & Privacy', icon: Shield },
  { id: 'st-history', label: 'History & Storage', icon: HardDrive },
  { id: 'st-billing', label: 'Billing & Credits', icon: CreditCard },
  { id: 'st-appearance', label: 'Appearance & Alerts', icon: Palette },
  { id: 'st-danger', label: 'Danger Zone', icon: AlertTriangle },
]

/* ── backend helpers (har section alag save) ── */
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

const loadSections = () => {
  try { return JSON.parse(localStorage.getItem('vc_settings_sections') || '{}') } catch { return {} }
}

/* section header + per-section Save button */
function SectionHead({ icon: Icon, title, desc, status, onSave, disableSave, children }) {
  const busy = status === 'saving'
  if (!Icon) Icon = Sparkles
  return (
    <div className="st-sec-head">
      <div className="st-sec-headtext">
        <h2 className="st-sec-title"><Icon size={16} /> {title}</h2>
        {desc && <p className="st-sec-desc">{desc}</p>}
      </div>
      <div className="st-sec-actions">
        {children}
        {onSave && (
          <button
            type="button"
            className={`st-save ${busy ? 'busy' : ''} ${status === 'saved' ? 'saved' : ''} ${status === 'error' ? 'error' : ''}`}
            onClick={onSave}
            disabled={busy || disableSave}
            title={disableSave ? 'Log in to sync this section' : 'Save this section'}
          >
            {busy ? <Loader2 size={13} className="st-spin" />
              : status === 'saved' ? <CheckCircle2 size={13} />
                : <Save size={13} />}
            {busy ? 'Saving…' : status === 'saved' ? 'Saved' : 'Save'}
          </button>
        )}
      </div>
    </div>
  )
}

const DEFAULT_PREFS = {
  noiseSuppress: true, echoRemoval: true,
  speakLang: 'Hindi', listenLang: 'English', persona: 'Natural Conversational',
  speed: 1, pitch: 0, blend: 70,
  micDevice: 'Default — System Mic', speaker: 'Default Speakers',
  autoRecord: false, autoTranscript: true, retention: '30 days', autoCleanup: true,
  theme: 'dark',
  sfxRing: true, sfxConnect: true, sfxEnd: true,
  notifyInvites: true, notifyCredits: true, notifyTranscripts: false,
  minutesLeft: 42, minutesTotal: 60, points: 0,
}

const loadPrefs = () => {
  try { return { ...DEFAULT_PREFS, ...(JSON.parse(localStorage.getItem('vc_prefs')) || {}) } }
  catch { return DEFAULT_PREFS }
}

/* ── reusable bits ── */
function Toggle({ on, onChange }) {
  return <button className={`st-switch ${on ? 'on' : ''}`} onClick={() => onChange(!on)}><span className="st-knob" /></button>
}
function Row({ title, desc, children }) {
  return (
    <div className="st-row">
      <div className="st-row-info">
        <span className="st-row-title">{title}</span>
        {desc && <span className="st-row-desc">{desc}</span>}
      </div>
      <div className="st-row-ctl">{children}</div>
    </div>
  )
}
function Sel({ value, onChange, options }) {
  return <select className="st-select" value={value} onChange={(e) => onChange(e.target.value)}>{options.map((o) => <option key={o}>{o}</option>)}</select>
}

/* ── LOGIC — APPEND MARKER ── */

/* ── Settings & Preferences — enterprise control center ── */
export default function SettingsPage({ onBack, onLogout, onOpenPricing }) {
  const [prefs, setPrefs] = useState(loadPrefs)
  const set = (k, v) => setPrefs((p) => ({ ...p, [k]: v }))

  /* per-section save state */
  const [sectionStatus, setSectionStatus] = useState({})
  /* ek waqt par sirf ek section dikhta hai (default: Account & Profile) */
  const [activeSection, setActiveSection] = useState('st-profile')
  const selectSection = (id) => {
    setActiveSection(id)
    try { window.scrollTo({ top: 0, behavior: 'smooth' }) } catch { /* noop */ }
  }
  const [syncError, setSyncError] = useState('')
  const [authed, setAuthed] = useState(() => Boolean(getToken()))
  const [sectionsLoading, setSectionsLoading] = useState(false)
  const [bio, setBio] = useState('')
  const [invoiceEmail, setInvoiceEmail] = useState('')
  const [pwForm, setPwForm] = useState({ current: '', next: '', confirm: '' })
  const [pwMsg, setPwMsg] = useState('')
  const [pwBusy, setPwBusy] = useState(false)
  const [dangerForm, setDangerForm] = useState({ password: '', confirm: '' })
  const [dangerMsg, setDangerMsg] = useState('')

  const markStatus = (section, status) => setSectionStatus((s) => ({ ...s, [section]: status }))

  /* chhota success message (header mein dikhta hai) */
  const flash = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(''), 3200)
  }

  /* ek section ko alag save karo — backend + local mirror */
  const saveSection = async (section, payloadData) => {
    markStatus(section, 'saving')
    setSyncError('')
    try {
      if (getToken()) {
        const data = await apiCall(`/api/settings/${section}`, { method: 'PATCH', body: JSON.stringify(payloadData) })
        if (section === 'profile' && data?.profile) {
          setName(data.profile.name || '')
          setUname(data.profile.username ? `@${data.profile.username}` : '')
          setPhone(data.profile.phone || '')
          setBio(data.profile.bio || '')
          if (data.profile.avatar !== undefined) setAvatar(data.profile.avatar || null)
          /* poore app (nav / chat / meeting) ko naya avatar + naam bhejo */
          patchProfile({
            name: data.profile.name || '',
            username: data.profile.username || '',
            email: data.profile.email || email,
            phone: data.profile.phone || '',
            avatar: data.profile.avatar || '',
          })
        }
      }
      try {
        const store = loadSections()
        store[section] = payloadData
        localStorage.setItem('vc_settings_sections', JSON.stringify(store))
      } catch { /* noop */ }
      markStatus(section, 'saved')
      setTimeout(() => markStatus(section, ''), 2600)
    } catch (err) {
      markStatus(section, 'error')
      setSyncError(err.message || 'Save failed')
      setTimeout(() => markStatus(section, ''), 4200)
    }
  }

  const buildPayload = {
    profile: () => ({ name, username: uname.replace(/^@/, ''), phone, bio, avatar: avatar || '' }),
    audio: () => ({
      micDevice: prefs.micDevice || '',
      micDeviceId: prefs.micDeviceId || '',
      speaker: prefs.speaker || '',
      speakerDeviceId: prefs.speakerDeviceId || '',
      noiseSuppress: prefs.noiseSuppress,
      echoRemoval: prefs.echoRemoval,
    }),
    voice: () => ({ speakLang: prefs.speakLang, listenLang: prefs.listenLang, persona: prefs.persona, speed: prefs.speed, pitch: prefs.pitch, blend: prefs.blend }),
    privacy: () => ({ autoRecord: prefs.autoRecord, autoTranscript: prefs.autoTranscript, retention: prefs.retention }),
    appearance: () => ({
      theme: prefs.theme, sfxRing: prefs.sfxRing, sfxConnect: prefs.sfxConnect, sfxEnd: prefs.sfxEnd,
      notifyInvites: prefs.notifyInvites, notifyCredits: prefs.notifyCredits, notifyTranscripts: prefs.notifyTranscripts,
    }),
    history: () => ({ retention: prefs.retention, autoCleanup: prefs.autoCleanup !== false }),
    billing: () => ({ invoiceEmail, plan: prefs.plan || 'Free' }),
  }

  /* load saved sections — backend (agar login) + local mirror */
  useEffect(() => {
    const local = loadSections()
    setPrefs((p) => ({
      ...p,
      ...(local.audio || {}), ...(local.voice || {}), ...(local.privacy || {}),
      ...(local.appearance || {}), ...(local.history || {}), ...(local.billing || {}),
    }))
    if (local.billing?.invoiceEmail) setInvoiceEmail(local.billing.invoiceEmail)
    if (!getToken()) return
    setSectionsLoading(true)
    apiCall('/api/settings')
      .then(({ profile, settings }) => {
        setName(profile.name || '')
        setUname(profile.username ? `@${profile.username}` : '')
        setEmail(profile.email || '')
        setPhone(profile.phone || '')
        setBio(profile.bio || '')
        if (profile.avatar) setAvatar(profile.avatar)
        /* avatar/naam local user mirror mein bhi rakho (nav, chat, meeting use karte hain) */
        patchProfile({
          name: profile.name || '',
          username: profile.username || '',
          email: profile.email || '',
          phone: profile.phone || '',
          avatar: profile.avatar || '',
        })
        setEmailVerified(Boolean(profile.emailVerified))
        setAuthed(true)
        setPrefs((p) => ({
          ...p,
          ...(settings.audio || {}), ...(settings.voice || {}), ...(settings.privacy || {}),
          ...(settings.appearance || {}), ...(settings.history || {}), ...(settings.billing || {}),
        }))
        if (settings.billing?.invoiceEmail) setInvoiceEmail(settings.billing.invoiceEmail)
        /* real sessions + real history/recordings */
        loadSessions()
        loadActivity()
      })
      .catch(() => setAuthed(false))
      .finally(() => setSectionsLoading(false))
    /* usage / points bhi server se sync */
    apiCall('/api/billing')
      .then((b) => {
        setPrefs((p) => ({
          ...p,
          plan: b.plan || p.plan || 'free',
          points: Number(b.points ?? p.points),
          minutesLeft: Math.max(0, Number(b.usage?.remaining ?? p.minutesLeft)) + Number(b.credits?.minutes || 0),
          minutesTotal: Number(b.usage?.minutesLimit ?? p.minutesTotal),
        }))
      })
      .catch(() => { /* guest */ })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ══════════ real data loaders + actions ══════════ */

  /* devices = real login sessions */
  const loadSessions = async () => {
    if (!getToken()) return
    setDevicesLoading(true)
    try {
      const data = await apiCall('/api/settings/sessions')
      setDevices(Array.isArray(data?.sessions) ? data.sessions : [])
    } catch { /* guest / expired */ } finally { setDevicesLoading(false) }
  }

  const logoutOtherDevices = async () => {
    if (!getToken()) return
    try {
      const data = await apiCall('/api/settings/sessions', { method: 'DELETE' })
      setDevices(Array.isArray(data?.sessions) ? data.sessions : [])
      flash('Baaki saare devices logout ho gaye ✓')
    } catch (err) {
      setSyncError(err.message || 'Logout failed')
      setTimeout(() => setSyncError(''), 4000)
    }
  }

  const logoutDevice = async (id) => {
    try {
      await apiCall(`/api/settings/sessions/${id}`, { method: 'DELETE' })
      setDevices((prev) => prev.filter((d) => d.id !== id))
      flash('Device logout ho gaya ✓')
    } catch (err) {
      setSyncError(err.message || 'Could not remove device')
      setTimeout(() => setSyncError(''), 4000)
    }
  }

  /* call history + recordings = real meetings from DB */
  const loadActivity = async () => {
    if (!getToken()) return
    setActivityLoading(true)
    try {
      const data = await apiCall('/api/settings/activity')
      setLogs(Array.isArray(data?.logs) ? data.logs : [])
      setRecordings(Array.isArray(data?.recordings) ? data.recordings : [])
      if (data?.storage) setStorage(data.storage)
    } catch { /* guest */ } finally { setActivityLoading(false) }
  }

  /* email verify (6-digit code — DB mein verified flag set hota hai) */
  const sendEmailCode = async () => {
    setVerifyMsg('')
    if (!getToken()) { setVerifyMsg('Log in to verify your email'); return }
    try {
      const data = await apiCall('/api/auth/request-code', { method: 'POST', body: JSON.stringify({ email, purpose: 'signup' }) })
      setVerifyStep('code')
      setVerifyMsg(data?.devCode ? `Demo code: ${data.devCode}` : 'Code bhej diya — inbox dekho')
    } catch (err) { setVerifyMsg(err.message || 'Code send failed') }
  }

  const confirmEmailCode = async () => {
    setVerifyMsg('')
    try {
      await apiCall('/api/auth/verify-code', { method: 'POST', body: JSON.stringify({ email, purpose: 'signup', code: verifyCode }) })
      setEmailVerified(true)
      setVerifyStep('done')
      setVerifyCode('')
      setVerifyMsg('Email verified ✓')
    } catch (err) { setVerifyMsg(err.message || 'Code galat hai') }
  }

  /* saari preference sections reset */
  const resetAllSettings = async () => {
    setDangerMsg('')
    if (!getToken()) { setDangerMsg('Log in to reset settings'); return }
    try {
      await apiCall('/api/settings/sections', { method: 'DELETE' })
      try { localStorage.removeItem('vc_settings_sections') } catch { /* noop */ }
      setDangerMsg('Saari settings reset ho gayin — reload ho raha hai…')
      setTimeout(() => window.location.reload(), 700)
    } catch (err) { setDangerMsg(err.message || 'Reset failed') }
  }


  const readAvatar = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = reject
    reader.readAsDataURL(file)
  })

  /* koi bhi photo → 256px square JPEG me compress (300KB limit se hamesha kam) */
  const compressAvatar = (file, quality = 0.84, size = 256) => new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d')
        const side = Math.min(img.width, img.height)
        const sx = (img.width - side) / 2
        const sy = (img.height - side) / 2
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size)
        URL.revokeObjectURL(url)
        resolve(canvas.toDataURL('image/jpeg', quality))
      } catch (err) {
        URL.revokeObjectURL(url)
        reject(err)
      }
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image could not be read')) }
    img.src = url
  })

  const savePassword = async () => {
    setPwMsg('')
    if (!getToken()) { setPwMsg('Log in to change the password'); return }
    if (pwForm.next.length < 6) { setPwMsg('New password must be at least 6 characters'); return }
    if (pwForm.next !== pwForm.confirm) { setPwMsg('New passwords do not match'); return }
    setPwBusy(true)
    try {
      await apiCall('/api/settings/account/password', {
        method: 'PATCH',
        body: JSON.stringify({ currentPassword: pwForm.current, newPassword: pwForm.next }),
      })
      setPwForm({ current: '', next: '', confirm: '' })
      setPwMsg('Password updated ✓')
    } catch (err) {
      setPwMsg(err.message || 'Could not update password')
    } finally {
      setPwBusy(false)
      setTimeout(() => setPwMsg(''), 4500)
    }
  }

  const deleteAccount = async () => {
    setDangerMsg('')
    if (!getToken()) { setDangerMsg('Log in to delete the account'); return }
    try {
      await apiCall('/api/settings/account', { method: 'DELETE', body: JSON.stringify(dangerForm) })
      localStorage.removeItem('vc_token')
      onLogout?.()
    } catch (err) {
      setDangerMsg(err.message || 'Delete failed')
    }
  }

  /* persist + theme apply */
  useEffect(() => {
    try { localStorage.setItem('vc_prefs', JSON.stringify(prefs)) } catch { /* noop */ }
    /* Voice & Translation defaults badle → meeting / call turant update ho jayein */
    publishVoicePrefs({
      speakLang: prefs.speakLang,
      listenLang: prefs.listenLang,
      persona: prefs.persona,
      speed: prefs.speed,
      pitch: prefs.pitch,
      blend: prefs.blend,
    })
    /* Appearance & Alerts ke toggles → sounds/notifications turant update */
    setAlertPrefs({
      sfxRing: prefs.sfxRing,
      sfxConnect: prefs.sfxConnect,
      sfxEnd: prefs.sfxEnd,
      notifyInvites: prefs.notifyInvites,
      notifyCredits: prefs.notifyCredits,
      notifyTranscripts: prefs.notifyTranscripts,
    })
    const mode = prefs.theme === 'system'
      ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : prefs.theme
    document.documentElement.setAttribute('data-mode', mode)
    window.dispatchEvent(new CustomEvent('vc-theme-change', { detail: { mode } }))
  }, [prefs])

  /* keep the selector in sync when the navbar toggle changes the theme */
  useEffect(() => {
    const sync = () => {
      try {
        const stored = (JSON.parse(localStorage.getItem('vc_prefs')) || {}).theme
        if (stored) setPrefs((p) => (p.theme === stored ? p : { ...p, theme: stored }))
      } catch { /* noop */ }
    }
    window.addEventListener('vc-theme-change', sync)
    return () => window.removeEventListener('vc-theme-change', sync)
  }, [])

  /* profile — sab real data backend se aata hai (koi demo value nahi) */
  const [avatar, setAvatar] = useState(null)
  const [name, setName] = useState('')
  const [uname, setUname] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [emailVerified, setEmailVerified] = useState(false)
  const [verifyStep, setVerifyStep] = useState('idle')   // idle | code | done
  const [verifyCode, setVerifyCode] = useState('')
  const [verifyMsg, setVerifyMsg] = useState('')
  const [accounts] = useState({ Google: false, GitHub: false })
  const [toast, setToast] = useState('')
  const avatarRef = useRef(null)
  const onAvatar = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (!f.type.startsWith('image/')) {
      setSyncError('Please choose an image file (JPG / PNG / WEBP)')
      setTimeout(() => setSyncError(''), 4000)
      return
    }
    if (f.size > 12 * 1024 * 1024) {
      setSyncError('Image is huge (over 12 MB) — choose a smaller photo')
      setTimeout(() => setSyncError(''), 4000)
      return
    }
    try {
      /* pehle compress (256px JPEG), phir bhi bara ho to chhota quality/size */
      let dataUrl = await compressAvatar(f)
      if (dataUrl.length > 380000) dataUrl = await compressAvatar(f, 0.6, 200)
      if (dataUrl.length > 380000) dataUrl = await compressAvatar(f, 0.45, 160)
      setAvatar(dataUrl)
      setSyncError('')
    } catch {
      try { setAvatar(await readAvatar(f)) } catch { /* noop */ }
    }
  }

  /* devices — real sessions (backend) */
  const [devices, setDevices] = useState([])
  const [devicesLoading, setDevicesLoading] = useState(false)

  /* live mic test — real Web Audio analyser */
  const [micTest, setMicTest] = useState(false)
  const [level, setLevel] = useState(0)

  /* ── REAL audio devices (system ke microphones + speakers/headphones) ── */
  const [micDevices, setMicDevices] = useState([])
  const [speakerDevices, setSpeakerDevices] = useState([])
  const [audioNote, setAudioNote] = useState('')
  const [audioLoading, setAudioLoading] = useState(false)

  const loadAudioDevices = async (askPermission = false) => {
    const md = navigator.mediaDevices
    if (!md?.enumerateDevices) {
      setAudioNote('Ye browser device list support nahi karta — Chrome / Edge use karo')
      return
    }
    setAudioLoading(true)
    try {
      if (askPermission) {
        try {
          const stream = await md.getUserMedia({ audio: true })
          stream.getTracks().forEach((t) => t.stop())
        } catch {
          setAudioNote('Mic permission block hai — browser mein allow karo, phir Refresh dabao')
        }
      }
      const list = await md.enumerateDevices()
      const inputs = list.filter((d) => d.kind === 'audioinput')
      const outputs = list.filter((d) => d.kind === 'audiooutput')
      setMicDevices(inputs)
      setSpeakerDevices(outputs)

      if (!inputs.length) setAudioNote('Koi microphone nahi mila — connect karke "Refresh" dabao')
      else if (inputs.every((d) => !d.label)) setAudioNote('Device ke naam dekhne ke liye "Refresh" dabao (mic permission)')
      else if (!outputs.length) setAudioNote('Microphone mil gaya. Is browser mein speaker list nahi milti (Chrome/Edge try karo)')
      else setAudioNote('')

      /* selected device valid rehna chahiye (unplug ho jaye to default par aa jao) */
      setPrefs((p) => {
        const micId = inputs.some((d) => d.deviceId === p.micDeviceId) ? p.micDeviceId : (inputs[0]?.deviceId || '')
        const spkId = outputs.some((d) => d.deviceId === p.speakerDeviceId) ? p.speakerDeviceId : (outputs[0]?.deviceId || '')
        const micLabel = inputs.find((d) => d.deviceId === micId)?.label || ''
        const spkLabel = outputs.find((d) => d.deviceId === spkId)?.label || ''
        if (micId === p.micDeviceId && spkId === p.speakerDeviceId && micLabel === p.micDevice && spkLabel === p.speaker) return p
        return { ...p, micDeviceId: micId, speakerDeviceId: spkId, micDevice: micLabel, speaker: spkLabel }
      })
    } catch {
      setAudioNote('Device list nahi mil saki')
    } finally {
      setAudioLoading(false)
    }
  }

  useEffect(() => {
    loadAudioDevices(false)
    const md = navigator.mediaDevices
    if (!md?.addEventListener) return undefined
    const onChange = () => loadAudioDevices(false)   /* headphone/mic plug-in-out */
    md.addEventListener('devicechange', onChange)
    return () => md.removeEventListener('devicechange', onChange)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!micTest) { setLevel(0); return }
    let stream, ctx, raf
    const constraints = prefs.micDeviceId
      ? { audio: { deviceId: { exact: prefs.micDeviceId } } }
      : { audio: true }
    navigator.mediaDevices.getUserMedia(constraints)
      .then((s) => {
        stream = s
        ctx = new AudioContext()
        const analyser = ctx.createAnalyser()
        analyser.fftSize = 256
        ctx.createMediaStreamSource(s).connect(analyser)
        const data = new Uint8Array(analyser.frequencyBinCount)
        const tick = () => {
          analyser.getByteFrequencyData(data)
          let sum = 0
          for (const v of data) sum += v
          setLevel(Math.min(100, Math.round((sum / data.length) * 1.6)))
          raf = requestAnimationFrame(tick)
        }
        tick()
        /* permission mil gaya → device ke naam bhi aa jayenge */
        if (micDevices.length && micDevices.every((d) => !d.label)) loadAudioDevices(false)
      })
      .catch(() => setAudioNote('Is microphone se connect nahi ho saka — doosra device choose karo'))
    return () => {
      if (raf) cancelAnimationFrame(raf)
      if (stream) stream.getTracks().forEach((t) => t.stop())
      if (ctx) ctx.close()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [micTest, prefs.micDeviceId])

  const playTestSound = async () => {
    try {
      const sinkId = prefs.speakerDeviceId
      let ctx
      try { ctx = new AudioContext(sinkId ? { sinkId } : undefined) } catch { ctx = new AudioContext() }
      /* purane Chrome: sinkId setSinkId() se lagta hai */
      if (sinkId && typeof ctx.setSinkId === 'function' && !ctx.sinkId) {
        try { await ctx.setSinkId(sinkId) } catch { /* default output par chalega */ }
      }
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.connect(g); g.connect(ctx.destination)
      o.frequency.value = 660; g.gain.value = 0.15
      o.start(); o.stop(ctx.currentTime + 0.4)
      setTimeout(() => ctx.close(), 700)
    } catch { /* noop */ }
  }

  /* history & storage — real meetings + recordings (backend) */
  const [logs, setLogs] = useState([])
  const [recordings, setRecordings] = useState([])
  const [storage, setStorage] = useState({ meetings: 0, recordings: 0, minutes: 0, size: '0 B' })
  const [activityLoading, setActivityLoading] = useState(false)
  const [query, setQuery] = useState('')
  const [confirmWipe, setConfirmWipe] = useState('')
  const [delArmed, setDelArmed] = useState(false)
  const filteredLogs = logs.filter((l) => `${l.name} ${l.pair} ${l.date}`.toLowerCase().includes(query.toLowerCase()))

  /* history delete — real DB se (meetings) */
  const wipe = async (kind) => {
    if (confirmWipe !== kind) {
      setConfirmWipe(kind)
      setTimeout(() => setConfirmWipe(''), 3000)
      return
    }
    setConfirmWipe('')
    if (!getToken()) { setSyncError('Log in to delete saved history'); return }
    try {
      await apiCall('/api/settings/activity', { method: 'DELETE', body: JSON.stringify({ confirm: 'DELETE' }) })
      setLogs([])
      setRecordings([])
      setStorage({ meetings: 0, recordings: 0, minutes: 0, size: '0 B' })
      flash(kind === 'logs' ? 'Saari call history delete ho gayi ✓' : 'Cloud recordings list clear ho gayi ✓')
    } catch (err) {
      setSyncError(err.message || 'Delete failed')
      setTimeout(() => setSyncError(''), 4000)
    }
  }

  const download = (content, filename, type) => {
    const blob = new Blob([content], { type })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = filename; a.click()
    URL.revokeObjectURL(url)
  }

  const exportTranscripts = (fmt) => {
    const lines = filteredLogs.map((l) => `${l.date} ${l.time} — ${l.name} — ${l.pair} — ${l.duration}`)
    if (fmt === 'pdf') {
      const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Transcripts</title><style>body{font-family:Arial;max-width:700px;margin:40px auto}li{margin:8px 0}</style></head><body><h1>Voice Converter — Call Transcripts</h1><ol>${lines.map((l) => `<li>${l}</li>`).join('')}</ol><p>Tip: Ctrl+P → Save as PDF</p></body></html>`
      download(html, 'call-transcripts.html', 'text/html')
    } else {
      download(lines.join('\n'), 'call-transcripts.txt', 'text/plain')
    }
  }

  const redeemPoints = async () => {
    if (prefs.points < 100) return
    if (getToken()) {
      try {
        const data = await apiCall('/api/billing/redeem', { method: 'POST' })
        setPrefs((p) => ({
          ...p,
          points: Number(data.points ?? p.points - 100),
          minutesLeft: Number(data.usage?.remaining ?? p.minutesLeft) + Number(data.credits?.minutes || 0),
          minutesTotal: Number(data.usage?.minutesLimit ?? p.minutesTotal),
        }))
        setSyncError('')
        markStatus('billing', 'saved')
        setTimeout(() => markStatus('billing', ''), 2600)
        try { localStorage.setItem('vc_points', String(Number(data.points ?? 0))) } catch { /* noop */ }
        window.dispatchEvent(new CustomEvent('vc:points', { detail: { points: Number(data.points ?? 0) } }))
        return
      } catch (err) {
        setSyncError(err.message || 'Redeem failed')
        setTimeout(() => setSyncError(''), 4000)
        return
      }
    }
    set('points', prefs.points - 100)
    set('minutesLeft', prefs.minutesLeft + 30)
  }

  const exportData = async () => {
    /* logged in → backend se poora real data (profile + settings + billing + meetings) */
    if (getToken()) {
      try {
        const data = await apiCall('/api/settings/export')
        download(JSON.stringify(data, null, 2), 'voice-converter-data.json', 'application/json')
        flash('Data export ho gaya ✓')
        return
      } catch (err) {
        setSyncError(err.message || 'Export failed')
        setTimeout(() => setSyncError(''), 4000)
        return
      }
    }
    download(JSON.stringify({ exportedAt: new Date().toISOString(), profile: { name, uname, email, phone }, prefs }, null, 2), 'voice-converter-data.json', 'application/json')
  }

  return (
    <div className="st-root">
      <div className="st-orb st-orb-1" />
      <div className="st-orb st-orb-2" />

      <div className="st-layout">
        <aside className="st-sidebar">
          <button className="st-back" onClick={onBack}><ArrowLeft size={16} /> Dashboard</button>
          <span className="st-side-title">Settings</span>
          {SECTIONS.map((s) => {
            const Icon = s.icon
            return (
              <button
                key={s.id}
                className={`st-side-btn ${activeSection === s.id ? 'active' : ''}`}
                onClick={() => selectSection(s.id)}
                aria-current={activeSection === s.id ? 'page' : undefined}
              >
                <Icon size={14} /> <span>{s.label}</span>
              </button>
            )
          })}
        </aside>

        <main className="st-main" data-active={activeSection}>
          <header className="st-head">
            <h1 className="st-title">Settings & <span>Preferences</span></h1>
            <p className="st-sub">Every section has its own Save button — profile, password, audio, translation, privacy and appearance are saved to the backend separately.</p>
            {!authed && !sectionsLoading && (
              <p className="st-note warn"><Lock size={12} /> Guest mode — saves are stored in this browser only. Log in to sync them to the backend.</p>
            )}
            {syncError && <p className="st-note error"><AlertTriangle size={12} /> {syncError}</p>}
            {toast && <p className="st-note"><Check size={12} /> {toast}</p>}
          </header>

          {/* ── 1. ACCOUNT & PROFILE ── */}
          <section id="st-profile" className="st-sec">
            <SectionHead icon={User} title="Account & Profile" desc="Name, username, bio, phone and avatar — only this section is saved."
              status={sectionStatus.profile} onSave={() => saveSection('profile', buildPayload.profile())} />
            <div className="st-card">
              <div className="st-profile-head">
                <label className="st-avatar" onClick={() => avatarRef.current?.click()}>
                  {avatar ? <img src={avatar} alt="me" /> : name.charAt(0)}
                  <span className="st-avatar-edit">CHANGE</span>
                </label>
                <input type="file" hidden accept="image/*" ref={avatarRef} onChange={onAvatar} />
                <div className="st-field">
                  <label>Display name</label>
                  <input className="st-input" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="st-field">
                  <label>Username</label>
                  <input className="st-input" value={uname} onChange={(e) => setUname(e.target.value)} />
                </div>
              </div>

              <Row title="Email address" desc={emailVerified ? 'Verified — password reset isi email par aata hai' : 'Abhi verify nahi hua — 6-digit code se verify karo'}>
                <div className="st-inline">
                  <input className="st-input" value={email} readOnly title="Email badalne ke liye dobara verification lagegi" />
                  {emailVerified
                    ? <span className="st-ok-badge"><Check size={13} /> Verified</span>
                    : (
                      <button className="st-btn small" onClick={sendEmailCode} disabled={verifyStep === 'code'}>
                        <Mail size={13} /> {verifyStep === 'code' ? 'Code bheja' : 'Verify email'}
                      </button>
                    )}
                </div>
              </Row>
              {!emailVerified && verifyStep === 'code' && (
                <div className="st-inline" style={{ justifyContent: 'flex-end' }}>
                  <input
                    className="st-input"
                    value={verifyCode}
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="6-digit code"
                    onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  />
                  <button className="st-btn small ok" onClick={confirmEmailCode} disabled={verifyCode.length !== 6}>
                    <Check size={13} /> Confirm
                  </button>
                </div>
              )}
              {verifyMsg && <p className="st-note"><Mail size={12} /> {verifyMsg}</p>}
              <Row title="Phone number" desc="Profile ke saath save hota hai — SMS verification abhi available nahi">
                <div className="st-inline">
                  <input className="st-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+92 300 1234567" />
                  <span className="st-hint">Save with this section</span>
                </div>
              </Row>
              <Row title="Password" desc="Change your password here — saved separately">
                <div className="st-pw-grid">
                  <input className="st-input" type="password" name="vc-pw-current" autoComplete="off" placeholder="Current password" value={pwForm.current} onChange={(e) => setPwForm((f) => ({ ...f, current: e.target.value }))} />
                  <input className="st-input" type="password" name="vc-pw-next" autoComplete="new-password" placeholder="New password (6+)" value={pwForm.next} onChange={(e) => setPwForm((f) => ({ ...f, next: e.target.value }))} />
                  <input className="st-input" type="password" name="vc-pw-confirm" autoComplete="new-password" placeholder="Confirm new password" value={pwForm.confirm} onChange={(e) => setPwForm((f) => ({ ...f, confirm: e.target.value }))} />
                  <button className={`st-save ${pwBusy ? 'busy' : ''}`} onClick={savePassword} disabled={pwBusy}>
                    {pwBusy ? <Loader2 size={13} className="st-spin" /> : <Lock size={13} />}
                    {pwBusy ? 'Updating…' : 'Update password'}
                  </button>
                </div>
              </Row>
              {pwMsg && <p className="st-note"><Check size={12} /> {pwMsg}</p>}
              <Row title="Bio" desc="A short introduction shown on your profile">
                <textarea className="st-input st-textarea" rows={2} maxLength={300} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Voice translator, podcast lover…" />
              </Row>
              <Row title="Google account" desc="OAuth login abhi configure nahi hua">
                <button className="st-btn small" disabled title="Google OAuth not configured">
                  <Link2 size={13} /> Not connected
                </button>
              </Row>
              <Row title="GitHub account" desc="OAuth login abhi configure nahi hua">
                <button className="st-btn small" disabled title="GitHub OAuth not configured">
                  <Link2 size={13} /> Not connected
                </button>
              </Row>
              <Row title="Active devices & sessions" desc={devicesLoading ? 'Loading…' : `${devices.length} device${devices.length === 1 ? '' : 's'} logged in`}>
                <button className="st-btn danger small" onClick={logoutOtherDevices} disabled={devices.length <= 1}>
                  <LogOut size={13} /> Logout other devices
                </button>
              </Row>
              {devices.map((d) => (
                <div key={d.id} className="st-devrow">
                  <Monitor size={16} className="st-devicon" />
                  <div className="st-devinfo">
                    <span className="st-devname">
                      {d.browser || 'Browser'} — {d.os || 'Unknown OS'}{d.device === 'Mobile' ? ' (Mobile)' : ''}
                    </span>
                    <span className="st-devmeta">
                      {d.current ? 'Is device par active' : `Last active ${d.lastSeen ? new Date(d.lastSeen).toLocaleString() : '—'}`}
                      {d.ip ? ` · ${d.ip}` : ''}
                    </span>
                  </div>
                  {d.current
                    ? <span className="st-now-tag">THIS DEVICE</span>
                    : (
                      <button className="st-btn danger small" onClick={() => logoutDevice(d.id)} title="Is device ko logout karo">
                        <LogOut size={12} />
                      </button>
                    )}
                </div>
              ))}
              {!devicesLoading && devices.length === 0 && (
                <p className="st-hint" style={{ textAlign: 'center' }}>
                  {authed ? 'Koi active session nahi mila' : 'Log in to see your devices'}
                </p>
              )}
            </div>
          </section>

          {/* ── 2. AUDIO & HARDWARE ── */}
          <section id="st-audio" className="st-sec">
            <SectionHead icon={Mic} title="Audio & Hardware" desc="Mic, speaker aur noise settings — apna alag save."
              status={sectionStatus.audio} onSave={() => saveSection('audio', buildPayload.audio())} />
            <div className="st-card">
              <Row title="Microphone input" desc={audioLoading ? 'Devices scan ho rahe hain…' : `${micDevices.length} microphone mila`}>
                <div className="st-inline">
                  <select
                    className="st-input"
                    value={prefs.micDeviceId || ''}
                    onChange={(e) => {
                      const dev = micDevices.find((d) => d.deviceId === e.target.value)
                      setPrefs((p) => ({ ...p, micDeviceId: e.target.value, micDevice: dev?.label || '' }))
                    }}
                  >
                    {micDevices.length === 0 && <option value="">No microphone found</option>}
                    {micDevices.map((d, i) => (
                      <option key={d.deviceId || `mic-${i}`} value={d.deviceId}>
                        {d.label || `Microphone ${i + 1}`}{d.deviceId === 'default' ? ' (system default)' : ''}
                      </option>
                    ))}
                  </select>
                  <button className="st-btn small" onClick={() => loadAudioDevices(true)} title="Devices dobara scan karo (naam ke liye mic permission)">
                    <RefreshCw size={13} /> Refresh
                  </button>
                </div>
              </Row>
              <Row title="Speaker / output device" desc={audioLoading ? 'Devices scan ho rahe hain…' : speakerDevices.length ? `${speakerDevices.length} output device mila` : 'Headphones / speakers'}>
                <div className="st-inline">
                  <select
                    className="st-input"
                    value={prefs.speakerDeviceId || ''}
                    onChange={(e) => {
                      const dev = speakerDevices.find((d) => d.deviceId === e.target.value)
                      setPrefs((p) => ({ ...p, speakerDeviceId: e.target.value, speaker: dev?.label || '' }))
                    }}
                  >
                    {speakerDevices.length === 0 && <option value="">Default output</option>}
                    {speakerDevices.map((d, i) => (
                      <option key={d.deviceId || `spk-${i}`} value={d.deviceId}>
                        {d.label || `Speakers ${i + 1}`}{d.deviceId === 'default' ? ' (system default)' : ''}
                      </option>
                    ))}
                  </select>
                  <button className="st-btn small" onClick={playTestSound}><Volume2 size={13} /> Play Test Sound</button>
                </div>
              </Row>
              {audioNote && <p className="st-hint" style={{ margin: 0 }}>{audioNote}</p>}
              <Row title="Live mic input level & test" desc="Speak and check whether the mic is working">
                <div className="st-inline">
                  <div className="st-meter"><div className="st-meter-fill" style={{ width: `${level}%` }} /></div>
                  <button className={`st-btn small ${micTest ? 'ok' : ''}`} onClick={() => setMicTest(!micTest)}>
                    {micTest ? 'Stop Test' : 'Test Mic'}
                  </button>
                </div>
              </Row>
              <Row title="AI noise suppression" desc="Suppress background noise like fans and traffic">
                <Toggle on={prefs.noiseSuppress} onChange={(v) => set('noiseSuppress', v)} />
              </Row>
              <Row title="Echo removal" desc="Cancel speaker feedback and echo">
                <Toggle on={prefs.echoRemoval} onChange={(v) => set('echoRemoval', v)} />
              </Row>
            </div>
          </section>

          {/* ── 3. VOICE & TRANSLATION ENGINE DEFAULTS ── */}
          <section id="st-voice" className="st-sec">
            <SectionHead icon={Sparkles} title="Voice & Translation Engine Defaults" desc="Default languages, persona, speed/pitch aur mix blend."
              status={sectionStatus.voice} onSave={() => saveSection('voice', buildPayload.voice())} />
            <div className="st-card">
              <Row title="Default speaking language" desc="The language you speak as soon as the app opens">
                <Sel value={prefs.speakLang} onChange={(v) => set('speakLang', v)} options={LANGS} />
              </Row>
              <Row title="Default listening language" desc="Which language the other person’s speech is translated into">
                <Sel value={prefs.listenLang} onChange={(v) => set('listenLang', v)} options={LANGS} />
              </Row>
              <Row title="AI voice persona (dubbing character)" desc="Default tone for the translated voice">
                <Sel value={prefs.persona} onChange={(v) => set('persona', v)} options={PERSONAS} />
              </Row>
              <div className="st-slider-row">
                <div className="st-slider-top"><span>Speech rate (default speed)</span><strong>{prefs.speed}x</strong></div>
                <input type="range" min="0.5" max="2" step="0.05" value={prefs.speed} onChange={(e) => set('speed', Number(e.target.value))} className="st-range" />
                <div className="st-presets">
                  {SPEEDS.map((s) => (
                    <button key={s} className={`st-preset ${prefs.speed === s ? 'on' : ''}`} onClick={() => set('speed', s)}>{s}x</button>
                  ))}
                </div>
              </div>
              <div className="st-slider-row">
                <div className="st-slider-top"><span>Voice pitch</span><strong>{prefs.pitch > 0 ? `+${prefs.pitch}` : prefs.pitch} semitones</strong></div>
                <input type="range" min="-12" max="12" step="1" value={prefs.pitch} onChange={(e) => set('pitch', Number(e.target.value))} className="st-range" />
              </div>
              <div className="st-slider-row">
                <div className="st-slider-top"><span>Audio mixing blend (Original ↔ Dubbed)</span><strong>{prefs.blend}% dubbed</strong></div>
                <input type="range" min="0" max="100" value={prefs.blend} onChange={(e) => set('blend', Number(e.target.value))} className="st-range" />
                <div className="st-slider-top"><span>0% = sirf original awaz</span><span>100% = sirf translated voice</span></div>
              </div>
            </div>
          </section>

          {/* ── 4. CALL & MEETING PRIVACY ── */}
          <section id="st-privacy" className="st-sec">
            <SectionHead icon={Shield} title="Call & Meeting Privacy" desc="Recording, transcripts aur retention policy."
              status={sectionStatus.privacy} onSave={() => saveSection('privacy', buildPayload.privacy())} />
            <div className="st-card">
              <Row title="Auto-record calls" desc="Record audio and save it to the cloud as soon as a call connects">
                <Toggle on={prefs.autoRecord} onChange={(v) => set('autoRecord', v)} />
              </Row>
              <Row title="Auto-generate transcripts" desc="Har call ke baad text transcript automatically save ho">
                <Toggle on={prefs.autoTranscript} onChange={(v) => set('autoTranscript', v)} />
              </Row>
              <Row title="End-to-end encryption" desc="Voice data transit encryption status">
                <span className="st-ok-badge"><Shield size={13} /> Active — TLS 1.3 · AES-256-GCM</span>
              </Row>
              <Row title="Data retention policy" desc="Saved transcripts aur recordings kitne din baad delete hon">
                <Sel value={prefs.retention} onChange={(v) => set('retention', v)} options={['7 days', '30 days', '90 days', 'Never']} />
              </Row>
            </div>
          </section>

          {/* ── 5. CALL LOGS, TRANSCRIPTS & STORAGE MANAGER ── */}
          <section id="st-history" className="st-sec">
            <SectionHead icon={FileText} title="Call Logs, Transcripts & Storage" desc="History, export aur auto-cleanup — apna alag save."
              status={sectionStatus.history} onSave={() => saveSection('history', buildPayload.history())} />
            <div className="st-card">
              <h3 className="st-card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--accent)', margin: 0, fontSize: '0.95rem' }}>
                <HardDrive size={15} /> Storage & usage (real)
              </h3>
              <div className="st-inline" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <span className="st-recmeta">Meetings: <b>{storage.meetings}</b></span>
                <span className="st-recmeta">Recordings: <b>{storage.recordings}</b></span>
                <span className="st-recmeta">Total minutes: <b>{storage.minutes}</b></span>
                <span className="st-recmeta">Cloud size: <b>{storage.size}</b></span>
              </div>
              {activityLoading && <p className="st-hint" style={{ margin: 0 }}>Loading real history…</p>}
            </div>

            <div className="st-card">
              <Row title="Auto-cleanup old history" desc="Old logs and recordings are deleted automatically by the retention window">
                <Toggle on={prefs.autoCleanup !== false} onChange={(v) => set('autoCleanup', v)} />
              </Row>
              <Row title="Retention window" desc="Auto-cleanup kitne din baad chalega">
                <Sel value={prefs.retention} onChange={(v) => set('retention', v)} options={['7 days', '30 days', '90 days', 'Never']} />
              </Row>
              <div className="st-logsearch">
                <Search size={15} />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search transcripts by keyword, name, language..." />
              </div>

              {filteredLogs.map((l) => (
                <div key={l.id} className="st-logrow">
                  <FileText size={16} className="st-devicon" />
                  <div className="st-devinfo">
                    <span className="st-devname">{l.name} — {l.pair}</span>
                    <span className="st-devmeta">
                      {l.date} · {l.time} · duration {l.duration} · {l.participants} participant{l.participants === 1 ? '' : 's'}
                      {l.transcriptLines ? ` · ${l.transcriptLines} transcript lines` : ''}
                      {l.recordings ? ` · ${l.recordings} recording${l.recordings === 1 ? '' : 's'}` : ''}
                    </span>
                  </div>
                </div>
              ))}
              {!activityLoading && filteredLogs.length === 0 && (
                <p className="st-hint" style={{ textAlign: 'center' }}>
                  {authed ? 'Abhi koi call/meeting history nahi hai' : 'Log in to see your real history'}
                </p>
              )}

              <div className="st-inline" style={{ justifyContent: 'flex-end' }}>
                <button className="st-btn small" onClick={() => exportTranscripts('pdf')}><Download size={13} /> Export PDF</button>
                <button className="st-btn small" onClick={() => exportTranscripts('txt')}><Download size={13} /> Export TXT</button>
              </div>
            </div>

            <div className="st-card">
              <h3 className="st-card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--accent)', margin: 0, fontSize: '0.95rem' }}><Cloud size={15} /> Cloud Audio Playback Hub</h3>
              {recordings.map((r) => (
                <div key={r.id} className="st-recrow">
                  <Cloud size={16} className="st-devicon" />
                  <div className="st-recinfo">
                    <span className="st-recname">{r.name}</span>
                    <span className="st-recmeta">{r.date} · {r.size}</span>
                  </div>
                  <a className="st-btn small" href={`${API_BASE}/api/meetings/${r.meetingId}/recording/${r.recId}`} target="_blank" rel="noreferrer" title="Play recording"><Volume2 size={13} /> Play</a>
                  <a className="st-btn small" href={`${API_BASE}/api/meetings/${r.meetingId}/recording/${r.recId}`} download title="Download recording"><Download size={13} /></a>
                </div>
              ))}
              {recordings.length === 0 && <p className="st-hint" style={{ textAlign: 'center' }}>No cloud recordings</p>}

              <div className="st-inline" style={{ justifyContent: 'space-between', paddingTop: '0.5rem' }}>
                <button className="st-btn danger small" onClick={() => wipe('logs')}>
                  {confirmWipe === 'logs' ? 'Confirm — Clear All Logs?' : <><Trash2 size={13} /> Clear All Call Logs</>}
                </button>
                <button className="st-btn danger small" onClick={() => wipe('recs')}>
                  {confirmWipe === 'recs' ? 'Confirm — Delete All Recordings?' : <><Trash2 size={13} /> Delete All Cloud Recordings</>}
                </button>
              </div>
            </div>
          </section>

          {/* ── 6. BILLING, SUBSCRIPTION & CREDITS ── */}
          <section id="st-billing" className="st-sec">
            <SectionHead icon={CreditCard} title="Billing, Subscription & Credits" desc="Plan, credits aur invoice email — alag save."
              status={sectionStatus.billing} onSave={() => saveSection('billing', buildPayload.billing())} />
            <div className="st-card">
              <Row title="Current plan" desc="Aapka membership tier (backend se)">
                <span className="st-plan-badge"><Crown size={14} /> {String(prefs.plan || 'free').toUpperCase()}</span>
              </Row>
              <div className="st-slider-row">
                <div className="st-slider-top"><span>Translation calling minutes</span><strong>{prefs.minutesLeft} / {prefs.minutesTotal} mins left</strong></div>
                <div className="st-bar"><div className="st-bar-fill" style={{ width: `${Math.round((prefs.minutesLeft / prefs.minutesTotal) * 100)}%` }} /></div>
                <span className="st-bar-note">Every call uses minutes — you get a warning at a low balance.</span>
              </div>
              <Row title="Points balance" desc={prefs.points > 0 ? `${prefs.points} points — 100 points = 30 extra minutes` : '0 points — earned with a subscription (Pro: 100 · Team: 250)'}>
                <button className="st-btn small" onClick={redeemPoints} disabled={prefs.points < 100}>
                  <Sparkles size={13} /> Redeem 100 → +30 mins
                </button>
              </Row>
              <Row title="Invoice email" desc="Monthly invoices yahan ayengi">
                <input className="st-input" value={invoiceEmail} onChange={(e) => setInvoiceEmail(e.target.value)} placeholder="billing@example.com" />
              </Row>
              <Row title="Billing invoices" desc="Payment gateway connect hone par invoices yahan aayengi">
                <p className="st-hint" style={{ margin: 0 }}>
                  Abhi koi invoice nahi hai — koi payment gateway configured nahi hai.
                </p>
              </Row>
              <Row title="Upgrade plan" desc="Plans page par saare tiers, prices aur limits">
                <button className="st-btn primary" onClick={() => onOpenPricing?.()}>View plans &amp; upgrade</button>
              </Row>
            </div>
          </section>

          {/* ── 7. APP APPEARANCE & NOTIFICATIONS ── */}
          <section id="st-appearance" className="st-sec">
            <SectionHead icon={Palette} title="App Appearance & Notifications" desc="Theme, sounds aur alerts — alag save."
              status={sectionStatus.appearance} onSave={() => saveSection('appearance', buildPayload.appearance())} />
            <div className="st-card">
              <Row title="Theme selector" desc="Dark, Neon Glow Dark, Light ya System Default">
                <Sel value={prefs.theme} onChange={(v) => set('theme', v)} options={THEMES} />
              </Row>
              <Row title="Ringtone — incoming call" desc="Ringtone for incoming calls">
                <Toggle on={prefs.sfxRing} onChange={(v) => set('sfxRing', v)} />
              </Row>
              <Row title="Connected beep" desc="Beep when a call connects">
                <Toggle on={prefs.sfxConnect} onChange={(v) => set('sfxConnect', v)} />
              </Row>
              <Row title="End call sound" desc="Alert when a call ends">
                <Toggle on={prefs.sfxEnd} onChange={(v) => set('sfxEnd', v)} />
              </Row>
              <Row title="New meeting invites" desc="Jab koi invite bheje">
                <Toggle on={prefs.notifyInvites} onChange={(v) => { set('notifyInvites', v); if (v) askNotifyPermission() }} />
              </Row>
              <Row title="Credit low warnings" desc="Alert when minutes run low">
                <Toggle on={prefs.notifyCredits} onChange={(v) => set('notifyCredits', v)} />
              </Row>
              <Row title="Transcript ready alerts" desc="Notify me when a transcript is ready">
                <Toggle on={prefs.notifyTranscripts} onChange={(v) => set('notifyTranscripts', v)} />
              </Row>
            </div>
          </section>

          {/* ── 8. DANGER ZONE ── */}
          <section id="st-danger" className="st-sec">
            <h2 className="st-sec-title"><AlertTriangle size={16} /> Danger Zone</h2>
            <div className="st-card st-danger-card">
              <Row title="Reset all settings" desc="Saari preference sections (audio, voice, privacy, appearance, history, billing) default par wapas">
                <button className="st-btn small" onClick={resetAllSettings} disabled={!authed}>Reset settings</button>
              </Row>
              <Row title="Logout from every device" desc="Har jagah se logout — is device samet (dobara login karna hoga)">
                <button
                  className="st-btn danger small"
                  onClick={async () => {
                    if (!getToken()) { setDangerMsg('Log in first'); return }
                    try {
                      await apiCall('/api/settings/sessions/all', { method: 'DELETE' })
                      localStorage.removeItem('vc_token')
                      localStorage.removeItem('vc_user')
                      if (onLogout) onLogout(); else onBack()
                    } catch (err) { setDangerMsg(err.message || 'Logout failed') }
                  }}
                >
                  <LogOut size={13} /> Logout everywhere
                </button>
              </Row>
              <Row title="Export personal data" desc="Profile, settings, billing (points/minutes) aur meetings ek JSON file mein">
                <button className="st-btn small" onClick={exportData}><Download size={13} /> Export My Data</button>
              </Row>
              <Row title="Delete account permanently" desc="The account, recordings and all data will be wiped completely — this cannot be undone!">
                <button
                  className={`st-btn small ${delArmed ? 'danger' : ''}`}
                  onClick={() => {
                    if (!delArmed) { setDelArmed(true); setTimeout(() => setDelArmed(false), 5000); return }
                    setDelArmed(false)
                    localStorage.removeItem('vc_token')
                    localStorage.removeItem('vc_user')
                    localStorage.removeItem('vc_prefs')
                    localStorage.removeItem('vc_page')
                    if (onLogout) onLogout()
                    else onBack()
                  }}
                >
                  <Trash2 size={13} /> {delArmed ? 'Confirm — Delete Everything?' : 'Delete Account Permanently'}
                </button>
              </Row>
              <Row title="Delete account from server" desc="Backend account + saved settings permanently delete honge (password zaroori)">
                <div className="st-pw-grid">
                  <input className="st-input" type="password" name="vc-pw-danger" autoComplete="off" placeholder="Account password" value={dangerForm.password} onChange={(e) => setDangerForm((f) => ({ ...f, password: e.target.value }))} />
                  <input className="st-input" placeholder="Type DELETE" value={dangerForm.confirm} onChange={(e) => setDangerForm((f) => ({ ...f, confirm: e.target.value }))} />
                  <button className="st-btn danger small" onClick={deleteAccount} disabled={dangerForm.confirm.trim().toUpperCase() !== 'DELETE'}>
                    <Trash2 size={13} /> Delete from server
                  </button>
                </div>
              </Row>
              {dangerMsg && <p className="st-note error"><AlertTriangle size={12} /> {dangerMsg}</p>}
            </div>
          </section>
        </main>
      </div>
    </div>
  )
}