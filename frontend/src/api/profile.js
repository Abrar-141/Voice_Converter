/* ── shared profile/avatar helper ──────────────────────────────────────────
   Settings mein avatar/naam badalne par `vc_user` update hota hai aur
   `vc:profile` event sab jagah (nav, chat, meeting) ko notify karta hai.      */

const KEY = 'vc_user'
export const PROFILE_EVENT = 'vc:profile'

export const readProfile = () => {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {} } catch { return {} }
}

export const readAvatar = () => {
  const profile = readProfile()
  return typeof profile?.avatar === 'string' ? profile.avatar : ''
}

export const readDisplayName = () => {
  const p = readProfile()
  return String(p?.name || p?.username || '').trim()
}

/* localStorage + event (sab components turant update ho jate hain) */
export const patchProfile = (patch = {}) => {
  const next = { ...readProfile(), ...patch }
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* noop */ }
  try { window.dispatchEvent(new CustomEvent(PROFILE_EVENT, { detail: next })) } catch { /* noop */ }
  return next
}

/* avatar ya initials — dono cases ke liye ready JSX value */
export const avatarOrInitials = (name = '', avatar = '') => (
  avatar ? { image: avatar, text: '' } : { image: '', text: initialsOf(name) }
)

export const initialsOf = (name = '') => String(name || '')
  .trim()
  .split(/\s+/)
  .map((w) => w[0] || '')
  .join('')
  .slice(0, 2)
  .toUpperCase() || 'Y'
