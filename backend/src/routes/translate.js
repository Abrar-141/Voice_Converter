const express = require('express')
const router = express.Router()

/**
 * POST /api/translate
 * body: { text, source: 'auto'|code, target: code }
 * Free providers (no API key): Google gtx → MyMemory fallback.
 * Long documents are chunked, cached in memory, and translated sequentially.
 */

const MAX_CHUNK = 1800
const CACHE = new Map()
const CACHE_MAX = 240

const cacheGet = (key) => {
  if (!CACHE.has(key)) return null
  const value = CACHE.get(key)
  CACHE.delete(key)
  CACHE.set(key, value)
  return value
}
const cacheSet = (key, value) => {
  CACHE.set(key, value)
  if (CACHE.size > CACHE_MAX) CACHE.delete(CACHE.keys().next().value)
}

const chunkText = (text, max = MAX_CHUNK) => {
  if (text.length <= max) return [text]
  const chunks = []
  let rest = text
  while (rest.length > max) {
    let cut = rest.lastIndexOf('\n', max)
    if (cut < max * 0.45) cut = rest.lastIndexOf('. ', max)
    if (cut < max * 0.45) cut = rest.lastIndexOf(' ', max)
    if (cut <= 0) cut = max
    chunks.push(rest.slice(0, cut + 1))
    rest = rest.slice(cut + 1)
  }
  if (rest) chunks.push(rest)
  return chunks
}

const withTimeout = async (run, ms = 12000) => {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), ms)
  try {
    return await run(ctrl.signal)
  } finally {
    clearTimeout(timer)
  }
}

const LANG_RE = /^[a-z]{2}(-[a-z]{2,4})?$/

const googleChunk = (chunk, source, target) => withTimeout(async (signal) => {
  const sl = LANG_RE.test(source) ? source : 'auto'
  const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&dt=t'
    + `&sl=${encodeURIComponent(sl)}&tl=${encodeURIComponent(target)}`
    + `&q=${encodeURIComponent(chunk)}`
  const res = await fetch(url, {
    signal,
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125 Safari/537.36' },
  })
  if (!res.ok) throw new Error(`google-${res.status}`)
  const data = await res.json()
  const out = Array.isArray(data?.[0]) ? data[0].map((seg) => (Array.isArray(seg) ? seg[0] : '')).join('') : ''
  if (!out.trim()) throw new Error('google-empty')
  return { text: out, detected: typeof data?.[2] === 'string' ? data[2] : sl }
})

const myMemoryChunk = (chunk, source, target) => withTimeout(async (signal) => {
  const sl = LANG_RE.test(source) ? source : 'en'
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunk.slice(0, 480))}`
    + `&langpair=${encodeURIComponent(sl)}|${encodeURIComponent(target)}`
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`mymemory-${res.status}`)
  const data = await res.json()
  const out = data?.responseData?.translatedText
  if (!out || /MYMEMORY WARNING|INVALID SOURCE|QUERY LENGTH/i.test(out)) throw new Error('mymemory-empty')
  return { text: out, detected: sl }
})

router.post('/', async (req, res) => {
  const text = String(req.body?.text || '')
  const target = String(req.body?.target || '').toLowerCase().trim()
  const source = String(req.body?.source || 'auto').toLowerCase().trim() || 'auto'

  if (!text.trim()) return res.status(400).json({ error: 'text is required' })
  if (!LANG_RE.test(target)) return res.status(400).json({ error: 'target must be a language code like en / ur / hi' })
  if (source === target) return res.json({ translated: text, detected: source, target, provider: 'none' })

  const key = `${source}|${target}|${text.length}|${text.slice(0, 160)}`
  const cached = cacheGet(key)
  if (cached) return res.json({ ...cached, cached: true })

  const chunks = chunkText(text)
  const parts = []
  let detected = ''
  let provider = 'google'

  for (const chunk of chunks) {
    let result = null
    try {
      result = await googleChunk(chunk, source, target)
    } catch {
      try {
        result = await myMemoryChunk(chunk, source, target)
        provider = 'mymemory'
      } catch {
        result = null
      }
    }
    if (!result) return res.status(502).json({ error: 'translation provider unavailable — demo fallback chalega' })
    if (!detected && result.detected && result.detected !== 'auto') detected = result.detected
    parts.push(result.text)
    if (chunks.length > 1) await new Promise((r) => setTimeout(r, 120))
  }

  const payload = { translated: parts.join(''), detected: detected || (source === 'auto' ? '' : source), target, provider, chunks: chunks.length }
  cacheSet(key, payload)
  res.json(payload)
})

// GET /api/translate/status — quick provider health probe
router.get('/status', async (_req, res) => {
  try {
    const out = await googleChunk('hello', 'en', 'ur')
    res.json({ ok: true, provider: 'google', sample: out.text })
  } catch {
    try {
      const out = await myMemoryChunk('hello', 'en', 'ur')
      res.json({ ok: true, provider: 'mymemory', sample: out.text })
    } catch (err) {
      res.status(502).json({ ok: false, error: err.message })
    }
  }
})

module.exports = router
