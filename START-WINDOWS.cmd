@echo off
setlocal
cd /d "%~dp0"
title Seminarraum V03 - Start
echo Seminarraum V03 - lokaler Test
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js fehlt. Bitte zuerst Node.js 24 installieren.
  pause
  exit /b 1
)
node -e "if(Number(process.versions.node.split('.')[0])<24)process.exit(1)"
if errorlevel 1 (
  echo Bitte Node.js 24 oder neuer verwenden.
  pause
  exit /b 1
)
if not exist "node_modules\livekit-server-sdk\package.json" (
  echo Abhaengigkeiten fehlen. Bitte das komplette Windows-Paket entpacken.
  echo Beim reinen Quellcode-Paket einmal npm ci ausfuehren.
  pause
  exit /b 1
)
if not exist "runtime\livekit-server.exe" (
  echo Medienserver fehlt. Bitte das komplette Windows-Paket entpacken.
  pause
  exit /b 1
)
node -e "fetch('http://127.0.0.1:3000/health',{signal:AbortSignal.timeout(1200)}).then(()=>process.exit(1)).catch(()=>process.exit(0))"
if errorlevel 1 (
  echo Auf Port 3000 laeuft bereits ein Server.
  echo Bitte die alte Version mit Strg+C beenden und dann erneut starten.
  pause
  exit /b 1
)
node -e "fetch('http://127.0.0.1:7880',{signal:AbortSignal.timeout(1200)}).then(()=>process.exit(1)).catch(()=>process.exit(0))"
if errorlevel 1 (
  echo Auf Port 7880 laeuft bereits ein Dienst.
  echo Bitte das alte Medienserver-Fenster schliessen und erneut starten.
  pause
  exit /b 1
)
set LIVEKIT_API_URL=http://127.0.0.1:7880
set LIVEKIT_PUBLIC_URL=ws://localhost:7880
set LIVEKIT_API_KEY=devkey
set LIVEKIT_API_SECRET=secret
start "Seminarraum Medienserver" /D "%~dp0" "%~dp0runtime\livekit-server.exe" --dev --config "%~dp0livekit.local.yaml"
start "Seminarraum Website" /D "%~dp0" cmd /k node --env-file-if-exists=.env server.mjs
echo Zwei Fenster wurden gestartet: Medienserver und Website.
echo Beide waehrend des Tests geoeffnet lassen.
echo.
echo Oeffne http://localhost:3000 im Browser.
echo Beim ersten Beitritt: Als Host starten und einen Host-Code waehlen.
echo Andere Personen waehlen: An einem Raum teilnehmen.
echo.
pause
