const express = require('express')
const router = express.Router()
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const User = require('../models/User')
const Meeting = require('../models/Meeting')

/* ── auth: Bearer token → req.user ── */
const requireUser = async (req, res, next) => {
  try {
    const header = req.headers.authorization || ''
    const token = header.startsWith('Bearer ') ? header.slice(7) : ''
    if (!token) return res.status(401).json({ error: 'Missing auth token' })
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    const user = await User.findById(payload.id)
    if (!user) return res.status(401).json({ error: 'User not found' })
    /* "logout everywhere" ke baad purane tokens reject */
    if (Number(payload.ver || 0) !== Number(user.tokenVersion || 0)) {
      return res.status(401).json({ error: 'Session expired — please log in again' })
    }
    req.user = user
    req.sid = payload.sid || ''
    next()
  } catch (err) {
    res.status(401).json({ error: 'Session expired — please log in again' })
  }
}

const ALLOWED_SECTIONS = ['audio', 'voice', 'privacy', 'appearance', 'history', 'billing', 'notifications']
const cleanText = (value, max = 200) => String(value ?? '').slice(0, max)

const publicProfile = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  phone: u.phone || '',
  username: u.username || '',
  bio: u.bio || '',
  avatar: u.avatar || '',
  emailVerified: Boolean(u.emailVerified),
  createdAt: u.createdAt,
})

/* GET /api/settings — profile + every section */
router.get('/', requireUser, (req, res) => {
  res.json({ profile: publicProfile(req.user), settings: req.user.settings || {} })
})

