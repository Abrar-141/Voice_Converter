import { useEffect, useState } from 'react'
import { io } from 'socket.io-client'
import apiClient from '../api/client'
import { patchProfile } from '../api/profile'
import { NOTIFY_EVENT } from '../services/alerts'
import logo from '../services/pictures/Logo_App.png.jpg'
import '../css/LogoApp.css'
import HomeScreen from './HomeScreen'
import { LoginPage, SignupPage, ForgotPage, VerifyCodePage } from './AuthScreens'
import AppNav from '../components/AppNav'
import Home2 from '../components/Home2'
import CallPage from '../components/CallPage'
import MeetingPage from '../components/MeetingPage'
import ChatPage from '../components/ChatPage'
import StudioPage from '../components/StudioPage'
import LiveTranslatePage from '../components/LiveTranslatePage'
import SettingsPage from '../components/SettingsPage'
import PricingPage from '../components/PricingPage'

/* socket: dev mein alag backend (5000), production mein same origin */
const socket = io(import.meta.env.VITE_SOCKET_URL || (import.meta.env.DEV ? 'http://localhost:5000' : window.location.origin))

/* every page after login shares the same navbar (AppNav) */
const APP_PAGES = ['home2', 'meeting', 'call', 'chat', 'studio', 'live', 'pricing', 'settings']

const readStoredUser = () => {
  try {
    const user = JSON.parse(localStorage.getItem('vc_user') || 'null')
    const token = localStorage.getItem('vc_token')
    return user && token ? user : null
  } catch {
    return null
  }
}

