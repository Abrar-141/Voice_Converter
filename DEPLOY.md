# Voice Converter — Free Hosting + Play Store Guide

Aapka stack: **Vite + React (frontend)** + **Express 5 + Socket.IO (backend)** + **MongoDB (Mongoose)** + alag **Admin** panel.

> ⭐ **Sabse aasaan rasta (recommended):** backend hi frontend ko serve karta hai → **ek hi Render service = ek link**.
> Usme koi Vercel, koi `CLIENT_URL`, koi CORS setup nahi chahiye. Steps: **Section 15** (sabse neeche).
> Neeche Section 4-8 wala **alag-alag wala (Vercel + Render)** setup hai — behtar speed ke liye, thoda zyada kaam.

---

## 0. Pehle sach jaan lo (free kya hai, paid kya)

| Cheez | Free? | Detail |
|---|---|---|
| Web hosting (frontend) | Haan | Vercel / Netlify / Cloudflare Pages — free tier, HTTPS + custom domain |
| Backend API + Socket.IO | Haan (limits ke saath) | Render free web service — 750 hours/month, 15 min idle ke baad sleep |
| Database | Haan | MongoDB Atlas **M0** — 512 MB free forever |
| Domain | Nahi (optional) | Vercel ka `*.vercel.app` subdomain free hai |
| **Google Play Store** | **Nahi** | **$25 USD one-time** developer registration (Play Console). Iske baghair app publish nahi hoti |
| Android APK banana | Haan | PWABuilder (free) ya Capacitor (free) |
| Apple App Store | Nahi | $99 USD / year (iOS chahiye to) |

> Play Store "free" nahi hota — lekin APK/PWA free hai. Neeche dono raste diye hain.

**Kharcha table:**

| Setup | Monthly cost |
|---|---|
| Frontend (Vercel Hobby) | $0 |
| Backend (Render Free) | $0 |
| DB (Atlas M0) | $0 |
| Play Console | $25 one-time (~7,000 PKR / ~₹2,100) |
| Total pehla saal | **~$25 one-time** |

---

## 1. Final architecture (jo banega)

```
                     https://voice-converter.vercel.app          (frontend, PWA)
                                    |
                     https://voice-converter-api.onrender.com    (Express + Socket.IO)
                                    |
                     MongoDB Atlas (M0 free cluster)
```

---

## 2. Prerequisites

- [ ] GitHub account + repo (code push ho)
- [ ] MongoDB Atlas account (free)
- [ ] Render account (GitHub se signup)
- [ ] Vercel account (GitHub se signup)
- [ ] Node 18+ local (already hai)

---

## 3. Step 1 — Code GitHub par push karo

```bash
cd d:\Voice_Converter
git add .
git commit -m "deploy setup: pwa manifest, service worker, render blueprint"
git push origin main
```

`.env` files `.gitignore` mein hain — **commit nahi hongi** (theek hai, secrets safe).
`.env.example` files commit hoti hain — sirf names batati hain, values nahi.

---

## 4. Step 2 — MongoDB Atlas (free database)

1. https://cloud.mongodb.com → **Create** → **M0 Free** → region apne qareeb (e.g. Mumbai/Singapore).
2. **Database Access** → *Add New Database User* → username + strong password (yaad rakho).
3. **Network Access** → *Add IP Address* → **`0.0.0.0/0`** (Allow from anywhere).
   > Render ke IP har deploy par badalte hain, isliye 0.0.0.0/0 chahiye. Security password + JWT se aati hai.
4. **Connect → Drivers** → connection string copy karo:
   ```
   mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/voice_converter?retryWrites=true&w=majority
   ```
   Password mein `@ : /` ho to URL-encode karo (`@` → `%40`).
5. Ye string = aapka **`MONGO_URI`**.

---

## 5. Step 3 — Backend ko Render par deploy karo (free)

Repo mein **`render.yaml`** already bana diya hai, isliye:

1. https://dashboard.render.com → **New +** → **Blueprint** → GitHub repo select karo.
2. Render `render.yaml` padh kar service bana dega: `voice-converter-api`, rootDir `backend`, build `npm install`, start `npm start`.
3. **Environment** tab kholo aur ye 3 values bharo:
   | Key | Value |
   |---|---|
   | `MONGO_URI` | Step 2 ki Atlas connection string |
   | `CLIENT_URL` | frontend ka URL (Step 4 ke baad pata chalega — filhal `http://localhost:3000` daal do, baad mein update karna) |
   | `ADMIN_URL` | admin ka URL (ya `http://localhost:5173`) |
   `JWT_SECRET` Render khud generate kar dega (`generateValue: true`).
