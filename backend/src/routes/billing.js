const express = require('express')
const router = express.Router()
const jwt = require('jsonwebtoken')
const User = require('../models/User')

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

/* plans — Free, Monthly (Rs 3,000), 6 months, 1 year (PKR, discounted) */
const TIERS = [
  {
    id: 'free', name: 'Free', price: 0, currency: 'PKR', period: 'forever', days: 0,
    tagline: 'Everything free, forever — no card needed',
    minutes: 45, badge: 'Always free',
    features: [
      '45 free minutes (live voice translation)',
      'Basic text chat + transcripts',
      'Meetings: 10 min · 2 people',
      'Chats: up to 4 friends · calls locked',
      'Groups: 1 group · 4 members',
      'Studio: 60s video · 3 dubs · 2 files · 5 texts',
      '30-day history',
      'Points: 0 (earn with any paid plan)',
    ],
  },
  {
    id: 'monthly', name: 'Monthly', price: 3000, currency: 'PKR', period: '/month', days: 30,
    tagline: 'Full access for one month — renews every 30 days',
    minutes: 400, badge: 'Most popular',
    features: [
      'Everything in Free, plus',
      '400 minutes / month',
      'Unlimited-feel chat + phone & video calls',
      '100 friends · 10 groups · 50 members',
      'Meetings: 60 min · 10 people',
      'Studio: 10-min video · 100 dubs · 100 files',
      'Welcome bonus: 100 points',
      'Renews monthly — unused plan perks reset at month end',
    ],
  },
  {
    id: 'half-year', name: '6 Months', price: 15300, wasPrice: 18000, currency: 'PKR',
    period: '/6 months', days: 180,
    tagline: 'Best value — 15% off, 6 months of full access',
    minutes: 1400, badge: 'Save 15%',
    features: [
      'Everything in Monthly, plus',
      '1,400 minutes / month',
      '300 friends · 25 groups · 100 members',
      'Meetings: 120 min · 20 people',
      'Studio: 20-min video · 300 dubs · 300 files',
      'Scheduled meetings + host controls',
      'Welcome bonus: 300 points',
      'Priority translation queue',
    ],
  },
  {
    id: 'yearly', name: '1 Year', price: 25200, wasPrice: 36000, currency: 'PKR',
    period: '/year', days: 365,
    tagline: 'Maximum saving — 30% off, a full year of access',
    minutes: 4000, badge: 'Save 30%',
    features: [
      'Everything in 6 Months, plus',
      '4,000 minutes / month',
      '1,000 friends · 50 groups · 200 members',
      'Meetings: 180 min · 50 people',
      'Studio: 60-min video · 1,000 dubs · 1,000 files',
      'AI meeting notes + summaries',
      'Lowest latency priority voice',
      'Welcome bonus: 600 points',
    ],
  },
]

const PACKS = [
  { minutes: 100, price: 500, currency: 'PKR' },
  { minutes: 300, price: 1200, currency: 'PKR' },
  { minutes: 500, price: 1800, currency: 'PKR' },
]

const DAY = 24 * 60 * 60 * 1000

/* meeting + chat limits per plan (free = 10 min · 2 people · 4 friends · no calls · 1 group · 4 members) */
const PLAN_LIMITS = {
  free: { meetingMinutes: 10, participants: 2, contacts: 4, calls: false, groups: 1, groupMembers: 4, videoSeconds: 60, dubVideos: 3, docFiles: 2, docTexts: 5 },
  monthly: { meetingMinutes: 60, participants: 10, contacts: 100, calls: true, groups: 10, groupMembers: 50, videoSeconds: 600, dubVideos: 100, docFiles: 100, docTexts: 200 },
  'half-year': { meetingMinutes: 120, participants: 20, contacts: 300, calls: true, groups: 25, groupMembers: 100, videoSeconds: 1200, dubVideos: 300, docFiles: 300, docTexts: 600 },
  yearly: { meetingMinutes: 180, participants: 50, contacts: 1000, calls: true, groups: 50, groupMembers: 200, videoSeconds: 3600, dubVideos: 1000, docFiles: 1000, docTexts: 2000 },
}

/* subscription welcome points + duration per plan */
const PLAN_BONUS = { monthly: 100, 'half-year': 300, yearly: 600 }
const PLAN_DAYS = { monthly: 30, 'half-year': 180, yearly: 365 }

/* ══════════════════ POINTS ENGINE ══════════════════
   Har plan ka daily points (free 0, yearly 600).
   Points usage par kam hote hain aur jo din app band raha (koi activity nahi)
   uske liye IDLE_DECAY points expire ho jate hain — is tarah balance roz
   kam hota rehta hai aur app band hone par bhi hisaab sahi rehta hai.          */
