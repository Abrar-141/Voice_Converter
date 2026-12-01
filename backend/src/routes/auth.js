const express = require('express')
const router = express.Router()
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const User = require('../models/User')
const { sendCodeEmail, sendWelcomeEmail, mailConfig } = require('../services/mailer')

const crypto = require('crypto')

/* token mein session-id + tokenVersion — "logout everywhere" se purane tokens invalid */
const signToken = (user, sid) => jwt.sign(
  { id: String(user._id), ver: Number(user.tokenVersion || 0), sid },
  process.env.JWT_SECRET,
  { expiresIn: '7d' },
)

/* user-agent se device info (real sessions — demo data nahi) */
const parseAgent = (agent = '') => {
  const ua = String(agent)
  const browser = /Edg\//i.test(ua) ? 'Edge'
    : /OPR\//i.test(ua) ? 'Opera'
      : /Chrome\//i.test(ua) ? 'Chrome'
        : /Firefox\//i.test(ua) ? 'Firefox'
          : /Safari\//i.test(ua) ? 'Safari'
            : 'Browser'
  const os = /Windows NT/i.test(ua) ? 'Windows'
    : /Android/i.test(ua) ? 'Android'
      : /iPhone|iPad|iPod/i.test(ua) ? 'iOS'
        : /Mac OS X/i.test(ua) ? 'macOS'
          : /Linux/i.test(ua) ? 'Linux'
            : 'Unknown OS'
  const device = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) ? 'Mobile' : 'Desktop'
  return { browser, os, device }
}

