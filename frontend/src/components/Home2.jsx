import { useEffect, useState } from 'react'
import { Languages } from 'lucide-react'
import logo from '../services/pictures/Logo_App.png.jpg'
import home01 from '../services/pictures/home01.png.jpg'
import home02 from '../services/pictures/home02.png.jpg'
import home03 from '../services/pictures/home03.png.jpg'
import '../css/Home2.css'

/* fallback pictures — shown until the admin uploads pictures from the database */
const DEFAULT_SLIDES = [
  { src: home01, alt: 'Voice Converter — real-time translation' },
  { src: home02, alt: 'Voice Converter — voice studio' },
  { src: home03, alt: 'Voice Converter — meetings & chat' },
  { src: logo, alt: 'Voice Converter — app' },
]

const API = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:5000' : '')

/* "#rrggbb" → soft rgba() used for the badge background */
const hexToSoft = (hex, alpha = 0.16) => {
  const raw = String(hex || '').replace('#', '')
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw
  if (!/^[0-9a-f]{6}$/i.test(full)) return `rgba(59,130,246,${alpha})`
  const num = parseInt(full, 16)
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`
}

/* fallback languages — used until the admin saves languages in the database */
const LANGS = [
  { name: 'English',    native: 'English',   glyph: 'A',  color: '#3b82f6', soft: 'rgba(59,130,246,0.16)' },
  { name: 'Hindi',      native: 'हिन्दी',      glyph: 'अ',  color: '#f97316', soft: 'rgba(249,115,22,0.16)' },
  { name: 'Urdu',       native: 'اردو',       glyph: 'ا',  color: '#10b981', soft: 'rgba(16,185,129,0.16)' },
  { name: 'Spanish',    native: 'Español',   glyph: 'E',  color: '#f59e0b', soft: 'rgba(245,158,11,0.16)' },
  { name: 'French',     native: 'Français',  glyph: 'F',  color: '#8b5cf6', soft: 'rgba(139,92,246,0.16)' },
  { name: 'Arabic',     native: 'العربية',    glyph: 'ع',  color: '#22c55e', soft: 'rgba(34,197,94,0.16)' },
  { name: 'Japanese',   native: '日本語',      glyph: '日', color: '#ec4899', soft: 'rgba(236,72,153,0.16)' },
  { name: 'German',     native: 'Deutsch',   glyph: 'D',  color: '#14b8a6', soft: 'rgba(20,184,166,0.16)' },
  { name: 'Chinese',    native: '中文',        glyph: '中', color: '#ef4444', soft: 'rgba(239,68,68,0.16)' },
  { name: 'Portuguese', native: 'Português', glyph: 'P',  color: '#84cc16', soft: 'rgba(132,204,22,0.16)' },
  { name: 'Russian',    native: 'Русский',   glyph: 'Р',  color: '#06b6d4', soft: 'rgba(6,182,212,0.16)' },
  { name: 'Turkish',    native: 'Türkçe',    glyph: 'T',  color: '#a855f7', soft: 'rgba(168,85,247,0.16)' },
  { name: 'Korean',     native: '한국어',      glyph: '한', color: '#6366f1', soft: 'rgba(99,102,241,0.16)' },
  { name: 'Italian',    native: 'Italiano',  glyph: 'I',  color: '#eab308', soft: 'rgba(234,179,8,0.16)' },
]


/* Post-login home / dashboard page (navbar is provided by AppNav in LogoApp) */
export default function Home2({ onOpenCall, onOpenMeeting, onOpenChat, onOpenStudio }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [slides, setSlides] = useState(DEFAULT_SLIDES)
  const [langs, setLangs] = useState(LANGS)

  /* load slideshow pictures from the database (uploaded via the admin panel) */
  useEffect(() => {
    fetch(`${API}/api/homepictures`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setSlides(data.map((p) => ({ src: p.image, alt: p.alt || 'Voice Converter' })))
          setIndex(0)
        }
      })
      .catch(() => {}) /* keep local fallback if backend is down */
  }, [])

  /* load marquee languages from the database (edited via the admin panel) */
  useEffect(() => {
    fetch(`${API}/api/languages`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setLangs(data.map((l) => ({ ...l, soft: hexToSoft(l.color) })))
        }
      })
      .catch(() => {}) /* keep local fallback if backend is down */
  }, [])

  /* auto-change pictures every 3 seconds (pauses on hover) */
  useEffect(() => {
    if (paused || slides.length === 0) return
    const id = setInterval(() => setIndex((i) => (i + 1) % slides.length), 3000)
    return () => clearInterval(id)
  }, [paused, slides.length])

  return (
    <div className="home2-root">
      {/* ambient glow orbs */}
      <div className="home2-orb home2-orb-1" />
      <div className="home2-orb home2-orb-2" />

      {/* main — auto-changing picture slideshow box */}
      <main className="home2-main">
        <div
          className="home2-slider"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <div className="home2-slider-window">
            {slides.map((s, i) => (
              <img
                key={i}
                src={s.src}
                alt={s.alt}
                draggable={false}
                className={`home2-slide ${i === index ? 'active' : ''}`}
              />
            ))}
            <div className="home2-slider-shade" />
          </div>
          <div className="home2-dots">
            {slides.map((_, i) => (
              <button
                key={i}
                aria-label={`Show picture ${i + 1}`}
                className={`home2-dot ${i === index ? 'active' : ''}`}
                onClick={() => setIndex(i)}
              />
            ))}
          </div>
        </div>
      </main>

      {/* languages marquee — boxes slide right → left, one language per box */}
      <section className="home2-langs" aria-label="Supported languages">
        <div className="home2-langs-head">
          <span className="home2-langs-badge"><Languages size={13} /> 20+ Languages</span>
          <p className="home2-langs-sub">
            Speak your language — everyone hears theirs. Real-time translation on every call.
          </p>
        </div>

        <div className="home2-langs-marquee">
          <div className="home2-langs-track">
            {[0, 1].map((copy) => (
              <div className="home2-langs-group" key={copy} aria-hidden={copy === 1}>
                {langs.map((l) => (
                  <div
                    key={`${copy}-${l._id || l.name}`}
                    className="home2-lang-card"
                    style={{ '--lang-accent': l.color, '--lang-soft': l.soft || hexToSoft(l.color) }}
                  >
                    <span className="home2-lang-glyph">{l.glyph || (l.name || '?').charAt(0)}</span>
                    <span className="home2-lang-meta">
                      <span className="home2-lang-name">{l.name}</span>
                      <span className="home2-lang-native">{l.native || l.name}</span>
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}