const POINTS_PER_DAY = { free: 0, monthly: 100, 'half-year': 300, yearly: 600 }
const POINT_COST = { minute: 1, translation: 1, dub: 5, file: 2 }
const IDLE_DECAY = Math.max(0, Number(process.env.POINTS_IDLE_DECAY || 10)) // per missed day
const HISTORY_MAX = 30

const dayKey = (date = new Date()) => date.toISOString().slice(0, 10)
const dayDiff = (fromKey, toKey) => {
  const a = Date.parse(`${fromKey}T00:00:00Z`)
  const b = Date.parse(`${toKey}T00:00:00Z`)
  if (!a || !b) return 0
  return Math.max(0, Math.round((b - a) / DAY))
}
const pointsOf = (user) => Math.max(0, Number(user?.points ?? 0))

const pushHistory = (user, entry) => {
  const list = Array.isArray(user.pointsHistory) ? user.pointsHistory.slice() : []
  const next = list.filter((row) => row && row.date !== entry.date)
  next.push(entry)
  next.sort((a, b) => String(a.date).localeCompare(String(b.date)))
  user.pointsHistory = next.slice(-HISTORY_MAX)
  user.markModified('pointsHistory')
}

/* ledger ko aaj tak le aao — beech ke din = app off → decay */
const rollPoints = (user) => {
  const today = dayKey()
  const plan = String(user.plan || 'free')
  const allowance = POINTS_PER_DAY[plan] || 0
  const daily = (user.pointsDaily && typeof user.pointsDaily === 'object') ? user.pointsDaily : {}

  if (!daily.date) {
    user.pointsDaily = { date: today, spent: 0, expired: 0, allowance }
    user.markModified('pointsDaily')
    return true
  }
  if (String(daily.date) === today) {
    if (Number(daily.allowance || 0) !== allowance) {
      user.pointsDaily.allowance = allowance
      user.markModified('pointsDaily')
      return true
    }
    return false
  }

  /* pichle din ka snapshot history mein */
  pushHistory(user, {
    date: String(daily.date),
    spent: Number(daily.spent || 0),
    expired: Number(daily.expired || 0),
    balance: pointsOf(user),
  })

  /* kitne din app band raha (aaj ko chhod kar) */
  const missed = Math.max(0, dayDiff(String(daily.date), today) - 1)
  let balance = pointsOf(user)
  for (let i = missed; i >= 1; i--) {
    const key = dayKey(new Date(Date.now() - i * DAY))
    const cut = Math.min(balance, IDLE_DECAY)
    balance -= cut
    if (cut > 0) pushHistory(user, { date: key, spent: 0, expired: cut, balance })
  }
  user.points = balance
  user.pointsDaily = { date: today, spent: 0, expired: 0, allowance }
  user.markModified('pointsDaily')
  return true
}

/* usage ka cost nikaal kar points minus karo */
const spendPoints = (user, usage = {}) => {
  const minutes = Math.max(0, Number(usage.minutes || 0))
  const translations = Math.max(0, Number(usage.translations || 0))
  const dubs = Math.max(0, Number(usage.dubs || 0))
  const files = Math.max(0, Number(usage.files || 0))

  const cost = Math.ceil(minutes) * POINT_COST.minute
    + translations * POINT_COST.translation
    + dubs * POINT_COST.dub
    + files * POINT_COST.file

  const before = pointsOf(user)
  const spent = Math.min(before, cost)
  user.points = before - spent
  if (!user.pointsDaily || typeof user.pointsDaily !== 'object') {
    user.pointsDaily = { date: dayKey(), spent: 0, expired: 0, allowance: POINTS_PER_DAY[String(user.plan || 'free')] || 0 }
  }
  user.pointsDaily.spent = Number(user.pointsDaily.spent || 0) + spent
  user.markModified('pointsDaily')
  return { cost, spent, shortfall: cost - spent, balance: user.points }
}


