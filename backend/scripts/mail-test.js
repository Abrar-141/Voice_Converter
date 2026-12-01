/* npm run mail:test  → SMTP check + test email bhejta hai (code: 123456) */
const path = require('path')
require('dotenv').config({ path: path.join(__dirname, '..', '.env') })
const { verifyMailer, sendCodeEmail, mailConfig, isMailerReady } = require('../src/services/mailer')

;(async () => {
  console.log('config:', mailConfig())
  if (!isMailerReady()) {
    console.log('\nMAIL_USER / MAIL_PASS backend/.env mein set karo (Gmail App Password).')
    process.exit(1)
  }
  const verified = await verifyMailer()
  console.log('verify:', verified)
  if (!verified.ok) process.exit(1)

  const to = process.argv[2] || process.env.MAIL_USER
  const result = await sendCodeEmail({ to, code: '123456', purpose: 'reset', name: 'Test' })
  console.log('send:', result)
  process.exit(result.ok ? 0 : 1)
})()
