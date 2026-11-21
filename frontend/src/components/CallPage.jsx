import { useEffect, useRef, useState } from 'react'
import {
  Search, Phone, Video, MoreVertical, Send, Paperclip, Smile, Mic, Square,
  Play, Pause, Check, CheckCheck, ArrowLeft, X, Languages, MessageSquare,
  Sparkles, Globe2, MicOff, Volume2, PhoneOff, Camera, CameraOff,
  Trash2, FileText, BellOff, PhoneIncoming, PhoneOutgoing, PhoneMissed,
  Plus, SlidersHorizontal, Users, UserPlus, Copy, Share2, Pencil,
} from 'lucide-react'
import '../css/CallPage.css'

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
  { original: 'ठीक है, मैं देखता हूँ।', translated: 'Theek hai, main dekhta hoon.' },
  { original: 'Perfect 👍', translated: 'Perfect 👍' },
  { original: 'Thoda wait karo, abhi batata hoon.', translated: 'Thoda wait karo, abhi batata hoon.' },
]

const EMOJIS = ['😀', '😂', '❤️', '👍', '🙏', '🎉', '😍', '😎', '🔥', '🎧', '🌍', '✅']
const CAPTIONS = [
  { who: 'them', text: 'Hey! How are you doing today?' },
  { who: 'you', text: 'Main theek hoon, tum sunao?' },
  { who: 'them', text: 'I am great — ready for tonight’s plan?' },
  { who: 'you', text: 'Haan bilkul, bas pahunchta hoon.' },
  { who: 'them', text: 'Perfect, see you in twenty minutes!' },
]

const CALL_LOG_SEED = []

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
const initials = (name) => name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()

/* per-chat translation setup — main type / unhe milega / wo type / mujhe milega */
const makePrefs = (contact) => ({
  myType: 'Urdu',
  theirRead: 'English',
  theirType: contact.speaks,
  myRead: 'Urdu',
  enabled: true,
})

const LANG_COLORS = {
  English: '#53bdeb', Urdu: '#10b981', Hindi: '#f97316', Spanish: '#f59e0b', French: '#8b5cf6',
  Arabic: '#22c55e', Japanese: '#ec4899', German: '#a78bfa', Chinese: '#ef4444',
  Portuguese: '#84cc16', Russian: '#06b6d4', Turkish: '#a855f7', Korean: '#6366f1', Italian: '#eab308',
}
const langColor = (l) => LANG_COLORS[l] || '#00a884'

