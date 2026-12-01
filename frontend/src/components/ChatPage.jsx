import { useEffect, useRef, useState } from 'react'
import {
  Users, Mic, Square, Paperclip, FileText, Play, Pause, Send,
  Plus, X, Languages, Check, Sparkles, Copy, Settings, Trash2, Search,
  Smile, Crown, Link2, UserPlus, CheckCheck, ArrowLeft, ArrowRight,
  Home, MessageSquare, MoreVertical, MicOff, Headphones,
  Phone, PhoneOff, Video, VideoOff, ScreenShare, ScreenShareOff, Maximize2, Minimize2, Volume2,
  Image as ImageIcon, Lock,
} from 'lucide-react'
import '../css/ChatPage.css'
import apiClient from '../api/client'
import { translateMeetingText } from '../services/meetingNotes'
import { readAvatar, PROFILE_EVENT } from '../api/profile'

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
const ME_GRAD = 'linear-gradient(135deg,#00a884,#22d3ee)'

const MEMBER_POOL = [
  { name: 'Aarav Sharma', lang: 'Urdu' },
  { name: 'Emma Wilson', lang: 'English' },
  { name: 'Diego Martín', lang: 'Spanish' },
  { name: 'Yuki Tanaka', lang: 'Japanese' },
  { name: 'Omar Ali', lang: 'Arabic' },
  { name: 'Sara Khan', lang: 'Urdu' },
]

const GROUPS_INIT = [
  {
    id: 1, name: 'Dev Team', emoji: '🚀', color: '#3B82F6', unread: 2, code: 'VC-GRP-4821', admin: true,
    members: [
      { name: 'Aarav Sharma', lang: 'Urdu' },
      { name: 'Emma Wilson', lang: 'English' },
      { name: 'Diego Martín', lang: 'Spanish' },
    ],
  },
  {
    id: 2, name: 'Family', emoji: '🏠', color: '#8B5CF6', unread: 1, code: 'VC-GRP-7734', admin: true,
    members: [
      { name: 'Sara Khan', lang: 'Urdu' },
      { name: 'Omar Ali', lang: 'Arabic' },
    ],
  },
]

const SEED_MSGS = {
  1: [
    { id: 11, me: false, name: 'Aarav Sharma', original: 'سب ٹھیک ہے؟ میٹنگ کب شروع ہوگی؟', translated: 'Sab theek hai? Meeting kab shuru hogi?', time: '10:02' },
    { id: 12, me: true, text: 'Sab badhiya! 2 baje shuru karte hain.', time: '10:04', read: true },
    { id: 13, me: false, name: 'Emma Wilson', voice: true, secs: 12, transcript: 'Can you share the updated design file?', time: '10:06' },
    { id: 14, me: false, name: 'Diego Martín', doc: { name: 'launch-plan-v2.pdf', size: '1.2 MB' }, time: '10:08' },
  ],
  2: [
    { id: 21, me: false, name: 'Sara Khan', original: 'گھر سب خیریت ہے؟', translated: 'Ghar sab kheriyat hai?', time: '09:20' },
  ],
}

const REPLIES = [
  { original: 'ठीक है, मैं देखता हूँ।', translated: 'Theek hai, main dekhta hoon.' },
  { original: 'Perfect 👍', translated: 'Perfect 👍' },
  { original: 'Thoda wait karo, abhi batata hoon.', translated: 'Thoda wait karo, abhi batata hoon.' },
]

const EMOJIS = ['😀', '😂', '❤️', '👍', '🙏', '🎉', '😍', '😎', '🔥', '🎧', '🌍', '✅']
const DEFAULT_GROUP_EMOJI = '💬'

/* unki message ka language script se detect karo */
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

/* ── groups ka data backend (aur device cache) me save ── */
const GROUP_STATE_KEY = 'vc_group_state_v1'
const LEGACY_GROUPS_KEY = 'vc_chat_groups_v1'

const storedUser = () => {
  try { return JSON.parse(localStorage.getItem('vc_user') || 'null') || {} } catch { return {} }
}
const ownerKeyForGroups = () => {
  const user = storedUser()
  let email = String(user?.email || '').toLowerCase().trim()
  if (!email) {
    try { email = String(localStorage.getItem('vc_last_email') || '').toLowerCase().trim() } catch { /* noop */ }
  }
  if (email) return email
  try {
    let id = localStorage.getItem('vc_group_owner')
    if (!id) {
      id = `guest-${Math.random().toString(36).slice(2, 10)}`
      localStorage.setItem('vc_group_owner', id)
    }
    return id
  } catch { return 'guest' }
}

const defaultGroupState = () => ({
  groups: GROUPS_INIT,
  threads: SEED_MSGS,
  prefs: Object.fromEntries(GROUPS_INIT.map((g) => [g.id, makePrefs(g)])),
})

const loadStoredState = () => {
  try {
    const raw = localStorage.getItem(GROUP_STATE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && Array.isArray(parsed.groups) && parsed.groups.length) {
        return {
          groups: parsed.groups,
          threads: parsed.threads && typeof parsed.threads === 'object' ? parsed.threads : {},
          prefs: parsed.prefs && typeof parsed.prefs === 'object' ? parsed.prefs : {},
        }
      }
    }
    /* purana sirf-groups cache (image ke saath) migrate karo */
    const legacy = localStorage.getItem(LEGACY_GROUPS_KEY)
    if (legacy) {
      const groups = JSON.parse(legacy)
      if (Array.isArray(groups) && groups.length) {
        const base = defaultGroupState()
        return { groups, threads: base.threads, prefs: base.prefs }
      }
    }
  } catch { /* noop */ }
  return defaultGroupState()
}

let cachedInitialState = null
const getInitialGroupState = () => {
  if (!cachedInitialState) cachedInitialState = loadStoredState()
  return cachedInitialState
}

/* backend ⇄ UI shapes */
const toRemoteGroup = (g) => ({
  id: String(g.id),
  name: g.name || '',
  emoji: g.emoji || '💬',
  image: g.image || '',
  color: g.color || '',
  code: g.code || '',
  unread: g.unread || 0,
  admin: g.admin !== false,
  members: (g.members || []).map((m) => ({ name: m.name, lang: m.lang })),
})
const toUiGroup = (g) => ({
  id: /^\d+$/.test(String(g.groupId)) ? Number(g.groupId) : String(g.groupId),
  name: g.name || 'Group',
  emoji: g.emoji || '💬',
  image: g.image || '',
  color: g.color || '#3B82F6',
  code: g.code || '',
  unread: g.unread || 0,
  admin: g.admin !== false,
  members: (g.members || []).map((m) => ({ name: m.name || '', lang: m.lang || 'English' })),
})
const toRemoteMsg = (m) => ({
  id: String(m.id ?? ''),
  me: !!m.me,
  system: !!m.system,
  name: m.name || '',
  text: m.text || '',
  original: m.original || '',
  translated: m.translated || '',
  time: m.time || '',
  read: !!m.read,
  voice: !!m.voice,
  secs: m.secs || 0,
  transcript: m.transcript || '',
  image: typeof m.image === 'string' && m.image.startsWith('data:') ? m.image : '',
  doc: m.doc || null,
})
const toUiMsg = (m) => {
  const id = /^\d+$/.test(String(m.msgId)) ? Number(m.msgId) : (m.msgId || `m-${Math.random().toString(36).slice(2, 8)}`)
  const out = { id, me: !!m.me, time: m.time || '', read: !!m.read }
  if (m.system) { out.system = true; out.text = m.text || ''; return out }
  if (m.name) out.name = m.name
  if (m.text) out.text = m.text
  if (m.voice) {
    out.voice = true
    out.secs = m.secs || 0
    if (m.transcript) out.transcript = m.transcript
  }
  if (m.image) out.image = m.image
  if (m.docName) out.doc = { name: m.docName, size: m.docSize || '' }
  return out
}

/* image file → 256px square JPEG data URL (group icon) */
const readGroupImage = (file) => new Promise((resolve, reject) => {
  if (!file) { resolve(''); return }
  if (!file.type.startsWith('image/')) { reject(new Error('Select an image file')); return }
  if (file.size > 8 * 1024 * 1024) { reject(new Error('Image 8MB se choti honi chahiye')); return }
  const reader = new FileReader()
  reader.onerror = () => reject(new Error('Could not read the image'))
  reader.onload = () => {
    const img = new Image()
    img.onerror = () => reject(new Error('Could not load the image'))
    img.onload = () => {
      try {
        const size = 256
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d')
        const scale = Math.max(size / img.width, size / img.height)
        const w = img.width * scale
        const h = img.height * scale
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h)
        resolve(canvas.toDataURL('image/jpeg', 0.82))
      } catch {
        resolve(String(reader.result || ''))
      }
    }
    img.src = String(reader.result || '')
  }
  reader.readAsDataURL(file)
})

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
const initials = (name) => name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()
const usernameFor = (name) => '@' + String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '')

/* per-group translation: main type / unhe milega / wo type / mujhe milega */
const makePrefs = (group) => ({
  myType: 'Urdu',
  theirRead: 'English',
  theirType: group?.members?.[0]?.lang || 'English',
  myRead: 'Urdu',
  enabled: true,
})

