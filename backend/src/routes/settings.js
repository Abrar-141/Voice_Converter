const express = require('express')
const router = express.Router()
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const User = require('../models/User')

/* ── auth: Bearer token → req.user ── */
const requireUser = async (req, res, next) => {
  try {
    const header = req.headers.authorization || ''
    const token = header.startsWith('Bearer ') ? header.slice(7) : ''
    if (!token) return res.status(401).json({ error: 'Missing auth token' })
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    const user = await User.findById(payload.id)
    if (!user) return res.status(401).json({ error: 'User not found' })
    req.user = user
    next()
  } catch (err) {
    res.status(401).json({ error: 'Session expired — please log in again' })
  }
}

const ALLOWED_SECTIONS = ['audio', 'voice', 'privacy', 'appearance', 'history', 'billing']
const cleanText = (value, max = 200) => String(value ?? '').slice(0, max)

const publicProfile = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  phone: u.phone || '',
  username: u.username || '',
  bio: u.bio || '',
  avatar: u.avatar || '',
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

/* GET /api/settings/export — full JSON backup */
router.get('/export', requireUser, (req, res) => {
  res.json({
    exportedAt: new Date().toISOString(),
    profile: publicProfile(req.user),
    settings: req.user.settings || {},
  })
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

module.exports = router
