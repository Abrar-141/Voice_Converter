const express = require('express')
const mongoose = require('mongoose')
const Meeting = require('../models/Meeting')

const router = express.Router()

const getBucket = () => {
  if (!mongoose.connection.db) throw new Error('MongoDB is not connected')
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'meetingRecordings' })
}

const asText = (value, max = 4000) => String(value || '').slice(0, max)

const sanitizeLines = (lines) => (Array.isArray(lines) ? lines : [])
  .slice(0, 2500)
  .map((line) => ({
    id: asText(line?.id, 120),
    at: line?.at ? new Date(line.at) : new Date(),
    time: asText(line?.time, 40),
    kind: line?.kind === 'chat' ? 'chat' : (line?.kind === 'note' ? 'note' : 'speech'),
    speaker: asText(line?.speaker, 80) || 'You',
    lang: asText(line?.lang, 40),
    text: asText(line?.text, 4000),
    translated: asText(line?.translated, 4000),
  }))
  .filter((line) => line.text.trim())

const transcriptText = (lines) => lines.map((line, i) => {
  const tag = line.kind === 'chat' ? ' [chat]' : line.kind === 'note' ? ' [note]' : ''
  const translated = line.translated ? `\n   → ${line.translated}` : ''
  return `${i + 1}. [${line.time}] ${line.speaker} (${line.lang})${tag}: ${line.text}${translated}`
}).join('\n')

