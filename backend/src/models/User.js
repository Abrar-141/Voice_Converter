const mongoose = require('mongoose')

const userSchema = new mongoose.Schema({
  name:     { type: String, required: true, trim: true },
  email:    { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone:    { type: String, default: '' },
  password: { type: String, required: true }, // bcrypt hash

  /* profile extras */
  username: { type: String, default: '', trim: true },
  bio:      { type: String, default: '' },
  avatar:   { type: String, default: '' },   // data URL (small)

  /* per-section preferences: { audio, voice, privacy, appearance, history, billing } */
  settings: { type: Object, default: {} },

  /* ── account security ── */
  emailVerified: { type: Boolean, default: false },
  tokenVersion:  { type: Number, default: 0 },   // logout-everywhere isse tokens invalid karta hai
  sessions: [{
    id:        { type: String, required: true },
    device:    { type: String, default: 'Unknown device' },
    browser:   { type: String, default: '' },
    os:        { type: String, default: '' },
    ip:        { type: String, default: '' },
    userAgent: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
    lastSeen:  { type: Date, default: Date.now },
  }],

  /* plans / usage / credits */
  plan:  { type: String, default: 'free' },   // free | pro | team
  usage: {
    minutesUsed:  { type: Number, default: 0 },
    minutesLimit: { type: Number, default: 45 },
    periodStart:  { type: Date, default: Date.now },
    renewsAt:     { type: Date, default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) },
  },
  credits: { type: Object, default: { minutes: 0 } },
  points:  { type: Number, default: 0 },

  /* ── points ledger (roz ka hisaab; app band ho to bhi points kam hote hain) ── */
  pointsDaily: {
    date:      { type: String, default: '' },   // 'YYYY-MM-DD' (UTC)
    spent:     { type: Number, default: 0 },    // aaj usage se kitne points gaye
    expired:   { type: Number, default: 0 },    // aaj idle/expiry se kitne gaye
    allowance: { type: Number, default: 0 },    // plan ka daily points
  },
  pointsHistory: { type: [Object], default: [] }, // [{ date, spent, expired, balance }] — last 30

  billing: {
    autoTopUp:        { type: Boolean, default: false },
    sponsoredMode:    { type: String, default: 'host' },  // host | self
    trialStartedAt:   { type: Date, default: Date.now },
    invoiceEmail:     { type: String, default: '' },
  },
}, { timestamps: true })

module.exports = mongoose.model('User', userSchema)
