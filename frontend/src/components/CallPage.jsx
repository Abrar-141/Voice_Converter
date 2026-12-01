import { useEffect, useRef, useState } from 'react'
import {
  Search, Phone, Video, MoreVertical, Send, Paperclip, Smile, Mic, Square,
  Play, Pause, Check, CheckCheck, ArrowLeft, X, Languages, MessageSquare,
  Sparkles, Globe2, MicOff, Volume2, PhoneOff, Camera, CameraOff,
  Trash2, FileText, BellOff, PhoneIncoming, PhoneOutgoing, PhoneMissed,
  Plus, SlidersHorizontal, Users, UserPlus, Copy, Share2, Pencil, Settings,
  Ban, ShieldCheck, UserX, Crown, Lock,
} from 'lucide-react'
import '../css/CallPage.css'
import apiClient from '../api/client'
import { translateMeetingText } from '../services/meetingNotes'
import { readAvatar, PROFILE_EVENT } from '../api/profile'
import { getVoicePrefs, VOICE_EVENT } from '../services/voicePrefs'
import { playConnectBeep, playEndSound, playRingtone, alertInvite } from '../services/alerts'
import { consumePoints } from '../api/points'

const LANGS = [
  'English', 'Hindi', 'Urdu', 'Spanish', 'French', 'Arabic', 'Japanese',
  'German', 'Chinese', 'Portuguese', 'Russian', 'Turkish', 'Korean', 'Italian',
]

const GRADS = [
  'linear-gradient(135deg,#2d8cff,#7c3aed)',
  'linear-gradient(135deg,#0ea5e9,#22c55e)',
  'linear-gradient(135deg,#f59e0b,#ef4444)',
  'linear-gradient(135deg,#8b5cf6,#ec4899)',
  'linear-gradient(135deg,#14b8a6,#0ea5e9)',
  'linear-gradient(135deg,#f43f5e,#f59e0b)',
]

const REPLIES = [
  { original: 'ठीक है, मैं देखता हूँ।', translated: 'Okay, let me check.' },
  { original: 'Perfect 👍', translated: 'Perfect 👍' },
  { original: 'Please wait a moment, I will confirm.', translated: 'Please wait a moment, I will confirm.' },
]

const EMOJIS = ['😀', '😂', '❤️', '👍', '🙏', '🎉', '😍', '😎', '🔥', '🎧', '🌍', '✅']
const CAPTIONS = [
  { who: 'them', text: 'Hey! How are you doing today?' },
  { who: 'you', text: 'I am doing well, how about you?' },
  { who: 'them', text: 'I am great — ready for tonight’s plan?' },
  { who: 'you', text: 'Yes absolutely, I am on my way.' },
  { who: 'them', text: 'Perfect, see you in twenty minutes!' },
]

const CALL_LOG_SEED = []

/* test friend so blacklist / delete can be tried safely */
const TEST_FRIEND = { name: 'Test Friend', username: 'tester', speaks: 'English' }

/* detect the incoming message language from its script */
const detectLang = (text) => {
  const s = String(text || '')
  if (/[\u0600-\u06FF]/.test(s)) return 'Urdu'
  if (/[\u0900-\u097F]/.test(s)) return 'Hindi'
  if (/[\u3040-\u30FF]/.test(s)) return 'Japanese'
  if (/[\u4E00-\u9FFF]/.test(s)) return 'Chinese'
  if (/[\uAC00-\uD7AF]/.test(s)) return 'Korean'
  if (/[\u0400-\u04FF]/.test(s)) return 'Russian'
  if (/[\u0E00-\u0E7F]/.test(s)) return 'Turkish'
  return 'English'
}


const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
const initials = (name) => name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()

/* per-chat translation setup — my language / what they get / their language / what I get */
const makePrefs = (contact) => ({
  myType: 'Urdu',
  theirRead: 'English',
  theirType: contact.speaks,
  myRead: 'Urdu',
  enabled: true,
})

/* ── backend owner key: same key meetings use (email), else a stable guest id ── */
const storedUser = () => {
  try { return JSON.parse(localStorage.getItem('vc_user') || 'null') || {} } catch { return {} }
}
const storedDisplayName = () => {
  try {
    return String(localStorage.getItem('vc_display_name') || storedUser()?.name || storedUser()?.username || '').trim()
  } catch { return '' }
}
const ownerKeyForChat = () => {
  const user = storedUser()
  let email = String(user?.email || '').toLowerCase().trim()
  if (!email) {
    try { email = String(localStorage.getItem('vc_last_email') || '').toLowerCase().trim() } catch { /* noop */ }
  }
  if (email) return email
  try {
    let id = localStorage.getItem('vc_chat_owner')
    if (!id) {
      id = `guest-${Math.random().toString(36).slice(2, 10)}`
      localStorage.setItem('vc_chat_owner', id)
    }
    return id
  } catch { return 'guest' }
}

/* ── backend ⇄ UI shapes ── */
const toRemoteContact = (c) => ({
  contactId: String(c.id),
  name: c.name || '',
  username: c.username || '',
  speaks: c.speaks || 'English',
  online: c.online !== false,
  blocked: !!c.blocked,
  unread: c.unread || 0,
  last: c.last || '',
  time: c.time || '',
  bg: c.bg || '',
})
const toUiContact = (c, index) => ({
  id: /^\d+$/.test(String(c.contactId)) ? Number(c.contactId) : String(c.contactId),
  name: c.name || 'Friend',
  username: c.username || '',
  speaks: c.speaks || 'English',
  online: c.online !== false,
  blocked: !!c.blocked,
  unread: c.unread || 0,
  /* purana tester hint text row me na dikhe */
  last: String(c.username || '').toLowerCase() === 'tester' && String(c.last || '').includes('⋮ menu')
    ? 'Test chat'
    : (c.last || ''),
  time: c.lastTime || '',
  bg: c.bg || GRADS[index % GRADS.length],
})
const toRemoteThread = (list = []) => list.map((m) => ({
  id: String(m.id ?? ''),
  me: !!m.me,
  system: !!m.system,
  name: m.name || '',
  text: m.text || '',
  caption: m.caption || '',
  original: m.original || '',
  translated: m.translated || '',
  time: m.time || '',
  read: !!m.read,
  voice: !!m.voice,
  secs: m.secs || 0,
  transcript: m.transcript || '',
  image: typeof m.image === 'string' && m.image.startsWith('data:') ? m.image : '',
  doc: m.doc || null,
}))
const toUiThread = (list = []) => (list || [])
  /* remove the old seeded-tester notice (it mentioned the "right side ⋮ menu") */
  .filter((m) => !(m?.system && String(m.text || '').includes('right side ⋮ menu')))
  .map((m) => {
    const id = /^\d+$/.test(String(m.msgId)) ? Number(m.msgId) : (m.msgId || `m-${Math.random().toString(36).slice(2, 8)}`)
    const out = { id, me: !!m.me, time: m.time || '', read: !!m.read }
    if (m.system) { out.system = true; out.text = m.text || ''; return out }
    if (m.name) out.name = m.name
    if (m.text) out.text = m.text
    if (m.caption) out.caption = m.caption
    if (m.original) { out.original = m.original; out.translated = m.translated || m.original }
    if (m.voice) {
      out.voice = true
      out.secs = m.secs || 0
      if (m.transcript) out.transcript = m.transcript
    }
    if (m.image) out.image = m.image
    if (m.docName) out.doc = { name: m.docName, size: m.docSize || '' }
    return out
  })
const toRemoteCall = (l) => ({
  id: String(l.id ?? ''),
  contactId: String(l.contactId || ''),
  name: l.name || '',
  mode: l.mode === 'video' ? 'video' : 'voice',
  type: ['outgoing', 'incoming', 'missed'].includes(l.type) ? l.type : 'outgoing',
  duration: l.duration || '00:00',
  durationSecs: l.durationSecs || 0,
  startedAt: l.startedAt || new Date().toISOString(),
  endedAt: l.endedAt || new Date().toISOString(),
})
const toUiCall = (l) => {
  const startedAt = l.startedAt || ''
  const when = startedAt ? new Date(startedAt) : null
  return {
    id: l.callId ? (/^\d+$/.test(String(l.callId)) ? Number(l.callId) : l.callId) : Date.now(),
    contactId: l.contactId || '',
    name: l.name || 'Unknown',
    mode: l.mode === 'video' ? 'video' : 'voice',
    type: ['outgoing', 'incoming', 'missed'].includes(l.type) ? l.type : 'outgoing',
    duration: l.duration || '00:00',
    durationSecs: l.durationSecs || 0,
    startedAt,
    endedAt: l.endedAt || '',
    time: when && !Number.isNaN(when.getTime())
      ? when.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '',
  }
}
const callDayLabel = (l) => {
  const when = l.startedAt ? new Date(l.startedAt) : null
  if (!when || Number.isNaN(when.getTime())) return ''
  return when.toDateString() === new Date().toDateString()
    ? ''
    : when.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}