/* ── Discord-style multilingual groups ── */
export default function ChatPage({ onOpenSettings, onOpenPricing }) {
  const [groups, setGroups] = useState(() => getInitialGroupState().groups)
  const [activeId, setActiveId] = useState(() => getInitialGroupState().groups[0]?.id ?? GROUPS_INIT[0].id)
  const [msgs, setMsgs] = useState(() => getInitialGroupState().threads)
  const [prefs, setPrefs] = useState(() => getInitialGroupState().prefs)
  /* unki messages meri chuni hui language me translate */
  const [msgTranslations, setMsgTranslations] = useState({})
  const translatingRef = useRef(new Set())

  const [draft, setDraft] = useState('')
  const [showOriginal, setShowOriginal] = useState({})
  const [playingId, setPlayingId] = useState(null)
  const [recording, setRecording] = useState(false)
  const [recSecs, setRecSecs] = useState(0)
  const [attachment, setAttachment] = useState(null)
  const [emojiOpen, setEmojiOpen] = useState(false)
  const [chatSearchOpen, setChatSearchOpen] = useState(false)
  const [chatSearch, setChatSearch] = useState('')
  const [typing, setTyping] = useState(false)
  const [toast, setToast] = useState('')
  const [mobileChat, setMobileChat] = useState(false)

  /* Discord-style groups hub */
  const [view, setView] = useState('groups') // groups | group
  const [groupsTab, setGroupsTab] = useState('all') // all | unread
  const [groupQuery, setGroupQuery] = useState('')
  const [groupMenuId, setGroupMenuId] = useState(null)
  const [muted, setMuted] = useState(false)
  const [deafened, setDeafened] = useState(false)

  /* group voice / video call */
  const [call, setCall] = useState(null) // { groupId, startedAt }
  const [callSecs, setCallSecs] = useState(0)
  const [callMic, setCallMic] = useState(true)
  const [callCam, setCallCam] = useState(false)
  const [callScreen, setCallScreen] = useState(false)
  const [callExpanded, setCallExpanded] = useState(false)
  const [callMinimized, setCallMinimized] = useState(false)
  const [callParticipants, setCallParticipants] = useState([])
  /* plan gate — free plan has no calls */
  const [callPlan, setCallPlan] = useState({ plan: 'free', calls: false, groups: 1, groupMembers: 4 })
  /* subscribe-first lock (group limit / member limit) */
  const [planLock, setPlanLock] = useState('')
  useEffect(() => {
    let cancelled = false
    const token = (() => { try { return localStorage.getItem('vc_token') || '' } catch { return '' } })()
    apiClient.get('/api/billing', { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then(({ data }) => {
        if (cancelled || !data) return
        const limits = data.limits || {}
        setCallPlan({
          plan: data.plan || 'free',
          calls: limits.calls === true,
          groups: Number(limits.groups || 1),
          groupMembers: Number(limits.groupMembers || 4),
        })
      })
      .catch(() => { /* guest → free limits */ })
    return () => { cancelled = true }
  }, [])
  const [mediaError, setMediaError] = useState('')
  const [voicePresence, setVoicePresence] = useState({ 1: ['Aarav Sharma'], 2: ['Sara Khan'] })

  const audioStreamRef = useRef(null)
  const camStreamRef = useRef(null)
  const screenStreamRef = useRef(null)
  const localVideoRef = useRef(null)
  const screenVideoRef = useRef(null)
  const screenTileRef = useRef(null)
  const [meName] = useState(() => {
    try {
      const saved = localStorage.getItem('vc_username')
      if (saved) return saved
      const u = JSON.parse(localStorage.getItem('vc_user') || 'null')
      return u?.username || u?.name || 'You'
    } catch { return 'You' }
  })
  /* Settings mein upload ki hui profile picture (yahi chat profile / members list mein dikhti hai) */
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

  /* create / join modal */
  const [createOpen, setCreateOpen] = useState(false)
  const [createTab, setCreateTab] = useState('create')
  const [newName, setNewName] = useState('')
  const [newImage, setNewImage] = useState('')
  const [newMembers, setNewMembers] = useState([])
  const [memberInput, setMemberInput] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [joinError, setJoinError] = useState('')

  /* group settings modal */
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsName, setSettingsName] = useState('')
  const [settingsImage, setSettingsImage] = useState('')
  const [settingsMembers, setSettingsMembers] = useState([])
  const [settingsMemberInput, setSettingsMemberInput] = useState('')
  const [deleteArm, setDeleteArm] = useState(false)

  /* member profile popup */
  const [profileMember, setProfileMember] = useState(null)
  const [removeArm, setRemoveArm] = useState(false)

  const fileRef = useRef(null)
  const newIconRef = useRef(null)
  const settingsIconRef = useRef(null)

  /* ── backend sync (groups + messages + prefs) ── */
  const ownerKeyRef = useRef(ownerKeyForGroups())
  const [remoteReady, setRemoteReady] = useState(false)
  const saveTimer = useRef(null)
  const listRef = useRef(null)
  const replyTimer = useRef(null)

  const active = groups.find((g) => g.id === activeId) || null
  const callGroup = call ? groups.find((g) => g.id === call.groupId) || null : null
  const messages = active ? (msgs[active.id] || []) : []
  const pref = active ? (prefs[active.id] || makePrefs(active)) : null
  const inviteLink = active ? `https://voiceconverter.app/group/${active.code}` : ''
  const groupMembers = active?.members || []
  const activePresence = active ? (voicePresence[active.id] || []) : []
  const voiceSidebarPeople = active
    ? ((call && call.groupId === active.id) ? callParticipants : activePresence.map((name) => {
      if (name === '__me__') return { name: meName, lang: 'You', me: true, gradient: ME_GRAD, muted: false, speaking: false }
      const idx = groupMembers.findIndex((m) => m.name === name)
      const member = groupMembers[idx]
      if (!member) return null
      return { name: member.name, lang: member.lang, gradient: GRADS[(idx + 1) % GRADS.length], muted: false, speaking: false }
    }).filter(Boolean))
    : []

  const visibleMessages = chatSearch.trim()
    ? messages.filter((m) => `${m.text || ''} ${m.original || ''} ${m.translated || ''} ${m.transcript || ''} ${m.name || ''}`
      .toLowerCase().includes(chatSearch.trim().toLowerCase()))
    : messages

  const filteredGroups = groups
  const groupQ = groupQuery.trim().toLowerCase()
  const matchesGroup = (g) => !groupQ || `${g.name} ${g.code}`.toLowerCase().includes(groupQ)
  const listedGroups = (groupsTab === 'unread' ? groups.filter((g) => g.unread > 0) : groups).filter(matchesGroup)
  const totalUnread = groups.reduce((n, g) => n + (g.unread || 0), 0)

  /* group avatar — uploaded image ho to image, warna emoji */
  const groupIcon = (g, className, extraStyle = {}) => (
    <span
      className={`${className} ${g?.image ? 'has-image' : ''}`}
      style={{
        ...(g?.image ? {} : { background: GRADS[(Number(g?.id) || 0) % GRADS.length] }),
        ...extraStyle,
      }}
    >
      {g?.image
        ? <img className="cg-icon-img" src={g.image} alt={g?.name || 'Group'} />
        : (g?.emoji || '💬')}
    </span>
  )

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 2200) }

  const setPref = (key, value) => {
    if (!active) return
    setPrefs((p) => ({ ...p, [active.id]: { ...(p[active.id] || makePrefs(active)), [key]: value } }))
  }

  const selectGroup = (id) => {
    setActiveId(id)
    setView('group')
    setMobileChat(true)
    setGroups((prev) => prev.map((g) => (g.id === id ? { ...g, unread: 0 } : g)))
    setDraft('')
    setAttachment(null)
    setEmojiOpen(false)
    setChatSearchOpen(false)
    setChatSearch('')
    setRecording(false)
    setRecSecs(0)
    setDeleteArm(false)
    setGroupMenuId(null)
  }

  const goGroups = () => {
    setView('groups')
    setMobileChat(true)
    setChatSearchOpen(false)
    setChatSearch('')
    setGroupMenuId(null)
  }

  /* ══ group call / screen share ══ */
  const stopCallTracks = () => {
    for (const ref of [audioStreamRef, camStreamRef, screenStreamRef]) {
      if (ref.current) {
        ref.current.getTracks().forEach((t) => t.stop())
        ref.current = null
      }
    }
  }

  const leaveCall = () => {
    if (call) {
      const gid = call.groupId
      setVoicePresence((prev) => ({ ...prev, [gid]: (prev[gid] || []).filter((n) => n !== '__me__') }))
    }
    stopCallTracks()
    setCall(null)
    setCallSecs(0)
    setCallParticipants([])
    setCallExpanded(false)
    setCallMinimized(false)
    setCallMic(true)
    setCallCam(false)
    setCallScreen(false)
    setMediaError('')
  }

  const buildRoster = (group, names) => names.map((name) => {
    if (name === '__me__') {
      return { name: meName, lang: 'You', me: true, gradient: ME_GRAD, muted: false, speaking: false }
    }
    const members = group.members || []
    const idx = members.findIndex((m) => m.name === name)
    const member = members[idx]
    if (!member) return null
    return {
      name: member.name, lang: member.lang, me: false,
      gradient: GRADS[(idx + 1) % GRADS.length], muted: false, speaking: false,
    }
  }).filter(Boolean)

  const startCall = async (group = active) => {
    if (!callPlan.calls) {
      showToast(`Phone and video calls are not included in the ${callPlan.plan.toUpperCase()} plan — subscribe first to start a call`)
      return
    }
    if (!group) return
    if (call && call.groupId === group.id) {
      setCallMinimized(false)
      setCallExpanded(true)
      return
    }
    if (call && call.groupId !== group.id) {
      setVoicePresence((prev) => ({ ...prev, [call.groupId]: (prev[call.groupId] || []).filter((n) => n !== '__me__') }))
    }
    stopCallTracks()
    setCallScreen(false)
    setCallCam(false)
    setCallMic(true)
    setMediaError('')
    setCall({ groupId: group.id, startedAt: Date.now() })
    setCallSecs(0)
    setCallMinimized(false)
    setCallExpanded(false)
    const existing = voicePresence[group.id] || []
    const names = existing.includes('__me__') ? existing : ['__me__', ...existing]
    setVoicePresence((prev) => ({ ...prev, [group.id]: names }))
    setCallParticipants(buildRoster(group, names).map((p, i) => ({ ...p, speaking: !p.me && i === 1 })))
    try {
      audioStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true })
      setMediaError('')
    } catch {
      setCallMic(false)
      setCallParticipants((p) => p.map((x) => (x.me ? { ...x, muted: true, speaking: false } : x)))
      setMediaError('Mic blocked — demo mode')
    }
  }

  const joinVoice = (group = active) => {
    if (!group) return
    if (call && call.groupId === group.id) {
      if (view !== 'group' || activeId !== group.id) selectGroup(group.id)
      setCallMinimized(false)
      setCallExpanded(true)
      return
    }
    if (view !== 'group' || activeId !== group.id) selectGroup(group.id)
    startCall(group)
  }

  const toggleCallMic = async () => {
    if (!call) return
    if (callMic) {
      audioStreamRef.current?.getAudioTracks().forEach((t) => { t.enabled = false })
      setCallMic(false)
      setCallParticipants((p) => p.map((x) => (x.me ? { ...x, muted: true, speaking: false } : x)))
      return
    }
    try {
      if (!audioStreamRef.current) audioStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true })
      audioStreamRef.current.getAudioTracks().forEach((t) => { t.enabled = true })
      setCallMic(true)
      setCallParticipants((p) => p.map((x) => (x.me ? { ...x, muted: false } : x)))
      setMediaError('')
    } catch {
      setCallMic(false)
      setCallParticipants((p) => p.map((x) => (x.me ? { ...x, muted: true } : x)))
      setMediaError('Mic blocked — demo mode')
    }
  }

  const toggleCallCam = async () => {
    if (!call) return
    if (callCam) {
      camStreamRef.current?.getTracks().forEach((t) => t.stop())
      camStreamRef.current = null
      setCallCam(false)
      return
    }
    try {
      camStreamRef.current = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 360 } })
      setCallCam(true)
      setMediaError('')
    } catch {
      setMediaError('Camera permission not granted — voice only')
    }
  }

  const toggleCallScreen = async () => {
    if (!call) return
    if (callScreen) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop())
      screenStreamRef.current = null
      setCallScreen(false)
      return
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false })
      screenStreamRef.current = stream
      stream.getVideoTracks()[0].onended = () => {
        screenStreamRef.current = null
        setCallScreen(false)
      }
      setCallScreen(true)
      setMediaError('')
    } catch {
      setMediaError('Screen share was cancelled')
    }
  }

  /* active group ka unread clear */
  useEffect(() => {
    if (!activeId) return
    setGroups((prev) => prev.some((g) => g.id === activeId && g.unread > 0)
      ? prev.map((g) => (g.id === activeId ? { ...g, unread: 0 } : g))
      : prev)
  }, [activeId])

  /* timers */
  useEffect(() => {
    if (!recording) return
    const t = setInterval(() => setRecSecs((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [recording])

  /* call timer + simulated speaking */
  useEffect(() => {
    if (!call) return
    const timer = setInterval(() => setCallSecs((s) => s + 1), 1000)
    const speak = setInterval(() => {
      setCallParticipants((prev) => {
        if (!prev.length) return prev
        const idx = Math.floor(Math.random() * prev.length)
        return prev.map((p, i) => ({ ...p, speaking: i === idx && !p.muted }))
      })
    }, 3400)
    return () => { clearInterval(timer); clearInterval(speak) }
  }, [call])

  /* attach camera / screen streams */
  useEffect(() => {
    if (localVideoRef.current) localVideoRef.current.srcObject = camStreamRef.current
  }, [callCam, callScreen, callExpanded, callMinimized])

  useEffect(() => {
    if (screenVideoRef.current) screenVideoRef.current.srcObject = screenStreamRef.current
    if (screenTileRef.current) screenTileRef.current.srcObject = screenStreamRef.current
  }, [callScreen, callExpanded, callMinimized])

  /* chat auto-scroll */
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [messages.length, typing, activeId, mobileChat])

  /* group state (groups + messages + prefs) backend aur device par save */
  useEffect(() => {
    if (!remoteReady) return undefined
    const payload = {
      ownerKey: ownerKeyRef.current,
      groups: groups.map(toRemoteGroup),
      threads: Object.fromEntries(Object.entries(msgs).map(([id, list]) => [String(id), (list || []).map(toRemoteMsg)])),
      prefs,
    }
    try { localStorage.setItem(GROUP_STATE_KEY, JSON.stringify({ groups, threads: msgs, prefs })) } catch { /* quota */ }
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      apiClient.put('/api/groupchat', payload).catch(() => { /* retry on next change */ })
    }, 600)
    /* pending save page chhodne par bhi chalta rahe */
    return undefined
  }, [remoteReady, groups, msgs, prefs])

  /* ── backend se groups + messages + prefs load karo ── */
  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        const { data } = await apiClient.get('/api/groupchat', { params: { ownerKey: ownerKeyRef.current } })
        if (!alive) return
        const remoteGroups = Array.isArray(data?.groups) ? data.groups : []
        if (remoteGroups.length) {
          const nextGroups = remoteGroups.map(toUiGroup)
          const nextThreads = {}
          Object.entries(data.threads || {}).forEach(([key, list]) => {
            const id = /^\d+$/.test(key) ? Number(key) : key
            nextThreads[id] = (list || []).map(toUiMsg)
          })
          setGroups(nextGroups)
          setMsgs(nextThreads)
          if (data.prefs && typeof data.prefs === 'object') setPrefs(data.prefs)
          setActiveId((prev) => (nextGroups.some((g) => g.id === prev) ? prev : (nextGroups[0]?.id ?? null)))
        }
      } catch {
        /* backend down → device cache (localStorage) already load ho chuka hai */
      } finally {
        if (alive) setRemoteReady(true)
      }
    }
    load()
    return () => { alive = false }
  }, [])

  /* ── unki har message meri chuni hui language me translate (source auto-detect) ── */
  useEffect(() => {
    if (!active || !pref?.enabled) return undefined
    const target = pref.myRead
    const list = (msgs[active.id] || []).slice(-10)
    let cancelled = false
    const timer = setTimeout(() => {
      list.forEach(async (m) => {
        if (m.me || m.system || !m.original) return
        const source = detectLang(m.original)
        if (!source || source === target) return
        const key = `${m.id}:${source}:${target}`
        if (msgTranslations[key] || translatingRef.current.has(key)) return
        translatingRef.current.add(key)
        const out = await translateMeetingText(m.original, source, target)
        translatingRef.current.delete(key)
        if (cancelled || !out) return
        setMsgTranslations((prev) => ({ ...prev, [key]: out }))
      })
    }, 500)
    return () => { cancelled = true; clearTimeout(timer) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id, pref?.enabled, pref?.myRead, messages.length])

  /* unki message ka meri language me translation */
  const translationFor = (m) => {
    const target = pref?.myRead
    if (!m?.original || !target) return ''
    return msgTranslations[`${m.id}:${detectLang(m.original)}:${target}`] || ''
  }

  /* cleanup */
  useEffect(() => () => {
    if (replyTimer.current) clearTimeout(replyTimer.current)
    audioStreamRef.current?.getTracks().forEach((t) => t.stop())
    camStreamRef.current?.getTracks().forEach((t) => t.stop())
    screenStreamRef.current?.getTracks().forEach((t) => t.stop())
  }, [])

  /* ══ messaging ══ */
  const pushMsg = (id, msg) => setMsgs((prev) => ({ ...prev, [id]: [...(prev[id] || []), msg] }))

  const simulateReply = (group) => {
    setTyping(true)
    if (replyTimer.current) clearTimeout(replyTimer.current)
    replyTimer.current = setTimeout(() => {
      const pool = (group.members || []).filter((m) => m.name !== 'You')
      const who = pool[Math.floor(Math.random() * pool.length)] || { name: 'Group Member', lang: 'English' }
      const r = REPLIES[Math.floor(Math.random() * REPLIES.length)]
      pushMsg(group.id, {
        id: Date.now() + 1, me: false, name: who.name,
        original: r.original, translated: r.translated, time: now(),
      })
      setTyping(false)
    }, 1700)
  }

  const send = () => {
    if (!active) return
    if (!draft.trim() && !attachment) return
    const base = { id: Date.now(), me: true, time: now(), read: true }
    const msg = attachment
      ? { ...base, text: draft.trim(), ...attachment }
      : { ...base, text: draft.trim() }

    pushMsg(active.id, msg)
    simulateReply(active)
    setDraft('')
    setAttachment(null)
    setEmojiOpen(false)
  }

  const onFile = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    const isImg = f.type.startsWith('image/')
    if (isImg) {
      const reader = new FileReader()
      reader.onload = () => setAttachment({ image: reader.result, name: f.name })
      reader.readAsDataURL(f)
    } else {
      setAttachment({ doc: { name: f.name, size: `${(f.size / 1024 / 1024).toFixed(2)} MB` } })
    }
    e.target.value = ''
  }

  const stopRecording = () => {
    if (!active) return
    const secs = Math.max(recSecs, 3)
    setRecording(false)
    setRecSecs(0)
    const msg = {
      id: Date.now(), me: true, voice: true, secs,
      transcript: 'Voice note — a transcript is generated automatically.',
      time: now(), read: true,
    }
    pushMsg(active.id, msg)
    simulateReply(active)
  }

  const insertEmoji = (em) => setDraft((d) => d + em)

  const copyText = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text)
      showToast(`${label} copied ✓`)
    } catch {
      showToast('Could not copy — please copy manually')
    }
  }

  const copyInvite = () => active && copyText(inviteLink, 'Invite link')

  const openGroupSettings = (group) => {
    if (!group) return
    if (group.admin === false) { showToast('Only the group admin can change settings'); return }
    setActiveId(group.id)
    setSettingsName(group.name)
    setSettingsImage(group.image || '')
    setSettingsMembers(group.members || [])
    setSettingsMemberInput('')
    setDeleteArm(false)
    setSettingsOpen(true)
    setGroupMenuId(null)
  }

  /* ── group profile image picker ── */
  const onNewIcon = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      setNewImage(await readGroupImage(file))
      showToast('Group image set ✓')
    } catch (err) {
      showToast(err?.message || 'Could not set the image')
    }
  }

  const onSettingsIcon = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      setSettingsImage(await readGroupImage(file))
      showToast('Group image set ✓ — Save changes dabayein')
    } catch (err) {
      showToast(err?.message || 'Could not set the image')
    }
  }

  /* ══ create / join group ══ */
  const groupLimitReached = groups.length >= Number(callPlan.groups || 1)
  /* limit lagte hi seedha subscription page (modal nahi) */
  const showPlanLock = (message) => {
    if (onOpenPricing) {
      setPlanLock('')
      onOpenPricing()
      return
    }
    setPlanLock(message)
  }

  const openCreate = (tab = 'create') => {
    if (groupLimitReached) {
      showPlanLock(`The ${callPlan.plan.toUpperCase()} plan allows ${callPlan.groups} group. A subscription is required to create or join more groups.`)
      return
    }
    setCreateTab(tab)
    setCreateOpen(true)
    setJoinError('')
    setNewName('')
    setNewImage('')
    setNewMembers([])
    setMemberInput('')
    setJoinCode('')
  }

  const addNewMember = (nameArg) => {
    const name = String(typeof nameArg === 'string' ? nameArg : memberInput).trim()
    if (!name) return
    if (newMembers.length >= Number(callPlan.groupMembers || 4) - 1) {
      showPlanLock(`The ${callPlan.plan.toUpperCase()} plan allows ${callPlan.groupMembers} people per group. A subscription is required to add more members.`)
      return
    }
    if (newMembers.some((m) => m.name.toLowerCase() === name.toLowerCase())) {
      showToast('Member is already added'); return
    }
    const known = MEMBER_POOL.find((m) => m.name.toLowerCase() === name.toLowerCase())
    setNewMembers((prev) => [...prev, known || { name, lang: 'English' }])
    setMemberInput('')
  }

  const createGroup = () => {
    if (groupLimitReached) {
      showPlanLock(`The ${callPlan.plan.toUpperCase()} plan allows ${callPlan.groups} group. A subscription is required to create or join more groups.`)
      return
    }
    const name = newName.trim()
    if (!name) { showToast('Enter a group name'); return }
    const id = Date.now()
    const group = {
      id, name, emoji: DEFAULT_GROUP_EMOJI, image: newImage || '', color: '#00a884', unread: 0, admin: true,
      code: `VC-GRP-${Math.floor(1000 + Math.random() * 9000)}`,
      members: newMembers,
    }
    setGroups((prev) => [group, ...prev])
    setMsgs((prev) => ({ ...prev, [id]: [{ id: id + 1, system: true, text: `“${name}” group create ho gaya 🎉`, time: now() }] }))
    setPrefs((prev) => ({ ...prev, [id]: makePrefs(group) }))
    setActiveId(id)
    setView('group')
    setMobileChat(true)
    setCreateOpen(false)
    showToast('Group created ✓')
  }

  const joinGroup = () => {
    if (groupLimitReached) {
      showPlanLock(`The ${callPlan.plan.toUpperCase()} plan allows ${callPlan.groups} group. A subscription is required to create or join more groups.`)
      return
    }
    const raw = joinCode.trim()
    const code = (raw.includes('/') ? raw.split('/').filter(Boolean).pop() : raw).toUpperCase()
    if (code.length < 4) { setJoinError('Valid invite code daalein (e.g. VC-GRP-4821)'); return }
    const existing = groups.find((g) => g.code === code)
    if (existing) { setJoinError('You are already a member of this group'); return }
    const id = Date.now()
    const group = {
      id, name: 'Voice Group', emoji: '🌐', color: '#8B5CF6', unread: 0, admin: false,
      code, members: [{ name: 'Aarav Sharma', lang: 'Urdu' }],
    }
    setGroups((prev) => [group, ...prev])
    setMsgs((prev) => ({ ...prev, [id]: [{ id: id + 1, system: true, text: `You joined the group with invite ${code}`, time: now() }] }))
    setPrefs((prev) => ({ ...prev, [id]: makePrefs(group) }))
    setActiveId(id)
    setView('group')
    setMobileChat(true)
    setCreateOpen(false)
    showToast('Group joined ✓')
  }

  /* ══ group settings ══ */
  const openSettings = () => {
    if (!active) return
    if (active.admin === false) { showToast('Only the group admin can change settings'); return }
    setSettingsName(active.name)
    setSettingsImage(active.image || '')
    setSettingsMembers(active.members || [])
    setSettingsMemberInput('')
    setDeleteArm(false)
    setSettingsOpen(true)
  }

  const addSettingsMember = () => {
    const name = settingsMemberInput.trim()
    if (!name) return
    if (settingsMembers.length >= Number(callPlan.groupMembers || 4) - 1) {
      showPlanLock(`The ${callPlan.plan.toUpperCase()} plan allows ${callPlan.groupMembers} people per group. A subscription is required to add more members.`)
      return
    }
    if (settingsMembers.some((m) => m.name.toLowerCase() === name.toLowerCase())) {
      showToast('Member already exists'); return
    }
    const known = MEMBER_POOL.find((m) => m.name.toLowerCase() === name.toLowerCase())
    setSettingsMembers((prev) => [...prev, known || { name, lang: 'English' }])
    setSettingsMemberInput('')
  }

  const saveSettings = () => {
    if (!active) return
    if (active.admin === false) { showToast('Only the group admin can save settings'); return }
    if (!settingsName.trim()) { showToast('Name cannot be empty'); return }
    setGroups((prev) => prev.map((g) => (g.id === active.id
      ? { ...g, name: settingsName.trim(), emoji: g.emoji || DEFAULT_GROUP_EMOJI, image: settingsImage || '', members: settingsMembers }
      : g)))
    setSettingsOpen(false)
    showToast('Group updated ✓')
  }

  const deleteGroup = () => {
    if (!active) return
    if (active.admin === false) { showToast('Only the group admin can delete the group'); return }
    if (!deleteArm) { setDeleteArm(true); return }
    const rest = groups.filter((g) => g.id !== active.id)
    setGroups(rest)
    if (call?.groupId === active.id) leaveCall()
    setVoicePresence((prev) => { const n = { ...prev }; delete n[active.id]; return n })
    setMsgs((prev) => { const n = { ...prev }; delete n[active.id]; return n })
    setSettingsOpen(false)
    setMobileChat(false)
    setActiveId(rest[0]?.id ?? null)
    setDeleteArm(false)
    showToast('Group deleted')
  }

  /* ══ member profile + remove ══ */
  const openMemberProfile = (member, index, arm = false) => {
    if (!member) return
    setProfileMember({
      name: member.name,
      lang: member.lang,
      gradient: GRADS[(index + 1) % GRADS.length],
      inVoice: activePresence.includes(member.name),
    })
    setRemoveArm(!!arm)
  }

  const closeMemberProfile = () => {
    setProfileMember(null)
    setRemoveArm(false)
  }

  const removeMember = () => {
    if (!active || !profileMember) return
    if (active.admin === false) { showToast('Only the group admin can remove members'); return }
    if (!removeArm) { setRemoveArm(true); return }
    const name = profileMember.name
    setGroups((prev) => prev.map((g) => (g.id === active.id
      ? { ...g, members: (g.members || []).filter((m) => m.name !== name) }
      : g)))
    setVoicePresence((prev) => ({ ...prev, [active.id]: (prev[active.id] || []).filter((n) => n !== name) }))
    if (call?.groupId === active.id) {
      setCallParticipants((prev) => prev.filter((p) => p.me || p.name !== name))
    }
    setMsgs((prev) => ({
      ...prev,
      [active.id]: [...(prev[active.id] || []), {
        id: Date.now(), system: true, text: `${name} was removed from the group`, time: now(),
      }],
    }))
    setProfileMember(null)
    setRemoveArm(false)
    showToast(`${name} removed from ${active.name}`)
  }

  /* ── group row (Discord style) ── */
  const groupRow = (g) => (
    <div
      key={g.id}
      className="cg-gd-row"
      role="button"
      tabIndex={0}
      onClick={() => selectGroup(g.id)}
      onKeyDown={(e) => { if (e.key === 'Enter') selectGroup(g.id) }}
    >
      <span className="cg-gd-ava">
        {groupIcon(g, 'cg-gd-avatar')}
        {g.unread > 0 && <i className="cg-gd-unread">{g.unread}</i>}
      </span>
      <span className="cg-gd-info">
        <span className="cg-gd-name">{g.name} <em>{g.code}</em></span>
        <span className="cg-gd-sub">{g.members.length + 1} members · {g.members.length ? g.members.slice(0, 2).map((m) => m.lang).join(' / ') : 'Multilingual'}</span>
      </span>
      <span className="cg-gd-actions" onClick={(e) => e.stopPropagation()}>
        <button className="cg-gd-act" onClick={() => selectGroup(g.id)} title="Open chat"><MessageSquare size={16} /></button>
        <button className="cg-gd-act" onClick={() => setGroupMenuId(groupMenuId === g.id ? null : g.id)} title="More"><MoreVertical size={16} /></button>
        {groupMenuId === g.id && (
          <div className="cg-gd-menu" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => { selectGroup(g.id); setGroupMenuId(null) }}><MessageSquare size={14} /> Open chat</button>
            <button onClick={() => { copyText(`https://voiceconverter.app/group/${g.code}`, 'Invite link'); setGroupMenuId(null) }}><Copy size={14} /> Copy invite</button>
            {g.admin !== false && (
              <button onClick={() => openGroupSettings(g)}><Settings size={14} /> Group settings</button>
            )}
          </div>
        )}
      </span>
    </div>
  )

  const renderGroupsHome = () => (
    <>
      <header className="cg-gd-head">
        <button className="cg-gd-back" onClick={() => setMobileChat(false)} aria-label="Back"><ArrowLeft size={18} /></button>
        <div className="cg-gd-title"><Users size={20} /><h2>Groups</h2></div>
        <div className="cg-gd-tabs">
          <button className={groupsTab === 'all' ? 'on' : ''} onClick={() => { setGroupsTab('all'); setGroupMenuId(null) }}>All <em>{groups.length}</em></button>
          <button className={groupsTab === 'unread' ? 'on' : ''} onClick={() => { setGroupsTab('unread'); setGroupMenuId(null) }}>Unread <em>{groups.filter((g) => g.unread > 0).length}</em></button>
          <button className="cg-gd-addbtn" onClick={() => openCreate('create')}>Create Group</button>
        </div>
      </header>

      <div className="cg-gd-search">
        <Search size={15} />
        <input value={groupQuery} onChange={(e) => setGroupQuery(e.target.value)} placeholder="Search groups" />
        {groupQuery && <button onClick={() => setGroupQuery('')} aria-label="Clear"><X size={12} /></button>}
      </div>

      <div className="cg-gd-body">
        <div className={`cg-plan-banner ${callPlan.plan}`}>
          <span>
            <Crown size={12} /> {callPlan.plan.toUpperCase()} plan · {groups.length}/{callPlan.groups} groups · {callPlan.groupMembers} people per group
          </span>
          {callPlan.plan === 'free' && onOpenPricing && (
            <button type="button" onClick={onOpenPricing}><Crown size={11} /> Buy subscription</button>
          )}
        </div>
        <p className="cg-gd-section">{groupsTab === 'unread' ? 'Unread' : 'Your Groups'} — {listedGroups.length}</p>
        {listedGroups.map(groupRow)}
        {listedGroups.length === 0 && (
          <div className="cg-gd-empty">
            <span>💬</span>
            <p>{groupsTab === 'unread' ? 'No unread groups.' : 'No groups found.'}</p>
            <button onClick={() => openCreate('create')}><Plus size={14} /> Create group</button>
          </div>
        )}
      </div>
    </>
  )
  /* ── group call panel (Discord style) ── */
  const renderCallPanel = () => {
    if (!call || !callGroup || callMinimized || view !== 'group' || activeId !== callGroup.id) return null
    const lastCaption = [...messages].reverse().find((m) => m.original && m.translated)
    const captionName = lastCaption?.name || groupMembers[0]?.name || 'Group'
    return (
      <>
        {callExpanded && <div className="cg-call-backdrop" onClick={() => setCallExpanded(false)} />}
        <div className={`cg-call ${callExpanded ? 'expanded' : ''}`}>
          <div className="cg-call-head">
            <span className="cg-call-live"><i /> Live</span>
            <span className="cg-call-title">
              <em className={callGroup.image ? 'has-image' : ''} style={callGroup.image ? {} : { background: GRADS[callGroup.id % GRADS.length] }}>
                {callGroup.image ? <img className="cg-icon-img" src={callGroup.image} alt="" /> : callGroup.emoji}
              </em>
              {callGroup.name}
            </span>
            <span className="cg-call-time">{fmt(callSecs)}</span>
            {mediaError && <span className="cg-call-note"><MicOff size={10} /> {mediaError}</span>}
            <span className="cg-call-tr"><Languages size={11} /> {pref?.myType || 'Urdu'} ↔ auto</span>
            <div className="cg-call-head-btns">
              <button onClick={() => setCallExpanded((v) => !v)} title={callExpanded ? 'Minimize' : 'Expand'}>{callExpanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}</button>
              <button onClick={() => { setCallMinimized(true); setCallExpanded(false) }} title="Minimize call"><X size={15} /></button>
            </div>
          </div>

          <div className="cg-call-body">
            <div className={`cg-call-stage ${callScreen ? 'sharing' : ''}`}>
              <span className="cg-call-stage-glow" />
              {callScreen ? (
                <>
                  <video ref={screenVideoRef} className="cg-call-screen" autoPlay muted playsInline />
                  <div className="cg-call-stage-top">
                    <span className="cg-call-sharing-tag"><ScreenShare size={11} /> You are sharing</span>
                    <span className="cg-call-hd">HD</span>
                  </div>
                  {callCam && <video ref={localVideoRef} className="cg-call-pip" autoPlay muted playsInline />}
                </>
              ) : callCam ? (
                <>
                  <video ref={localVideoRef} className="cg-call-video" autoPlay muted playsInline />
                  <span className="cg-call-sharing-tag"><Video size={11} /> Camera on</span>
                </>
              ) : (
                <div className="cg-call-voice">
                  <div className="cg-call-voice-avas">
                    {callParticipants.slice(0, 6).map((p) => (
                      <span
                        key={p.name}
                        className={`cg-call-voice-ava ${p.speaking && !p.muted ? 'speaking' : ''}`}
                        style={{ background: p.gradient }}
                      >{initials(p.name)}</span>
                    ))}
                  </div>
                  <span className="cg-call-eq">
                    {[0, 1, 2, 3, 4].map((i) => <i key={i} style={{ animationDelay: `${i * 0.11}s` }} />)}
                  </span>
                  <p className="cg-call-voice-text"><i className="cg-live-dot" /> Voice connected · {callParticipants.length} in call</p>
                  <p className="cg-call-voice-sub">Turn on camera or screen share — chat keeps running alongside.</p>
                </div>
              )}
              {!callScreen && (
                <div className="cg-call-caption">
                  <Languages size={10} />
                  <strong>{captionName}</strong>
                  <span>{lastCaption?.original || 'Send a message — the translation appears here live.'}</span>
                  <em>→ {lastCaption?.translated || `${pref?.myType || 'Urdu'} ↔ auto`}</em>
                </div>
              )}
            </div>

            <div className="cg-call-rail">
              <div className={`cg-call-screencard ${callScreen ? 'live' : ''}`}>
                <div className="cg-call-screencard-head">
                  <span><ScreenShare size={11} /> Screen</span>
                  <em>{callScreen ? 'Live' : 'Off'}</em>
                </div>
                {callScreen ? (
                  <div className="cg-call-screen-mini">
                    <video ref={screenTileRef} autoPlay muted playsInline />
                    <button onClick={toggleCallScreen} title="Stop sharing"><X size={11} /></button>
                  </div>
                ) : (
                  <button className="cg-call-screen-start" onClick={toggleCallScreen}>
                    <ScreenShare size={18} />
                    <span>Share your screen</span>
                    <small>Preview appears here</small>
                  </button>
                )}
              </div>
              <div className="cg-call-people">
                <p className="cg-call-people-title">In this call — {callParticipants.length}</p>
                <div className="cg-call-people-list">
                  {callParticipants.map((p) => (
                    <div className="cg-call-person" key={p.name}>
                      <span className={`cg-call-pav ${p.speaking && !p.muted ? 'speaking' : ''}`} style={{ background: p.gradient }}>{initials(p.name)}</span>
                      <span className="cg-call-pinfo"><strong>{p.name}{p.me ? ' (You)' : ''}</strong><small>{p.lang}</small></span>
                      {p.muted
                        ? <MicOff size={12} className="cg-call-mute" />
                        : p.speaking
                          ? <span className="cg-call-speaking">Speaking</span>
                          : <Mic size={12} className="cg-call-mic" />}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="cg-call-controls">
            <div className="cg-call-ctrl-group">
              <button className={!callMic ? 'off' : ''} onClick={toggleCallMic}>
                {callMic ? <Mic size={16} /> : <MicOff size={16} />}<span>{callMic ? 'Mute' : 'Unmute'}</span>
              </button>
              <button className={callCam ? 'on' : ''} onClick={toggleCallCam}>
                {callCam ? <Video size={16} /> : <VideoOff size={16} />}<span>Camera</span>
              </button>
              <button className={callScreen ? 'on' : ''} onClick={toggleCallScreen}>
                {callScreen ? <ScreenShareOff size={16} /> : <ScreenShare size={16} />}<span>{callScreen ? 'Stop share' : 'Share'}</span>
              </button>
            </div>
            <div className="cg-call-ctrl-group cg-call-ctrl-end">
              <button onClick={() => setCallExpanded((v) => !v)}>
                {callExpanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}<span>{callExpanded ? 'Minimize' : 'Expand'}</span>
              </button>
              <button className="leave" onClick={leaveCall}><PhoneOff size={16} /><span>Leave</span></button>
            </div>
          </div>
        </div>
      </>
    )
  }

  return (
    <div className="cg-root">
      {planLock && (
        <div className="cg-plan-lock" role="dialog" aria-modal="true" aria-label="Subscription required">
          <div className="cg-plan-lock-card">
            <span className="cg-plan-lock-icon"><Lock size={18} /></span>
            <span className="cg-plan-lock-kicker"><Crown size={11} /> {callPlan.plan.toUpperCase()} plan limit</span>
            <h3>Subscribe first</h3>
            <p>{planLock}</p>
            <ul className="cg-plan-lock-list">
              <li><strong>Pro · $12</strong> — 10 groups · 50 members</li>
              <li><strong>Team · $29</strong> — 50 groups · 200 members</li>
            </ul>
            <div className="cg-plan-lock-actions">
              {onOpenPricing && (
                <button
                  type="button"
                  className="cg-plan-buy"
                  onClick={() => { setPlanLock(''); onOpenPricing() }}
                >
                  <Crown size={14} /> Buy subscription
                </button>
              )}
              <button type="button" className="cg-plan-close" onClick={() => setPlanLock('')}>Not now</button>
            </div>
          </div>
        </div>
      )}
      {groupMenuId && <button className="cg-menu-backdrop" onClick={() => setGroupMenuId(null)} aria-label="Close menu" />}
      {/* ── app rail (Discord style) ── */}
      <aside className="cg-rail">
        <button className={`cg-rail-item cg-rail-home ${view === 'groups' ? 'on' : ''}`} onClick={goGroups} title="Groups home">
          <span className="cg-rail-pill" />
          <span className="cg-rail-icon cg-rail-home-icon"><Home size={20} /></span>
          {totalUnread > 0 && <span className="cg-rail-badge">{totalUnread}</span>}
        </button>
        <span className="cg-rail-sep" />
        <div className="cg-rail-scroll">
          {groups.map((g) => (
            <button
              key={g.id}
              className={`cg-rail-item ${view === 'group' && activeId === g.id ? 'on' : ''}`}
              onClick={() => selectGroup(g.id)}
              title={g.name}
            >
              <span className="cg-rail-pill" />
              <span className="cg-rail-icon" style={g.image ? {} : { background: GRADS[g.id % GRADS.length] }}>
                {g.image ? <img className="cg-icon-img" src={g.image} alt={g.name} /> : g.emoji}
              </span>
              {g.unread > 0 && <span className="cg-rail-badge">{g.unread}</span>}
            </button>
          ))}
        </div>
        <button className="cg-rail-add" onClick={() => openCreate('create')} title="Create / join group">
          <Plus size={22} />
        </button>
      </aside>

      <div className={`cg-shell ${mobileChat ? 'chat-open' : ''}`}>
        {/* ── sidebar ── */}
                <aside className="cg-side">
          {view === 'group' && active ? (
            <>
              <header className="cg-server-head">
                {groupIcon(active, 'cg-server-emoji')}
                <div className="cg-server-meta">
                  <strong>{active.name}</strong>
                  <span>{active.code} · {groupMembers.length + 1} members</span>
                </div>
                <button className="cg-server-back" onClick={goGroups} title="All groups"><ArrowLeft size={15} /></button>
              </header>

              <div className="cg-side-scroll">
                <button className="cg-channel on"><span className="cg-channel-hash">#</span> group-chat</button>

                <div className={`cg-voice-card ${call?.groupId === active.id ? 'on' : ''}`}>
                  <div className="cg-voice-head">
                    <span className="cg-voice-title"><Headphones size={13} /> Voice</span>
                    <span className={`cg-voice-count ${voiceSidebarPeople.length ? 'live' : ''}`}>
                      {voiceSidebarPeople.length ? <><i className="cg-live-dot" /> {voiceSidebarPeople.length} in call</> : '0 joined'}
                    </span>
                  </div>
                  <button
                    className={`cg-voice-join ${call?.groupId === active.id ? 'connected' : ''}`}
                    onClick={() => joinVoice(active)}
                  >
                    {call?.groupId === active.id
                      ? <><i className="cg-live-dot" /> Connected <b>{fmt(callSecs)}</b></>
                      : <><Phone size={13} /> Join voice</>}
                  </button>
                  {voiceSidebarPeople.length > 0 && (
                    <div className="cg-voice-list">
                      {voiceSidebarPeople.map((p) => {
                        const member = p.me ? null : groupMembers.find((m) => m.name === p.name)
                        const memberIdx = member ? groupMembers.indexOf(member) : -1
                        const speaking = p.speaking && !p.muted
                        return (
                          <div
                            className={`cg-voice-person ${member ? 'clickable' : ''}`}
                            key={p.name}
                            role={member ? 'button' : undefined}
                            tabIndex={member ? 0 : undefined}
                            title={member ? `View ${p.name}'s profile` : undefined}
                            onClick={() => member && openMemberProfile(member, memberIdx)}
                            onKeyDown={(e) => {
                              if (member && (e.key === 'Enter' || e.key === ' ')) {
                                e.preventDefault()
                                openMemberProfile(member, memberIdx)
                              }
                            }}
                          >
                            <span className={`cg-voice-pav ${speaking ? 'speaking' : ''}`} style={{ background: p.gradient }}>
                              {initials(p.name)}
                              {p.muted && <i className="cg-voice-muted-dot"><MicOff size={8} /></i>}
                            </span>
                            <span className="cg-voice-pmeta">
                              <span className="cg-voice-pname">{p.name}{p.me ? ' (You)' : ''}</span>
                              <span className="cg-voice-plang">{p.lang}{speaking ? ' · speaking' : p.muted ? ' · muted' : ''}</span>
                            </span>
                            {p.muted
                              ? <span className="cg-voice-tag mute"><MicOff size={10} /></span>
                              : <span className={`cg-voice-tag ${speaking ? 'live' : ''}`}><Volume2 size={10} /></span>}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

                <div className="cg-side-labelrow">
                  <p className="cg-side-label">Members — {groupMembers.length + 1}</p>
                  {active?.admin !== false && (
                    <button onClick={openSettings} title="Group settings"><Settings size={12} /></button>
                  )}
                </div>
                <div className="cg-members-list">
                  <div className="cg-member-row">
                    <span className="cg-member-ava me">{meAvatar ? <img src={meAvatar} alt={meName} /> : initials(meName)}</span>
                    <span className="cg-member-info">
                      <strong>{meName} <em>you</em></strong>
                      <span>{active?.admin !== false ? 'Admin' : 'Member'}</span>
                    </span>
                    {active?.admin !== false && <Crown size={12} className="cg-crown" />}
                  </div>
                  {groupMembers.map((m, i) => {
                    const inVoice = activePresence.includes(m.name)
                    return (
                      <div
                        className="cg-member-row clickable"
                        key={m.name}
                        role="button"
                        tabIndex={0}
                        title={`View ${m.name}'s profile`}
                        onClick={() => openMemberProfile(m, i)}
                        onKeyDown={(e) => {
                          if (e.target !== e.currentTarget) return
                          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openMemberProfile(m, i) }
                        }}
                      >
                        <span className={`cg-member-ava ${inVoice ? 'in-voice' : ''}`} style={{ background: GRADS[(i + 1) % GRADS.length] }}>
                          {initials(m.name)}
                          {inVoice && <i className="cg-member-vdot" />}
                        </span>
                        <span className="cg-member-info">
                          <strong>{m.name}</strong>
                          <span>{m.lang}{inVoice ? ' · in voice' : ''}</span>
                        </span>
                        {inVoice ? <Volume2 size={11} className="cg-member-voice" /> : <span className="cg-member-status" />}
                        {active?.admin !== false && (
                          <button
                            type="button"
                            className="cg-member-del"
                            title={`Remove ${m.name} from group`}
                            aria-label={`Remove ${m.name} from group`}
                            onClick={(e) => { e.stopPropagation(); openMemberProfile(m, i, true) }}
                          >
                            <Trash2 size={11} />
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>

                <button className="cg-side-create" onClick={copyInvite}><Copy size={13} /> Copy invite link</button>
                {active?.admin !== false && (
                  <button className="cg-side-create ghost" onClick={openSettings}><Settings size={13} /> Group settings</button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className={`cg-plan-banner ${callPlan.plan}`}>
                <span>
                  <Crown size={12} /> {callPlan.plan.toUpperCase()} · {groups.length}/{callPlan.groups} groups · {callPlan.groupMembers} people
                </span>
                {callPlan.plan === 'free' && onOpenPricing && (
                  <button type="button" onClick={onOpenPricing}><Crown size={11} /> Buy subscription</button>
                )}
              </div>

              <nav className="cg-quick">
                <button className={`cg-quick-item ${view === 'groups' ? 'on' : ''}`} onClick={goGroups}>
                  <span className="cg-quick-ic"><Users size={18} /></span>
                  <span className="cg-quick-label">Groups</span>
                  <span className="cg-quick-count">{groups.length}</span>
                </button>
                <button className="cg-quick-item" onClick={() => openCreate('create')}>
                  <span className="cg-quick-ic"><Plus size={18} /></span>
                  <span className="cg-quick-label">Create Group</span>
                </button>
              </nav>

              <div className="cg-side-scroll">
                <div className="cg-side-labelrow">
                  <p className="cg-side-label">Your Groups — {filteredGroups.length}</p>
                  <button onClick={() => openCreate('create')} title="Create group"><Plus size={13} /></button>
                </div>
                <div className="cg-side-list">
                  {filteredGroups.map((g) => (
                    <button key={g.id} className="cg-side-item" onClick={() => selectGroup(g.id)}>
                      <span className="cg-side-emoji" style={g.image ? {} : { background: GRADS[g.id % GRADS.length] }}>
                        {g.image ? <img className="cg-icon-img" src={g.image} alt={g.name} /> : g.emoji}
                      </span>
                      <span className="cg-side-info">
                        <span className="cg-side-name">{g.name}</span>
                        <span className="cg-side-sub">{g.members.length + 1} members · {g.code}</span>
                      </span>
                      {g.unread > 0 && <span className="cg-side-badge">{g.unread}</span>}
                    </button>
                  ))}
                  {filteredGroups.length === 0 && <p className="cg-side-empty">No groups found.</p>}
                </div>

                <button className="cg-side-create" onClick={() => openCreate('create')}><Plus size={14} /> Create group</button>
                <button className="cg-side-create ghost" onClick={() => openCreate('join')}><Link2 size={14} /> Join with invite code</button>
              </div>
            </>
          )}

          {call && callGroup && (
            <div className="cg-call-dock">
              <div className="cg-call-dock-info">
                <span className="cg-live-dot" />
                <div>
                  <strong className="cg-dock-title">
                    {groupIcon(callGroup, 'cg-dock-ic')} {callGroup.name}
                  </strong>
                  <span>{fmt(callSecs)} · Voice connected</span>
                </div>
              </div>
              <div className="cg-call-dock-btns">
                <button onClick={() => { selectGroup(call.groupId); setCallMinimized(false); setCallExpanded(true) }} title="Open call"><Maximize2 size={13} /></button>
                <button className="leave" onClick={leaveCall} title="Leave call"><PhoneOff size={13} /></button>
              </div>
            </div>
          )}

<div className="cg-userbar">
            <span className="cg-user-ava" style={{ background: 'linear-gradient(135deg,#00a884,#22d3ee)' }}>{meAvatar ? <img src={meAvatar} alt={meName} /> : initials(meName)}</span>
            <div className="cg-user-meta">
              <strong>{meName}</strong>
              <span>
                <i className={`cg-user-dot ${deafened ? 'dnd' : 'online'}`} />
                {deafened ? 'Deafened' : muted ? 'Muted' : 'Online'}
              </span>
            </div>
            <div className="cg-user-btns">
              <button
                className={muted ? 'off' : ''}
                onClick={() => { setMuted((v) => !v); showToast(muted ? 'Mic on' : 'Mic muted') }}
                title={muted ? 'Unmute' : 'Mute'}
              >{muted ? <MicOff size={15} /> : <Mic size={15} />}</button>
              <button
                className={deafened ? 'off' : ''}
                onClick={() => { setDeafened((v) => !v); showToast(deafened ? 'Audio on' : 'Deafened') }}
                title={deafened ? 'Undeafen' : 'Deafen'}
              ><Headphones size={15} /></button>
              <button onClick={() => (onOpenSettings ? onOpenSettings() : showToast('Open Settings from the navbar'))} title="Settings"><Settings size={15} /></button>
            </div>
          </div>
        </aside>

        {/* ── main panel ── */}
        <main className={`cg-main ${view === 'groups' ? 'cg-main-groups' : ''}`}>
          {view === 'groups' ? renderGroupsHome() : active ? (
            <>
              <header className="cg-chat-head">
                <button className="cg-chat-back" onClick={() => setMobileChat(false)} aria-label="Back"><ArrowLeft size={18} /></button>
                {groupIcon(active, 'cg-chat-emoji')}
                <div className="cg-chat-title">
                  <strong>{active.name}</strong>
                  <span>{groupMembers.length + 1} members · {active.code}</span>
                </div>
                <div className="cg-chat-actions">
                  {active.admin === false && (
                    <span className="cg-admin-chip" title="Only the group admin can change settings">
                      <Lock size={11} /> Admin only
                    </span>
                  )}
                  <button
                    className={call?.groupId === active.id ? 'on' : ''}
                    onClick={() => joinVoice(active)}
                    title="Group voice call"
                  ><Phone size={17} /></button>
                  <button
                    className={chatSearchOpen ? 'on' : ''}
                    onClick={() => { setChatSearchOpen((v) => !v); setChatSearch('') }}
                    title="Search in chat"
                  ><Search size={17} /></button>
                  {active.admin !== false && (
                    <button onClick={openSettings} title="Group settings"><Settings size={17} /></button>
                  )}
                </div>
              </header>

              {renderCallPanel()}

              {chatSearchOpen && (
                <div className="cg-searchbar">
                  <Search size={14} />
                  <input autoFocus value={chatSearch} onChange={(e) => setChatSearch(e.target.value)} placeholder="Search in chat..." />
                  {chatSearch && <span className="cg-search-count">{visibleMessages.length}</span>}
                  <button onClick={() => { setChatSearchOpen(false); setChatSearch('') }}><X size={13} /></button>
                </div>
              )}

              <div className={`cg-tr ${pref?.enabled ? '' : 'off'}`}>
                <div className="cg-tr-head">
                  <span className="cg-tr-badge"><Sparkles size={12} /> Live translation {pref?.enabled ? 'ON' : 'OFF'}</span>
                  <button className={`cg-switch ${pref?.enabled ? 'on' : ''}`} onClick={() => setPref('enabled', !pref?.enabled)} aria-label="Toggle translation"><span /></button>
                </div>
                <div className="cg-tr-row">
                  <span className="cg-tr-role">You write in</span>
                  <select value={pref?.myType || 'Urdu'} onChange={(e) => setPref('myType', e.target.value)} title="Aap apni language chunein">
                    {LANGS.map((l) => <option key={l} value={l}>{l}</option>)}
                  </select>
                  <ArrowRight size={13} className="cg-tr-arrow" />
                  <span className="cg-tr-role">They get</span>
                  <span className="cg-tr-auto">Auto · their language</span>
                </div>
                <div className="cg-tr-row">
                  <span className="cg-tr-role">They write in</span>
                  <span className="cg-tr-auto">Auto-detect</span>
                  <ArrowRight size={13} className="cg-tr-arrow" />
                  <span className="cg-tr-role">You get</span>
                  <select value={pref?.myRead || 'Urdu'} onChange={(e) => setPref('myRead', e.target.value)} title="Unki messages kis language me chahiye">
                    {LANGS.map((l) => <option key={l} value={l}>{l}</option>)}
                  </select>
                </div>
                <p className="cg-tr-note">Choose your language — everyone hears their own, and their messages are translated into yours.</p>
              </div>

              <div className="cg-msgs" ref={listRef}>
                {visibleMessages.length === 0 ? (
                  <div className="cg-empty-chat">
                    <div className="cg-empty-ic">{chatSearch ? '🔍' : '👋'}</div>
                    <p>{chatSearch ? 'No results found' : 'Start a chat'}</p>
                    <span>{chatSearch ? 'Try another keyword.' : `Send the first message to ${active.name} — translation runs automatically.`}</span>
                  </div>
                ) : (
                  <>
                    <div className="cg-day"><span>Today</span></div>
                    {visibleMessages.map((m) => m.system ? (
                      <div className="cg-system" key={m.id}><Sparkles size={11} /> {m.text} <em>{m.time}</em></div>
                    ) : (
                      <div className={`cg-msg ${m.me ? 'me' : 'them'}`} key={m.id}>
                        {!m.me && (
                          <span className="cg-msg-avatar" style={{ background: GRADS[(groupMembers.findIndex((x) => x.name === m.name) + 2 + GRADS.length) % GRADS.length] }}>
                            {initials(m.name)}
                          </span>
                        )}
                        <div className="cg-msg-body">
                          {!m.me && <span className="cg-msg-name">{m.name}</span>}
                          <div className="cg-bubble">
                            {m.original !== undefined && (
                              <>
                                <p className="cg-text">{m.me ? m.original : (showOriginal[m.id] ? m.original : (translationFor(m) || m.translated || m.original))}</p>
                                {!m.me ? (
                                  <>
                                    <button className="cg-orig-btn" onClick={() => setShowOriginal((s) => ({ ...s, [m.id]: !s[m.id] }))}>
                                      <Languages size={10} /> {showOriginal[m.id] ? `View translation (${pref?.myRead})` : `View original (${detectLang(m.original)})`}
                                    </button>
                                    {pref?.enabled && (
                                      <span className="cg-tr-tag"><Languages size={9} /> {detectLang(m.original)} (auto) → {pref.myRead}</span>
                                    )}
                                  </>
                                ) : (
                                  <span className="cg-tr-tag"><Languages size={9} /> {pref?.myType} → Auto (their language)</span>
                                )}
                              </>
                            )}
                            {m.text && <p className="cg-text">{m.text}</p>}
                            {m.me && m.text && pref?.enabled && (
                              <span className="cg-tr-tag"><Languages size={9} /> {pref.myType} → Auto (their language)</span>
                            )}
                            {m.image && <img className="cg-img" src={m.image} alt={m.name || 'attachment'} />}
                            {m.voice && (
                              <div className="cg-voice">
                                <button className="cg-play" onClick={() => setPlayingId(playingId === m.id ? null : m.id)}>
                                  {playingId === m.id ? <Pause size={14} /> : <Play size={14} />}
                                </button>
                                <div className={`cg-wave ${playingId === m.id ? 'on' : ''}`}>
                                  {[...Array(16)].map((_, i) => <span key={i} style={{ animationDelay: `${i * 0.07}s` }} />)}
                                </div>
                                <span className="cg-dur">{fmt(m.secs || 0)}</span>
                              </div>
                            )}
                            {m.voice && m.transcript && <p className="cg-transcript-text">📝 {m.transcript}</p>}
                            {m.doc && (
                              <div className="cg-doc">
                                <span className="cg-doc-ic"><FileText size={16} /></span>
                                <span className="cg-doc-info"><strong>{m.doc.name}</strong><small>{m.doc.size}</small></span>
                                <span className="cg-doc-tag">FILE</span>
                              </div>
                            )}
                            <span className="cg-meta">{m.time} {m.me && <CheckCheck size={11} />}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                    {typing && (
                      <div className="cg-typing">
                        <span className="cg-typing-av"><Users size={12} /></span>
                        <span className="cg-typing-txt">someone is typing</span>
                        <span className="cg-typing-dots"><i /><i /><i /></span>
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="cg-compose-area">
                {attachment && (
                  <div className="cg-attach">
                    {attachment.image ? <img src={attachment.image} alt="preview" /> : <FileText size={15} />}
                    <span>{attachment.name || attachment.doc?.name}</span>
                    <button onClick={() => setAttachment(null)}><X size={12} /></button>
                  </div>
                )}
                {emojiOpen && (
                  <div className="cg-emoji-pop">
                    {EMOJIS.map((em) => <button key={em} onClick={() => insertEmoji(em)}>{em}</button>)}
                  </div>
                )}
                {recording ? (
                  <div className="cg-rec">
                    <span className="cg-rec-dot" />
                    <span className="cg-rec-time">{fmt(recSecs)}</span>
                    <span className="cg-rec-txt">Recording… transcript ke saath jayega</span>
                    <button className="cg-rec-stop" onClick={stopRecording}><Square size={13} /> Send</button>
                    <button className="cg-rec-cancel" onClick={() => { setRecording(false); setRecSecs(0) }}><X size={14} /></button>
                  </div>
                ) : (
                  <div className="cg-compose">
                    <button className={`cg-cbtn ${emojiOpen ? 'on' : ''}`} onClick={() => setEmojiOpen((v) => !v)} title="Emoji"><Smile size={19} /></button>
                    <button className="cg-cbtn" onClick={() => fileRef.current?.click()} title="Attach image / file"><Paperclip size={19} /></button>
                    <input type="file" hidden ref={fileRef} onChange={onFile} />
                    <input
                      className="cg-compose-input"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
                      placeholder={`Message ${active.name}...`}
                    />
                    <button className="cg-cbtn" onClick={() => setRecording(true)} title="Voice note"><Mic size={19} /></button>
                    <button className="cg-send" onClick={send} disabled={!draft.trim() && !attachment} title="Send"><Send size={16} /></button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="cg-no-group">
              <span className="cg-no-ic">💬</span>
              <h2>Select a group</h2>
              <p>Choose a group from the left or create a new multilingual group.</p>
              <button onClick={() => openCreate('create')}><Plus size={15} /> Create group</button>
            </div>
          )}
        </main>
      </div>

      {/* ── member profile modal ── */}
      {profileMember && (
        <div className="cg-modal-back" onClick={closeMemberProfile}>
          <div
            className="cg-modal cg-profile-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={`${profileMember.name} profile`}
          >
            <div className="cg-profile-banner" style={{ background: profileMember.gradient }}>
              <span className="cg-profile-banner-orb" />
              <button className="cg-modal-x cg-profile-x" onClick={closeMemberProfile} aria-label="Close profile">
                <X size={17} />
              </button>
            </div>

            <div className="cg-profile-body">
              <span className="cg-profile-avatar" style={{ background: profileMember.gradient }}>
                {profileMember.me && meAvatar ? <img src={meAvatar} alt={profileMember.name} /> : initials(profileMember.name)}
              </span>

              <h3 className="cg-profile-name">{profileMember.name}</h3>
              <p className="cg-profile-sub">{usernameFor(profileMember.name)} · {profileMember.lang} speaker</p>

              <div className="cg-profile-badges">
                <span className={`cg-profile-chip ${profileMember.inVoice ? 'green' : ''}`}>
                  {profileMember.inVoice ? <Volume2 size={12} /> : <Headphones size={12} />}
                  {profileMember.inVoice ? 'In voice' : 'Not in voice'}
                </span>
                <span className="cg-profile-chip"><Languages size={12} /> {profileMember.lang}</span>
                <span className="cg-profile-chip"><Users size={12} /> {active?.name || 'Group'}</span>
              </div>

              <div className="cg-profile-rows">
                <div className="cg-profile-row"><span>Username</span><strong>{usernameFor(profileMember.name)}</strong></div>
                <div className="cg-profile-row"><span>Role</span><strong>Member</strong></div>
                <div className="cg-profile-row"><span>Group</span><strong>{active?.code}</strong></div>
                <div className="cg-profile-row"><span>Status</span><strong>{profileMember.inVoice ? 'In voice channel' : 'In member list'}</strong></div>
              </div>

              {active?.admin !== false ? (
                <>
                  <div className="cg-profile-actions">
                    <button
                      className={`cg-profile-remove ${removeArm ? 'arm' : ''}`}
                      onClick={removeMember}
                    >
                      <Trash2 size={14} /> {removeArm ? 'Confirm remove?' : 'Remove from group'}
                    </button>
                  </div>

                  <p className={`cg-profile-hint ${removeArm ? 'warn' : ''}`}>
                    {removeArm
                      ? `Click “Confirm remove?” again to remove ${profileMember.name} from the group, member list, and voice.`
                      : `${profileMember.name} is in the ${active?.name || 'group'} member list. Removing will delete them from this group.`}
                  </p>
                </>
              ) : (
                <p className="cg-profile-hint">
                  <Lock size={11} /> Only the group admin can remove members.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── create / join group modal ── */}
      {createOpen && (
        <div className="cg-modal-back" onClick={() => setCreateOpen(false)}>
          <div className="cg-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cg-modal-head">
              <div className="cg-modal-tt">
                <span className="cg-modal-ic"><Users size={18} /></span>
                <div>
                  <h3>New group</h3>
                  <p>Create a Discord-style multilingual group</p>
                </div>
              </div>
              <button className="cg-modal-x" onClick={() => setCreateOpen(false)}><X size={17} /></button>
            </div>

            <div className="cg-tabs">
              <button className={createTab === 'create' ? 'on' : ''} onClick={() => setCreateTab('create')}><Plus size={14} /> Create group</button>
              <button className={createTab === 'join' ? 'on' : ''} onClick={() => setCreateTab('join')}><Link2 size={14} /> Join group</button>
            </div>

            {createTab === 'create' ? (
              <div className="cg-modal-body">
                <label className="cg-f-label">Group icon</label>
                <div className="cg-icon-upload">
                  <button type="button" className="cg-icon-pick" onClick={() => newIconRef.current?.click()}>
                    <ImageIcon size={14} /> {newImage ? 'Change image' : 'Upload image'}
                  </button>
                  {newImage && (
                    <>
                      <span className="cg-icon-thumb"><img src={newImage} alt="Group" /></span>
                      <button type="button" className="cg-icon-clear" onClick={() => setNewImage('')}>
                        <X size={12} /> Remove
                      </button>
                    </>
                  )}
                  <input type="file" accept="image/*" hidden ref={newIconRef} onChange={onNewIcon} />
                  <small className="cg-icon-hint">A square image works best — it is cropped automatically</small>
                </div>

                <label className="cg-f-label">Group name</label>
                <input className="cg-f-input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Karachi Designers" maxLength={32} autoFocus />

                <label className="cg-f-label">Add members <span>(optional)</span></label>
                <div className="cg-f-addrow">
                  <input
                    value={memberInput}
                    onChange={(e) => setMemberInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addNewMember() } }}
                    placeholder="Enter a username (e.g. Aarav Sharma)"
                  />
                  <button onClick={addNewMember}><UserPlus size={14} /> Add</button>
                </div>
                {newMembers.length > 0 && (
                  <div className="cg-chips">
                    {newMembers.map((m) => (
                      <span className="cg-chip" key={m.name}>
                        {m.name}
                        <button onClick={() => setNewMembers((prev) => prev.filter((x) => x.name !== m.name))}><X size={11} /></button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="cg-modal-actions">
                  <button className="cg-btn ghost" onClick={() => setCreateOpen(false)}>Cancel</button>
                  <button className="cg-btn primary" onClick={createGroup}><Plus size={15} /> Create group</button>
                </div>
              </div>
            ) : (
              <div className="cg-modal-body">
                <div className="cg-join-hero"><Link2 size={22} /></div>
                <p className="cg-join-hint">Paste the group invite code — just like a Discord invite.</p>
                <label className="cg-f-label">Invite code / link</label>
                <input
                  className="cg-f-input"
                  value={joinCode}
                  onChange={(e) => { setJoinCode(e.target.value); setJoinError('') }}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); joinGroup() } }}
                  placeholder="VC-GRP-4821 ya https://voiceconverter.app/group/..."
                  autoFocus
                />
                {joinError && <p className="cg-error">{joinError}</p>}
                <div className="cg-join-tip"><Users size={13} /> The invite code is in the group sidebar.</div>
                <div className="cg-modal-actions">
                  <button className="cg-btn ghost" onClick={() => setCreateOpen(false)}>Cancel</button>
                  <button className="cg-btn primary" onClick={joinGroup}><ArrowRight size={15} /> Join group</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── group settings modal (sirf admin) ── */}
      {settingsOpen && active && active.admin !== false && (
        <div className="cg-modal-back" onClick={() => setSettingsOpen(false)}>
          <div className="cg-modal" onClick={(e) => e.stopPropagation()}>
            <div className="cg-modal-head">
              <div className="cg-modal-tt">
                <span className="cg-modal-ic"><Settings size={18} /></span>
                <div>
                  <h3>Group settings</h3>
                  <p>{active.code}</p>
                </div>
              </div>
              <button className="cg-modal-x" onClick={() => setSettingsOpen(false)}><X size={17} /></button>
            </div>

            <div className="cg-modal-body">
              <div className="cg-preview">
                <span className="cg-preview-ic" style={settingsImage ? {} : { background: GRADS[active.id % GRADS.length] }}>
                  {settingsImage ? <img className="cg-icon-img" src={settingsImage} alt="Group" /> : (active.emoji || DEFAULT_GROUP_EMOJI)}
                </span>
                <div className="cg-preview-info">
                  <strong>{settingsName || active.name}</strong>
                  <span>{settingsMembers.length + 1} members</span>
                </div>
                <span className="cg-preview-code">Admin</span>
              </div>

              <label className="cg-f-label">Group icon</label>
              <div className="cg-icon-upload">
                <button type="button" className="cg-icon-pick" onClick={() => settingsIconRef.current?.click()}>
                  <ImageIcon size={14} /> {settingsImage ? 'Change image' : 'Upload image'}
                </button>
                {settingsImage && (
                  <>
                    <span className="cg-icon-thumb"><img src={settingsImage} alt="Group" /></span>
                    <button type="button" className="cg-icon-clear" onClick={() => setSettingsImage('')}>
                      <X size={12} /> Remove
                    </button>
                  </>
                )}
                <input type="file" accept="image/*" hidden ref={settingsIconRef} onChange={onSettingsIcon} />
                <small className="cg-icon-hint">A square image works best — it is cropped automatically</small>
              </div>

              <label className="cg-f-label">Group name</label>
              <input className="cg-f-input" value={settingsName} onChange={(e) => setSettingsName(e.target.value)} maxLength={32} />

              <label className="cg-f-label">Members</label>
              <div className="cg-f-addrow">
                <input
                  value={settingsMemberInput}
                  onChange={(e) => setSettingsMemberInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSettingsMember() } }}
                  placeholder="Add a username..."
                />
                <button onClick={addSettingsMember}><UserPlus size={14} /> Add</button>
              </div>
              <div className="cg-smembers">
                <div className="cg-smember">
                  <span className="cg-avatar" style={{ background: 'linear-gradient(135deg,#00a884,#22d3ee)' }}>{meAvatar ? <img src={meAvatar} alt={meName} /> : initials(meName)}</span>
                  <span className="cg-smember-nm">You <small>admin</small></span>
                  <Crown size={12} className="cg-crown" />
                </div>
                {settingsMembers.map((m, i) => (
                  <div className="cg-smember" key={`${m.name}-${i}`}>
                    <span className="cg-avatar" style={{ background: GRADS[(i + 1) % GRADS.length] }}>{initials(m.name)}</span>
                    <span className="cg-smember-nm">{m.name} <small>{m.lang}</small></span>
                    <button className="cg-smember-x" onClick={() => setSettingsMembers((prev) => prev.filter((x) => x.name !== m.name))} title="Remove"><X size={12} /></button>
                  </div>
                ))}
                {settingsMembers.length === 0 && <p className="cg-smember-empty">No members yet — add a username.</p>}
              </div>

              <div className="cg-invite-box">
                <div className="cg-invite-box-top"><Link2 size={12} /> Invite link</div>
                <code>{inviteLink}</code>
                <button onClick={copyInvite}><Copy size={12} /> Copy</button>
              </div>

              <div className="cg-danger">
                <div>
                  <strong>Delete group</strong>
                  <span>All messages will be removed permanently.</span>
                </div>
                <button className={deleteArm ? 'arm' : ''} onClick={deleteGroup}>
                  <Trash2 size={13} /> {deleteArm ? 'Confirm delete?' : 'Delete'}
                </button>
              </div>

              <div className="cg-modal-actions">
                <button className="cg-btn ghost" onClick={() => setSettingsOpen(false)}>Cancel</button>
                <button className="cg-btn primary" onClick={saveSettings}><Check size={15} /> Save changes</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="cg-toast"><Check size={13} /> {toast}</div>}
    </div>
  )
}

