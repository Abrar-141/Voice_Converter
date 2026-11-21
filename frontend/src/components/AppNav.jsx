import { useEffect, useState } from 'react'
import {
  LogOut, Moon, Sun, Settings, ChevronDown, Menu, X,
  LayoutDashboard, Video, Phone, MessageSquare, Mic, Sparkles, AudioLines,
} from 'lucide-react'
import logo from '../services/pictures/Logo_App.png.jpg'
import '../css/AppNav.css'

/* Shared navbar — shown on every page after login.
   `current` decides which link is highlighted. */
const LINKS = [
  { label: 'Dashboard', page: 'home2', icon: LayoutDashboard },
  { label: 'Meeting', page: 'meeting', icon: Video },
  { label: 'Call', page: 'call', icon: Phone },
  { label: 'Chat Group', page: 'chat', icon: MessageSquare },
  { label: 'Voice Studio', page: 'studio', icon: Mic },
  { label: 'Live Translation', page: 'live', icon: AudioLines },
  { label: 'Settings', page: 'settings', icon: Settings },
]

const readTheme = () => {
  try {
    const t = (JSON.parse(localStorage.getItem('vc_prefs')) || {}).theme
    if (t === 'dark' || t === 'light') return t
    if (t === 'system') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    }
  } catch { /* noop */ }
  return document.documentElement.getAttribute('data-mode') === 'light' ? 'light' : 'dark'
}

