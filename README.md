# Voice Converter — Run Commands & URLs

## Run Commands

```bash
# 1) First time only — install dependencies
cd d:\Voice_Converter
npm run install:all

# 2) Start backend + frontend + admin (one terminal)
cd d:\Voice_Converter
npm run dev

# 3) Stop all
Ctrl + C
```

Manual (3 terminals):

```bash
# Backend
cd d:\Voice_Converter\backend
node server.js

# Frontend
cd d:\Voice_Converter\frontend
npm run dev

# Admin
cd d:\Voice_Converter\admin
npm run dev
```

---

## ▶ Run — step by step (shuru se aakhir tak)

### Step 1 — Setup (sirf pehli dafa)

```powershell
cd d:\Voice_Converter
node -v                 # v18 ya usse ooper hona chahiye
npm run install:all     # backend + frontend + admin ke packages
```

### Step 2 — `.env` files (sirf pehli dafa)

```powershell
Copy-Item backend\.env.example  backend\.env
Copy-Item frontend\.env.example frontend\.env
notepad backend\.env    # MONGO_URI apni Atlas string se replace karo
```

| File | Keys |
|---|---|
| `backend\.env` | `PORT`, `CLIENT_URL`, `ADMIN_URL`, `MONGO_URI`, `JWT_SECRET` |
| `frontend\.env` | `VITE_API_BASE_URL`, `VITE_SOCKET_URL` |

### Step 3 — Roz ka development (code likhna / live reload)

```powershell
npm run dev
```

| App | URL |
|---|---|
| Frontend | http://localhost:3000 |
| Backend | http://localhost:5000 |
| Admin | http://localhost:5173 |

Band karna: **Ctrl + C** (teeno ek saath band ho jate hain)

### Step 4 — Local par "asli" app test (ek hi URL par frontend + API + socket)

```powershell
npm run start:web
```

Frontend ka production build ban ke backend se hi serve hota hai → **http://localhost:5000** par poori app.
Check: http://localhost:5000/health → `{"status":"OK",...}`

### Step 5 — FREE public link (koi account, koi signup nahi) ⭐

```powershell
npm run share
```

Terminal mein aisa link aayega:

```
══════════════════════════════════════════════
  AAPKA LIVE LINK (share kar sakte ho)
  https://random-words-1234.trycloudflare.com
══════════════════════════════════════════════
```

Rules:
- Link **tab tak chalta hai jab tak ye terminal khula hai** (laptop on hona chahiye)
- Pehle **Cloudflare** try hota hai; agar aapka ISP usko block kare to script khud **localtunnel (loca.lt)** par switch ho jati hai
- Har `npm run share` par **naya** link milta hai
- Band karna: **Ctrl + C**
- Pehli dafa `cloudflared` (~50 MB) auto download hota hai — ek dafa ka kaam
- Mobile par link kholo → Chrome menu **⋮ → Install app** = phone par app jaisa install
- Agar dono providers fail ho jayein: mobile hotspot se try karo, ya 24/7 link ke liye Step 6 (Render) — wo hamesha chalta hai

### Step 6 — 24/7 free link (Render) — 10 minute, ek dafa ka kaam

Detail: **[DEPLOY.md](./DEPLOY.md)** · Chhota version:

1. **MongoDB Atlas** → M0 free cluster → connection string (`MONGO_URI`)
2. **Render.com** → GitHub se signup → **New + → Blueprint** → repo select → **Apply**
3. Sirf `MONGO_URI` daalo (JWT_SECRET khud ban jata hai) → deploy
4. Link milta hai: `https://voice-converter.onrender.com` ← ye 24/7 chalta hai

> Free plan: 15 min idle ke baad sleep, pehla request ~40s. `cron-job.org` se 10 min ping laga do.

### Step 7 — "App" jaisa install (APK / Play Store)

| Kya chahiye | Kaise | Kharcha |
|---|---|---|
| Phone/desktop par app icon | Site kholo → Chrome menu → **Install app** (PWA) | Free |
| APK file | [pwabuilder.com](https://www.pwabuilder.com) → apna URL → Android package | Free |
| Play Store par publish | Play Console → `.aab` upload | **$25 one-time** |

### Kaam saath saath (live site + coding)

- **Code change karte raho:** `npm run dev` se local par kaam, aur `npm run share` se logon ko temporary link
- **Live update:** `git push` karo → Render (ya Vercel) auto-deploy kar deta hai (1-2 min mein live)
- **Naya build:** frontend change ke baad `npm run build:web` (ya dobara `npm run share`)

---

## URLs & IPs

| App | Local URL | LAN IP URL | Port |
|---|---|---|---|
| Frontend | http://localhost:3000 | http://192.168.0.231:3000 | 3000 |
| Admin | http://localhost:5173 | http://192.168.0.231:5173 | 5173 |
| Backend API | http://localhost:5000 | http://192.168.0.231:5000 | 5000 |
| Health | http://localhost:5000/health | http://192.168.0.231:5000/health | 5000 |

> LAN IP (Wi-Fi): `192.168.0.231` — mobile/doosre device se kholne ke liye Vite ko `--host` se chalana hoga.

---

## Deploy & Play Store (free)

Poora step-by-step guide: **[DEPLOY.md](./DEPLOY.md)**

Short version:

| Part | Free host | Notes |
|---|---|---|
| Frontend (Vite + React / PWA) | Vercel / Cloudflare Pages | env: `VITE_API_BASE_URL`, `VITE_SOCKET_URL` |
| Backend (Express + Socket.IO) | Render — `render.yaml` ready hai | env: `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`, `ADMIN_URL` |
| Database | MongoDB Atlas M0 (512 MB free) | Network Access `0.0.0.0/0` |
| Android app | PWABuilder (TWA) → free AAB/APK | Play Store publish = $25 one-time |

PWA files jo already add ho chuke hain: `frontend/public/manifest.webmanifest`, `frontend/public/sw.js`,
`frontend/public/icons/*`, `frontend/public/privacy.html`, `frontend/public/.well-known/assetlinks.json`.

Env templates: `backend/.env.example`, `frontend/.env.example`, `admin/.env.example`.

