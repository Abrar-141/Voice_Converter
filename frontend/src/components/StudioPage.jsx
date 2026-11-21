import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Upload, Music, Video, X, Languages, Sparkles, ArrowLeft, Download, Check,
  SlidersHorizontal, Mic, Link2, FileText, FolderOpen, Play, Pause, Copy,
  RefreshCw, Wand2, Clock, Loader2, AlertCircle, Globe2, ArrowRightLeft,
  Volume2, CheckCircle2, FileUp,
  HardDrive, FileAudio, FileVideo, Type,
} from 'lucide-react'
import '../css/StudioPage.css'

const LANGS = [
  { name: 'English', code: 'en', flag: '🇬🇧' },
  { name: 'Urdu', code: 'ur', flag: '🇵🇰' },
  { name: 'Hindi', code: 'hi', flag: '🇮🇳' },
  { name: 'Spanish', code: 'es', flag: '🇪🇸' },
  { name: 'French', code: 'fr', flag: '🇫🇷' },
  { name: 'German', code: 'de', flag: '🇩🇪' },
  { name: 'Arabic', code: 'ar', flag: '🇸🇦' },
  { name: 'Japanese', code: 'ja', flag: '🇯🇵' },
  { name: 'Chinese', code: 'zh', flag: '🇨🇳' },
  { name: 'Portuguese', code: 'pt', flag: '🇵🇹' },
  { name: 'Turkish', code: 'tr', flag: '🇹🇷' },
  { name: 'Korean', code: 'ko', flag: '🇰🇷' },
  { name: 'Italian', code: 'it', flag: '🇮🇹' },
  { name: 'Russian', code: 'ru', flag: '🇷🇺' },
]
const langCode = (name) => LANGS.find((l) => l.name === name)?.code || 'en'
const langName = (code) => LANGS.find((l) => l.code === code)?.name || 'English'

const PERSONAS = [
  { id: 'professional', name: 'Professional Male', emoji: '🎩', desc: 'News anchor jaisi clear, confident voice', tag: 'Formal' },
  { id: 'soft', name: 'Soft Female', emoji: '🌸', desc: 'Narm, friendly aur pleasant tone', tag: 'Warm' },
  { id: 'narrator', name: 'Story Narrator', emoji: '📖', desc: 'Deep, dramatic storytelling voice', tag: 'Cinematic' },
  { id: 'streamer', name: 'Streamer', emoji: '🎮', desc: 'High-energy, fun aur youthful vibe', tag: 'Energetic' },
]

const SPEEDS = [0.75, 1, 1.25, 1.5]

const DUB_SCRIPTS = {
  Urdu: {
    original: "Welcome to Voice Converter Studio. Today we are testing AI dubbing from English to Urdu. Our voice engine keeps the speaker's emotion, timing and tone, so the final result sounds natural and clear.",
    translated: 'وائس کنورٹر اسٹوڈیو میں خوش آمدید۔ آج ہم انگریزی سے اردو میں اے آئی ڈبنگ ٹیسٹ کر رہے ہیں۔ ہمارا وائس انجن اسپیکر کے جذبات، رفتار اور لہجے کو برقرار رکھتا ہے، تاکہ حتمی نتیجہ قدرتی اور واضح سنائی دے۔',
  },
  Hindi: {
    original: "Welcome to Voice Converter Studio. Today we are testing AI dubbing from English to Hindi. Our voice engine keeps the speaker's emotion, timing and tone, so the final result sounds natural and clear.",
    translated: 'वॉइस कनवर्टर स्टूडियो में आपका स्वागत है। आज हम अंग्रेज़ी से हिंदी में एआई डबिंग टेस्ट कर रहे हैं। हमारा वॉइस इंजन स्पीकर की भावना, टाइमिंग और टोन को बनाए रखता है, ताकि फाइनल रिज़ल्ट नेचुरल और साफ़ सुनाई दे।',
  },
  Spanish: {
    original: "Welcome to Voice Converter Studio. Today we are testing AI dubbing from English to Spanish. Our voice engine keeps the speaker's emotion, timing and tone, so the final result sounds natural and clear.",
    translated: 'Bienvenido a Voice Converter Studio. Hoy estamos probando el doblaje con IA del inglés al español. Nuestro motor de voz conserva la emoción, el ritmo y el tono del hablante para que el resultado final suene natural y claro.',
  },
  English: {
    original: "Welcome to Voice Converter Studio. Today we are testing AI dubbing from English to Urdu. Our voice engine keeps the speaker's emotion, timing and tone, so the final result sounds natural and clear.",
    translated: "Welcome to Voice Converter Studio. Today we are testing AI dubbing from English to Urdu. Our voice engine keeps the speaker's emotion, timing and tone, so the final result sounds natural and clear.",
  },
}

const GERMAN_SAMPLE = `Produktübersicht

Willkommen bei Voice Converter. Diese Plattform übersetzt Sprache in Echtzeit und erstellt natürlich klingende Dubs für Videos, Podcasts und Dokumente. Die KI erkennt Sprachen automatisch, bewahrt Ton und Emotionen und liefert klare Ergebnisse in über zwanzig Sprachen.

Funktionen

Echtzeit-Übersetzung mit geringer Latenz. Automatische Spracherkennung. Natürliche Stimmen für jede Zielsprache. Einfacher Export als Audio, Video oder Textdokument.`
const GERMAN_SAMPLE_EN = `Product overview

Welcome to Voice Converter. This platform translates speech in real time and creates natural-sounding dubs for videos, podcasts and documents. The AI detects languages automatically, preserves tone and emotions, and delivers clear results in more than twenty languages.

Features

Real-time translation with low latency. Automatic language detection. Natural voices for every target language. Simple export as audio, video or text document.`

