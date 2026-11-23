/* Meeting transcript helpers: speech translation, TXT export and print-to-PDF. */

const LANG_LOCALES = {
  English: 'en-US',
  Hindi: 'hi-IN',
  Urdu: 'ur-PK',
  Spanish: 'es-ES',
  French: 'fr-FR',
  Arabic: 'ar-SA',
  Japanese: 'ja-JP',
  German: 'de-DE',
  Chinese: 'zh-CN',
  Portuguese: 'pt-PT',
  Russian: 'ru-RU',
  Turkish: 'tr-TR',
  Korean: 'ko-KR',
  Italian: 'it-IT',
}

export const langLocale = (name) => LANG_LOCALES[name] || 'en-US'
const langCode = (name) => langLocale(name).split('-')[0]

export const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}[char]))

export const fmtDuration = (secs = 0) => {
  const total = Math.max(0, Math.round(Number(secs) || 0))
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/* Browser Translator API → MyMemory fallback. Returns '' when unavailable. */
const MM_CHUNK = 460
const splitText = (text, size = MM_CHUNK) => {
  if (text.length <= size) return [text]
  const parts = []
  let rest = text
  while (rest.length > size) {
    let cut = rest.lastIndexOf('. ', size)
    if (cut < size * 0.4) cut = rest.lastIndexOf(' ', size)
    if (cut <= 0) cut = size
    parts.push(rest.slice(0, cut + 1))
    rest = rest.slice(cut + 1)
  }
  if (rest) parts.push(rest)
  return parts
}

export async function translateMeetingText(text, sourceName, targetName) {
  const clean = String(text || '').trim()
  const source = langCode(sourceName)
  const target = langCode(targetName)
  if (!clean || !sourceName || !targetName || source === target) return ''

  try {
    if (typeof window !== 'undefined' && 'Translator' in window) {
      const options = { sourceLanguage: source, targetLanguage: target }
      const availability = await window.Translator.availability?.(options)
      if (availability === 'available' || availability === 'readily') {
        const translator = await window.Translator.create(options)
        const result = await translator.translate(clean)
        translator.destroy?.()
        if (result?.trim()) return result.trim()
      }
    }
  } catch { /* fall through to the public API */ }

  /* MyMemory: 500-char limit → chunks me translate */
  try {
    const parts = splitText(clean)
    const out = []
    for (const part of parts) {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 7000)
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(part)}&langpair=${source}|${target}`
      const response = await fetch(url, { signal: controller.signal })
      clearTimeout(timer)
      if (!response.ok) return ''
      const data = await response.json()
      const piece = String(data?.responseData?.translatedText || '')
        .replace(/&amp;/g, '&')
        .replace(/&#39;/g, "'")
        .trim()
      if (!piece || /MYMEMORY WARNING|INVALID SOURCE|QUERY LENGTH/i.test(piece)) return ''
      out.push(piece)
      if (parts.length > 1) await new Promise((r) => setTimeout(r, 150))
    }
    return out.join('').trim()
  } catch {
    return ''
  }
}

const lineLabel = (line) => {
  const kind = line?.kind === 'chat' ? ' [chat]' : ''
  return `[${line?.time || ''}] ${line?.speaker || 'Speaker'} (${line?.lang || '—'})${kind}`
}

export function transcriptToText(meeting = {}) {
  const lines = Array.isArray(meeting.transcript) ? meeting.transcript : []
  const started = meeting.startedAt ? new Date(meeting.startedAt) : null
  const header = [
    'Voice Converter — Meeting Script',
    '',
    `Meeting: ${meeting.title || `Meeting ${meeting.roomId || ''}`}`,
    `Room: ${meeting.roomId || '—'}`,
    `Date: ${started && !Number.isNaN(started.getTime()) ? started.toLocaleString() : '—'}`,
    `Duration: ${fmtDuration(meeting.durationSecs ?? meeting.seconds ?? 0)}`,
    `Participants: ${meeting.participants || 1}`,
    `Languages: ${meeting.speakLang || '—'} ⇄ ${meeting.listenLang || '—'}`,
    '',
    `Transcript (${lines.length} lines)`,
    '─'.repeat(48),
  ]
  const body = lines.map((line, i) => {
    const translated = line?.translated ? `\n   → ${line.translated}` : ''
    return `${i + 1}. ${lineLabel(line)}: ${line?.text || ''}${translated}`
  })
  return [...header, ...(body.length ? body : ['(No spoken words were captured.)'])].join('\n')
}

export function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

export function downloadTextFile(filename, text) {
  triggerDownload(new Blob([text], { type: 'text/plain;charset=utf-8' }), filename)
}

/* Opens a print-ready window — choose “Save as PDF” in the browser dialog. */
export function printTranscript(meeting = {}) {
  if (typeof window === 'undefined') return false
  const lines = Array.isArray(meeting.transcript) ? meeting.transcript : []
  const started = meeting.startedAt ? new Date(meeting.startedAt) : null
  const rows = lines.length
    ? lines.map((line) => `
      <li>
        <div class="meta">
          <strong>${escapeHtml(line?.speaker || 'Speaker')}</strong>
          <span>${escapeHtml(line?.time || '')}</span>
          <em>${escapeHtml(line?.lang || '')}</em>
          ${line?.kind === 'chat' ? '<b>chat</b>' : ''}
        </div>
        <p>${escapeHtml(line?.text || '')}</p>
        ${line?.translated ? `<p class="tr">${escapeHtml(line.translated)}</p>` : ''}
      </li>`).join('')
    : '<li class="empty">No spoken words were captured.</li>'

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Meeting Script ${escapeHtml(meeting.roomId || '')}</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; max-width: 760px; margin: 34px auto; padding: 0 18px; color: #111; line-height: 1.55; }
    h1 { margin: 0 0 4px; font-size: 22px; }
    .sub { margin: 0 0 18px; color: #555; font-size: 12px; }
    h2 { margin: 22px 0 10px; font-size: 13px; color: #2563eb; text-transform: uppercase; letter-spacing: .07em; }
    ol { margin: 0; padding-left: 20px; }
    li { margin: 0 0 12px; break-inside: avoid; }
    .meta { display: flex; gap: 8px; align-items: baseline; font-size: 11px; color: #666; }
    .meta strong { color: #111; font-size: 12px; }
    .meta b { color: #2563eb; font-size: 10px; text-transform: uppercase; }
    p { margin: 2px 0 0; font-size: 13px; }
    .tr { color: #444; font-style: italic; }
    .empty { color: #666; font-style: italic; }
    @media print { body { margin: 0; } }
  </style>
</head>
<body>
  <h1>Voice Converter — Meeting Script</h1>
  <p class="sub">
    ${escapeHtml(meeting.title || `Meeting ${meeting.roomId || ''}`)} ·
    Room ${escapeHtml(meeting.roomId || '—')} ·
    ${started && !Number.isNaN(started.getTime()) ? escapeHtml(started.toLocaleString()) : '—'} ·
    ${escapeHtml(fmtDuration(meeting.durationSecs ?? meeting.seconds ?? 0))} ·
    ${escapeHtml(String(meeting.participants || 1))} participants ·
    ${escapeHtml(meeting.speakLang || '—')} ⇄ ${escapeHtml(meeting.listenLang || '—')}
  </p>
  <h2>Full transcript (${lines.length} lines)</h2>
  <ol>${rows}</ol>
</body>
</html>`

  const win = window.open('', '_blank', 'width=920,height=860')
  if (!win) return false
  win.document.open()
  win.document.write(html)
  win.document.close()
  win.focus()
  setTimeout(() => {
    try { win.print() } catch { /* user can print manually */ }
  }, 450)
  return true
}


