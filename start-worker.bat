# Local market worker — Nifty / screener / outlook numbers (port 8000)
@echo off
title RupeeRisk Worker
cd /d "%~dp0apps\worker"

if not exist ".venv\Scripts\python.exe" (
  echo Creating venv and installing requirements...
  python -m venv .venv
  call .venv\Scripts\pip.exe install -r requirements.txt
)

echo.
echo Worker:  http://localhost:8000/health
echo Docs:    http://localhost:8000/docs
echo This is LOCAL only. Vercel cannot see this unless you use start-worker-public.bat
echo.
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