// POST /api/meetings — save an ended meeting (metadata + full transcript)
router.post('/', async (req, res) => {
  try {
    const body = req.body || {}
    if (!body.roomId) return res.status(400).json({ error: 'roomId is required' })

    const lines = sanitizeLines(body.transcript)
    const meeting = await Meeting.create({
      clientId: asText(body.clientId, 120),
      roomId: asText(body.roomId, 80),
      title: asText(body.title, 160) || `Meeting ${asText(body.roomId, 80)}`,
      role: body.role === 'attendee' ? 'attendee' : 'host',
      ownerKey: asText(body.ownerKey, 200).toLowerCase(),
      ownerName: asText(body.ownerName, 120),
      ownerRole: body.role === 'attendee' ? 'attendee' : 'host',
      hostName: asText(body.hostName, 80),
      hostEmail: asText(body.hostEmail, 160).toLowerCase(),
      attendeeName: asText(body.attendeeName, 80),
      attendeeEmail: asText(body.attendeeEmail, 160).toLowerCase(),
      startedAt: body.startedAt ? new Date(body.startedAt) : new Date(),
      endedAt: body.endedAt ? new Date(body.endedAt) : new Date(),
      durationSecs: Math.max(0, Number(body.durationSecs) || 0),
      participants: Math.max(1, Number(body.participants) || 1),
      languages: {
        speak: asText(body.languages?.speak, 40),
        listen: asText(body.languages?.listen, 40),
        their: asText(body.languages?.their, 40),
        default: asText(body.languages?.default, 40) || 'English',
      },
      transcript: lines,
      transcriptText: transcriptText(lines),
      recordings: [],
      stats: {
        lines: lines.length,
        spokenLines: lines.filter((line) => line.kind === 'speech').length,
        recordingCount: 0,
      },
      recordingEnabled: !!body.recordingEnabled,
      status: 'ended',
      source: 'web',
    })

    res.status(201).json({ meeting })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// GET /api/meetings?email=...&scope=hosted|attended|all
router.get('/', async (req, res) => {
  try {
    const email = String(req.query.email || '').toLowerCase().trim()
    const ownerKey = String(req.query.ownerKey || '').toLowerCase().trim()
    const name = String(req.query.name || '').trim()
    const scope = String(req.query.scope || 'all')

    const ownership = []
    if (ownerKey) ownership.push({ ownerKey })
    if (email) ownership.push({ hostEmail: email }, { attendeeEmail: email })
    if (name) ownership.push({ hostName: name }, { attendeeName: name })

    if (!ownership.length && (scope === 'hosted' || scope === 'attended')) {
      return res.json([])
    }

    const filter = {}
    if (ownership.length) filter.$or = ownership
    if (scope === 'hosted') filter.role = 'host'
    else if (scope === 'attended') filter.role = 'attendee'

    const meetings = await Meeting.find(filter)
      .sort({ endedAt: -1, createdAt: -1 })
      .limit(100)
      .lean()

    res.json(meetings)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// GET /api/meetings/:id
router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid meeting id' })
    }
    const meeting = await Meeting.findById(req.params.id).lean()
    if (!meeting) return res.status(404).json({ error: 'Meeting not found' })
    res.json(meeting)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// PATCH /api/meetings/:id — update transcript / stats / metadata
router.patch('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid meeting id' })
    }
    const meeting = await Meeting.findById(req.params.id)
    if (!meeting) return res.status(404).json({ error: 'Meeting not found' })

    const body = req.body || {}
    if (Array.isArray(body.transcript)) {
      const lines = sanitizeLines(body.transcript)
      meeting.transcript = lines
      meeting.transcriptText = transcriptText(lines)
      meeting.stats = {
        ...(meeting.stats || {}),
        lines: lines.length,
        spokenLines: lines.filter((line) => line.kind === 'speech').length,
        recordingCount: meeting.recordings.length,
      }
    }
    if (body.title) meeting.title = asText(body.title, 160)
    if (typeof body.recordingEnabled === 'boolean') meeting.recordingEnabled = body.recordingEnabled

    await meeting.save()
    res.json({ meeting })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// POST /api/meetings/:id/recording — binary upload stored in GridFS
router.post('/:id/recording', express.raw({ type: 'application/octet-stream', limit: '150mb' }), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid meeting id' })
    }
    const meeting = await Meeting.findById(req.params.id)
    if (!meeting) return res.status(404).json({ error: 'Meeting not found' })

    const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from([])
    if (!buffer.length) return res.status(400).json({ error: 'Recording body is empty' })

    const recordingId = asText(req.query.recordingId, 120).replace(/[^\w.-]/g, '') || `rec-${Date.now()}`
    const mime = asText(req.query.mime, 80) || 'video/webm'
    const secs = Math.max(0, Number(req.query.secs) || 0)

    const uploadStream = getBucket().openUploadStream(`${meeting.roomId}-${recordingId}.webm`, {
      metadata: { meetingId: String(meeting._id), recordingId, mime },
    })

    await new Promise((resolve, reject) => {
      uploadStream.once('finish', resolve)
      uploadStream.once('error', reject)
      uploadStream.end(buffer)
    })

    const recording = {
      id: recordingId,
      fileId: uploadStream.id,
      mime,
      secs,
      size: buffer.length,
      createdAt: new Date(),
    }
    meeting.recordings.push(recording)
    meeting.stats = {
      ...(meeting.stats || {}),
      recordingCount: meeting.recordings.length,
    }
    meeting.recordingEnabled = true
    await meeting.save()

    res.status(201).json({ recording })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// GET /api/meetings/:id/recording/:recordingId — stream / download from GridFS
router.get('/:id/recording/:recordingId', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid meeting id' })
    }
    const meeting = await Meeting.findById(req.params.id).lean()
    if (!meeting) return res.status(404).json({ error: 'Meeting not found' })

    const recording = (meeting.recordings || []).find((item) => item.id === req.params.recordingId)
    if (!recording?.fileId) return res.status(404).json({ error: 'Recording not found' })

    res.set('Content-Type', recording.mime || 'video/webm')
    res.set('Accept-Ranges', 'none')
    if (recording.size) res.set('Content-Length', String(recording.size))
    if (req.query.download) {
      res.set('Content-Disposition', `attachment; filename="${meeting.roomId}-${recording.id}.webm"`)
    }

    const stream = getBucket().openDownloadStream(new mongoose.Types.ObjectId(recording.fileId))
    stream.once('error', () => {
      if (!res.headersSent) res.status(404).end()
    })
    stream.pipe(res)
  } catch (err) {
    if (!res.headersSent) res.status(500).json({ error: err.message })
  }
})

// DELETE /api/meetings/:id — remove meeting + its GridFS recordings
router.delete('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid meeting id' })
    }
    const meeting = await Meeting.findById(req.params.id)
    if (!meeting) return res.status(404).json({ error: 'Meeting not found' })

    const ownerKey = String(req.query.ownerKey || '').toLowerCase().trim()
    const email = String(req.query.email || '').toLowerCase().trim()
    const name = String(req.query.name || '').trim()
    if (!ownerKey && !email && !name) {
      return res.status(400).json({ error: 'ownerKey, email or name is required to delete a meeting' })
    }
    const owns = (ownerKey && meeting.ownerKey === ownerKey)
      || (email && (meeting.hostEmail === email || meeting.attendeeEmail === email))
      || (name && (meeting.hostName === name || meeting.attendeeName === name))
    if (!owns) return res.status(403).json({ error: 'This meeting belongs to another user' })

    const bucket = getBucket()
    await Promise.all((meeting.recordings || []).map((recording) => (
      recording.fileId
        ? bucket.delete(new mongoose.Types.ObjectId(recording.fileId)).catch(() => {})
        : Promise.resolve()
    )))
    await meeting.deleteOne()
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})



module.exports = router
