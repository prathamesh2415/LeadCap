@echo off
title RupeeRisk — setup Neon tables
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup-neon.ps1"
pause
