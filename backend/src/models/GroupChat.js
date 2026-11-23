const mongoose = require('mongoose')

/* per-user group chats: groups + per-group messages + translation prefs */

const memberSchema = new mongoose.Schema({
  name: { type: String, default: '' },
  lang: { type: String, default: 'English' },
}, { _id: false })

const messageSchema = new mongoose.Schema({
  msgId:      { type: String, default: '' },
  me:         { type: Boolean, default: false },
  system:     { type: Boolean, default: false },
  name:       { type: String, default: '' },
  text:       { type: String, default: '' },
  original:   { type: String, default: '' },
  translated: { type: String, default: '' },
  time:       { type: String, default: '' },
  read:       { type: Boolean, default: false },
  voice:      { type: Boolean, default: false },
  secs:       { type: Number, default: 0 },
  transcript: { type: String, default: '' },
  image:      { type: String, default: '' },
  docName:    { type: String, default: '' },
  docSize:    { type: String, default: '' },
}, { _id: false })

const groupSchema = new mongoose.Schema({
  groupId: { type: String, default: '' },
  name:    { type: String, default: '' },
  emoji:   { type: String, default: '💬' },
  image:   { type: String, default: '' },
  color:   { type: String, default: '' },
  code:    { type: String, default: '' },
  unread:  { type: Number, default: 0 },
  admin:   { type: Boolean, default: true },
  members: { type: [memberSchema], default: [] },
}, { _id: false })

const groupChatSchema = new mongoose.Schema({
  ownerKey: { type: String, required: true, unique: true, index: true },
  groups:   { type: [groupSchema], default: [] },
  threads:  { type: mongoose.Schema.Types.Mixed, default: {} },
  prefs:    { type: mongoose.Schema.Types.Mixed, default: {} },
}, { timestamps: true, minimize: false })

module.exports = mongoose.model('GroupChat', groupChatSchema)
