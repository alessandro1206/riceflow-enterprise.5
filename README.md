# RiceFlow Enterprise (PP Bumi Mas — Beras Busur)

Integrated Rice Mill & Trading ERP with CoreTax Finance, AI Operational Assistant, Self-Service Brand Media Settings, Multi-Role User Management, and Weighbridge Desktop Integration.

## Project Structure

- `App.tsx`, `index.tsx`, `config.ts`, `BrandImageContext.tsx`, `components/` — React + TypeScript + Vite web ERP frontend:
  - Core modules: Dashboard, Trading & Surat Jalan, Produksi & Gabah, Pembukuan, CoreTax Finance, Tagihan & Jatuh Tempo, Laporan Laba Rugi, Tanya RiceFlow AI
  - Admin/Manager modules: **Pengaturan Gambar** (`components/MediaSettingsPanel.tsx`) for self-service brand & product photography, and **Manajemen Pengguna** (`components/UserManagementPanel.tsx`) for multi-role account administration (`admin`, `manager`, `operator`, `kasir`)
- `worker/` — Cloudflare Workers + D1 (`riceflow-api` at `https://riceflow-api.pp-bumi-mas.workers.dev`): zero-Python serverless REST API (`worker.js`, `schema.sql`, `wrangler.jsonc`) with JWT + PBKDF2-SHA256 auth, D1 login rate-limiting, CoreTax `.xlsx` export, Gemini AI endpoint, and Weighbridge webhook
- `WEIGHBRIDGE_FOR_USB/` — Electron desktop app (`main.js`, `preload.js`, source-editable `web/index.html`, `web/styles.css`, `web/app.js`) for CAS 200i RS-232 serial scale, Dahua RTSP/snapshot IP camera, and Gemini ALPR

## Setup & Running (Cloudflare Workers + D1)

### 1. Backend (Cloudflare Workers + D1)
Production API is deployed on Cloudflare Workers (`riceflow-api`) at `https://riceflow-api.pp-bumi-mas.workers.dev`, backed by Cloudflare D1 (`pp-bumi-mas-db`).

To apply schema updates, set secrets, or run locally with Wrangler:
```powershell
cd worker
# Optional: enable AI assistant & weighbridge webhook secrets
npx wrangler secret put JWT_SECRET_KEY
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put WEIGHBRIDGE_API_KEY

# Apply D1 schema and run locally
npx wrangler d1 execute pp-bumi-mas-db --local --file=./schema.sql
npx wrangler dev

# Deploy to Cloudflare
npx wrangler d1 execute pp-bumi-mas-db --remote --file=./schema.sql
npx wrangler deploy
```

### 2. Web Frontend (Vite)
```powershell
npm install
Copy-Item .env.example .env.local
# Uses https://riceflow-api.pp-bumi-mas.workers.dev by default (or http://localhost:8787 for local Wrangler dev)
npm run dev
```

### 3. Weighbridge Desktop App (Electron)
```powershell
cd WEIGHBRIDGE_FOR_USB
npm install
Copy-Item .env.example .env
# Edit WEIGHBRIDGE_FOR_USB\.env (GEMINI_API_KEY, WEIGHBRIDGE_API_KEY, WEIGHBRIDGE_API_URL, SCALE_PORT, CAMERA_USER, CAMERA_PASS)
# Download ffmpeg.exe locally if using RTSP live feed:
powershell -ExecutionPolicy Bypass -File .\unduh_ffmpeg.ps1
npm start
```