4. **Create / Deploy** → deploy hone tak wait (2-4 min).
5. Test karo:
   ```
   https://voice-converter-api.onrender.com/health
   ```
   Aana chahiye: `{"status":"OK","timestamp":"..."}`

> Blueprint ke bajaye manual bhi ho sakta hai: **New + → Web Service** → root directory `backend`, build `npm install`, start `npm start`, same env vars.

**Free tier ki sach:** 15 min inactivity ke baad service **sleep** ho jati hai, pehla request ~30-60s leta hai (cold start). Us waqt socket connect retry karega — data kharab nahi hota. Behtar UX ke liye https://cron-job.org (free) se har 10 min `https://voice-converter-api.onrender.com/health` ping karwao.

---

## 6. Step 4 — Frontend ko Vercel par deploy karo (free)

1. https://vercel.com/new → GitHub repo **import** karo.
2. Settings:
   | Field | Value |
   |---|---|
   | **Root Directory** | `frontend` |
   | **Framework Preset** | Vite |
   | **Build Command** | `npm run build` |
   | **Output Directory** | `dist` |
   | **Install Command** | `npm install` |
3. **Environment Variables** (build se pehle add karo — Vite values build time par bake hoti hain):
   | Key | Value |
   |---|---|
   | `VITE_API_BASE_URL` | `https://voice-converter-api.onrender.com` |
   | `VITE_SOCKET_URL` | `https://voice-converter-api.onrender.com` |
4. **Deploy** → URL milega: `https://voice-converter-xxxx.vercel.app`
5. **Ab wapas Render** → Environment → `CLIENT_URL` = yahi Vercel URL (trailing slash ke baghair) → **Manual Deploy → Clear build cache & deploy**.
   > Backend code me origin exact-match hota hai (`allowedOrigins.includes(origin)`), isliye `https://abc.vercel.app/` (slash ke saath) nahi, bina slash wala daalo.

---

## 7. Step 5 — Admin panel (optional, par SAVDHANI)

> **Zaroori security note:** admin panel par abhi **login nahi hai** aur backend ke zyada tar write routes
> (`/api/features`, `/api/reviews`, `/api/homepictures`, `/api/infosections`, `/api/languages`, `/api/meetings`)
> par **auth middleware nahi** hai. Public deploy karne par **koi bhi** unhe modify/delete kar sakta hai.
>
> Options:
> - **Behtar:** admin ko public deploy hi na karo (local `npm run dev` se content manage karo), ya
> - Deploy karna hai to pehle admin login + backend auth middleware add karo, ya
> - Vercel par admin project deploy kar ke Cloudflare Access / basic-auth middleware laga do (free tier).

Deploy karna ho to same tarah: root `admin`, build `npm run build`, output `dist`, env `VITE_API_BASE_URL = https://voice-converter-api.onrender.com`.

---

## 8. Step 6 — Smoke test checklist

Deploy ke baad ye sab check karo:

- [ ] `https://<api>/health` → OK
- [ ] Frontend khulta hai, signup form ki fields **khali** hain
- [ ] Signup → verify code screen → dashboard (matlab DB + JWT theek)
- [ ] Reload par logged-in rehta hai (`vc_token` local storage)
- [ ] Translate feature jawab deta hai (`POST /api/translate`)
- [ ] DevTools → Console mein **CORS error nahi**
- [ ] DevTools → Network → `socket.io` request 200 (socket connected)
- [ ] Mic permission prompt aata hai call/chat page par (HTTPS par hi aata hai)
- [ ] Lighthouse → Installability: "App is installable" (PWA manifest + SW ready hain)

---

## 9. Play Store par kaise daalein (TWA / PWABuilder route — sabse sasta rasta)

Aapka app already web hai, isliye **TWA (Trusted Web Activity)** best hai: Chrome ka full-screen wrapper,
naya code likhna nahi padta, app auto-update rehti hai jaise website. APK size ~1-2 MB.

### Step A — PWA ready hai (ye main ne bana diya)

- [x] `frontend/public/manifest.webmanifest`
- [x] `frontend/public/sw.js` + `main.jsx` mein registration (sirf production)
- [x] Icons: `frontend/public/icons/icon-192.png`, `icon-512.png`, `maskable-512.png`
- [x] `frontend/public/privacy.html` (Play Console isi ko privacy policy URL banata hai)

Test: phone Chrome → site kholo → menu (⋮) → **"Add to Home screen" / "Install app"** dikhna chahiye.

### Step B — PWABuilder se Android package banao (free)

1. https://www.pwabuilder.com → apna Vercel URL daalo → **Start**.
2. **Package for stores → Android**:
   - Package ID: `com.voiceconverter.app` (baad mein badal nahi sakte)
   - App name: `Voice Converter`
   - Signing key: **Create new** (PWABuilder khud keystore + password dega — **inhein safe rakho**, future updates ke liye zaroori)