/* login/signup par session DB mein save karo */
const recordSession = async (user, req) => {
  const agent = String(req.headers['user-agent'] || '')
  const meta = parseAgent(agent)
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim()
  const sid = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`
  const session = {
    id: sid, ...meta, ip,
    userAgent: agent.slice(0, 400),
    createdAt: new Date(),
    lastSeen: new Date(),
  }
  user.sessions = Array.isArray(user.sessions) ? user.sessions : []
  user.sessions.push(session)
  if (user.sessions.length > 8) user.sessions = user.sessions.slice(-8)   // max 8 devices
  user.markModified('sessions')
  await user.save()
  return sid
}

const publicUser = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  phone: u.phone,
  username: u.username || '',
  bio: u.bio || '',
  avatar: u.avatar || '',
  emailVerified: Boolean(u.emailVerified),
  plan: u.plan || 'free',
})

const normalizeEmail = (value) => {
  const raw = String(value || '').toLowerCase().trim()
  if (!raw) return ''
  return raw.includes('@') ? raw : `${raw}@gmail.com`
}

// POST /api/auth/signup — create account (saves to DB)
router.post('/signup', async (req, res) => {
  try {
    const { name, email, password, phone } = req.body
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email and password are required' })
    }
    const cleanEmail = normalizeEmail(email)
    const exists = await User.findOne({ email: cleanEmail })
    if (exists) {
      return res.status(409).json({ error: 'An account with this email already exists' })
    }
    const hashed = await bcrypt.hash(password, 10)
    const user = await User.create({ name, email: cleanEmail, phone: phone || '', password: hashed })
    const sid = await recordSession(user, req)
    /* welcome email (SMTP configured ho to) — fail ho jaye to signup rukna nahi chahiye */
    sendWelcomeEmail({ to: user.email, name: user.name }).catch(() => {})
    res.status(201).json({ token: signToken(user, sid), user: publicUser(user) })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// POST /api/auth/login — accepts full email, username/name, or email local part
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body
    if (!email || !password) {
      return res.status(400).json({ error: 'Email/username and password are required' })
    }

    const raw = String(email).toLowerCase().trim()
    const localPart = raw.split('@')[0]

    /* full email, email local part (any domain), or account name */
    const allUsers = await User.find({}).limit(500)
    const users = allUsers.filter((user) => {
      const mail = String(user.email || '').toLowerCase()
      const name = String(user.name || '').toLowerCase()
      return mail === raw
        || mail === `${raw}@gmail.com`
        || mail.split('@')[0] === localPart
        || name === localPart
    })

    if (users.length === 0) {
      return res.status(401).json({
        error: `No account found for "${raw}". Use the email you signed up with or the name on the account.`,
      })
    }

    for (const user of users) {
      const ok = await bcrypt.compare(password, user.password)
      if (ok) {
        const sid = await recordSession(user, req)
        return res.json({ token: signToken(user, sid), user: publicUser(user) })
      }
    }

    return res.status(401).json({
      error: 'Password is incorrect for this account. Forgot it? Reset with the backend reset-password script.',
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/* ── 6-digit email codes (demo: no mail service, code returned as devCode) ── */
const CODES = new Map()
const CODE_TTL = 10 * 60 * 1000
const MAX_TRIES = 5
const newCode = () => String(Math.floor(100000 + Math.random() * 900000))

/* code-send rate limit (spam rok) */
const SENT_LOG = new Map()
const RATE_WINDOW = 10 * 60 * 1000
const RATE_MAX = 5
const tooManySends = (key) => {
  const now = Date.now()
  const list = (SENT_LOG.get(key) || []).filter((t) => now - t < RATE_WINDOW)
  SENT_LOG.set(key, list)
  if (list.length >= RATE_MAX) return Math.ceil((RATE_WINDOW - (now - list[0])) / 1000)
  list.push(now)
  return 0
}

const checkCode = (email, purpose, code) => {
  const key = `${purpose}:${email}`
  const entry = CODES.get(key)
  if (!entry) return { error: 'Request a new code' }
  if (Date.now() > entry.expires) { CODES.delete(key); return { error: 'Code expired — request a new one' } }
  if (entry.tries >= MAX_TRIES) { CODES.delete(key); return { error: 'Too many attempts — request a new code' } }
  if (String(code || '').trim() !== entry.code) { entry.tries += 1; return { error: 'Incorrect code — check the email again' } }
  CODES.delete(key)
  return { ok: true }
}

// POST /api/auth/request-code — { email, purpose: signup|reset }
router.post('/request-code', async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email)
    const purpose = req.body?.purpose === 'reset' ? 'reset' : 'signup'
    if (!email) return res.status(400).json({ error: 'Email is required' })

    const account = await User.findOne({ email }).select('name')
    if (purpose === 'reset' && !account) return res.status(404).json({ error: 'No account found for this email' })

    /* spam protection: 10 min mein max 5 codes per email */
    const wait = tooManySends(`${purpose}:${email}`)
    if (wait) return res.status(429).json({ error: `Bohat zyada attempts — ${wait} second baad try karo` })

    /* signup code: /signup hi duplicate account block karta hai — yahan resend allowed */
    const code = newCode()
    CODES.set(`${purpose}:${email}`, { code, expires: Date.now() + CODE_TTL, tries: 0 })

    /* asli email bhejo (SMTP configured ho to) */
    const mail = await sendCodeEmail({ to: email, code, purpose, name: account?.name || '' })

    const allowDevCode = String(process.env.ALLOW_DEV_CODE ?? 'true') !== 'false'
    res.json({
      sent: true,
      email,
      purpose,
      delivered: Boolean(mail.ok),
      expiresIn: 600,
      ...(mail.ok
        ? {}
        : {
          deliveryError: mail.reason || 'send-failed',
          hint: mail.reason === 'not-configured'
            ? 'MAIL_USER / MAIL_PASS backend/.env mein set karo (Gmail App Password)'
            : 'Email send nahi hui — backend logs dekho',
          ...(allowDevCode ? { devCode: code } : {}),
        }),
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// GET /api/auth/mail-status — email configured hai ya nahi (secrets nahi dikhte)
router.get('/mail-status', (_req, res) => {
  res.json(mailConfig())
})

// POST /api/auth/verify-code — { email, purpose, code }
router.post('/verify-code', async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email)
    const purpose = req.body?.purpose === 'reset' ? 'reset' : 'signup'
    const result = checkCode(email, purpose, req.body?.code)
    if (result.error) return res.status(400).json({ error: result.error })
    /* signup code verify hua → email DB mein verified mark karo */
    if (purpose === 'signup') {
      await User.updateOne({ email }, { $set: { emailVerified: true } })
    }
    res.json({ verified: true, email, purpose })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// POST /api/auth/reset-password — { email, code, password }
router.post('/reset-password', async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email)
    const password = String(req.body?.password || '')
    if (!email || !password) return res.status(400).json({ error: 'Email and new password are required' })
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' })
    const result = checkCode(email, 'reset', req.body?.code)
    if (result.error) return res.status(400).json({ error: result.error })
    const user = await User.findOne({ email })
    if (!user) return res.status(404).json({ error: 'No account found for this email' })
    user.password = await bcrypt.hash(password, 10)
    await user.save()
    res.json({ ok: true, email })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

module.exports = router
