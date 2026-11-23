const mongoose = require('mongoose')

const transcriptLineSchema = new mongoose.Schema({
  id:        { type: String, default: '' },
  at:        { type: Date },
  time:      { type: String, default: '' },
  kind:      { type: String, default: 'speech' },
  speaker:   { type: String, default: 'You' },
  lang:      { type: String, default: '' },
  text:      { type: String, default: '' },
  translated:{ type: String, default: '' },
}, { _id: false })

const recordingSchema = new mongoose.Schema({
  id:        { type: String, required: true },
  fileId:    { type: mongoose.Schema.Types.ObjectId },
  mime:      { type: String, default: 'video/webm' },
  secs:      { type: Number, default: 0 },
  size:      { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
}, { _id: false })

const meetingSchema = new mongoose.Schema({
  clientId:       { type: String, default: '', index: true },
  roomId:         { type: String, required: true, index: true },
  title:          { type: String, default: '' },
  role:           { type: String, enum: ['host', 'attendee'], default: 'host', index: true },
  ownerKey:       { type: String, default: '', index: true },
  ownerName:      { type: String, default: '' },
  ownerRole:      { type: String, enum: ['host', 'attendee'], default: 'host' },
  hostName:       { type: String, default: '' },
  hostEmail:      { type: String, lowercase: true, default: '', index: true },
  attendeeName:   { type: String, default: '' },
  attendeeEmail:  { type: String, lowercase: true, default: '', index: true },
  startedAt:      { type: Date },
  endedAt:        { type: Date },
  durationSecs:   { type: Number, default: 0 },
  participants:   { type: Number, default: 1 },
  languages: {
    speak:   { type: String, default: '' },
    listen:  { type: String, default: '' },
    their:   { type: String, default: '' },
    default: { type: String, default: 'English' },
  },
  transcript:     [transcriptLineSchema],
  transcriptText: { type: String, default: '' },
  recordings:     [recordingSchema],
  stats: {
    lines:          { type: Number, default: 0 },
    spokenLines:    { type: Number, default: 0 },
    recordingCount: { type: Number, default: 0 },
  },
  recordingEnabled: { type: Boolean, default: false },
  status:         { type: String, enum: ['live', 'ended'], default: 'ended' },
  source:         { type: String, default: 'web' },
}, { timestamps: true })

meetingSchema.index({ endedAt: -1 })

module.exports = mongoose.model('Meeting', meetingSchema)
