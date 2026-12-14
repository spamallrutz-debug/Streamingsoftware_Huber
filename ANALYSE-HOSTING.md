# Analyse und Änderungsübersicht – 06.12.2026

## Bestehender Stand

Ausgangsbasis: Seminarraum V03 / 0.3.0. Der Originalordner und das vollständige Windows-Archiv bleiben unverändert. Eine bytegenau geprüfte Sicherung liegt separat vor. Es wurde keine persönliche `.env` und keine Datenbank im Ausgangsstand gefunden.

| Bereich | Befund | Hosting-Folge |
| --- | --- | --- |
| Frontend | `public/index.html`, `styles.css`, `app.js`, `layout.js`, SVG; HTML/CSS/JavaScript ohne Frontend-Framework oder Build-Bundler | Vom selben Node-Dienst ausliefern; Design und Dateien unverändert lassen |
| Backend | Node.js 24, ES-Module, eingebautes HTTP-Modul und `ws` | Ein Render Web Service mit einer Instanz; kein Express-Umbau |
| Abhängigkeiten | livekit-client 2.26.2, livekit-server-sdk 2.19.2, ws 8.18.3; Lockdatei vorhanden | `npm ci`; keine Versionsaktualisierung in dieser Änderung |
| Medien | LiveKit-SFU, Server-SDK, kurzlebige Teilnehmer-Token | LiveKit Cloud Build statt eines eigenen SFU auf Render; direkte Browser-Medienverbindungen |
| Speicherung | Räume, Chat, Host-Hashes und Sitzungen nur in Maps im RAM; höchstens 100 Chatnachrichten je Raum | Neustarts beenden diesen Zustand; keine vorhandenen dauerhaften Nutzdaten zu migrieren |
| Anmeldung | Host-Code je flüchtigem Raum, zufällige App-Sitzungs-Token; keine Konten | Zusätzlicher Zugangsschutz vor die komplette Testwebsite und ihre API/WebSockets |
| Browser-Speicher | Nur persönliche Größenregler in localStorage | Bleibt lokal und originbezogen; neue Domain hat eigene Werte |
| Dateien / URLs | Dateien über `import.meta.url`, API relativ, WebSocket aus Browser-Origin | Grundsätzlich extern geeignet; lokale Medien-Defaults im Produktionsmodus verbieten |
| Geheimnisse | LiveKit-Schlüssel ausschließlich im Backend; lokaler Assistent schreibt `.env` | Render-Environment verwenden; persönliche Konfiguration, Logs und private Schlüssel ausschließen |

## Notwendige, risikoarme Änderungen

1. Produktionskonfiguration prüfen; dynamischen Port und `0.0.0.0` erhalten; HTTPS/WSS und echte LiveKit-Zugangsdaten verlangen.
2. Geschützten Testzugang ergänzen. Browser-Passwortabfrage plus signiertes HttpOnly-Cookie lassen die vorhandenen Bearer-Sitzungen unverändert funktionieren. HTTP-Routen und WebSocket-Upgrade gleichermaßen schützen; `/health` nur als minimalen Status ausnehmen.
3. Origin-Prüfung, restriktive Cache-/Framing-Header und begrenzte Fehlversuche ergänzen. Kein offenes CORS.
4. Bei regulärem Prozessende Meetings und Medienräume bestmöglich schließen; Fehler zeitlich begrenzen.
5. `render.yaml`, Produktionsbeispiel, `.gitignore`, Docker-Dateiliste und feste Node-Reihe ergänzen.
6. Prüfungen in den Render-Build aufnehmen; keine zusätzliche kostenpflichtige CI nötig.
7. Zugangsschutz, Fehlkonfiguration, WebSockets, Origin-Prüfung und unveränderte Oberfläche automatisiert prüfen; sauberes GitHub-Paket und Anfängeranleitung erstellen.

## Bewusst keine grundlegende Änderung

Eine dauerhafte Chatdatenbank, Benutzerkonten, Aufzeichnung, Mehrinstanzbetrieb oder ein Austausch von LiveKit ist für diesen Hosting-Schritt nicht erforderlich. Solche Änderungen würden Datenmodell, Datenschutz oder Bedienverhalten ändern und benötigen eine gesonderte Entscheidung. Das bisherige flüchtige Meetingverhalten bleibt ausdrücklich bestehen. Sicherung von Quellcode ist kein Backup laufender RAM-Sitzungen.

## Vorgesehenes Konzept und noch offene Inbetriebnahme

GitHub Free (privates Repository) → ein Render Free Web Service für Website/API/WebSocket; Browser ↔ LiveKit Cloud Build für Medien. Eigene Accounts, LiveKit-Schlüssel und die Verbindung zu Render müssen im jeweiligen Konto eingerichtet werden. Eine öffentliche Bereitstellung oder ein echter Gerätetest ist erst nach tatsächlichem Deployment nachgewiesen. Tarifquellen und konkrete Grenzen stehen in der Hosting-Anleitung.
