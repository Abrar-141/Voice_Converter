import { useCallback, useEffect, useRef, useState } from 'react'
import {
  FileText, Languages, Mic, Square, ArrowLeftRight,
  Copy, Check, Sparkles, ArrowRight, RotateCcw, AudioLines, Loader2,
  AlertTriangle, Type,
} from 'lucide-react'
import '../css/LiveVoiceTools.css'
import apiClient from '../api/client'

const LANGS = [
  { name: 'Detect Language', code: 'auto', locale: 'en-US' },
  { name: 'English', code: 'en', locale: 'en-US' },
  { name: 'Hindi', code: 'hi', locale: 'hi-IN' },
  { name: 'Urdu', code: 'ur', locale: 'ur-PK' },
  { name: 'Spanish', code: 'es', locale: 'es-ES' },
  { name: 'French', code: 'fr', locale: 'fr-FR' },
  { name: 'Arabic', code: 'ar', locale: 'ar-SA' },
  { name: 'Japanese', code: 'ja', locale: 'ja-JP' },
  { name: 'German', code: 'de', locale: 'de-DE' },
  { name: 'Chinese', code: 'zh', locale: 'zh-CN' },
  { name: 'Portuguese', code: 'pt', locale: 'pt-PT' },
  { name: 'Russian', code: 'ru', locale: 'ru-RU' },
  { name: 'Turkish', code: 'tr', locale: 'tr-TR' },
  { name: 'Korean', code: 'ko', locale: 'ko-KR' },
  { name: 'Italian', code: 'it', locale: 'it-IT' },
]

const SAMPLE = 'Hello, how are you?'

const PHRASEBOOK = {
  hello: {
    English: 'Hello', Hindi: 'नमस्ते', Urdu: 'سلام', Spanish: 'Hola', French: 'Bonjour',
    Arabic: 'مرحبا', Japanese: 'こんにちは', German: 'Hallo', Chinese: '你好',
    Portuguese: 'Olá', Russian: 'Привет', Turkish: 'Merhaba', Korean: '안녕하세요', Italian: 'Ciao',
  },
  'hello how are you': {
    English: 'Hello, how are you?', Spanish: 'Hola, ¿cómo estás?', French: 'Bonjour, comment ça va ?',
    Hindi: 'नमस्ते, आप कैसे हैं?', Urdu: 'سلام، آپ کیسے ہیں؟', Arabic: 'مرحبا، كيف حالك؟',
    German: 'Hallo, wie geht es dir?', Portuguese: 'Olá, como você está?', Turkish: 'Merhaba, nasılsın?',
  },
  'how are you': {
    English: 'How are you?', Spanish: '¿Cómo estás?', French: 'Comment ça va ?', Hindi: 'आप कैसे हैं?',
    Urdu: 'آپ کیسے ہیں؟', Arabic: 'كيف حالك؟', German: 'Wie geht es dir?', Portuguese: 'Como você está?',
  },
  'thank you': {
    English: 'Thank you', Spanish: 'Gracias', French: 'Merci', Hindi: 'धन्यवाद', Urdu: 'شکریہ',
    Arabic: 'شكرا', German: 'Danke', Japanese: 'ありがとう', Chinese: '谢谢', Korean: '감사합니다',
  },
  'good morning': {
    English: 'Good morning', Spanish: 'Buenos días', French: 'Bonjour', Hindi: 'सुप्रभात',
    Urdu: 'صبح بخیر', Arabic: 'صباح الخير', German: 'Guten Morgen', Portuguese: 'Bom dia',
  },
  'nice to meet you': {
    English: 'Nice to meet you', Spanish: 'Mucho gusto', French: 'Enchanté', Hindi: 'आपसे मिलकर खुशी हुई',
    Urdu: 'آپ سے مل کر خوشی ہوئی', Arabic: 'سعيد بلقائك', German: 'Freut mich',
  },
}

const getLang = (name) => LANGS.find((l) => l.name === name) || LANGS[1]
const baseCode = (lang) => (lang.code === 'auto' ? 'en' : lang.code)

const detectByScript = (text) => {
  if (/[\u0600-\u06FF]/.test(text)) return /[ٹڈڑںھے]/.test(text) ? 'Urdu' : 'Arabic'
  if (/[\u0900-\u097F]/.test(text)) return 'Hindi'
  if (/[\u3040-\u30FF]/.test(text)) return 'Japanese'
  if (/[\uAC00-\uD7AF]/.test(text)) return 'Korean'
  if (/[\u4E00-\u9FFF]/.test(text)) return 'Chinese'
  if (/[\u0400-\u04FF]/.test(text)) return 'Russian'
  if (/[ñ¿¡]/i.test(text)) return 'Spanish'
  if (/[àâçèéêëîïôùûüÿœ]/i.test(text)) return 'French'
  if (/[äöüß]/i.test(text)) return 'German'
  return 'English'
}

