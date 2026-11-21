const express = require('express')
const router = express.Router()
const Language = require('../models/Language')

const DEFAULTS = [
  { order: 1,  name: 'English',    native: 'English',   glyph: 'A',  color: '#3b82f6' },
  { order: 2,  name: 'Hindi',      native: 'हिन्दी',      glyph: 'अ',  color: '#f97316' },
  { order: 3,  name: 'Urdu',       native: 'اردو',       glyph: 'ا',  color: '#10b981' },
  { order: 4,  name: 'Spanish',    native: 'Español',   glyph: 'E',  color: '#f59e0b' },
  { order: 5,  name: 'French',     native: 'Français',  glyph: 'F',  color: '#8b5cf6' },
  { order: 6,  name: 'Arabic',     native: 'العربية',    glyph: 'ع',  color: '#22c55e' },
  { order: 7,  name: 'Japanese',   native: '日本語',      glyph: '日', color: '#ec4899' },
  { order: 8,  name: 'German',     native: 'Deutsch',   glyph: 'D',  color: '#14b8a6' },
  { order: 9,  name: 'Chinese',    native: '中文',        glyph: '中', color: '#ef4444' },
  { order: 10, name: 'Portuguese', native: 'Português', glyph: 'P',  color: '#84cc16' },
  { order: 11, name: 'Russian',    native: 'Русский',   glyph: 'Р',  color: '#06b6d4' },
  { order: 12, name: 'Turkish',    native: 'Türkçe',    glyph: 'T',  color: '#a855f7' },
  { order: 13, name: 'Korean',     native: '한국어',      glyph: '한', color: '#6366f1' },
  { order: 14, name: 'Italian',    native: 'Italiano',  glyph: 'I',  color: '#eab308' },
]

// GET /api/languages — marquee languages in order (seed defaults if empty)
router.get('/', async (req, res) => {
  try {
    let items = await Language.find().sort('order')
    if (items.length === 0) items = await Language.insertMany(DEFAULTS)
    res.json(items)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// POST /api/languages — add a language (order = last + 1)
router.post('/', async (req, res) => {
  try {
    const { name, native, glyph, color } = req.body
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'name is required' })
    }
    const last = await Language.findOne().sort('-order')
    const item = await Language.create({
      name: String(name).trim(),
      native: native || String(name).trim(),
      glyph: glyph || String(name).trim().charAt(0).toUpperCase(),
      color: color || '#3b82f6',
      order: (last?.order ?? 0) + 1,
    })
    res.status(201).json(item)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// PUT /api/languages/:id — update name / native / glyph / color / order
router.put('/:id', async (req, res) => {
  try {
    const { name, native, glyph, color, order } = req.body
    const item = await Language.findByIdAndUpdate(
      req.params.id,
      {
        ...(name !== undefined && { name }),
        ...(native !== undefined && { native }),
        ...(glyph !== undefined && { glyph }),
        ...(color !== undefined && { color }),
        ...(order !== undefined && { order }),
      },
      { new: true, runValidators: true }
    )
    if (!item) return res.status(404).json({ error: 'Language not found' })
    res.json(item)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// DELETE /api/languages/:id — remove a language from the marquee
router.delete('/:id', async (req, res) => {
  try {
    const item = await Language.findByIdAndDelete(req.params.id)
    if (!item) return res.status(404).json({ error: 'Language not found' })
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

module.exports = router
