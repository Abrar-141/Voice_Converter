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
  billing: {
    autoTopUp:        { type: Boolean, default: false },
    sponsoredMode:    { type: String, default: 'host' },  // host | self
    trialStartedAt:   { type: Date, default: Date.now },
    invoiceEmail:     { type: String, default: '' },
  },
}, { timestamps: true })

module.exports = mongoose.model('User', userSchema)
