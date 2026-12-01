/* ── Email (SMTP) — verification / password-reset codes bhejne ke liye ────────
   .env mein chahiye:
     MAIL_HOST=smtp.gmail.com
     MAIL_PORT=465
     MAIL_SECURE=true
     MAIL_USER=your@gmail.com
     MAIL_PASS=16-char-app-password      (Gmail App Password, spaces ke baghair)
     MAIL_FROM="Voice Converter <your@gmail.com>"   (optional)
   Agar ye set nahi hain to app demo mode mein code screen par dikha deta hai.  */

const nodemailer = require('nodemailer')

const host = process.env.MAIL_HOST || 'smtp.gmail.com'
const port = Number(process.env.MAIL_PORT || 465)
const secure = String(process.env.MAIL_SECURE ?? 'true') !== 'false'
const user = String(process.env.MAIL_USER || '').trim()
const pass = String(process.env.MAIL_PASS || '').replace(/\s+/g, '')
const from = String(process.env.MAIL_FROM || '').trim() || (user ? `Voice Converter <${user}>` : '')

let transporter = null

const isMailerReady = () => Boolean(user && pass)

const getTransport = () => {
  if (!isMailerReady()) return null
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
      tls: { minVersion: 'TLSv1.2' },
    })
  }
  return transporter
}

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[ch]))

function maskEmail(value) {
  const text = String(value || '')
  const at = text.indexOf('@')
  if (at <= 1) return text ? '***' : ''
  return `${text.slice(0, 2)}***${text.slice(at)}`
}

const codeEmail = ({ code, purpose, name }) => {
  const isReset = purpose === 'reset'
  const title = isReset ? 'Reset your password' : 'Verify your email'
  const lead = isReset
    ? 'Aapne Voice Converter ka password reset karne ki request ki hai. Ye 6-digit code app mein daal kar naya password set karo:'
    : 'Aapka Voice Converter account verify karne ke liye ye 6-digit code app mein daal do:'
  const greet = name ? `Hi ${esc(name)},` : 'Hi,'
  return {
    subject: isReset
      ? 'Voice Converter — password reset code'
      : 'Voice Converter — email verification code',
    text: `${title}\n\n${greet}\n\n${lead}\n\nCode: ${code}\n\nYe code 10 minute mein expire ho jayega.\nAgar aapne ye request nahi ki to is email ko ignore kar do.\n\n— Voice Converter`,
  }
}

const sendCodeEmail = async ({ to, code, purpose = 'signup', name = '' }) => {
  const transport = getTransport()
  if (!transport) return { ok: false, reason: 'not-configured' }
  const mail = codeEmail({ code, purpose, name })
  const isReset = purpose === 'reset'
  const heading = isReset ? 'Reset your password' : 'Verify your email'
  const lead = isReset
    ? 'Aapne Voice Converter ka password reset karne ki request ki hai. Ye 6-digit code app mein daal kar naya password set karo:'
    : 'Aapka Voice Converter account verify karne ke liye ye 6-digit code app mein daal do:'
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:#0b1220;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:28px 12px;"><tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #cfe0ff;">
  <tr><td style="padding:22px 26px;background:#1d4ed8;color:#ffffff;">
    <div style="font-size:12px;letter-spacing:.14em;text-transform:uppercase;opacity:.85;">Voice Converter</div>
    <div style="font-size:20px;font-weight:800;margin-top:6px;">${heading}</div>
  </td></tr>
  <tr><td style="padding:24px 26px 8px;">
    <p style="margin:0 0 10px;font-size:14px;color:#13306b;font-weight:700;">${name ? `Hi ${esc(name)},` : 'Hi,'}</p>
    <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#33517f;">${lead}</p>
    <div style="text-align:center;margin:0 0 18px;">
      <div style="display:inline-block;padding:14px 26px;border-radius:14px;background:#eef6ff;border:1px solid #cfe0ff;font-size:30px;font-weight:800;letter-spacing:.32em;color:#13306b;">${esc(code)}</div>
    </div>
    <p style="margin:0 0 8px;font-size:13px;color:#46679e;">Ye code <b>10 minute</b> ke liye valid hai.</p>
    <p style="margin:0 0 18px;font-size:13px;color:#46679e;">Agar aapne ye request nahi ki, is email ko ignore kar do — aapka account safe hai.</p>
  </td></tr>
  <tr><td style="padding:16px 26px 24px;border-top:1px solid #e6eefc;">
    <p style="margin:0;font-size:12px;color:#7c8aa5;">Voice Converter · real-time AI voice translation</p>
  </td></tr></table></td></tr></table></body></html>`
  try {
    const info = await transport.sendMail({ from, to, subject: mail.subject, text: mail.text, html })
    return { ok: true, id: info.messageId, to }
  } catch (err) {
    return { ok: false, reason: 'send-failed', error: err.message }
  }
}

const sendWelcomeEmail = async ({ to, name = '' }) => {
  const transport = getTransport()
  if (!transport) return { ok: false, reason: 'not-configured' }
  try {
    await transport.sendMail({
      from,
      to,
      subject: 'Welcome to Voice Converter',
      text: `Hi ${name || ''},\n\nVoice Converter mein welcome! Ab aap 20+ languages mein real-time baat kar sakte ho — calls, meetings aur chat sab jagah.\n\n— Voice Converter`,
      html: `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#ffffff;border:1px solid #cfe0ff;border-radius:16px;">
        <h2 style="margin:0 0 10px;color:#13306b;">Welcome to Voice Converter</h2>
        <p style="color:#33517f;line-height:1.6;margin:0 0 12px;">Hi ${esc(name || 'there')},</p>
        <p style="color:#33517f;line-height:1.6;margin:0 0 12px;">Aapka account ban gaya. Ab 20+ languages mein real-time translation — calls, meetings aur chat sab jagah.</p>
        <p style="color:#33517f;line-height:1.6;margin:0;">— Voice Converter</p>
      </div>`,
    })
    return { ok: true, to }
  } catch (err) {
    return { ok: false, reason: 'send-failed', error: err.message }
  }
}

const verifyMailer = async () => {
  const transport = getTransport()
  if (!transport) return { ok: false, reason: 'not-configured' }
  try {
    await transport.verify()
    return { ok: true, host, port, user: maskEmail(user) }
  } catch (err) {
    return { ok: false, reason: 'verify-failed', error: err.message }
  }
}

const mailConfig = () => ({
  ready: isMailerReady(),
  host,
  port,
  secure,
  user: maskEmail(user),
  from: from ? maskEmail(from) : '',
})

module.exports = { isMailerReady, sendCodeEmail, sendWelcomeEmail, verifyMailer, mailConfig }

