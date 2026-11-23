/* Local-only password reset:
 *   cd backend
 *   npm run reset-password -- <email-or-name> <new-password>
 */
const path = require('path')
require('dotenv').config({ path: path.join(__dirname, '..', '.env') })

const mongoose = require('mongoose')
const bcrypt = require('bcryptjs')
const User = require('../src/models/User')

const [identifier, newPassword] = process.argv.slice(2)

if (!identifier || !newPassword) {
  console.error('Usage: npm run reset-password -- <email-or-name> <new-password>')
  console.error('Example: npm run reset-password -- abrariqbal141@gmail.com NewPass123!')
  process.exit(1)
}
if (newPassword.length < 6) {
  console.error('Password must be at least 6 characters.')
  process.exit(1)
}

;(async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI)
    const raw = identifier.toLowerCase().trim()
    const localPart = raw.split('@')[0]
    const allUsers = await User.find({}).limit(500)
    const matches = allUsers.filter((user) => {
      const mail = String(user.email || '').toLowerCase()
      const name = String(user.name || '').toLowerCase()
      return mail === raw
        || mail === `${raw}@gmail.com`
        || mail.split('@')[0] === localPart
        || name === localPart
    })

    if (matches.length === 0) {
      console.error(`No user found for "${identifier}".`)
      process.exitCode = 1
      return
    }
    if (matches.length > 1) {
      console.error(`Multiple users match "${identifier}". Please use the full email:`)
      matches.forEach((user) => console.error(`- ${user.name} <${user.email}>`))
      process.exitCode = 1
      return
    }

    const user = matches[0]
    user.password = await bcrypt.hash(newPassword, 10)
    await user.save()
    console.log(`Password updated for ${user.name} <${user.email}>.`)
    console.log('Ab isi email (ya account name) + naye password se login karo.')
  } catch (err) {
    console.error('Reset failed:', err.message)
    process.exitCode = 1
  } finally {
    await mongoose.disconnect().catch(() => {})
  }
})()