export default function AppNav({ current, user, onNavigate, onLogout }) {
  const [mode, setMode] = useState(readTheme)
  const [menuOpen, setMenuOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  /* apply the resolved theme to the document */
  useEffect(() => {
    document.documentElement.setAttribute('data-mode', mode)
  }, [mode])

  /* stay in sync when the Settings page changes the theme */
  useEffect(() => {
    const sync = () => setMode(readTheme())
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onScheme = () => {
      try {
        if ((JSON.parse(localStorage.getItem('vc_prefs')) || {}).theme === 'system') sync()
      } catch { /* noop */ }
    }
    window.addEventListener('vc-theme-change', sync)
    window.addEventListener('storage', sync)
    mq.addEventListener?.('change', onScheme)
    return () => {
      window.removeEventListener('vc-theme-change', sync)
      window.removeEventListener('storage', sync)
      mq.removeEventListener?.('change', onScheme)
    }
  }, [])

  const go = (page) => {
    setMenuOpen(false)
    setMobileOpen(false)
    if (onNavigate) onNavigate(page)
    window.scrollTo(0, 0)
  }

  const toggleTheme = () => {
    const next = mode === 'dark' ? 'light' : 'dark'
    setMode(next)
    try {
      const prefs = JSON.parse(localStorage.getItem('vc_prefs')) || {}
      localStorage.setItem('vc_prefs', JSON.stringify({ ...prefs, theme: next }))
    } catch { /* noop */ }
    window.dispatchEvent(new CustomEvent('vc-theme-change', { detail: { mode: next } }))
  }
  const initial = user?.name ? user.name.charAt(0).toUpperCase() : 'A'
  const firstName = user?.name?.trim().split(' ')[0] || 'Guest'
  const email = user?.email || 'user@voiceconverter.app'

  return (
    <nav className="app-nav" aria-label="Main navigation">
      <span className="app-nav-glow" />
      <div className="app-nav-inner">
        {/* brand → dashboard */}
        <button className="app-brand" onClick={() => go('home2')} title="Voice Converter">
          <img src={logo} alt="Voice Converter" className="app-brand-logo" />
        </button>

        {/* centered link dock */}
        <div className="app-nav-dock">
          {LINKS.map(({ label, page, icon: Icon }) => (
            <button
              key={page}
              className={`app-nav-link ${current === page ? 'active' : ''}`}
              onClick={() => go(page)}
              aria-current={current === page ? 'page' : undefined}
              title={label}
            >
              <Icon size={15} strokeWidth={2.1} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="app-nav-right">
          <button
            className={`app-theme-switch ${mode}`}
            onClick={toggleTheme}
            title={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label="Toggle theme"
          >
            <span className="app-theme-thumb" />
            <Sun size={12} />
            <Moon size={12} />
          </button>

          <div className="app-profile-wrap">
            <button
              className="app-profile-btn"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Profile menu"
              aria-expanded={menuOpen}
            >
              <span className="app-pfp">
                {user?.avatar ? <img src={user.avatar} alt={user?.name || 'me'} /> : initial}
              </span>
              <span className="app-profile-meta">
                <strong>{firstName}</strong>
                <small><i /> Online</small>
              </span>
              <ChevronDown
                size={14}
                className="app-profile-caret"
                style={{ transform: menuOpen ? 'rotate(180deg)' : 'none' }}
              />
            </button>


            {menuOpen && (
              <>
                <div className="app-menu-backdrop" onClick={() => setMenuOpen(false)} />
                <div className="app-menu">
                  <div className="app-menu-head">
                    <span className="app-pfp big">
                      {user?.avatar ? <img src={user.avatar} alt={user?.name || 'me'} /> : initial}
                    </span>
                    <div className="app-menu-id">
                      <span className="app-menu-name">{user?.name || 'Guest User'}</span>
                      <span className="app-menu-mail">{email}</span>
                    </div>
                    <span className="app-menu-badge"><i /> Online</span>
                  </div>

                  <span className="app-menu-label">Account</span>
                  <button className="app-menu-item" onClick={() => go('settings')}>
                    <span className="app-menu-ic"><Settings size={15} /></span>
                    <span className="app-menu-item-text">Settings & preferences<small>Profile, voice & privacy</small></span>
                  </button>
                  <button
                    className="app-menu-item danger"
                    onClick={() => { setMenuOpen(false); if (onLogout) onLogout() }}
                  >
                    <span className="app-menu-ic"><LogOut size={15} /></span>
                    <span className="app-menu-item-text">Logout<small>End this session</small></span>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* mobile burger */}
          <button
            className={`app-nav-burger ${mobileOpen ? 'open' : ''}`}
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </div>

      {/* mobile sheet */}
      {mobileOpen && (
        <>
          <button className="app-mobile-backdrop" onClick={() => setMobileOpen(false)} aria-label="Close menu" />
          <div className="app-mobile-sheet">
            <div className="app-mobile-user">
              <span className="app-pfp big">
                {user?.avatar ? <img src={user.avatar} alt={user?.name || 'me'} /> : initial}
              </span>
              <div className="app-mobile-id">
                <strong>{user?.name || 'Guest User'}</strong>
                <span>{email}</span>
              </div>
              <span className="app-mobile-status"><i /> Online</span>
            </div>

            <div className="app-mobile-links">
              {LINKS.map(({ label, page, icon: Icon }) => (
                <button
                  key={page}
                  className={`app-mobile-link ${current === page ? 'active' : ''}`}
                  onClick={() => go(page)}
                >
                  <span className="app-mobile-link-ic"><Icon size={16} /></span>
                  <span>{label}</span>
                  {current === page && <Sparkles size={12} className="app-mobile-spark" />}
                </button>
              ))}
            </div>

            <div className="app-mobile-foot">
              <button className="app-mobile-theme" onClick={toggleTheme}>
                <span>{mode === 'dark' ? <Moon size={15} /> : <Sun size={15} />} Appearance</span>
                <span className={`app-theme-switch small ${mode}`}>
                  <span className="app-theme-thumb" />
                  <Sun size={11} />
                  <Moon size={11} />
                </span>
              </button>
              <button className="app-mobile-settings" onClick={() => go('settings')}>
                <Settings size={15} /> Settings
              </button>
            </div>
          </div>
        </>
      )}
    </nav>
  )
}
