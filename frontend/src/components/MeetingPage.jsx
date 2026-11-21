import { useState, useEffect, useRef, useCallback } from 'react'
import {
  Video, VideoOff, Mic, MicOff, Users, MessageSquare, MonitorUp, Languages,
  PhoneOff, Lock, Unlock, Crown, Check, Download, FileText, Send, X,
  Shield, Globe2, Sparkles, Link2, Mail, Clock, AlertTriangle,
  Hand, Smile, UserPlus, RefreshCw, Search, ChevronDown, ArrowLeft, Home,
  CalendarDays, CalendarPlus, CalendarCheck, Play, Trash2, Pencil, Copy,
  History as HistoryIcon, Timer, Plus,
} from 'lucide-react'
import '../css/MeetingPage.css'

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

const MINUTES = [
  { en: 'Team reviewed the launch timeline for the voice translation beta.', hi: 'टीम ने वॉइस ट्रांसलेशन बीटा के लॉन्च टाइमलाइन पर चर्चा की।' },
  { en: 'Dual-voice dubbing latency agreed to stay under 1.2 seconds.', hi: 'डुअल-वॉइस डबिंग लेटेंसी 1.2 सेकंड से कम रखने पर सभी सहमत हुए।' },
  { en: 'Spanish market pilot scheduled for next month with 50 testers.', hi: 'स्पेनिश मार्केट पायलट अगले महीने 50 टेस्टर्स के साथ शेड्यूल किया गया।' },
  { en: 'Design team to finalize the new call UI by Friday.', hi: 'डिज़ाइन टीम शुक्रवार तक नया कॉल UI फाइनल करेगी।' },
]

const REPLIES = [
  'Absolutely, I am ready.',
  'Sounds good — let us start.',
  'Perfecto, empezamos.',
]

const EMOJIS = ['👍', '❤️', '😂', '🎉', '👏', '✋']

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

/* extract the VC-MT-1234 room ID from lobby input (accepts links or plain IDs) */
const extractRoomId = (raw) => {
  const value = String(raw || '').trim()
  if (!value) return ''
  const match = value.match(/VC-MT-(\d{4})/i)
  if (match) return `VC-MT-${match[1]}`
  const digits = value.match(/^\d{4}$/)
  return digits ? `VC-MT-${digits[0]}` : ''
}

