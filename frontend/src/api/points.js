import apiClient from './client'

/* Points (reward wallet) — server par persist hota hai, isliye app band hone par
   bhi hisaab sahi rehta hai. Din badalne par server khud roll + decay karta hai. */

export const POINTS_EVENT = 'vc:points'

const authHeader = () => {
  try {
    const token = localStorage.getItem('vc_token')
    return token ? { Authorization: `Bearer ${token}` } : {}
  } catch { return {} }
}

/* nav ko turant update karo (localStorage + custom event) */
export const publishPoints = (data) => {
  const balance = Math.max(0, Number(
    (data && typeof data === 'object' ? (data.points ?? data.pointsInfo?.balance) : data) ?? 0,
  ) || 0)
  try { localStorage.setItem('vc_points', String(balance)) } catch { /* noop */ }
  try {
    window.dispatchEvent(new CustomEvent(POINTS_EVENT, {
      detail: {
        points: balance,
        today: data?.pointsInfo?.today || null,
        history: data?.pointsInfo?.history || [],
      },
    }))
  } catch { /* noop */ }
  return balance
}

/* GET /api/billing/points — balance + aaj ka hisaab + history */
export const loadPoints = async () => {
  try {
    const { data } = await apiClient.get('/api/billing/points', { headers: authHeader() })
    publishPoints(data)
    return data
  } catch {
    return null
  }
}

/* Usage ke baad points minus karo — minutes/translations/dubs/files */
export const consumePoints = async ({ minutes = 0, translations = 0, dubs = 0, files = 0 } = {}) => {
  const total = Number(minutes) + Number(translations) + Number(dubs) + Number(files)
  if (!total) return null
  try {
    const { data } = await apiClient.post('/api/billing/consume',
      { minutes, translations, dubs, files },
      { headers: authHeader() })
    publishPoints(data)
    return data
  } catch {
    return null
  }
}
