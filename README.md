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

## URLs & IPs

| App | Local URL | LAN IP URL | Port |
|---|---|---|---|
| Frontend | http://localhost:3000 | http://192.168.0.231:3000 | 3000 |
| Admin | http://localhost:5173 | http://192.168.0.231:5173 | 5173 |
| Backend API | http://localhost:5000 | http://192.168.0.231:5000 | 5000 |
| Health | http://localhost:5000/health | http://192.168.0.231:5000/health | 5000 |

> LAN IP (Wi-Fi): `192.168.0.231` — mobile/doosre device se kholne ke liye Vite ko `--host` se chalana hoga.