const newRoomId = () => 'VC-MT-' + Math.floor(1000 + Math.random() * 9000)
const newPasscode = () => String(Math.floor(100000 + Math.random() * 900000))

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
const TIMEZONES = [...new Set([LOCAL_TZ, 'UTC', 'Asia/Karachi', 'Asia/Kolkata', 'Asia/Dubai', 'Europe/London', 'America/New_York'])]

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
    repeat: 'weekly', waitingRoom: true, passcode: '482913', autoRecord: false,
    hostName: 'Abrar',
    defaultLanguage: 'English', maxParticipants: 25, autoTranslate: true, languageMode: 'each',
  },
  {
    id: 'sch-seed-2', roomId: 'VC-MT-9064', title: 'Client call · Spanish market',
    date: isoDay(2), time: '16:30', duration: 45, timezone: LOCAL_TZ,
    invitees: [{ email: 'elena@example.com', lang: 'Spanish' }],
    agenda: 'Demo live translation and discuss the pilot rollout.',
    repeat: 'none', waitingRoom: true, passcode: '731204', autoRecord: true,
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
export default function MeetingPage({ onBack, initialRoomId = '' }) {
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
  const [hubTab, setHubTab] = useState('upcoming')
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [scheduleDraft, setScheduleDraft] = useState(null)
  const [scheduleError, setScheduleError] = useState('')
  const [detailsMeeting, setDetailsMeeting] = useState(null)
  const [detailsNotice, setDetailsNotice] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  /* access control: passcode + invite gate, waiting room, scheduled time window */
  const [roomMeeting, setRoomMeeting] = useState(null)
  const [roomInvitees, setRoomInvitees] = useState([])
  const [joinIdentity, setJoinIdentity] = useState(null)
  const [joinGate, setJoinGate] = useState(null)
  const [joinRequests, setJoinRequests] = useState([])
  const [waitingInfo, setWaitingInfo] = useState(null)
  const [waitDenied, setWaitDenied] = useState(false)
  const [waitEnded, setWaitEnded] = useState(false)
  const [waitSeconds, setWaitSeconds] = useState(0)
  const [roomWindow, setRoomWindow] = useState(null)
  const [timeLeft, setTimeLeft] = useState(null)
  const [endReason, setEndReason] = useState('')

  /* identity + Voice Converter translation */
  const [name, setName] = useState('')
  const [speakLang, setSpeakLang] = useState('Hindi')
  const [theirLang, setTheirLang] = useState('English')
  const [listenLang, setListenLang] = useState('Urdu')
  const [translationOn, setTranslationOn] = useState(true)
  const [aiMix, setAiMix] = useState(70)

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
  const timePickerRef = useRef(null)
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
  const chatEndRef = useRef(null)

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

  /* start mic + camera only in pre-join; no permission prompt in the lobby */
  useEffect(() => {
    if (stage !== 'prejoin' || mediaStartedRef.current) return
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
    || null

  /* everything a room needs: only the invited guests, the right policy + time window */
  const prepareRoom = (id, meeting, identity, mode) => {
    const invitees = normalizeInvitees(meeting?.invitees)
    const parts = participantsForRoom(meeting, { joinMode: mode, guestEmail: identity?.email })
    setRoomId(id)
    setJoinMode(mode)
    setJoinGate(null)
    setMeetingTitle(meeting?.title || (mode === 'start' ? 'New meeting' : 'Instant meeting'))
    setRoomMeeting(meeting || null)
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
    setSpeakerIdx(0)
    setPanel(null)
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

  const beginJoin = (raw) => {
    const id = extractRoomId(raw)
    if (!id) {
      setLobbyError('Enter a meeting link or a room ID like VC-MT-1234.')
      return false
    }
    const meeting = roomRecord(id)
    const endMs = meetingEndMs(meeting)
    if (meeting?.date && endMs && Date.now() > endMs) {
      setLobbyError(`This meeting already ended at ${clockFromMs(endMs)}. Ask the host to schedule a new one.`)
      return false
    }
    setLobbyError('')
    const invitees = normalizeInvitees(meeting?.invitees)
    if (meeting?.passcode || invitees.length) {
      setJoinGate({
        roomId: id,
        meeting,
        invitees,
        passcodeInput: '',
        emailInput: '',
        error: '',
      })
      return true
    }
    prepareRoom(id, meeting, null, 'join')
    return true
  }

  const updateGate = (patch) => setJoinGate((g) => (g ? { ...g, ...patch } : g))

  const submitJoinGate = (e) => {
    e?.preventDefault?.()
    if (!joinGate) return
    const meeting = joinGate.meeting
    if (meeting?.passcode && joinGate.passcodeInput.trim() !== String(meeting.passcode)) {
      updateGate({ error: 'Incorrect passcode. Check the invite and try again.' })
      return
    }
    let identity = null
    const invitees = normalizeInvitees(meeting?.invitees)
    if (invitees.length) {
      const email = joinGate.emailInput.trim()
      if (!email) {
        updateGate({ error: 'Enter the email address your invite was sent to.' })
        return
      }
      const match = invitees.find((inv) => inv.email.toLowerCase() === email.toLowerCase())
      if (!match) {
        updateGate({ error: 'This room is private — only invited people can join.' })
        return
      }
      identity = { email: match.email, name: displayNameFromEmail(match.email), lang: match.lang }
    }
    prepareRoom(joinGate.roomId, meeting, identity, 'join')
  }

  const joinFromLobby = (e) => {
    e.preventDefault()
    beginJoin(roomInput)
  }

  const startNewMeeting = () => {
    prepareRoom(newRoomId(), null, null, 'start')
    setMeetingTitle('New meeting')
  }

  const backToLobby = () => {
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
    setJoinGate(null)
    setJoinIdentity(null)
    setRoomMeeting(null)
    setRoomInvitees([])
    setParticipants([])
    setMessages([])
    setRoomWindow(null)
    setTimeLeft(null)
    setEndReason('')
    setSeconds(0)
    setRoomInput('')
    setJoinMode('join')
    setNameError('')
    syncRoomUrl(null)
    setStage('lobby')
  }

  /* /m/VC-MT-1234 deep link → open the gate for that room right away */
  useEffect(() => {
    if (!initialRoomId) return
    setRoomInput(initialRoomId)
    beginJoin(initialRoomId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRoomId])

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
    setConfirmDelete(false)
    setDetailsMeeting(null)
    if (meeting) {
      setScheduleDraft({
        id: meeting.id,
        roomId: meeting.roomId,
        title: meeting.title,
        date: meeting.date,
        time: meeting.time,
        duration: meeting.duration || 30,
        timezone: meeting.timezone || LOCAL_TZ,
        invitees: normalizeInvitees(meeting.invitees),
        agenda: meeting.agenda || '',
        repeat: meeting.repeat || 'none',
        waitingRoom: meeting.waitingRoom !== false,
        passcodeOn: !!meeting.passcode,
        passcode: meeting.passcode || newPasscode(),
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
        duration: 30,
        timezone: LOCAL_TZ,
        invitees: [],
        agenda: '',
        repeat: 'none',
        waitingRoom: true,
        passcodeOn: true,
        passcode: newPasscode(),
        autoRecord: false,
        defaultLanguage: 'English',
        maxParticipants: 25,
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
    const normalizedTime = normalizeTimeValue(scheduleDraft.time)
    if (!isValidDateValue(normalizedDate)) {
      setScheduleError('Enter a valid date in YYYY-MM-DD format.')
      return
    }
    if (!isValidTimeValue(normalizedTime)) {
      setScheduleError('Enter a valid time in HH:MM format.')
      return
    }
    const capacity = Number(scheduleDraft.maxParticipants)
    if (!capacity || capacity < 2 || capacity > 500) {
      setScheduleError('Capacity should be between 2 and 500 participants.')
      return
    }
    const entry = {
      id: scheduleDraft.id || `sch-${Date.now()}`,
      roomId: scheduleDraft.roomId,
      title: scheduleDraft.title.trim(),
      date: normalizedDate,
      time: normalizedTime,
      duration: Number(scheduleDraft.duration) || 30,
      timezone: scheduleDraft.timezone || LOCAL_TZ,
      invitees: normalizeInvitees(scheduleDraft.invitees),
      agenda: scheduleDraft.agenda.trim(),
      repeat: scheduleDraft.repeat || 'none',
      waitingRoom: !!scheduleDraft.waitingRoom,
      passcode: scheduleDraft.passcodeOn ? (scheduleDraft.passcode || newPasscode()) : '',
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
    setConfirmDelete(false)
    setDetailsNotice('')
    setDetailsMeeting({ ...meeting, invitees: normalizeInvitees(meeting.invitees), _type: type })
  }

  const enterMeeting = (meeting, mode = 'join') => {
    if (!meeting) return
    const endMs = meetingEndMs(meeting)
    if (meeting.date && endMs && Date.now() > endMs) {
      setDetailsNotice(`This meeting ended at ${clockFromMs(endMs)}. Edit the schedule if you want to meet again.`)
      return
    }
    setDetailsMeeting(null)
    setScheduleOpen(false)
    setDetailsNotice('')
    /* the host always enters as the host — no passcode / waiting room for them */
    prepareRoom(meeting.roomId, meeting, null, mode)
  }

  const deleteMeeting = () => {
    if (!detailsMeeting) return
    if (!confirmDelete) { setConfirmDelete(true); return }
    if (detailsMeeting._type === 'history') {
      setMeetingHistory((prev) => prev.filter((m) => m.id !== detailsMeeting.id))
    } else {
      setScheduledMeetings((prev) => prev.filter((m) => m.id !== detailsMeeting.id))
    }
    setDetailsMeeting(null)
    setConfirmDelete(false)
  }

  const copyMeetingInvite = (room) => copy(meetingLinkFor(room), `meeting-${room}`)

  const startMeeting = () => {
    if (!name.trim()) {
      setNameError('Enter your name to join the meeting.')
      return
    }
    setNameError('')
    setSeconds(0)
    /* guests of a scheduled room with a waiting room stay outside until the host admits them */
    if (joinMode === 'join' && roomMeeting?.waitingRoom && channelSupported()) {
      setWaitDenied(false)
      setWaitEnded(false)
      setWaitingInfo({
        roomId,
        title: meetingTitle || 'Meeting',
        name: name.trim(),
        email: joinIdentity?.email || '',
      })
      setStage('waiting')
      return
    }
    setStage('live')
  }

  const respondToJoinRequest = (request, admit) => {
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
  const endMeeting = (reason = '') => {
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
    setEndReason(reason === 'time' ? 'time' : '')
    if (seconds > 0) {
      const entry = {
        id: `hist-${Date.now()}`,
        roomId,
        title: meetingTitle.trim() || `Meeting ${roomId}`,
        startedAt: new Date(Date.now() - seconds * 1000).toISOString(),
        durationSecs: seconds,
        participants: participants.length + 1,
        host: name.trim() || 'Abrar',
        hostName: name.trim() || '',
        languages: `${speakLang} → ${theirLang} · ${listenLang}`,
        defaultLanguage: meetingDefaultLanguage,
        maxParticipants: meetingCapacity,
        autoTranslate: meetingAutoTranslate,
        languageMode: meetingLanguageMode,
        invitees: roomInvitees,
      }
      setMeetingHistory((prev) => [entry, ...prev].slice(0, 25))
      setScheduledMeetings((prev) => prev.filter((m) => m.roomId !== roomId))
    }
    setStage('summary')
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

  /* host side — hears join requests while the meeting is live */
  useEffect(() => {
    if (stage !== 'live' || joinMode !== 'start') return
    const channel = openRoomChannel(roomId, (msg) => {
      if (msg.type !== 'join-request' || !msg.clientId) return
      if (msg.clientId === clientId()) return
      setJoinRequests((prev) => (prev.some((r) => r.clientId === msg.clientId)
        ? prev
        : [...prev, {
          clientId: msg.clientId,
          name: msg.name || 'Guest',
          email: msg.email || '',
          at: Date.now(),
        }]))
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
    setShowSummary(false)
    setStage('live')
  }

  const canRejoin = endReason !== 'time'

  const toggleParticipantMic = (id) =>
    setParticipants((p) => p.map((x) => (x.id === id ? { ...x, micOn: !x.micOn } : x)))

  const removeParticipant = (id) => setParticipants((p) => p.filter((x) => x.id !== id))

  const send = () => {
    const text = draft.trim()
    if (!text) return
    setMessages((m) => [...m, { id: Date.now(), name: name.trim() || 'You', text, time: now(), me: true }])
    setDraft('')
    if (!participants.length) return
    setTimeout(() => {
      const reply = REPLIES[Math.floor(Math.random() * REPLIES.length)]
      setMessages((m) => [...m, {
        id: Date.now() + 1,
        name: participants[0].name,
        text: reply,
        time: now(),
      }])
    }, 1200)
  }

  const react = (emoji) => {
    setReaction(emoji)
    setEmojiOpen(false)
    setTimeout(() => setReaction(''), 1700)
  }

  const downloadMinutes = () => {
    const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Meeting Minutes ${roomId}</title>
<style>body{font-family:'Segoe UI',Arial,sans-serif;max-width:720px;margin:40px auto;color:#111;line-height:1.6}
h1{font-size:20px}h2{font-size:13px;color:#2d8cff;text-transform:uppercase;letter-spacing:.06em}
li{margin:10px 0}.hi{color:#555;font-style:italic}.meta{color:#666;font-size:13px}</style></head><body>
<h1>Voice Converter — Meeting Minutes</h1>
<p class="meta">Room: ${roomId} | Duration: ${fmt(seconds)} | Participants: ${participants.length + 1} | You: ${speakLang} → ${theirLang} | Hearing: ${theirLang} → ${listenLang}</p>
<h2>Dual-Language Summary (English / Hindi)</h2>
<ol>${MINUTES.map((m) => `<li>${m.en}<br><span class="hi">${m.hi}</span></li>`).join('')}</ol>
<p class="meta">Tip: Open this file and press Ctrl+P → "Save as PDF".</p>
</body></html>`
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `meeting-minutes-${roomId}.html`
    a.click()
    URL.revokeObjectURL(url)
  }

  const upcomingMeetings = [...scheduledMeetings].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
  const pastMeetings = [...meetingHistory].sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt))
  const historyMinutes = meetingHistory.reduce((n, m) => n + Math.round((m.durationSecs || 0) / 60), 0)

  /* video tiles — you first, then only the invited room participants */
  const tiles = [
    { key: 'me', name, listens: listenLang, me: true, host: joinMode === 'start', micOn: micOn && !mutedAll, camOn, bg: GRADS[0] },
    ...participants.map((p) => ({ ...p, micOn: p.micOn && !mutedAll })),
  ]

  const initial = name.trim().charAt(0).toUpperCase() || 'Y'
  /* Join only works once a real invite link / room ID is pasted above */
  const canJoinRoom = Boolean(extractRoomId(roomInput))

  /* ── STAGE 0 — LOBBY (Zoom-style home: join via link/ID or start a new meeting) ── */
  if (stage === 'lobby') {
    return (
      <div className="zm-root">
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
                  <p>Paste an invite link or enter a room ID.</p>
                </div>
              </div>

              <div className="zm-lobby-input">
                <input
                  value={roomInput}
                  onChange={(e) => { setRoomInput(e.target.value); setLobbyError('') }}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter' || canJoinRoom) return
                    e.preventDefault()
                    setLobbyError('Paste your invite link (or type the room ID) to enable Join.')
                  }}
                  placeholder="Paste link or VC-MT-5254"
                  aria-label="Meeting link or room ID"
                  autoComplete="off"
                />
                <button type="submit" disabled={!canJoinRoom} title={canJoinRoom ? 'Join this room' : 'Paste a meeting link or room ID first'}>
                  Join
                </button>
              </div>

              {lobbyError && (
                <p className="zm-lobby-error"><AlertTriangle size={13} /> {lobbyError}</p>
              )}
              {!canJoinRoom && !lobbyError && (
                <p className="zm-lobby-hint">
                  <Link2 size={12} /> Join is enabled once you paste an invite link or a room ID.
                </p>
              )}

              <div className="zm-lobby-or"><span>or</span></div>

              <button type="button" className="zm-lobby-start" onClick={startNewMeeting}>
                <Video size={17} /> Start a new meeting
              </button>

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
                  aria-selected={hubTab === 'history'}
                  className={hubTab === 'history' ? 'on' : ''}
                  onClick={() => setHubTab('history')}
                >
                  History <em>{pastMeetings.length}</em>
                </button>
              </div>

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
                              <span>·</span><Users size={12} /> {(m.invitees?.length || 0) + 1}/{m.maxParticipants || 25}
                              <span>·</span><Languages size={12} /> {m.defaultLanguage || 'English'}
                              <span>·</span>{m.roomId}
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
                pastMeetings.length > 0 ? (
                  <div className="zm-meeting-list">
                    {pastMeetings.map((m) => {
                      const d = new Date(m.startedAt)
                      return (
                        <article className="zm-meeting-card history" key={m.id}>
                          <div className="zm-meeting-date history">
                            <HistoryIcon size={16} />
                            <span>{d.toLocaleDateString(undefined, { month: 'short' })}</span>
                          </div>
                          <div className="zm-meeting-info">
                            <div className="zm-meeting-titleline">
                              <h3>{m.title}</h3>
                              <span className="zm-meeting-pill done">Completed</span>
                            </div>
                            <p className="zm-meeting-meta">
                              <Clock size={12} /> {dateText(m.startedAt)} · {timeText(m.startedAt)}
                              <span>·</span><Timer size={12} /> {durationText(m.durationSecs)}
                              <span>·</span><Users size={12} /> {m.participants} people
                            </p>
                            <p className="zm-meeting-agenda">{m.languages} · {m.roomId}</p>
                          </div>
                          <div className="zm-meeting-card-actions">
                            <button type="button" className="zm-meeting-btn primary" onClick={() => enterMeeting(m, 'join')}>
                              <Play size={12} /> Rejoin
                            </button>
                            <button type="button" className="zm-meeting-btn" onClick={() => openMeetingDetails(m, 'history')}>
                              Details
                            </button>
                          </div>
                        </article>
                      )
                    })}
                  </div>
                ) : (
                  <div className="zm-meeting-empty">
                    <HistoryIcon size={26} />
                    <p>No meeting history yet.</p>
                    <span>Meetings you join or host will be saved here.</span>
                  </div>
                )
              )}
            </section>
          </div>
        </div>

        {/* ── join gate: passcode + invited email (only invited people enter) ── */}
        {joinGate && (
          <div className="zm-meeting-modal-back" onClick={() => setJoinGate(null)}>
            <form
              className="zm-meeting-modal zm-gate-modal"
              onClick={(e) => e.stopPropagation()}
              onSubmit={submitJoinGate}
              role="dialog"
              aria-modal="true"
              aria-label="Join this meeting"
            >
              <header className="zm-modal-head">
                <div className="zm-modal-title">
                  <span className="zm-modal-ic"><Lock size={18} /></span>
                  <div>
                    <h2>Join {joinGate.meeting?.title || joinGate.roomId}</h2>
                    <p>
                      <Shield size={11} /> Room {joinGate.roomId}
                      {joinGate.meeting?.date && ` · ${scheduledDateText(joinGate.meeting.date)} ${clockText(joinGate.meeting.time)}`}
                    </p>
                  </div>
                </div>
                <button type="button" className="zm-modal-x" onClick={() => setJoinGate(null)} aria-label="Close">
                  <X size={17} />
                </button>
              </header>

              <div className="zm-modal-body">
                {joinGate.meeting?.passcode && (
                  <label className="zm-form-field full">
                    <span>Meeting passcode</span>
                    <input
                      className="zm-form-input"
                      value={joinGate.passcodeInput}
                      onChange={(e) => updateGate({ passcodeInput: e.target.value.replace(/\D/g, '').slice(0, 6), error: '' })}
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="6-digit passcode"
                      autoFocus
                    />
                  </label>
                )}

                {joinGate.invitees.length > 0 && (
                  <>
                    <label className="zm-form-field full">
                      <span>Your invited email</span>
                      <input
                        className="zm-form-input"
                        value={joinGate.emailInput}
                        onChange={(e) => updateGate({ emailInput: e.target.value, error: '' })}
                        placeholder="you@example.com"
                        autoComplete="email"
                        autoFocus={!joinGate.meeting?.passcode}
                      />
                    </label>
                    <div className="zm-gate-invitees">
                      <span>Invited people</span>
                      <div>
                        {joinGate.invitees.map((inv, i) => (
                          <button
                            type="button"
                            key={`${inv.email}-${i}`}
                            onClick={() => updateGate({ emailInput: inv.email, error: '' })}
                          >
                            <Mail size={11} /> {inv.email} <em>{inv.lang}</em>
                          </button>
                        ))}
                      </div>
                    </div>
                    <p className="zm-form-hint">
                      This room is private — only the people the host invited can join.
                    </p>
                  </>
                )}

                {joinGate.error && <p className="zm-form-error"><AlertTriangle size={13} /> {joinGate.error}</p>}
              </div>

              <footer className="zm-modal-footer">
                <button type="button" className="zm-modal-btn ghost" onClick={() => setJoinGate(null)}>
                  Cancel
                </button>
                <button type="submit" className="zm-modal-btn primary">
                  <Play size={14} /> Continue
                </button>
              </footer>
            </form>
          </div>
        )}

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
                      <button
                        type="button"
                        className="zm-typed-icon"
                        onClick={() => openPicker(timePickerRef)}
                        title="Open time picker"
                        aria-label="Open time picker"
                      >
                        <Clock size={15} />
                      </button>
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
                        onBlur={(e) => updateSchedule({ time: normalizeTimeValue(e.target.value) })}
                        placeholder="HH:MM"
                        inputMode="numeric"
                        aria-label="Meeting start time"
                      />
                      <input
                        ref={timePickerRef}
                        type="time"
                        className="zm-native-picker"
                        value={scheduleDraft.time}
                        onChange={(e) => updateSchedule({ time: e.target.value })}
                        tabIndex={-1}
                        aria-hidden="true"
                      />
                    </div>
                  </label>
                  <label className="zm-form-field">
                    <span>Duration</span>
                    <div className="zm-typed-field">
                      <span className="zm-typed-icon"><Timer size={15} /></span>
                      <input
                        type="number"
                        min="5"
                        max="480"
                        step="5"
                        value={scheduleDraft.duration}
                        onChange={(e) => updateSchedule({ duration: Number(e.target.value) })}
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
                          onClick={() => updateSchedule({ duration: mins })}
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
                        list="zm-timezone-options"
                        value={scheduleDraft.timezone}
                        onChange={(e) => updateSchedule({ timezone: e.target.value })}
                        placeholder="Type or select a time zone"
                        aria-label="Meeting time zone"
                      />
                      <datalist id="zm-timezone-options">
                        {TIMEZONES.map((tz) => <option key={tz} value={tz} />)}
                      </datalist>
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
                        value={scheduleDraft.maxParticipants}
                        onChange={(e) => updateSchedule({ maxParticipants: Number(e.target.value) })}
                      />
                    </label>
                  </div>

                  <div className="zm-capacity-chips">
                    {[10, 25, 50, 100].map((n) => (
                      <button
                        type="button"
                        key={n}
                        className={Number(scheduleDraft.maxParticipants) === n ? 'on' : ''}
                        onClick={() => updateSchedule({ maxParticipants: n })}
                      >
                        Up to {n}
                      </button>
                    ))}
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
                  <button type="button" className={`zm-form-toggle ${scheduleDraft.waitingRoom ? 'on' : ''}`} onClick={() => updateSchedule({ waitingRoom: !scheduleDraft.waitingRoom })}>
                    <span><Shield size={14} /> Waiting room</span>
                    <span className="zm-toggle-pill"><i /></span>
                  </button>
                  <button type="button" className={`zm-form-toggle ${scheduleDraft.passcodeOn ? 'on' : ''}`} onClick={() => updateSchedule({ passcodeOn: !scheduleDraft.passcodeOn })}>
                    <span><Lock size={14} /> Require passcode</span>
                    <span className="zm-toggle-pill"><i /></span>
                  </button>
                  <button type="button" className={`zm-form-toggle ${scheduleDraft.autoRecord ? 'on' : ''}`} onClick={() => updateSchedule({ autoRecord: !scheduleDraft.autoRecord })}>
                    <span><Sparkles size={14} /> Auto-record + AI notes</span>
                    <span className="zm-toggle-pill"><i /></span>
                  </button>
                </div>

                {scheduleDraft.passcodeOn && (
                  <label className="zm-form-field">
                    <span>Meeting passcode</span>
                    <input
                      className="zm-form-input"
                      value={scheduleDraft.passcode}
                      onChange={(e) => updateSchedule({ passcode: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                      inputMode="numeric"
                      maxLength={6}
                    />
                  </label>
                )}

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
                  <div><span>Room ID</span><strong>{detailsMeeting.roomId}</strong></div>
                  <div><span>Host</span><strong>{detailsMeeting._type === 'history' ? (detailsMeeting.host || 'Abrar') : (detailsMeeting.hostName || name.trim() || 'Abrar')}</strong></div>
                  <div><span>Participants</span><strong>{detailsMeeting._type === 'history' ? detailsMeeting.participants : (detailsMeeting.invitees?.length || 0) + 1}</strong></div>
                  <div><span>Default language</span><strong>{detailsMeeting.defaultLanguage || meetingDefaultLanguage}</strong></div>
                  <div><span>Capacity</span><strong>{detailsMeeting.maxParticipants || meetingCapacity} people</strong></div>
                  <div><span>Translation</span><strong>{detailsMeeting.autoTranslate !== false ? 'On for everyone' : 'Off'}</strong></div>
                  <div><span>Repeat</span><strong>{detailsMeeting._type === 'history' ? 'One-time' : (detailsMeeting.repeat === 'none' ? 'Does not repeat' : detailsMeeting.repeat)}</strong></div>
                  <div><span>Passcode</span><strong>{detailsMeeting._type === 'history' ? '—' : (detailsMeeting.passcode || 'Not required')}</strong></div>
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
                      {detailsMeeting.waitingRoom && <span><Shield size={12} /> Waiting room</span>}
                      {detailsMeeting.passcode && <span><Lock size={12} /> Passcode</span>}
                      {detailsMeeting.autoRecord && <span><Sparkles size={12} /> Auto-record + AI notes</span>}
                    </div>
                  </>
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
                    <button type="button" className={`zm-modal-btn danger ${confirmDelete ? 'arm' : ''}`} onClick={deleteMeeting}>
                      <Trash2 size={13} /> {confirmDelete ? 'Confirm cancel?' : 'Cancel meeting'}
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className="zm-modal-btn primary" onClick={() => enterMeeting(detailsMeeting, 'start')}>
                      <Play size={14} /> Rejoin
                    </button>
                    <button type="button" className={`zm-modal-btn danger ${confirmDelete ? 'arm' : ''}`} onClick={deleteMeeting}>
                      <Trash2 size={13} /> {confirmDelete ? 'Confirm delete?' : 'Delete history'}
                    </button>
                  </>
                )}
              </footer>
            </div>
          </div>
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

  /* ── STAGE 1 — ZOOM-STYLE PRE-JOIN (camera check + translation + invite) ── */
  if (stage === 'prejoin') {
    return (
      <div className="zm-root">
        <div className="zm-prejoin">
          <div className="zm-prejoin-shell">
            <div className="zm-meeting-bar">
              <button className="zm-back-lobby" onClick={backToLobby}>
                <ArrowLeft size={15} /> Meetings
              </button>
              <span className={`zm-mode-pill ${joinMode === 'start' ? 'new' : ''}`}>
                {joinMode === 'start' ? 'New meeting' : 'Joining'}
              </span>
              <span className="zm-meeting-title-chip">{meetingTitle}</span>
              <span className="zm-room-pill"><Shield size={12} /> {roomId}</span>
              <button className="zm-link-btn" onClick={() => copy(link, 'link')}>
                {copied === 'link' ? <Check size={14} /> : <Link2 size={14} />} Invite link
              </button>
            </div>

            <div className="zm-prejoin-grid">
            {/* camera preview */}
            <section className="zm-preview-card">
              <div className={`zm-preview-video ${camOn ? 'cam-on' : ''}`}>
                {camOn ? (
                  <video ref={attachStream} className="zm-preview-video-el" autoPlay playsInline muted />
                ) : (
                  <div className="zm-preview-avatar" style={{ background: GRADS[0] }}>{initial}</div>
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
              {joinMode === 'join' && roomMeeting?.waitingRoom && (
                <p className="zm-form-hint"><Shield size={12} /> The host will let you in from the waiting room.</p>
              )}


              <div className="zm-translate">
                <div className="zm-translate-head">
                  <span><Languages size={15} /> Voice Converter translation</span>
                  <button
                    className={`zm-switch ${translationOn ? 'on' : ''}`}
                    onClick={() => setTranslationOn((v) => !v)}
                    aria-label="Toggle translation"
                  ><span /></button>
                </div>

                <div className="zm-lang-grid">
                  <LangPicker label="You speak" value={speakLang} onChange={setSpeakLang} disabled={meetingLanguageMode === 'locked'} />
                  <LangPicker label="They speak" value={theirLang} onChange={setTheirLang} disabled={meetingLanguageMode === 'locked'} />
                </div>

                <LangPicker label="You hear them in (translated)" value={listenLang} onChange={setListenLang} disabled={meetingLanguageMode === 'locked'} />

                <p className="zm-note">
                  {translationOn
                    ? `Your voice: ${speakLang} → ${theirLang}  ·  Their voice: ${theirLang} → ${listenLang}`
                    : 'Translation is off — original voices will play'}
                </p>
              </div>

              {mediaError && (
                <div className="zm-media-error"><AlertTriangle size={14} /> {mediaError}</div>
              )}

              <button className="zm-join-btn" onClick={startMeeting}>
                <Video size={18} />{' '}
                {joinMode === 'start'
                  ? 'Start meeting'
                  : (roomMeeting?.waitingRoom && channelSupported() ? 'Ask to join' : 'Join meeting')}
              </button>
            </section>
            </div>
          </div>
        </div>
      </div>
    )
  }

  /* ── STAGE 2 — LIVE MEETING (Zoom-style grid + toolbar + panels) ── */
  if (stage === 'live') {
    return (
      <div className="zm-root zm-live">
        {/* top bar */}
        <header className="zm-topbar">
          <div className="zm-topbar-left">
            <span className="zm-live-badge"><span className="zm-live-dot" /> Live</span>
            <span className="zm-meeting-title">{meetingTitle || 'Multi-language meeting'}</span>
            <span className="zm-room-code">{roomId}</span>
            <span className="zm-timer"><Clock size={12} /> {fmt(seconds)}</span>
            {timeLeft !== null && (
              <span className={`zm-timer zm-timer-end ${timeLeft <= 300 ? 'warn' : ''}`} title="Time left before this room closes automatically">
                <Timer size={12} /> Ends in {countdownText(timeLeft)}
              </span>
            )}
          </div>
          <div className="zm-topbar-right">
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
          </div>
        </header>

        {mediaError && (
          <div className="zm-media-error zm-live-error"><AlertTriangle size={14} /> {mediaError}</div>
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
                      <span className="zm-thumb-avatar">{(t.name || (t.me ? 'Y' : '?')).charAt(0).toUpperCase()}</span>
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
                    <span className="zm-tile-avatar">{t.name.charAt(0).toUpperCase() || (t.me ? 'Y' : '?')}</span>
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
                    <button className="zm-pill" onClick={() => copy(link, 'panel-link')}>
                      {copied === 'panel-link' ? <Check size={13} /> : <UserPlus size={13} />} Invite
                    </button>
                  </div>

                  <div className="zm-person me">
                    <span className="zm-person-avatar" style={{ background: GRADS[0] }}>{(name || 'Y').charAt(0).toUpperCase()}</span>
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
                    <button
                      className={`zm-switch ${translationOn ? 'on' : ''}`}
                      onClick={() => setTranslationOn((v) => !v)}
                      aria-label="Toggle translation"
                    ><span /></button>
                  </div>

                  <div className="zm-lang-grid">
                    <LangPicker label="You speak" value={speakLang} onChange={setSpeakLang} />
                    <LangPicker label="They speak" value={theirLang} onChange={setTheirLang} />
                  </div>

                  <LangPicker label="You hear them in (translated)" value={listenLang} onChange={setListenLang} />

                  <div className="zm-slider">
                    <div className="zm-slider-top"><span>AI translated</span><strong>{aiMix}%</strong></div>
                    <input type="range" min="0" max="100" value={aiMix} onChange={(e) => setAiMix(Number(e.target.value))} />
                    <div className="zm-slider-top"><span>Original</span><strong>{100 - aiMix}%</strong></div>
                  </div>

                  <p className="zm-note">
                    {translationOn
                      ? `Your voice: ${speakLang} → ${theirLang}  ·  Their voice: ${theirLang} → ${listenLang}`
                      : 'Translation is off — everyone is hearing the original voice.'}
                  </p>

                  <button
                    className="zm-pill"
                    onClick={() => { setSpeakLang('Hindi'); setTheirLang('English'); setListenLang('Urdu'); setAiMix(70); setTranslationOn(true) }}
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

          <section className="zm-minutes-card">
            <div className="zm-minutes-head">
              <h3><FileText size={16} /> Meeting summary</h3>
              <span className="zm-chip blue">Dual language</span>
            </div>

            <p className="zm-end-meta">
              {fmt(seconds)} · {participants.length + 1} participants · {roomId} · {speakLang} ⇄ {listenLang}
            </p>

            <ul className="zm-minutes-list">
              {MINUTES.map((m, i) => (
                <li key={i}>
                  <span className="zm-min-no">{i + 1}</span>
                  <div>
                    <p>{m.en}</p>
                    <small>{m.hi}</small>
                  </div>
                </li>
              ))}
            </ul>

            <div className="zm-minutes-foot">
              <button className="zm-btn blue" onClick={downloadMinutes}><Download size={15} /> Download minutes</button>
              <span className="zm-note">Ctrl+P → &quot;Save as PDF&quot;</span>
            </div>
          </section>
        </div>
      ) : (
        <div className="zm-end-modal">
          <section className="zm-end-card">
            <span className={`zm-end-icon ${endReason === 'time' ? 'time' : ''}`}>
              {endReason === 'time' ? <Timer size={26} /> : <Check size={28} />}
            </span>
            <h2>{endReason === 'time' ? 'Meeting ended' : 'You left the meeting'}</h2>
            {endReason === 'time' && (
              <p className="zm-end-note">
                The scheduled time is over, so this room closed automatically at{' '}
                {roomWindow?.endMs ? clockFromMs(roomWindow.endMs) : 'the scheduled time'}.
              </p>
            )}
            <p className="zm-end-meta">
              {fmt(seconds)} · {participants.length + 1} participants · {roomId}
            </p>

            <div className="zm-end-actions">
              {canRejoin && (
                <button className="zm-btn blue" onClick={rejoin}>
                  <Video size={15} /> Rejoin
                </button>
              )}
              <button className="zm-btn ghost" onClick={() => onBack && onBack()}>
                <Home size={15} /> Return to Home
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







