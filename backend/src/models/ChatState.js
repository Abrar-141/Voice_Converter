const mongoose = require('mongoose')

/* one document per user: profile + friends + chat threads + call log */

const messageSchema = new mongoose.Schema({
  msgId:     { type: String, default: '' },
  me:        { type: Boolean, default: false },
  system:    { type: Boolean, default: false },
  name:      { type: String, default: '' },
  text:      { type: String, default: '' },
  caption:   { type: String, default: '' },
  original:  { type: String, default: '' },
  translated: { type: String, default: '' },
  time:      { type: String, default: '' },
  read:      { type: Boolean, default: false },
  voice:     { type: Boolean, default: false },
  secs:      { type: Number, default: 0 },
  transcript: { type: String, default: '' },
  image:     { type: String, default: '' },
  docName:   { type: String, default: '' },
  docSize:   { type: String, default: '' },
}, { _id: false })

const contactSchema = new mongoose.Schema({
  contactId: { type: String, default: '' },
  name:      { type: String, default: '' },
  username:  { type: String, default: '' },
  speaks:    { type: String, default: 'English' },
  online:    { type: Boolean, default: true },
  blocked:   { type: Boolean, default: false },
  unread:    { type: Number, default: 0 },
  last:      { type: String, default: '' },
  lastTime:  { type: String, default: '' },
  bg:        { type: String, default: '' },
}, { _id: false })

const callLogSchema = new mongoose.Schema({
  callId:       { type: String, default: '' },
  contactId:    { type: String, default: '' },
  name:         { type: String, default: '' },
  mode:         { type: String, enum: ['voice', 'video'], default: 'voice' },
  type:         { type: String, enum: ['outgoing', 'incoming', 'missed'], default: 'outgoing' },
  duration:     { type: String, default: '00:00' },
  durationSecs: { type: Number, default: 0 },
  startedAt:    { type: Date, default: Date.now },
  endedAt:      { type: Date, default: Date.now },
}, { _id: false })

const chatStateSchema = new mongoose.Schema({
  ownerKey: { type: String, required: true, unique: true, index: true },
  profile: {
    name:     { type: String, default: '' },
    username: { type: String, default: '' },
  },
  contacts: { type: [contactSchema], default: [] },
  threads:  { type: mongoose.Schema.Types.Mixed, default: {} },
  prefs:    { type: mongoose.Schema.Types.Mixed, default: {} },
  calls:    { type: [callLogSchema], default: [] },
}, { timestamps: true, minimize: false })

module.exports = mongoose.model('ChatState', chatStateSchema)
