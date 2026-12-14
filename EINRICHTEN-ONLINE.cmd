@echo off
setlocal
cd /d "%~dp0"
title Seminarraum V03 - Einrichtung
where node >nul 2>nul
if errorlevel 1 (
  echo Bitte zuerst Node.js 24 installieren.
  pause
  exit /b 1
)
node scripts\setup-online.mjs
echo.
pause
