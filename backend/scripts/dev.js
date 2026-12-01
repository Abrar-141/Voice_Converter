#!/usr/bin/env node
/**
 * Voice Converter — start the whole stack with ONE command.
 *
 *   npm run dev
 *
 * Starts:
 *   backend  → http://localhost:5000   (node server.js)
 *   frontend → http://localhost:3000   (vite dev server)
 *   admin    → http://localhost:5173   (vite dev server)
 *
 * Every line of output is prefixed with [backend] / [frontend] / [admin].
 * Ctrl+C stops all three (process trees included on Windows).
 */

const { spawn } = require('node:child_process')
const path = require('node:path')
const fs = require('node:fs')
const net = require('node:net')

const ROOT = path.resolve(__dirname, '..', '..')
const isWin = process.platform === 'win32'

// npm ships this file next to the node executable — spawning it directly is
// more reliable on Windows than spawning npm.cmd (which needs a shell).
const npmCli = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js')

const C = {
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
}

const APPS = [
  { name: 'backend',  color: C.cyan,    dir: 'backend',  bin: process.execPath, args: ['server.js'], port: 5000 },
  { name: 'frontend', color: C.magenta, dir: 'frontend', npmArgs: ['run', 'dev'],                   port: 3000 },
  { name: 'admin',    color: C.yellow,  dir: 'admin',    npmArgs: ['run', 'dev'],                   port: 5173 },
]

const children = []
let shuttingDown = false

/* ── helpers ─────────────────────────────────────────────────────────────── */

function prefixStreams(app, child) {
  const emit = (stream) => {
    if (!stream) return
    let buffer = ''
    stream.setEncoding('utf8')
    stream.on('data', (chunk) => {
      buffer += chunk
      const lines = buffer.split(/\r?\n/)
      buffer = lines.pop() || ''
      for (const line of lines) {
        process.stdout.write(`${app.color}[${app.name}]${C.reset} ${line}\n`)
      }
    })
    stream.on('end', () => {
      if (buffer) process.stdout.write(`${app.color}[${app.name}]${C.reset} ${buffer}\n`)
    })
  }
  emit(child.stdout)
  emit(child.stderr)
}

function isPortBusy(port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host: '127.0.0.1' })
    const finish = (busy) => { socket.destroy(); resolve(busy) }
    socket.once('connect', () => finish(true))
    socket.once('error', () => finish(false))
    socket.setTimeout(700, () => finish(false))
  })
}

function killTree(child) {
  if (!child || child.exitCode !== null) return
  if (isWin) {
    spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  } else {
    try { process.kill(-child.pid, 'SIGTERM') } catch { child.kill('SIGTERM') }
  }
}

function shutdown(code = 0) {
  if (shuttingDown) return
  shuttingDown = true
  process.stdout.write(`\n${C.dim}Stopping all apps...${C.reset}\n`)
  children.forEach(killTree)
  setTimeout(() => process.exit(code), 900)
}

/* ── app launcher ────────────────────────────────────────────────────────── */

async function startApp(app) {
  const cwd = path.join(ROOT, app.dir)

  if (!fs.existsSync(cwd)) {
    process.stdout.write(`${C.red}[${app.name}]${C.reset} folder not found: ${cwd}\n`)
    return null
  }
  if (!fs.existsSync(path.join(cwd, 'node_modules'))) {
    process.stdout.write(
      `${C.red}[${app.name}]${C.reset} node_modules missing — run: ${C.green}npm run install:all${C.reset}\n`
    )
    return null
  }
  if (await isPortBusy(app.port)) {
    const hint = app.name === 'backend'
      ? 'backend ishaan fail ho sakta hai (EADDRINUSE) - pehle purana process band karo.'
      : 'Vite khud next free port le lega.'
    process.stdout.write(`${C.yellow}[${app.name}]${C.reset} port ${app.port} already in use — ${hint}\n`)
  }

  let command = app.bin
  let args = app.args
  let useShell = false

  if (!command) {
    if (fs.existsSync(npmCli)) {
      command = process.execPath
      args = [npmCli, ...app.npmArgs]
    } else {
      command = isWin ? 'npm.cmd' : 'npm'
      args = app.npmArgs
      useShell = isWin
    }
  }

  const child = spawn(command, args, {
    cwd,
    shell: useShell,
    env: { ...process.env, FORCE_COLOR: '1' },
    windowsHide: false,
  })

  prefixStreams(app, child)
  children.push(child)

  child.on('error', (err) => {
    process.stdout.write(`${C.red}[${app.name}]${C.reset} failed to start: ${err.message}\n`)
  })

  child.on('exit', (code, signal) => {
    const how = signal ? `signal ${signal}` : `code ${code}`
    const color = code === 0 || shuttingDown ? C.dim : C.red
    process.stdout.write(`${color}[${app.name}]${C.reset} exited (${how})\n`)
    if (!shuttingDown && children.every((c) => c.exitCode !== null)) shutdown(code || 0)
  })

  return child
}

/* ── main ────────────────────────────────────────────────────────────────── */

async function main() {
  process.stdout.write(`\n${C.green}Voice Converter - starting backend + frontend + admin${C.reset}\n`)
  process.stdout.write(`${C.dim}backend  -> http://localhost:5000\n`)
  process.stdout.write(`frontend -> http://localhost:3000\n`)
  process.stdout.write(`admin    -> http://localhost:5173\n`)
  process.stdout.write(`Ctrl+C stops all three${C.reset}\n\n`)

  for (const app of APPS) await startApp(app)

  if (children.length === 0) {
    process.stdout.write(`${C.red}Nothing started. Run "npm run install:all" first.${C.reset}\n`)
    process.exit(1)
  }
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))
process.on('exit', () => children.forEach(killTree))

main()
