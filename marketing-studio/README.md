# RiceFlow Creative Dashboard

Windows companion to RiceFlow for drafting Indonesian short-form campaigns. Publishing is manual. This folder is independent of the ERP. Keep the PC running while using it.

## Start

Use Python 3.11+ with Tk, Pillow and Flask. For a new environment install requirements.txt with pip and put FFmpeg on PATH for MP4 export. Windows launchers prefer the existing Hermes Python environment when installed. To choose your own interpreter, run python webserver.py directly.

Run Install Dashboard on D.cmd to add a new Creative Dashboard subfolder. The installer preserves the desktop files. If the original desktop studio is present, they share Projects and the optional local model. Use Start Website.cmd for offline templates or Start Online.cmd for Cloudflare. The browser opens at http://127.0.0.1:8790. Stop with Ctrl+C.

## Online writing

Use your company Cloudflare account ID and a scoped Workers AI token for that account only. Enter both at the local Start Online.cmd prompts. Token entry is hidden and lasts for this server session. Alternatively set RICEFLOW_CF_ACCOUNT and RICEFLOW_CF_TOKEN in the server process environment. Never commit credentials. No .env file is needed.

Only the brand, headline, idea, facts, audience, tone and goal go to Cloudflare on online generation. Keep confidential data out of those fields. The server sends one request to Gemma 4 per generation. The app limits requests to four per minute per process. Check your plan and current quota before use. Paid plans may charge overages. No automatic retries. Select Template if unavailable.

- https://developers.cloudflare.com/workers-ai/get-started/rest-api/
- https://developers.cloudflare.com/workers-ai/platform/pricing/

The dashboard counts outputs in the last 60 project folders. It does not query social analytics. Poster and video rendering stay local. The MP4 is a silent 12-second animated cover. Review drafts before posting.

Start WiFi.cmd is optional for trusted private networks only. Use the address and code printed in the console. HTTP is unencrypted and all signed-in users share projects and any configured AI quota. Never forward this port to the internet. GitHub stores the source and does not host the Python app.

## Checks

Run python -m unittest -v for offline service tests. For browser checks install Playwright for Python and Chromium, then run python browser_check.py. These checks use simulated AI responses and temporary projects.