/* invite links look like https://<host>/m/VC-MT-1234 — open that room straight away */
const readDeepLinkRoom = () => {
  try {
    const params = new URLSearchParams(window.location.search)
    const source = [
      window.location.pathname || '',
      params.get('room') || '',
      params.get('meeting') || '',
      (window.location.hash || '').replace(/^#/, ''),
    ].join(' ')
    const match = source.match(/VC-MT-(\d{4})/i)
    return match ? `VC-MT-${match[1]}` : ''
  } catch {
    return ''
  }
}

/* reload par wahi page wapas; pehli baar hi logo splash dikhta hai */
const readInitialPage = () => {
  if (readDeepLinkRoom()) return 'meeting'
  try {
    const stored = localStorage.getItem('vc_page')
    const user = readStoredUser()
    if (user) return APP_PAGES.includes(stored) ? stored : 'home2'
    if (stored) return 'next'
  } catch { /* noop */ }
  return 'logo'
}

export default function LogoApp() {
  const [page, setPage] = useState(readInitialPage)
  const [deepRoom] = useState(readDeepLinkRoom)
  const [user, setUser] = useState(readStoredUser)
  /* signup ke baad email-code page ke liye pending auth */
  const [pendingAuth, setPendingAuth] = useState(null)
  const [verifyEmail, setVerifyEmail] = useState('')
  const [verifyDev, setVerifyDev] = useState('')

  useEffect(() => {
    apiClient.get('/health').catch(() => {})
    socket.on('connect', () => console.log('Socket connected:', socket.id))
    return () => socket.disconnect()
  }, [])

  /* page yaad rakho — reload ke baad wahi page wapas mile */
  useEffect(() => {
    try {
      if (APP_PAGES.includes(page) || page === 'next') localStorage.setItem('vc_page', page)
    } catch { /* noop */ }
  }, [page])

  /* avatar/naam kisi bhi page par badle → nav + header turant update */
  useEffect(() => {
    const onProfile = (event) => {
      const detail = event?.detail
      if (!detail) return
      setUser((prev) => (prev ? { ...prev, ...detail } : prev))
    }
    window.addEventListener('vc:profile', onProfile)
    return () => window.removeEventListener('vc:profile', onProfile)
  }, [])

  /* app load par backend se fresh profile (avatar/naam) — localStorage purana ho to bhi
     navbar mein tasveer aa jati hai, Settings kholne ki zaroorat nahi */
  useEffect(() => {
    const token = (() => { try { return localStorage.getItem('vc_token') || '' } catch { return '' } })()
    if (!token || !user) return undefined
    let cancelled = false
    apiClient.get('/api/settings', { headers: { Authorization: `Bearer ${token}` } })
      .then(({ data }) => {
        const p = data?.profile
        if (cancelled || !p) return
        const next = {
          ...(user || {}),
          name: p.name || '',
          username: p.username || '',
          email: p.email || '',
          phone: p.phone || '',
          avatar: p.avatar || '',
        }
        /* localStorage + `vc:profile` event → nav, chat, call, meeting sab turant update */
        patchProfile(next)
        setUser(next)
      })
      .catch(() => { /* offline / expired token */ })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  /* in-app notifications (Settings → Appearance & Alerts ke toggles) */
  const [notices, setNotices] = useState([])
  useEffect(() => {
    const onNotify = (event) => {
      const detail = event?.detail || {}
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      setNotices((prev) => [...prev.slice(-3), { id, ...detail }])
      setTimeout(() => setNotices((prev) => prev.filter((n) => n.id !== id)), 5200)
    }
    window.addEventListener(NOTIFY_EVENT, onNotify)
    return () => window.removeEventListener(NOTIFY_EVENT, onNotify)
  }, [])

  const openAuth = (tab) => { setPage(tab === 'login' ? 'login' : 'signup') }
  const goHome = () => setPage('home2')
  const logout = () => {
    localStorage.removeItem('vc_token')
    localStorage.removeItem('vc_user')
    localStorage.removeItem('vc_page')
    setUser(null)
    setPage('next') /* logout → home screen (landing) */
  }

  if (page === 'next') return <HomeScreen onSignIn={() => openAuth('login')} onSignUp={() => openAuth('signup')} />

  if (page === 'login') {
    return (
      <LoginPage
        onBack={() => setPage('next')}
        onSignup={() => setPage('signup')}
        onForgot={() => setPage('forgot')}
        onAuthed={(u) => { setUser(u || readStoredUser()); setPage('home2') }}
      />
    )
  }

  if (page === 'signup') {
    return (
      <SignupPage
        onBack={() => setPage('next')}
        onLogin={() => setPage('login')}
        onPending={(p) => {
          setPendingAuth(p)
          setVerifyEmail(p.email)
          setVerifyDev(p.devCode || '')
          setPage('verify')
        }}
      />
    )
  }

  if (page === 'forgot') {
    return <ForgotPage onBack={() => setPage('login')} onLogin={() => setPage('login')} />
  }

  if (page === 'verify') {
    return (
      <VerifyCodePage
        email={verifyEmail}
        devCode={verifyDev}
        pending={pendingAuth}
        onBack={() => setPage('login')}
        onVerified={() => {
          if (pendingAuth) {
            localStorage.setItem('vc_token', pendingAuth.token)
            localStorage.setItem('vc_user', JSON.stringify(pendingAuth.user))
            localStorage.setItem('vc_last_email', pendingAuth.email || '')
            setUser(pendingAuth.user)
            setPendingAuth(null)
            setPage('home2')
          } else {
            setPage('login')
          }
        }}
      />
    )
  }

  if (APP_PAGES.includes(page)) {
    return (
      <div className="app-shell">
        <AppNav current={page} user={user} onNavigate={setPage} onLogout={logout} />

        {/* in-app notifications (naam / invite / credits / transcript) */}
        <div className="vc-toasts" aria-live="polite">
          {notices.map((n) => (
            <div key={n.id} className={`vc-toast ${n.kind || 'info'}`}>
              <span className="vc-toast-ic">
                {n.kind === 'credit' ? '⚠️' : n.kind === 'transcript' ? '📝' : n.kind === 'invite' ? '📩' : '🔔'}
              </span>
              <div className="vc-toast-body">
                <strong>{n.title}</strong>
                {n.body && <span>{n.body}</span>}
              </div>
            </div>
          ))}
        </div>

        <div className="app-shell-body">
          {page === 'home2' && (
            <Home2
              onOpenCall={() => setPage('call')}
              onOpenMeeting={() => setPage('meeting')}
              onOpenChat={() => setPage('chat')}
              onOpenStudio={() => setPage('studio')}
            />
          )}
          {page === 'meeting' && <MeetingPage onBack={goHome} initialRoomId={deepRoom} onOpenPricing={() => setPage('pricing')} />}
          {page === 'call' && <CallPage onOpenPricing={() => setPage('pricing')} />}
          {page === 'chat' && <ChatPage onOpenSettings={() => setPage('settings')} onOpenPricing={() => setPage('pricing')} />}
          {page === 'studio' && <StudioPage onBack={goHome} onOpenPricing={() => setPage('pricing')} />}
          {page === 'live' && <LiveTranslatePage onBack={goHome} />}
          {page === 'pricing' && <PricingPage onBack={goHome} onOpenSettings={() => setPage('settings')} />}
          {page === 'settings' && <SettingsPage onBack={goHome} onLogout={logout} onOpenPricing={() => setPage('pricing')} />}
        </div>
      </div>
    )
  }

  return (
    <div className="logo-page">

      <div className="logo-glow-wrapper" onClick={() => setPage('next')}>
        <div className="logo-glow" />
        <div className="logo-circle">
          <img src={logo} alt="Voice Converter Logo" />
        </div>
      </div>

      <div className="logo-text">
        <h1 className="logo-title">
          Voice<span> Converter</span>
        </h1>
        <p className="logo-subtitle">AI Voice Translation</p>
      </div>

    </div>
  )
}
