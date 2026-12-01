import { useEffect, useState } from 'react'

/* ── Voice & Translation defaults ────────────────────────────────────────────
   Ye Settings → "Voice & Translation" section se aate hain aur poori app
   (meeting, call, dubbing) mein use hote hain. `vc_prefs` localStorage mein
   save hote hain, isliye page reload ke baad bhi wahi rehte hain.              */

export const VOICE_EVENT = 'vc:voice-prefs'
const PREFS_KEY = 'vc_prefs'

export const DEFAULT_VOICE = {
  speakLang: 'Hindi',                    // main jo bolta hoon
  listenLang: 'English',                 // jo mujhe translate ho kar sunai de
  persona: 'Natural Conversational',     // dubbing voice ka tone
  speed: 1,                              // 0.8x / 1x / 1.2x
  pitch: 0,                              // semitones (-6 … +6)
  blend: 70,                             // % dubbed (0 = sirf original, 100 = sirf dubbed)
}

const LANG_LOCALE = {
  English: 'en-US', Hindi: 'hi-IN', Urdu: 'ur-PK', Spanish: 'es-ES', French: 'fr-FR',
  Arabic: 'ar-SA', Japanese: 'ja-JP', German: 'de-DE', Chinese: 'zh-CN', Portuguese: 'pt-BR',
  Russian: 'ru-RU', Turkish: 'tr-TR', Korean: 'ko-KR', Italian: 'it-IT',
}

const clamp = (v, min, max) => Math.min(max, Math.max(min, v))

export const localeForLang = (lang) =>
  LANG_LOCALE[String(lang || '')] || String(lang || 'en').toLowerCase()

export const getVoicePrefs = () => {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') || {}
    return {
      speakLang: p.speakLang || DEFAULT_VOICE.speakLang,
      listenLang: p.listenLang || DEFAULT_VOICE.listenLang,
      persona: p.persona || DEFAULT_VOICE.persona,
      speed: Number(p.speed) > 0 ? Number(p.speed) : DEFAULT_VOICE.speed,
      pitch: Number.isFinite(Number(p.pitch)) ? Number(p.pitch) : DEFAULT_VOICE.pitch,
      blend: Number.isFinite(Number(p.blend)) ? clamp(Number(p.blend), 0, 100) : DEFAULT_VOICE.blend,
    }
  } catch {
    return { ...DEFAULT_VOICE }
  }
}

/* Settings se badla → localStorage + event (baaki pages turant update) */
export const publishVoicePrefs = (voice = {}) => {
  const next = { ...getVoicePrefs(), ...voice }
  try {
    const prefs = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') || {}
    localStorage.setItem(PREFS_KEY, JSON.stringify({ ...prefs, ...next }))
  } catch { /* noop */ }
  try { window.dispatchEvent(new CustomEvent(VOICE_EVENT, { detail: next })) } catch { /* noop */ }
  return next
}

/* persona → extra pitch / rate + voice name preference */
const PERSONA = {
  'Deep Male': { pitch: -0.28, rate: 0.95, prefer: /male|david|mark|ravi|george|daniel|guy/i },
  'Gentle Female': { pitch: 0.22, rate: 1.0, prefer: /female|zira|heera|samantha|aria|jenny|swara/i },
  'Studio Crisp': { pitch: 0.06, rate: 1.05, prefer: /natural|neural|studio|google/i },
  'Natural Conversational': { pitch: 0, rate: 1.0, prefer: /natural|neural|google/i },
}

const pickVoice = (voices, locale, persona) => {
  const lang2 = String(locale).slice(0, 2).toLowerCase()
  const inLang = voices.filter((v) => String(v.lang || '').toLowerCase().startsWith(lang2))
  if (!inLang.length) return null
  const rule = PERSONA[persona] || PERSONA['Natural Conversational']
  return inLang.find((v) => rule.prefer.test(v.name || '')) || inLang[0]
}

/* dubbed (translated) voice — persona, speed, pitch aur blend sab apply hote hain */
export const speakDubbed = (text, lang, options = {}) => {
  if (!text?.trim() || typeof window === 'undefined' || !('speechSynthesis' in window)) return false
  try {
    const prefs = getVoicePrefs()
    const rule = PERSONA[prefs.persona] || PERSONA['Natural Conversational']
    const synth = window.speechSynthesis
    const utter = new SpeechSynthesisUtterance(text)
    const locale = options.locale || localeForLang(lang || prefs.listenLang)
    utter.lang = locale
    const voice = pickVoice(synth.getVoices() || [], locale, prefs.persona)
    if (voice) utter.voice = voice
    utter.rate = clamp((options.rate ?? prefs.speed) * rule.rate, 0.5, 2)
    utter.pitch = clamp(1 + prefs.pitch * 0.06 + rule.pitch, 0, 2)
    const blend = options.blend ?? prefs.blend
    const volume = Number.isFinite(Number(options.volume)) ? Number(options.volume) : blend / 100
    utter.volume = clamp(volume, 0, 1)
    /* 0% dubbed → bilkul chup (sirf original) */
    if (utter.volume === 0) return true
    synth.speak(utter)
    return true
  } catch {
    return false
  }
}

/* component hook — Settings badalte hi live update */
export const useVoicePrefs = () => {
  const [voice, setVoice] = useState(getVoicePrefs)
  useEffect(() => {
    const sync = () => setVoice(getVoicePrefs())
    window.addEventListener(VOICE_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(VOICE_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])
  return voice
}
