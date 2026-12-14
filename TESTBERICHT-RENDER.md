# Prüfbericht – Hosting-Erweiterung R1, 06.12.2026

## Erneute Prüfung vor GitHub-Upload am 14.12.2026

Das ursprüngliche Quellcodepaket wurde anhand aller 45 enthaltenen Prüfsummen verifiziert. Die Anwendung, Oberfläche und Paketversionen bleiben unverändert. Neu sind die umfassendere `.gitignore` und die Dokumentation der ausdrücklich öffentlichen Repository-Sichtbarkeit.

Auf Node.js 24.24.0 wurden `npm ci --omit=dev --ignore-scripts --no-audit --no-fund`, die Syntaxprüfung und sämtliche 34 Tests erneut erfolgreich ausgeführt. Die Prüfliste für den Upload umfasst 46 Quell-, Konfigurations-, Test- und Dokumentationsdateien; sie enthält keine persönliche `.env`, nativen Programme, installierten Bibliotheken oder Laufzeitdaten. Die Umgebungsbeispiele enthalten lokale Entwicklungswerte bzw. Platzhalter. Reale Medien- und Render-Abnahmetests bleiben wie unten beschrieben offen.

## Bestanden

- Ausgangsbasis vor Änderungen: 23 Tests bestanden.
- Nach Änderung: Syntaxprüfung und **34 Tests bestanden**, davon 23 bestehende Funktionstests und 11 zusätzliche Hosting-/Sicherheitsprüfungen.
- Frischer Arbeitsordner ohne node_modules: npm ci --omit=dev --ignore-scripts --no-audit --no-fund erfolgreich; danach Syntax und alle 34 Tests erfolgreich. Kein Paket wurde aktualisiert; lediglich die Node-Engine im Root-Metadatensatz wurde nach oben begrenzt.
- Node.js 24.22.3: tatsächlicher CLI-Prozessstart lokal und mit Produktionskonfiguration, zufälliger freier Port, HTTP-Healthcheck, öffentlicher Lokalzugriff bzw. geschützter Produktionszugriff und SIGTERM-Ende geprüft. Keine Testgeheimnisse in Startlogs.
- Alle Dateien unter public/ sind byteidentisch mit V03. media-service.mjs und die vorhandenen lokalen Starter-/Einrichtungsskripte bleiben unverändert.
- render.yaml als YAML geparst: ein Node-Web-Service mit plan: free, kein Datenträger, keine Datenbank, keine festgesetzte PORT-Variable. Keine Behauptung einer serverseitigen Blueprint-Abnahme.

Zusatztests prüfen Produktions-Defaults, externe Origin, Port/Limit-Fehler, fehlende oder lokale Produktions-Zugangsdaten, Schutz von Seiten/SDK/API, Secure-/HttpOnly-/SameSite-Cookie, Kompatibilität mit Bearer-Token, Cookie-Manipulation/Ablauf/Passwortwechsel, Cross-Origin-POSTs, WebSocket-Upgrades mit/ohne Cookie/Origin, Fehlversuchsbegrenzung sowie reguläres und zeitlich begrenztes Herunterfahren.

## Praktisch noch offen

Eigenes privates GitHub-Repository und Render-Account verbinden; echtes Render-Deployment mit eigenen LiveKit-Schlüsseln; Render-TLS und Provider-Verbindungsweg; nativer Browser-Passwortdialog und Cookieverhalten auf den Zielgeräten; reale Audio-/Video-/Tab-Ton-Übertragung und Moderation mit zwei und danach ungefähr zehn Geräten; Verhalten nach tatsächlichem Render-Schlafmodus und Neustart. Die Tests benutzen für Medien einen Testadapter bzw. API-Testserver und beweisen diese Medienläufe nicht.

Der kostenlose Dienst speichert weiterhin keine dauerhaften Räume oder Chatverläufe. Ein Deployment/Neustart ist daher während einer laufenden Besprechung zu vermeiden. Die Medienbereinigung beim regulären Stoppen ist bestmöglich und zeitlich begrenzt; ein harter Prozessabbruch kann keine vollständige Bereinigung garantieren.

## Wiederherstellung

Originalordner und ursprüngliches vollständiges V03-Windows-Archiv wurden nicht geändert. Die separate Sicherung ist mit dem ursprünglichen ZIP per SHA-256 verglichen. Der lokale Git-Tag v03-vor-render bezeichnet die gesicherte Ausgangsbasis. Das spätere Quellcode-ZIP enthält bewusst keine Git-Metadaten oder persönlichen Konfigurationen. Für einen Online-Rollback nur einen Stand mit Testschutz einsetzen; die ursprüngliche ungeschützte V03 ist keine sichere öffentliche Rollback-Version.
