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

## 5) Free public link (logon ko share karne ke liye)

```powershell
cd d:\Voice_Converter\backend
npm run share
```

→ terminal mein link aayega (Cloudflare, na chale to localtunnel `*.loca.lt`)
**Band karna:** `Ctrl + C`

---

## 6) Build

```powershell
cd d:\Voice_Converter\backend
npm run build:web     # sirf frontend ka build
npm run build:all     # frontend + admin dono
```

---

## 7) Sirf backend start karna

```powershell
cd d:\Voice_Converter\backend
npm start
```

---

## 8) Kaam GitHub par save karna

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
| `npm run share` | free public link (temporary) |
| `npm run build:web` | frontend build |
| `npm run build:all` | frontend + admin build |
| `npm start` | sirf backend server |

---

## Folder structure

```
Voice_Converter/
├─ backend/     API + socket + (frontend/dist serve) + scripts/
├─ frontend/    React app (PWA)
├─ admin/       Admin panel
└─ README.md    ye run steps
```
