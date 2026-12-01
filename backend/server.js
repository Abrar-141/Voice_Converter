/* .env hamesha backend folder se load ho — chahe server kisi bhi cwd se start ho
   (Render/`node backend/server.js` dono cases mein sahi chalta hai).
   Render par env vars platform se aate hain, dotenv unhe override nahi karta. */
require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const connectDB = require('./src/config/db');

const app = express();
const server = http.createServer(app);

// Dev-friendly CORS: allow configured origins + any localhost dev port
const allowedOrigins = [process.env.CLIENT_URL, process.env.ADMIN_URL].filter(Boolean)
const corsOptions = {
  origin: (origin, cb) => {
    if (!origin || allowedOrigins.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
      return cb(null, true)
    }
    return cb(null, false)
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  credentials: true,
}

const io = new Server(server, { cors: corsOptions });

app.use(cors(corsOptions));
app.use(express.json({ limit: '10mb' }));

app.use('/api/features', require('./src/routes/features'))
app.use('/api/reviews', require('./src/routes/reviews'))
app.use('/api/infosections', require('./src/routes/infosections'))
app.use('/api/homepictures', require('./src/routes/homepictures'))
app.use('/api/languages', require('./src/routes/languages'))
app.use('/api/translate', require('./src/routes/translate'))
app.use('/api/settings', require('./src/routes/settings'))
app.use('/api/billing', require('./src/routes/billing'))
app.use('/api/meetings', require('./src/routes/meetings'))
app.use('/api/chat', require('./src/routes/chatstate'))
app.use('/api/groupchat', require('./src/routes/groupchat'))
app.use('/api/auth', require('./src/routes/auth'))

app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

/* ── single-origin deploy ──────────────────────────────────────────────────
   Agar frontend ka production build (frontend/dist) mojood hai to usko isi
   server se serve karo. Isse ek hi URL par app + API + socket chalte hain
   (CORS, alag domain, env vars ki zaroorat nahi).                                */
const distDir = path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir, { dotfiles: 'allow' }));
  app.get(/^\/(?!api\/|socket\.io|health|assets\/).*/, (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
  console.log('Serving frontend build from', distDir);
}

io.on('connection', (socket) => {
  console.log('Socket connected:', socket.id);
  socket.on('disconnect', () => console.log('Socket disconnected:', socket.id));
});

connectDB().then(() => {
  const PORT = process.env.PORT || 5000;
  server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
});
