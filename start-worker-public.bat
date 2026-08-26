# Expose local worker to the internet so Vercel can reach it (Cloudflare quick tunnel).
@echo off
title RupeeRisk Worker + public tunnel
cd /d "%~dp0"

where cloudflared >nul 2>&1
if errorlevel 1 (
  echo cloudflared is not installed.
  echo Install:  winget install --id Cloudflare.cloudflared
  echo Then run this bat again.
  pause
  exit /b 1
)

if not exist "apps\worker\.venv\Scripts\python.exe" (
  echo Worker venv missing. Run start-worker.bat once first, then this file.
  pause
  exit /b 1
)

echo Starting worker on port 8000...
start "RupeeRisk Worker" cmd /k "cd /d \"%~dp0apps\worker\" && .\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000"

timeout /t 4 >nul

echo.
echo A public https://....trycloudflare.com URL will print below.
echo Copy it into Vercel → Settings → Environment Variables:
echo   WORKER_API_URL=https://YOUR-TUNNEL.trycloudflare.com
echo Then Redeploy. Leave this window open while you use the Vercel site.
echo.
cloudflared tunnel --url http://127.0.0.1:8000
