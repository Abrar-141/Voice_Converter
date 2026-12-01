# Voice Converter — Run Steps (Terminal)

> Saari commands **`d:\Voice_Converter\backend`** folder se chalti hain.

---

## 1) Install (sirf pehli dafa)

```powershell
cd d:\Voice_Converter\backend
npm run install:all
```

---

## 2) `.env` files banao (sirf pehli dafa)

### `backend\.env`

```
PORT=5000
CLIENT_URL=http://localhost:3000
ADMIN_URL=http://localhost:5173
MONGO_URI=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/voice_converter?retryWrites=true&w=majority
JWT_SECRET=koi-lamba-random-string
```

### `frontend\.env`

```
VITE_API_BASE_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
```

### `admin\.env`

```
VITE_API_BASE_URL=http://localhost:5000
```

---

## 2b) Email codes — verification / forgot password (optional)

Asli email par code bhejne ke liye **Gmail App Password** chahiye:

1. Google Account → **Security** → **2-Step Verification** ON karo
2. Usi page → **App passwords** → naam `Voice Converter` → **Create** → 16-char password copy karo
3. `backend\.env` mein ye bharo:

```
MAIL_HOST=smtp.gmail.com
MAIL_PORT=465
MAIL_SECURE=true
MAIL_USER=your@gmail.com
MAIL_PASS=abcdefghijklmnop      # app password (spaces ke baghair)
MAIL_FROM=Voice Converter <your@gmail.com>
ALLOW_DEV_CODE=false            # production: demo code band
```

4. Test karo: `npm run mail:test` → aapke inbox mein test email aayega
5. Status check: http://localhost:5000/api/auth/mail-status → `"ready": true`

Ab **signup verification**, **forgot password** aur **email verify** ka 6-digit code email par aayega.
SMTP set na ho to app demo mode mein code screen par dikha deta hai (testing ke liye).

---

## 3) Development chalao (roz ka kaam)

```powershell
cd d:\Voice_Converter\backend
npm run dev
```

| App | URL |
|---|---|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:5000 |
| Admin | http://localhost:5173 |
| Health check | http://localhost:5000/health |

**Band karna:** `Ctrl + C` (teeno ek saath band ho jate hain)

---

## 4) Local full app (ek hi port par)

```powershell
cd d:\Voice_Converter\backend
npm run start:web
```

→ **http://localhost:5000** par poori app (frontend + API + socket)

---

## 5) Build

```powershell
cd d:\Voice_Converter\backend
npm run build:web     # sirf frontend ka build
npm run build:all     # frontend + admin dono
```

---

## 6) Sirf backend start karna

```powershell
cd d:\Voice_Converter\backend
npm start
```

---

## 7) Kaam GitHub par save karna

```powershell
cd d:\Voice_Converter
git add .
git commit -m "kya change kiya"
git push
```

---

## All commands (quick)

| Command | Kaam |
|---|---|
| `npm run install:all` | backend + frontend + admin packages install |
| `npm run dev` | frontend 3000 + backend 5000 + admin 5173 |
| `npm run start:web` | build + ek hi port par poori app |
| `npm run build:web` | frontend build |
| `npm run build:all` | frontend + admin build |
| `npm start` | sirf backend server |

---

## Folder structure

```
Voice_Converter/
├─ backend/     API + socket + scripts/ (dev runner)
├─ frontend/    React app (Vite)
├─ admin/       Admin panel
└─ README.md    ye run steps
```