/* har user ko trial defaults mil jayein (purane users bhi) */
const ensureBilling = async (user) => {
  let dirty = false
  if (!user.plan) { user.plan = 'free'; dirty = true }
  /* purane plan ids → naye PKR plans */
  if (user.plan === 'pro') { user.plan = 'monthly'; dirty = true }
  if (user.plan === 'team') { user.plan = 'half-year'; dirty = true }
  /* subscription khatam → sab paid perks hata kar free par wapas */
  const renewsAt = user.usage?.renewsAt ? new Date(user.usage.renewsAt).getTime() : 0
  if (user.plan !== 'free' && renewsAt && renewsAt < Date.now()) {
    user.plan = 'free'
    user.points = 0
    user.usage = { minutesUsed: 0, minutesLimit: 45, periodStart: new Date(), renewsAt: new Date(Date.now() + 30 * DAY) }
    dirty = true
  }
  if (!user.usage?.minutesLimit) {
    user.usage = { minutesUsed: 0, minutesLimit: 45, periodStart: new Date(), renewsAt: new Date(Date.now() + 30 * DAY) }
    dirty = true
  }
  if (!user.credits || typeof user.credits.minutes !== 'number') { user.credits = { minutes: 0 }; dirty = true }
  if (typeof user.points !== 'number') { user.points = 0; dirty = true }
  /* reward points sirf subscription ke saath — free plan par 0 */
  if ((user.plan || 'free') === 'free' && Number(user.points) !== 0) { user.points = 0; dirty = true }
  if (!user.billing) {
    user.billing = { autoTopUp: false, sponsoredMode: 'host', trialStartedAt: new Date(), invoiceEmail: '' }
    dirty = true
  }
  /* points ledger ko aaj tak roll karo (din badalne par history + idle decay) */
  if (rollPoints(user)) dirty = true
  if (dirty) {
    user.markModified('usage')
    user.markModified('credits')
    user.markModified('billing')
    await user.save()
  }
  return user
}

const snapshot = (user) => {
  const limit = Math.max(1, Number(user.usage?.minutesLimit || 45))
  const used = Math.max(0, Number(user.usage?.minutesUsed || 0))
  const credits = Math.max(0, Number(user.credits?.minutes || 0))
  const remaining = Math.max(0, limit - used) + credits
  return {
    plan: user.plan || 'free',
    usage: {
      minutesUsed: used,
      minutesLimit: limit,
      remaining: Math.max(0, limit - used),
      percent: Math.min(100, Math.round((used / limit) * 100)),
      renewsAt: user.usage?.renewsAt || null,
      periodStart: user.usage?.periodStart || null,
    },
    credits: { minutes: credits },
    points: Math.max(0, Number(user.points ?? 0)),
    pointsInfo: {
      balance: pointsOf(user),
      today: {
        date: user.pointsDaily?.date || '',
        spent: Math.max(0, Number(user.pointsDaily?.spent || 0)),
        expired: Math.max(0, Number(user.pointsDaily?.expired || 0)),
        allowance: Math.max(0, Number(user.pointsDaily?.allowance || 0)),
      },
      history: (Array.isArray(user.pointsHistory) ? user.pointsHistory : []).slice(-14),
      rules: {
        perMinute: POINT_COST.minute,
        perTranslation: POINT_COST.translation,
        perDub: POINT_COST.dub,
        perFile: POINT_COST.file,
        idleDecayPerDay: IDLE_DECAY,
        dailyByPlan: POINTS_PER_DAY,
        redeem: { points: 100, minutes: 30 },
      },
    },
    limits: PLAN_LIMITS[user.plan] || PLAN_LIMITS.free,
    billing: {
      autoTopUp: Boolean(user.billing?.autoTopUp),
      sponsoredMode: user.billing?.sponsoredMode === 'self' ? 'self' : 'host',
      invoiceEmail: user.billing?.invoiceEmail || '',
      trialStartedAt: user.billing?.trialStartedAt || null,
    },
    totalRemaining: remaining,
    tiers: TIERS,
    packs: PACKS,
  }
}


