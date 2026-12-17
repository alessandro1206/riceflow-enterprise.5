# RiceFlow Enterprise (Bumi Mas Group)

Integrated Rice Mill & Trading ERP with CoreTax Finance, AI Operational Assistant, and Weighbridge Desktop Integration.

## Project Structure

- `App.tsx`, `index.tsx`, `config.ts`, `components/` — React + TypeScript + Vite web ERP frontend
- `backend/` — Flask + SQLAlchemy + JWT REST API & CoreTax Excel export
- `WEIGHBRIDGE_FOR_USB/` — Electron desktop app for CAS 200i serial scale, Dahua RTSP/snapshot camera, and Gemini ALPR

## Setup & Running Locally

### 1. Backend (Flask)
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
# Edit backend/.env with your JWT_SECRET_KEY, WEIGHBRIDGE_API_KEY, GEMINI_API_KEY
python app.py
```

### 2. Web Frontend (Vite)
```bash
npm install
copy .env.example .env.local
# Edit .env.local if needed (defaults to http://localhost:5000)
npm run dev
```

### 3. Weighbridge Desktop App (Electron)
```bash
cd WEIGHBRIDGE_FOR_USB
npm install
copy .env.example .env
# Download ffmpeg locally if using RTSP live feed:
powershell -ExecutionPolicy Bypass -File unduh_ffmpeg.ps1
npm start
```
