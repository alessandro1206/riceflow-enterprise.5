# RiceFlow Enterprise (PP Bumi Mas — Beras Busur)

Integrated Rice Mill & Trading ERP with CoreTax Finance, AI Operational Assistant, Self-Service Brand Media Settings, Multi-Role User Management, and Weighbridge Desktop Integration.

## Project Structure

- `App.tsx`, `index.tsx`, `config.ts`, `BrandImageContext.tsx`, `components/` — React + TypeScript + Vite web ERP frontend:
  - Core modules: Dashboard, Trading & Surat Jalan, Produksi & Gabah, Pembukuan, CoreTax Finance, Tagihan & Jatuh Tempo, Laporan Laba Rugi, Tanya RiceFlow AI
  - Admin/Manager modules: **Pengaturan Gambar** (`components/MediaSettingsPanel.tsx`) for self-service brand & product photography, and **Manajemen Pengguna** (`components/UserManagementPanel.tsx`) for multi-role account administration (`admin`, `manager`, `operator`, `kasir`)
- `backend/` — Flask + SQLAlchemy + JWT REST API, CoreTax Excel export, and Weighbridge webhook endpoint
- `WEIGHBRIDGE_FOR_USB/` — Electron desktop app (`main.js`, `preload.js`, source-editable `web/index.html`, `web/styles.css`, `web/app.js`) for CAS 200i RS-232 serial scale, Dahua RTSP/snapshot IP camera, and Gemini ALPR

## Setup & Running Locally (Windows PowerShell)

### 1. Backend (Flask)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Edit backend\.env with JWT_SECRET_KEY, WEIGHBRIDGE_API_KEY, GEMINI_API_KEY
# Optional: set ADMIN_DEFAULT_PASSWORD before first run
python app.py
```
> **First-Run Admin Account:** On initial database bootstrap, `backend/app.py` automatically creates the `admin` user. Set `ADMIN_DEFAULT_PASSWORD` in `backend/.env` before starting, or check the local development startup console output for the generated password and change it immediately.

### 2. Web Frontend (Vite)
```powershell
npm install
Copy-Item .env.example .env.local
# Edit .env.local if needed (defaults to http://localhost:5000)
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
> **macOS / Linux Note:** Replace `Copy-Item` with `cp` and `.\.venv\Scripts\Activate.ps1` with `source .venv/bin/activate`.