/* ── WhatsApp-style private chat + Voice Converter calling ── */
export default function CallPage({ onOpenPricing }) {
  const [tab, setTab] = useState('chats')
  const [query, setQuery] = useState('')
  const [contacts, setContacts] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [chats, setChats] = useState({})
  const [draft, setDraft] = useState('')
  const [showOriginal, setShowOriginal] = useState({})
  /* lines translated according to their chosen language */
  const [translations, setTranslations] = useState({})
  const translatingRef = useRef(new Set())
  const [typing, setTyping] = useState(false)
  const [playingId, setPlayingId] = useState(null)
  const [recording, setRecording] = useState(false)
  const [recSecs, setRecSecs] = useState(0)
  const [attachment, setAttachment] = useState(null)
  const [emojiOpen, setEmojiOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [chatSearchOpen, setChatSearchOpen] = useState(false)
  const [chatSearch, setChatSearch] = useState('')
  const [mobileChat, setMobileChat] = useState(false)
  const [toast, setToast] = useState('')
  const [logs, setLogs] = useState(CALL_LOG_SEED)
  const [prefs, setPrefs] = useState({})
  const [transModalOpen, setTransModalOpen] = useState(false)
  const [newChatOpen, setNewChatOpen] = useState(false)
  const [friendInput, setFriendInput] = useState('')
  const [friendStatus, setFriendStatus] = useState('')
  const [addMode, setAddMode] = useState('username')
  const [linkInput, setLinkInput] = useState('')
  const [username, setUsername] = useState(() => {
    try { return localStorage.getItem('vc_username') || '' } catch { return '' }
  })
  /* Settings wali profile picture — call profile card mein dikhti hai */
  const [meAvatar, setMeAvatar] = useState(() => readAvatar())
  useEffect(() => {
    const onProfile = () => setMeAvatar(readAvatar())
    window.addEventListener(PROFILE_EVENT, onProfile)
    window.addEventListener('storage', onProfile)
    return () => {
      window.removeEventListener(PROFILE_EVENT, onProfile)
      window.removeEventListener('storage', onProfile)
    }
  }, [])

  /* Settings ke Voice & Translation defaults badle → call page mein live apply */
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
  const [nameModalOpen, setNameModalOpen] = useState(false)
  const [nameDraft, setNameDraft] = useState('')
  const [requests, setRequests] = useState([])
  const [confirmAction, setConfirmAction] = useState(null)
  /* plan limits — free: 4 friends and no calls (backend se aata hai) */
  const [planInfo, setPlanInfo] = useState({ plan: 'free', contacts: 4, calls: false })
  const [planLock, setPlanLock] = useState('')
  const [planToast, setPlanToast] = useState('')
  const planToastTimer = useRef(null)
  const showPlanLock = (message) => {
    /* seedha subscription page — modal/message nahi */
    if (onOpenPricing) {
      setPlanLock('')
      setPlanToast('')
      onOpenPricing()
      return
    }
    setPlanLock(message)
    setPlanToast(message)
    if (planToastTimer.current) clearTimeout(planToastTimer.current)
    planToastTimer.current = setTimeout(() => setPlanToast(''), 6000)
  }

  /* ── chat page profile + backend sync ── */
  const ownerKeyRef = useRef(ownerKeyForChat())
  const [profileName, setProfileName] = useState(() => storedDisplayName() || 'You')
  const [profileOpen, setProfileOpen] = useState(false)
  const [profileNameDraft, setProfileNameDraft] = useState('')
  const [profileUsernameDraft, setProfileUsernameDraft] = useState('')
  const [remoteReady, setRemoteReady] = useState(false)
  const saveTimer = useRef(null)

  const fileRef = useRef(null)
  const listRef = useRef(null)
  const replyTimer = useRef(null)

  /* call state */
  const [stage, setStage] = useState('chat') /* chat | lock | live */
  const [callContact, setCallContact] = useState(null)
  const [callMode, setCallMode] = useState('voice')
  const [speakLang, setSpeakLang] = useState(() => getVoicePrefs().speakLang)
  const [listenLang, setListenLang] = useState(() => getVoicePrefs().listenLang)
  const [muted, setMuted] = useState(false)
  const [speakerOn, setSpeakerOn] = useState(true)
  const [camOn, setCamOn] = useState(false)
  const [aiMix, setAiMix] = useState(() => getVoicePrefs().blend)
  const [seconds, setSeconds] = useState(0)
  const [captions, setCaptions] = useState([])
  const capIdx = useRef(0)
  const camStreamRef = useRef(null)
  const videoRef = useRef(null)

  const active = contacts.find((c) => c.id === activeId) || null
  const messages = active ? (chats[active.id] || []) : []
  const filteredContacts = contacts.filter((c) => `${c.name} ${c.speaks}`.toLowerCase().includes(query.trim().toLowerCase()))
  const hasTestFriend = contacts.some((c) => String(c.username || '').toLowerCase() === TEST_FRIEND.username)
  const filteredLogs = logs.filter((l) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return `${l.name} ${l.type} ${l.mode}`.toLowerCase().includes(q)
  })
  const contactForLog = (l) => contacts.find((c) => String(c.id) === String(l.contactId))
    || contacts.find((c) => c.name === l.name)
    || null

  /* single-message delete payload (hover trash button + right-click) */
  const messageDeleteAction = (m) => ({
    type: 'message',
    contact: active,
    messageId: m.id,
    text: (m.text
      || m.original
      || m.caption
      || (m.voice ? 'Voice note' : '')
      || (m.doc ? m.doc.name : '')
      || 'Message').slice(0, 90),
  })

  const pref = active ? (prefs[active.id] || makePrefs(active)) : null
  const setPref = (key, value) => {
    if (!active) return
    setPrefs((p) => ({ ...p, [active.id]: { ...(p[active.id] || makePrefs(active)), [key]: value } }))
  }
  const inviteLink = `https://voiceconverter.app/add/@${username || 'username'}`

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 2200) }

  /* timers */
  useEffect(() => {
    if (!recording) return
    const t = setInterval(() => setRecSecs((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [recording])

  useEffect(() => {
    if (stage !== 'live') return
    const t = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [stage])

  useEffect(() => {
    if (stage !== 'live') return
    setCaptions([])
    capIdx.current = 0
    const t = setInterval(() => {
      const cap = CAPTIONS[capIdx.current % CAPTIONS.length]
      capIdx.current += 1
      setCaptions((prev) => [...prev.slice(-3), { ...cap, id: Date.now() }])
    }, 3000)
    return () => clearInterval(t)
  }, [stage])

  /* chat auto-scroll */
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [messages.length, typing, activeId, stage])

  /* ── every incoming message is translated into my chosen language (source auto-detected) ── */
  useEffect(() => {
    if (!active || !pref?.enabled) return undefined
    const target = pref.myRead
    const list = (chats[active.id] || []).slice(-12)
    let cancelled = false
    const timer = setTimeout(() => {
      list.forEach(async (m) => {
        if (m.me || m.system || !m.original) return
        const source = detectLang(m.original)
        if (!source || source === target) return
        const key = `${m.id}:${source}:${target}`
        if (translations[key] || translatingRef.current.has(key)) return
        translatingRef.current.add(key)
        const out = await translateMeetingText(m.original, source, target)
        translatingRef.current.delete(key)
        if (cancelled || !out) return
        setTranslations((prev) => ({ ...prev, [key]: out }))
      })
    }, 450)
    return () => { cancelled = true; clearTimeout(timer) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id, pref?.enabled, pref?.myRead, messages.length])

  /* translation of their message into my language */
  const translationFor = (m) => {
    const target = pref?.myRead
    if (!m?.original || !target) return ''
    return translations[`${m.id}:${detectLang(m.original)}:${target}`] || ''
  }

  /* camera attach */
  useEffect(() => {
    if (camOn && videoRef.current && camStreamRef.current) {
      videoRef.current.srcObject = camStreamRef.current
      videoRef.current.play().catch(() => {})
    }
  }, [camOn, stage])

  /* cleanup */
  useEffect(() => () => {
    if (replyTimer.current) clearTimeout(replyTimer.current)
    camStreamRef.current?.getTracks().forEach((t) => t.stop())
  }, [])

  /* open the username setup the first time the page is opened */
  useEffect(() => {
    if (!username) {
      setNameModalOpen(true)
      setNameDraft('')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ── plan limits: 4 free friends, calls need a subscription ── */
  useEffect(() => {
    let cancelled = false
    const token = (() => { try { return localStorage.getItem('vc_token') || '' } catch { return '' } })()
    apiClient.get('/api/billing', { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then(({ data }) => {
        if (cancelled || !data) return
        const limits = data.limits || {}
        setPlanInfo({
          plan: data.plan || 'free',
          contacts: Number(limits.contacts || 4),
          calls: limits.calls === true,
        })
      })
      .catch(() => { /* guest → free limits */ })
    return () => { cancelled = true }
  }, [])

  /* ── test friend (for block / delete testing) ── */
  const createTestFriend = () => {
    if (contacts.length >= planInfo.contacts) {
      showPlanLock(`The ${planInfo.plan.toUpperCase()} plan allows ${planInfo.contacts} friends. A subscription is required to add more friends.`)
      return null
    }
    const id = Date.now()
    const person = {
      id,
      name: TEST_FRIEND.name,
      username: TEST_FRIEND.username,
      speaks: TEST_FRIEND.speaks,
      online: false,
      blocked: false,
      unread: 0,
      last: 'Test chat',
      time: now(),
      bg: GRADS[0],
    }
    setContacts((prev) => (prev.some((c) => String(c.username || '').toLowerCase() === TEST_FRIEND.username)
      ? prev
      : [person, ...prev]))
    /* no welcome/system message — the chat starts completely clean */
    setChats((prev) => (prev[id] ? prev : { ...prev, [id]: [] }))
    setPrefs((prev) => (prev[id] ? prev : { ...prev, [id]: makePrefs(person) }))
    setActiveId(id)
    setMobileChat(true)
    showToast('Test friend added — use the ⋮ menu to block or delete')
    return person
  }

  /* if the list is empty, seed the tester */
  const seedTestFriend = () => createTestFriend()

  /* sidebar button — add / open the tester at any time */
  const openTestFriend = () => {
    const existing = contacts.find((c) => String(c.username || '').toLowerCase() === TEST_FRIEND.username)
    if (existing) {
      setActiveId(existing.id)
      setMobileChat(true)
      setMenuOpen(false)
      showToast('Test Friend already added ✓')
      return
    }
    createTestFriend()
  }

  /* ── load profile, friends, chats and call log from the backend ── */
  useEffect(() => {
    let alive = true
    const hydrate = (data) => {
      if (!alive || !data) return
      if (data.profile?.name) setProfileName(data.profile.name)
      if (data.profile?.username) setUsername((prev) => prev || data.profile.username)
      if (Array.isArray(data.contacts)) setContacts(data.contacts.map(toUiContact))
      if (data.threads && typeof data.threads === 'object') {
        const nextChats = {}
        Object.entries(data.threads).forEach(([key, list]) => {
          const id = /^\d+$/.test(key) ? Number(key) : key
          nextChats[id] = toUiThread(list)
        })
        setChats(nextChats)
      }
      if (data.prefs && typeof data.prefs === 'object') setPrefs(data.prefs)
      if (Array.isArray(data.calls)) setLogs(data.calls.map(toUiCall))
    }
    const load = async () => {
      let hadContacts = false
      try {
        const { data } = await apiClient.get('/api/chat', { params: { ownerKey: ownerKeyRef.current } })
        hadContacts = Array.isArray(data?.contacts) && data.contacts.length > 0
        hydrate(data)
      } catch {
        /* backend down → keep whatever is saved on this device */
        try {
          const cached = JSON.parse(localStorage.getItem('vc_call_state') || 'null')
          hadContacts = Array.isArray(cached?.contacts) && cached.contacts.length > 0
          hydrate(cached)
        } catch { /* noop */ }
      } finally {
        if (alive) {
          setRemoteReady(true)
          if (!hadContacts) seedTestFriend()
        }
      }
    }
    load()
    return () => { alive = false }
  }, [])

  /* ── save profile, friends, chats and call log (backend + device cache) ── */
  useEffect(() => {
    if (!remoteReady) return undefined
    const payload = {
      ownerKey: ownerKeyRef.current,
      profile: { name: profileName, username },
      contacts: contacts.map(toRemoteContact),
      threads: Object.fromEntries(Object.entries(chats).map(([id, list]) => [String(id), toRemoteThread(list)])),
      prefs,
      calls: logs.slice(0, 120).map(toRemoteCall),
    }
    try { localStorage.setItem('vc_call_state', JSON.stringify(payload)) } catch { /* storage full */ }
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      apiClient.put('/api/chat', payload).catch(() => { /* retry on next change */ })
    }, 600)
    /* no cleanup on purpose: the pending save must still run if the user leaves the page */
    return undefined
  }, [remoteReady, profileName, username, contacts, chats, prefs, logs])


  const openChat = (id) => {
    setActiveId(id)
    setMobileChat(true)
    setContacts((prev) => prev.map((c) => (c.id === id ? { ...c, unread: 0 } : c)))
    setChatSearchOpen(false)
    setChatSearch('')
    setDraft('')
    setAttachment(null)
    setMenuOpen(false)
  }

  const push = (id, msg) => setChats((prev) => ({ ...prev, [id]: [...(prev[id] || []), msg] }))

  const send = () => {
    if (!active) return
    if (active.blocked) { showToast('This contact is blacklisted — unblock them first'); return }
    if (!draft.trim() && !attachment) return
    const msg = attachment
      ? (attachment.kind === 'image'
        ? { id: Date.now(), me: true, image: attachment.url, name: attachment.name, caption: draft.trim(), time: now(), read: true }
        : { id: Date.now(), me: true, doc: { name: attachment.name, size: attachment.size }, caption: draft.trim(), time: now(), read: true })
      : { id: Date.now(), me: true, text: draft.trim(), time: now(), read: true }

    push(active.id, msg)
    setContacts((prev) => prev.map((c) => (c.id === active.id ? { ...c, last: draft.trim() || attachment.name, time: now() } : c)))
    setDraft('')
    setAttachment(null)
    setEmojiOpen(false)
    setTyping(true)

    replyTimer.current = setTimeout(() => {
      const r = REPLIES[Math.floor(Math.random() * REPLIES.length)]
      push(active.id, { id: Date.now() + 1, me: false, original: r.original, translated: r.translated, time: now() })
      setTyping(false)
    }, 1400)
  }

  const onFile = (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    const size = f.size > 1e6 ? `${(f.size / 1e6).toFixed(1)} MB` : `${Math.round(f.size / 1024)} KB`
    const isImg = f.type.startsWith('image/')
    /* small images become data URLs so they survive a reload / backend sync */
    if (isImg && f.size <= 900000) {
      const reader = new FileReader()
      reader.onload = () => setAttachment({ kind: 'image', name: f.name, size, url: String(reader.result || '') })
      reader.readAsDataURL(f)
      return
    }
    if (isImg) showToast('Large image — shown only in this session')
    setAttachment({ kind: isImg ? 'image' : 'doc', name: f.name, size, url: isImg ? URL.createObjectURL(f) : null })
  }

  const stopRecording = () => {
    if (!active || active.blocked || recSecs < 1) { setRecording(false); setRecSecs(0); return }
    const secs = recSecs
    setRecording(false)
    setRecSecs(0)
    push(active.id, { id: Date.now(), me: true, voice: true, secs, transcript: 'Voice note', time: now(), read: true })
    setContacts((prev) => prev.map((c) => (c.id === active.id ? { ...c, last: '🎙️ Voice note', time: now() } : c)))
    setTyping(true)
    replyTimer.current = setTimeout(() => {
      push(active.id, { id: Date.now() + 1, me: false, original: 'ठीक है, सुन लिया।', translated: 'Okay, got it.', time: now() })
      setTyping(false)
    }, 1300)
  }

  const insertEmoji = (e) => { setDraft((d) => d + e); setEmojiOpen(false) }

  const clearChat = () => {
    if (!active) return
    clearChatFor(active.id)
    setMenuOpen(false)
    showToast('Chat cleared')
  }

  /* ── delete chat (WhatsApp style: messages only, friend stays) ── */
  const clearChatFor = (contactId) => {
    if (contactId === undefined || contactId === null) return
    setChats((prev) => ({ ...prev, [contactId]: [] }))
    setContacts((prev) => prev.map((c) => (c.id === contactId
      ? { ...c, last: 'Chat deleted', time: now(), unread: 0 }
      : c)))
  }

  /* ── delete a friend completely (contact + chat + translation prefs) ── */
  const removeFriend = (target) => {
    if (!target) return
    /* never leave a call running with someone we just deleted */
    if (stage === 'lock' || stage === 'live') {
      if (callContact && String(callContact.id) === String(target.id)) {
        stopCamera()
        setStage('chat')
        setCallContact(null)
      }
    }
    const left = contacts.filter((c) => c.id !== target.id)
    setContacts(left)
    setChats((prev) => {
      const next = { ...prev }
      delete next[target.id]
      return next
    })
    setPrefs((prev) => {
      const next = { ...prev }
      delete next[target.id]
      return next
    })
    if (activeId === target.id) {
      setActiveId(left[0]?.id ?? null)
      setMobileChat(false)
    }
    setTransModalOpen(false)
    setMenuOpen(false)
    setConfirmAction(null)
    showToast(`${target.name} deleted`)
  }

  const deleteAllChats = () => {
    stopCamera()
    setStage('chat')
    setCallContact(null)
    setContacts([])
    setChats({})
    setPrefs({})
    setLogs([])
    setActiveId(null)
    setMobileChat(false)
    setTransModalOpen(false)
    setMenuOpen(false)
    showToast('All chats deleted')
  }

  /* ── chat page settings (profile name, user link, data controls) ── */
  const openChatSettings = () => {
    setProfileNameDraft(profileName)
    setProfileUsernameDraft(username)
    setProfileOpen(true)
  }

  const saveChatProfile = () => {
    const name = profileNameDraft.trim().slice(0, 40)
    const uname = profileUsernameDraft.trim().replace(/^@/, '').replace(/[^a-zA-Z0-9._-]/g, '').toLowerCase()
    if (!name) { showToast('Enter a profile name'); return }
    if (uname && uname.length < 3) { showToast('Username must be at least 3 characters'); return }
    setProfileName(name)
    setUsername(uname)
    try {
      localStorage.setItem('vc_display_name', name)
      if (uname) localStorage.setItem('vc_username', uname)
    } catch { /* noop */ }
    setProfileOpen(false)
    showToast('Profile saved ✓')
  }

  /* ── block / unblock a friend ── */
  const toggleBlock = (contact) => {
    if (!contact) return
    const blocked = !contact.blocked
    setContacts((prev) => prev.map((c) => (c.id === contact.id ? { ...c, blocked } : c)))
    setMenuOpen(false)
    showToast(blocked
      ? `${contact.name} has been blacklisted — chat is disabled`
      : `${contact.name} has been unblocked`)
  }

  /* ── modern confirm dialog for delete actions ── */
  const openConfirm = (action) => {
    setMenuOpen(false)
    setConfirmAction(action)
  }

  const runConfirmAction = () => {
    const action = confirmAction
    setConfirmAction(null)
    if (!action) return
    if (action.type === 'chat' && action.contact) {
      clearChatFor(action.contact.id)
      showToast('Chat deleted')
      return
    }
    if (action.type === 'friend' && action.contact) {
      removeFriend(action.contact)
      return
    }
    if (action.type === 'all') {
      deleteAllChats()
      return
    }
    if (action.type === 'calls') {
      setLogs([])
      showToast('Call log cleared')
      return
    }
    if (action.type === 'message' && action.contact && action.messageId !== undefined) {
      const cid = action.contact.id
      setChats((prev) => ({
        ...prev,
        [cid]: (prev[cid] || []).filter((m) => String(m.id) !== String(action.messageId)),
      }))
      if (playingId === action.messageId) setPlayingId(null)
      showToast('Only this message was deleted — the rest of the chat is safe')
    }
  }

  /* ── Discord-style add friend / requests ── */
  const openAdd = () => {
    if (contacts.length >= planInfo.contacts) {
      showPlanLock(`The ${planInfo.plan.toUpperCase()} plan allows ${planInfo.contacts} friends. A subscription is required to add more friends.`)
      return
    }
    setFriendStatus('')
    setNewChatOpen(true)
  }

  const addFriendAsContact = (name, bg) => {
    if (contacts.some((c) => c.name.toLowerCase() === name.toLowerCase())) return
    if (contacts.length >= planInfo.contacts) {
      showPlanLock(`The ${planInfo.plan.toUpperCase()} plan allows ${planInfo.contacts} friends. A subscription is required to add more friends.`)
      return
    }
    const id = Date.now()
    const person = {
      id, name, speaks: 'English', online: true, unread: 0,
      last: 'You are now friends 🎉', time: now(), bg,
    }
    setContacts((prev) => [person, ...prev])
    setChats((prev) => ({
      ...prev,
      [id]: [{ id: id + 1, me: false, system: true, text: `You are now friends with ${name}`, time: now() }],
    }))
    setPrefs((prev) => ({ ...prev, [id]: makePrefs(person) }))
  }

  const sendFriendRequest = (rawOverride) => {
    const source = rawOverride !== undefined ? rawOverride : friendInput
    const raw = String(source).trim().replace(/^@/, '')
    if (!raw) { setFriendStatus('Enter a username'); return }
    const name = raw.replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    const req = { id: Date.now(), name, username: raw, direction: 'out', bg: GRADS[Date.now() % GRADS.length] }
    setRequests((prev) => [req, ...prev])
    if (rawOverride === undefined) setFriendInput('')
    setFriendStatus(`Friend request sent to @${raw}`)

    setTimeout(() => {
      setRequests((prev) => prev.filter((r) => r.id !== req.id))
      addFriendAsContact(name, req.bg)
      setFriendStatus(`@${raw} accepted your friend request ✅`)
      /* Settings → ringtone + "New invites" alert */
      playRingtone(1)
      alertInvite('Friend request accepted', `@${raw} ab aapke contacts mein hai`)
    }, 2600)
  }

  const saveUsername = () => {
    const clean = nameDraft.trim().replace(/^@/, '').replace(/[^a-zA-Z0-9._-]/g, '').toLowerCase()
    if (clean.length < 3) { showToast('Username must be at least 3 characters'); return }
    setUsername(clean)
    try { localStorage.setItem('vc_username', clean) } catch { /* noop */ }
    setNameModalOpen(false)
    showToast(`Username set: @${clean}`)
  }

  const copyInvite = async () => {
    try { await navigator.clipboard.writeText(inviteLink) } catch { /* noop */ }
    showToast('Invite link copied ✅')
  }

  const shareInvite = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Voice Converter', text: 'Add me on Voice Converter', url: inviteLink })
        return
      } catch { return }
    }
    copyInvite()
  }

  const parseInvite = (raw) => {
    const s = String(raw).trim()
    if (!s) return ''
    const at = s.match(/@([a-zA-Z0-9._-]{3,})/)
    if (at) return at[1].toLowerCase()
    if (s.includes('/')) return s.split('/').filter(Boolean).pop().replace(/^@/, '').toLowerCase()
    return s.replace(/^@/, '').toLowerCase()
  }

  const addFromLink = () => {
    const uname = parseInvite(linkInput)
    if (!uname) { setFriendStatus('Paste a link or username'); return }
    sendFriendRequest(uname)
    setLinkInput('')
  }

  const acceptRequest = (r) => {
    if (contacts.length >= planInfo.contacts) {
      showPlanLock(`The ${planInfo.plan.toUpperCase()} plan allows ${planInfo.contacts} friends. A subscription is required to add more friends.`)
      return
    }
    setRequests((prev) => prev.filter((x) => x.id !== r.id))
    addFriendAsContact(r.name, r.bg)
    showToast(`${r.name} added as friend`)
  }

  const declineRequest = (id) => {
    setRequests((prev) => prev.filter((x) => x.id !== id))
    showToast('Request declined')
  }



  /* ── calls ── */
  const ensureCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) { showToast('Camera is not supported'); return false }
    try {
      camStreamRef.current = await navigator.mediaDevices.getUserMedia({ video: true })
      return true
    } catch {
      showToast('Camera permission denied — voice call will continue')
      return false
    }
  }

  const stopCamera = () => {
    camStreamRef.current?.getTracks().forEach((t) => t.stop())
    camStreamRef.current = null
    setCamOn(false)
  }

  const openCall = (mode, person = active) => {
    if (!planInfo.calls) {
      showPlanLock(`Phone and video calls are not included in the ${planInfo.plan.toUpperCase()} plan. Subscribe first to start a call.`)
      return
    }
    if (!person) { showToast('Add a friend first'); return }
    setCallContact(person)
    setCallMode(mode)
    /* Settings ke default languages + blend use karo */
    const vp = getVoicePrefs()
    setSpeakLang(vp.speakLang)
    setListenLang(vp.listenLang || person.speaks)
    setMuted(false)
    setSpeakerOn(true)
    setAiMix(vp.blend)
    setStage('lock')
  }

  const startCall = async () => {
    if (!planInfo.calls) {
      showPlanLock(`Phone and video calls are not included in the ${planInfo.plan.toUpperCase()} plan. Subscribe first to start a call.`)
      setStage('chat')
      return
    }
    setSeconds(0)
    setCaptions([])
    capIdx.current = 0
    setStage('live')
    /* Settings → "Connected beep" */
    playConnectBeep()
    if (callMode === 'video') {
      const ok = await ensureCamera()
      setCamOn(ok)
    } else setCamOn(false)
  }

  const endCall = () => {
    const person = callContact
    const duration = fmt(seconds)
    const entry = {
      id: Date.now(),
      contactId: person ? String(person.id) : '',
      name: person?.name || 'Unknown',
      mode: callMode,
      type: 'outgoing',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      duration,
      durationSecs: seconds,
      startedAt: new Date(Date.now() - seconds * 1000).toISOString(),
      endedAt: new Date().toISOString(),
    }
    setLogs((prev) => [entry, ...prev].slice(0, 120))
    if (person) {
      push(person.id, {
        id: Date.now() + 2,
        system: true,
        text: `${callMode === 'video' ? 'Video' : 'Voice'} call · ${duration}`,
        time: now(),
      })
      setContacts((prev) => prev.map((c) => (c.id === person.id
        ? { ...c, last: `${callMode === 'video' ? 'Video' : 'Voice'} call`, time: now() }
        : c)))
    }
    stopCamera()
    /* Settings → "End call sound" */
    playEndSound()
    /* points: 1 point = 1 minute — server par persist hota hai */
    if (seconds > 0) consumePoints({ minutes: seconds / 60 })
    setStage('chat')
    showToast(`Call ended · ${duration}`)
  }

  const toggleVideo = async () => {
    if (camOn) { stopCamera(); return }
    const ok = await ensureCamera()
    if (ok) setCamOn(true)
  }

  const visibleMessages = chatSearch.trim()
    ? messages.filter((m) => `${m.text || ''} ${m.translated || ''} ${m.original || ''} ${m.caption || ''}`
      .toLowerCase().includes(chatSearch.trim().toLowerCase()))
    : messages

  return (
    <div className="call-root">
      {planToast && (
        <div className="call-plan-toast" role="status">
          <Crown size={13} /> {planToast}
        </div>
      )}

      {planLock && (
        <div className="call-plan-lock" role="dialog" aria-modal="true" aria-label="Subscription required">
          <div className="call-plan-lock-card">
            <span className="call-plan-lock-icon"><Lock size={18} /></span>
            <span className="call-plan-lock-kicker"><Crown size={11} /> {planInfo.plan.toUpperCase()} plan limit</span>
            <h3>Subscribe first</h3>
            <p>{planLock}</p>
            <ul className="call-plan-lock-list">
              <li><strong>Pro · $12</strong> — 100 friends · calls included</li>
              <li><strong>Team · $29</strong> — 500 friends · calls included</li>
            </ul>
            <div className="call-plan-lock-actions">
              {onOpenPricing && (
                <button
                  type="button"
                  className="call-plan-buy"
                  onClick={() => { setPlanLock(''); onOpenPricing() }}
                >
                  <Crown size={14} /> Buy subscription
                </button>
              )}
              <button type="button" className="call-plan-close" onClick={() => setPlanLock('')}>Not now</button>
            </div>
          </div>
        </div>
      )}
      {/* Discord-style left rail */}
      <nav className="call-rail">
        <button
          className={`call-rail-btn ${tab === 'chats' ? 'active' : ''}`}
          title="Direct messages"
          onClick={() => { setTab('chats'); setMobileChat(false) }}
        ><MessageSquare size={19} /></button>
        <button className="call-rail-btn" title="Add friend" onClick={openAdd}>
          <Users size={19} />
        </button>
        <button className="call-rail-add" title="Add friend" onClick={openAdd}>
          <Plus size={22} />
        </button>
        <button className="call-rail-btn call-rail-settings" title="Chat settings" onClick={openChatSettings}>
          <Settings size={19} />
        </button>
      </nav>

      {/* ── sidebar: chats / calls ── */}
      <aside className={`call-sidebar ${mobileChat ? 'hide-mobile' : ''}`}>
        <div className="call-tabs">
          <button className={`call-tab ${tab === 'chats' ? 'active' : ''}`} onClick={() => setTab('chats')}>Chats</button>
          <button className={`call-tab ${tab === 'calls' ? 'active' : ''}`} onClick={() => setTab('calls')}>Calls</button>
          <button className="call-tabs-add" onClick={openAdd} title="Add friend">
            <Plus size={16} />
          </button>
        </div>

        <label className="call-search">
          <Search size={15} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tab === 'chats' ? 'Search contacts...' : 'Search calls...'}
          />
          {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear"><X size={13} /></button>}
        </label>

        <div className={`call-plan-banner ${planInfo.plan}`}>
          <span>
            <Crown size={12} /> {planInfo.plan.toUpperCase()} plan · {contacts.length}/{planInfo.contacts} friends · {planInfo.calls ? 'calls included' : 'calls locked'}
          </span>
          {planInfo.plan === 'free' && onOpenPricing && (
            <button type="button" onClick={onOpenPricing}>
              <Crown size={11} /> Buy subscription
            </button>
          )}
        </div>

        {tab === 'chats' && (
          <button type="button" className="call-testfriend-quick" onClick={openTestFriend}>
            <UserPlus size={14} />
            {hasTestFriend ? 'Open Test Friend (@tester)' : 'Add Test Friend (@tester)'}
          </button>
        )}

        {tab === 'chats' ? (
          <div className="call-list">
            {filteredContacts.map((c) => (
              <div
                key={c.id}
                className={`call-item ${c.id === activeId ? 'active' : ''}`}
                role="button"
                tabIndex={0}
                onClick={() => openChat(c.id)}
                onKeyDown={(e) => { if (e.key === 'Enter') openChat(c.id) }}
              >
                <span className="call-avatar" style={{ background: c.bg }}>
                  {initials(c.name)}
                  {c.online && <i className="call-online-dot" />}
                </span>
                <span className="call-item-main">
                  <span className="call-item-top">
                    <span className="call-item-name">
                      {c.name}
                      {c.blocked && <em className="call-item-blocked"><Ban size={10} /> blocked</em>}
                    </span>
                    <span className="call-item-time">{c.time}</span>
                  </span>
                  <span className="call-item-sub">
                    <span className="call-item-last">{c.last}</span>
                    {c.unread > 0 && <span className="call-unread">{c.unread}</span>}
                  </span>
                </span>
              </div>
            ))}
            {filteredContacts.length === 0 && (
              <div className="call-list-empty">
                <span className="call-list-empty-icon"><Users size={22} /></span>
                <p>{contacts.length === 0 ? 'No friends yet — add one with the ＋ button.' : 'No contacts found'}</p>
              </div>
            )}
          </div>
        ) : (
          <div className="call-list">
            <div className="call-log-head">
              <span>Call log · {filteredLogs.length}</span>
              {logs.length > 0 && (
                <button type="button" onClick={() => openConfirm({ type: 'calls' })}>
                  Clear
                </button>
              )}
            </div>
            {filteredLogs.map((l) => (
              <div key={l.id} className="call-item call-log-item">
                <span className={`call-log-icon ${l.type}`}>
                  {l.type === 'missed' ? <PhoneMissed size={16} /> : l.type === 'incoming' ? <PhoneIncoming size={16} /> : <PhoneOutgoing size={16} />}
                </span>
                <span className="call-item-main">
                  <span className="call-item-top">
                    <span className="call-item-name">{l.name}</span>
                    <span className="call-item-time">{callDayLabel(l) || l.time}</span>
                  </span>
                  <span className="call-item-sub">
                    <span className="call-item-last">
                      {l.type === 'missed' ? 'Missed' : l.type === 'incoming' ? 'Incoming' : 'Outgoing'}
                      {' · '}{l.mode === 'video' ? 'Video' : 'Voice'}{l.duration ? ` · ${l.duration}` : ''}
                    </span>
                  </span>
                </span>
                <span className="call-log-actions">
                  <button
                    className="call-icon-btn" title="Voice call"
                    disabled={!contactForLog(l)}
                    onClick={() => openCall('voice', contactForLog(l))}
                  ><Phone size={15} /></button>
                  <button
                    className="call-icon-btn" title="Video call"
                    disabled={!contactForLog(l)}
                    onClick={() => openCall('video', contactForLog(l))}
                  ><Video size={15} /></button>
                </span>
              </div>
            ))}
            {filteredLogs.length === 0 && (
              <p className="call-empty">{logs.length === 0 ? 'No calls yet' : 'No calls found'}</p>
            )}
          </div>
        )}

        <button className="call-userbar" type="button" onClick={openChatSettings} title="Chat settings">
          <span className="call-userbar-ava">
            {meAvatar ? <img src={meAvatar} alt={profileName || 'me'} /> : initials(profileName || 'You')}
          </span>
          <span className="call-userbar-info">
            <strong>{profileName || 'You'}</strong>
            <span>@{username || 'set username'}</span>
          </span>
          <Settings size={16} />
        </button>
      </aside>

      {/* ── private chat ── */}
      <section className={`call-chat ${mobileChat ? 'show-mobile' : ''}`}>
        {!active ? (
          <div className="call-empty-chat">
            <span className="call-empty-chat-icon"><MessageSquare size={28} /></span>
            <h3>No chats yet</h3>
            <p>Add a new friend with the ＋ button — by username or invite link.</p>
          </div>
        ) : (
          <>
        <header className="call-chat-head">
          <button className="call-icon-btn call-back-btn" onClick={() => setMobileChat(false)} aria-label="Back"><ArrowLeft size={19} /></button>
          <span className="call-avatar small" style={{ background: active.bg }}>
            {initials(active.name)}
            {active.online && <i className="call-online-dot" />}
          </span>
          <div className="call-chat-info">
            <span className="call-chat-name">
              {active.name}
              {active.blocked && <em className="call-blocked-chip"><Ban size={10} /> blocked</em>}
            </span>
            <span className="call-chat-sub">
              {active.blocked ? 'blacklisted — messages off' : active.online ? 'online' : 'offline'} · speaks {active.speaks}
            </span>
          </div>
          <div className="call-chat-actions">
            <button className="call-icon-btn" title="Search in chat" onClick={() => { setChatSearchOpen((v) => !v); setChatSearch('') }}><Search size={18} /></button>
            <button className="call-icon-btn" title="Voice call" disabled={active.blocked} onClick={() => openCall('voice')}><Phone size={18} /></button>
            <button className="call-icon-btn" title="Video call" disabled={active.blocked} onClick={() => openCall('video')}><Video size={18} /></button>
            <button
              className={`call-icon-btn call-more-btn ${menuOpen ? 'on' : ''}`}
              title="More options"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            ><MoreVertical size={18} /></button>
          </div>

          {menuOpen && (
            <>
              <div className="call-menu-backdrop" onClick={() => setMenuOpen(false)} />
              <div className="call-chat-menu" role="menu">
                <div className="call-menu-head">
                  <span className="call-menu-ava" style={{ background: active.bg }}>{initials(active.name)}</span>
                  <span className="call-menu-who">
                    <strong>{active.name}</strong>
                    <em>@{active.username || 'friend'}{active.blocked ? ' · blacklisted' : ''}</em>
                  </span>
                </div>
                <div className="call-menu-sep" />
                <button
                  type="button"
                  className={active.blocked ? 'ok' : 'warn'}
                  onClick={() => toggleBlock(active)}
                >
                  {active.blocked ? <ShieldCheck size={15} /> : <Ban size={15} />}
                  {active.blocked ? 'Unblock contact' : 'Block (blacklist)'}
                </button>
                <button type="button" onClick={() => openConfirm({ type: 'chat', contact: active })}>
                  <Trash2 size={15} /> Delete this chat
                </button>
                <button type="button" onClick={() => openConfirm({ type: 'friend', contact: active })}>
                  <UserX size={15} /> Delete friend
                </button>
                <button type="button" className="danger" onClick={() => openConfirm({ type: 'all' })}>
                  <Trash2 size={15} /> Delete all chats
                </button>
                <div className="call-menu-sep" />
                <button type="button" onClick={clearChat}><Sparkles size={15} /> Clear this chat</button>
                <button type="button" onClick={() => { setMenuOpen(false); setTransModalOpen(true) }}>
                  <Languages size={15} /> Translation: {active.speaks}
                </button>
                <button type="button" onClick={() => { setMenuOpen(false); showToast('Notifications muted') }}>
                  <BellOff size={15} /> Mute notifications
                </button>
                <button type="button" onClick={() => { setMenuOpen(false); openChatSettings() }}>
                  <Settings size={15} /> Chat settings
                </button>
              </div>
            </>
          )}
        </header>

        {/* translation setup — shown at the top of the chat */}
        <div className="call-tr">
          <div className="call-tr-top">
            <span className="call-tr-title"><Sparkles size={13} /> Live translation</span>
            <span className={`call-tr-state ${pref.enabled ? 'on' : ''}`}>{pref.enabled ? 'ON' : 'OFF'}</span>
            <button
              className={`call-switch ${pref.enabled ? 'on' : ''}`}
              onClick={() => setPref('enabled', !pref.enabled)}
              title="Translation on / off"
            ><span /></button>
            <button
              className="call-tr-gear"
              onClick={() => setTransModalOpen(true)}
              title="Change translation languages"
            ><SlidersHorizontal size={15} /></button>
          </div>

          <div className="call-tr-flows">
            <div className="call-tr-flow">
              <span className="call-tr-ico you"><Mic size={12} /></span>
              <span className="call-tr-k">You write in</span>
              <select
                className="call-tr-select"
                value={pref.myType}
                onChange={(e) => setPref('myType', e.target.value)}
                title="Choose your language"
              >
                {LANGS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
              <span className="call-tr-arrow">→</span>
              <span className="call-tr-k">They get</span>
              <span className="call-tr-pill auto">Auto · their language</span>
            </div>

            <div className="call-tr-flow">
              <span className="call-tr-ico them"><Languages size={12} /></span>
              <span className="call-tr-k">They write in</span>
              <span className="call-tr-pill auto">Auto-detect</span>
              <span className="call-tr-arrow">→</span>
              <span className="call-tr-k">I get</span>
              <select
                className="call-tr-select"
                value={pref.myRead}
                onChange={(e) => setPref('myRead', e.target.value)}
                title="Language you want their messages in"
              >
                {LANGS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
          </div>
        </div>

        {chatSearchOpen && (
          <div className="call-chat-search">
            <Search size={15} />
            <input autoFocus value={chatSearch} onChange={(e) => setChatSearch(e.target.value)} placeholder="Search in chat..." />
            <span className="call-chat-search-count">{visibleMessages.length}</span>
            <button onClick={() => { setChatSearchOpen(false); setChatSearch('') }}><X size={14} /></button>
          </div>
        )}

        <div className="call-msgs" ref={listRef}>
          <div className="call-date">Today</div>

          {visibleMessages.length === 0 && !typing && (
            <div className="call-msgs-empty">
              <MessageSquare size={18} />
              <p>No messages yet — send the first message below.</p>
            </div>
          )}

          {visibleMessages.map((m) => m.system ? (
            <div key={m.id} className="call-system">{m.text}</div>
          ) : (
            <div
              key={m.id}
              className={`call-msg ${m.me ? 'me' : 'them'}`}
              onContextMenu={(e) => { e.preventDefault(); openConfirm(messageDeleteAction(m)) }}
            >
              {m.image && (
                <>
                  <img src={m.image} alt={m.name || 'attachment'} className="call-msg-img" />
                  {m.caption && <p className="call-msg-text">{m.caption}</p>}
                </>
              )}

              {m.doc && (
                <div className="call-doc">
                  <span className="call-doc-icon"><FileText size={18} /></span>
                  <span className="call-doc-info">
                    <span className="call-doc-name">{m.doc.name}</span>
                    <span className="call-doc-size">{m.doc.size}</span>
                  </span>
                </div>
              )}

              {m.voice && (
                <>
                  <div className="call-voice">
                    <button className="call-voice-play" onClick={() => setPlayingId(playingId === m.id ? null : m.id)}>
                      {playingId === m.id ? <Pause size={14} /> : <Play size={14} />}
                    </button>
                    <span className="call-voice-secs">0:{String(m.secs).padStart(2, '0')}</span>
                    <div className={`call-voice-wave ${playingId === m.id ? 'playing' : ''}`}>
                      {[...Array(12)].map((_, i) => <i key={i} style={{ animationDelay: `${i * 0.07}s` }} />)}
                    </div>
                  </div>
                  {m.transcript && <p className="call-msg-transcript">📝 {m.transcript}</p>}
                </>
              )}

              {m.text && <p className="call-msg-text">{m.text}</p>}

              {m.original !== undefined && (
                <>
                  <p className="call-msg-text">
                    {pref.enabled ? (showOriginal[m.id] ? m.original : (translationFor(m) || m.translated || m.original)) : m.original}
                  </p>
                  {pref.enabled && (
                    <button
                      className="call-msg-toggle"
                      onClick={() => setShowOriginal((s) => ({ ...s, [m.id]: !s[m.id] }))}
                    >
                      <Languages size={11} />
                      {showOriginal[m.id] ? `Show translated (${pref.myRead})` : `Show original (${detectLang(m.original)})`}
                    </button>
                  )}
                </>
              )}

              <span className="call-msg-meta">
                {m.me && pref.enabled && (
                  <span className="call-msg-tag"><Sparkles size={9} /> {pref.myType} → Auto (their language)</span>
                )}
                {!m.me && pref.enabled && m.original !== undefined && (
                  <span className="call-msg-tag"><Languages size={9} /> {detectLang(m.original)} (auto) → {pref.myRead}</span>
                )}
                {m.time}
                {m.me && (m.read ? <CheckCheck size={13} className="call-ticks" /> : <Check size={13} />)}
              </span>

              {/* per-message delete — only this message is removed, the chat stays safe */}
              <button
                type="button"
                className="call-msg-del"
                title="Delete this message"
                aria-label="Delete this message"
                onClick={() => openConfirm(messageDeleteAction(m))}
              >
                <Trash2 size={11} />
              </button>
            </div>
          ))}

          {typing && (
            <div className="call-msg them call-typing">
              <span className="call-typing-dot" /><span className="call-typing-dot" /><span className="call-typing-dot" />
              <span className="call-typing-text">{active.name.split(' ')[0]} is typing…</span>
            </div>
          )}
        </div>

        {active.blocked && (
          <div className="call-blocked-bar">
            <Ban size={14} />
            <span>You have blacklisted <strong>{active.name}</strong> — messages are disabled.</span>
            <button type="button" onClick={() => toggleBlock(active)}><ShieldCheck size={13} /> Unblock</button>
          </div>
        )}

        {attachment && !active.blocked && (
          <div className="call-attach">
            {attachment.kind === 'image' ? <img src={attachment.url} alt="" /> : <FileText size={16} />}
            <span>{attachment.name} · {attachment.size}</span>
            <button onClick={() => setAttachment(null)}><X size={13} /></button>
          </div>
        )}

        {recording && !active.blocked && (
          <div className="call-recording">
            <span className="call-rec-dot" /> Recording… {fmt(recSecs)}
            <button onClick={stopRecording}><Square size={13} /> Send voice note</button>
          </div>
        )}

        <div className={`call-composer ${active.blocked ? 'blocked' : ''}`}>
          <div className="call-emoji-wrap">
            <button className="call-icon-btn" disabled={active.blocked} onClick={() => setEmojiOpen((v) => !v)} title="Emoji"><Smile size={20} /></button>
            {emojiOpen && !active.blocked && (
              <div className="call-emoji-pop">
                {EMOJIS.map((e) => <button key={e} onClick={() => insertEmoji(e)}>{e}</button>)}
              </div>
            )}
          </div>

          <button className="call-icon-btn" disabled={active.blocked} onClick={() => fileRef.current?.click()} title="Attach file"><Paperclip size={19} /></button>
          <input type="file" ref={fileRef} hidden onChange={onFile} />

          <input
            className="call-input"
            value={draft}
            disabled={active.blocked}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
            placeholder={active.blocked
              ? 'You blocked this contact — unblock to send messages'
              : `Message ${active.name.split(' ')[0]} (auto-translated)...`}
          />

          {draft.trim() || attachment ? (
            <button className="call-send" onClick={send} disabled={active.blocked} title="Send"><Send size={18} /></button>
          ) : (
            <button
              className={`call-icon-btn call-mic ${recording ? 'rec' : ''}`}
              disabled={active.blocked}
              onClick={() => (recording ? stopRecording() : (setRecSecs(0), setRecording(true)))}
              title="Voice note"
            >
              {recording ? <Square size={16} /> : <Mic size={19} />}
            </button>
          )}
        </div>
          </>
        )}
      </section>

      {/* ── translation languages — modern modal ── */}
      {transModalOpen && (
        <div className="call-modal-backdrop" onClick={() => setTransModalOpen(false)}>
          <div className="call-modal call-lang-modal" onClick={(e) => e.stopPropagation()}>
            <div className="call-modal-head">
              <div className="call-modal-info">
                <h3>Translation languages</h3>
                <p>{active ? active.name : 'Chat'} — chat settings</p>
              </div>
              <button className="call-icon-btn" onClick={() => setTransModalOpen(false)}><X size={17} /></button>
            </div>

            <div className="call-lang-group">
              <span className="call-lang-group-title"><Mic size={12} /> Your message</span>
              <div className="call-lang-row">
                <label className="call-field">
                  <span>You write in (your language)</span>
                  <select value={pref.myType} onChange={(e) => setPref('myType', e.target.value)}>
                    {LANGS.map((l) => <option key={l}>{l}</option>)}
                  </select>
                </label>
                <span className="call-lang-arrow">→</span>
                <label className="call-field">
                  <span>They get</span>
                  <div className="call-lang-auto">
                    <Languages size={12} /> Auto · their language
                  </div>
                </label>
              </div>
              <p className="call-lang-note">
                Choose only your own language — the other person picks their language and receives every message translated into it.
              </p>
            </div>

            <div className="call-lang-group">
              <span className="call-lang-group-title"><Languages size={12} /> Their message</span>
              <div className="call-lang-row">
                <label className="call-field">
                  <span>They write in</span>
                  <div className="call-lang-auto">
                    <Languages size={12} /> Auto-detect
                  </div>
                </label>
                <span className="call-lang-arrow">→</span>
                <label className="call-field">
                  <span>I receive (my language)</span>
                  <select value={pref.myRead} onChange={(e) => setPref('myRead', e.target.value)}>
                    {LANGS.map((l) => <option key={l}>{l}</option>)}
                  </select>
                </label>
              </div>
              <p className="call-lang-note">
                Their language is detected automatically — every message is translated into the language you choose.
              </p>
            </div>

            <button className="call-start-btn" onClick={() => setTransModalOpen(false)}>
              <Check size={16} /> Done
            </button>
          </div>
        </div>
      )}

      {/* ── modern confirm dialog (delete chat / friend / all / call log) ── */}
      {confirmAction && (
        <div className="call-modal-backdrop" onClick={() => setConfirmAction(null)}>
          <div className="call-modal call-confirm-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <span className={`call-confirm-ic ${confirmAction.type === 'chat' || confirmAction.type === 'calls' || confirmAction.type === 'message' ? 'warn' : ''}`}>
              {confirmAction.type === 'calls' ? <PhoneOff size={19} /> : confirmAction.type === 'chat' ? <Sparkles size={19} /> : <Trash2 size={19} />}
            </span>
            <h3>
              {confirmAction.type === 'chat' && 'Delete this chat?'}
              {confirmAction.type === 'friend' && 'Delete this friend?'}
              {confirmAction.type === 'all' && 'Delete all chats?'}
              {confirmAction.type === 'calls' && 'Clear call log?'}
              {confirmAction.type === 'message' && 'Delete this message?'}
            </h3>
            <p>
              {confirmAction.type === 'chat' && `${confirmAction.contact?.name || 'This chat'}: all messages will be deleted. The contact stays in your friend list.`}
              {confirmAction.type === 'friend' && `${confirmAction.contact?.name || 'This friend'}: chat and contact will both be deleted. This cannot be undone.`}
              {confirmAction.type === 'all' && 'All friends, messages and call logs will be deleted. This cannot be undone.'}
              {confirmAction.type === 'calls' && `${logs.length} call entries will be removed from the call log.`}
              {confirmAction.type === 'message' && (
                <>
                  <em className="call-confirm-quote">“{confirmAction.text || 'Message'}”</em>
                  Only this message will be deleted — the chat and all other messages stay safe.
                </>
              )}
            </p>
            <div className="call-confirm-actions">
              <button type="button" className="call-del-cancel" onClick={() => setConfirmAction(null)}>Cancel</button>
              <button type="button" className="call-del-confirm" onClick={runConfirmAction}>
                {confirmAction.type === 'chat' && 'Delete chat'}
                {confirmAction.type === 'friend' && 'Delete friend'}
                {confirmAction.type === 'all' && 'Delete all'}
                {confirmAction.type === 'calls' && 'Clear log'}
                {confirmAction.type === 'message' && 'Delete message'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── username setup / change ── */}
      {nameModalOpen && (
        <div
          className="call-modal-backdrop"
          onClick={() => { if (username) setNameModalOpen(false) }}
        >
          <div className="call-modal call-name-modal" onClick={(e) => e.stopPropagation()}>
            <div className="call-modal-head">
              <div className="call-modal-info">
                <h3>{username ? 'Change username' : 'Choose your username'}</h3>
                <p>This name is used in your invite link and friend requests.</p>
              </div>
              {username && (
                <button className="call-icon-btn" onClick={() => setNameModalOpen(false)}><X size={17} /></button>
              )}
            </div>

            <div className="call-add-input-row">
              <span className="call-add-at">@</span>
              <input
                autoFocus
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') saveUsername() }}
                placeholder="your_username"
              />
              <button className="call-add-send" onClick={saveUsername} disabled={nameDraft.trim().length < 3}>
                Save
              </button>
            </div>

            <p className="call-add-sub">3+ characters · letters, numbers, dot, dash, underscore allowed.</p>
            <p className="call-invite-preview">
              Your link: <code>https://voiceconverter.app/add/@{nameDraft || 'username'}</code>
            </p>
          </div>
        </div>
      )}

      {/* ── Discord-style add: Add Friend / Join / New Chat ── */}
      {newChatOpen && (
        <div className="call-modal-backdrop" onClick={() => setNewChatOpen(false)}>
          <div className="call-modal call-add-modal" onClick={(e) => e.stopPropagation()}>
            <div className="call-add-top">
              <span className="call-add-heading"><UserPlus size={15} /> Add Friend</span>
              <button className="call-icon-btn" onClick={() => setNewChatOpen(false)}><X size={17} /></button>
            </div>

            <div className="call-add-body">
                <h3 className="call-add-title">Add friend</h3>
                <p className="call-add-sub">Set your username, share your link, or paste someone's link/username to add them.</p>

                {/* your profile + invite link */}
                <div className="call-invite-card">
                  <div className="call-invite-top">
                    <span className="call-invite-avatar">{meAvatar ? <img src={meAvatar} alt={username || 'me'} /> : (username || '?').charAt(0).toUpperCase()}</span>
                    <div className="call-invite-info">
                      <span className="call-invite-name">@{username || 'username'}</span>
                      <span className="call-invite-sub">This is your add-friend username</span>
                    </div>
                    <button
                      className="call-invite-edit"
                      onClick={() => { setNameDraft(username); setNameModalOpen(true) }}
                      title="Change username"
                    ><Pencil size={12} /> Change</button>
                  </div>

                  <div className="call-invite-link">
                    <code>{inviteLink}</code>
                    <button onClick={copyInvite} title="Copy invite link"><Copy size={13} /></button>
                    <button onClick={shareInvite} title="Share invite link"><Share2 size={13} /></button>
                  </div>
                </div>

                {/* type username OR paste link */}
                <div className="call-add-modes">
                  <button
                    className={addMode === 'username' ? 'active' : ''}
                    onClick={() => { setAddMode('username'); setFriendStatus('') }}
                  ><UserPlus size={13} /> Type username</button>
                  <button
                    className={addMode === 'link' ? 'active' : ''}
                    onClick={() => { setAddMode('link'); setFriendStatus('') }}
                  ><Copy size={13} /> Paste link</button>
                </div>

                {addMode === 'username' ? (
                  <div className="call-add-input-row">
                    <span className="call-add-at">@</span>
                    <input
                      value={friendInput}
                      onChange={(e) => { setFriendInput(e.target.value); setFriendStatus('') }}
                      onKeyDown={(e) => { if (e.key === 'Enter') sendFriendRequest() }}
                      placeholder="username"
                    />
                    <button className="call-add-send" onClick={() => sendFriendRequest()} disabled={!friendInput.trim()}>
                      Send request
                    </button>
                  </div>
                ) : (
                  <div className="call-add-input-row">
                    <span className="call-add-at"><Copy size={15} /></span>
                    <input
                      value={linkInput}
                      onChange={(e) => { setLinkInput(e.target.value); setFriendStatus('') }}
                      onKeyDown={(e) => { if (e.key === 'Enter') addFromLink() }}
                      placeholder="https://voiceconverter.app/add/@username"
                    />
                    <button className="call-add-send" onClick={addFromLink} disabled={!linkInput.trim()}>
                      Add friend
                    </button>
                  </div>
                )}
                {friendStatus && <p className="call-add-status">{friendStatus}</p>}

                <button
                  type="button"
                  className="call-testfriend-btn"
                  onClick={() => {
                    openTestFriend()
                    setNewChatOpen(false)
                  }}
                >
                  <UserPlus size={13} /> {hasTestFriend ? 'Open Test Friend (@tester)' : 'Add Test Friend (@tester) — test block / delete'}
                </button>

                <div className="call-add-section">Pending requests · {requests.length}</div>
                {requests.length === 0 && <p className="call-add-empty">No pending requests</p>}
                {requests.map((r) => (
                  <div className="call-req" key={r.id}>
                    <span className="call-avatar small" style={{ background: r.bg }}>{initials(r.name)}</span>
                    <div className="call-req-info">
                      <span className="call-req-name">{r.name}</span>
                      <span className="call-req-user">
                        @{r.username} · {r.direction === 'in' ? 'Incoming request' : 'Request sent'}
                      </span>
                    </div>
                    {r.direction === 'in' ? (
                      <>
                        <button className="call-req-accept" onClick={() => acceptRequest(r)} title="Accept"><Check size={14} /></button>
                        <button className="call-req-decline" onClick={() => declineRequest(r.id)} title="Decline"><X size={14} /></button>
                      </>
                    ) : (
                      <button className="call-req-decline" onClick={() => declineRequest(r.id)} title="Cancel request"><X size={14} /></button>
                    )}
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* ── call language setup modal ── */}
      {stage === 'lock' && (
        <div className="call-modal-backdrop" onClick={() => setStage('chat')}>
          <div className="call-modal" onClick={(e) => e.stopPropagation()}>
            <div className="call-modal-head">
              <span className="call-avatar small" style={{ background: callContact.bg }}>{initials(callContact.name)}</span>
              <div className="call-modal-info">
                <h3>{callMode === 'video' ? 'Video call' : 'Voice call'} · {callContact.name}</h3>
                <p>Speaks {callContact.speaks} · Voice Converter live dubbing</p>
              </div>
              <button className="call-icon-btn" onClick={() => setStage('chat')}><X size={17} /></button>
            </div>

            <div className="call-lang-row">
              <label className="call-field">
                <span>You speak</span>
                <select value={speakLang} onChange={(e) => setSpeakLang(e.target.value)}>
                  {LANGS.map((l) => <option key={l}>{l}</option>)}
                </select>
              </label>
              <span className="call-lang-arrow">→</span>
              <label className="call-field">
                <span>You hear</span>
                <select value={listenLang} onChange={(e) => setListenLang(e.target.value)}>
                  {LANGS.map((l) => <option key={l}>{l}</option>)}
                </select>
              </label>
            </div>

            <p className="call-modal-note">
              Your voice {speakLang} → {callContact.speaks} · Their voice {callContact.speaks} → {listenLang}
            </p>

            <button className="call-start-btn" onClick={startCall}>
              <Phone size={17} /> Start {callMode === 'video' ? 'video' : 'voice'} call
            </button>
          </div>
        </div>
      )}

      {/* ── live call ── */}
      {stage === 'live' && (
        <div className="call-live-page">
          {camOn && <video ref={videoRef} className="call-live-video" autoPlay playsInline muted />}

          <header className="call-live-top">
            <div className="call-live-who">
              <span className="call-live-name">{callContact.name}</span>
              <span className="call-live-status">
                {callMode === 'video' && camOn ? 'Video call' : 'Voice call'} · {fmt(seconds)}
              </span>
            </div>
            <span className="call-live-chip"><Globe2 size={12} /> {speakLang} → {listenLang}</span>
          </header>

          {!camOn && (
            <div className="call-live-center">
              <div className="call-live-avatar" style={{ background: callContact.bg }}>
                {initials(callContact.name)}
              </div>
              <div className="call-live-wave">
                {[...Array(22)].map((_, i) => (
                  <i key={i} className={muted ? 'off' : ''} style={{ animationDelay: `${i * 0.07}s` }} />
                ))}
              </div>
              <span className="call-live-dub"><Sparkles size={13} /> AI {speakLang} → {listenLang} dubbing live</span>
            </div>
          )}

          <div className="call-live-captions">
            {captions.length === 0 && <span className="call-caption-empty">Listening…</span>}
            {captions.map((c) => (
              <p key={c.id} className={`call-caption ${c.who}`}>
                <span>{c.who === 'you' ? 'You' : callContact.name.split(' ')[0]}</span>{c.text}
              </p>
            ))}
          </div>

          {!camOn && (
            <div className="call-live-mix">
              <span>Original</span>
              <input type="range" min="0" max="100" value={aiMix} onChange={(e) => setAiMix(Number(e.target.value))} />
              <span>AI {aiMix}%</span>
            </div>
          )}

          <div className="call-live-controls">
            <button className={`call-ctl ${muted ? 'danger' : ''}`} onClick={() => setMuted((v) => !v)} title="Mute">
              {muted ? <MicOff size={20} /> : <Mic size={20} />}
            </button>
            <button className={`call-ctl ${camOn ? 'on' : ''}`} onClick={toggleVideo} title="Video">
              {camOn ? <Camera size={20} /> : <CameraOff size={20} />}
            </button>
            <button className={`call-ctl ${speakerOn ? 'on' : ''}`} onClick={() => setSpeakerOn((v) => !v)} title="Speaker">
              <Volume2 size={20} />
            </button>
            <button className="call-ctl end" onClick={endCall} title="End call"><PhoneOff size={21} /></button>
          </div>
        </div>
      )}

      {/* ── chat page settings: profile name, user link, delete options ── */}
      {profileOpen && (
        <div className="call-modal-backdrop" onClick={() => setProfileOpen(false)}>
          <div className="call-modal call-settings-modal" onClick={(e) => e.stopPropagation()}>
            <div className="call-modal-head">
              <div className="call-modal-info">
                <h3>Chat settings</h3>
                <p>Profile, user link and chat data — everything is saved to the backend.</p>
              </div>
              <button className="call-icon-btn" onClick={() => setProfileOpen(false)} aria-label="Close settings"><X size={17} /></button>
            </div>

            <div className="call-settings-body">
              <div className="call-invite-card">
                <div className="call-invite-top">
                  <span className="call-invite-avatar">{meAvatar ? <img src={meAvatar} alt={profileName || 'me'} /> : initials(profileName || 'You')}</span>
                  <div className="call-invite-info">
                    <span className="call-invite-name">{profileName || 'You'}</span>
                    <span className="call-invite-sub">@{username || 'username'} · your chat profile</span>
                  </div>
                </div>
                <div className="call-invite-link">
                  <code>{inviteLink}</code>
                  <button type="button" onClick={copyInvite} title="Copy user link"><Copy size={13} /></button>
                  <button type="button" onClick={shareInvite} title="Share user link"><Share2 size={13} /></button>
                </div>
              </div>

              <div className="call-settings-grid">
                <label className="call-field">
                  <span>Profile name</span>
                  <input
                    className="call-settings-input"
                    value={profileNameDraft}
                    onChange={(e) => setProfileNameDraft(e.target.value)}
                    placeholder="e.g. Abrar"
                    maxLength={40}
                  />
                </label>
                <label className="call-field">
                  <span>User link / username</span>
                  <div className="call-settings-at">
                    <span>@</span>
                    <input
                      value={profileUsernameDraft}
                      onChange={(e) => setProfileUsernameDraft(e.target.value)}
                      placeholder="username"
                      maxLength={30}
                    />
                  </div>
                </label>
              </div>

              <p className="call-settings-link">
                Your link: <code>{`https://voiceconverter.app/add/@${profileUsernameDraft || username || 'username'}`}</code>
              </p>

              <button className="call-start-btn call-settings-save" onClick={saveChatProfile}>
                <Check size={16} /> Save profile
              </button>

              <div className="call-settings-section">Call log</div>
              <div className="call-settings-row">
                <div>
                  <strong>Clear call log</strong>
                  <span>{logs.length} saved calls — they are removed from the backend too.</span>
                </div>
                <button
                  type="button"
                  className="call-settings-btn"
                  disabled={logs.length === 0}
                  onClick={() => { setProfileOpen(false); openConfirm({ type: 'calls' }) }}
                >
                  Clear
                </button>
              </div>

              <p className="call-settings-note">
                <Sparkles size={12} /> Every change is saved to the backend — it opens on other devices with the same account.
              </p>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="call-toast">{toast}</div>}


    </div>
  )
}