const localTranslate = (text, targetName) => {
  const key = String(text || '').toLowerCase().replace(/[.,!?;:'"¿¡]/g, '').replace(/\s+/g, ' ').trim()
  return PHRASEBOOK[key]?.[targetName] || ''
}

async function detectLanguage(text) {
  if ('LanguageDetector' in window) {
    try {
      const availability = await window.LanguageDetector.availability()
      if (availability === 'available' || availability === 'readily') {
        const detector = await window.LanguageDetector.create()
        const result = await detector.detect(text)
        const code = result?.[0]?.detectedLanguage
        detector.destroy?.()
        const found = LANGS.find((l) => l.code === code)
        if (found) return found.name
      }
    } catch { /* fall back to script detection */ }
  }
  return detectByScript(text)
}

async function translateText(text, sourceName, targetName) {
  const detected = sourceName === 'Detect Language' ? await detectLanguage(text) : sourceName
  const sourceLang = getLang(detected)
  const targetLang = getLang(targetName)
  if (sourceLang.code === targetLang.code) return { text, detected, engine: 'Same language' }

  if ('Translator' in window) {
    try {
      const options = { sourceLanguage: baseCode(sourceLang), targetLanguage: targetLang.code }
      const availability = await window.Translator.availability(options)
      if (availability === 'available' || availability === 'readily') {
        const translator = await window.Translator.create(options)
        const result = await translator.translate(text)
        translator.destroy?.()
        if (result) return { text: result, detected, engine: 'On-device' }
      }
    } catch { /* fall through to the live API */ }
  }

  /* 1) hamara backend (Google gtx + MyMemory fallback) — sabse reliable */
  try {
    const { data } = await apiClient.post('/api/translate', {
      text,
      source: baseCode(sourceLang),
      target: targetLang.code,
    }, { timeout: 15000 })
    const out = String(data?.translated || '').trim()
    if (out) {
      const detName = LANGS.find((l) => l.code === (data?.detected || ''))?.name
      return { text: out, detected: detName || detected, engine: 'Server' }
    }
  } catch { /* fall through to the public API */ }

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 7000)
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${baseCode(sourceLang)}|${targetLang.code}`
    const response = await fetch(url, { signal: controller.signal })
    clearTimeout(timer)
    const data = await response.json()
    const result = String(data?.responseData?.translatedText || '').trim()
    if (result) {
      return { text: result.replace(/&amp;/g, '&').replace(/&#39;/g, "'"), detected, engine: 'Live API' }
    }
  } catch { /* fall through to the offline phrasebook */ }

  const offline = localTranslate(text, targetName)
  if (offline) return { text: offline, detected, engine: 'Offline preview' }
  return {
    error: 'Live translation is unavailable right now. Check your connection, or try a sample phrase.',
    detected,
  }
}

const hasSpeechRecognition = () => typeof window !== 'undefined'
  && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)

export default function LiveVoiceTools() {
  const [sourceLang, setSourceLang] = useState('Detect Language')
  const [targetLang, setTargetLang] = useState('Spanish')
  const [twoWay, setTwoWay] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [interim, setInterim] = useState('')
  const [translated, setTranslated] = useState('')
  const [backText, setBackText] = useState('')
  const [detected, setDetected] = useState('')
  const [engine, setEngine] = useState('')
  const [listening, setListening] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [inputMode, setInputMode] = useState(() => (hasSpeechRecognition() ? 'speak' : 'write'))
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const recognitionRef = useRef(null)
  const transcriptRef = useRef('')
  const lastRunRef = useRef('')
  const runRef = useRef(null)
  const runTimer = useRef(null)
  const inputRef = useRef(null)
  const resultRef = useRef(null)
  const pressStartRef = useRef(0)

  const speechSupported = hasSpeechRecognition()

  const runNow = useCallback(async (raw) => {
    const text = String(raw ?? transcriptRef.current).trim()
    if (!text) {
      setError('Press the mic or type something first.')
      return
    }
    setError('')
    setNotice('')
    lastRunRef.current = text

    setProcessing(true)
    try {
      const result = await translateText(text, sourceLang, targetLang)
      if (result.error) {
        setError(result.error)
        setTranslated('')
        setBackText('')
        setEngine('')
        return
      }
      setTranslated(result.text)
      setDetected(result.detected || '')
      setEngine(result.engine || '')
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 120)
      if (twoWay && result.detected && result.detected !== targetLang) {
        const back = await translateText(result.text, targetLang, result.detected)
        setBackText(back.text || '')
      } else {
        setBackText('')
      }
    } catch {
      setError('Translation failed. Please try again.')
    } finally {
      setProcessing(false)
    }
  }, [sourceLang, targetLang, twoWay])

  useEffect(() => { runRef.current = runNow }, [runNow])

  const buildRecognition = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) return null
    const rec = new SR()
    rec.continuous = true
    rec.interimResults = true
    rec.onresult = (event) => {
      let finalText = ''
      let interimText = ''
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const part = event.results[i][0]?.transcript || ''
        if (event.results[i].isFinal) finalText += `${part} `
        else interimText += part
      }
      if (finalText.trim()) {
        const next = `${transcriptRef.current} ${finalText}`.replace(/\s+/g, ' ').trim()
        transcriptRef.current = next
        setTranscript(next)
        clearTimeout(runTimer.current)
        runTimer.current = setTimeout(() => runRef.current?.(next), 550)
      }
      setInterim(interimText)
    }
    rec.onerror = (event) => {
      if (event.error === 'aborted' || event.error === 'no-speech') return
      setError(event.error === 'not-allowed'
        ? 'Microphone permission is blocked. Allow mic access and try again.'
        : `Live microphone error: ${event.error}`)
      setListening(false)
      recognitionRef.current = null
    }
    rec.onend = () => {
      setListening(false)
      setInterim('')
      const text = transcriptRef.current.trim()
      if (text && text !== lastRunRef.current) runRef.current?.(text)
    }
    recognitionRef.current = rec
    return rec
  }

  const startListening = () => {
    if (listening) return
    setError('')
    setNotice('')
    setCopied(false)
    transcriptRef.current = ''
    lastRunRef.current = ''
    setTranscript('')
    setInterim('')
    setTranslated('')
    setBackText('')
    setDetected('')
    setEngine('')
    /* purana instance band karo — warna Chrome "start already running" de deta hai */
    try { recognitionRef.current?.abort() } catch { /* noop */ }
    recognitionRef.current = null

    const rec = buildRecognition()
    if (!rec) {
      setNotice('Live microphone is not supported in this browser. Type your text below and press Translate.')
      inputRef.current?.focus()
      return
    }
    rec.lang = sourceLang === 'Detect Language' ? (navigator.language || 'en-US') : getLang(sourceLang).locale
    try {
      rec.start()
      setListening(true)
    } catch (err) {
      if (err?.name !== 'InvalidStateError') setError('Could not start the microphone. Please try again.')
    }
  }

  const stopListening = () => {
    try { recognitionRef.current?.stop() } catch { /* already stopped */ }
    setListening(false)
  }

  const cancelEverything = () => {
    clearTimeout(runTimer.current)
    try {
      const rec = recognitionRef.current
      if (rec) { rec.onend = null; rec.abort() }
    } catch { /* noop */ }
    setListening(false)
  }

  useEffect(() => () => {
    clearTimeout(runTimer.current)
    try {
      const rec = recognitionRef.current
      if (rec) { rec.onend = null; rec.onerror = null; rec.abort() }
    } catch { /* noop */ }
  }, [])

  const swapLanguages = () => {
    const from = sourceLang === 'Detect Language' ? (detected || 'English') : sourceLang
    setSourceLang(targetLang)
    setTargetLang(from)
    setTranslated('')
    setBackText('')
    setDetected('')
    setEngine('')
  }

  const onTranscriptChange = (e) => {
    const value = e.target.value
    transcriptRef.current = value
    setTranscript(value)
  }

  const autoTranslatePasted = () => {
    if (listening) return
    setTimeout(() => {
      const value = String(inputRef.current?.value || '').trim()
      const text = value || transcriptRef.current.trim()
      if (!text) return
      transcriptRef.current = text
      setTranscript(text)
      runRef.current?.(text)
    }, 220)
  }

  const changeSource = (value) => {
    setSourceLang(value)
    setError('')
    setTranslated('')
    setBackText('')
    setDetected('')
    setEngine('')
  }

  const changeTarget = (value) => {
    setTargetLang(value)
    setError('')
    setTranslated('')
    setBackText('')
    setEngine('')
  }

  const clearAll = () => {
    cancelEverything()
    clearTimeout(runTimer.current)
    transcriptRef.current = ''
    lastRunRef.current = ''
    setTranscript('')
    setInterim('')
    setTranslated('')
    setBackText('')
    setDetected('')
    setEngine('')
    setError('')
    setNotice('')
    setCopied(false)
  }

  const useSample = () => {
    clearAll()
    transcriptRef.current = SAMPLE
    setTranscript(SAMPLE)
    runNow(SAMPLE)
  }

  const copyResult = async () => {
    const text = translated
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setNotice('Clipboard is blocked in this browser.')
    }
  }

  const startPress = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.preventDefault()
    /* click = toggle, hold = push-to-talk */
    if (listening) { stopListening(); return }
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* noop */ }
    pressStartRef.current = Date.now()
    startListening()
  }

  const endPress = (event) => {
    event.preventDefault()
    /* sirf hold-release par stop karo; quick click me mic on rehta hai */
    if (Date.now() - pressStartRef.current > 500) stopListening()
  }

  const changeInputMode = (mode) => {
    if (mode === inputMode) return
    if (mode === 'write') {
      stopListening()
      setInputMode('write')
      setTimeout(() => inputRef.current?.focus(), 80)
    } else {
      setInputMode('speak')
    }
  }

  const focusWriter = () => {
    inputRef.current?.focus()
    inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const targetOptions = LANGS.filter((l) => l.code !== 'auto')
  const words = transcript.trim() ? transcript.trim().split(/\s+/).length : 0
  const micHint = listening
    ? 'Listening — release to finish'
    : processing
      ? 'Processing your voice…'
      : translated || transcript
        ? 'Press and hold to talk again'
        : 'Press and hold to talk'

  return (
    <section className="lv-widget">
      <div className="lv-card">
        <div className="lv-hero">
          <span className="lv-eyebrow"><AudioLines size={12} /> Live Translation</span>
          <h1>Live Translation</h1>
          <p>What would you like to do today? Translate your voice — speak or write.</p>
        </div>

        <div className="lv-method" role="group" aria-label="Input method">
          <button
            type="button"
            className={`lv-method-btn ${inputMode === 'speak' ? 'on' : ''}`}
            onClick={() => changeInputMode('speak')}
            disabled={!speechSupported}
            title={speechSupported ? 'Use your microphone' : 'Microphone is unavailable in this browser'}
          >
            <Mic size={14} /> Speak
          </button>
          <button
            type="button"
            className={`lv-method-btn ${inputMode === 'write' ? 'on' : ''}`}
            onClick={() => changeInputMode('write')}
          >
            <Type size={14} /> Write
          </button>
        </div>

        <div className="lv-controls">
          <label className="lv-lang">
            <span>Speak in</span>
            <div className="lv-select-wrap">
              <AudioLines size={14} />
              <select
                value={sourceLang}
                onChange={(e) => changeSource(e.target.value)}
                disabled={listening}
                aria-label="Source language"
              >
                {LANGS.map((l) => <option key={l.code} value={l.name}>{l.name}</option>)}
              </select>
            </div>
          </label>

          <button
            type="button"
            className="lv-swap"
            onClick={swapLanguages}
            title="Swap languages"
            aria-label="Swap languages"
          >
            <ArrowLeftRight size={16} />
          </button>

          <label className="lv-lang">
            <span>Translate to</span>
            <div className="lv-select-wrap">
              <Languages size={14} />
              <select
                value={targetLang}
                onChange={(e) => changeTarget(e.target.value)}
                disabled={listening}
                aria-label="Target language"
              >
                {targetOptions.map((l) => <option key={l.code} value={l.name}>{l.name}</option>)}
              </select>
            </div>
          </label>
        </div>

        <div className="lv-twoway">
          <div>
            <span>Two-way translation</span>
            <small>Automatically translate the reply back</small>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={twoWay}
            aria-label="Toggle two-way translation"
            className={`lv-switch ${twoWay ? 'on' : ''}`}
            onClick={() => setTwoWay((v) => !v)}
          >
            <span />
          </button>
        </div>

        {inputMode === 'speak' ? (
          <div className="lv-stage">
            <div className={`lv-bubble ${listening ? 'on' : ''}`} aria-live="polite">{micHint}</div>

            <button
              type="button"
              className={`lv-mic ${listening ? 'on' : ''}`}
              aria-label={listening ? 'Stop listening' : 'Press and hold to start talking'}
              aria-pressed={listening}
              onPointerDown={startPress}
              onPointerUp={endPress}
              onPointerLeave={(e) => { if (e.buttons) stopListening() }}
              onPointerCancel={endPress}
              onKeyDown={(e) => {
                if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                  e.preventDefault()
                  startListening()
                }
              }}
              onKeyUp={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault()
                  stopListening()
                }
              }}
              onContextMenu={(e) => e.preventDefault()}
            >
              {listening ? <Square size={30} fill="currentColor" /> : <Mic size={34} />}
            </button>

            {listening && (
              <span className="lv-wave" aria-hidden="true">
                <i /><i /><i /><i /><i />
              </span>
            )}

            <p className={`lv-status ${error ? 'error' : ''}`} aria-live="polite">
              {error
                ? <><AlertTriangle size={12} /> {error}</>
                : speechSupported
                  ? 'Live microphone ready · release to stop'
                  : <><Type size={12} /> Mic is unavailable here — switch to Write</>}
            </p>

            {interim && <p className="lv-interim">“{interim}”</p>}
            {notice && <p className="lv-notice"><Type size={12} /> {notice}</p>}
          </div>
        ) : (
          <div className="lv-stage lv-stage-write">
            <span className="lv-write-badge"><Type size={13} /> Write mode</span>
            <p className="lv-write-hint">Type or paste your text in the Original box below, then press Translate.</p>
            <button type="button" className="lv-write-focus" onClick={focusWriter}>
              <Type size={14} /> Open text box
            </button>
            <p className={`lv-status ${error ? 'error' : ''}`} aria-live="polite">
              {error
                ? <><AlertTriangle size={12} /> {error}</>
                : 'No microphone needed — text input works everywhere.'}
            </p>
            {notice && <p className="lv-notice"><Type size={12} /> {notice}</p>}
          </div>
        )}

        <div className="lv-output">
          <div className="lv-pane">
            <header className="lv-pane-head">
              <span><FileText size={13} /> Original transcript</span>
              <em>
                {sourceLang === 'Detect Language'
                  ? detected ? `Detected: ${detected}` : 'Auto detect'
                  : sourceLang}
              </em>
            </header>
            <textarea
              ref={inputRef}
              value={transcript}
              onChange={onTranscriptChange}
              onPaste={autoTranslatePasted}
              onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') runNow() }}
              placeholder="Live transcript appears here — you can also type or paste text…"
              aria-label="Transcript"
              spellCheck={false}
            />
            <footer className="lv-pane-foot">
              <span>{words} {words === 1 ? 'word' : 'words'}</span>
              <div className="lv-pane-foot-actions">
                <button type="button" className="lv-mini" onClick={useSample}>
                  <Sparkles size={11} /> Try sample
                </button>
              </div>
            </footer>
          </div>

          <div className="lv-pane result" ref={resultRef}>
            <header className="lv-pane-head">
              <span><Languages size={13} /> Translation · {targetLang}</span>
              {engine && <em>{engine}</em>}
            </header>

              <div className="lv-result-body">
                {processing ? (
                  <div className="lv-processing"><Loader2 size={18} className="lv-spin" /> Translating live…</div>
                ) : translated ? (
                  <p className="lv-translated" dir={targetLang === 'Urdu' || targetLang === 'Arabic' ? 'rtl' : 'ltr'}>
                    {translated}
                  </p>
                ) : (
                  <div className="lv-empty">
                    <AudioLines size={24} />
                    <p>Your {targetLang} translation will appear here.</p>
                    <span>Paste text on the left and it translates automatically — or type and press Translate.</span>
                  </div>
                )}

                {twoWay && backText && (
                  <div className="lv-back">
                    <span>Back to {detected || sourceLang}</span>
                    <p>{backText}</p>
                  </div>
                )}
              </div>

              <footer className="lv-pane-foot">
                <button type="button" className="lv-mini" onClick={copyResult} disabled={!translated}>
                  {copied ? <Check size={11} /> : <Copy size={11} />} {copied ? 'Copied' : 'Copy'}
                </button>
              </footer>
            </div>
        </div>

        <div className="lv-runrow">
          <button
            type="button"
            className="lv-run"
            onClick={() => runNow()}
            disabled={processing || !transcript.trim()}
          >
            {processing ? <Loader2 size={15} className="lv-spin" /> : <ArrowRight size={15} />}
            {processing ? 'Processing…' : 'Translate'}
          </button>
          <button type="button" className="lv-clear" onClick={clearAll} title="Clear everything">
            <RotateCcw size={14} /> Clear
          </button>
          {!speechSupported && <span className="lv-type-hint"><Type size={12} /> Write mode available</span>}
        </div>
      </div>
    </section>
  )
}