const DE_EN = {
  und: 'and', der: 'the', die: 'the', das: 'the', ist: 'is', sind: 'are', ein: 'a', eine: 'a',
  mit: 'with', für: 'for', von: 'of', zu: 'to', im: 'in', in: 'in', auf: 'on', nicht: 'not',
  wird: 'will', werden: 'will be', kann: 'can', können: 'can', wir: 'we', sie: 'they', ich: 'I',
  willkommen: 'welcome', bei: 'at', plattform: 'platform', übersetzt: 'translates', sprache: 'language',
  echtzeit: 'real time', erstellt: 'creates', natürlich: 'natural', klingende: 'sounding', dubs: 'dubs',
  videos: 'videos', podcasts: 'podcasts', dokumente: 'documents', ki: 'AI', erkennt: 'detects',
  sprachen: 'languages', automatisch: 'automatically', bewahrt: 'preserves', ton: 'tone',
  emotionen: 'emotions', liefert: 'delivers', klare: 'clear', ergebnisse: 'results', über: 'over',
  zwanzig: 'twenty', funktionen: 'features', echtzeitübersetzung: 'real-time translation',
  geringer: 'low', latenz: 'latency', automatische: 'automatic', spracherkennung: 'language detection',
  natürliche: 'natural', stimmen: 'voices', jede: 'every', zielsprache: 'target language',
  einfacher: 'simple', export: 'export', als: 'as', audio: 'audio', video: 'video', oder: 'or',
  textdokument: 'text document', produktübersicht: 'product overview', diese: 'this', mehr: 'more',
  ihre: 'their', ihr: 'your', alle: 'all', neuen: 'new',
}

const guessLanguage = (text = '') => {
  const t = text.toLowerCase()
  if (/[آ-ی]/.test(text)) return /[ٹڈڑںے]/.test(text) ? 'ur' : 'ar'
  if (/[\u0900-\u097F]/.test(text)) return 'hi'
  if (/[\u3040-\u30ff]/.test(text)) return 'ja'
  if (/[\u4e00-\u9fff]/.test(text)) return 'zh'
  if (/[äöüß]/.test(t) || /\b(und|der|die|das|nicht|mit|für|ist|sind|wir|sie)\b/.test(t)) return 'de'
  if (/[áéíóúñ¿¡]/.test(t)) return 'es'
  if (/[àâçéèêëîïôûùüÿœ]/.test(t)) return 'fr'
  return 'en'
}

const demoTranslate = (text, source, target) => {
  if (source === target) return text
  if (text.includes('Produktübersicht') || /Willkommen bei Voice Converter/.test(text)) return GERMAN_SAMPLE_EN
  if (source === 'de' && target === 'en') {
    return text
      .replace(/Produktübersicht/gi, 'Product overview')
      .replace(/Willkommen bei/gi, 'Welcome to')
      .replace(/Diese Plattform/gi, 'This platform')
      .replace(/Die KI/gi, 'The AI')
      .replace(/\s+/g, ' ')
      .split(' ')
      .map((w) => DE_EN[w.toLowerCase().replace(/[.,!?;:]$/, '')] || w)
      .join(' ')
  }
  return text
}

const translateText = async (text, source, target) => {
  if (!text?.trim() || source === target) return text
  try {
    if (typeof window !== 'undefined' && 'Translator' in window) {
      const availability = await window.Translator.availability({ sourceLanguage: source, targetLanguage: target })
      if (availability !== 'unavailable') {
        const translator = await window.Translator.create({ sourceLanguage: source, targetLanguage: target })
        const result = await translator.translate(text)
        if (result?.trim()) return result
      }
    }
  } catch { /* fallback */ }
  return demoTranslate(text, source, target)
}

const makeDubWav = (speed = 1, pitch = 0) => {
  const sampleRate = 44100
  const seconds = Math.max(4, Math.min(14, 10 / speed))
  const base = 138 * Math.pow(2, pitch / 12)
  const n = Math.floor(sampleRate * seconds)
  const buffer = new ArrayBuffer(44 + n * 2)
  const view = new DataView(buffer)
  const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)) }
  writeStr(0, 'RIFF'); view.setUint32(4, 36 + n * 2, true); writeStr(8, 'WAVE')
  writeStr(12, 'fmt '); view.setUint32(16, 16, true)
  view.setUint16(20, 1, true); view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true); view.setUint16(34, 16, true)
  writeStr(36, 'data'); view.setUint32(40, n * 2, true)
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate
    const gate = 0.55 + 0.45 * Math.sin(2 * Math.PI * 2.3 * t)
    const vibrato = 1 + 0.015 * Math.sin(2 * Math.PI * 4.7 * t)
    const f = base * vibrato
    const s1 = Math.sin(2 * Math.PI * f * t) * 0.32
    const s2 = Math.sin(2 * Math.PI * f * 2 * t) * 0.12
    const s3 = Math.sin(2 * Math.PI * f * 3.02 * t) * 0.06
    const env = Math.min(1, t * 3) * Math.min(1, (seconds - t) * 2)
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, (s1 + s2 + s3) * gate * env)) * 14000, true)
  }
  const blob = new Blob([buffer], { type: 'audio/wav' })
  return { blob, url: URL.createObjectURL(blob), seconds }
}

const extractPdfText = async (file) => {
  const pdfjs = await import('pdfjs-dist')
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const data = new Uint8Array(await file.arrayBuffer())
  const doc = await pdfjs.getDocument({ data }).promise
  const total = doc.numPages
  const max = Math.min(total, 60)
  let out = ''
  for (let p = 1; p <= max; p++) {
    const page = await doc.getPage(p)
    const content = await page.getTextContent()
    out += content.items.map((it) => it.str).join(' ') + '\n\n'
  }
  return { text: out.replace(/[ \t]+\n/g, '\n').trim(), pages: total }
}

const fmtBytes = (n) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)
const fmtSecs = (s) => {
  if (!Number.isFinite(s)) return '--:--'
  const m = Math.floor(s / 60)
  return `${String(m).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`
}
const detectPlatform = (url = '') => {
  if (/youtu\.?be/i.test(url)) return { id: 'youtube', label: 'YouTube', icon: Video }
  if (/drive\.google/i.test(url)) return { id: 'drive', label: 'Google Drive', icon: HardDrive }
  if (/vimeo/i.test(url)) return { id: 'vimeo', label: 'Vimeo', icon: Video }
  if (/\.(mp3|wav|m4a|aac|ogg)(\?|$)/i.test(url)) return { id: 'audio', label: 'Audio link', icon: FileAudio }
  if (/\.(mp4|mov|webm|mkv)(\?|$)/i.test(url)) return { id: 'video', label: 'Video link', icon: FileVideo }
  return { id: 'web', label: 'Web link', icon: Link2 }
}