/* PATCH /api/settings/profile */
router.patch('/profile', requireUser, async (req, res) => {
  try {
    const { name, phone, username, bio, avatar } = req.body || {}
    if (name !== undefined) {
      const clean = cleanText(name, 60).trim()
      if (clean.length < 2) return res.status(400).json({ error: 'Display name must be at least 2 characters' })
      req.user.name = clean
    }
    if (phone !== undefined) req.user.phone = cleanText(phone, 32).trim()
    if (username !== undefined) {
      const clean = cleanText(username, 30).replace(/^@/, '').replace(/[^a-zA-Z0-9._-]/g, '').toLowerCase()
      if (clean && clean.length < 3) return res.status(400).json({ error: 'Username must be at least 3 characters' })
      req.user.username = clean
    }
    if (bio !== undefined) req.user.bio = cleanText(bio, 300)
    if (avatar !== undefined) {
      const value = String(avatar || '')
      if (value && !value.startsWith('data:image/')) return res.status(400).json({ error: 'Avatar must be an image' })
      if (value.length > 600000) return res.status(413).json({ error: 'Avatar is too large (max ~450 KB)' })
      req.user.avatar = value
    }
    await req.user.save()
    res.json({ profile: publicProfile(req.user) })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/* PATCH /api/settings/account/password */
router.patch('/account/password', requireUser, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {}
    if (!currentPassword || !newPassword) return res.status(400).json({ error: 'Current and new password are required' })
    if (String(newPassword).length < 6) return res.status(400).json({ error: 'New password must be at least 6 characters' })
    const ok = await bcrypt.compare(String(currentPassword), req.user.password)
    if (!ok) return res.status(401).json({ error: 'Current password is incorrect' })
    req.user.password = await bcrypt.hash(String(newPassword), 10)
    await req.user.save()
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/* PATCH /api/settings/:section — save one section independently */
router.patch('/:section', requireUser, async (req, res) => {
  const section = String(req.params.section || '')
  if (!ALLOWED_SECTIONS.includes(section)) return res.status(400).json({ error: `Unknown section "${section}"` })
  try {
    const body = req.body || {}
    if (typeof body !== 'object' || Array.isArray(body)) return res.status(400).json({ error: 'Body must be an object' })
    const json = JSON.stringify(body)
    if (json.length > 20000) return res.status(413).json({ error: 'Section payload too large' })
    req.user.settings = { ...(req.user.settings || {}), [section]: body }
    req.user.markModified('settings')
    await req.user.save()
    res.json({ section, value: req.user.settings[section], settings: req.user.settings })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/* GET /api/settings/export — full JSON backup (real data) */
router.get('/export', requireUser, async (req, res) => {
  try {
    const email = String(req.user.email || '').toLowerCase().trim()
    const meetings = email
      ? await Meeting.find({ $or: [{ hostEmail: email }, { attendeeEmail: email }] })
        .sort({ endedAt: -1, createdAt: -1 }).limit(200).lean()
      : []
    res.json({
      exportedAt: new Date().toISOString(),
      profile: publicProfile(req.user),
      settings: req.user.settings || {},
      billing: {
        plan: req.user.plan || 'free',
        points: Number(req.user.points || 0),
        usage: req.user.usage || {},
        credits: req.user.credits || {},
        pointsDaily: req.user.pointsDaily || {},
        pointsHistory: req.user.pointsHistory || [],
      },
      meetings: meetings.map((m) => ({
        roomId: m.roomId,
        title: m.title,
        startedAt: m.startedAt,
        endedAt: m.endedAt,
        durationSecs: m.durationSecs,
        participants: m.participants,
        languages: m.languages,
        recordings: (m.recordings || []).map((r) => ({ id: r.id, secs: r.secs, size: r.size })),
      })),
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/* DELETE /api/settings/account — permanent delete (password + confirm) */
router.delete('/account', requireUser, async (req, res) => {
  try {
    const { password, confirm } = req.body || {}
    if (String(confirm || '').trim().toUpperCase() !== 'DELETE') {
      return res.status(400).json({ error: 'Type DELETE to confirm' })
    }
    const ok = await bcrypt.compare(String(password || ''), req.user.password)
    if (!ok) return res.status(401).json({ error: 'Password is incorrect' })
    await User.findByIdAndDelete(req.user._id)
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/* ══════════════ real sessions (devices) ══════════════ */
const sessionView = (s, sid) => ({
  id: s.id,
  device: s.device || 'Unknown device',
  browser: s.browser || '',
  os: s.os || '',
  ip: s.ip || '',
  createdAt: s.createdAt,
  lastSeen: s.lastSeen,
  current: s.id === sid,
})

/* GET /api/settings/sessions */
router.get('/sessions', requireUser, async (req, res) => {
  try {
    /* current session ka lastSeen refresh */
    const idx = (req.user.sessions || []).findIndex((s) => s.id === req.sid)
    if (idx >= 0) {
      req.user.sessions[idx].lastSeen = new Date()
      req.user.markModified('sessions')
      await req.user.save()
    }
    res.json({ sessions: (req.user.sessions || []).map((s) => sessionView(s, req.sid)) })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/* DELETE /api/settings/sessions/all — har device se logout (tokenVersion bump) */
router.delete('/sessions/all', requireUser, async (req, res) => {
  try {
    req.user.sessions = []
    req.user.tokenVersion = Number(req.user.tokenVersion || 0) + 1
    req.user.markModified('sessions')
    await req.user.save()
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/* DELETE /api/settings/sessions — baqi devices logout (current chalta rahega) */
router.delete('/sessions', requireUser, async (req, res) => {
  try {
    req.user.sessions = (req.user.sessions || []).filter((s) => s.id === req.sid)
    req.user.markModified('sessions')
    await req.user.save()
    res.json({ ok: true, sessions: req.user.sessions.map((s) => sessionView(s, req.sid)) })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/* DELETE /api/settings/sessions/:id — ek device logout */
router.delete('/sessions/:id', requireUser, async (req, res) => {
  try {
    const id = String(req.params.id || '')
    if (id === req.sid) return res.status(400).json({ error: 'Ye current device hai — Logout use karo' })
    req.user.sessions = (req.user.sessions || []).filter((s) => s.id !== id)
    req.user.markModified('sessions')
    await req.user.save()
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/* ══════════════ real activity (meetings + recordings) ══════════════ */
const fmtTime = (d) => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
const fmtDate = (d) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
const fmtDur = (secs) => {
  const s = Math.max(0, Math.round(Number(secs) || 0))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}
const bytesLabel = (bytes) => {
  const b = Number(bytes) || 0
  if (b >= 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`
  if (b >= 1024) return `${(b / 1024).toFixed(1)} KB`
  return `${b} B`
}

/* GET /api/settings/activity */
router.get('/activity', requireUser, async (req, res) => {
  try {
    const email = String(req.user.email || '').toLowerCase().trim()
    const meetings = email
      ? await Meeting.find({ $or: [{ hostEmail: email }, { attendeeEmail: email }] })
        .sort({ endedAt: -1, createdAt: -1 }).limit(60).lean()
      : []

    const logs = meetings.map((m) => ({
      id: String(m._id),
      roomId: m.roomId || '',
      name: m.title || m.hostName || m.attendeeName || 'Meeting',
      date: fmtDate(m.endedAt || m.startedAt || m.createdAt),
      time: fmtTime(m.endedAt || m.startedAt || m.createdAt),
      duration: fmtDur(m.durationSecs || 0),
      durationSecs: Number(m.durationSecs || 0),
      participants: Number(m.participants || 1),
      pair: `${m.languages?.speak || '—'} → ${m.languages?.listen || '—'}`,
      transcriptLines: Number(m.stats?.lines || 0),
      recordings: (m.recordings || []).length,
    }))

    const recordings = []
    meetings.forEach((m) => {
      (m.recordings || []).forEach((r) => {
        recordings.push({
          id: `${m._id}-${r.id}`,
          meetingId: String(m._id),
          recId: r.id,
          name: m.title || 'Meeting recording',
          date: `${fmtDate(r.createdAt || m.endedAt || m.createdAt)} · ${fmtDur(r.secs || 0)}`,
          size: bytesLabel(r.size || 0),
          sizeBytes: Number(r.size || 0),
          secs: Number(r.secs || 0),
        })
      })
    })

    const totalBytes = recordings.reduce((n, r) => n + r.sizeBytes, 0)
    const totalSecs = logs.reduce((n, l) => n + l.durationSecs, 0)
    res.json({
      logs,
      recordings,
      storage: {
        meetings: logs.length,
        recordings: recordings.length,
        minutes: Math.round(totalSecs / 60),
        bytes: totalBytes,
        size: bytesLabel(totalBytes),
      },
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/* DELETE /api/settings/activity — meeting history delete (confirm: DELETE) */
router.delete('/activity', requireUser, async (req, res) => {
  try {
    if (String(req.body?.confirm || '').trim().toUpperCase() !== 'DELETE') {
      return res.status(400).json({ error: 'Confirm ke liye DELETE likho' })
    }
    const email = String(req.user.email || '').toLowerCase().trim()
    if (!email) return res.json({ ok: true, deleted: 0 })
    const out = await Meeting.deleteMany({ $or: [{ hostEmail: email }, { attendeeEmail: email }] })
    res.json({ ok: true, deleted: out.deletedCount || 0 })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/* DELETE /api/settings/sections — saari preferences reset */
router.delete('/sections', requireUser, async (req, res) => {
  try {
    req.user.settings = {}
    req.user.markModified('settings')
    await req.user.save()
    res.json({ ok: true, settings: {} })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

module.exports = router
