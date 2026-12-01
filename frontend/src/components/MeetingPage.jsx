import { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import {
  Video, VideoOff, Mic, MicOff, Users, MessageSquare, MonitorUp, Languages,
  PhoneOff, Lock, Unlock, Crown, Check, Download, FileText, Send, X,
  Shield, Globe2, Sparkles, Link2, Mail, Clock, AlertTriangle,
  Hand, Smile, UserPlus, RefreshCw, Search, ChevronDown, ArrowLeft,
  CalendarDays, CalendarPlus, CalendarCheck, Play, Trash2, Pencil, Copy,
  History as HistoryIcon, Timer, Plus, Radio, Pause,
  Volume2, VolumeX, ArrowRightLeft,
} from 'lucide-react'
import '../css/MeetingPage.css'
import { saveRecording, getRecording, deleteRecording, pruneRecordings } from '../services/meetingRecordings'
import {
  translateMeetingText, langLocale, transcriptToText, downloadTextFile,
  triggerDownload, printTranscript,
} from '../services/meetingNotes'
import apiClient from '../api/client'
import { consumePoints } from '../api/points'
import { readAvatar, PROFILE_EVENT } from '../api/profile'
import { speakDubbed, getVoicePrefs, VOICE_EVENT } from '../services/voicePrefs'
import { playConnectBeep, playEndSound, playRingtone, alertInvite, alertTranscript } from '../services/alerts'
const API_BASE = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:5000' : '')

/* Settings wali profile picture (camera off hone par tile/thumb/person list mein dikhti hai) */
const useMyAvatar = () => {
  const [avatar, setAvatar] = useState(() => readAvatar())
  useEffect(() => {
    const sync = () => setAvatar(readAvatar())
    window.addEventListener(PROFILE_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(PROFILE_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])
  return avatar
}

const LANGS = [
  'English', 'Hindi', 'Urdu', 'Spanish', 'French', 'Arabic', 'Japanese',
  'German', 'Chinese', 'Portuguese', 'Russian', 'Turkish', 'Korean', 'Italian',
]

const GRADS = [
  'linear-gradient(135deg,#2d8cff,#7c3aed)',
  'linear-gradient(135deg,#0ea5e9,#22c55e)',
  'linear-gradient(135deg,#f59e0b,#ef4444)',
  'linear-gradient(135deg,#8b5cf6,#ec4899)',
]

const REPLIES = [
  'Absolutely, I am ready.',
  'Sounds good — let us start.',
  'Perfecto, empezamos.',
]

const EMOJIS = ['👍', '❤️', '😂', '🎉', '👏', '✋']

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

/* translated voice playback — Settings wale persona / speed / pitch / blend ke saath */
const speakTranslation = (text, lang, rate) => speakDubbed(text, lang, { rate })

/* extract the VC-MT-1234 room ID from a full meeting link (lobby) */
const extractRoomId = (raw) => {
  const value = String(raw || '').trim()
  if (!value) return ''
  const match = value.match(/VC-MT-(\d{4})/i)
  if (match) return `VC-MT-${match[1]}`
  const digits = value.match(/^\d{4}$/)
  return digits ? `VC-MT-${digits[0]}` : ''
}

/* lobby only accepts a real link — bare room codes are rejected */
const extractLinkRoomId = (raw) => {
  const value = String(raw || '').replace(/\s+/g, '')
  if (!value) return ''
  const normalized = /^https?:\/\//i.test(value) ? value : `http://${value}`
  let url
  try { url = new URL(normalized) } catch { return '' }
  const pathToken = (url.pathname.match(/\/m\/([^/?#]+)/i) || [])[1]
    || url.searchParams.get('room')
    || url.searchParams.get('meeting')
    || (url.hash.match(/\/m\/([^/?#]+)/i) || [])[1]
    || ''
  if (!pathToken) return ''
  const code = pathToken.match(/VC-MT-(\d{4})/i)
  if (code) return `VC-MT-${code[1]}`
  const digits = pathToken.match(/^\d{4}$/)
  return digits ? `VC-MT-${digits[0]}` : ''
}

const newRoomId = () => 'VC-MT-' + Math.floor(1000 + Math.random() * 9000)

/* ── real shareable links: use the current origin so copied invites work ── */
const APP_ORIGIN = (() => {
  if (typeof window === 'undefined' || !window.location) return 'https://voiceconverter.app'
  const { origin, protocol } = window.location
  return !origin || origin === 'null' || protocol === 'file:' ? 'https://voiceconverter.app' : origin
})()

/* app can be served from the domain root or a sub-path (e.g. /app/m/VC-MT-1234) */
const APP_BASE_PATH = (() => {
  if (typeof window === 'undefined' || !window.location) return ''
  const path = window.location.pathname || '/'
  const cut = path.toLowerCase().indexOf('/m/')
  const base = cut > 0 ? path.slice(0, cut) : ''
  return base.replace(/\/+$/, '')
})()

const meetingLinkFor = (roomId) => `${APP_ORIGIN}${APP_BASE_PATH}/m/${roomId}`

/* keep the address bar in sync so the visible URL is always a working invite link */
const syncRoomUrl = (roomId) => {
  if (typeof window === 'undefined' || !window.history?.replaceState) return
  const target = roomId ? `${APP_BASE_PATH}/m/${roomId}` : `${APP_BASE_PATH}/`
  try {
    if (window.location.pathname !== target) window.history.replaceState(null, '', target)
  } catch { /* noop */ }
}

const storedUserName = () => {
  try {
    const user = JSON.parse(localStorage.getItem('vc_user') || 'null')
    return user?.name || user?.username || ''
  } catch {
    return ''
  }
}

const storedUserEmail = () => {
  try {
    const user = JSON.parse(localStorage.getItem('vc_user') || 'null')
    return String(user?.email || localStorage.getItem('vc_last_email') || '').toLowerCase().trim()
  } catch {
    return String(localStorage.getItem('vc_last_email') || '').toLowerCase().trim()
  }
}

const isEndedMeeting = (meeting) => Boolean(meeting && (
  meeting.status === 'ended'
  || meeting.endedAt
  || meeting.remote
  || String(meeting.id || '').startsWith('hist-')
))

/* MongoDB meeting → UI history entry */
const mapRemoteMeeting = (meeting, role) => ({
  id: meeting.clientId || meeting._id,
  clientId: meeting.clientId || meeting._id,
  remoteId: meeting._id,
  remote: true,
  role: meeting.role || role,
  roomId: meeting.roomId,
  title: meeting.title || 'Meeting',
  startedAt: meeting.startedAt,
  endedAt: meeting.endedAt,
  durationSecs: meeting.durationSecs || 0,
  participants: meeting.participants || 1,
  host: meeting.hostName || 'Host',
  hostName: meeting.hostName || '',
  hostEmail: meeting.hostEmail || '',
  attendeeName: meeting.attendeeName || '',
  attendeeEmail: meeting.attendeeEmail || '',
  languages: meeting.languages?.speak
    ? `${meeting.languages.speak} → ${meeting.languages.their || meeting.languages.listen} · ${meeting.languages.listen}`
    : 'Link meeting',
  speakLang: meeting.languages?.speak || '',
  listenLang: meeting.languages?.listen || '',
  defaultLanguage: meeting.languages?.default || 'English',
  transcript: meeting.transcript || [],
  transcriptCount: (meeting.transcript || []).length,
  recordings: (meeting.recordings || []).map((rec) => ({
    ...rec,
    remote: true,
    remoteMeetingId: meeting._id,
  })),
  recordingCount: (meeting.recordings || []).length,
  recordingEnabled: !!meeting.recordingEnabled,
  maxParticipants: meeting.maxParticipants || 0,
  status: 'ended',
})

/* ── meeting home data: upcoming schedule + past history ── */
const isoDay = (offset = 0) => {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return d.toISOString().slice(0, 10)
}
const daysAgo = (days, hour = 10) => {
  const d = new Date()
  d.setDate(d.getDate() - days)
  d.setHours(hour, 0, 0, 0)
  return d.toISOString()
}
const LOCAL_TZ = typeof Intl !== 'undefined'
  ? (Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')
  : 'UTC'

const HISTORY_SEED = [
  {
    id: 'hist-seed-1', roomId: 'VC-MT-5254', title: 'Family weekly sync',
    startedAt: daysAgo(1, 19), durationSecs: 28 * 60, participants: 4,
    host: 'Abrar', languages: 'Hindi → English · Urdu',
    defaultLanguage: 'English', maxParticipants: 10, autoTranslate: true, languageMode: 'each',
  },
  {
    id: 'hist-seed-2', roomId: 'VC-MT-4821', title: 'Design review · launch plan',
    startedAt: daysAgo(3, 11), durationSecs: 46 * 60, participants: 3,
    host: 'Abrar', languages: 'English → Spanish · Urdu',
    defaultLanguage: 'English', maxParticipants: 25, autoTranslate: true, languageMode: 'each',
  },
]

const SCHEDULE_SEED = [
  {
    id: 'sch-seed-1', roomId: 'VC-MT-7312', title: 'Product design review',
    date: isoDay(1), time: '10:00', duration: 30, timezone: LOCAL_TZ,
    invitees: [
      { email: 'sara@voiceconverter.app', lang: 'Urdu' },
      { email: 'omar@voiceconverter.app', lang: 'Arabic' },
    ],
    agenda: 'Walk through the new meeting hub and finalize the launch checklist.',
    repeat: 'weekly', waitingRoom: false, passcode: '', autoRecord: false,
    hostName: 'Abrar',
    defaultLanguage: 'English', maxParticipants: 25, autoTranslate: true, languageMode: 'each',
  },
  {
    id: 'sch-seed-2', roomId: 'VC-MT-9064', title: 'Client call · Spanish market',
    date: isoDay(2), time: '16:30', duration: 45, timezone: LOCAL_TZ,
    invitees: [{ email: 'elena@example.com', lang: 'Spanish' }],
    agenda: 'Demo live translation and discuss the pilot rollout.',
    repeat: 'none', waitingRoom: false, passcode: '', autoRecord: true,
    hostName: 'Abrar',
    defaultLanguage: 'Spanish', maxParticipants: 50, autoTranslate: true, languageMode: 'each',
  },
]

const HISTORY_KEY = 'vc_meeting_history'
const SCHEDULE_KEY = 'vc_meeting_scheduled'

const loadMeetings = (key, seed) => {
  try {
    const stored = localStorage.getItem(key)
    if (stored) {
      const parsed = JSON.parse(stored)
      if (Array.isArray(parsed)) return parsed
    }
  } catch { /* use seed */ }
  return seed
}

const normalizeInvitees = (list = []) => (Array.isArray(list) ? list : [])
  .map((item, i) => (typeof item === 'string'
    ? { email: item, lang: 'English' }
    : { email: item?.email || item?.name || `Invitee ${i + 1}`, lang: item?.lang || 'English' }))
  .filter((item) => item.email)

/* ── scheduled meeting time window (start + duration = auto-end time) ── */
const meetingStartMs = (meeting) => {
  if (!meeting?.date || !meeting?.time) return 0
  const ms = new Date(`${meeting.date}T${meeting.time}:00`).getTime()
  return Number.isNaN(ms) ? 0 : ms
}
const meetingEndMs = (meeting) => {
  const start = meetingStartMs(meeting)
  if (!start) return 0
  return start + Math.max(1, Number(meeting.duration) || 30) * 60000
}
const timeWindowOf = (meeting) => {
  const startMs = meetingStartMs(meeting)
  const endMs = meetingEndMs(meeting)
  return startMs && endMs ? { startMs, endMs } : null
}
const clockFromMs = (ms) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
const countdownText = (secs) => {
  const total = Math.max(0, Math.round(secs))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return h
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`
}

/* ── only the invited people ever appear in a room ── */
const displayNameFromEmail = (email) => {
  const base = String(email || '').split('@')[0].replace(/[._-]+/g, ' ').trim()
  const name = base.replace(/\b\w/g, (c) => c.toUpperCase())
  return name || 'Guest'
}

const participantsForRoom = (meeting, { joinMode = 'start', guestEmail = '' } = {}) => {
  if (!meeting) return []
  const invitees = normalizeInvitees(meeting.invitees)
  const capacity = Math.max(2, Number(meeting.maxParticipants) || 25)
  const list = []
  if (joinMode !== 'start') {
    /* guests see the host (not themselves) plus the other invitees */
    list.push({
      email: 'host',
      name: meeting.hostName || meeting.host || storedUserName() || 'Host',
      lang: meeting.defaultLanguage || 'English',
      host: true,
    })
  }
  invitees.forEach((inv) => {
    if (joinMode !== 'start' && guestEmail && inv.email.toLowerCase() === guestEmail.toLowerCase()) return
    list.push({ email: inv.email, name: displayNameFromEmail(inv.email), lang: inv.lang || 'English', host: false })
  })
  return list.slice(0, Math.max(0, capacity - 1)).map((inv, i) => ({
    id: `inv-${i}-${inv.email}`,
    email: inv.email,
    name: inv.name,
    listens: inv.lang,
    micOn: false,
    camOn: false,
    host: inv.host,
    bg: GRADS[(i + 1) % GRADS.length],
  }))
}

const chatSeedFor = (parts = []) => parts.slice(0, 2).map((p, i) => ({
  id: `seed-${i + 1}`,
  name: p.name,
  text: i === 0 ? 'Is everyone here? Shall we start the meeting?' : 'Yes, joining now 👍',
  time: now(),
}))

/* ── cross-tab room channel: waiting room admit / deny ── */
const roomChannelName = (roomId) => `vc-meeting-room-${roomId}`
const channelSupported = () => typeof window !== 'undefined' && 'BroadcastChannel' in window
const clientId = () => {
  try {
    let id = sessionStorage.getItem('vc_meeting_client')
    if (!id) {
      id = `cli-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`
      sessionStorage.setItem('vc_meeting_client', id)
    }
    return id
  } catch {
    return `cli-${Math.random().toString(36).slice(2, 10)}`
  }
}

const durationText = (secs = 0) => {
  const mins = Math.max(1, Math.round(secs / 60))
  return mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60 ? `${mins % 60}m` : ''}`.trim() : `${mins} min`
}
const dateText = (iso) => new Date(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
const timeText = (iso) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
const scheduledDateText = (date) => new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
const clockText = (time) => {
  const [h, m] = String(time || '00:00').split(':').map(Number)
  const d = new Date()
  d.setHours(h || 0, m || 0, 0, 0)
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}
const normalizeDateValue = (raw) => {
  const value = String(raw || '').trim()
  const digits = value.replace(/\D/g, '')
  if (digits.length === 8) return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`
  return value.slice(0, 10)
}
const normalizeTimeValue = (raw) => {
  const value = String(raw || '').trim()
  if (/^\d{1,2}:\d{2}$/.test(value)) {
    const [h, m] = value.split(':')
    return `${h.padStart(2, '0')}:${m}`
  }
  const digits = value.replace(/\D/g, '')
  if (digits.length === 4) return `${digits.slice(0, 2)}:${digits.slice(2)}`
  if (digits.length === 3) return `0${digits[0]}:${digits.slice(1)}`
  return value.slice(0, 5)
}
const isValidDateValue = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(`${value}T00:00:00`).getTime())
const isValidTimeValue = (value) => /^\d{2}:\d{2}$/.test(value)
  && Number(value.slice(0, 2)) < 24 && Number(value.slice(3, 5)) < 60

/* numbers typed in the schedule form: keep whatever the user types, clamp on blur */
const clampInt = (value, min, max, fallback = 0) => {
  if (value === '' || value === null || value === undefined) return fallback
  const n = Math.round(Number(value))
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

/* ── 12-hour clock helpers: the schedule form shows HH:MM + AM/PM, storage stays 24-hour ── */
const splitClockValue = (raw) => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(raw || '').trim())
  if (!match) return null
  const hour = Number(match[1])
  const minute = Number(match[2])
  if (!Number.isFinite(hour) || !Number.isFinite(minute) || hour > 23 || minute > 59) return null
  return {
    time: `${String(hour % 12 === 0 ? 12 : hour % 12).padStart(2, '0')}:${match[2]}`,
    meridiem: hour >= 12 ? 'PM' : 'AM',
  }
}
const clockPatchFromInput = (raw, meridiem) => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(normalizeTimeValue(raw))
  if (!match) return {}
  const hour = Number(match[1])
  const minute = match[2]
  let part = meridiem === 'PM' ? 'PM' : 'AM'
  let hour12 = hour
  if (hour > 23) hour12 = 12
  else if (hour > 12) { part = 'PM'; hour12 = hour - 12 }
  else if (hour === 0) hour12 = 12
  return { time: `${String(hour12).padStart(2, '0')}:${minute}`, meridiem: part }
}
const mergeClockValue = (time, meridiem) => {
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(String(time || '').trim())
  if (!match) return ''
  const hour12 = Math.min(12, Math.max(1, Number(match[1]) || 12))
  const hour = (hour12 % 12) + (meridiem === 'PM' ? 12 : 0)
  return `${String(hour).padStart(2, '0')}:${match[2]}`
}

/* ── searchable language picker (search box inside the select) ── */
function LangPicker({ label, value, onChange, disabled = false, allowCustom = false, className = '' }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const wrapRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const t = setTimeout(() => inputRef.current?.focus(), 30)
    return () => clearTimeout(t)
  }, [open])

  const filtered = LANGS.filter((l) => l.toLowerCase().includes(query.trim().toLowerCase()))
  const typed = query.trim()
  const showCustom = allowCustom
    && typed.length >= 2
    && !LANGS.some((l) => l.toLowerCase() === typed.toLowerCase())

  const pick = (lang) => {
    onChange(lang)
    setOpen(false)
    setQuery('')
  }

  return (
    <div className={`zm-field zm-langpicker ${className}`.trim()} ref={wrapRef}>
      <span>{label}</span>

      <button
        type="button"
        className={`zm-langpicker-btn ${open ? 'open' : ''}`}
        onClick={() => { setOpen((v) => !v); setQuery('') }}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
      >
        <Languages size={13} />
        <span className="zm-langpicker-value">{value}</span>
        <ChevronDown size={14} className="zm-langpicker-caret" />
      </button>

      {open && (
        <div className="zm-langpicker-pop">
          <div className="zm-langpicker-search">
            <Search size={14} />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return
                if (filtered[0]) pick(filtered[0])
                else if (showCustom) pick(typed)
              }}
              placeholder="Search or add a language…"
              aria-label={`Search ${label}`}
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label="Clear search">
                <X size={13} />
              </button>
            )}
          </div>

          <div className="zm-langpicker-list" role="listbox">
            {filtered.length === 0 && !showCustom && <p className="zm-langpicker-empty">No languages found</p>}
            {showCustom && (
              <button
                type="button"
                className="zm-langpicker-opt custom"
                onClick={() => pick(typed)}
                role="option"
                aria-selected={typed === value}
              >
                <span><Plus size={12} /> Use “{typed}”</span>
                {typed === value && <Check size={13} />}
              </button>
            )}
            {filtered.map((l) => (
              <button
                type="button"
                key={l}
                className={`zm-langpicker-opt ${l === value ? 'active' : ''}`}
                onClick={() => pick(l)}
                role="option"
                aria-selected={l === value}
              >
                <span>{l}</span>
                {l === value && <Check size={13} />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/* ── Zoom-style multi-language meeting room (pre-join → live → minutes) ── */
export default function MeetingPage({ onBack, initialRoomId = '', onOpenPricing }) {
  const [stage, setStage] = useState('lobby')
  const [joinMode, setJoinMode] = useState('join')
  const [roomInput, setRoomInput] = useState('')
  const [lobbyError, setLobbyError] = useState('')
  const [nameError, setNameError] = useState('')
  const [showSummary, setShowSummary] = useState(false)
  const [roomId, setRoomId] = useState(newRoomId)
  const link = meetingLinkFor(roomId)

  /* meeting home: history, upcoming schedule, details + schedule form */
  const [meetingTitle, setMeetingTitle] = useState('Instant meeting')
  const [meetingDefaultLanguage, setMeetingDefaultLanguage] = useState('English')
  const [meetingLanguageMode, setMeetingLanguageMode] = useState('each')
  const [meetingAutoTranslate, setMeetingAutoTranslate] = useState(true)
  const [meetingCapacity, setMeetingCapacity] = useState(25)
  const [meetingHistory, setMeetingHistory] = useState(() => loadMeetings(HISTORY_KEY, HISTORY_SEED))
  const [scheduledMeetings, setScheduledMeetings] = useState(() => loadMeetings(SCHEDULE_KEY, SCHEDULE_SEED))
  const [remoteHistory, setRemoteHistory] = useState({ hosted: [], attended: [] })
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyLoaded, setHistoryLoaded] = useState(false)
  const [historyNotice, setHistoryNotice] = useState('')
  const [hubTab, setHubTab] = useState('upcoming')
  const [recordEnabled, setRecordEnabled] = useState(false)
  const [mongoStatus, setMongoStatus] = useState('')
  const currentEmail = storedUserEmail()
    || `guest:${(storedUserName() || 'you').toLowerCase().replace(/\s+/g, '')}`
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [scheduleDraft, setScheduleDraft] = useState(null)
  const [scheduleError, setScheduleError] = useState('')
  const [detailsMeeting, setDetailsMeeting] = useState(null)
  const [detailsNotice, setDetailsNotice] = useState('')
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  /* access control: passcode + invite gate, waiting room, scheduled time window */
  const [roomMeeting, setRoomMeeting] = useState(null)
  const [roomInvitees, setRoomInvitees] = useState([])
  const [joinIdentity, setJoinIdentity] = useState(null)
  const [joinRequests, setJoinRequests] = useState([])
  const [waitingInfo, setWaitingInfo] = useState(null)
  const [waitDenied, setWaitDenied] = useState(false)
  const [waitEnded, setWaitEnded] = useState(false)
  const [waitSeconds, setWaitSeconds] = useState(0)
  const [roomWindow, setRoomWindow] = useState(null)
  const [timeLeft, setTimeLeft] = useState(null)
  const [endReason, setEndReason] = useState('')
  /* plan limits — free: 10 min · 2 people (backend se aata hai) */
  const [planInfo, setPlanInfo] = useState({ plan: 'free', minutes: 10, participants: 2 })
  const [planToast, setPlanToast] = useState('')
  const planToastTimer = useRef(null)
  const showPlanToast = (msg) => {
    setPlanToast(msg)
    if (planToastTimer.current) clearTimeout(planToastTimer.current)
    planToastTimer.current = setTimeout(() => setPlanToast(''), 5000)
  }
  const planWarnedRef = useRef(false)
  /* subscribe-first gate (people > plan seats / time > plan minutes) */
  const [planLock, setPlanLock] = useState('')

  useEffect(() => {
    let cancelled = false
    const token = (() => { try { return localStorage.getItem('vc_token') || '' } catch { return '' } })()
    apiClient.get('/api/billing', { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then(({ data }) => {
        if (cancelled || !data) return
        const limits = data.limits || {}
        setPlanInfo({
          plan: data.plan || 'free',
          minutes: Number(limits.meetingMinutes || 10),
          participants: Number(limits.participants || 2),
        })
      })
      .catch(() => { /* guest → free limits */ })
    return () => { cancelled = true }
  }, [])

  /* identity + Voice Converter translation */
  const [name, setName] = useState(() => storedUserName())
  const currentName = name.trim() || storedUserName() || 'You'
  const [speakLang, setSpeakLang] = useState(() => getVoicePrefs().speakLang)
  const [theirLang, setTheirLang] = useState(() => {
    const vp = getVoicePrefs()
    return vp.speakLang === 'English' ? 'Urdu' : 'English'
  })
  const [listenLang, setListenLang] = useState(() => getVoicePrefs().listenLang)
  const [translationOn, setTranslationOn] = useState(true)
  const [voicePlayback, setVoicePlayback] = useState(true)
  const [aiMix, setAiMix] = useState(() => getVoicePrefs().blend)

  /* media + meeting controls */
  const [micOn, setMicOn] = useState(false)
  const [camOn, setCamOn] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [handRaised, setHandRaised] = useState(false)
  const [emojiOpen, setEmojiOpen] = useState(false)
  const [reaction, setReaction] = useState('')
  const [micLevel, setMicLevel] = useState(0)
  const [mediaError, setMediaError] = useState('')
  const [streamVersion, setStreamVersion] = useState(0)
  const streamRef = useRef(null)
  const screenStreamRef = useRef(null)
  const screenVideoRef = useRef(null)
  const mediaStartedRef = useRef(false)
  const datePickerRef = useRef(null)
  const channelRef = useRef(null)
  const endMeetingRef = useRef(null)

  /* room state */
  const [participants, setParticipants] = useState([])
  const [mutedAll, setMutedAll] = useState(false)
  const [locked, setLocked] = useState(false)
  const [panel, setPanel] = useState(null)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [seconds, setSeconds] = useState(0)
  const [speakerIdx, setSpeakerIdx] = useState(0)
  const [copied, setCopied] = useState('')
  const [inviteOpen, setInviteOpen] = useState(false)
  const chatEndRef = useRef(null)
  /* ── live transcript + meeting recording ── */
  const [transcript, setTranscript] = useState([])
  const transcriptRef = useRef([])
  const [speechError, setSpeechError] = useState('')
  const [speechListening, setSpeechListening] = useState(false)
  const recognitionRef = useRef(null)
  const speechStopRef = useRef(true)
  const stageRef = useRef(stage)
  const nameRef = useRef(name)
  const speakLangRef = useRef(speakLang)
  const listenLangRef = useRef(listenLang)
  const theirLangRef = useRef(theirLang)
  const voicePlaybackRef = useRef(voicePlayback)
  const translationOnRef = useRef(translationOn)
  const meetingTitleRef = useRef(meetingTitle)
  const roomIdRef = useRef(roomId)
  const secondsRef = useRef(seconds)

  const [recording, setRecording] = useState(false)
  const [recordingPaused, setRecordingPaused] = useState(false)
  const [recordingSecs, setRecordingSecs] = useState(0)
  const [recordingError, setRecordingError] = useState('')
  const [recordingNotice, setRecordingNotice] = useState('')
  const [sessionRecordings, setSessionRecordings] = useState([])
  const sessionRecordingsRef = useRef([])
  const recorderRef = useRef(null)
  const recChunksRef = useRef([])
  const recStreamRef = useRef(null)
  const recStartedAtRef = useRef(0)
  const recElapsedRef = useRef(0)
  const recPausedRef = useRef(false)
  const recTimerRef = useRef(null)
  const recCanvasRef = useRef(null)
  const recVideoRef = useRef(null)
  const recDrawRef = useRef(null)
  const recStopResolveRef = useRef(null)
  const recNoticeTimerRef = useRef(null)
  const [recordingBusy, setRecordingBusy] = useState('')
  const [recordReminder, setRecordReminder] = useState(false)
  const recBusyRef = useRef(false)
  const [activeRecording, setActiveRecording] = useState(null)
  const endGuardRef = useRef(false)
  const sessionTokenRef = useRef(0)
  const autoEnterRef = useRef(false)
  const startMeetingRef = useRef(null)
  const startingMeetingRef = useRef(false)
  const lastEntryRef = useRef('')
  const lastRemoteIdRef = useRef('')
  const savedMeetingIdsRef = useRef(new Set())
  const [noteDraft, setNoteDraft] = useState('')



  /* ── REAL camera + mic via getUserMedia ── */
  const attachStream = useCallback((el) => {
    if (!el) return
    if (streamRef.current) {
      el.srcObject = streamRef.current
      el.play().catch(() => {})
    }
  }, [])

  const mediaErrText = (err, kind) => {
    const name = err?.name || ''
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      return `${kind} permission was blocked — allow it in the browser address bar, then try again.`
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return `No ${kind.toLowerCase()} device found — connect a device and try again.`
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return `${kind} is being used by another app — close it and try again.`
    }
    return `${kind} could not start (${name || 'unknown error'}).`
  }
  /* ── live transcript (every final spoken sentence) ── */
  function syncTranscript(next) {
    transcriptRef.current = next
    setTranscript(next)
  }

  function appendTranscript(entry) {
    const line = {
      id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      at: Date.now(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      kind: 'speech',
      speaker: nameRef.current?.trim() || 'You',
      lang: speakLangRef.current,
      ...entry,
    }
    syncTranscript([...transcriptRef.current, line].slice(-800))
    return line
  }

  async function translateTranscriptLine(line) {
    const target = listenLangRef.current
    if (!line?.text || !target) return
    if (target === line.lang) {
      /* same language — original hi sunai dena hai (koi TTS audio na ho to text bolo) */
      if (line.kind === 'remote' && voicePlaybackRef.current && translationOnRef.current) {
        speakTranslation(line.text, line.lang)
      }
      return
    }
    const translated = await translateMeetingText(line.text, line.lang, target)
    if (!translated) return
    const next = transcriptRef.current.map((item) => (
      item.id === line.id ? { ...item, translated } : item
    ))
    syncTranscript(next)
    /* "You hear them in" — remote line ka translated voice bhi sunao */
    if (line.kind === 'remote' && voicePlaybackRef.current && translationOnRef.current) {
      speakTranslation(translated, target)
    }
  }

  function stopSpeech() {
    speechStopRef.current = true
    setSpeechListening(false)
    const recognition = recognitionRef.current
    recognitionRef.current = null
    try { recognition?.stop() } catch { /* noop */ }
    try { recognition?.abort() } catch { /* noop */ }
  }

  function startSpeech() {
    if (typeof window === 'undefined') return
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) {
      setSpeechError('Live script needs Chrome or Edge (Web Speech API).')
      return
    }
    if (recognitionRef.current) return
    speechStopRef.current = false
    const recognition = new SR()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = langLocale(speakLangRef.current)
    recognition.onstart = () => { setSpeechListening(true); setSpeechError('') }
    recognition.onresult = (event) => {
      let finalText = ''
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        if (event.results[i].isFinal) finalText += `${event.results[i][0]?.transcript || ''} `
      }
      const text = finalText.replace(/\s+/g, ' ').trim()
      if (!text) return
      const line = appendTranscript({ text })
      translateTranscriptLine(line)
      /* aap ki awaaz unki zabaan me room me bhejo (dusre tab/guest ke liye) */
      if (translationOnRef.current && theirLangRef.current && theirLangRef.current !== speakLangRef.current) {
        translateMeetingText(text, speakLangRef.current, theirLangRef.current)
          .then((tr) => {
            if (!tr) return
            sendToRoom({
              type: 'transcript',
              clientId: clientId(),
              name: currentName,
              lang: speakLangRef.current,
              target: theirLangRef.current,
              text,
              translated: tr,
            })
          })
          .catch(() => { /* translation optional */ })
      }
    }
    recognition.onerror = (event) => {
      if (event.error === 'aborted' || event.error === 'no-speech') return
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        speechStopRef.current = true
        setSpeechError('Microphone permission is blocked — allow it so every spoken word can be saved.')
      } else {
        setSpeechError(`Live script error: ${event.error}`)
      }
    }
    recognition.onend = () => {
      setSpeechListening(false)
      recognitionRef.current = null
      if (!speechStopRef.current && stageRef.current === 'live') {
        setTimeout(() => {
          if (!speechStopRef.current && stageRef.current === 'live' && !recognitionRef.current) {
            startSpeech()
          }
        }, 450)
      }
    }
    recognitionRef.current = recognition
    try { recognition.start() } catch { recognitionRef.current = null }
  }


  /* ── real meeting recording (canvas video + mic audio) ── */
  function notifyRecording(message) {
    if (recNoticeTimerRef.current) clearTimeout(recNoticeTimerRef.current)
    setRecordingNotice(message)
    recNoticeTimerRef.current = setTimeout(() => setRecordingNotice(''), 5000)
  }

  /* total recorded time = finished segments + the segment currently running */
  function recordedMs() {
    const running = recPausedRef.current || !recStartedAtRef.current
      ? 0
      : Math.max(0, Date.now() - recStartedAtRef.current)
    return Math.max(0, recElapsedRef.current + running)
  }

  function startRecordingClock() {
    if (recTimerRef.current) { clearInterval(recTimerRef.current); recTimerRef.current = null }
    recTimerRef.current = setInterval(() => {
      setRecordingSecs(Math.floor(recordedMs() / 1000))
    }, 1000)
  }

  function releaseRecorder() {
    if (recTimerRef.current) { clearInterval(recTimerRef.current); recTimerRef.current = null }
    if (recDrawRef.current) { cancelAnimationFrame(recDrawRef.current); recDrawRef.current = null }
    const held = recStreamRef.current
    if (held) {
      held.canvasStream?.getTracks().forEach((track) => track.stop())
      try { held.video.pause(); held.video.srcObject = null } catch { /* noop */ }
    }
    recStreamRef.current = null
    recCanvasRef.current = null
    recVideoRef.current = null
    recorderRef.current = null
    recStopResolveRef.current = null
    recElapsedRef.current = 0
    recPausedRef.current = false
    recStartedAtRef.current = 0
    setRecordingPaused(false)
    setRecording(false)
    setRecordingSecs(0)
  }

  async function buildRecorderStream() {
    const source = streamRef.current
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    const ctx = canvas.getContext('2d')
    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    if (source) {
      video.srcObject = source
      video.play().catch(() => { /* placeholder is drawn instead */ })
    }
    recCanvasRef.current = canvas
    recVideoRef.current = video

    const draw = () => {
      if (recCanvasRef.current !== canvas) return
      const w = canvas.width
      const h = canvas.height
      const grad = ctx.createLinearGradient(0, 0, w, h)
      grad.addColorStop(0, '#0a0a0c')
      grad.addColorStop(1, '#121a2b')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, w, h)

      if (video.readyState >= 2 && video.videoWidth) {
        const scale = Math.max(w / video.videoWidth, h / video.videoHeight)
        const vw = video.videoWidth * scale
        const vh = video.videoHeight * scale
        ctx.drawImage(video, (w - vw) / 2, (h - vh) / 2, vw, vh)
      } else {
        ctx.fillStyle = 'rgba(45,140,255,0.2)'
        ctx.beginPath()
        ctx.arc(w / 2, h / 2 - 30, 110, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#f4f4f5'
        ctx.textAlign = 'center'
        ctx.font = '700 64px Segoe UI, Arial, sans-serif'
        ctx.fillText((nameRef.current || 'You').charAt(0).toUpperCase(), w / 2, h / 2 + 2)
      }

      ctx.fillStyle = 'rgba(0,0,0,0.62)'
      ctx.fillRect(0, h - 96, w, 96)
      ctx.textAlign = 'left'
      ctx.fillStyle = '#fff'
      ctx.font = '700 28px Segoe UI, Arial, sans-serif'
      ctx.fillText(meetingTitleRef.current || 'Voice Converter meeting', 32, h - 52)
      ctx.fillStyle = '#9ca3af'
      ctx.font = '500 20px Segoe UI, Arial, sans-serif'
      ctx.fillText(`${roomIdRef.current} · ${fmt(secondsRef.current)} · ${nameRef.current || 'You'}`, 32, h - 22)
      ctx.textAlign = 'right'
      ctx.fillStyle = '#e5484d'
      ctx.beginPath()
      ctx.arc(w - 150, h - 58, 9, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#fff'
      ctx.font = '700 20px Segoe UI, Arial, sans-serif'
      ctx.fillText('REC', w - 32, h - 51)
      recDrawRef.current = requestAnimationFrame(draw)
    }
    draw()

    const canvasStream = canvas.captureStream(15)
    const audioTracks = source ? source.getAudioTracks() : []
    const stream = new MediaStream([...canvasStream.getVideoTracks(), ...audioTracks])
    recStreamRef.current = { stream, canvasStream, video }
    return stream
  }


  async function startRecording() {
    if (joinMode !== 'start') {
      setRecordingError('Only the host can start a meeting recording.')
      return
    }
    if (recorderRef.current) return
    const token = sessionTokenRef.current
    setRecordingError('')
    if (!streamRef.current) {
      setRecordingError('Mic/camera is not ready — recording could not start.')
      return
    }
    if (typeof MediaRecorder === 'undefined') {
      setRecordingError('Recording is not supported in this browser.')
      return
    }
    if (typeof HTMLCanvasElement === 'undefined' || !HTMLCanvasElement.prototype.captureStream) {
      setRecordingError('This browser cannot record the meeting video.')
      return
    }
    try {
      const stream = await buildRecorderStream()
      if (token !== sessionTokenRef.current) {
        releaseRecorder()
        return
      }
      const mimeType = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
        'audio/webm',
      ].find((type) => !MediaRecorder.isTypeSupported || MediaRecorder.isTypeSupported(type)) || ''
      const recorder = new MediaRecorder(
        stream,
        mimeType
          ? { mimeType, videoBitsPerSecond: 1200000 }
          : { videoBitsPerSecond: 1200000 }
      )
      recChunksRef.current = []
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size) recChunksRef.current.push(event.data)
      }
      recorder.onstop = () => {
        const blob = new Blob(recChunksRef.current, { type: mimeType || 'video/webm' })
        recChunksRef.current = []
        const resolve = recStopResolveRef.current
        recStopResolveRef.current = null
        if (!resolve) {
          releaseRecorder()
          setRecordingError('Recording stopped unexpectedly — that clip was not saved.')
          return
        }
        resolve(blob)
      }
      recorder.onerror = () => {
        const resolve = recStopResolveRef.current
        recStopResolveRef.current = null
        releaseRecorder()
        resolve?.(null)
        setRecordingError('Recording stopped unexpectedly.')
      }
      recorderRef.current = recorder
      setRecordEnabled(true)
      setRecordReminder(false)
      recElapsedRef.current = 0
      recPausedRef.current = false
      setRecordingPaused(false)
      recStartedAtRef.current = Date.now()
      recorder.start(1000)
      setRecording(true)
      setRecordingSecs(0)
      startRecordingClock()
      notifyRecording('Recording started — the video will be saved to meeting history.')
    } catch (err) {
      releaseRecorder()
      setRecordingError(`Recording could not start (${err?.message || 'unknown error'}).`)
    }
  }

  function finalizeRecording() {
    return new Promise((resolve) => {
      const recorder = recorderRef.current
      if (!recorder || recorder.state === 'inactive') {
        releaseRecorder()
        resolve(null)
        return
      }
      const totalMs = recordedMs()
      let settled = false
      let fallback = null
      const finish = (value) => {
        if (settled) return
        settled = true
        if (fallback) clearTimeout(fallback)
        resolve(value)
      }
      fallback = setTimeout(() => {
        releaseRecorder()
        finish(null)
        setRecordingError('Recording took too long to save — video was skipped.')
      }, 6000)
      recStopResolveRef.current = (blob) => {
        const secs = Math.max(1, Math.round(totalMs / 1000))
        const mime = blob?.type || recorder.mimeType || 'video/webm'
        const record = {
          id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          blob,
          mime,
          secs,
          size: blob?.size || 0,
          createdAt: new Date().toISOString(),
        }
        releaseRecorder()
        if (!blob || !blob.size) {
          setRecordingError('Recording was empty — nothing was saved.')
          finish(null)
          return
        }
        finish(record)
      }
      try { recorder.stop() } catch {
        releaseRecorder()
        finish(null)
      }
    })
  }

  async function persistRecording(record) {
    if (!record?.blob) return null
    const meta = {
      id: record.id,
      mime: record.mime,
      secs: record.secs,
      size: record.size,
      createdAt: record.createdAt,
    }
    try {
      await saveRecording({ ...meta, blob: record.blob })
      sessionRecordingsRef.current = [...sessionRecordingsRef.current, meta]
      setSessionRecordings(sessionRecordingsRef.current)
      return meta
    } catch {
      setRecordingError('Recording could not be saved (browser storage is full).')
      return null
    }
  }

  /* pause keeps the same clip alive — nothing is saved and nothing is lost */
  function pauseRecording() {
    const recorder = recorderRef.current
    if (!recorder || recorder.state !== 'recording') return
    try {
      recorder.pause()
    } catch {
      setRecordingError('This browser cannot pause the recording.')
      return
    }
    recElapsedRef.current = recordedMs()
    recPausedRef.current = true
    recStartedAtRef.current = 0
    if (recTimerRef.current) { clearInterval(recTimerRef.current); recTimerRef.current = null }
    setRecordingSecs(Math.floor(recElapsedRef.current / 1000))
    setRecordingPaused(true)
    notifyRecording('Recording paused — press Resume to carry on. It is saved when you leave the meeting.')
  }

  /* resume continues the very same recording instead of starting a new one */
  function resumeRecording() {
    const recorder = recorderRef.current
    if (!recorder || recorder.state !== 'paused') return
    try {
      recorder.resume()
    } catch {
      setRecordingError('This browser cannot resume the recording.')
      return
    }
    recPausedRef.current = false
    recStartedAtRef.current = Date.now()
    setRecordingPaused(false)
    startRecordingClock()
    notifyRecording('Recording resumed — it continues in the same clip.')
  }

  /* one button does it all: Record → Pause → Resume (never starts on its own) */
  async function toggleRecording() {
    if (joinMode !== 'start') return
    const recorder = recorderRef.current
    if (recorder) {
      if (recorder.state === 'paused') resumeRecording()
      else pauseRecording()
      return
    }
    if (recBusyRef.current) return
    recBusyRef.current = true
    try {
      await startRecording()
    } finally {
      recBusyRef.current = false
    }
  }


  function scriptFor(lines = transcriptRef.current, extra = {}) {
    return {
      title: meetingTitleRef.current || `Meeting ${roomIdRef.current}`,
      roomId: roomIdRef.current,
      startedAt: new Date(Date.now() - secondsRef.current * 1000).toISOString(),
      durationSecs: secondsRef.current,
      participants: participants.length + 1,
      speakLang,
      listenLang,
      transcript: lines,
      ...extra,
    }
  }

  function downloadScript(lines = transcriptRef.current, extra = {}) {
    const meeting = scriptFor(lines, extra)
    downloadTextFile(`${meeting.roomId || 'meeting'}-script.txt`, transcriptToText(meeting))
  }

  function saveScriptPdf(lines = transcriptRef.current, extra = {}) {
    const opened = printTranscript(scriptFor(lines, extra))
    if (!opened) {
      const message = 'Allow pop-ups to open the print / Save-as-PDF window.'
      setRecordingError(message)
      if (detailsMeeting) setDetailsNotice(message)
    }
  }

  function reportMediaError(message) {
    setRecordingError(message)
    if (detailsMeeting) setDetailsNotice(message)
  }

  async function playRecording(rec) {
    if (!rec?.id) return
    if (rec.remote && rec.remoteMeetingId) {
      setRecordingError('')
      setActiveRecording({
        id: rec.id,
        url: `${API_BASE}/api/meetings/${rec.remoteMeetingId}/recording/${rec.id}`,
        mime: rec.mime || 'video/webm',
      })
      return
    }
    try {
      setRecordingBusy(rec.id)
      setRecordingError('')
      const saved = await getRecording(rec.id)
      if (!saved?.blob) {
        reportMediaError('Recording file is no longer in this browser storage.')
        return
      }
      setActiveRecording({ id: rec.id, url: URL.createObjectURL(saved.blob), mime: saved.mime || rec.mime })
    } catch {
      reportMediaError('Recording could not be loaded.')
    } finally {
      setRecordingBusy('')
    }
  }

  async function downloadRecording(rec, room = roomIdRef.current) {
    if (!rec?.id) return
    if (rec.remote && rec.remoteMeetingId) {
      const anchor = document.createElement('a')
      anchor.href = `${API_BASE}/api/meetings/${rec.remoteMeetingId}/recording/${rec.id}?download=1`
      anchor.target = '_blank'
      anchor.rel = 'noopener'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      return
    }
    try {
      setRecordingBusy(rec.id)
      setRecordingError('')
      const saved = await getRecording(rec.id)
      if (!saved?.blob) {
        reportMediaError('Recording file is no longer in this browser storage.')
        return
      }
      triggerDownload(saved.blob, `${room || 'meeting'}-${rec.id}.webm`)
    } catch {
      reportMediaError('Recording could not be downloaded.')
    } finally {
      setRecordingBusy('')
    }
  }

  function clearActiveRecording() {
    setActiveRecording(null)
  }

  function resetTranscriptSession() {
    sessionTokenRef.current += 1
    lastEntryRef.current = ''
    lastRemoteIdRef.current = ''
    syncTranscript([])
    setSpeechError('')
    stopSpeech()
    sessionRecordingsRef.current = []
    setSessionRecordings([])
    setActiveRecording(null)
    setRecordingError('')
    setRecordingNotice('')
    if (recorderRef.current) releaseRecorder()
  }

  function addManualNote() {
    const text = noteDraft.trim()
    if (!text) return
    appendTranscript({
      kind: 'note',
      speaker: name.trim() || 'You',
      lang: speakLang,
      text,
    })
    setNoteDraft('')
    const latest = transcriptRef.current
    if (lastEntryRef.current) {
      setMeetingHistory((prev) => prev.map((meeting) => (
        meeting.id === lastEntryRef.current
          ? { ...meeting, transcript: latest, transcriptCount: latest.length }
          : meeting
      )))
    }
    if (lastRemoteIdRef.current) {
      setMongoStatus('Saving note…')
      apiClient.patch(`/api/meetings/${lastRemoteIdRef.current}`, { transcript: latest })
        .then(() => {
          setMongoStatus('Note saved.')
          loadRemoteHistory()
        })
        .catch(() => setMongoStatus('Note saved on this device — sync failed.'))
    } else {
      setMongoStatus('Note added to the script.')
    }
  }




  async function loadRemoteHistory() {
    setHistoryLoading(true)
    try {
      const [hostedRes, attendedRes] = await Promise.all([
        apiClient.get('/api/meetings', {
          params: {
            ownerKey: currentEmail,
            email: currentEmail.startsWith('guest:') ? '' : currentEmail,
            name: currentName,
            scope: 'hosted',
          },
        }),
        apiClient.get('/api/meetings', {
          params: {
            ownerKey: currentEmail,
            email: currentEmail.startsWith('guest:') ? '' : currentEmail,
            name: currentName,
            scope: 'attended',
          },
        }),
      ])
      const dedupe = (list = []) => {
        const seen = new Map()
        list.forEach((meeting) => {
          const key = meeting.clientId || meeting.remoteId || meeting.id
          if (key && !seen.has(key)) seen.set(key, meeting)
        })
        return [...seen.values()]
      }
      setRemoteHistory({
        hosted: dedupe((hostedRes.data || []).map((meeting) => mapRemoteMeeting(meeting, 'host'))),
        attended: dedupe((attendedRes.data || []).map((meeting) => mapRemoteMeeting(meeting, 'attendee'))),
      })
      setHistoryNotice('')
    } catch (err) {
      setHistoryNotice('Meeting history could not sync — showing the meetings saved on this device.')
    } finally {
      setHistoryLoading(false)
      setHistoryLoaded(true)
    }
  }

  async function saveMeetingToMongo(entry, recordings) {
    /* same session must never be saved twice — that is what created duplicate rows */
    if (!entry?.id || savedMeetingIdsRef.current.has(entry.id)) return
    savedMeetingIdsRef.current.add(entry.id)
    setMongoStatus('Saving meeting…')
    try {
      const payload = {
        clientId: entry.id,
        roomId: entry.roomId,
        title: entry.title,
        role: entry.role,
        ownerKey: currentEmail,
        ownerName: currentName,
        ownerRole: entry.role,
        hostName: entry.host,
        hostEmail: entry.hostEmail,
        attendeeName: entry.attendeeName,
        attendeeEmail: entry.attendeeEmail,
        startedAt: entry.startedAt,
        endedAt: entry.endedAt,
        durationSecs: entry.durationSecs,
        participants: entry.participants,
        languages: {
          speak: entry.speakLang,
          listen: entry.listenLang,
          their: entry.theirLang,
          default: entry.defaultLanguage,
        },
        transcript: entry.transcript || [],
        recordingEnabled: !!entry.recordingEnabled,
      }

      const { data } = await apiClient.post('/api/meetings', payload)
      const meetingId = data?.meeting?._id
      if (!meetingId) throw new Error('Meeting id missing from server')
      lastRemoteIdRef.current = meetingId
      /* Settings → "Transcript ready alerts" */
      alertTranscript('Transcript ready', `${payload.title || 'Meeting'} — ${(payload.transcript || []).length} lines save ho gayin`)

      const uploaded = []
      let failed = 0
      for (const rec of recordings) {
        const saved = await getRecording(rec.id)
        if (!saved?.blob) continue
        try {
          await apiClient.post(`/api/meetings/${meetingId}/recording`, saved.blob, {
            params: {
              recordingId: rec.id,
              mime: saved.mime || rec.mime || 'video/webm',
              secs: rec.secs || 0,
            },
            headers: { 'Content-Type': 'application/octet-stream' },
            maxBodyLength: Infinity,
            maxContentLength: Infinity,
          })
          uploaded.push({ ...rec, remote: true, remoteMeetingId: meetingId })
        } catch {
          failed += 1
        }
      }

      setSessionRecordings((prev) => prev.map((rec) => {
        const remote = uploaded.find((item) => item.id === rec.id)
        return remote ? { ...rec, remote: true, remoteMeetingId: meetingId } : rec
      }))
      setMeetingHistory((prev) => prev.map((meeting) => (
        meeting.id === entry.id
          ? { ...meeting, remoteId: meetingId, remote: true, recordings: uploaded.length ? uploaded : meeting.recordings }
          : meeting
      )))

      setMongoStatus(failed
        ? `Meeting saved — ${failed} recording${failed > 1 ? 's' : ''} could not be uploaded.`
        : 'Meeting saved.')
      /* make sure notes added during the upload are included too */
      apiClient.patch(`/api/meetings/${meetingId}`, { transcript: transcriptRef.current })
        .catch(() => { /* initial transcript is already saved */ })
      loadRemoteHistory()
    } catch {
      savedMeetingIdsRef.current.delete(entry.id)
      setMongoStatus('Meeting saved on this device — cloud sync failed.')
    }
  }

  const ensureAudio = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaError('Camera and microphone are not supported in this browser (HTTPS or localhost is required).')
      return false
    }
    if (!streamRef.current) streamRef.current = new MediaStream()
    const stream = streamRef.current
    const live = stream.getAudioTracks().filter((t) => t.readyState === 'live')
    if (live.length) {
      live.forEach((t) => { t.enabled = true })
      return true
    }
    try {
      const mic = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      })
      if (streamRef.current !== stream) {
        /* component unmounted / stream reset — do not leave orphan tracks */
        mic.getTracks().forEach((t) => t.stop())
        return false
      }
      mic.getAudioTracks().forEach((t) => stream.addTrack(t))
      setMediaError('')
      setStreamVersion((v) => v + 1)
      return true
    } catch (err) {
      setMediaError(mediaErrText(err, 'Microphone'))
      return false
    }
  }

  const ensureVideo = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaError('Camera is not supported in this browser (HTTPS or localhost is required).')
      return false
    }
    if (!streamRef.current) streamRef.current = new MediaStream()
    const stream = streamRef.current
    const live = stream.getVideoTracks().filter((t) => t.readyState === 'live')
    if (live.length) return true
    try {
      const cam = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
      })
      if (streamRef.current !== stream) {
        cam.getTracks().forEach((t) => t.stop())
        return false
      }
      cam.getVideoTracks().forEach((t) => stream.addTrack(t))
      setMediaError('')
      setStreamVersion((v) => v + 1)
      return true
    } catch (err) {
      setMediaError(mediaErrText(err, 'Camera'))
      return false
    }
  }

  const toggleMic = async () => {
    if (micOn) {
      streamRef.current?.getAudioTracks().forEach((t) => { t.enabled = false })
      setMicOn(false)
      return
    }
    const ok = await ensureAudio()
    if (ok) setMicOn(true)
  }

  const toggleCam = async () => {
    if (camOn) {
      const stream = streamRef.current
      if (stream) {
        stream.getVideoTracks().forEach((t) => { t.stop(); stream.removeTrack(t) })
      }
      setCamOn(false)
      setStreamVersion((v) => v + 1)
      return
    }
    const ok = await ensureVideo()
    if (ok) setCamOn(true)
  }

  const toggleMuteAll = () => {
    const next = !mutedAll
    setMutedAll(next)
    if (next) {
      streamRef.current?.getAudioTracks().forEach((t) => { t.enabled = false })
      setMicOn(false)
    }
  }

  /* ── REAL screen sharing (getDisplayMedia) ── */
  const startShare = async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaError('Screen sharing is not supported in this browser — use Chrome or Edge.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 15 },
        audio: false,
      })
      const track = stream.getVideoTracks()[0]
      if (track) {
        track.addEventListener('ended', () => {
          screenStreamRef.current = null
          setSharing(false)
        })
      }
      screenStreamRef.current = stream
      setMediaError('')
      setPanel(null)
      setSharing(true)
    } catch (err) {
      if (err?.name === 'NotAllowedError') return /* user cancelled */
      setMediaError(mediaErrText(err, 'Screen share'))
    }
  }

  const stopShare = () => {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop())
    screenStreamRef.current = null
    setSharing(false)
  }

  const toggleShare = () => (sharing ? stopShare() : startShare())

  /* attach the live screen stream to the screen video element */
  useEffect(() => {
    if (!sharing) return
    if (screenVideoRef.current && screenStreamRef.current) {
      screenVideoRef.current.srcObject = screenStreamRef.current
      screenVideoRef.current.play().catch(() => {})
    }
  }, [sharing])

  /* latest values for speech + recording callbacks */
  useEffect(() => {
    stageRef.current = stage
    nameRef.current = name
    speakLangRef.current = speakLang
    listenLangRef.current = listenLang
    theirLangRef.current = theirLang
    voicePlaybackRef.current = voicePlayback
    translationOnRef.current = translationOn
    meetingTitleRef.current = meetingTitle
    roomIdRef.current = roomId
    secondsRef.current = seconds
  }, [stage, name, speakLang, listenLang, theirLang, voicePlayback, translationOn, meetingTitle, roomId, seconds])

  /* listening language = their language ("They will speak in") — no extra selector */
  useEffect(() => {
    setListenLang(theirLang)
  }, [theirLang])

  /* the live script starts with the room (mic on) and stops when muted/leaving */
  useEffect(() => {
    if (stage !== 'live' || !micOn) {
      stopSpeech()
      return undefined
    }
    startSpeech()
    return () => stopSpeech()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, speakLang, micOn])

  /* recording always stays manual — the host must press Record (no auto-start) */
  useEffect(() => {
    if (stage === 'lobby' || stage === 'end') setRecordReminder(false)
  }, [stage])

  /* revoke the last object URL when the player closes or the page unmounts */
  useEffect(() => {
    if (!activeRecording?.url) return undefined
    return () => URL.revokeObjectURL(activeRecording.url)
  }, [activeRecording])

  /* close the inline video when leaving the summary / details view */
  useEffect(() => {
    if (!showSummary) setActiveRecording(null)
  }, [showSummary])
  useEffect(() => {
    if (!detailsMeeting) setActiveRecording(null)
    if (!detailsMeeting) setDeleteOpen(false)
  }, [detailsMeeting])

  /* stop the microphone recogniser / recorder on unmount */
  useEffect(() => () => {
    speechStopRef.current = true
    try { recognitionRef.current?.abort?.() } catch { /* noop */ }
    if (recNoticeTimerRef.current) clearTimeout(recNoticeTimerRef.current)
    releaseRecorder()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])


  /* meeting timer */
  useEffect(() => {
    if (stage !== 'live') return
    const t = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [stage])

  /* active speaker (simulation) */
  useEffect(() => {
    if (stage !== 'live') return
    const t = setInterval(() => setSpeakerIdx((i) => (i + 1) % (participants.length + 1)), 3600)
    return () => clearInterval(t)
  }, [stage, participants.length])

  /* keep chat pinned to the newest message */
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, panel])

  /* start mic + camera only in pre-join; auto-enter handles its own media */
  useEffect(() => {
    if (stage !== 'prejoin' || autoEnterRef.current || mediaStartedRef.current) return
    mediaStartedRef.current = true
    let cancelled = false
    ;(async () => {
      const [audioOk, videoOk] = await Promise.all([ensureAudio(), ensureVideo()])
      if (cancelled) return
      if (audioOk) setMicOn(true)
      if (videoOk) setCamOn(true)
    })()
    return () => { cancelled = true; mediaStartedRef.current = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage])

  /* pre-join hamesha dikhega — user apni language/camera check karke khud
     "Start/Join meeting" dabayega (auto-enter hata diya gaya hai) */

  /* stop camera/mic when returning to the lobby */
  useEffect(() => {
    if (stage !== 'lobby') return
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    screenStreamRef.current?.getTracks().forEach((t) => t.stop())
    screenStreamRef.current = null
    mediaStartedRef.current = false
    setSharing(false)
    setCamOn(false)
    setMicOn(false)
  }, [stage])

  /* stop tracks on page unmount */
  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    screenStreamRef.current?.getTracks().forEach((t) => t.stop())
  }, [])

  /* persist meeting history + upcoming schedule */
  useEffect(() => {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(meetingHistory)) } catch { /* noop */ }
  }, [meetingHistory])
  useEffect(() => {
    try { localStorage.setItem(SCHEDULE_KEY, JSON.stringify(scheduledMeetings)) } catch { /* noop */ }
  }, [scheduledMeetings])

  /* pull MongoDB history once for this logged-in user */
  useEffect(() => {
    loadRemoteHistory()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentEmail])

  /* real mic level meter (Web Audio analyser) */
  useEffect(() => {
    if (!micOn) { setMicLevel(0); return }
    const stream = streamRef.current
    if (!stream || stream.getAudioTracks().length === 0) { setMicLevel(0); return }
    let ctx, raf
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)()
      ctx.resume().catch(() => {})
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      ctx.createMediaStreamSource(stream).connect(analyser)
      const data = new Uint8Array(analyser.frequencyBinCount)
      const tick = () => {
        analyser.getByteFrequencyData(data)
        let sum = 0
        for (const v of data) sum += v
        setMicLevel(Math.min(100, Math.round((sum / data.length) * 1.8)))
        raf = requestAnimationFrame(tick)
      }
      tick()
    } catch { /* noop */ }
    return () => {
      if (raf) cancelAnimationFrame(raf)
      if (ctx) ctx.close().catch(() => {})
    }
  }, [micOn, streamVersion])


  const copy = async (text, key) => {
    try { await navigator.clipboard.writeText(text) } catch { /* noop */ }
    setCopied(key)
    setTimeout(() => setCopied(''), 1600)
  }

  /* ── invite popup: shows the real room link so it can be shared with people ── */
  const inviteMessage = `${meetingTitle || 'Voice Converter meeting'} — join here: ${link}`
  const shareInvite = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: meetingTitle || 'Voice Converter meeting', text: inviteMessage, url: link })
        return
      } catch { /* user cancelled → fall back to copying the link */ }
    }
    copy(link, 'invite-link')
  }

  useEffect(() => {
    if (!inviteOpen) return undefined
    const onKey = (event) => { if (event.key === 'Escape') setInviteOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [inviteOpen])

  const applyMeetingPolicy = (meeting, preferredLang = 'English') => {
    const base = meeting?.defaultLanguage || 'English'
    const mode = meeting?.languageMode || 'each'
    const auto = meeting?.autoTranslate !== false
    const capacity = Number(meeting?.maxParticipants) || 25
    setMeetingDefaultLanguage(base)
    setMeetingLanguageMode(mode)
    setMeetingAutoTranslate(auto)
    setMeetingCapacity(capacity)
    setTranslationOn(auto)
    const chosen = mode === 'locked' ? base : (preferredLang || base)
    setSpeakLang(chosen)
    setListenLang(chosen)
    setTheirLang(base)
  }

  /* ══ access control: link/ID → passcode + invite gate → pre-join ══ */
  const closeRoomChannel = () => {
    try { channelRef.current?.close() } catch { /* noop */ }
    channelRef.current = null
  }

  const openRoomChannel = (id, onMessage) => {
    closeRoomChannel()
    if (!channelSupported() || !id) return null
    try {
      const channel = new BroadcastChannel(roomChannelName(id))
      channel.onmessage = (event) => onMessage?.(event.data || {})
      channelRef.current = channel
      return channel
    } catch {
      return null
    }
  }

  const sendToRoom = (payload) => {
    try { channelRef.current?.postMessage(payload) } catch { /* noop */ }
  }

  const roomRecord = (id) =>
    scheduledMeetings.find((m) => m.roomId === id)
    || meetingHistory.find((m) => m.roomId === id)
    || remoteHistory.hosted.find((m) => m.roomId === id)
    || remoteHistory.attended.find((m) => m.roomId === id)
    || null

  /* everything a room needs: only the invited guests, the right policy + time window */
  const prepareRoom = (id, meeting, identity, mode) => {
    const invitees = normalizeInvitees(meeting?.invitees)
    const rawParts = participantsForRoom(meeting, { joinMode: mode, guestEmail: identity?.email })
    /* participants poore rakho — 2 se zyada hone par start par "subscribe first" gate lagega */
    const parts = rawParts
    setRoomId(id)
    setJoinMode(mode)
    setMeetingTitle(meeting?.title || (mode === 'start' ? 'New meeting' : 'Instant meeting'))
    setRoomMeeting(meeting || null)
    /* only the host can record; scheduled Auto-record turns it on for the host */
    /* recording is always manual: Auto-record only shows a reminder, never starts on its own */
    setRecordEnabled(false)
    setRecordReminder(mode === 'start' && Boolean(meeting?.autoRecord))
    setRoomInvitees(invitees)
    setJoinIdentity(identity)
    if (identity?.name) setName(identity.name)
    setParticipants(parts)
    setMessages(chatSeedFor(parts))
    setRoomWindow(timeWindowOf(meeting))
    setTimeLeft(null)
    setEndReason('')
    setJoinRequests([])
    setWaitingInfo(null)
    setWaitDenied(false)
    setWaitEnded(false)
    setSeconds(0)
    resetTranscriptSession()
    setSpeakerIdx(0)
    setPanel(null)
    setInviteOpen(false)
    setHandRaised(false)
    setReaction('')
    setEmojiOpen(false)
    setMutedAll(false)
    setLocked(false)
    applyMeetingPolicy(meeting, identity?.lang || meeting?.defaultLanguage || 'English')
    setLobbyError('')
    setNameError('')
    syncRoomUrl(id)
    setStage('prejoin')
  }

  const beginJoin = (raw, requireLink = true) => {
    const id = requireLink ? extractLinkRoomId(raw) : extractRoomId(raw)
    if (!id) {
      setLobbyError('Paste the full meeting link (https://…/m/VC-MT-1234). Room codes are not accepted.')
      return false
    }
    const meeting = roomRecord(id)
    if (isEndedMeeting(meeting)) {
      setLobbyError('This meeting has ended — this link no longer works. Start or schedule a new meeting.')
      return false
    }
    const endMs = meetingEndMs(meeting)
    if (meeting?.date && endMs && Date.now() > endMs) {
      setLobbyError(`This meeting already ended at ${clockFromMs(endMs)}. Ask the host to schedule a new one.`)
      return false
    }
    setLobbyError('')
    /* link joins: pre-join screen par language/camera confirm karke join karein */
    prepareRoom(id, meeting, null, 'join')
    return true
  }

  const joinFromLobby = (e) => {
    e.preventDefault()
    beginJoin(roomInput)
  }

  /* Start always opens a meeting section: empty input = new room, link = that room */
  const startNewMeeting = () => {
    try {
      const raw = roomInput.trim()
      if (!raw) {
        setLobbyError('Paste the full meeting link first — a meeting cannot start or be joined without it.')
        return
      }
      const id = extractLinkRoomId(raw)
      if (!id) {
        setLobbyError('Only a full meeting link is accepted (https://…/m/VC-MT-1234). Room codes are not supported.')
        return
      }
      const room = roomRecord(id)
      if (isEndedMeeting(room)) {
        setLobbyError('This meeting has ended — this link no longer works. Start or schedule a new meeting.')
        return
      }
      const endMs = meetingEndMs(room)
      if (room?.date && endMs && Date.now() > endMs) {
        setLobbyError(`This meeting ended at ${clockFromMs(endMs)}. This link no longer works — schedule a new meeting.`)
        return
      }
      setLobbyError('')
      prepareRoom(id, room || null, null, 'start')
    } catch (err) {
      setLobbyError(`Could not open the meeting: ${err?.message || 'unknown error'}`)
    }
  }

  const backToLobby = () => {
    autoEnterRef.current = false
    setInviteOpen(false)
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    screenStreamRef.current?.getTracks().forEach((t) => t.stop())
    screenStreamRef.current = null
    mediaStartedRef.current = false
    closeRoomChannel()
    setSharing(false)
    setCamOn(false)
    setMicOn(false)
    setWaitingInfo(null)
    setWaitDenied(false)
    setWaitEnded(false)
    setJoinRequests([])
    setJoinIdentity(null)
    setRoomMeeting(null)
    setRoomInvitees([])
    setParticipants([])
    setMessages([])
    setRoomWindow(null)
    setTimeLeft(null)
    setEndReason('')
    setSeconds(0)
    resetTranscriptSession()
    setRoomInput('')
    setJoinMode('join')
    setNameError('')
    syncRoomUrl(null)
    setStage('lobby')
  }

  /* /m/VC-MT-1234 deep link → open the gate for that room right away */
  useEffect(() => {
    if (!initialRoomId || !historyLoaded) return
    setRoomInput(initialRoomId)
    beginJoin(initialRoomId, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRoomId, historyLoaded])

  /* leaving the meeting page → remove /m/<room> from the address bar */
  useEffect(() => () => {
    if (typeof window !== 'undefined' && /\/m\/VC-MT-\d{4}/i.test(window.location.pathname)) syncRoomUrl(null)
  }, [])

  /* ══ meeting home: schedule + history actions ══ */
  const openPicker = (ref) => {
    try {
      if (ref.current?.showPicker) ref.current.showPicker()
      else ref.current?.focus()
    } catch {
      ref.current?.focus?.()
    }
  }

  const openSchedule = (meeting = null) => {
    setScheduleError('')
    setDeleteOpen(false)
    setDetailsMeeting(null)
    if (meeting) {
      const clock = splitClockValue(meeting.time) || { time: '10:00', meridiem: 'AM' }
      setScheduleDraft({
        id: meeting.id,
        roomId: meeting.roomId,
        title: meeting.title,
        date: meeting.date,
        time: clock.time,
        meridiem: clock.meridiem,
        duration: meeting.duration || 30,
        timezone: meeting.timezone || LOCAL_TZ,
        invitees: normalizeInvitees(meeting.invitees),
        agenda: meeting.agenda || '',
        repeat: meeting.repeat || 'none',
        waitingRoom: false,
        autoRecord: !!meeting.autoRecord,
        defaultLanguage: meeting.defaultLanguage || 'English',
        maxParticipants: meeting.maxParticipants || 25,
        autoTranslate: meeting.autoTranslate !== false,
        languageMode: meeting.languageMode || 'each',
        hostName: meeting.hostName || '',
      })
    } else {
      setScheduleDraft({
        id: null,
        roomId: newRoomId(),
        title: '',
        date: isoDay(1),
        time: '10:00',
        meridiem: 'AM',
        duration: Math.min(30, planInfo.minutes || 30),
        timezone: LOCAL_TZ,
        invitees: [],
        agenda: '',
        repeat: 'none',
        waitingRoom: false,
        autoRecord: false,
        defaultLanguage: 'English',
        maxParticipants: Math.min(25, planInfo.participants || 25),
        autoTranslate: true,
        languageMode: 'each',
      })
    }
    setScheduleOpen(true)
  }

  const updateSchedule = (patch) => setScheduleDraft((d) => (d ? { ...d, ...patch } : d))

  const saveSchedule = () => {
    if (!scheduleDraft) return
    if (!scheduleDraft.title.trim()) {
      setScheduleError('Add a meeting title.')
      return
    }
    if (!scheduleDraft.date || !scheduleDraft.time) {
      setScheduleError('Choose a date and start time.')
      return
    }
    const normalizedDate = normalizeDateValue(scheduleDraft.date)
    const normalizedTime = mergeClockValue(scheduleDraft.time, scheduleDraft.meridiem)
    if (!isValidDateValue(normalizedDate)) {
      setScheduleError('Enter a valid date in YYYY-MM-DD format.')
      return
    }
    if (!isValidTimeValue(normalizedTime)) {
      setScheduleError('Enter a valid start time (e.g. 10:30).')
      return
    }
    const capacity = clampInt(scheduleDraft.maxParticipants, 2, 500, 0)
    if (!capacity) {
      setScheduleError('Capacity should be between 2 and 500 participants.')
      return
    }
    const duration = clampInt(scheduleDraft.duration, 1, 480, 30)
    /* plan gate: free = 10 min · 2 people — isse zyada ke liye subscription */
    if (duration > planInfo.minutes || capacity > planInfo.participants) {
      const limitMsg = `${planInfo.plan.toUpperCase()} plan limit: ${planInfo.minutes} min · ${planInfo.participants} people. ${duration > planInfo.minutes ? `${duration} min` : `${capacity} people`} requires a subscription — open Plans to upgrade.`
      setScheduleError(limitMsg)
      showPlanToast(limitMsg)
      return
    }
    const entry = {
      id: scheduleDraft.id || `sch-${Date.now()}`,
      roomId: scheduleDraft.roomId,
      title: scheduleDraft.title.trim(),
      date: normalizedDate,
      time: normalizedTime,
      duration,
      timezone: (scheduleDraft.timezone || '').trim() || LOCAL_TZ,
      invitees: normalizeInvitees(scheduleDraft.invitees),
      agenda: scheduleDraft.agenda.trim(),
      repeat: scheduleDraft.repeat || 'none',
      waitingRoom: false,
      passcode: '',
      autoRecord: !!scheduleDraft.autoRecord,
      defaultLanguage: scheduleDraft.defaultLanguage || 'English',
      maxParticipants: capacity,
      autoTranslate: scheduleDraft.autoTranslate !== false,
      languageMode: scheduleDraft.languageMode || 'each',
      hostName: scheduleDraft.hostName || name.trim() || storedUserName() || 'Host',
    }
    setScheduledMeetings((prev) => (scheduleDraft.id
      ? prev.map((m) => (m.id === scheduleDraft.id ? entry : m))
      : [entry, ...prev]))
    setScheduleOpen(false)
    setScheduleDraft(null)
    setHubTab('upcoming')
    setDetailsMeeting({ ...entry, _type: 'scheduled' })
  }

  const openMeetingDetails = (meeting, type) => {
    if (!meeting) return
    setDeleteOpen(false)
    setDeleteError('')
    setDetailsNotice('')
    setDetailsMeeting({ ...meeting, invitees: normalizeInvitees(meeting.invitees), _type: type })
  }

  const enterMeeting = (meeting, mode = 'join') => {
    if (!meeting) return
    const ended = isEndedMeeting(meeting)
    if (ended) {
      setDetailsNotice('This meeting has ended — it cannot be entered again. Rejoin is disabled after a meeting ends.')
      return
    }
    const endMs = meetingEndMs(meeting)
    if (meeting.date && endMs && Date.now() > endMs) {
      setDetailsNotice(`This meeting ended at ${clockFromMs(endMs)}. Edit the schedule if you want to meet again.`)
      return
    }
    setDetailsMeeting(null)
    setScheduleOpen(false)
    setDetailsNotice('')
    /* pre-join khulega — host bhi language/camera confirm karke start karega */
    prepareRoom(meeting.roomId, meeting, null, mode)
  }

  const deleteMeeting = async () => {
    if (!detailsMeeting) return
    const target = detailsMeeting
    setDeleteError('')
    if (target._type === 'history' && target.remoteId) {
      try {
        await apiClient.delete(`/api/meetings/${target.remoteId}`, {
          params: {
            ownerKey: currentEmail,
            email: currentEmail.startsWith('guest:') ? '' : currentEmail,
            name: currentName,
          },
        })
      } catch (err) {
        setDeleteError(`Delete failed: ${err?.response?.data?.error || err.message}. The saved meeting could not be removed.`)
        return
      }
    }
    if (target._type === 'history') {
      ;(target.recordings || []).forEach((rec) => {
        if (!rec.remote) deleteRecording(rec.id).catch(() => { /* already gone */ })
      })
      setMeetingHistory((prev) => prev.filter((m) => m.id !== target.id))
      loadRemoteHistory()
    } else {
      setScheduledMeetings((prev) => prev.filter((m) => m.id !== target.id))
    }
    setActiveRecording(null)
    setDetailsMeeting(null)
    setDeleteOpen(false)
  }

  const copyMeetingInvite = (room) => copy(meetingLinkFor(room), `meeting-${room}`)

  const startMeeting = async () => {
    if (startingMeetingRef.current) return
    /* hard gate: free plan = 2 people max (subscribe first) */
    const seatCap = Math.max(1, Number(planInfo.participants || 2) - 1)
    if (participants.length > seatCap) {
      setPlanLock(`This meeting has ${participants.length + 1} people, but the ${planInfo.plan.toUpperCase()} plan allows only ${planInfo.participants} (you + ${seatCap}). A subscription is required for 3 or more people.`)
      return
    }
    startingMeetingRef.current = true
    const token = sessionTokenRef.current
    autoEnterRef.current = false
    const finalName = name.trim() || storedUserName() || 'You'
    if (!name.trim()) setName(finalName)
    setNameError('')
    setSeconds(0)

    /* make sure mic + camera are live before the room opens */
    const [audioOk, videoOk] = await Promise.all([ensureAudio(), ensureVideo()])
    if (token !== sessionTokenRef.current || stageRef.current === 'lobby') {
      startingMeetingRef.current = false
      return
    }
    setMicOn(!!audioOk)
    setCamOn(!!videoOk)

    startingMeetingRef.current = false
    setStage('live')
  }
  startMeetingRef.current = startMeeting

  const respondToJoinRequest = (request, admit) => {
    /* 3rd participant → subscribe first */
    if (admit && (participants.length + 2) > Number(planInfo.participants || 2)) {
      sendToRoom({ type: 'deny', clientId: request.clientId })
      setJoinRequests((prev) => prev.filter((r) => r.clientId !== request.clientId))
      setPlanLock(`Adding ${request.name || 'this guest'} would make ${participants.length + 2} people. The ${planInfo.plan.toUpperCase()} plan allows only ${planInfo.participants} people — a subscription is required.`)
      return
    }
    sendToRoom({ type: admit ? 'admit' : 'deny', clientId: request.clientId })
    setJoinRequests((prev) => prev.filter((r) => r.clientId !== request.clientId))
    if (!admit) return
    /* show the admitted guest in the grid — never a duplicate of an invited tile */
    setParticipants((prev) => {
      const email = (request.email || '').toLowerCase()
      const name = (request.name || '').toLowerCase()
      const alreadyListed = prev.some((p) => (email && String(p.email || '').toLowerCase() === email)
        || (name && p.name.toLowerCase() === name))
      if (alreadyListed) return prev
      return [...prev, {
        id: `guest-${request.clientId}`,
        email: request.email || '',
        name: request.name,
        listens: meetingDefaultLanguage,
        micOn: false,
        camOn: false,
        host: false,
        bg: GRADS[0],
      }]
    })
  }
  const endMeeting = async (reason = '') => {
    if (endGuardRef.current) return
    endGuardRef.current = true
    sessionTokenRef.current += 1
    /* stop the live script first — no more words after this point */
    stopSpeech()
    /* finish an in-progress recording before the mic/camera tracks stop */
    if (recorderRef.current) {
      const record = await finalizeRecording()
      await persistRecording(record)
    }
    const finalRecordings = sessionRecordingsRef.current
    const finalTranscript = transcriptRef.current

    /* stop camera / mic / screen share when leaving */
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    screenStreamRef.current?.getTracks().forEach((t) => t.stop())
    screenStreamRef.current = null
    /* let anyone waiting outside know this room is closed */
    sendToRoom({ type: 'room-ended' })
    closeRoomChannel()
    setSharing(false)
    setCamOn(false)
    setMicOn(false)
    setMutedAll(false)
    setPanel(null)
    setShowSummary(false)
    setWaitingInfo(null)
    setJoinRequests([])
    setTimeLeft(null)
    setEndReason(reason === 'time' ? 'time' : reason === 'plan' ? 'plan' : '')
    planWarnedRef.current = false
    setActiveRecording(null)
    lastEntryRef.current = ''
    lastRemoteIdRef.current = ''
    /* points: meeting minutes minus (1 point = 1 minute) */
    if (seconds > 0) consumePoints({ minutes: seconds / 60 })
    if (seconds > 0 || finalTranscript.length > 0 || finalRecordings.length > 0) {
      const role = joinMode === 'start' ? 'host' : 'attendee'
      const endedAt = new Date().toISOString()
      const entry = {
        id: `hist-${Date.now()}`,
        roomId,
        title: meetingTitle.trim() || 'Meeting',
        startedAt: new Date(Date.now() - seconds * 1000).toISOString(),
        endedAt,
        status: 'ended',
        role,
        host: name.trim() || 'Host',
        hostName: name.trim() || '',
        hostEmail: role === 'host' ? currentEmail : (roomMeeting?.hostEmail || ''),
        attendeeName: role === 'attendee' ? (name.trim() || 'Guest') : '',
        attendeeEmail: role === 'attendee' ? currentEmail : '',
        durationSecs: Math.max(1, seconds),
        participants: participants.length + 1,
        languages: `${speakLang} → ${theirLang} · ${listenLang}`,
        speakLang,
        theirLang,
        listenLang,
        defaultLanguage: meetingDefaultLanguage,
        maxParticipants: meetingCapacity,
        autoTranslate: meetingAutoTranslate,
        languageMode: meetingLanguageMode,
        invitees: roomInvitees,
        transcript: finalTranscript,
        recordings: finalRecordings,
        transcriptCount: finalTranscript.length,
        recordingCount: finalRecordings.length,
        recordingEnabled: recordEnabled || finalRecordings.length > 0,
      }
      const nextHistory = [entry, ...meetingHistory].slice(0, 25)
      setMeetingHistory(nextHistory)
      setScheduledMeetings((prev) => prev.filter((m) => m.roomId !== roomId))
      lastEntryRef.current = entry.id
      lastRemoteIdRef.current = ''
      /* keep IndexedDB tidy: only recordings that still belong to history */
      const keepIds = nextHistory.flatMap((m) => (m.recordings || []).map((rec) => rec.id))
      pruneRecordings(keepIds).catch(() => { /* storage may be unavailable */ })
      /* persist text + recordings to MongoDB (local copy remains as fallback) */
      setMongoStatus('')
      saveMeetingToMongo(entry, finalRecordings)
    }
    setStage('summary')
    /* Settings → "End call sound" */
    playEndSound()
    endGuardRef.current = false
  }
  endMeetingRef.current = endMeeting

  /* the room closes itself the moment the scheduled time is over */
  useEffect(() => {
    if (stage !== 'live' || !roomWindow?.endMs) { setTimeLeft(null); return }
    const tick = () => {
      const left = Math.round((roomWindow.endMs - Date.now()) / 1000)
      setTimeLeft(left)
      if (left <= 0) endMeetingRef.current?.('time')
    }
    tick()
    const t = setInterval(tick, 1000)
    return () => clearInterval(t)
  }, [stage, roomWindow])

  /* plan cap: Free = 10 min · Pro = 60 min · Team = 180 min */
  useEffect(() => {
    if (stage !== 'live') return
    const cap = Math.max(1, Number(planInfo.minutes || 10)) * 60
    if (!planWarnedRef.current && seconds >= cap * 0.8 && seconds < cap) {
      planWarnedRef.current = true
      showPlanToast(`${Math.max(1, Math.ceil((cap - seconds) / 60))} min left on ${planInfo.plan.toUpperCase()} plan — upgrade for longer meetings`)

    }
    if (seconds >= cap) endMeetingRef.current?.('plan')
  }, [stage, seconds, planInfo])

  /* guest waiting room — keeps announcing until the host admits or denies */
  useEffect(() => {
    if (stage !== 'waiting' || !waitingInfo) return
    const channel = openRoomChannel(waitingInfo.roomId, (msg) => {
      if (msg.type === 'admit' && msg.clientId === clientId()) {
        setWaitingInfo(null)
        setWaitDenied(false)
        setSeconds(0)
        setStage('live')
      }
      if (msg.type === 'deny' && msg.clientId === clientId()) setWaitDenied(true)
      if (msg.type === 'room-ended') setWaitEnded(true)
    })
    if (!channel) {
      /* no BroadcastChannel support — never trap the guest outside the room */
      setWaitingInfo(null)
      setStage('live')
      return
    }
    const announce = () => sendToRoom({
      type: 'join-request',
      clientId: clientId(),
      name: waitingInfo.name,
      email: waitingInfo.email,
    })
    announce()
    const t = setInterval(announce, 4000)
    return () => {
      clearInterval(t)
      closeRoomChannel()
    }
  }, [stage, waitingInfo])

  /* waiting-room elapsed time — shows a host hint after a while */
  useEffect(() => {
    if (stage !== 'waiting') { setWaitSeconds(0); return }
    const t = setInterval(() => setWaitSeconds((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [stage, waitingInfo])

  /* live room channel — join requests (host) + translated speech (sab participants) */
  useEffect(() => {
    if (stage !== 'live') return undefined
    const channel = openRoomChannel(roomId, (msg) => {
      if (!msg || !msg.clientId || msg.clientId === clientId()) return
      if (msg.type === 'join-request') {
        if (joinMode !== 'start') return
        setJoinRequests((prev) => (prev.some((r) => r.clientId === msg.clientId)
          ? prev
          : [...prev, {
            clientId: msg.clientId,
            name: msg.name || 'Guest',
            email: msg.email || '',
            at: Date.now(),
          }]))
        /* Settings → ringtone + "New meeting invites" alert */
        playRingtone(1)
        alertInvite('Meeting join request', `${msg.name || 'Guest'} room mein aana chahta hai`)
        return
      }
      if (msg.type === 'transcript' && (msg.text || msg.translated)) {
        const line = appendTranscript({
          kind: 'remote',
          text: msg.translated || msg.text,
          speaker: msg.name || 'Guest',
          lang: msg.translated ? (msg.target || theirLangRef.current) : (msg.lang || 'English'),
        })
        translateTranscriptLine(line)
      }
    })
    if (!channel) return undefined
    return () => closeRoomChannel()
  }, [stage, joinMode, roomId])

  const leaveWaitingRoom = () => {
    closeRoomChannel()
    setWaitingInfo(null)
    setWaitDenied(false)
    backToLobby()
  }

  const rejoin = async () => {
    if (endReason === 'time') return
    const [audioOk, videoOk] = await Promise.all([ensureAudio(), ensureVideo()])
    setMicOn(!!audioOk)
    setCamOn(!!videoOk)
    setSeconds(0)
    resetTranscriptSession()
    setShowSummary(false)
    setStage('live')
  }

  const canRejoin = endReason !== 'time' && endReason !== 'plan'
  const planCapSecs = Math.max(1, Number(planInfo.minutes || 10)) * 60
  const planLeft = Math.max(0, planCapSecs - Number(seconds || 0))
  const seatCap = Math.max(1, Number(planInfo.participants || 2) - 1)
  const overSeats = participants.length > seatCap

  /* subscribe-first modal (people limit / time limit) */
  const planLockModal = planLock ? (
    <div className="zm-plan-lock-overlay" role="dialog" aria-modal="true" aria-label="Subscription required">
      <div className="zm-plan-lock-card">
        <span className="zm-plan-lock-icon"><Lock size={18} /></span>
        <span className="zm-plan-lock-kicker"><Crown size={11} /> {planInfo.plan.toUpperCase()} plan limit</span>
        <h3>Subscribe first</h3>
        <p>{planLock}</p>
        <ul className="zm-plan-lock-list">
          <li><strong>Pro · $12</strong> — 60 min · 10 people</li>
          <li><strong>Team · $29</strong> — 180 min · 50 people</li>
        </ul>
        <div className="zm-plan-lock-actions">
          {onOpenPricing && (
            <button
              type="button"
              className="zm-btn blue"
              onClick={() => { setPlanLock(''); onOpenPricing() }}
            >
              <Crown size={14} /> Buy subscription
            </button>
          )}
          <button type="button" className="zm-btn ghost" onClick={() => setPlanLock('')}>Not now</button>
        </div>
      </div>
    </div>
  ) : null

  const toggleParticipantMic = (id) =>
    setParticipants((p) => p.map((x) => (x.id === id ? { ...x, micOn: !x.micOn } : x)))

  const removeParticipant = (id) => setParticipants((p) => p.filter((x) => x.id !== id))

  const send = () => {
    const text = draft.trim()
    if (!text) return
    setMessages((m) => [...m, { id: Date.now(), name: name.trim() || 'You', text, time: now(), me: true }])
    setDraft('')
    const chatLine = appendTranscript({ text, kind: 'chat', speaker: name.trim() || 'You', lang: speakLang })
    translateTranscriptLine(chatLine)
    if (!participants.length) return
    setTimeout(() => {
      const reply = REPLIES[Math.floor(Math.random() * REPLIES.length)]
      setMessages((m) => [...m, {
        id: Date.now() + 1,
        name: participants[0].name,
        text: reply,
        time: now(),
      }])
      /* demo: participant ki baat aapki "You hear them in" zabaan me caption + voice */
      const remoteLine = appendTranscript({
        kind: 'remote',
        text: reply,
        speaker: participants[0].name,
        lang: theirLangRef.current || 'English',
      })
      translateTranscriptLine(remoteLine)
    }, 1200)
  }

  const react = (emoji) => {
    setReaction(emoji)
    setEmojiOpen(false)
    setTimeout(() => setReaction(''), 1700)
  }

  const upcomingMeetings = [...scheduledMeetings].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))

  const roleOf = (meeting) => meeting.role
    || ((meeting.attendeeEmail && meeting.attendeeEmail === currentEmail) ? 'attendee' : 'host')

  const mergeHistory = (remote = [], local = []) => {
    /* same meeting can arrive as two copies (local row + saved row): key must stay stable */
    const keyOf = (meeting) => (
      meeting.clientId
      || meeting.id
      || meeting.remoteId
      || `${meeting.roomId || ''}-${meeting.startedAt || ''}`
    )
    const combine = (prev, next) => ({
      ...prev,
      ...next,
      remoteId: next.remoteId || prev.remoteId,
      remote: Boolean(next.remote || prev.remote),
      transcript: next.transcript?.length ? next.transcript : prev.transcript,
      recordings: next.recordings?.length ? next.recordings : prev.recordings,
    })
    const byKey = new Map()
    ;[...remote, ...local].forEach((meeting) => {
      const key = keyOf(meeting)
      if (!key) return
      const prev = byKey.get(key)
      byKey.set(key, prev ? combine(prev, meeting) : meeting)
    })
    /* extra safety: rows saved without a clientId match on room + start time */
    const bySession = new Map()
    byKey.forEach((meeting, key) => {
      const stamp = (meeting.startedAt || meeting.endedAt)
        ? `${meeting.roomId || ''}@${meeting.startedAt || meeting.endedAt}`
        : `id:${key}`
      const prev = bySession.get(stamp)
      bySession.set(stamp, prev ? combine(prev, meeting) : meeting)
    })
    return [...bySession.values()].sort((a, b) => (
      new Date(b.startedAt || b.endedAt || 0) - new Date(a.startedAt || a.endedAt || 0)
    ))
  }

  const hostedMeetings = mergeHistory(
    remoteHistory.hosted,
    meetingHistory.filter((meeting) => roleOf(meeting) === 'host'),
  )
  const attendedMeetings = mergeHistory(
    remoteHistory.attended,
    meetingHistory.filter((meeting) => roleOf(meeting) === 'attendee'),
  )
  const allPastMeetings = mergeHistory(
    [...remoteHistory.hosted, ...remoteHistory.attended],
    meetingHistory,
  )
  const pastMeetings = allPastMeetings
  const visiblePastMeetings = hubTab === 'attended' ? attendedMeetings : hostedMeetings
  const historyMinutes = allPastMeetings.reduce((n, m) => n + Math.round((m.durationSecs || 0) / 60), 0)

  /* video tiles — you first, then only the invited room participants */
  const tiles = [
    { key: 'me', name, listens: listenLang, me: true, host: joinMode === 'start', micOn: micOn && !mutedAll, camOn, bg: GRADS[0] },
    ...participants.map((p) => ({ ...p, micOn: p.micOn && !mutedAll })),
  ]

  /* Settings wali profile picture — camera off hone par dikhti hai */
  const meAvatar = useMyAvatar()

  /* Settings → "Connected beep" — meeting join hote hi ek dafa */
  const liveBeepedRef = useRef(false)
  useEffect(() => {
    if (stage === 'live' && !liveBeepedRef.current) {
      liveBeepedRef.current = true
      playConnectBeep()
    }
    if (stage !== 'live') liveBeepedRef.current = false
  }, [stage])

  /* Settings mein Voice & Translation defaults badle → meeting mein live apply */
  useEffect(() => {
    const sync = () => {
      const vp = getVoicePrefs()
      setSpeakLang(vp.speakLang)
      setListenLang(vp.listenLang)
      setAiMix(vp.blend)
    }
    window.addEventListener(VOICE_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(VOICE_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const initial = name.trim().charAt(0).toUpperCase() || 'Y'
  /* Join only works with a full link; Start also works with an empty input */
  const canJoinRoom = Boolean(extractLinkRoomId(roomInput))

  /* ── STAGE 0 — LOBBY (Zoom-style home: join via link/ID or start a new meeting) ── */
  if (stage === 'lobby') {
    return (
      <div className="zm-root">
        {planToast && (
          <div className="zm-plan-toast" role="status">
            <Crown size={13} /> {planToast}
          </div>
        )}
        {planLockModal}
        <div className="zm-lobby">
          <div className="zm-lobby-inner">
            <section className="zm-lobby-hero">
              <span className="zm-lobby-badge"><Sparkles size={13} /> AI translated meetings</span>
              <h1 className="zm-lobby-title">
                Speak your own language.<br />
                <em>Everyone hears you in their language.</em>
              </h1>
              <p className="zm-lobby-sub">
                Voice Converter has live translation built into every meeting — no extra apps,
                no interpreters, and no downloads.
              </p>

              <div className="zm-lobby-points">
                <div className="zm-point">
                  <span className="zm-point-icon"><Languages size={15} /></span>
                  <div>
                    <strong>Speak your language</strong>
                    <small>Speak Hindi — the other person hears English.</small>
                  </div>
                </div>
                <div className="zm-point">
                  <span className="zm-point-icon"><Link2 size={15} /></span>
                  <div>
                    <strong>Join with one link</strong>
                    <small>Paste a meeting link, enter your name, and you’re in.</small>
                  </div>
                </div>
                <div className="zm-point">
                  <span className="zm-point-icon"><Shield size={15} /></span>
                  <div>
                    <strong>Private by default</strong>
                    <small>Only people with the invite link can join the room.</small>
                  </div>
                </div>
              </div>
            </section>

            <form className="zm-lobby-card" onSubmit={joinFromLobby}>
              <div className="zm-lobby-card-head">
                <span className="zm-lobby-card-icon"><Link2 size={18} /></span>
                <div>
                  <h2>Join a meeting</h2>
                  <p>Paste the full invite link only — room codes are removed.</p>
                </div>
              </div>

              <div className="zm-lobby-input">
                <input
                  value={roomInput}
                  onChange={(e) => { setRoomInput(e.target.value); setLobbyError('') }}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter' || canJoinRoom) return
                    e.preventDefault()
                    setLobbyError('Paste the full meeting link to enable Join.')
                  }}
                  placeholder="https://…/m/VC-MT-1234"
                  aria-label="Meeting link"
                  autoComplete="off"
                />
                <button type="submit" disabled={!canJoinRoom} title={canJoinRoom ? 'Join this room' : 'Paste a full meeting link first'}>
                  Join
                </button>
              </div>

              {lobbyError && (
                <p className="zm-lobby-error"><AlertTriangle size={13} /> {lobbyError}</p>
              )}
              {!canJoinRoom && !lobbyError && (
                <p className="zm-lobby-hint">
                  <Link2 size={12} />
                  {roomInput.trim()
                    ? 'Only a full link works — https://…/m/VC-MT-1234. Room codes are not accepted.'
                    : 'To start or join a meeting, paste the full meeting link.'}
                </p>
              )}

              <div className="zm-lobby-or"><span>or</span></div>

              <button
                type="button"
                className="zm-lobby-start"
                onClick={startNewMeeting}
                disabled={!canJoinRoom}
                title={canJoinRoom ? 'Start the meeting for this link' : 'Paste a full meeting link first'}
              >
                <Video size={17} /> Start a new meeting
              </button>

              {canJoinRoom && !lobbyError && (
                <p className="zm-lobby-hint">
                  <Check size={12} /> Room {extractLinkRoomId(roomInput)} detected — Join or Start.
                </p>
              )}

              <button type="button" className="zm-lobby-schedule-link" onClick={() => openSchedule()}>
                <CalendarPlus size={15} /> Schedule a meeting
              </button>

              <p className="zm-lobby-foot">
                <Shield size={12} /> Private room · no downloads
              </p>
            </form>

            <section className="zm-hub" aria-label="Meeting hub">
              <div className="zm-hub-head">
                <div>
                  <span className="zm-hub-eyebrow"><CalendarDays size={13} /> Meeting hub</span>
                  <h2>Your meetings</h2>
                  <p>Upcoming schedule, meeting details, and past history — all in one place.</p>
                </div>
                <button type="button" className="zm-schedule-btn" onClick={() => openSchedule()}>
                  <CalendarPlus size={15} /> Schedule meeting
                </button>
              </div>

              <div className="zm-hub-stats">
                <span><CalendarCheck size={13} /> <strong>{upcomingMeetings.length}</strong> upcoming</span>
                <span><HistoryIcon size={13} /> <strong>{pastMeetings.length}</strong> past</span>
                <span><Timer size={13} /> <strong>{historyMinutes}</strong> min in meetings</span>
              </div>

              <div className="zm-hub-tabs" role="tablist" aria-label="Meeting lists">
                <button
                  type="button"
                  role="tab"
                  aria-selected={hubTab === 'upcoming'}
                  className={hubTab === 'upcoming' ? 'on' : ''}
                  onClick={() => setHubTab('upcoming')}
                >
                  Upcoming <em>{upcomingMeetings.length}</em>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={hubTab === 'hosted'}
                  className={hubTab === 'hosted' ? 'on' : ''}
                  onClick={() => setHubTab('hosted')}
                >
                  Created <em>{hostedMeetings.length}</em>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={hubTab === 'attended'}
                  className={hubTab === 'attended' ? 'on' : ''}
                  onClick={() => setHubTab('attended')}
                >
                  Attended <em>{attendedMeetings.length}</em>
                </button>
              </div>

              {(historyLoading || historyNotice) && (
                <p className={`zm-history-status ${historyNotice ? 'warn' : ''}`}>
                  {historyLoading ? 'Syncing meeting history…' : historyNotice}
                </p>
              )}

              {hubTab === 'upcoming' ? (
                upcomingMeetings.length > 0 ? (
                  <div className="zm-meeting-list">
                    {upcomingMeetings.map((m) => {
                      const d = new Date(`${m.date}T00:00:00`)
                      return (
                        <article className="zm-meeting-card" key={m.id}>
                          <div className="zm-meeting-date">
                            <strong>{d.getDate()}</strong>
                            <span>{d.toLocaleDateString(undefined, { month: 'short' })}</span>
                          </div>
                          <div className="zm-meeting-info">
                            <div className="zm-meeting-titleline">
                              <h3>{m.title}</h3>
                              <span className="zm-meeting-pill upcoming">Upcoming</span>
                            </div>
                            <p className="zm-meeting-meta">
                              <Clock size={12} /> {clockText(m.time)} · {m.duration} min
                              <span>·</span><Users size={12} /> {(m.invitees?.length || 0) + 1}{m.maxParticipants ? `/${m.maxParticipants}` : ''}
                              <span>·</span><Languages size={12} /> {m.defaultLanguage || 'English'}
                            </p>
                            {m.agenda && <p className="zm-meeting-agenda">{m.agenda}</p>}
                          </div>
                          <div className="zm-meeting-card-actions">
                            <button type="button" className="zm-meeting-btn primary" onClick={() => enterMeeting(m, 'start')}>
                              <Play size={12} /> Start
                            </button>
                            <button type="button" className="zm-meeting-btn" onClick={() => openMeetingDetails(m, 'scheduled')}>
                              Details
                            </button>
                          </div>
                        </article>
                      )
                    })}
                  </div>
                ) : (
                  <div className="zm-meeting-empty">
                    <CalendarDays size={26} />
                    <p>No upcoming meetings yet.</p>
                    <span>Schedule one and it will appear here with its full details.</span>
                    <button type="button" onClick={() => openSchedule()}><CalendarPlus size={13} /> Schedule meeting</button>
                  </div>
                )
              ) : (
                visiblePastMeetings.length > 0 ? (
                  <div className="zm-meeting-list">
                    {visiblePastMeetings.map((m) => {
                      const d = new Date(m.startedAt || m.endedAt)
                      const isHosted = roleOf(m) === 'host'
                      return (
                        <article className="zm-meeting-card history" key={m.id}>
                          <div className="zm-meeting-date history">
                            <HistoryIcon size={16} />
                            <span>{d.toLocaleDateString(undefined, { month: 'short' })}</span>
                          </div>
                          <div className="zm-meeting-info">
                            <div className="zm-meeting-titleline">
                              <h3>{m.title}</h3>
                              <span className="zm-meeting-pill done">Ended</span>
                              <span className={`zm-role-pill ${isHosted ? 'host' : 'guest'}`}>
                                {isHosted ? 'Hosted by you' : 'You attended'}
                              </span>
                            </div>
                            <p className="zm-meeting-meta">
                              <Clock size={12} /> {dateText(m.startedAt)} · {timeText(m.startedAt)}
                              <span>·</span><Timer size={12} /> {durationText(m.durationSecs)}
                              <span>·</span><Users size={12} /> {m.participants} people
                            </p>
                            <p className="zm-meeting-agenda">{m.languages}</p>
                            <div className="zm-history-badges">
                              {(m.transcriptCount || m.transcript?.length) ? (
                                <span className="zm-media-pill"><FileText size={10} /> {m.transcript?.length || m.transcriptCount} lines</span>
                              ) : null}
                              {(m.recordingCount || m.recordings?.length) ? (
                                <span className="zm-media-pill rec"><Video size={10} /> {m.recordings?.length || m.recordingCount} recording</span>
                              ) : null}
                              {m.remote && <span className="zm-media-pill db"><Check size={10} /> Saved</span>}
                            </div>
                          </div>
                          <div className="zm-meeting-card-actions">
                            <button type="button" className="zm-meeting-btn primary" onClick={() => openMeetingDetails(m, 'history')}>
                              <FileText size={12} /> View script
                            </button>
                          </div>
                        </article>
                      )
                    })}
                  </div>
                ) : (
                  <div className="zm-meeting-empty">
                    <HistoryIcon size={26} />
                    <p>{hubTab === 'attended' ? 'No attended meetings yet.' : 'No created meetings yet.'}</p>
                    <span>
                      {hubTab === 'attended'
                        ? 'When you open someone’s link and join, that meeting will be saved here.'
                        : 'Start a new meeting — the script and recording are saved here after the meeting.'}
                    </span>
                  </div>
                )
              )}
            </section>
          </div>
        </div>

        {/* ── schedule meeting modal ── */}
        {scheduleOpen && scheduleDraft && (
          <div
            className="zm-meeting-modal-back"
            onClick={() => { setScheduleOpen(false); setScheduleDraft(null) }}
          >
            <div className="zm-meeting-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Schedule a meeting">
              <header className="zm-modal-head">
                <div className="zm-modal-title">
                  <span className="zm-modal-ic"><CalendarPlus size={18} /></span>
                  <div>
                    <h2>{scheduleDraft.id ? 'Edit meeting' : 'Schedule a meeting'}</h2>
                    <p>Set the date, time, invitees, and meeting options.</p>
                  </div>
                </div>
                <button className="zm-modal-x" onClick={() => { setScheduleOpen(false); setScheduleDraft(null) }} aria-label="Close">
                  <X size={17} />
                </button>
              </header>

              <div className="zm-modal-body">
                <div className={`zm-plan-banner ${planInfo.plan}`}>
                  <span>
                    <Crown size={12} /> {planInfo.plan.toUpperCase()} plan · {planInfo.minutes} min · {planInfo.participants} people allowed
                  </span>
                  {onOpenPricing && (
                    <button type="button" className="zm-plan-upgrade" onClick={onOpenPricing}>
                      <Crown size={12} /> Buy subscription
                    </button>
                  )}
                </div>
                <label className="zm-form-field full">
                  <span>Meeting title</span>
                  <input
                    className="zm-form-input"
                    value={scheduleDraft.title}
                    onChange={(e) => updateSchedule({ title: e.target.value })}
                    placeholder="e.g. Product design review"
                    maxLength={70}
                    autoFocus
                  />
                </label>

                <div className="zm-form-grid">
                  <label className="zm-form-field">
                    <span>Date</span>
                    <div className="zm-typed-field">
                      <button
                        type="button"
                        className="zm-typed-icon"
                        onClick={() => openPicker(datePickerRef)}
                        title="Open calendar"
                        aria-label="Open calendar"
                      >
                        <CalendarDays size={15} />
                      </button>
                      <input
                        type="text"
                        value={scheduleDraft.date}
                        onChange={(e) => updateSchedule({ date: e.target.value.slice(0, 10) })}
                        onBlur={(e) => updateSchedule({ date: normalizeDateValue(e.target.value) })}
                        placeholder="YYYY-MM-DD"
                        inputMode="numeric"
                        aria-label="Meeting date"
                      />
                      <input
                        ref={datePickerRef}
                        type="date"
                        className="zm-native-picker"
                        value={scheduleDraft.date}
                        onChange={(e) => updateSchedule({ date: e.target.value })}
                        tabIndex={-1}
                        aria-hidden="true"
                      />
                    </div>
                  </label>
                  <label className="zm-form-field">
                    <span>Start time</span>
                    <div className="zm-typed-field">
                      <input
                        type="text"
                        value={scheduleDraft.time}
                        onChange={(e) => {
                          const value = e.target.value
                          const digits = value.replace(/\D/g, '')
                          const next = digits.length === 4 && !value.includes(':')
                            ? `${digits.slice(0, 2)}:${digits.slice(2)}`
                            : value.slice(0, 5)
                          updateSchedule({ time: next })
                        }}
                        onBlur={(e) => updateSchedule(clockPatchFromInput(e.target.value, scheduleDraft.meridiem))}
                        placeholder="HH:MM"
                        inputMode="numeric"
                        aria-label="Meeting start time"
                      />
                      <div className="zm-meridiem-toggle" role="group" aria-label="Start time AM or PM">
                        {['AM', 'PM'].map((part) => (
                          <button
                            type="button"
                            key={part}
                            className={scheduleDraft.meridiem === part ? 'on' : ''}
                            aria-pressed={scheduleDraft.meridiem === part}
                            onClick={() => updateSchedule({ meridiem: part })}
                          >
                            {part}
                          </button>
                        ))}
                      </div>
                    </div>
                  </label>
                  <label className="zm-form-field">
                    <span>Duration</span>
                    <div className="zm-typed-field">
                      <span className="zm-typed-icon"><Timer size={15} /></span>
                      <input
                        type="number"
                        min="1"
                        max="480"
                        step="1"
                        value={scheduleDraft.duration}
                        onChange={(e) => updateSchedule({
                          duration: e.target.value === '' ? '' : Number(e.target.value),
                        })}
                        onBlur={() => {
                          const next = clampInt(scheduleDraft.duration, 1, 480, 30)
                          updateSchedule({ duration: next })
                          if (next > planInfo.minutes) {
                            showPlanToast(`${planInfo.plan.toUpperCase()} plan allows only ${planInfo.minutes} min per meeting — a subscription is required for ${next} min`)
                          }
                        }}
                        aria-label="Meeting duration in minutes"
                      />
                      <span className="zm-typed-suffix">min</span>
                    </div>
                    <div className="zm-duration-chips">
                      {[15, 30, 45, 60, 90].map((mins) => (
                        <button
                          type="button"
                          key={mins}
                          className={Number(scheduleDraft.duration) === mins ? 'on' : ''}
                          onClick={() => {
                            updateSchedule({ duration: mins })
                            if (mins > planInfo.minutes) {
                              showPlanToast(`${planInfo.plan.toUpperCase()} plan allows only ${planInfo.minutes} min per meeting — a subscription is required for ${mins} min`)
                            }
                          }}
                        >
                          {mins}m
                        </button>
                      ))}
                    </div>
                  </label>
                  <label className="zm-form-field">
                    <span>Time zone / region</span>
                    <div className="zm-typed-field">
                      <span className="zm-typed-icon"><Globe2 size={15} /></span>
                      <input
                        type="text"
                        value={scheduleDraft.timezone}
                        onChange={(e) => updateSchedule({ timezone: e.target.value })}
                        placeholder="Type a region (e.g. Asia/Karachi)"
                        aria-label="Meeting time zone"
                      />
                    </div>
                  </label>
                </div>

                <div className="zm-form-section">
                  <div className="zm-form-section-title"><Languages size={14} /> Language & capacity</div>

                  <div className="zm-form-grid">
                    <LangPicker
                      label="Default meeting language"
                      value={scheduleDraft.defaultLanguage}
                      onChange={(lang) => updateSchedule({ defaultLanguage: lang })}
                      allowCustom
                      className="zm-form-field full zm-langpicker-inline"
                    />
                    <label className="zm-form-field">
                      <span>Expected participants / capacity</span>
                      <input
                        className="zm-form-input"
                        type="number"
                        min="2"
                        max="500"
                        step="1"
                        value={scheduleDraft.maxParticipants}
                        onChange={(e) => updateSchedule({
                          maxParticipants: e.target.value === '' ? '' : Number(e.target.value),
                        })}
                        onBlur={() => {
                          const next = clampInt(scheduleDraft.maxParticipants, 2, 500, 25)
                          updateSchedule({ maxParticipants: next })
                          if (next > planInfo.participants) {
                            showPlanToast(`${planInfo.plan.toUpperCase()} plan allows only ${planInfo.participants} people — a subscription is required for ${next} people`)
                          }
                        }}
                      />
                    </label>
                  </div>

                  <div className="zm-capacity-chips">
                    {[2, 5, 10, 25, 50, 100].map((n) => (
                      <button
                        type="button"
                        key={n}
                        className={Number(scheduleDraft.maxParticipants) === n ? 'on' : ''}
                        onClick={() => {
                          updateSchedule({ maxParticipants: n })
                          if (n > planInfo.participants) {
                            showPlanToast(`${planInfo.plan.toUpperCase()} plan allows only ${planInfo.participants} people — a subscription is required for ${n} people`)
                          }
                        }}
                      >
                        {n} {n === 1 ? 'person' : 'people'}
                      </button>
                    ))}
                  </div>

                  <div className="zm-schedule-preview">
                    <span><Timer size={12} /> Duration {clampInt(scheduleDraft.duration, 1, 480, 30)} min</span>
                    <span><Users size={12} /> Capacity {clampInt(scheduleDraft.maxParticipants, 2, 500, 25)} people</span>
                    <span><Languages size={12} /> {scheduleDraft.defaultLanguage || 'English'}</span>
                  </div>

                  <span className="zm-form-sublabel">Participant language mode</span>
                  <div className="zm-mode-grid">
                    <button
                      type="button"
                      className={`zm-mode-card ${scheduleDraft.languageMode === 'each' ? 'on' : ''}`}
                      onClick={() => updateSchedule({ languageMode: 'each' })}
                    >
                      <Users size={16} />
                      <strong>Each person chooses</strong>
                      <small>Recommended · everyone speaks and hears in their own language</small>
                    </button>
                    <button
                      type="button"
                      className={`zm-mode-card ${scheduleDraft.languageMode === 'locked' ? 'on' : ''}`}
                      onClick={() => updateSchedule({ languageMode: 'locked' })}
                    >
                      <Lock size={16} />
                      <strong>Host locks the language</strong>
                      <small>Everyone uses {scheduleDraft.defaultLanguage} for this meeting</small>
                    </button>
                  </div>

                  <button
                    type="button"
                    className={`zm-form-toggle ${scheduleDraft.autoTranslate ? 'on' : ''}`}
                    onClick={() => updateSchedule({ autoTranslate: !scheduleDraft.autoTranslate })}
                  >
                    <span><Sparkles size={14} /> Auto-translate for everyone</span>
                    <span className="zm-toggle-pill"><i /></span>
                  </button>
                  <p className="zm-form-hint">
                    {scheduleDraft.autoTranslate
                      ? 'Every voice is translated into each participant’s chosen language.'
                      : 'Translation is off — everyone hears the original voices.'}
                  </p>
                </div>

                <label className="zm-form-field full">
                  <span>Agenda <small>(optional)</small></span>
                  <textarea
                    className="zm-form-textarea"
                    value={scheduleDraft.agenda}
                    onChange={(e) => updateSchedule({ agenda: e.target.value })}
                    placeholder="What will you discuss in this meeting?"
                    rows={3}
                    maxLength={280}
                  />
                </label>

                <label className="zm-form-field full">
                  <span>Repeat</span>
                  <select className="zm-form-select" value={scheduleDraft.repeat} onChange={(e) => updateSchedule({ repeat: e.target.value })}>
                    <option value="none">Does not repeat</option>
                    <option value="daily">Every day</option>
                    <option value="weekly">Every week</option>
                    <option value="biweekly">Every 2 weeks</option>
                  </select>
                </label>

                <div className="zm-form-toggles">
                  <button type="button" className={`zm-form-toggle ${scheduleDraft.autoRecord ? 'on' : ''}`} onClick={() => updateSchedule({ autoRecord: !scheduleDraft.autoRecord })}>
                    <span><Radio size={14} /> Remind me to record</span>
                    <span className="zm-toggle-pill"><i /></span>
                  </button>
                  <p className="zm-form-hint">
                    Recording never starts by itself — the meeting just shows a reminder and the host presses Record.
                  </p>
                </div>

                <div className="zm-schedule-preview">
                  <span><Link2 size={12} /> Invite link</span>
                  <code>{meetingLinkFor(scheduleDraft.roomId)}</code>
                  <button type="button" onClick={() => copy(meetingLinkFor(scheduleDraft.roomId), 'schedule-link')}>
                    {copied === 'schedule-link' ? <Check size={13} /> : <Copy size={13} />} Copy
                  </button>
                </div>

                {scheduleError && <p className="zm-form-error"><AlertTriangle size={13} /> {scheduleError}</p>}
              </div>

              <footer className="zm-modal-footer">
                <button type="button" className="zm-modal-btn ghost" onClick={() => { setScheduleOpen(false); setScheduleDraft(null) }}>
                  Cancel
                </button>
                <button type="button" className="zm-modal-btn primary" onClick={saveSchedule}>
                  <CalendarCheck size={15} /> {scheduleDraft.id ? 'Save changes' : 'Schedule meeting'}
                </button>
              </footer>
            </div>
          </div>
        )}

        {/* ── meeting details modal ── */}
        {detailsMeeting && (
          <div className="zm-meeting-modal-back" onClick={() => setDetailsMeeting(null)}>
            <div className="zm-meeting-modal zm-details-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Meeting details">
              <header className="zm-modal-head">
                <div className="zm-modal-title">
                  <span className="zm-modal-ic">
                    {detailsMeeting._type === 'history' ? <HistoryIcon size={18} /> : <CalendarCheck size={18} />}
                  </span>
                  <div>
                    <h2>{detailsMeeting.title}</h2>
                    <p>{detailsMeeting._type === 'history' ? 'Past meeting details' : 'Upcoming meeting details'}</p>
                  </div>
                </div>
                <button className="zm-modal-x" onClick={() => setDetailsMeeting(null)} aria-label="Close"><X size={17} /></button>
              </header>

              <div className="zm-modal-body">
                <div className="zm-detail-hero">
                  <span className={`zm-detail-badge ${detailsMeeting._type === 'history' ? 'done' : ''}`}>
                    {detailsMeeting._type === 'history' ? 'Completed' : 'Upcoming'}
                  </span>
                  <h3>{detailsMeeting.title}</h3>
                  <p>
                    <CalendarDays size={13} />
                    {detailsMeeting._type === 'history'
                      ? `${dateText(detailsMeeting.startedAt)} · ${timeText(detailsMeeting.startedAt)}`
                      : `${scheduledDateText(detailsMeeting.date)} · ${clockText(detailsMeeting.time)}`}
                    <span>·</span>
                    <Timer size={13} />
                    {detailsMeeting._type === 'history'
                      ? durationText(detailsMeeting.durationSecs)
                      : `${detailsMeeting.duration} min`}
                  </p>
                </div>

                <div className="zm-detail-grid">
                  <div><span>Host</span><strong>{detailsMeeting._type === 'history' ? (detailsMeeting.host || 'Abrar') : (detailsMeeting.hostName || name.trim() || 'Abrar')}</strong></div>
                  <div><span>Participants</span><strong>{detailsMeeting._type === 'history' ? detailsMeeting.participants : (detailsMeeting.invitees?.length || 0) + 1}</strong></div>
                  <div><span>Default language</span><strong>{detailsMeeting.defaultLanguage || meetingDefaultLanguage}</strong></div>
                  <div><span>Capacity</span><strong>{detailsMeeting.maxParticipants ? `${detailsMeeting.maxParticipants} people` : 'Not set'}</strong></div>
                  <div><span>Translation</span><strong>{detailsMeeting.autoTranslate !== false ? 'On for everyone' : 'Off'}</strong></div>
                  <div><span>Repeat</span><strong>{detailsMeeting._type === 'history' ? 'One-time' : (detailsMeeting.repeat === 'none' ? 'Does not repeat' : detailsMeeting.repeat)}</strong></div>
                  <div><span>Ends</span><strong>{detailsMeeting._type === 'history' ? '—' : clockFromMs(meetingEndMs(detailsMeeting))}</strong></div>
                </div>

                <div className="zm-detail-options">
                  <span><Languages size={12} /> {detailsMeeting.languageMode === 'locked' ? `Host locked: ${detailsMeeting.defaultLanguage || meetingDefaultLanguage}` : 'Each person chooses their language'}</span>
                  {detailsMeeting.autoTranslate !== false && <span><Sparkles size={12} /> Auto-translate on</span>}
                </div>

                {detailsMeeting._type === 'scheduled' && (
                  <>
                    <div className="zm-detail-section">
                      <h4>Invitees & languages</h4>
                      {detailsMeeting.invitees?.length ? (
                        <div className="zm-detail-invitees">
                          {detailsMeeting.invitees.map((inv, i) => (
                            <span key={`${inv.email}-${i}`}><Mail size={11} /> {inv.email} <em>{inv.lang}</em></span>
                          ))}
                        </div>
                      ) : <p>No invitees added yet.</p>}
                    </div>
                    {detailsMeeting.agenda && (
                      <div className="zm-detail-section">
                        <h4>Agenda</h4>
                        <p>{detailsMeeting.agenda}</p>
                      </div>
                    )}
                    <div className="zm-detail-options">
                      {detailsMeeting.autoRecord && <span><Radio size={12} /> Record reminder</span>}
                    </div>
                  </>
                )}

                {detailsMeeting._type === 'history' && (
                  <div className="zm-detail-section zm-history-media">
                    <h4><FileText size={12} /> Meeting script ({detailsMeeting.transcript?.length || 0} lines)</h4>
                    {detailsMeeting.transcript?.length ? (
                      <>
                        <ul className="zm-minutes-list zm-history-lines">
                          {detailsMeeting.transcript.map((line, i) => (
                            <li key={line.id || i}>
                              <span className="zm-min-no">{i + 1}</span>
                              <div>
                                <div className="zm-script-meta">
                                  <strong>{line.speaker || 'You'}</strong>
                                  <span>{line.time}</span>
                                  <em>{line.lang}</em>
                                  {line.kind === 'chat' && <b>chat</b>}
                                </div>
                                <p>{line.text}</p>
                                {line.translated && <small>{line.translated}</small>}
                              </div>
                            </li>
                          ))}
                        </ul>
                        <div className="zm-media-actions">
                          <button type="button" onClick={() => downloadScript(detailsMeeting.transcript, detailsMeeting)}>
                            <Download size={12} /> Script (.txt)
                          </button>
                          <button type="button" onClick={() => saveScriptPdf(detailsMeeting.transcript, detailsMeeting)}>
                            <FileText size={12} /> Save PDF
                          </button>
                        </div>
                      </>
                    ) : (
                      <p>No script was saved for this meeting.</p>
                    )}

                    <h4><Video size={12} /> Recording</h4>
                    {detailsMeeting.recordings?.length ? (
                      detailsMeeting.recordings.map((rec) => (
                        <div className="zm-recording-row" key={rec.id}>
                          <span>
                            <Video size={13} /> {fmt(rec.secs)} · {Math.max(1, Math.round((rec.size || 0) / 1024))} KB
                          </span>
                          <div className="zm-media-actions">
                            <button type="button" onClick={() => playRecording(rec)} disabled={recordingBusy === rec.id}>
                              <Play size={12} /> {recordingBusy === rec.id ? 'Loading…' : 'Play'}
                            </button>
                            <button type="button" onClick={() => downloadRecording(rec, detailsMeeting.roomId)} disabled={recordingBusy === rec.id}>
                              <Download size={12} /> Video
                            </button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p>No recording was saved for this meeting.</p>
                    )}

                    {activeRecording && (
                      <div className="zm-recording-preview">
                        <video src={activeRecording.url} controls autoPlay playsInline />
                        <button type="button" className="zm-btn ghost" onClick={clearActiveRecording}>
                          <X size={13} /> Close video
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div className="zm-schedule-preview">
                  <span><Link2 size={12} /> Invite link</span>
                  <code>{meetingLinkFor(detailsMeeting.roomId)}</code>
                  <button type="button" onClick={() => copyMeetingInvite(detailsMeeting.roomId)}>
                    {copied === `meeting-${detailsMeeting.roomId}` ? <Check size={13} /> : <Copy size={13} />} Copy
                  </button>
                </div>

                {detailsNotice && (
                  <p className="zm-form-error"><AlertTriangle size={13} /> {detailsNotice}</p>
                )}
              </div>

              <footer className="zm-modal-footer details">
                {detailsMeeting._type === 'scheduled' ? (
                  <>
                    <button type="button" className="zm-modal-btn primary" onClick={() => enterMeeting(detailsMeeting, 'start')}>
                      <Play size={14} /> Start meeting
                    </button>
                    <button type="button" className="zm-modal-btn" onClick={() => openSchedule(detailsMeeting)}>
                      <Pencil size={13} /> Edit
                    </button>
                    <button type="button" className="zm-modal-btn danger" onClick={() => { setDeleteError(''); setDeleteOpen(true) }}>
                      <Trash2 size={13} /> Delete meeting
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className="zm-modal-btn" disabled title="Meeting ended — rejoin is disabled">
                      <Lock size={13} /> Ended
                    </button>
                    <button type="button" className="zm-modal-btn danger" onClick={() => { setDeleteError(''); setDeleteOpen(true) }}>
                      <Trash2 size={13} /> Delete meeting
                    </button>
                  </>
                )}
              </footer>
            </div>
          </div>
        )}

        {/* delete confirmation portal — always above every modal */}
        {deleteOpen && detailsMeeting && createPortal(
          <div className="zm-meeting-modal-back zm-delete-back" onClick={() => setDeleteOpen(false)}>
            <div
              className="zm-delete-card"
              onClick={(event) => event.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label="Confirm delete meeting"
            >
              <span className="zm-delete-icon"><Trash2 size={22} /></span>
              <h3>Delete this meeting?</h3>
              <p>
                <strong>{detailsMeeting.title}</strong>{' '}
                {detailsMeeting._type === 'history'
                  ? '— its script, recordings and saved record will be permanently deleted. This cannot be undone.'
                  : '— this scheduled meeting will be cancelled. This cannot be undone.'}
              </p>
              {deleteError && (
                <p className="zm-delete-error"><AlertTriangle size={13} /> {deleteError}</p>
              )}
              <div className="zm-delete-actions">
                <button type="button" className="zm-delete-no" onClick={() => setDeleteOpen(false)}>
                  No, keep it
                </button>
                <button type="button" className="zm-delete-yes" onClick={deleteMeeting}>
                  Yes, delete
                </button>
              </div>
            </div>
          </div>,
          document.querySelector('.zm-root') || document.body
        )}
      </div>
    )
  }

  /* ── STAGE 1.5 — WAITING ROOM (guests wait until the host admits them) ── */
  if (stage === 'waiting' && waitingInfo) {
    const requestAgain = () => {
      setWaitDenied(false)
      setWaitEnded(false)
      setWaitingInfo((w) => (w ? { ...w } : w))
    }
    const blocked = waitDenied || waitEnded
    return (
      <div className="zm-root">
        <div className="zm-prejoin">
          <section className={`zm-wait-card ${blocked ? 'denied' : ''}`}>
            <span className="zm-wait-icon">
              {blocked ? <AlertTriangle size={26} /> : <Shield size={26} />}
            </span>
            <h1>
              {waitEnded ? 'The meeting has ended' : waitDenied ? 'The host did not admit you' : 'Waiting room'}
            </h1>
            <p className="zm-wait-title">{waitingInfo.title}</p>
            <p className="zm-wait-text">
              {waitEnded
                ? 'The host ended this meeting, so the room is closed now.'
                : waitDenied
                  ? 'Your request was denied. You can ask again or head back to the meeting hub.'
                  : `You are in the waiting room, ${waitingInfo.name}. The host will let you in shortly.`}
            </p>

            {!blocked && (
              <div className="zm-wait-status">
                <span className="zm-wait-spinner" />
                Waiting for the host…
              </div>
            )}
            {!blocked && waitSeconds >= 45 && (
              <p className="zm-form-hint">
                The host needs to be in the meeting and press “Start meeting” to admit you.
              </p>
            )}

            <div className="zm-wait-meta">
              <span><Shield size={12} /> {waitingInfo.roomId}</span>
              {waitingInfo.email && <span><Mail size={12} /> {waitingInfo.email}</span>}
              {roomWindow?.endMs && <span><Clock size={12} /> Ends {clockFromMs(roomWindow.endMs)}</span>}
            </div>

            <div className="zm-wait-actions">
              {waitDenied && !waitEnded && (
                <button type="button" className="zm-btn blue" onClick={requestAgain}>
                  <RefreshCw size={15} /> Ask again
                </button>
              )}
              <button type="button" className="zm-btn ghost" onClick={leaveWaitingRoom}>
                <ArrowLeft size={15} /> Back to meetings
              </button>
            </div>

            <p className="zm-note">
              {waitEnded ? 'Ask the host for a new invite to meet again.' : 'Only the host can let you in — keep this tab open.'}
            </p>
          </section>
        </div>
      </div>
    )
  }

  /* ── invite popup: shows the shareable room link (copy · WhatsApp · email · device share) ── */
  const inviteDialog = !inviteOpen ? null : createPortal(
    <div className="zm-meeting-modal-back" onClick={() => setInviteOpen(false)}>
      <div
        className="zm-meeting-modal zm-invite-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Invite people to this meeting"
      >
        <header className="zm-modal-head">
          <div className="zm-modal-title">
            <span className="zm-modal-ic"><UserPlus size={18} /></span>
            <div>
              <h2>Invite people</h2>
              <p>Share this link — anyone with it can join the room.</p>
            </div>
          </div>
          <button type="button" className="zm-modal-x" onClick={() => setInviteOpen(false)} aria-label="Close">
            <X size={17} />
          </button>
        </header>

        <div className="zm-modal-body">
          <div className="zm-invite-meta">
            <span><Video size={12} /> {meetingTitle || 'Instant meeting'}</span>
            <span><Lock size={12} /> {roomId}</span>
          </div>

          <div className="zm-form-field full">
            <span>Invite link</span>
            <div className="zm-invite-link">
              <Link2 size={14} />
              <input
                readOnly
                value={link}
                onFocus={(event) => event.target.select()}
                aria-label="Meeting invite link"
              />
              <button type="button" className="zm-invite-copy" onClick={() => copy(link, 'invite-link')}>
                {copied === 'invite-link' ? <Check size={13} /> : <Copy size={13} />}
                {copied === 'invite-link' ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <span className="zm-form-sublabel">Share with people</span>
          <div className="zm-invite-share">
            <a
              className="zm-invite-share-btn"
              href={`https://wa.me/?text=${encodeURIComponent(inviteMessage)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageSquare size={13} /> WhatsApp
            </a>
            <a
              className="zm-invite-share-btn"
              href={`mailto:?subject=${encodeURIComponent(meetingTitle || 'Meeting invite')}&body=${encodeURIComponent(inviteMessage)}`}
            >
              <Mail size={13} /> Email
            </a>
            <button type="button" className="zm-invite-share-btn" onClick={shareInvite}>
              <Send size={13} /> {copied === 'invite-link' ? 'Link copied' : 'Share'}
            </button>
          </div>

          <p className="zm-form-hint">
            This room only stays open while the meeting is live — send the link to the people you want in.
          </p>
        </div>
      </div>
    </div>,
    document.querySelector('.zm-root') || document.body,
  )

  /* ── STAGE 1 — ZOOM-STYLE PRE-JOIN (camera check + translation + invite) ── */
  if (stage === 'prejoin') {
    return (
      <div className="zm-root">
        <div className="zm-prejoin">
          <div className="zm-prejoin-shell">
            {planToast && (
              <div className="zm-plan-toast" role="status">
                <Crown size={13} /> {planToast}
              </div>
            )}
            {planLockModal}
            <div className="zm-meeting-bar">
              <button className="zm-back-lobby" onClick={backToLobby}>
                <ArrowLeft size={15} /> Meetings
              </button>
              <span className={`zm-mode-pill ${joinMode === 'start' ? 'new' : ''}`}>
                {joinMode === 'start' ? 'New meeting' : 'Joining'}
              </span>
              <span className="zm-meeting-title-chip">{meetingTitle}</span>
              <button className="zm-link-btn" onClick={() => setInviteOpen(true)}>
                <Link2 size={14} /> Invite link
              </button>
            </div>

            <div className="zm-prejoin-grid">
            {/* camera preview */}
            <section className="zm-preview-card">
              <div className={`zm-preview-video ${camOn ? 'cam-on' : ''}`}>
                {camOn ? (
                  <video ref={attachStream} className="zm-preview-video-el" autoPlay playsInline muted />
                ) : (
                  <div className="zm-preview-avatar" style={{ background: GRADS[0] }}>{meAvatar ? <img src={meAvatar} alt={name || 'me'} /> : initial}</div>
                )}

                <span className="zm-preview-name">
                  {name || 'You'} {micOn ? <Mic size={11} /> : <MicOff size={11} />}
                </span>

                <div className="zm-preview-actions">
                  <button
                    className={`zm-round ${micOn ? 'on' : 'off'}`}
                    onClick={toggleMic}
                    title={micOn ? 'Mute microphone' : 'Unmute microphone'}
                  >
                    {micOn ? <Mic size={18} /> : <MicOff size={18} />}
                  </button>
                  <button
                    className={`zm-round ${camOn ? 'on' : 'off'}`}
                    onClick={toggleCam}
                    title={camOn ? 'Stop camera' : 'Start camera'}
                  >
                    {camOn ? <Video size={18} /> : <VideoOff size={18} />}
                  </button>
                </div>
              </div>

              <div className="zm-preview-meta">
                <span><span className={`zm-dot ${micOn ? 'on' : ''}`} /> Mic {micOn ? 'on' : 'off'}</span>
                <span className="zm-level" title="Live microphone level">
                  <span className="zm-mic-meter"><span className="zm-mic-meter-bar" style={{ width: `${micOn ? micLevel : 0}%` }} /></span>
                </span>
                <span><span className={`zm-dot ${camOn ? 'on' : ''}`} /> Camera {camOn ? 'on' : 'off'}</span>
                <span><span className="zm-dot on" /> {participants.length + 1} in room</span>
              </div>
            </section>

            {/* join panel */}
            <section className="zm-join-card">
              <div className="zm-join-top">
                <span className="zm-join-eyebrow">
                  {joinMode === 'start' ? 'Start a new room' : 'Join this room'}
                </span>
                <span className="zm-join-ready"><span className="zm-dot on" /> Translation ready</span>
              </div>

              <h1 className="zm-title">
                {joinMode === 'start' ? 'Start your meeting' : 'Ready to join?'}
              </h1>
              <p className="zm-sub">
                Review your name and translation settings — you can also change your mic,
                camera, and languages inside the meeting.
              </p>

              <label className="zm-field">
                <span>Your name</span>
                <input
                  value={name}
                  onChange={(e) => { setName(e.target.value); setNameError('') }}
                  maxLength={28}
                  placeholder="Your name"
                />
              </label>
              {nameError && <p className="zm-name-error"><AlertTriangle size={13} /> {nameError}</p>}

              {roomWindow && (
                <p className="zm-form-hint zm-prejoin-window">
                  <Clock size={12} />
                  <span>
                    {Date.now() < roomWindow.startMs
                      ? `Starts ${clockFromMs(roomWindow.startMs)} · ends ${clockFromMs(roomWindow.endMs)}`
                      : `This room closes automatically at ${clockFromMs(roomWindow.endMs)}`}
                  </span>
                </p>
              )}

              <div className={`zm-translate ${translationOn ? 'on' : 'off'}`}>
                <div className="zm-translate-head">
                  <span><Languages size={15} /> Voice Converter translation</span>
                  <div className="zm-translate-tools">
                    <button
                      type="button"
                      className={`zm-voice-btn ${voicePlayback ? 'on' : ''}`}
                      onClick={() => setVoicePlayback((v) => !v)}
                      title="Translated voice playback"
                    >
                      {voicePlayback ? <Volume2 size={13} /> : <VolumeX size={13} />}
                      {voicePlayback ? 'Voice on' : 'Voice off'}
                    </button>
                    <button
                      className={`zm-switch ${translationOn ? 'on' : ''}`}
                      onClick={() => setTranslationOn((v) => !v)}
                      aria-label="Toggle translation"
                    ><span /></button>
                  </div>
                </div>

                <div className="zm-lang-grid">
                  <LangPicker label="I will speak in" value={speakLang} onChange={setSpeakLang} disabled={meetingLanguageMode === 'locked'} />
                  <button
                    type="button"
                    className="zm-lang-swap"
                    onClick={() => { const s = speakLang; setSpeakLang(theirLang); setTheirLang(s) }}
                    title="Swap languages"
                  ><ArrowRightLeft size={14} /></button>
                  <LangPicker label="They will speak in" value={theirLang} onChange={setTheirLang} disabled={meetingLanguageMode === 'locked'} />
                </div>

                {speakLang === theirLang && (
                  <p className="zm-note warn">
                    <AlertTriangle size={11} /> Both languages are the same — translation is not needed.
                  </p>
                )}
              </div>

              {mediaError && (
                <div className="zm-media-error"><AlertTriangle size={14} /> {mediaError}</div>
              )}

              <div className={`zm-plan-banner ${planInfo.plan}`}>
                <span>
                  <Crown size={12} /> {planInfo.plan.toUpperCase()} plan · {planInfo.minutes} min meeting · {planInfo.participants} people
                </span>
                {onOpenPricing && (
                  <button type="button" className="zm-plan-upgrade" onClick={onOpenPricing}>
                    <Sparkles size={12} /> Upgrade
                  </button>
                )}
              </div>

              {overSeats && (
                <div className="zm-plan-lock-note" role="alert">
                  <Lock size={13} />
                  <span>
                    <strong>Subscribe first:</strong> the {planInfo.plan.toUpperCase()} plan allows only {planInfo.participants} people
                    {' '}— this meeting has {participants.length + 1}.
                  </span>
                  {onOpenPricing && (
                    <button type="button" className="zm-plan-upgrade" onClick={onOpenPricing}>
                      <Crown size={12} /> Buy subscription
                    </button>
                  )}
                </div>
              )}

              <button className="zm-join-btn" onClick={startMeeting}>
                <Video size={18} />{' '}
                {joinMode === 'start' ? 'Start meeting' : 'Join meeting'}
              </button>
            </section>
            </div>
          </div>
        </div>
        {inviteDialog}
      </div>
    )
  }

  /* ── STAGE 2 — LIVE MEETING (Zoom-style grid + toolbar + panels) ── */
  if (stage === 'live') {
    return (
      <div className="zm-root zm-live">
        {planToast && (
          <div className="zm-plan-toast" role="status">
            <Crown size={13} /> {planToast}
          </div>
        )}
        {planLockModal}
        {/* top bar */}
        <header className="zm-topbar">
          <div className="zm-topbar-left">
            <span className="zm-live-badge"><span className="zm-live-dot" /> Live</span>
            <span className="zm-meeting-title">{meetingTitle || 'Multi-language meeting'}</span>
            <span className="zm-timer"><Clock size={12} /> {fmt(seconds)}</span>
            <span className={`zm-plan-chip ${planInfo.plan}`} title={`${planInfo.plan} plan · ${planInfo.minutes} min · ${planInfo.participants} people`}>
              <Crown size={11} /> {planInfo.plan.toUpperCase()} · {planInfo.minutes}m · {planInfo.participants}p
            </span>
            <span className={`zm-timer zm-plan-timer ${planLeft <= Math.min(120, planCapSecs * 0.2) ? 'warn' : ''}`} title="Plan minutes left">
              <Timer size={12} /> Plan: {countdownText(planLeft)}
            </span>
            {timeLeft !== null && (
              <span className={`zm-timer zm-timer-end ${timeLeft <= 300 ? 'warn' : ''}`} title="Time left before this room closes automatically">
                <Timer size={12} /> Ends in {countdownText(timeLeft)}
              </span>
            )}
          </div>
          <div className="zm-topbar-right">
            <button
              type="button"
              className="zm-chip link"
              onClick={() => setInviteOpen(true)}
              title="Show invite link to share"
            >
              <Link2 size={12} /> Invite link
            </button>
            <span className="zm-chip"><Shield size={12} /> Encrypted</span>
            <span className="zm-chip"><Languages size={12} /> Base {meetingDefaultLanguage}</span>
            <span className={`zm-chip blue ${translationOn ? '' : 'off'}`}>
              <Mic size={12} /> {speakLang} → {theirLang}
            </span>
            <span className={`zm-chip blue ${translationOn ? '' : 'off'}`}>
              <Globe2 size={12} /> {theirLang} → {listenLang}
            </span>
            {locked && <span className="zm-chip warn"><Lock size={12} /> Locked</span>}
            {sharing && <span className="zm-chip green"><MonitorUp size={12} /> Sharing</span>}
            {recording && (
              <span
                className={`zm-chip rec ${recordingPaused ? 'paused' : ''}`}
                title={recordingPaused ? 'Recording is paused — press Resume to continue' : 'Meeting recording is on'}
              >
                <span className="zm-rec-dot" /> {recordingPaused ? 'PAUSED' : 'REC'} {fmt(recordingSecs)}
              </span>
            )}
            {speechListening && <span className="zm-chip green"><Mic size={12} /> Script live</span>}
            {speechError && <span className="zm-chip warn" title={speechError}><MicOff size={12} /> Script off</span>}
          </div>
        </header>

        {/* recording indicator — pinned to the top center of the page */}
        {joinMode === 'start' && recording && (
          <div className={`zm-rec-indicator ${recordingPaused ? 'paused' : ''}`} role="status" aria-live="polite">
            <span className="zm-rec-dot" />
            <strong>{recordingPaused ? 'Recording paused' : 'Recording on'}</strong>
            <span className="zm-rec-indicator-time">{fmt(recordingSecs)}</span>
          </div>
        )}

        {mediaError && (
          <div className="zm-media-error zm-live-error"><AlertTriangle size={14} /> {mediaError}</div>
        )}
        {recordingError && (
          <div className="zm-media-error zm-live-error"><AlertTriangle size={14} /> {recordingError}</div>
        )}
        {recordingNotice && !recordingError && (
          <div className="zm-rec-note"><Check size={13} /> {recordingNotice}</div>
        )}
        {recordReminder && !recording && joinMode === 'start' && (
          <div className="zm-rec-note zm-rec-hint">
            <Radio size={13} />
            Auto-record reminder is on — press the <strong>Record</strong> button below to start recording.
          </div>
        )}

        {/* waiting-room requests — only the host sees this */}
        {joinMode === 'start' && joinRequests.length > 0 && (
          <div className="zm-admit-bar">
            <span className="zm-admit-title"><UserPlus size={14} /> Waiting to join</span>
            <div className="zm-admit-list">
              {joinRequests.map((req) => (
                <div className="zm-admit-item" key={req.clientId}>
                  <span className="zm-admit-name">
                    {req.name}
                    {req.email && <em>{req.email}</em>}
                  </span>
                  <button type="button" className="admit" onClick={() => respondToJoinRequest(req, true)}>Admit</button>
                  <button type="button" className="deny" onClick={() => respondToJoinRequest(req, false)}>Deny</button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className={`zm-body ${sharing ? 'is-sharing' : ''}`}>
          {sharing ? (
            <div className="zm-share-stage">
              <div className="zm-share-frame">
                <video ref={screenVideoRef} className="zm-share-video" autoPlay playsInline muted />
                <div className="zm-share-bar">
                  <span><MonitorUp size={14} /> You are presenting</span>
                  <button onClick={stopShare}><X size={14} /> Stop presenting</button>
                </div>
              </div>

              <div className="zm-thumbs">
                {tiles.map((t) => (
                  <div className="zm-thumb" key={t.key || t.id} title={t.me ? 'You' : t.name}>
                    {t.me && camOn ? (
                      <video ref={attachStream} className="zm-thumb-video" autoPlay playsInline muted />
                    ) : !t.me && t.camOn ? (
                      <Video size={18} />
                    ) : (
                      <span className="zm-thumb-avatar">
                        {t.me && meAvatar ? <img src={meAvatar} alt={t.name || 'me'} /> : (t.name || (t.me ? 'Y' : '?')).charAt(0).toUpperCase()}
                      </span>
                    )}
                    <span className="zm-thumb-name">{t.me ? (t.name || 'You') : t.name}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className={`zm-grid count-${Math.min(tiles.length, 4)}`}>
            {tiles.map((t, i) => (
              <div key={t.key || t.id} className={`zm-tile ${speakerIdx === i && t.micOn ? 'speaking' : ''}`}>
                <div className="zm-tile-video" style={{ background: t.bg }}>
                  {t.me && camOn ? (
                    <video ref={attachStream} className="zm-tile-video-el" autoPlay playsInline muted />
                  ) : !t.me && t.camOn ? (
                    <span className="zm-tile-cam"><Video size={26} /></span>
                  ) : (
                    <span className="zm-tile-avatar">
                      {t.me && meAvatar ? <img src={meAvatar} alt={t.name || 'me'} /> : (t.name.charAt(0).toUpperCase() || (t.me ? 'Y' : '?'))}
                    </span>
                  )}

                  {speakerIdx === i && t.micOn && (
                    <span className="zm-speak-wave"><i /><i /><i /></span>
                  )}
                  {t.me && handRaised && <span className="zm-hand">✋</span>}
                  {t.me && reaction && <span className="zm-reaction">{reaction}</span>}
                </div>

                <div className="zm-tile-bar">
                  <span className="zm-tile-name">
                    {t.me ? (t.name || 'You') : t.name}
                    {t.host && <Crown size={11} className="zm-crown" />}
                  </span>
                  <span className="zm-tile-lang"><Languages size={10} /> {t.listens}</span>
                  <span className={`zm-tile-mic ${t.micOn ? '' : 'off'}`}>
                    {t.micOn ? <Mic size={12} /> : <MicOff size={12} />}
                  </span>
                </div>
              </div>
            ))}
            </div>
          )}

          {/* side panel */}
          {panel && (
            <aside className="zm-side">
              <header className="zm-side-head">
                <span>
                  {panel === 'participants' && `Participants (${participants.length + 1})`}
                  {panel === 'chat' && 'Meeting chat'}
                  {panel === 'translation' && 'Translation'}
                </span>
                <button onClick={() => setPanel(null)} title="Close panel"><X size={16} /></button>
              </header>

              {panel === 'participants' && (
                <div className="zm-side-body">
                  <div className="zm-host-row">
                    <button className={`zm-pill ${mutedAll ? 'on' : ''}`} onClick={toggleMuteAll}>
                      <MicOff size={13} /> {mutedAll ? 'All muted' : 'Mute all'}
                    </button>
                    <button className={`zm-pill ${locked ? 'warn' : ''}`} onClick={() => setLocked((v) => !v)}>
                      {locked ? <Lock size={13} /> : <Unlock size={13} />} {locked ? 'Locked' : 'Lock room'}
                    </button>
                    <button className="zm-pill" onClick={() => setInviteOpen(true)} title="Show the invite link to share">
                      <UserPlus size={13} /> Invite
                    </button>
                  </div>

                  <div className="zm-person me">
                    <span className="zm-person-avatar" style={{ background: GRADS[0] }}>{meAvatar ? <img src={meAvatar} alt={name || 'me'} /> : (name || 'Y').charAt(0).toUpperCase()}</span>
                    <div className="zm-person-info">
                      <span>{name || 'You'}</span>
                      <small>
                        {joinMode === 'start' && <><Crown size={10} /> Host · </>}
                        listens {listenLang}
                      </small>
                    </div>
                    <button className="zm-person-mic" onClick={toggleMic} title="Toggle your mic">
                      {micOn ? <Mic size={14} /> : <MicOff size={14} />}
                    </button>
                  </div>

                  {participants.map((p) => (
                    <div className="zm-person" key={p.id}>
                      <span className="zm-person-avatar" style={{ background: p.bg }}>{p.name.charAt(0)}</span>
                      <div className="zm-person-info">
                        <span>{p.name}</span>
                        <small>{p.host && <><Crown size={10} /> Host · </>}listens {p.listens}</small>
                      </div>
                      <button className="zm-person-mic" onClick={() => toggleParticipantMic(p.id)} title="Mute / unmute participant">
                        {p.micOn && !mutedAll ? <Mic size={14} /> : <MicOff size={14} />}
                      </button>
                      <button className="zm-person-remove" onClick={() => removeParticipant(p.id)} title="Remove from meeting">
                        <X size={13} />
                      </button>
                    </div>
                  ))}

                  {participants.length === 0 && (
                    <p className="zm-side-empty">You are the only one in this room. Share the invite link to bring in the people you invited.</p>
                  )}
                </div>
              )}

              {panel === 'chat' && (
                <div className="zm-side-body zm-chat">
                  <div className="zm-chat-list">
                    {messages.length === 0 && (
                      <p className="zm-side-empty">No messages yet — say hello to the room.</p>
                    )}
                    {messages.map((m) => (
                      <div key={m.id} className={`zm-msg ${m.me ? 'me' : ''}`}>
                        <span className="zm-msg-name">{m.name} <small>{m.time}</small></span>
                        <p>{m.text}</p>
                        {m.me && <span className="zm-msg-tag"><Sparkles size={10} /> translated to all languages</span>}
                      </div>
                    ))}
                    <div ref={chatEndRef} />
                  </div>

                  <div className="zm-chat-input">
                    <input
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); send() } }}
                      placeholder="Message (auto-translated)..."
                    />
                    <button onClick={send} title="Send"><Send size={16} /></button>
                  </div>
                </div>
              )}

              {panel === 'translation' && (
                <div className="zm-side-body">
                  <div className="zm-translate-head">
                    <span><Languages size={15} /> Live dubbing</span>
                    <div className="zm-translate-tools">
                      <button
                        type="button"
                        className={`zm-voice-btn ${voicePlayback ? 'on' : ''}`}
                        onClick={() => setVoicePlayback((v) => !v)}
                        title="Translated voice playback"
                      >
                        {voicePlayback ? <Volume2 size={13} /> : <VolumeX size={13} />}
                        {voicePlayback ? 'Voice on' : 'Voice off'}
                      </button>
                      <button
                        className={`zm-switch ${translationOn ? 'on' : ''}`}
                        onClick={() => setTranslationOn((v) => !v)}
                        aria-label="Toggle translation"
                      ><span /></button>
                    </div>
                  </div>

                  <div className="zm-lang-grid">
                    <LangPicker label="I will speak in" value={speakLang} onChange={setSpeakLang} />
                    <button
                      type="button"
                      className="zm-lang-swap"
                      onClick={() => { const s = speakLang; setSpeakLang(theirLang); setTheirLang(s) }}
                      title="Swap languages"
                    ><ArrowRightLeft size={14} /></button>
                    <LangPicker label="They will speak in" value={theirLang} onChange={setTheirLang} />
                  </div>

                  <div className="zm-slider">
                    <div className="zm-slider-top"><span>AI translated</span><strong>{aiMix}%</strong></div>
                    <input type="range" min="0" max="100" value={aiMix} onChange={(e) => setAiMix(Number(e.target.value))} />
                    <div className="zm-slider-top"><span>Original</span><strong>{100 - aiMix}%</strong></div>
                  </div>

                  {speakLang === theirLang && (
                    <p className="zm-note warn">
                      <AlertTriangle size={11} /> Both languages are the same — translation is not needed.
                    </p>
                  )}

                  <p className="zm-note">
                    {translationOn ? 'Translation on' : 'Translation is off — original voice.'}
                    {voicePlayback ? ' · voice on' : ' · voice off'}
                  </p>

                  <button
                    className="zm-pill"
                    onClick={() => { setSpeakLang('English'); setTheirLang('Urdu'); setAiMix(70); setTranslationOn(true); setVoicePlayback(true) }}
                  >
                    <RefreshCw size={13} /> Reset defaults
                  </button>
                </div>
              )}
            </aside>
          )}
        </div>

        {/* bottom toolbar */}
        <footer className="zm-toolbar">
          <div className="zm-toolbar-inner">
            <button className="zm-tool" onClick={toggleMic} title={micOn ? 'Mute microphone' : 'Unmute microphone'}>
              <span className={`zm-tool-icon ${micOn ? '' : 'red'}`}>{micOn ? <Mic size={20} /> : <MicOff size={20} />}</span>
              <span className="zm-tool-label">{micOn ? 'Mute' : 'Unmute'}</span>
            </button>

            <button className="zm-tool" onClick={toggleCam} title={camOn ? 'Stop camera' : 'Start camera'}>
              <span className={`zm-tool-icon ${camOn ? '' : 'red'}`}>{camOn ? <Video size={20} /> : <VideoOff size={20} />}</span>
              <span className="zm-tool-label">{camOn ? 'Stop video' : 'Start video'}</span>
            </button>

            <button className="zm-tool" onClick={() => setPanel((p) => (p === 'participants' ? null : 'participants'))} title="Participants">
              <span className={`zm-tool-icon ${panel === 'participants' ? 'active' : ''}`}>
                <Users size={20} />
                <i className="zm-badge">{participants.length + 1}</i>
              </span>
              <span className="zm-tool-label">Participants</span>
            </button>

            <button className="zm-tool" onClick={() => setPanel((p) => (p === 'chat' ? null : 'chat'))} title="Meeting chat">
              <span className={`zm-tool-icon ${panel === 'chat' ? 'active' : ''}`}><MessageSquare size={20} /></span>
              <span className="zm-tool-label">Chat</span>
            </button>

            <button className="zm-tool" onClick={() => setPanel((p) => (p === 'translation' ? null : 'translation'))} title="Translation settings">
              <span className={`zm-tool-icon ${translationOn ? 'active' : ''}`}><Languages size={20} /></span>
              <span className="zm-tool-label">Translate</span>
            </button>

            <button className="zm-tool" onClick={toggleShare} title={sharing ? 'Stop sharing' : 'Share screen'}>
              <span className={`zm-tool-icon ${sharing ? 'active' : ''}`}><MonitorUp size={20} /></span>
              <span className="zm-tool-label">{sharing ? 'Stop share' : 'Share'}</span>
            </button>

            {joinMode === 'start' && (
              <button
                className={`zm-tool ${recording ? 'recording' : ''} ${recordingPaused ? 'rec-paused' : ''} ${recordReminder && !recording ? 'rec-ready' : ''}`}
                onClick={toggleRecording}
                title={recording
                  ? (recordingPaused ? 'Resume recording (continues the same clip)' : 'Pause recording (nothing is lost)')
                  : 'Record this meeting (video + mic)'}
                aria-pressed={recording}
              >
                <span className={`zm-tool-icon ${recording && !recordingPaused ? 'red' : ''}`}>
                  {!recording ? <Radio size={20} /> : recordingPaused ? <Play size={18} /> : <Pause size={18} />}
                </span>
                <span className="zm-tool-label">
                  {recording ? `${recordingPaused ? 'Resume' : 'Pause'} ${fmt(recordingSecs)}` : 'Record'}
                </span>
              </button>
            )}

            <button className="zm-tool" onClick={() => setHandRaised((v) => !v)} title="Raise hand">
              <span className={`zm-tool-icon ${handRaised ? 'active' : ''}`}><Hand size={20} /></span>
              <span className="zm-tool-label">Raise hand</span>
            </button>

            <div className="zm-react-wrap">
              <button className="zm-tool" onClick={() => setEmojiOpen((v) => !v)} title="Send reaction">
                <span className="zm-tool-icon"><Smile size={20} /></span>
                <span className="zm-tool-label">React</span>
              </button>
              {emojiOpen && (
                <div className="zm-emoji-pop">
                  {EMOJIS.map((e) => <button key={e} onClick={() => react(e)}>{e}</button>)}
                </div>
              )}
            </div>

            <button className="zm-tool leave" onClick={() => endMeeting('left')} title="Leave meeting">
              <span className="zm-tool-icon red-fill"><PhoneOff size={20} /></span>
              <span className="zm-tool-label">Leave</span>
            </button>
          </div>
        </footer>

        {inviteDialog}
      </div>
    )
  }

  /* ── STAGE 3 — ZOOM-STYLE "YOU LEFT THE MEETING" SCREEN ── */
  return (
    <div className="zm-root zm-end-root">
      {showSummary ? (
        <div className="zm-summary-view">
          <div className="zm-summary-top">
            <button className="zm-btn ghost" onClick={() => setShowSummary(false)}>
              <ArrowLeft size={15} /> Back
            </button>
            <span className="zm-chip blue"><Sparkles size={11} /> AI Companion</span>
          </div>

          <section className="zm-script-hero">
            <div className="zm-script-hero-main">
              <span className="zm-chip blue"><Sparkles size={11} /> Meeting script</span>
              <h2>{meetingTitle || 'Meeting'}</h2>
              <p>
                {dateText(new Date(Date.now() - seconds * 1000).toISOString())} · {fmt(seconds)}
              </p>
              <div className="zm-script-hero-tags">
                <span><Languages size={11} /> {speakLang} ⇄ {listenLang}</span>
                <span><Mic size={11} /> {transcript.filter((line) => line.kind === 'speech').length} spoken lines</span>
                {sessionRecordings.length > 0 && <span><Video size={11} /> {sessionRecordings.length} recording</span>}
              </div>
            </div>
            <div className="zm-script-stats">
              <div><strong>{fmt(seconds)}</strong><span>Duration</span></div>
              <div><strong>{transcript.length}</strong><span>Lines</span></div>
              <div><strong>{participants.length + 1}</strong><span>People</span></div>
              <div><strong>{sessionRecordings.length}</strong><span>Recordings</span></div>
            </div>
          </section>

          {mongoStatus && (
            <div className={`zm-db-status ${/fail|nahi|error/i.test(mongoStatus) ? 'warn' : ''}`}>
              {/fail|nahi|error/i.test(mongoStatus) ? <AlertTriangle size={14} /> : <Check size={14} />}
              {mongoStatus}
            </div>
          )}

          <section className="zm-minutes-card">
            <div className="zm-minutes-head">
              <h3><FileText size={16} /> Live transcript</h3>
              <span className="zm-chip blue">{transcript.length} lines</span>
            </div>

            <div className="zm-note-add">
              <input
                value={noteDraft}
                onChange={(event) => setNoteDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    addManualNote()
                  }
                }}
                placeholder="Type a meeting note here (use this if mic capture is off)…"
                maxLength={500}
              />
              <button type="button" onClick={addManualNote} disabled={!noteDraft.trim()}>
                <Plus size={13} /> Add note
              </button>
            </div>
            {speechError && (
              <p className="zm-form-error"><AlertTriangle size={13} /> {speechError}</p>
            )}
            {recordingError && (
              <p className="zm-form-error"><AlertTriangle size={13} /> {recordingError}</p>
            )}

            {transcript.length > 0 ? (
              <ul className="zm-minutes-list zm-script-list">
                {transcript.map((line, i) => (
                  <li key={line.id || i}>
                    <span className="zm-min-no">{i + 1}</span>
                    <div>
                      <div className="zm-script-meta">
                        <strong>{line.speaker || 'You'}</strong>
                        <span>{line.time}</span>
                        <em>{line.lang}</em>
                        {line.kind === 'chat' && <b>chat</b>}
                        {line.translated && <span className="zm-script-tr">→ {listenLang}</span>}
                      </div>
                      <p>{line.text}</p>
                      {line.translated && <small>{line.translated}</small>}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="zm-script-empty modern">
                <span className="zm-script-empty-icon"><MicOff size={22} /></span>
                <div>
                  <p>No spoken words were captured</p>
                  <span>Allow microphone access and use Chrome or Edge. Meeting chat lines are saved in the script too.</span>
                </div>
                <span className="zm-chip warn">Transcription off</span>
              </div>
            )}

            {sessionRecordings.length > 0 && (
              <div className="zm-script-recordings">
                <h4>
                  <Video size={14} /> Saved recordings
                  <span>{sessionRecordings.length}</span>
                </h4>
                {sessionRecordings.map((rec) => (
                  <div className="zm-recording-row" key={rec.id}>
                    <span>
                      <Video size={13} /> {fmt(rec.secs)} · {Math.max(1, Math.round((rec.size || 0) / 1024))} KB
                      <em className={`zm-rec-source ${rec.remote ? 'db' : ''}`}>
                        {rec.remote ? 'Saved' : 'On this device'}
                      </em>
                    </span>
                    <div className="zm-media-actions">
                      <button
                        type="button"
                        onClick={() => playRecording(rec)}
                        disabled={recordingBusy === rec.id}
                      >
                        <Play size={12} /> {recordingBusy === rec.id ? 'Loading…' : 'Play'}
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadRecording(rec)}
                        disabled={recordingBusy === rec.id}
                      >
                        <Download size={12} /> Video
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeRecording && (
              <div className="zm-recording-preview">
                <video src={activeRecording.url} controls autoPlay playsInline />
                <button type="button" className="zm-btn ghost" onClick={clearActiveRecording}>
                  <X size={13} /> Close video
                </button>
              </div>
            )}

            <div className="zm-minutes-foot">
              <button
                type="button"
                className="zm-btn blue"
                onClick={() => downloadScript()}
                disabled={!transcript.length}
              >
                <Download size={15} /> Script (.txt)
              </button>
              <button
                type="button"
                className="zm-btn ghost"
                onClick={() => saveScriptPdf()}
                disabled={!transcript.length}
              >
                <FileText size={15} /> Save PDF
              </button>
              {sessionRecordings.length > 0 && (
                <button
                  type="button"
                  className="zm-btn ghost"
                  onClick={() => downloadRecording(sessionRecordings[0])}
                >
                  <Video size={15} /> Download video
                </button>
              )}
              <span className="zm-note">PDF: choose “Save as PDF” in the print window.</span>
            </div>
            <p className="zm-note zm-save-note">
              <Check size={12} />
              {transcript.length || sessionRecordings.length
                ? 'This meeting is being saved in the Created / Attended section of your history.'
                : 'No script or recording was captured — nothing was saved to history.'}
            </p>
          </section>
        </div>
      ) : (
        <div className="zm-end-modal">
          <section className="zm-end-card">
            <span className={`zm-end-icon ${endReason === 'time' || endReason === 'plan' ? 'time' : ''}`}>
              {endReason === 'time' || endReason === 'plan' ? <Timer size={26} /> : <Check size={28} />}
            </span>
            <h2>{endReason === 'plan' ? 'Subscribe first to continue' : endReason === 'time' ? 'Meeting ended' : 'You left the meeting'}</h2>
            {endReason === 'plan' && (
              <p className="zm-end-note">
                Your {planInfo.minutes} minutes are up — that is the {planInfo.plan.toUpperCase()} plan limit.
                {' '}Subscribe first to continue the meeting beyond minute {planInfo.minutes}.
              </p>
            )}
            {endReason === 'time' && (
              <p className="zm-end-note">
                The scheduled time is over, so this room closed automatically at{' '}
                {roomWindow?.endMs ? clockFromMs(roomWindow.endMs) : 'the scheduled time'}.
              </p>
            )}
            <p className="zm-end-meta">
              {fmt(seconds)} · {participants.length + 1} participants
            </p>

            <div className="zm-end-actions">
              {endReason === 'plan' && onOpenPricing && (
                <button className="zm-btn blue" onClick={onOpenPricing}>
                  <Crown size={15} /> Buy subscription
                </button>
              )}
              {canRejoin && (
                <button className="zm-btn blue" onClick={rejoin}>
                  <Video size={15} /> Rejoin
                </button>
              )}
              {/* back to this page's own main screen (meeting hub), not the app home */}
              <button className="zm-btn ghost" onClick={backToLobby}>
                <ArrowLeft size={15} /> Back to meetings
              </button>
            </div>

            <button className="zm-end-link" onClick={() => setShowSummary(true)}>
              <Sparkles size={13} /> View meeting summary
            </button>
          </section>
        </div>
      )}
    </div>
  )
}