export default function StudioPage({ onBack }) {
  const [tab, setTab] = useState('voice')
  const [toast, setToast] = useState('')
  const toastTimer = useRef(null)
  const showToast = (msg) => {
    setToast(msg)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 2400)
  }
  const [engine] = useState(() => (typeof window !== 'undefined' && 'Translator' in window ? 'on-device' : 'demo'))

  /* voice dubbing */
  const [srcMode, setSrcMode] = useState('link')
  const [link, setLink] = useState('')
  const [fetching, setFetching] = useState(false)
  const [source, setSource] = useState(null)
  const [dragOver, setDragOver] = useState(false)
  const [sourceLang, setSourceLang] = useState('English')
  const [targetLang, setTargetLang] = useState('Urdu')
  const [persona, setPersona] = useState('professional')
  const [speed, setSpeed] = useState(1)
  const [pitch, setPitch] = useState(0)
  const [dubStatus, setDubStatus] = useState('idle')
  const [dubProgress, setDubProgress] = useState(0)
  const [output, setOutput] = useState(null)
  const [trTab, setTrTab] = useState('translated')
  const [playing, setPlaying] = useState(false)
  const [previewing, setPreviewing] = useState(false)
  const audioRef = useRef(null)
  const fileRef = useRef(null)
  const outputRef = useRef(null)
  const docOutRef = useRef(null)

  const platform = useMemo(() => detectPlatform(link), [link])
  const personaObj = PERSONAS.find((p) => p.id === persona) || PERSONAS[0]
  const script = output?.script || DUB_SCRIPTS[targetLang] || DUB_SCRIPTS.English
  const dubStep = Math.min(4, Math.floor(dubProgress / 20))
  const stepLabels = ['Fetch', 'Transcribe', 'Translate', 'Voice clone', 'Mix & master']

  useEffect(() => {
    if (dubStatus !== 'processing') return
    const t = setInterval(() => setDubProgress((p) => Math.min(100, p + 2)), 70)
    return () => clearInterval(t)
  }, [dubStatus])

  useEffect(() => {
    if (dubProgress < 100 || dubStatus !== 'processing') return
    const wav = makeDubWav(speed, pitch)
    setOutput({
      audioUrl: wav.url,
      seconds: wav.seconds,
      name: source?.name || 'voice-clip',
      targetLang,
      sourceLang,
      persona,
      speed,
      pitch,
      script: DUB_SCRIPTS[targetLang] || DUB_SCRIPTS.English,
    })
    setDubStatus('done')
    showToast('Dubbing ready — preview & export')
  }, [dubProgress, dubStatus, speed, pitch, source, targetLang, sourceLang, persona])

  useEffect(() => {
    if (dubStatus === 'done' && outputRef.current) outputRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [dubStatus])

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
  }, [])

  const fetchLink = () => {
    if (!link.trim() || !/^https?:\/\//i.test(link.trim())) {
      showToast('Valid link paste karein (https://…)')
      return
    }
    setFetching(true)
    setSource(null)
    setDubStatus('idle')
    setOutput(null)
    setTimeout(() => {
      const p = detectPlatform(link)
      const seed = [...link].reduce((n, c) => n + c.charCodeAt(0), 0)
      const duration = 120 + (seed % 360)
      let guessed = ''
      try {
        const u = new URL(link)
        guessed = decodeURIComponent(
          u.searchParams.get('v') || u.searchParams.get('title') || u.pathname.split('/').filter(Boolean).pop() || ''
        )
      } catch { /* ignore */ }
      guessed = guessed.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim()
      const title = p.id === 'youtube' ? `YouTube · ${guessed || 'Shared video'}` : `${p.label} · ${guessed || 'Shared media'}`
      setSource({ kind: 'link', name: title, platform: p, target: link, duration, size: duration * 24000 })
      setSourceLang('English')
      setFetching(false)
      showToast('Source fetched — ready to dub')
    }, 700)
  }

  const pickMedia = (f) => {
    if (!f) return
    const isMedia = f.type.startsWith('audio') || f.type.startsWith('video') || /\.(mp3|wav|m4a|mp4|mov|webm)$/i.test(f.name)
    if (!isMedia) { showToast('MP3 / WAV / MP4 file chuno'); return }
    setSource({
      kind: 'file', name: f.name, size: f.size,
      mediaKind: f.type.startsWith('video') ? 'video' : 'audio', duration: null, target: '',
    })
    setDubStatus('idle')
    setOutput(null)
    try {
      const url = URL.createObjectURL(f)
      const el = document.createElement(f.type.startsWith('video') ? 'video' : 'audio')
      el.preload = 'metadata'
      el.onloadedmetadata = () => {
        setSource((s) => (s && s.name === f.name ? { ...s, duration: el.duration } : s))
        URL.revokeObjectURL(url)
      }
      el.onerror = () => URL.revokeObjectURL(url)
      el.src = url
    } catch { /* ignore */ }
  }

  const onDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    pickMedia(e.dataTransfer.files?.[0])
  }

  const removeSource = () => {
    setSource(null)
    setOutput(null)
    setDubStatus('idle')
    setDubProgress(0)
    setPlaying(false)
    showToast('Source removed')
  }

  const startDub = () => {
    if (!source) { showToast('Pehle link fetch karein ya file upload karein'); return }
    setOutput(null)
    setPlaying(false)
    setDubProgress(0)
    setDubStatus('processing')
  }

  const togglePlay = async () => {
    const a = audioRef.current
    if (!a) return
    if (a.paused) {
      try { await a.play(); setPlaying(true) } catch { showToast('Audio play nahi ho saka') }
    } else {
      a.pause(); setPlaying(false)
    }
  }

  const speakPreview = () => {
    if (previewing) {
      window.speechSynthesis?.cancel()
      setPreviewing(false)
      return
    }
    if (!('speechSynthesis' in window)) { showToast('Voice preview browser me available nahi'); return }
    const text = (DUB_SCRIPTS[targetLang] || DUB_SCRIPTS.English).translated
    const u = new SpeechSynthesisUtterance(text)
    const code = langCode(targetLang)
    u.lang = code === 'ur' ? 'ur-PK' : code === 'hi' ? 'hi-IN' : code === 'ar' ? 'ar-SA' : code
    u.rate = speed
    u.pitch = Math.max(0.5, Math.min(2, 1 + pitch / 12))
    const voice = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(code))
    if (voice) u.voice = voice
    u.onend = () => setPreviewing(false)
    u.onerror = () => setPreviewing(false)
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(u)
    setPreviewing(true)
    showToast(`${personaObj.name} · ${targetLang} preview`)
  }

  const downloadWav = () => {
    if (!output) return
    const a = document.createElement('a')
    a.href = output.audioUrl
    a.download = `dubbed-${(output.name || 'voice').replace(/\.[^.]+$/, '').slice(0, 40)}-${output.targetLang}.wav`
    a.click()
  }

  const transcriptText = () => (trTab === 'original' ? script.original : script.translated)
  const downloadTranscript = () => {
    if (!output) return
    const blob = new Blob([`${script.original}\n\n--- ${output.targetLang} ---\n\n${script.translated}`], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `transcript-${output.targetLang}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }
  const downloadSrt = () => {
    if (!output) return
    const lines = script.translated.match(/.{1,52}(\s|$)/g) || [script.translated]
    const srt = lines.map((line, i) => `${i + 1}\n00:00:${String(i * 4).padStart(2, '0')},000 --> 00:00:${String(i * 4 + 4).padStart(2, '0')},000\n${line.trim()}\n`).join('\n')
    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `subtitles-${output.targetLang}.srt`
    a.click()
    URL.revokeObjectURL(url)
  }

  /* documents */
  const [docMode, setDocMode] = useState('files')
  const [docs, setDocs] = useState([])
  const [pasteText, setPasteText] = useState('')
  const [docSource, setDocSource] = useState('Auto')
  const [docTarget, setDocTarget] = useState('English')
  const [docStatus, setDocStatus] = useState('idle')
  const [docProgress, setDocProgress] = useState(0)
  const [activeDocId, setActiveDocId] = useState(null)
  const [docDrag, setDocDrag] = useState(false)
  const [docPane, setDocPane] = useState('translated')
  const docInputRef = useRef(null)
  const folderRef = useRef(null)

  useEffect(() => {
    if (docStatus === 'done' && docOutRef.current) docOutRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [docStatus])

  const updateDoc = (id, patch) => setDocs((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)))
  const activeDoc = docs.find((d) => d.id === activeDocId) || docs.find((d) => d.status === 'done') || docs[0] || null
  const readyDocs = docs.filter((d) => d.status === 'ready' && d.text.trim())
  const doneDocs = docs.filter((d) => d.status === 'done')
  const activeTranslated = activeDoc?.translated || ''
  const wordCount = (text) => (text?.trim() ? text.trim().split(/\s+/).length : 0)

  const detectDocLang = async (text) => {
    try {
      if (typeof window !== 'undefined' && 'LanguageDetector' in window) {
        const detector = await window.LanguageDetector.create()
        const results = await detector.detect(text.slice(0, 1200))
        if (results?.[0]?.detectedLanguage) return results[0].detectedLanguage
      }
    } catch { /* fallback */ }
    return guessLanguage(text)
  }

  const addDocFiles = async (list) => {
    const files = [...(list || [])].slice(0, 12)
    if (!files.length) return
    const entries = files.map((f) => ({
      file: f,
      item: {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        name: f.name, size: f.size, kind: '', status: 'reading',
        text: '', translated: '', pages: 0, error: '', sourceCode: '', targetCode: '',
      },
    }))
    setDocs((prev) => [...prev, ...entries.map((e) => e.item)])
    setDocStatus('idle')
    showToast(`${files.length} file${files.length > 1 ? 's' : ''} add ho gaye`)
    for (const { file, item } of entries) {
      try {
        const ext = file.name.split('.').pop()?.toLowerCase() || ''
        if (ext === 'pdf' || file.type === 'application/pdf') {
          const { text, pages } = await extractPdfText(file)
          if (!text.trim()) throw new Error('PDF me selectable text nahi mila')
          updateDoc(item.id, { text, pages, kind: 'pdf', status: 'ready' })
        } else if (['txt', 'md', 'srt', 'csv', 'json', 'log', 'html'].includes(ext) || file.type.startsWith('text/')) {
          const text = await file.text()
          updateDoc(item.id, { text, pages: 1, kind: 'text', status: 'ready' })
        } else {
          updateDoc(item.id, { status: 'error', error: 'PDF / TXT / MD / SRT supported' })
        }
      } catch (e) {
        updateDoc(item.id, { status: 'error', error: (e.message || 'Read failed').slice(0, 90) })
      }
    }
  }

  const addPastedDoc = () => {
    const text = pasteText.trim()
    if (!text) { showToast('Text paste karein'); return }
    const item = {
      id: `paste-${Date.now()}`, name: 'Pasted text.txt', size: text.length, kind: 'text',
      status: 'ready', text, translated: '', pages: 1, error: '', sourceCode: '', targetCode: '',
    }
    setDocs((prev) => [...prev, item])
    setActiveDocId(item.id)
    setPasteText('')
    setDocStatus('idle')
    showToast('Text document add ho gaya')
  }

  const removeDoc = (id) => {
    setDocs((prev) => prev.filter((d) => d.id !== id))
    if (activeDocId === id) setActiveDocId(null)
    setDocStatus('idle')
  }

  const loadGermanSample = () => {
    setDocMode('paste')
    setPasteText(GERMAN_SAMPLE)
    setDocSource('German')
    setDocTarget('English')
    showToast('German sample loaded — Translate dabayein')
  }

  const translateDocs = async () => {
    const ready = docs.filter((d) => d.status === 'ready' && d.text.trim())
    if (!ready.length) { showToast('Pehle koi PDF / text file add karein'); return }
    setDocStatus('processing')
    setDocProgress(0)
    const tgt = langCode(docTarget)
    for (let i = 0; i < ready.length; i++) {
      const d = ready[i]
      const src = docSource === 'Auto' ? await detectDocLang(d.text) : langCode(docSource)
      const translated = await translateText(d.text, src, tgt)
      updateDoc(d.id, { translated, sourceCode: src, targetCode: tgt, status: 'done' })
      setDocProgress(Math.round(((i + 1) / ready.length) * 100))
    }
    setDocStatus('done')
    setActiveDocId(ready[0].id)
    setDocPane('translated')
    showToast(`${ready.length} document${ready.length > 1 ? 's' : ''} translated`)
  }

  const copyDoc = async () => {
    if (!activeTranslated) return
    try {
      await navigator.clipboard.writeText(activeTranslated)
      showToast('Translated text copied')
    } catch { showToast('Copy nahi ho saka') }
  }

  const downloadDoc = (doc = activeDoc) => {
    if (!doc?.translated) return
    const blob = new Blob([doc.translated], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${doc.name.replace(/\.[^.]+$/, '')}-${langName(doc.targetCode || langCode(docTarget)).toLowerCase()}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  const showRail = (tab === 'voice' && !!output) || (tab === 'docs' && !!activeTranslated)
  const SourceIcon = source?.kind === 'link' ? source.platform.icon : source?.mediaKind === 'video' ? FileVideo : FileAudio
  const isRtl = (code) => ['ur', 'ar'].includes(code)

  return (
    <div className="vs-root">
      <div className="vs-bg-grid" />
      <div className="vs-orb vs-orb-1" />
      <div className="vs-orb vs-orb-2" />

      <div className="vs-shell">
        <header className="vs-top">
          <div className="vs-brand">
            <span className="vs-logo"><Wand2 size={19} /></span>
            <div className="vs-brand-text">
              <span className="vs-eyebrow"><Sparkles size={11} /> AI STUDIO</span>
              <h1 className="vs-title">AI Dubbing <span>Lab</span></h1>
              <p className="vs-sub">Link paste karein ya PDF upload — voice dubbing aur document translation, ek modern workspace me.</p>
            </div>
          </div>
          <div className="vs-top-actions">
            <span className={`vs-engine ${engine}`}><i />{engine === 'on-device' ? 'On-device AI' : 'Demo engine'}</span>
            <button className="vs-back" onClick={onBack}><ArrowLeft size={15} /> Dashboard</button>
          </div>
        </header>

        <div className="vs-tabs">
          <button className={`vs-tab ${tab === 'voice' ? 'on' : ''}`} onClick={() => setTab('voice')}>
            <Mic size={15} /> Voice & Video
          </button>
          <button className={`vs-tab ${tab === 'docs' ? 'on' : ''}`} onClick={() => setTab('docs')}>
            <FileText size={15} /> Documents
          </button>
          <span className="vs-tabs-spacer" />
          <span className="vs-tabs-meta"><Globe2 size={12} /> 14 languages · 4 AI voices</span>
        </div>

        <div className={`vs-grid ${showRail ? '' : 'solo'}`}>
          <main className="vs-main">
            {tab === 'voice' ? (
              <>

                {/* ── SOURCE ── */}
                <section className="vs-card">
                  <div className="vs-card-head">
                    <span className="vs-step-badge">01</span>
                    <div className="vs-card-headtext">
                      <h2>Source media</h2>
                      <p>YouTube / Drive / MP3 / MP4 link paste karein ya file upload karein.</p>
                    </div>
                    <div className="vs-src-tabs">
                      <button className={srcMode === 'link' ? 'on' : ''} onClick={() => setSrcMode('link')}><Link2 size={13} /> Link</button>
                      <button className={srcMode === 'file' ? 'on' : ''} onClick={() => setSrcMode('file')}><Upload size={13} /> Upload</button>
                    </div>
                  </div>

                  {!source ? (
                    srcMode === 'link' ? (
                      <div className="vs-link-wrap">
                        <div className="vs-link-row">
                          <div className="vs-link-box">
                            <Link2 size={16} />
                            <input
                              value={link}
                              onChange={(e) => setLink(e.target.value)}
                              onKeyDown={(e) => { if (e.key === 'Enter') fetchLink() }}
                              placeholder="https://youtube.com/watch?v=…  ya  https://…/episode.mp3"
                            />
                            {link && <button onClick={() => setLink('')} aria-label="Clear"><X size={13} /></button>}
                          </div>
                          <button className="vs-fetch" onClick={fetchLink} disabled={fetching}>
                            {fetching ? <Loader2 size={15} className="vs-spin" /> : <Wand2 size={15} />}
                            {fetching ? 'Fetching…' : 'Fetch source'}
                          </button>
                        </div>
                        <div className="vs-platforms">
                          {[{ id: 'youtube', label: 'YouTube', icon: Video }, { id: 'drive', label: 'Drive', icon: HardDrive }, { id: 'audio', label: 'MP3', icon: FileAudio }, { id: 'video', label: 'MP4', icon: FileVideo }].map((p) => (
                            <span key={p.id} className={`vs-platform ${platform.id === p.id ? 'on' : ''}`}><p.icon size={12} /> {p.label}</span>
                          ))}
                          <span className="vs-platform-hint">Auto platform detect</span>
                        </div>
                        <div className="vs-quick-links">
                          <span>Try demo:</span>
                          <button onClick={() => setLink('https://www.youtube.com/watch?v=voice-converter-english-demo')}><Video size={12} /> YouTube clip</button>
                          <button onClick={() => setLink('https://cdn.example.com/podcast-episode-english.mp3')}><FileAudio size={12} /> MP3 podcast</button>
                        </div>
                      </div>
                    ) : (
                      <div
                        className={`vs-drop ${dragOver ? 'over' : ''}`}
                        onDrop={onDrop}
                        onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                        onDragLeave={() => setDragOver(false)}
                        onClick={() => fileRef.current?.click()}
                      >
                        <span className="vs-drop-icon"><FileUp size={24} /></span>
                        <strong>Drop audio / video here — ya click karo</strong>
                        <span>MP3 · WAV · M4A · MP4 · MOV · max 500 MB</span>
                        <button className="vs-ghost small" onClick={(e) => { e.stopPropagation(); fileRef.current?.click() }}><Upload size={13} /> Choose file</button>
                      </div>
                    )
                  ) : (
                    <div className="vs-source">
                      <span className="vs-source-thumb"><SourceIcon size={24} /></span>
                      <div className="vs-source-info">
                        <strong>{source.name}</strong>
                        <div className="vs-source-meta">
                          <span className="vs-pill">{source.kind === 'link' ? source.platform.label : source.mediaKind}</span>
                          <span><Clock size={11} /> {fmtSecs(source.duration)}</span>
                          <span>{fmtBytes(source.size)}</span>
                          <span className="vs-ready"><CheckCircle2 size={11} /> Ready</span>
                        </div>
                        {source.target && <span className="vs-source-url">{source.target}</span>}
                      </div>
                      <button className="vs-x" onClick={removeSource} aria-label="Remove source"><X size={15} /></button>
                    </div>
                  )}

                  <input
                    ref={fileRef}
                    className="vs-file-input"
                    type="file"
                    hidden
                    accept="audio/*,video/*,.mp3,.wav,.m4a,.mp4,.mov,.webm"
                    onChange={(e) => { pickMedia(e.target.files?.[0]); e.target.value = '' }}
                  />
                </section>

                {/* ── LANGUAGES ── */}
                <section className="vs-card vs-lang-card">
                  <div className="vs-lang-row">
                    <div className="vs-lang-field">
                      <label><Globe2 size={12} /> Source language</label>
                      <select value={sourceLang} onChange={(e) => setSourceLang(e.target.value)}>
                        {LANGS.map((l) => <option key={l.code} value={l.name}>{l.flag} {l.name}</option>)}
                      </select>
                    </div>
                    <button
                      className="vs-swap"
                      onClick={() => { setSourceLang(targetLang); setTargetLang(sourceLang) }}
                      title="Swap languages"
                    ><ArrowRightLeft size={15} /></button>
                    <div className="vs-lang-field">
                      <label><Languages size={12} /> Dub into</label>
                      <select value={targetLang} onChange={(e) => setTargetLang(e.target.value)}>
                        {LANGS.map((l) => <option key={l.code} value={l.name}>{l.flag} {l.name}</option>)}
                      </select>
                    </div>
                    <span className="vs-auto"><Sparkles size={11} /> Auto-detect ready</span>
                  </div>
                  <div className="vs-lang-note">
                    <span>{sourceLang} audio → <strong>{targetLang}</strong> dubbed voice</span>
                    <span><Mic size={11} /> {personaObj.name}</span>
                  </div>
                </section>

                {/* ── VOICE & STYLE ── */}
                <section className="vs-card">
                  <div className="vs-card-head">
                    <span className="vs-step-badge">02</span>
                    <div className="vs-card-headtext">
                      <h2>Voice & style</h2>
                      <p>Persona chuno, pitch/speed tune karo aur apni zabaan me preview suno.</p>
                    </div>
                    <button className={`vs-preview-voice ${previewing ? 'on' : ''}`} onClick={speakPreview}>
                      {previewing ? <Pause size={14} /> : <Volume2 size={14} />}
                      {previewing ? 'Stop preview' : 'Preview voice'}
                    </button>
                  </div>

                  <div className="vs-personas">
                    {PERSONAS.map((p) => (
                      <button key={p.id} className={`vs-persona ${persona === p.id ? 'on' : ''}`} onClick={() => setPersona(p.id)}>
                        <span className="vs-persona-top"><span className="vs-persona-emoji">{p.emoji}</span><em>{p.tag}</em></span>
                        <span className="vs-persona-name">{p.name}</span>
                        <span className="vs-persona-desc">{p.desc}</span>
                        {persona === p.id && <span className="vs-persona-check"><Check size={11} /></span>}
                      </button>
                    ))}
                  </div>

                  <div className="vs-tune-grid">
                    <div className="vs-tune">
                      <div className="vs-tune-label"><span><SlidersHorizontal size={12} /> Playback speed</span><strong>{speed}x</strong></div>
                      <input type="range" min="0.5" max="2" step="0.05" value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="vs-range" />
                      <div className="vs-presets">
                        {SPEEDS.map((s) => <button key={s} className={speed === s ? 'on' : ''} onClick={() => setSpeed(s)}>{s}x</button>)}
                      </div>
                    </div>
                    <div className="vs-tune">
                      <div className="vs-tune-label"><span><Music size={12} /> Voice pitch</span><strong>{pitch > 0 ? `+${pitch}` : pitch} st</strong></div>
                      <input type="range" min="-12" max="12" step="1" value={pitch} onChange={(e) => setPitch(Number(e.target.value))} className="vs-range" />
                      <div className="vs-presets">
                        {[-6, -3, 0, 3, 6].map((v) => <button key={v} className={pitch === v ? 'on' : ''} onClick={() => setPitch(v)}>{v > 0 ? `+${v}` : v}</button>)}
                      </div>
                    </div>
                  </div>

                  <div className={`vs-wave ${previewing ? 'on' : ''}`}>
                    {[...Array(36)].map((_, i) => (
                      <span key={i} className="vs-wbar" style={{ animationDelay: `${i * 0.05}s`, height: `${20 + ((i * 37) % 70)}%` }} />
                    ))}
                  </div>
                  <p className="vs-hint">Preview wave pitch ke saath live badalta hai — export bhi isi tuning ke saath hoga.</p>
                </section>

                {/* ── RUN & RESULT ── */}
                {source && (
                <section className="vs-card vs-run-card">
                  <div className="vs-card-head">
                    <span className="vs-step-badge">03</span>
                    <div className="vs-card-headtext">
                      <h2>Dub & export</h2>
                      <p>AI pipeline — transcribe, translate, voice clone aur final mix.</p>
                    </div>
                    <span className={`vs-status ${dubStatus}`}>
                      {dubStatus === 'processing' ? <><Loader2 size={11} className="vs-spin" /> Processing</> : dubStatus === 'done' ? <><Check size={11} /> Ready</> : <><Clock size={11} /> Idle</>}
                    </span>
                  </div>

                  <div className="vs-run-summary">
                    <span><FileAudio size={12} /> {source ? source.name : 'No source selected'}</span>
                    <span><Languages size={12} /> {sourceLang} → {targetLang}</span>
                    <span><Mic size={12} /> {personaObj.name}</span>
                    <span><SlidersHorizontal size={12} /> {speed}x · {pitch > 0 ? `+${pitch}` : pitch} st</span>
                  </div>

                  {dubStatus === 'processing' && (
                    <div className="vs-pipeline-wrap">
                      <div className="vs-pipeline">
                        {stepLabels.map((label, i) => (
                          <span key={label} className={`vs-pipe ${i < dubStep ? 'done' : i === dubStep ? 'active' : ''}`}>
                            <i>{i < dubStep ? <Check size={10} /> : i + 1}</i>{label}
                          </span>
                        ))}
                      </div>
                      <div className="vs-progress"><span style={{ width: `${dubProgress}%` }} /></div>
                      <p className="vs-progress-note">{stepLabels[dubStep]} · {dubProgress}%</p>
                    </div>
                  )}

                  {dubStatus === 'done' && output && (
                    <div className="vs-result" ref={outputRef}>
                      <div className="vs-result-head">
                        <span className="vs-success"><CheckCircle2 size={13} /> Dub ready</span>
                        <span>{output.targetLang} · {output.persona} voice</span>
                      </div>
                      <div className="vs-player">
                        <button className="vs-play" onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
                          {playing ? <Pause size={16} /> : <Play size={16} />}
                        </button>
                        <audio
                          ref={audioRef}
                          src={output.audioUrl}
                          onPlay={() => setPlaying(true)}
                          onPause={() => setPlaying(false)}
                          onEnded={() => setPlaying(false)}
                        />
                        <div className={`vs-result-wave ${playing ? 'on' : ''}`}>
                          {[...Array(44)].map((_, i) => (
                            <span key={i} style={{ animationDelay: `${i * 0.04}s`, height: `${18 + ((i * 31) % 72)}%` }} />
                          ))}
                        </div>
                        <span className="vs-time">{fmtSecs(output.seconds)}</span>
                      </div>
                      <div className="vs-result-actions">
                        <button className="vs-dl" onClick={downloadWav}><Download size={14} /> Download WAV</button>
                        <button className="vs-ghost small" onClick={downloadSrt}><FileText size={13} /> SRT</button>
                        <button className="vs-ghost small" onClick={downloadTranscript}><Type size={13} /> Transcript</button>
                      </div>
                      <div className="vs-transcript">
                        <div className="vs-tr-tabs">
                          <button className={trTab === 'original' ? 'on' : ''} onClick={() => setTrTab('original')}>Original</button>
                          <button className={trTab === 'translated' ? 'on' : ''} onClick={() => setTrTab('translated')}>Translated</button>
                          <button className="vs-tr-copy" onClick={() => { navigator.clipboard?.writeText(transcriptText()); showToast('Transcript copied') }}><Copy size={12} /></button>
                        </div>
                        <p className={`vs-tr-text ${trTab === 'translated' && isRtl(langCode(output.targetLang)) ? 'rtl' : ''}`}>{transcriptText()}</p>
                      </div>
                    </div>
                  )}

                  <div className="vs-run">
                    <div className="vs-run-meta">
                      <span>{source ? 'Source ready' : 'Waiting for source'}</span>
                      <strong>{targetLang} · {personaObj.name}</strong>
                    </div>
                    <button className="vs-primary" onClick={startDub} disabled={!source || dubStatus === 'processing'}>
                      {dubStatus === 'processing' ? <Loader2 size={16} className="vs-spin" /> : <Sparkles size={16} />}
                      {dubStatus === 'processing' ? 'Dubbing…' : dubStatus === 'done' ? 'Re-dub' : 'Start AI Dubbing'}
                    </button>
                  </div>
                </section>
                )}
              </>
            ) : (

              <>
                <section className="vs-card">
                  <div className="vs-card-head">
                    <span className="vs-step-badge">01</span>
                    <div className="vs-card-headtext">
                      <h2>Documents</h2>
                      <p>PDF, TXT, MD, SRT ya poora folder — German wording ko English me convert karein.</p>
                    </div>
                    <button className="vs-ghost small" onClick={loadGermanSample}><Sparkles size={13} /> German sample</button>
                  </div>

                  <div className="vs-doc-tools">
                    <button className={docMode === 'files' ? 'on' : ''} onClick={() => { setDocMode('files'); docInputRef.current?.click() }}>
                      <FileUp size={14} /> Choose files
                    </button>
                    <button onClick={() => folderRef.current?.click()}><FolderOpen size={14} /> Folder</button>
                    <button className={docMode === 'paste' ? 'on' : ''} onClick={() => setDocMode('paste')}>
                      <Type size={14} /> Paste text
                    </button>
                  </div>

                  {docMode === 'paste' && (
                    <div className="vs-paste">
                      <textarea
                        value={pasteText}
                        onChange={(e) => setPasteText(e.target.value)}
                        placeholder="German ya kisi bhi language ki wording yahan paste karein…"
                        rows={6}
                      />
                      <div className="vs-paste-actions">
                        <span>{wordCount(pasteText)} words</span>
                        <button className="vs-ghost small" onClick={loadGermanSample}><RefreshCw size={12} /> Sample</button>
                        <button className="vs-primary small" onClick={addPastedDoc}><FileText size={13} /> Add document</button>
                      </div>
                    </div>
                  )}

                  <div
                    className={`vs-doc-drop ${docDrag ? 'over' : ''}`}
                    onDrop={(e) => { e.preventDefault(); setDocDrag(false); addDocFiles(e.dataTransfer.files) }}
                    onDragOver={(e) => { e.preventDefault(); setDocDrag(true) }}
                    onDragLeave={() => setDocDrag(false)}
                    onClick={() => docInputRef.current?.click()}
                  >
                    <span className="vs-drop-icon"><FileUp size={22} /></span>
                    <strong>Drop PDF / document here — ya click karo</strong>
                    <span>PDF · TXT · MD · SRT · CSV · folder upload supported</span>
                  </div>

                  <input
                    ref={docInputRef}
                    className="vs-doc-input"
                    type="file"
                    hidden
                    multiple
                    accept=".pdf,.txt,.md,.srt,.csv,.json,.html,application/pdf,text/*"
                    onChange={(e) => { addDocFiles(e.target.files); e.target.value = '' }}
                  />
                  <input
                    ref={folderRef}
                    type="file"
                    hidden
                    multiple
                    webkitdirectory=""
                    directory=""
                    onChange={(e) => { addDocFiles(e.target.files); e.target.value = '' }}
                  />

                  {docs.length > 0 && (
                    <div className="vs-doc-list">
                      {docs.map((d) => (
                        <div
                          key={d.id}
                          className={`vs-doc-item ${activeDoc?.id === d.id ? 'on' : ''} ${d.status === 'error' ? 'error' : ''}`}
                          onClick={() => setActiveDocId(d.id)}
                        >
                          <span className="vs-doc-icon">{d.kind === 'pdf' ? <FileText size={16} /> : <Type size={16} />}</span>
                          <div className="vs-doc-info">
                            <strong>{d.name}</strong>
                            <span>
                              {d.status === 'reading' && <><Loader2 size={10} className="vs-spin" /> Reading…</>}
                              {d.status === 'error' && <><AlertCircle size={10} /> {d.error}</>}
                              {d.status === 'ready' && <>{d.pages || 1}p · {fmtBytes(d.size)} · Ready</>}
                              {d.status === 'done' && <>{d.pages || 1}p · {wordCount(d.text)} → {wordCount(d.translated)} words</>}
                            </span>
                          </div>
                          <span className={`vs-doc-status ${d.status}`}>
                            {d.status === 'done' ? <Check size={11} /> : d.status === 'error' ? <AlertCircle size={11} /> : d.status === 'reading' ? <Loader2 size={11} className="vs-spin" /> : 'NEW'}
                          </span>
                          <button className="vs-x" onClick={(e) => { e.stopPropagation(); removeDoc(d.id) }} aria-label="Remove"><X size={13} /></button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* ── DOCUMENT LANGUAGES ── */}
                <section className="vs-card vs-lang-card">
                  <div className="vs-lang-row">
                    <div className="vs-lang-field">
                      <label><Globe2 size={12} /> Document language</label>
                      <select value={docSource} onChange={(e) => setDocSource(e.target.value)}>
                        <option value="Auto">✨ Auto detect</option>
                        {LANGS.map((l) => <option key={l.code} value={l.name}>{l.flag} {l.name}</option>)}
                      </select>
                    </div>
                    <button
                      className="vs-swap"
                      onClick={() => {
                        if (docSource !== 'Auto') { const s = docTarget; setDocTarget(docSource); setDocSource(s) }
                      }}
                      title="Swap languages"
                    ><ArrowRightLeft size={15} /></button>
                    <div className="vs-lang-field">
                      <label><Languages size={12} /> Translate into</label>
                      <select value={docTarget} onChange={(e) => setDocTarget(e.target.value)}>
                        {LANGS.map((l) => <option key={l.code} value={l.name}>{l.flag} {l.name}</option>)}
                      </select>
                    </div>
                    <span className={`vs-auto ${docStatus}`}><Sparkles size={11} /> {docSource === 'Auto' ? 'Auto detect' : docSource} → {docTarget}</span>
                  </div>

                  <div className="vs-doc-run">
                    <div className="vs-doc-run-meta">
                      <span>{readyDocs.length} ready</span>
                      <span>{doneDocs.length} translated</span>
                      <span>{docs.filter((d) => d.status === 'error').length} errors</span>
                    </div>
                    <button className="vs-primary" onClick={translateDocs} disabled={!readyDocs.length || docStatus === 'processing'}>
                      {docStatus === 'processing' ? <Loader2 size={15} className="vs-spin" /> : <Wand2 size={15} />}
                      {docStatus === 'processing' ? `Translating ${docProgress}%` : 'Translate documents'}
                    </button>
                  </div>
                  {docStatus === 'processing' && (
                    <div className="vs-progress"><span style={{ width: `${docProgress}%` }} /></div>
                  )}
                </section>

                {doneDocs.length > 0 && activeDoc ? (
                  <section className="vs-card vs-doc-output" ref={docOutRef}>
                    <div className="vs-card-head">
                      <span className="vs-step-badge">03</span>
                      <div className="vs-card-headtext">
                        <h2>Translated document</h2>
                        <p>Side-by-side preview — copy karein ya TXT me export karein.</p>
                      </div>
                      <div className="vs-doc-actions">
                        <button className="vs-ghost small" onClick={copyDoc}><Copy size={13} /> Copy</button>
                        <button className="vs-dl small" onClick={() => downloadDoc()}><Download size={13} /> TXT</button>
                      </div>
                    </div>

                    {doneDocs.length > 1 && (
                      <div className="vs-doc-tabs">
                        {doneDocs.map((d) => (
                          <button key={d.id} className={activeDoc.id === d.id ? 'on' : ''} onClick={() => setActiveDocId(d.id)}>
                            <FileText size={12} /> {d.name}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="vs-doc-panes">
                      <div className="vs-doc-pane">
                        <div className="vs-doc-pane-head">
                          <span><Globe2 size={11} /> Original · {langName(activeDoc.sourceCode)}</span>
                          <em>{wordCount(activeDoc.text)} words</em>
                        </div>
                        <pre dir={isRtl(activeDoc.sourceCode) ? 'rtl' : 'ltr'}>{activeDoc.text}</pre>
                      </div>
                      <div className="vs-doc-pane translated">
                        <div className="vs-doc-pane-head">
                          <span><Sparkles size={11} /> Translated · {langName(activeDoc.targetCode)}</span>
                          <em>{wordCount(activeDoc.translated)} words</em>
                        </div>

                        <pre dir={isRtl(activeDoc.targetCode) ? 'rtl' : 'ltr'}>{activeDoc.translated}</pre>
                      </div>
                    </div>

                    <div className="vs-doc-footer">
                      <span><CheckCircle2 size={12} /> {activeDoc.pages || 1} page{(activeDoc.pages || 1) > 1 ? 's' : ''} · {langName(activeDoc.sourceCode)} → {langName(activeDoc.targetCode)}</span>
                      <span className="vs-engine-note">{engine === 'on-device' ? 'On-device AI translation' : 'Local demo translation — production API se full AI output'}</span>
                    </div>
                  </section>
                ) : activeDoc?.status === 'ready' ? (
                  <section className="vs-card vs-doc-ready">
                    <span className="vs-empty-icon"><FileText size={20} /></span>
                    <div>
                      <strong>Preview ready — {activeDoc.name}</strong>
                      <p>{activeDoc.pages || 1} page · {wordCount(activeDoc.text)} words. Language detect karke translation start karein.</p>
                    </div>
                  </section>
                ) : null}
              </>
            )}
          </main>

          {showRail && (
            <aside className="vs-rail">
              <section className="vs-rail-card">
                <div className="vs-rail-head"><span><Download size={13} /> Export hub</span><em>Ready</em></div>
                {tab === 'voice' && output ? (
                  <div className="vs-export-list">
                    <button onClick={downloadWav}>
                      <span className="vs-export-ic audio"><Music size={15} /></span>
                      <span>Dubbed audio<small>WAV · {fmtSecs(output.seconds)}</small></span>
                      <Download size={13} />
                    </button>
                    <button onClick={downloadSrt}>
                      <span className="vs-export-ic"><FileText size={15} /></span>
                      <span>Subtitles<small>SRT · {output.targetLang}</small></span>
                      <Download size={13} />
                    </button>
                    <button onClick={downloadTranscript}>
                      <span className="vs-export-ic"><Type size={15} /></span>
                      <span>Transcript<small>TXT · original + translation</small></span>
                      <Download size={13} />
                    </button>
                  </div>
                ) : (
                  <div className="vs-export-list">
                    <button onClick={() => downloadDoc()}>
                      <span className="vs-export-ic"><FileText size={15} /></span>
                      <span>Translated document<small>TXT · {langName(activeDoc?.targetCode || langCode(docTarget))}</small></span>
                      <Download size={13} />
                    </button>
                    <button onClick={copyDoc}>
                      <span className="vs-export-ic"><Copy size={15} /></span>
                      <span>Copy translation<small>Clipboard · full text</small></span>
                      <Copy size={12} />
                    </button>
                  </div>
                )}
              </section>
            </aside>
          )}
        </div>
      </div>

      {toast && <div className="vs-toast"><Check size={13} /> {toast}</div>}
    </div>
  )
}