/* GET /api/billing — plan + usage meter + tiers + packs */
router.get('/', requireUser, async (req, res) => {
  try {
    const user = await ensureBilling(req.user)
    res.json(snapshot(user))
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/* POST /api/billing/plan — upgrade / downgrade (demo: no payment gateway) */
router.post('/plan', requireUser, async (req, res) => {
  try {
    const tier = TIERS.find((t) => t.id === String(req.body?.plan || '').toLowerCase())
    if (!tier) return res.status(400).json({ error: 'Unknown plan' })
    const user = await ensureBilling(req.user)
    user.plan = tier.id
    /* welcome points: monthly 100 · 6 months 300 · 1 year 600 · free 0 */
    user.points = PLAN_BONUS[tier.id] || 0
    user.pointsDaily = { date: dayKey(), spent: 0, expired: 0, allowance: POINTS_PER_DAY[tier.id] || 0 }
    user.markModified('pointsDaily')
    const days = PLAN_DAYS[tier.id] || 30
    user.usage = {
      minutesUsed: 0,
      minutesLimit: tier.minutes,
      periodStart: new Date(),
      renewsAt: new Date(Date.now() + days * DAY),
    }
    user.markModified('usage')
    await user.save()
    res.json(snapshot(user))
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/* POST /api/billing/topup — credit pack (auto top-up OFF by default) */
router.post('/topup', requireUser, async (req, res) => {
  try {
    const minutes = Number(req.body?.minutes)
    const pack = PACKS.find((p) => p.minutes === minutes)
    if (!pack) return res.status(400).json({ error: 'Choose a valid credit pack (100 / 300 / 500)' })
    const user = await ensureBilling(req.user)
    user.credits = { minutes: Number(user.credits?.minutes || 0) + pack.minutes }
    user.markModified('credits')
    await user.save()
    res.json({ ...snapshot(user), added: pack })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/* PATCH /api/billing/prefs — auto top-up + host-sponsored meeting mode */
router.patch('/prefs', requireUser, async (req, res) => {
  try {
    const user = await ensureBilling(req.user)
    const { autoTopUp, sponsoredMode, invoiceEmail } = req.body || {}
    if (autoTopUp !== undefined) user.billing.autoTopUp = Boolean(autoTopUp)
    if (sponsoredMode !== undefined) {
      if (!['host', 'self'].includes(sponsoredMode)) return res.status(400).json({ error: 'sponsoredMode must be host or self' })
      user.billing.sponsoredMode = sponsoredMode
    }
    if (invoiceEmail !== undefined) user.billing.invoiceEmail = String(invoiceEmail).slice(0, 120)
    user.markModified('billing')
    await user.save()
    res.json(snapshot(user))
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/* POST /api/billing/redeem — 100 points → +30 credit minutes */
router.post('/redeem', requireUser, async (req, res) => {
  try {
    const user = await ensureBilling(req.user)
    const points = Math.max(0, Number(user.points ?? 0))
    if (points < 100) return res.status(400).json({ error: 'Need at least 100 points to redeem' })
    user.points = points - 100
    user.credits = { minutes: Number(user.credits?.minutes || 0) + 30 }
    /* redeem bhi aaj ke points kharch mein count hota hai */
    if (!user.pointsDaily || typeof user.pointsDaily !== 'object') user.pointsDaily = { date: dayKey(), spent: 0, expired: 0, allowance: 0 }
    user.pointsDaily.spent = Number(user.pointsDaily.spent || 0) + 100
    user.markModified('pointsDaily')
    user.markModified('credits')
    await user.save()
    res.json({ ...snapshot(user), redeemed: 100, addedMinutes: 30 })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/* POST /api/billing/consume — usage ke points + minutes minus karo
   body: { minutes, translations, dubs, files }                                */
router.post('/consume', requireUser, async (req, res) => {
  try {
    const minutes = Math.max(0, Number(req.body?.minutes || 0))
    const translations = Math.max(0, Number(req.body?.translations || 0))
    const dubs = Math.max(0, Number(req.body?.dubs || 0))
    const files = Math.max(0, Number(req.body?.files || 0))
    if (!minutes && !translations && !dubs && !files) {
      return res.status(400).json({ error: 'minutes / translations / dubs / files mein se kuch bhejo' })
    }
    const user = await ensureBilling(req.user)

    /* 1) plan minutes → phir credit minutes */
    let left = minutes
    const planLeft = Math.max(0, Number(user.usage.minutesLimit || 0) - Number(user.usage.minutesUsed || 0))
    const fromPlan = Math.min(planLeft, left)
    user.usage.minutesUsed = Number(user.usage.minutesUsed || 0) + fromPlan
    left -= fromPlan
    if (left > 0) {
      const credits = Number(user.credits?.minutes || 0)
      const fromCredits = Math.min(credits, left)
      user.credits.minutes = credits - fromCredits
      left -= fromCredits
    }

    /* 2) points wallet minus (1 pt/min · 1 pt/translation · 5 pt/dub · 2 pt/file) */
    const spent = spendPoints(user, { minutes, translations, dubs, files })

    user.markModified('usage')
    user.markModified('credits')
    await user.save()
    res.json({
      ...snapshot(user),
      cost: spent.cost,
      spentPoints: spent.spent,
      pointsShortfall: spent.shortfall,
      shortfall: left,
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/* GET /api/billing/points — balance + aaj ka hisaab + history + rules */
router.get('/points', requireUser, async (req, res) => {
  try {
    const user = await ensureBilling(req.user)
    const snap = snapshot(user)
    res.json({
      plan: snap.plan,
      points: snap.points,
      today: snap.pointsInfo.today,
      history: snap.pointsInfo.history,
      rules: snap.pointsInfo.rules,
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

module.exports = router
