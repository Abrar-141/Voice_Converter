# Voice Converter — FULL GUIDE (Web + Play Store)

**Ek hi page par sab kuch:** local run → free public link → 24/7 free hosting → phone par install → APK → Play Store.

| # | Section |
|---|---|
| 1 | [Kya free hai, kya paid](#1-kya-free-hai-kya-paid) |
| 2 | [Local par chalana (step by step)](#2-local-par-chalana-step-by-step) |
| 3 | [Free public link (turant share)](#3-free-public-link-turant-share) |
| 4 | [24/7 free hosting — Render](#4-247-free-hosting--render-ek-link) |
| 5 | [Phone/desktop par app install (PWA)](#5-phonedesktop-par-app-install-pwa-free) |
| 6 | [APK banana (free)](#6-apk-banana-free) |
| 7 | [Play Store par publish ($25 one-time)](#7-play-store-par-publish-25-one-time) |
| 8 | [Commands cheat-sheet](#8-commands-cheat-sheet) |
| 9 | [Troubleshooting](#9-troubleshooting) |
| 10 | [Zaroori notes (security + speed)](#10-zaroori-notes-security--speed) |

---

## 1. Kya free hai, kya paid

| Cheez | Free? | Detail |
|---|---|---|
| Web hosting (frontend + API + DB) | **Haan** | Render free service + MongoDB Atlas M0 = **$0 / month** |
| Shareable link | **Haan** | `https://voice-converter.onrender.com` |
| Phone/desktop par app install | **Haan** | PWA — Chrome menu → "Install app" |
| APK file | **Haan** | PWABuilder (free) |
| **Google Play Store publish** | **Nahi** | **$25 one-time** (Play Console developer fee) |

---

## 2. Local par chalana (step by step)

### Step 2.1 — Setup (sirf ek dafa)

```powershell
cd d:\Voice_Converter\backend
node -v                  # v18 ya usse ooper hona chahiye
npm run install:all      # backend + frontend + admin ke packages
```

> Saare commands **`backend`** folder se chalte hain (scripts wahin hain).

### Step 2.2 — `backend\.env` banao (sirf ek dafa)

File: **`backend\.env`**

```
PORT=5000
CLIENT_URL=http://localhost:3000
ADMIN_URL=http://localhost:5173
MONGO_URI=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/voice_converter?retryWrites=true&w=majority
JWT_SECRET=koi-lamba-random-string-yahan
```

> `MONGO_URI` kahan se aayega → **Section 4.1** dekho.

### Step 2.3 — `frontend\.env` banao (sirf ek dafa)

File: **`frontend\.env`**

```
VITE_API_BASE_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
```

`admin\.env` bhi chahiye to: `VITE_API_BASE_URL=http://localhost:5000`

### Step 2.4 — Roz ka kaam (development)

```powershell
cd d:\Voice_Converter\backend
npm run dev
```

| App | URL |
|---|---|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:5000 |
| Admin | http://localhost:5173 |

Band karna: **Ctrl + C** (teeno ek saath band ho jate hain)

### Step 2.5 — Local par production jaisa test (ek hi port)

```powershell
cd d:\Voice_Converter\backend
npm run start:web
```

→ **http://localhost:5000** par poori app (frontend + API + socket ek hi URL par)
Check: http://localhost:5000/health → `{"status":"OK",...}`

## 3. Free public link (turant share)

```powershell
cd d:\Voice_Converter\backend
npm run share
```

Terminal mein aisa aayega:

```
════════════════════════════════════════════════
  AAPKA LIVE LINK (share kar sakte ho)
  https://xxxx-yyyy.trycloudflare.com
════════════════════════════════════════════════
```

**Rules:**

- Pehle **Cloudflare** try hota hai; agar ISP block kare (kuch networks par hota hai) to script khud **localtunnel (`*.loca.lt`)** par switch ho jati hai
- Link **tab tak chalta hai jab tak ye terminal khula hai** (pc on)
- Har run par **naya** link milta hai
- Band karna: **Ctrl + C**
- Mobile par yahi link kholo → Chrome menu **⋮ → Install app** = app install

> 24/7 link chahiye to Section 4 karo (Render) — wo hamesha chalta hai.

---

## 4. 24/7 free hosting — Render (ek link)

### Step 4.1 — MongoDB Atlas (free database)

1. https://cloud.mongodb.com → sign up → **Create** → **M0 / Free** → region **Singapore** (ya Mumbai) → **Create**
2. **Database Access** → **Add New Database User** → username + password
   - Password mein sirf **letters + numbers** rakho (special chars URL todte hain)
3. **Network Access** → **Add IP Address** → **Allow Access From Anywhere** (`0.0.0.0/0`) → **Confirm**
4. **Connect → Drivers** → connection string copy karo aur database name `voice_converter` likho:
   ```
   mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/voice_converter?retryWrites=true&w=majority
   ```

### Step 4.2 — Render par deploy (manual — 4 field bharne hain)

1. https://dashboard.render.com → **GitHub** se sign up → repo access do
2. **New +** → **Web Service** → repo `Abrar-141/Voice_Converter` → **Connect**
3. Ye 4 field bharo (baqi default chhod do):
   | Field | Value |
   |---|---|
   | **Root Directory** | *(khali chhodo — repo root)* |
   | **Build Command** | `npm --prefix frontend install && npm --prefix frontend run build && npm --prefix backend install` |
   | **Start Command** | `node backend/server.js` |
   | **Health Check Path** | `/health` |
4. **Environment** → **Add Environment Variable**:
   | Key | Value |
   |---|---|
   | `MONGO_URI` | Step 4.1 wali string |
   | `JWT_SECRET` | koi lamba random string (Render mein "Generate" button bhi hai) |
5. **Create Web Service** → 3-5 min wait → aapka link:
   ```
   https://voice-converter.onrender.com
   ```

> Isme frontend + API + socket **ek hi service** par hain — koi Vercel, koi CORS setup nahi.
> `Auto-Deploy` on rahe to `git push` par khud update hota rahega.

### Step 4.3 — Deploy ke baad check

| URL | Kya aana chahiye |
|---|---|
| `https://voice-converter.onrender.com/health` | `{"status":"OK",...}` |
| `https://voice-converter.onrender.com/` | poori app (landing page) |
| `https://voice-converter.onrender.com/privacy.html` | privacy page |
| `https://voice-converter.onrender.com/.well-known/assetlinks.json` | JSON |

Aur app mein: signup → code screen → dashboard (DB + login theek), translate test, `F12` → Console mein **CORS error nahi**.

### Step 4.4 — Live update (kaam saath saath)

```powershell
git add .
git commit -m "kya change kiya"
git push
```

→ Render **1-2 min** mein khud naya version live kar deta hai (`autoDeploy` on hai).

### Step 4.5 — Free plan ki sach

- 15 min inactivity ke baad service **sleep** → pehla request ~40s
- Fix: **https://cron-job.org** (free) → har 10 min `https://voice-converter.onrender.com/health` ping
- Ya $7/month plan (always-on) — jab users barh jayein

## 5. Phone/desktop par app install (PWA, free)

1. Link kholo: `https://voice-converter.onrender.com` (ya apna Render/Vercel link)
2. **Android Chrome:** menu **⋮** → **"Install app"** / **"Add to Home screen"**
3. **iPhone Safari:** Share → **"Add to Home Screen"**
4. **Desktop Chrome:** address bar mein **install icon** (⊕) → Install

Bas — home screen par icon ban jayega, full-screen khulega, bilkul app jaisa.
PWA ke liye ye files app mein already hain: `manifest.webmanifest`, `sw.js`, `icons/*`.

---

## 6. APK banana (free)

1. https://www.pwabuilder.com kholo
2. Apna live link daalo → **Start** → **Package for stores** → **Android**
3. Settings:
   - **Package ID:** `com.voiceconverter.app` (baad mein badal nahi sakte)
   - **App name:** Voice Converter
   - **Signing key:** **Create new** (PWABuilder key + password dega — **safe rakho**, future updates ke liye zaroori)
4. **Download** → ZIP milega:
   - `.apk` → phone par direct install (test ke liye)
   - `.aab` → Play Store upload ke liye
   - `assetlinks.json` → Section 7.2 ke liye
   - `signing-key-info.txt` → Play App Signing ke liye

---

## 7. Play Store par publish ($25 one-time)

### Step 7.1 — Play Console account

1. https://play.google.com/console → **Sign up** → **$25 one-time** payment + ID verification
2. **Create app** → App name `Voice Converter`, language, type **App**, **Free**

### Step 7.2 — `assetlinks.json` update (warna app ke upar URL bar dikhegi)

1. PWABuilder ke ZIP se `assetlinks.json` kholo → `package_name` + `sha256_cert_fingerprints` copy karo
2. File mein paste karo: **`frontend/public/.well-known/assetlinks.json`**
3. Push karo (Render auto deploy):
   ```powershell
   git add . ; git commit -m "twa asset links" ; git push
   ```
4. Verify: `https://voice-converter.onrender.com/.well-known/assetlinks.json` → JSON dikhna chahiye

### Step 7.3 — AAB upload

1. **Testing → Internal testing → Create new release** → `.aab` upload
2. Apne phone par test karo (Play Store se install ho jayega)

### Step 7.4 — Production ke liye ye bharna hai

| Section | Kya chahiye |
|---|---|
| Store listing | Short description (80 chars), full description (4000), app icon **512×512** (`frontend/public/icons/icon-512.png`), feature graphic **1024×500** (Canva), kam se kam **2 phone screenshots** (1080×1920) |
| Privacy policy URL | `https://voice-converter.onrender.com/privacy.html` |
| Data safety | Name, email, messages, **microphone**, **camera** declare karo; Ads = **No** |
| Content rating | Questionnaire bharo (aksar "Everyone") |
| Target audience | 13+ |
| Target API level | 35+ (PWABuilder latest deta hai) |

3. **Submit for review** → **1-7 din** → live 🎉

**Screenshots kaise:** Chrome → `F12` → `Ctrl+Shift+M` (device toolbar) → 1080×1920 → screenshot.

---

## 8. Commands cheat-sheet

> Saare commands `cd d:\Voice_Converter\backend` ke baad chalane hain.

| Command | Kya karta hai |
|---|---|
| `npm run install:all` | sab packages install (backend + frontend + admin, ek dafa) |
| `npm run dev` | development: frontend 3000 + backend 5000 + admin 5173 |
| `npm run build:web` | frontend ka production build (`frontend/dist`) |
| `npm run start:web` | build + ek hi port 5000 par poori app |
| `npm run share` | **free public link** (temporary) |
| `npm run build:all` | frontend + admin dono ka build |
| `npm start` | sirf backend (frontend/dist serve karta hai agar build ho) |
| `git push` | live site auto update (Render) |

| Local URL | Kaam |
|---|---|
| http://localhost:3000 | frontend (dev, hot reload) |
| http://localhost:5000 | backend API + (`start:web` ke baad) poori app |
| http://localhost:5000/health | health check |
| http://localhost:5173 | admin panel |

## 9. Troubleshooting

| Problem | Wajah + hal |
|---|---|
| `blocked by CORS policy` | Sirf tab jab frontend aur backend alag domains par ho — single-service setup mein ye masla nahi aata |
| Prod mein API `localhost:5000` hit ho rahi | `.env`/host env vars sahi nahi → build dobara karo (`npm run build:web` ya `git push`) |
| Pehla page ~40s leta hai | Render free ka cold start → cron-job.org se ping lagao (Step 4.5) |
| Mongo connection timeout | Atlas → Network Access mein `0.0.0.0/0`; password URL-encode karo |
| Login ke baad turant logout | `JWT_SECRET` empty ya badal gaya → Render env check |
| Blank white screen | Deploy logs dekho → build fail hua hoga (`npm run build:web` local par test karo) |
| Mic/camera prompt nahi aata | **HTTPS lazmi** hai (Render par hai); localhost bhi allowed hai |
| "Install app" option nahi dikhta | Manifest/SW load nahi hue → Lighthouse → PWA audit chalao |
| APK mein upar URL bar dikhti hai | `assetlinks.json` ka fingerprint/package galat (Step 7.2) |
| `npm run share` par link nahi mila | ISP ne Cloudflare block kiya → localtunnel fallback karo; dono fail hon to mobile hotspot, ya Render (Section 4) |
| Mongo user/pass bhool gaye | Atlas → Database Access → user edit / naya user banao |

---

## 10. Zaroori notes (security + speed)

1. **Security (public karne se pehle):** admin panel par login nahi hai aur kuch write routes
   (`/api/features`, `/api/reviews`, `/api/homepictures`, `/api/infosections`, `/api/languages`, `/api/meetings`)
   par auth middleware nahi hai. Public link par koi bhi content modify/delete kar sakta hai.
   → Admin ko public deploy na karo, ya pehle login + auth middleware add karo.
2. **Speed:** `/api/features` ~**8.7 MB** data bhejta hai (images base64 form mein DB se aati hain).
   Mobile/free hosting par slow. → Images ko Cloudinary/file storage par shift karo ya API se image field hata kar
   alag endpoint banao.
3. **Secrets:** `.env` files `.gitignore` mein hain — inhein commit mat karo. `.env` ka template Section 2.2/2.3 mein hai.
4. **Play Store fee:** $25 **one-time** (har saal nahi). Play ke baghair bhi app share kar sakte ho (PWA/APK — free).

---

## Project structure (quick look)

```
Voice_Converter/
├─ backend/            Express + Socket.IO + Mongoose (API + frontend serve)
│  ├─ server.js        /api routes, /health, frontend/dist serve
│  ├─ scripts/         dev.js (npm run dev), share.js (npm run share), reset-password.js
│  └─ src/{config,models,routes}
├─ frontend/           Vite + React (PWA)
│  ├─ public/          manifest.webmanifest, sw.js, icons/, privacy.html, .well-known/
│  └─ src/{screens,components,css,api,services}
├─ admin/              Vite + React admin panel
└─ README.md           ye guide
```



