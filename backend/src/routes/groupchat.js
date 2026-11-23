const express = require('express')
const GroupChat = require('../models/GroupChat')

const router = express.Router()

const text = (value, max = 4000) => String(value ?? '').slice(0, max)
const cleanOwner = (value) => text(value, 200).toLowerCase().trim()

const sanitizeMembers = (list) => (Array.isArray(list) ? list : [])
  .slice(0, 200)
  .map((m) => ({ name: text(m?.name, 120), lang: text(m?.lang, 40) || 'English' }))
  .filter((m) => m.name)

const sanitizeGroups = (list) => (Array.isArray(list) ? list : [])
  .slice(0, 100)
  .map((g) => ({
    groupId: text(g?.id ?? g?.groupId, 80),
    name: text(g?.name, 120),
    emoji: text(g?.emoji, 8) || '💬',
    /* group image: 256px jpeg data URL hi allow */
    image: /^data:image\//.test(String(g?.image || '')) && String(g.image).length <= 400000
      ? String(g.image)
      : '',
    color: text(g?.color, 40),
    code: text(g?.code, 40),
    unread: Math.max(0, Number(g?.unread) || 0),
    admin: g?.admin !== false,
    members: sanitizeMembers(g?.members),
  }))
  .filter((g) => g.groupId)

const sanitizeMessages = (list) => (Array.isArray(list) ? list : [])
  .slice(-800)
  .map((m) => ({
    msgId: text(m?.id ?? m?.msgId, 60),
    me: !!m?.me,
    system: !!m?.system,
    name: text(m?.name, 80),
    text: text(m?.text, 6000),
    original: text(m?.original, 6000),
    translated: text(m?.translated, 6000),
    time: text(m?.time, 40),
    read: !!m?.read,
    voice: !!m?.voice,
    secs: Math.max(0, Number(m?.secs) || 0),
    transcript: text(m?.transcript, 2000),
    image: /^data:image\//.test(String(m?.image || '')) && String(m.image).length <= 500000
      ? String(m.image)
      : '',
    docName: text(m?.doc?.name, 160),
    docSize: text(m?.doc?.size, 40),
  }))

const sanitizeThreads = (threads) => {
  if (!threads || typeof threads !== 'object' || Array.isArray(threads)) return {}
  const out = {}
  Object.keys(threads).slice(0, 120).forEach((key) => {
    const safeKey = text(key, 80).replace(/[.$]/g, '')
    if (!safeKey) return
    out[safeKey] = sanitizeMessages(threads[key])
  })
  return out
}

/* GET /api/groupchat?ownerKey=… */
router.get('/', async (req, res) => {
  try {
    const ownerKey = cleanOwner(req.query.ownerKey)
    if (!ownerKey) return res.status(400).json({ error: 'ownerKey is required' })
    const state = await GroupChat.findOne({ ownerKey }).lean()
    if (!state) return res.json({ groups: [], threads: {}, prefs: {} })
    res.json(state)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/* PUT /api/groupchat — save groups + messages + prefs */
router.put('/', async (req, res) => {
  try {
    const body = req.body || {}
    const ownerKey = cleanOwner(body.ownerKey)
    if (!ownerKey) return res.status(400).json({ error: 'ownerKey is required' })
    const state = await GroupChat.findOneAndUpdate(
      { ownerKey },
      {
        $set: {
          ownerKey,
          groups: sanitizeGroups(body.groups),
          threads: sanitizeThreads(body.threads),
          prefs: body.prefs && typeof body.prefs === 'object' && !Array.isArray(body.prefs) ? body.prefs : {},
        },
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, lean: true },
    )
    res.json(state)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/* DELETE /api/groupchat?ownerKey=… */
router.delete('/', async (req, res) => {
  try {
    const ownerKey = cleanOwner(req.query.ownerKey)
    if (!ownerKey) return res.status(400).json({ error: 'ownerKey is required' })
    await GroupChat.deleteOne({ ownerKey })
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

module.exports = router
