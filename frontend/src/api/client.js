import axios from 'axios'

const apiClient = axios.create({
  /* dev: local backend (ya .env wali value) · production: same origin ('' = relative URL)
     Isse ek hi service par frontend + API chal sakte hain, CORS ki zaroorat nahi. */
  baseURL: import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:5000' : ''),
})

export default apiClient
