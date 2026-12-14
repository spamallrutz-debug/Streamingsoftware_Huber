# Mitgelieferte Komponenten

Die jeweilige Lizenz der unveränderten Abhängigkeiten liegt im zugehörigen Verzeichnis unter `node_modules/`. Alle dort enthaltenen Lizenz- und Copyright-Hinweise bleiben Bestandteil dieses Pakets.

## LiveKit-Medienserver

- Projekt: https://github.com/livekit/livekit
- Release: **v1.13.9**
- Originaldatei: `livekit_1.13.9_windows_amd64.zip`
- Quelle: https://github.com/livekit/livekit/releases/download/v1.13.9/livekit_1.13.9_windows_amd64.zip
- SHA-256 des heruntergeladenen Originalarchivs: `d5b5e44c197f613fdd6bdb2ae53e9d086d848156d43f614c688c6b595cd3f25e`
- Herkunft des Prüfdigests: GitHub-Release-API des Originalprojekts für v1.13.9.
- Lizenz: Apache License 2.0; Originaltext liegt unter `runtime/LICENSE`.

Die EXE wurde unverändert aus dem Originalarchiv übernommen. Sie ist für Windows x64 gedacht. Es wurde kein eigener Medienserver kompiliert.

## LiveKit-JavaScript-Pakete

- `livekit-client`: **2.26.2** – https://github.com/livekit/client-sdk-js
- `livekit-server-sdk`: **2.19.2** – https://github.com/livekit/node-sdks
- Transitive Abhängigkeiten und Integritätswerte sind vollständig in `package-lock.json` festgelegt.

Die Browserbibliothek wird vom eigenen Node-Server ausgeliefert; es gibt keine CDN-Laufzeitabhängigkeit. Für die jeweilige Lizenz sind die Originaldateien in den Paketverzeichnissen maßgeblich.

Node.js selbst ist nicht im Paket enthalten. Es wird über die bereits vorhandene lokale Installation verwendet.

## WebSocket-Transport

- ws 8.18.3 – https://github.com/websockets/ws
- Original-Lizenz liegt unter `node_modules/ws/LICENSE`.

## HTTPS-Testtunnel

- cloudflared 2026.12.0 – https://github.com/cloudflare/cloudflared
- Originaldatei: https://github.com/cloudflare/cloudflared/releases/download/2026.12.0/cloudflared-windows-amd64.exe
- SHA-256: `d0e5ea55d46d0d28e5b55029f5a960b08751594634eb75e43652aeeb0082bcba`
- Prüfdigest aus der GitHub-Release-API des Originalprojekts.
- Original-Lizenztext des Release-Tags liegt unter `runtime/cloudflared-LICENSE`.
- Die Startdatei setzt `--no-autoupdate`.