3. Download ZIP. Usme milega:
   - `*.aab` → Play Console mein upload karne ke liye
   - `*.apk` → phone par test karne ke liye
   - `assetlinks.json` → digital asset links (URL bar chhupane ke liye)
   - `signing-key-info.txt` → Play App Signing ke liye

### Step C — assetlinks.json update karo (warna app ke upar URL bar dikhegi)

1. `frontend/public/.well-known/assetlinks.json` kholo.
2. PWABuilder ke `assetlinks.json` se `package_name` + `sha256_cert_fingerprints` copy kar ke replace karo.
3. Push → Vercel auto redeploy.
4. Verify: `https://<your-domain>/.well-known/assetlinks.json` → JSON dikhna chahiye (404 nahi).
   > Baad mein Play App Signing enable karne par fingerprint badal jata hai — Play Console se
   > "App integrity → App signing key certificate" ka SHA-256 copy kar ke yahan daalna.

### Step D — Play Console (yahan $25 lagta hai)

1. https://play.google.com/console → sign up → **$25 one-time** + ID verification.
2. **Create app** → App name, default language, type "App", "Free".
3. **Testing → Internal testing** par pehle `.aab` upload karo aur khud test karo (free, fast).
4. **Production release** ke liye ye bharna padta hai:
   | Section | Kya chahiye |
   |---|---|
   | Store listing | Short desc (80 chars), full desc (4000), app icon **512×512** (hamara `icon-512.png`), feature graphic **1024×500**, min 2 phone screenshots |
   | Privacy policy | `https://<your-domain>/privacy.html` (pehle `YOUR_EMAIL_HERE` / `YOUR_NAME_HERE` replace karo) |
   | Data safety | Name, email, messages, **microphone**, **camera** declare karo; Ads = No |
   | Content rating | Questionnaire bharo (typically "Everyone") |
   | Target audience | 13+ |
   | Target API level | 35+ (PWABuilder latest deta hai, 2025/2026 requirement) |
5. Submit → review **1-7 din** → live.

**Screenshots kaise:** desktop Chrome → F12 → device toolbar (Ctrl+Shift+M) → 1080×1920 → screenshots lo.

---

## 10. Play Store ke baghair — bilkul free options

1. **PWA install** (recommended): user browser se "Install app" kare. Free, instant, Play ki review nahi.
2. **APK direct share**: PWABuilder ka `.apk` Google Drive/site se do. User ko "Install unknown apps" allow karna padta hai.
3. **Amazon Appstore / Samsung Galaxy Store**: submission free, audience chhoti.
4. **iOS**: App Store ke liye Apple Developer $99/year; ya iPhone Safari → "Add to Home Screen" (free PWA).

---

## 11. Troubleshooting (99% masle yahi hote hain)

| Problem | Wajah + hal |
|---|---|
| Console: `blocked by CORS policy` | Render env mein `CLIENT_URL` exact frontend URL ho (no trailing slash) → redeploy |
| Prod mein API `localhost:5000` par ja rahi hai | `VITE_API_BASE_URL` Vercel env mein add nahi tha → add karo → **Redeploy** (Vite value build time par bake hoti hai) |
| Socket connect nahi hota | `VITE_SOCKET_URL` galat/missing → API wala hi URL daalo → redeploy |
| Login ke baad turant logout | `JWT_SECRET` empty ya badla hua → Render env check |
| Mongo connection timeout | Atlas → Network Access mein `0.0.0.0/0` add karo; password URL-encode karo |
| Pehla request ~50s leta hai | Render free cold start — normal. cron-job.org se 10 min ping lagao |
| Mic/camera prompt nahi aata | HTTPS lazmi (Vercel par hai). iOS par sirf user tap ke baad permission |
| "Install app" option nahi dikhta | manifest/SW nahi mil rahe → Lighthouse → PWA audit chalao |
| TWA mein upar URL bar dikh rahi hai | `.well-known/assetlinks.json` ka fingerprint/package mismatch |
| Blank white screen | Vercel → Deployments → build logs dekho (env missing / build error) |

---

## 12. Free tier limits (jaan lena zaroori)

| Service | Free limit |
|---|---|
| Render Web Service | 750 hours/month, 15 min idle → sleep, 512 MB RAM, koi persistent disk nahi |
| MongoDB Atlas M0 | 512 MB storage, shared CPU, 500 connections |
| Vercel Hobby | 100 GB bandwidth/month. Commercial/monetized app ke liye technically Pro ($20/mo) chahiye |
| Cloudflare Pages | Unlimited bandwidth (frontend ka best free option) |

---

## 13. Live karne se pehle 3 recommended improvements

