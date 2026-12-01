#!/usr/bin/env node
/**
 * Voice Converter - FREE public link (koi account / credit card nahi).
 *
 *   npm run share
 *
 * Kya karta hai:
 *   1) frontend ka production build (agar dist nahi hai)
 *   2) backend start (frontend + API + socket, ek hi port 5000)
 *   3) Cloudflare quick tunnel -> https://xxxx.trycloudflare.com
 *
 * Link tab tak chalta hai jab tak ye terminal khula hai.
 * 24/7 permanent link ke liye README.md -> Section 4 (Render free) dekho.
 */

const { spawn, spawnSync } = require('node:child_process')
const path = require('node:path')
const fs = require('node:fs')
const net = require('node:net')
const http = require('node:http')
const https = require('node:https')

const ROOT = path.resolve(__dirname, '..', '..')
const PORT = Number(process.env.PORT || 5000)
const isWin = process.platform === 'win32'
const BIN_DIR = path.join(__dirname, 'bin')
const CF_BIN = path.join(BIN_DIR, isWin ? 'cloudflared.exe' : 'cloudflared')

const C = { reset: '\x1b[0m', dim: '\x1b[2m', green: '\x1b[32m', yellow: '\x1b[33m', red: '\x1b[31m', cyan: '\x1b[36m', magenta: '\x1b[35m' }
const log = (msg) => process.stdout.write(`${msg}\n`)

/* ── helpers ─────────────────────────────────────────────────────────── */

const portOpen = (port) => new Promise((resolve) => {
  const socket = net.connect({ host: '127.0.0.1', port })
  socket.setTimeout(1200)
  socket.once('connect', () => { socket.destroy(); resolve(true) })
  socket.once('timeout', () => { socket.destroy(); resolve(false) })
  socket.once('error', () => resolve(false))
})

const downloadFile = (url, dest, redirects = 0) => new Promise((resolve, reject) => {
  if (redirects > 6) return reject(new Error('too many redirects'))
  https.get(url, { headers: { 'User-Agent': 'voice-converter-share' } }, (res) => {
    if ([301, 302, 303, 307, 308].includes(res.statusCode)) {
      res.resume()
      const next = new URL(res.headers.location, url).toString()
      return downloadFile(next, dest, redirects + 1).then(resolve, reject)
    }
    if (res.statusCode !== 200) {
      res.resume()
      return reject(new Error(`download failed: HTTP ${res.statusCode}`))
    }
    const total = Number(res.headers['content-length'] || 0)
    let received = 0
    let last = 0
    const file = fs.createWriteStream(dest)
    res.on('data', (chunk) => {
      received += chunk.length
      const now = Date.now()
      if (total && now - last > 900) {
        last = now
        process.stdout.write(`\r${C.dim}   cloudflared download… ${Math.round((received / total) * 100)}%${C.reset}`)
      }
    })
    res.pipe(file)
    file.on('finish', () => file.close(() => resolve()))
    file.on('error', reject)
  }).on('error', reject)
})

const waitForHealth = (tries = 60) => new Promise((resolve) => {
  const tick = (left) => {
    if (left <= 0) return resolve(false)
    http.get({ host: '127.0.0.1', port: PORT, path: '/health' }, (res) => {
      res.resume()
      if (res.statusCode === 200) return resolve(true)
      setTimeout(() => tick(left - 1), 500)
    }).on('error', () => setTimeout(() => tick(left - 1), 500))
  }
  tick(tries)
})

/* ── cloudflared binary ──────────────────────────────────────────────── */

async function ensureCloudflared() {
  if (fs.existsSync(CF_BIN)) return CF_BIN

  const which = spawnSync(isWin ? 'where' : 'which', ['cloudflared'], { encoding: 'utf8' })
  if (which.status === 0 && String(which.stdout).trim()) return 'cloudflared'
  if (!isWin) return null

  fs.mkdirSync(BIN_DIR, { recursive: true })
  const arch = process.arch === 'arm64' ? 'arm64' : 'amd64'
  const url = `https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-${arch}.exe`
  log(`${C.yellow}   cloudflared nahi mila - ek dafa download ho raha hai (~50 MB)…${C.reset}`)
  await downloadFile(url, CF_BIN)
  log(`\n${C.green}   cloudflared ready${C.reset}`)
  return CF_BIN
}

/* ── tunnel providers ────────────────────────────────────────────────── */

const TUNNEL_LOG = path.join(ROOT, 'share-tunnel.log')

const printLink = (url, provider) => {
  try { fs.appendFileSync(TUNNEL_LOG, `${new Date().toISOString()} ${url}\n`) } catch { /* noop */ }
  log('')
  log(`${C.green}══════════════════════════════════════════════════════${C.reset}`)
  log(`${C.green}  AAPKA LIVE LINK (share kar sakte ho)${C.reset}`)
  log(`${C.magenta}  ${url}${C.reset}`)
  log(`${C.dim}  provider: ${provider}${C.reset}`)
  log(`${C.green}══════════════════════════════════════════════════════${C.reset}`)
  log(`${C.dim}  - Link tab tak chalta hai jab tak ye terminal khula hai.${C.reset}`)
  log(`${C.dim}  - Mobile Chrome > menu > "Install app" se PWA install ho jati hai.${C.reset}`)
  log(`${C.dim}  - Band karna: Ctrl + C${C.reset}`)
  log('')
}

