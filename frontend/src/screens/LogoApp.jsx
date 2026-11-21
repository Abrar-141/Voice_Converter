import { useEffect, useState } from 'react'
import { io } from 'socket.io-client'
import apiClient from '../api/client'
import logo from '../services/pictures/Logo_App.png.jpg'
import '../css/LogoApp.css'
import HomeScreen from './HomeScreen'
import AuthModal from '../components/auth/AuthModal'
import AppNav from '../components/AppNav'
import Home2 from '../components/Home2'
import CallPage from '../components/CallPage'
import MeetingPage from '../components/MeetingPage'
import ChatPage from '../components/ChatPage'
import StudioPage from '../components/StudioPage'
import LiveTranslatePage from '../components/LiveTranslatePage'
import SettingsPage from '../components/SettingsPage'

const socket = io(import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000')

/* every page after login shares the same navbar (AppNav) */
const APP_PAGES = ['home2', 'meeting', 'call', 'chat', 'studio', 'live', 'settings']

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
  const [authTab, setAuthTab] = useState('signup')
  const [user, setUser] = useState(readStoredUser)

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

  const openAuth = (tab) => { setAuthTab(tab); setPage('auth') }
  const goHome = () => setPage('home2')
  const logout = () => {
    localStorage.removeItem('vc_token')
    localStorage.removeItem('vc_user')
    localStorage.removeItem('vc_page')
    setUser(null)
    setPage('next') /* logout → home screen (landing) */
  }

  if (page === 'next') return <HomeScreen onSignIn={() => openAuth('login')} onSignUp={() => openAuth('signup')} />
  if (page === 'auth') return <AuthModal onBack={() => setPage('next')} onAuthed={(u) => { setUser(u || readStoredUser()); setPage('home2') }} defaultTab={authTab} />

  if (APP_PAGES.includes(page)) {
    return (
      <div className="app-shell">
        <AppNav current={page} user={user} onNavigate={setPage} onLogout={logout} />

        <div className="app-shell-body">
          {page === 'home2' && (
            <Home2
              onOpenCall={() => setPage('call')}
              onOpenMeeting={() => setPage('meeting')}
              onOpenChat={() => setPage('chat')}
              onOpenStudio={() => setPage('studio')}
            />
          )}
          {page === 'meeting' && <MeetingPage onBack={goHome} initialRoomId={deepRoom} />}
          {page === 'call' && <CallPage />}
          {page === 'chat' && <ChatPage onBack={goHome} onOpenSettings={() => setPage('settings')} />}
          {page === 'studio' && <StudioPage onBack={goHome} />}
          {page === 'live' && <LiveTranslatePage onBack={goHome} />}
          {page === 'settings' && <SettingsPage onBack={goHome} onLogout={logout} />}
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
