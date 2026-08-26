@echo off
setlocal EnableExtensions
title LeadCap — Auto paper loop (LOCAL practice only)

REM Practice trades ONLY — never real broker orders.
REM Usage: auto-paper-loop.bat [minutes]
REM Example: auto-paper-loop.bat 15

cd /d "%~dp0.."

set "INTERVAL_MIN=15"
if not "%~1"=="" set "INTERVAL_MIN=%~1"

set "CRON_SECRET="
for /f "usebackq tokens=1,* delims==" %%A in (`findstr /B "CRON_SECRET=" "apps\web\.env" 2^>nul`) do set "CRON_SECRET=%%B"

echo.
echo Auto paper every %INTERVAL_MIN% min → http://localhost:3000/api/cron/paper-auto
echo Need: worker + web running, Auto Paper ON for your user, Postgres up.
echo Ctrl+C to stop.
echo.

:loop
echo [%DATE% %TIME%] cycle...
if defined CRON_SECRET (
  curl -s -X POST -H "Authorization: Bearer %CRON_SECRET%" http://localhost:3000/api/cron/paper-auto
) else (
  curl -s -X POST http://localhost:3000/api/cron/paper-auto
)
echo.
powershell -NoProfile -Command "Start-Sleep -Seconds (%INTERVAL_MIN% * 60)"
goto loop