1. **Images bohat bhaari hain** — `home01/02/03.png.jpg` + logo har ek ~2 MB, build ~8 MB. WebP mein convert karo
   (total ~600 KB) warna mobile 4G par pehla load 10s+ le sakta hai.
2. **Admin + write routes par auth** — upar section 7 ka note dekho. Public API par koi bhi content badal sakta hai.
3. **Rate limiting** — `/api/auth/*` aur `/api/translate` par `express-rate-limit` lagao
   (free translate providers ka quota aur brute-force dono se bachne ke liye).

---

## 14. Quick runbook (TL;DR)

```
1. git push  (repo GitHub par)
2. MongoDB Atlas M0 → connection string (MONGO_URI)
3. Render → Blueprint (render.yaml) → MONGO_URI, CLIENT_URL, ADMIN_URL daalo → /health test
4. Vercel → root = frontend → VITE_API_BASE_URL + VITE_SOCKET_URL daalo → Deploy
5. Render → CLIENT_URL = Vercel URL (no slash) → redeploy
6. Phone par site kholo → "Install app" test (PWA)
7. PWABuilder.com → Android → .aab + assetlinks.json download
8. assetlinks.json repo mein replace → push → verify URL
9. Play Console ($25 one-time) → Internal testing → .aab upload
10. Store listing + privacy policy URL + Data safety → Production → Review (1-7 din)
```

Kul kharcha: **$0 web hosting** + **$25 one-time** (agar Play Store chahiye).

---

## 15. ⭐ EK HI SERVICE wala (sabse aasaan free tareeqa)

Isme **ek hi Render service** frontend + API + Socket.IO sab kuch serve karti hai → **ek link** jo share kar sako.
Iska fayda: koi Vercel nahi, koi CORS config nahi, koi `CLIENT_URL` nahi, socket automatically same origin par chalta hai.

> Ye setup code mein already ready hai: `backend/server.js` `frontend/dist` milne par usko serve karta hai.

### 15.1 MongoDB Atlas
Section 4 (Step 2) wahi hai — M0 free cluster + `0.0.0.0/0` network access + connection string.

### 15.2 Render par deploy (5 clicks)
1. https://dashboard.render.com → **New +** → **Blueprint** → repo select → **Apply**
2. Ye file (`render.yaml`) khud bana degi:
   - build: `frontend` install + build, phir `backend` install
   - start: `node backend/server.js`
3. Bas **`MONGO_URI`** daalo → **Apply** (`JWT_SECRET` khud generate hota hai)
4. 3-5 min baad service chalu. Aapka link:
   ```
   https://voice-converter.onrender.com
   ```

### 15.3 Check
| URL | Kya aana chahiye |
|---|---|
| `https://voice-converter.onrender.com/health` | `{"status":"OK",...}` |
| `https://voice-converter.onrender.com/` | poori app (landing page) |
| `https://voice-converter.onrender.com/privacy.html` | privacy page (Play Store ke liye) |
| `https://voice-converter.onrender.com/.well-known/assetlinks.json` | JSON (TWA ke liye) |

### 15.4 Live update (kaam saath saath)
`git push` karo → Render 1-2 min mein khud naya build deploy kar deta hai (autoDeploy on).
Frontend change kiya ho to push se pehle local test: `npm run start:web` → http://localhost:5000

### 15.5 Free plan ki sach
- 15 min inactivity ke baad service sleep → pehla request ~40s
- Fix: https://cron-job.org (free) se har 10 min `https://voice-converter.onrender.com/health` ping karo
- Ya $7/month plan lo (always-on) — baad mein jab users badh jayein

### 15.6 Instant link (bina kisi account ke, testing/share ke liye)
```powershell
npm run share
```
→ Cloudflare ka `https://xxxx.trycloudflare.com`, aur agar ISP usko block kare to `https://xxxx.loca.lt`.
Deploy se pehle logon ko dikhane ke liye best (link tab tak chalta hai jab tak terminal khula hai).

---

## 16. Kaam karte rehna jab site live ho (workflow)

| Kaam | Command |
|---|---|
| Local par code likhna (hot reload) | `npm run dev` → http://localhost:3000 |
| Local par final build test | `npm run start:web` → http://localhost:5000 |
| Logon ko temporary link | `npm run share` |
| Live site update | `git add . ; git commit -m "..." ; git push` → auto deploy |
| DB dekhna | https://cloud.mongodb.com → Browse Collections |

**Secrets kabhi commit na karo:** `.env` files `.gitignore` mein hain ✓

**⚠️ Yaad rakho:** admin panel aur kuch write routes par abhi auth nahi hai (Section 7 dekho) —
public link share karne se pehle iska khayal rakho, warna koi bhi content badal sakta hai.