/* ── WhatsApp-style private chat + Voice Converter calling ── */
export default function CallPage() {
  const [tab, setTab] = useState('chats')
  const [query, setQuery] = useState('')
  const [contacts, setContacts] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [chats, setChats] = useState({})
  const [draft, setDraft] = useState('')
  const [showOriginal, setShowOriginal] = useState({})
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
  const [nameModalOpen, setNameModalOpen] = useState(false)
  const [nameDraft, setNameDraft] = useState('')
  const [requests, setRequests] = useState([])
  const [deleteTarget, setDeleteTarget] = useState(null)
  const fileRef = useRef(null)
  const listRef = useRef(null)
  const replyTimer = useRef(null)

  /* call state */
  const [stage, setStage] = useState('chat') /* chat | lock | live */
  const [callContact, setCallContact] = useState(null)
  const [callMode, setCallMode] = useState('voice')
  const [speakLang, setSpeakLang] = useState('Hindi')
  const [listenLang, setListenLang] = useState('English')
  const [muted, setMuted] = useState(false)
  const [speakerOn, setSpeakerOn] = useState(true)
  const [camOn, setCamOn] = useState(false)
  const [aiMix, setAiMix] = useState(70)
  const [seconds, setSeconds] = useState(0)
  const [captions, setCaptions] = useState([])
  const capIdx = useRef(0)
  const camStreamRef = useRef(null)
  const videoRef = useRef(null)

  const active = contacts.find((c) => c.id === activeId) || null
  const messages = active ? (chats[active.id] || []) : []
  const filteredContacts = contacts.filter((c) => `${c.name} ${c.speaks}`.toLowerCase().includes(query.trim().toLowerCase()))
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

  /* pehli baar page enter pe username setup kholo */
  useEffect(() => {
    if (!username) {
      setNameModalOpen(true)
      setNameDraft('')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
    const isImg = f.type.startsWith('image/')
    setAttachment({
      kind: isImg ? 'image' : 'doc',
      name: f.name,
      size: f.size > 1e6 ? `${(f.size / 1e6).toFixed(1)} MB` : `${Math.round(f.size / 1024)} KB`,
      url: isImg ? URL.createObjectURL(f) : null,
    })
  }

  const stopRecording = () => {
    if (recSecs < 1) { setRecording(false); setRecSecs(0); return }
    const secs = recSecs
    setRecording(false)
    setRecSecs(0)
    push(active.id, { id: Date.now(), me: true, voice: true, secs, transcript: 'Voice note', time: now(), read: true })
    setContacts((prev) => prev.map((c) => (c.id === active.id ? { ...c, last: '🎙️ Voice note', time: now() } : c)))
    setTyping(true)
    replyTimer.current = setTimeout(() => {
      push(active.id, { id: Date.now() + 1, me: false, original: 'ठीक है, सुन लिया।', translated: 'Theek hai, sun liya.', time: now() })
      setTyping(false)
    }, 1300)
  }

  const insertEmoji = (e) => { setDraft((d) => d + e); setEmojiOpen(false) }

  const clearChat = () => {
    setChats((prev) => ({ ...prev, [active.id]: [] }))
    setMenuOpen(false)
    showToast('Chat cleared')
  }

  const confirmDelete = () => {
    const target = deleteTarget
    if (!target) return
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
    setDeleteTarget(null)
    showToast(`${target.name} deleted`)
  }

  /* ── Discord-style add friend / requests ── */
  const openAdd = () => {
    setFriendStatus('')
    setNewChatOpen(true)
  }

  const addFriendAsContact = (name, bg) => {
    if (contacts.some((c) => c.name.toLowerCase() === name.toLowerCase())) return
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
    if (!raw) { setFriendStatus('Username likho'); return }
    const name = raw.replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    const req = { id: Date.now(), name, username: raw, direction: 'out', bg: GRADS[Date.now() % GRADS.length] }
    setRequests((prev) => [req, ...prev])
    if (rawOverride === undefined) setFriendInput('')
    setFriendStatus(`Friend request sent to @${raw}`)

    setTimeout(() => {
      setRequests((prev) => prev.filter((r) => r.id !== req.id))
      addFriendAsContact(name, req.bg)
      setFriendStatus(`@${raw} accepted your friend request ✅`)
    }, 2600)
  }

  const saveUsername = () => {
    const clean = nameDraft.trim().replace(/^@/, '').replace(/[^a-zA-Z0-9._-]/g, '').toLowerCase()
    if (clean.length < 3) { showToast('Username kam se kam 3 characters ka ho'); return }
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
    if (!uname) { setFriendStatus('Link ya username paste karo'); return }
    sendFriendRequest(uname)
    setLinkInput('')
  }

  const acceptRequest = (r) => {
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
    if (!navigator.mediaDevices?.getUserMedia) { showToast('Camera support nahi hai'); return false }
    try {
      camStreamRef.current = await navigator.mediaDevices.getUserMedia({ video: true })
      return true
    } catch {
      showToast('Camera permission nahi mili — voice call chalegi')
      return false
    }
  }

  const stopCamera = () => {
    camStreamRef.current?.getTracks().forEach((t) => t.stop())
    camStreamRef.current = null
    setCamOn(false)
  }

  const openCall = (mode, person = active) => {
    if (!person) { showToast('Pehle koi friend add karo'); return }
    setCallContact(person)
    setCallMode(mode)
    setSpeakLang('Hindi')
    setListenLang(person.speaks)
    setMuted(false)
    setSpeakerOn(true)
    setAiMix(70)
    setStage('lock')
  }

  const startCall = async () => {
    setSeconds(0)
    setCaptions([])
    capIdx.current = 0
    setStage('live')
    if (callMode === 'video') {
      const ok = await ensureCamera()
      setCamOn(ok)
    } else setCamOn(false)
  }

  const endCall = () => {
    const entry = {
      id: Date.now(), name: callContact.name, mode: callMode, type: 'outgoing',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      duration: fmt(seconds),
    }
    setLogs((prev) => [entry, ...prev])
    stopCamera()
    setStage('chat')
    showToast(`Call ended · ${fmt(seconds)}`)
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
                    <span className="call-item-name">{c.name}</span>
                    <span className="call-item-time">{c.time}</span>
                  </span>
                  <span className="call-item-sub">
                    <span className="call-item-last">{c.last}</span>
                    {c.unread > 0 && <span className="call-unread">{c.unread}</span>}
                  </span>
                </span>
                <button
                  className="call-item-del"
                  title="Delete chat"
                  onClick={(e) => { e.stopPropagation(); setDeleteTarget(c) }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            {filteredContacts.length === 0 && (
              <div className="call-list-empty">
                <span className="call-list-empty-icon"><Users size={22} /></span>
                <p>{contacts.length === 0 ? 'Abhi koi friend nahi — ＋ button se add karo.' : 'Koi contact nahi mila'}</p>
              </div>
            )}
          </div>
        ) : (
          <div className="call-list">
            {logs.map((l) => (
              <div key={l.id} className="call-item call-log-item">
                <span className={`call-log-icon ${l.type}`}>
                  {l.type === 'missed' ? <PhoneMissed size={16} /> : l.type === 'incoming' ? <PhoneIncoming size={16} /> : <PhoneOutgoing size={16} />}
                </span>
                <span className="call-item-main">
                  <span className="call-item-top">
                    <span className="call-item-name">{l.name}</span>
                    <span className="call-item-time">{l.time}</span>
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
                    onClick={() => openCall('voice', contacts.find((c) => c.name === l.name) || active)}
                  ><Phone size={15} /></button>
                  <button
                    className="call-icon-btn" title="Video call"
                    onClick={() => openCall('video', contacts.find((c) => c.name === l.name) || active)}
                  ><Video size={15} /></button>
                </span>
              </div>
            ))}
            {logs.length === 0 && <p className="call-empty">Abhi koi call nahi</p>}
          </div>
        )}
      </aside>

      {/* ── private chat ── */}
      <section className={`call-chat ${mobileChat ? 'show-mobile' : ''}`}>
        {!active ? (
          <div className="call-empty-chat">
            <span className="call-empty-chat-icon"><MessageSquare size={28} /></span>
            <h3>Abhi koi chat nahi</h3>
            <p>＋ button se naya friend add karo — username ya invite link se.</p>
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
            <span className="call-chat-name">{active.name}</span>
            <span className="call-chat-sub">{active.online ? 'online' : 'offline'} · speaks {active.speaks}</span>
          </div>
          <div className="call-chat-actions">
            <button className="call-icon-btn" title="Search in chat" onClick={() => { setChatSearchOpen((v) => !v); setChatSearch('') }}><Search size={18} /></button>
            <button className="call-icon-btn" title="Voice call" onClick={() => openCall('voice')}><Phone size={18} /></button>
            <button className="call-icon-btn" title="Video call" onClick={() => openCall('video')}><Video size={18} /></button>
            <button className="call-icon-btn" title="More" onClick={() => setMenuOpen((v) => !v)}><MoreVertical size={18} /></button>
          </div>

          {menuOpen && (
            <>
              <div className="call-menu-backdrop" onClick={() => setMenuOpen(false)} />
              <div className="call-chat-menu">
                <button onClick={clearChat}><Trash2 size={15} /> Clear chat</button>
                <button onClick={() => { setMenuOpen(false); showToast('Notifications muted') }}><BellOff size={15} /> Mute notifications</button>
                <button onClick={() => { setMenuOpen(false); showToast(`Translating to ${active.speaks}`) }}><Languages size={15} /> Translation: {active.speaks}</button>
              </div>
            </>
          )}
        </header>

        {/* translation setup — chat ke start me */}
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
              <span className="call-tr-k">Aap likhenge</span>
              <span className="call-tr-pill" style={{ '--lc': langColor(pref.myType) }}>{pref.myType}</span>
              <span className="call-tr-arrow">→</span>
              <span className="call-tr-k">Unhe milega</span>
              <span className="call-tr-pill" style={{ '--lc': langColor(pref.theirRead) }}>{pref.theirRead}</span>
            </div>

            <div className="call-tr-flow">
              <span className="call-tr-ico them"><Languages size={12} /></span>
              <span className="call-tr-k">Wo likhenge</span>
              <span className="call-tr-pill" style={{ '--lc': langColor(pref.theirType) }}>{pref.theirType}</span>
              <span className="call-tr-arrow">→</span>
              <span className="call-tr-k">Aapko milega</span>
              <span className="call-tr-pill" style={{ '--lc': langColor(pref.myRead) }}>{pref.myRead}</span>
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

          {visibleMessages.map((m) => m.system ? (
            <div key={m.id} className="call-system">{m.text}</div>
          ) : (
            <div key={m.id} className={`call-msg ${m.me ? 'me' : 'them'}`}>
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
                    {pref.enabled ? (showOriginal[m.id] ? m.original : (m.translated || m.original)) : m.original}
                  </p>
                  {pref.enabled && (
                    <button
                      className="call-msg-toggle"
                      onClick={() => setShowOriginal((s) => ({ ...s, [m.id]: !s[m.id] }))}
                    >
                      <Languages size={11} />
                      {showOriginal[m.id] ? `Show translated (${pref.myRead})` : `Show original (${pref.theirType})`}
                    </button>
                  )}
                </>
              )}

              <span className="call-msg-meta">
                {m.me && pref.enabled && (
                  <span className="call-msg-tag"><Sparkles size={9} /> {pref.myType} → {pref.theirRead}</span>
                )}
                {!m.me && pref.enabled && m.original !== undefined && (
                  <span className="call-msg-tag"><Languages size={9} /> {pref.theirType} → {pref.myRead}</span>
                )}
                {m.time}
                {m.me && (m.read ? <CheckCheck size={13} className="call-ticks" /> : <Check size={13} />)}
              </span>
            </div>
          ))}

          {typing && (
            <div className="call-msg them call-typing">
              <span className="call-typing-dot" /><span className="call-typing-dot" /><span className="call-typing-dot" />
              <span className="call-typing-text">{active.name.split(' ')[0]} is typing…</span>
            </div>
          )}
        </div>

        {attachment && (
          <div className="call-attach">
            {attachment.kind === 'image' ? <img src={attachment.url} alt="" /> : <FileText size={16} />}
            <span>{attachment.name} · {attachment.size}</span>
            <button onClick={() => setAttachment(null)}><X size={13} /></button>
          </div>
        )}

        {recording && (
          <div className="call-recording">
            <span className="call-rec-dot" /> Recording… {fmt(recSecs)}
            <button onClick={stopRecording}><Square size={13} /> Send voice note</button>
          </div>
        )}

        <div className="call-composer">
          <div className="call-emoji-wrap">
            <button className="call-icon-btn" onClick={() => setEmojiOpen((v) => !v)} title="Emoji"><Smile size={20} /></button>
            {emojiOpen && (
              <div className="call-emoji-pop">
                {EMOJIS.map((e) => <button key={e} onClick={() => insertEmoji(e)}>{e}</button>)}
              </div>
            )}
          </div>

          <button className="call-icon-btn" onClick={() => fileRef.current?.click()} title="Attach file"><Paperclip size={19} /></button>
          <input type="file" ref={fileRef} hidden onChange={onFile} />

          <input
            className="call-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
            placeholder={`Message ${active.name.split(' ')[0]} (auto-translated)...`}
          />

          {draft.trim() || attachment ? (
            <button className="call-send" onClick={send} title="Send"><Send size={18} /></button>
          ) : (
            <button
              className={`call-icon-btn call-mic ${recording ? 'rec' : ''}`}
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
                <p>{active ? active.name : 'Chat'} ke saath is chat ki settings</p>
              </div>
              <button className="call-icon-btn" onClick={() => setTransModalOpen(false)}><X size={17} /></button>
            </div>

            <div className="call-lang-group">
              <span className="call-lang-group-title"><Mic size={12} /> Aapki message</span>
              <div className="call-lang-row">
                <label className="call-field">
                  <span>Aap likhenge</span>
                  <select value={pref.myType} onChange={(e) => setPref('myType', e.target.value)}>
                    {LANGS.map((l) => <option key={l}>{l}</option>)}
                  </select>
                </label>
                <span className="call-lang-arrow">→</span>
                <label className="call-field">
                  <span>Unhe milega</span>
                  <select value={pref.theirRead} onChange={(e) => setPref('theirRead', e.target.value)}>
                    {LANGS.map((l) => <option key={l}>{l}</option>)}
                  </select>
                </label>
              </div>
            </div>

            <div className="call-lang-group">
              <span className="call-lang-group-title"><Languages size={12} /> Unki message</span>
              <div className="call-lang-row">
                <label className="call-field">
                  <span>Wo likhenge</span>
                  <select value={pref.theirType} onChange={(e) => setPref('theirType', e.target.value)}>
                    {LANGS.map((l) => <option key={l}>{l}</option>)}
                  </select>
                </label>
                <span className="call-lang-arrow">→</span>
                <label className="call-field">
                  <span>Aapko milega</span>
                  <select value={pref.myRead} onChange={(e) => setPref('myRead', e.target.value)}>
                    {LANGS.map((l) => <option key={l}>{l}</option>)}
                  </select>
                </label>
              </div>
            </div>

            <button className="call-start-btn" onClick={() => setTransModalOpen(false)}>
              <Check size={16} /> Done
            </button>
          </div>
        </div>
      )}

      {/* ── delete chat confirm ── */}
      {deleteTarget && (
        <div className="call-modal-backdrop" onClick={() => setDeleteTarget(null)}>
          <div className="call-modal call-delete-modal" onClick={(e) => e.stopPropagation()}>
            <div className="call-modal-head">
              <div className="call-modal-info">
                <h3>Delete chat?</h3>
                <p>{deleteTarget.name} ki chat aur contact remove ho jayegi.</p>
              </div>
            </div>
            <div className="call-delete-actions">
              <button className="call-del-cancel" onClick={() => setDeleteTarget(null)}>Cancel</button>
              <button className="call-del-confirm" onClick={confirmDelete}>Delete</button>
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
                <p>Ye naam aapke invite link aur friend requests me use hoga.</p>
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
              Aapka link: <code>https://voiceconverter.app/add/@{nameDraft || 'username'}</code>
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
                <p className="call-add-sub">Apna username set karo, link share karo ya kisi ka link/username paste karke add karo.</p>

                {/* your profile + invite link */}
                <div className="call-invite-card">
                  <div className="call-invite-top">
                    <span className="call-invite-avatar">{(username || '?').charAt(0).toUpperCase()}</span>
                    <div className="call-invite-info">
                      <span className="call-invite-name">@{username || 'username'}</span>
                      <span className="call-invite-sub">Ye aapka add-friend username hai</span>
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

                <div className="call-add-section">Pending requests · {requests.length}</div>
                {requests.length === 0 && <p className="call-add-empty">Koi pending request nahi</p>}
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
                <p>{callContact.speaks} me bolta hai · Voice Converter live dubbing</p>
              </div>
              <button className="call-icon-btn" onClick={() => setStage('chat')}><X size={17} /></button>
            </div>

            <div className="call-lang-row">
              <label className="call-field">
                <span>Aap bolenge</span>
                <select value={speakLang} onChange={(e) => setSpeakLang(e.target.value)}>
                  {LANGS.map((l) => <option key={l}>{l}</option>)}
                </select>
              </label>
              <span className="call-lang-arrow">→</span>
              <label className="call-field">
                <span>Aap sunenge</span>
                <select value={listenLang} onChange={(e) => setListenLang(e.target.value)}>
                  {LANGS.map((l) => <option key={l}>{l}</option>)}
                </select>
              </label>
            </div>

            <p className="call-modal-note">
              Aapki awaaz {speakLang} → {callContact.speaks} · Unki awaaz {callContact.speaks} → {listenLang}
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

      {toast && <div className="call-toast">{toast}</div>}
    </div>
  )
}