/* Cloudflare quick tunnel (best: no interstitial). Kuch ISPs par API blocked hoti hai. */
const startCloudflare = () => new Promise(async (resolve) => {
  const cf = await ensureCloudflared()
  if (!cf) return resolve(null)
  const proc = spawn(cf, ['tunnel', '--no-autoupdate', '--url', `http://localhost:${PORT}`], { stdio: ['ignore', 'pipe', 'pipe'] })
  let settled = false
  const finish = (value) => { if (!settled) { settled = true; resolve(value) } }
  const onData = (chunk) => {
    const text = String(chunk)
    const match = text.match(/https:\/\/(?!api\.)[a-z0-9][a-z0-9-]{3,}\.trycloudflare\.com/i)
    if (match) return finish({ url: match[0], provider: 'cloudflare', proc })
    if (/\b(ERR|FTL)\b|failed|timeout/i.test(text)) {
      log(`${C.yellow}   cloudflare:${C.reset} ${text.trim().split('\n').pop()}`)
    }
  }
  proc.stdout.on('data', onData)
  proc.stderr.on('data', onData)
  proc.on('exit', () => finish(null))
  setTimeout(() => { if (!settled) { try { proc.kill() } catch { /* noop */ } finish(null) } }, 40000)
})

/* localtunnel (loca.lt) — account ki zaroorat nahi, zyada networks par chalta hai. */
const startLocaltunnel = () => new Promise((resolve) => {
  const proc = spawn('npx', ['--yes', 'localtunnel', '--port', String(PORT)], { shell: true, stdio: ['ignore', 'pipe', 'pipe'] })
  let settled = false
  const finish = (value) => { if (!settled) { settled = true; resolve(value) } }
  const onData = (chunk) => {
    const match = String(chunk).match(/https:\/\/[a-z0-9-]+\.loca\.lt/i)
    if (match) finish({ url: match[0], provider: 'localtunnel', proc })
  }
  proc.stdout.on('data', onData)
  proc.stderr.on('data', onData)
  proc.on('exit', () => finish(null))
  setTimeout(() => { if (!settled) { try { proc.kill() } catch { /* noop */ } finish(null) } }, 90000)
})

async function openTunnel() {
  const cloudflare = await startCloudflare()
  if (cloudflare) return cloudflare
  log(`${C.yellow}   cloudflare kaam nahi kiya - localtunnel (loca.lt) try kar rahe hain…${C.reset}`)
  return startLocaltunnel()
}

/* ── main ────────────────────────────────────────────────────────────── */

let backend = null
let tunnel = null

const shutdown = () => {
  log(`\n${C.yellow}band kar rahe hain…${C.reset}`)
  try { tunnel?.kill() } catch { /* noop */ }
  try { backend?.kill() } catch { /* noop */ }
  process.exit(0)
}

async function main() {
  log(`${C.green}Voice Converter - free public link${C.reset}`)

  /* 1) frontend build */
  const distIndex = path.join(ROOT, 'frontend', 'dist', 'index.html')
  if (!fs.existsSync(distIndex)) {
    log(`${C.cyan}[1/3]${C.reset} frontend build ban raha hai…`)
    const npmCli = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js')
    const build = spawnSync(process.execPath, [npmCli, '--prefix', 'frontend', 'run', 'build'], { cwd: ROOT, stdio: 'inherit' })
    if (build.status !== 0) {
      log(`${C.red}build fail hua - pehle "npm run build:web" chala ke error dekho.${C.reset}`)
      process.exit(1)
    }
  } else {
    log(`${C.cyan}[1/3]${C.reset} frontend build mojood hai (naya build: "npm run build:web")`)
  }

  /* 2) backend */
  if (await portOpen(PORT)) {
    log(`${C.cyan}[2/3]${C.reset} port ${PORT} par server pehle se chal raha hai - wahi use hoga`)
  } else {
    log(`${C.cyan}[2/3]${C.reset} backend start ho raha hai (http://localhost:${PORT})`)
    backend = spawn(process.execPath, ['backend/server.js'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] })
    backend.stdout.on('data', (d) => log(`${C.dim}[backend]${C.reset} ${String(d).trim()}`))
    backend.stderr.on('data', (d) => log(`${C.red}[backend]${C.reset} ${String(d).trim()}`))
    backend.on('exit', (code) => process.exit(code || 0))
    const ok = await waitForHealth()
    if (!ok) log(`${C.yellow}   /health slow - phir bhi tunnel try kar rahe hain${C.reset}`)
  }

  /* 3) public tunnel: cloudflare -> localtunnel fallback */
  log(`${C.cyan}[3/3]${C.reset} public link ban raha hai…`)
  const link = await openTunnel()
  if (!link) {
    log(`${C.red}koi tunnel provider kaam nahi kiya.${C.reset}`)
    log(`${C.dim}   Cloudflare aapke ISP par blocked ho sakta hai. Options:${C.reset}`)
    log(`${C.dim}   1) Mobile hotspot se try karo:  npm run share${C.reset}`)
    log(`${C.dim}   2) 24/7 permanent link: README.md -> Section 4 (Render free)${C.reset}`)
    process.exit(1)
  }

  tunnel = link.proc
  printLink(link.url, link.provider)

  tunnel.on('exit', (code) => {
    log(`${C.yellow}tunnel band ho gaya (code ${code}).${C.reset}`)
    process.exit(code || 0)
  })

  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}

main().catch((err) => {
  log(`${C.red}error: ${err.message}${C.reset}`)
  process.exit(1)
})
