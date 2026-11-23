const express = require('express')
const ChatState = require('../models/ChatState')

const router = express.Router()

const text = (value, max = 4000) => String(value ?? '').slice(0, max)
const cleanOwner = (value) => text(value, 200).toLowerCase().trim()

const sanitizeMessages = (list) => (Array.isArray(list) ? list : [])
  .slice(-800)
  .map((m) => ({
    msgId: text(m?.id ?? m?.msgId, 60),
    me: !!m?.me,
    system: !!m?.system,
    name: text(m?.name, 80),
    text: text(m?.text, 6000),
    caption: text(m?.caption, 2000),
    original: text(m?.original, 6000),
    translated: text(m?.translated, 6000),
    time: text(m?.time, 40),
    read: !!m?.read,
    voice: !!m?.voice,
    secs: Math.max(0, Number(m?.secs) || 0),
    transcript: text(m?.transcript, 2000),
    /* keep small inline images, drop blob: URLs (they die on reload anyway) */
    image: /^data:image\//.test(String(m?.image || '')) && String(m.image).length <= 500000
      ? String(m.image)
      : '',
    docName: text(m?.doc?.name, 160),
    docSize: text(m?.doc?.size, 40),
  }))

const sanitizeThreads = (threads) => {
  if (!threads || typeof threads !== 'object' || Array.isArray(threads)) return {}
  const out = {}
  Object.keys(threads).slice(0, 200).forEach((key) => {
    const safeKey = text(key, 80).replace(/[.$]/g, '')
    if (!safeKey) return
    out[safeKey] = sanitizeMessages(threads[key])
  })
  return out
}

const sanitizeContacts = (list) => (Array.isArray(list) ? list : [])
  .slice(0, 200)
  .map((c) => ({
    contactId: text(c?.id ?? c?.contactId, 80),
    name: text(c?.name, 120),
    username: text(c?.username, 80),
    speaks: text(c?.speaks, 40) || 'English',
    online: c?.online !== false,
    blocked: !!c?.blocked,
    unread: Math.max(0, Number(c?.unread) || 0),
    last: text(c?.last, 200),
    lastTime: text(c?.time ?? c?.lastTime, 40),
    bg: text(c?.bg, 200),
  }))
  .filter((c) => c.contactId)

const sanitizeCalls = (list) => (Array.isArray(list) ? list : [])
  .slice(0, 150)
  .map((c) => ({
    callId: text(c?.id ?? c?.callId, 80),
    contactId: text(c?.contactId, 80),
    name: text(c?.name, 120),
    mode: c?.mode === 'video' ? 'video' : 'voice',
    type: ['outgoing', 'incoming', 'missed'].includes(c?.type) ? c.type : 'outgoing',
    duration: text(c?.duration, 20),
    durationSecs: Math.max(0, Number(c?.durationSecs) || 0),
    startedAt: c?.startedAt ? new Date(c.startedAt) : new Date(),
    endedAt: c?.endedAt ? new Date(c.endedAt) : new Date(),
  }))
  .filter((c) => c.callId || c.name)

/* GET /api/chat?ownerKey=… — everything this user needs for the page */
router.get('/', async (req, res) => {
  try {
    const ownerKey = cleanOwner(req.query.ownerKey)
    if (!ownerKey) return res.status(400).json({ error: 'ownerKey is required' })
    const state = await ChatState.findOne({ ownerKey }).lean()
    if (!state) {
      return res.json({ profile: { name: '', username: '' }, contacts: [], threads: {}, prefs: {}, calls: [] })
    }
    res.json(state)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/* PUT /api/chat — save profile + friends + chat threads + call log */
router.put('/', async (req, res) => {
  try {
    const body = req.body || {}
    const ownerKey = cleanOwner(body.ownerKey)
    if (!ownerKey) return res.status(400).json({ error: 'ownerKey is required' })
    const state = await ChatState.findOneAndUpdate(
      { ownerKey },
      {
        $set: {
          ownerKey,
          profile: {
            name: text(body.profile?.name, 60),
            username: text(body.profile?.username, 40).toLowerCase(),
          },
          contacts: sanitizeContacts(body.contacts),
          threads: sanitizeThreads(body.threads),
          prefs: body.prefs && typeof body.prefs === 'object' && !Array.isArray(body.prefs) ? body.prefs : {},
          calls: sanitizeCalls(body.calls),
        },
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, lean: true },
    )
    res.json(state)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/* DELETE /api/chat?ownerKey=… — wipe this user's chat data */
router.delete('/', async (req, res) => {
  try {
    const ownerKey = cleanOwner(req.query.ownerKey)
    if (!ownerKey) return res.status(400).json({ error: 'ownerKey is required' })
    await ChatState.deleteOne({ ownerKey })
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

module.exports = router
