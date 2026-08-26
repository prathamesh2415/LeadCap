@echo off
setlocal EnableExtensions
title RupeeRisk — Stop services

cd /d "%~dp0"

echo Stopping RupeeRisk Node / Next / Uvicorn windows...

REM Kill common LeadCap process titles / ports gently via window title
taskkill /FI "WINDOWTITLE eq RupeeRisk Worker*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq RupeeRisk Web*" /T /F >nul 2>&1

REM Fallback: free ports 3000 and 8000
for /f "tokens=5" %%P in ('netstat -ano ^| findstr ":3000" ^| findstr "LISTENING"') do (
  echo Killing PID %%P on :3000
  taskkill /PID %%P /F >nul 2>&1
)
for /f "tokens=5" %%P in ('netstat -ano ^| findstr ":8000" ^| findstr "LISTENING"') do (
  echo Killing PID %%P on :8000
  taskkill /PID %%P /F >nul 2>&1
)

echo.
echo RupeeRisk web/worker stopped.
echo PostgreSQL service was left running ^(shared system DB^).
pause
endlocal
