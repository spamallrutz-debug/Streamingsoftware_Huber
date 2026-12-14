# Seminarraum V03 – geschützter Render-Teststand

Anwendung 0.3.0, Hosting-Erweiterung R1 vom 06.12.2026. Oberfläche, Medienfunktionen und Bedienlogik von V03 bleiben erhalten. Dieses Repository ist ein **Quellcodepaket**, kein vollständiges Windows-Binärpaket.

## Öffentliches Repository

Bereitstellung vom 14.12.2026: [spamallrutz-debug/Streamingsoftware_Huber](https://github.com/spamallrutz-debug/Streamingsoftware_Huber) ist auf Wunsch öffentlich. Die Testwebsite bleibt davon unabhängig durch die Produktionsanmeldung geschützt. Echte LiveKit-Schlüssel und das Testpasswort gehören ausschließlich in eine lokale, ausgeschlossene `.env` oder in das Render-Environment. Die mitgelieferten Beispiele enthalten nur Entwicklungswerte und Platzhalter.

## Einstieg

- [Anfängeranleitung: GitHub, Render, Zugangsschutz, Tests und Updates](ANLEITUNG-GITHUB-RENDER.md)
- [Projektanalyse und Änderungsübersicht](ANALYSE-HOSTING.md)
- [Hosting-Konzept und geprüfte kostenlose Tarifgrenzen](HOSTING-KONZEPT.md)
- [Aktueller Prüfbericht](TESTBERICHT-RENDER.md)
- [Bisherige V03-Bedienung und Windows-Betriebswege](README-V03.md)
- [Praktische Geräteabnahme](ABNAHME-V03.md)

## Render

Ein Node-Web-Service, Plan `free`, genau eine Instanz. Kein Static-Site-Dienst, keine Render-Datenbank, kein eigener LiveKit-Server im Web-Service und kein Testtunnel. Die Medien laufen über ein eigenes LiveKit-Cloud-Build-Projekt. `render.yaml` enthält die Dienstdefinition.

Build:

```sh
npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm run check && npm test
```

Start:

```sh
npm start
```

Node.js: 24.22.3. Healthcheck: `/health`. `PORT` und `RENDER_EXTERNAL_URL` kommen von Render. Erforderliche persönliche Einstellungen siehe `.env.production.example`; echte Werte ausschließlich im Render-Environment eingeben. Fehlender Testschutz und lokale Medien-Defaults verhindern den Produktionsstart.

## Testzugang

Vor der vorhandenen Oberfläche erscheint eine Browser-Anmeldung. Der Blueprint setzt den Benutzer `tester` und erzeugt ein zufälliges Testpasswort. Dieses Passwort im Render-Environment anzeigen/kopieren und nur der Testgruppe geben. Es ist **nicht** das GitHub-Passwort, das LiveKit-Secret oder der Host-Code. HTTP/API und WebSocket-Upgrade sind geschützt. Ein signiertes HttpOnly-Cookie erlaubt danach die bisherigen Bearer-API-Sitzungen. Cookie-Laufzeit: zwölf Stunden; HTTPS-Cookie mit Secure und SameSite=Strict. Der minimale Healthcheck enthält keine Raum-/Teilnehmerdaten und ist öffentlich.

## Daten und Verfügbarkeit

Wie in V03 bleiben Räume und Chat flüchtig. Neustart, Deployment oder Schlafmodus beenden diesen Zustand; laufende Meetings nicht durch Updates unterbrechen. Das ist keine dauerhafte Chatablage. Eine spätere Datenbank erfordert eine eigene Entscheidung. Der kostenlose Betrieb hat Dienst- und Verbrauchsgrenzen und ersetzt keinen dauerhaft verfügbaren Produktionsdienst.

## Lokal weiterarbeiten

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
npm test
npm start
```

`.env.example` beschreibt die bisherigen lokalen Defaults. Ein separat laufender lokaler LiveKit-Server oder gültige Cloud-Daten sind für echte Medien erforderlich. Für die bisherigen Windows-Starter die **unveränderten** Dateien aus `runtime/` des ursprünglichen vollständigen V03-Pakets lokal ergänzen; sie werden nicht zu GitHub hochgeladen. Die Originalinstallation bleibt unverändert. Ohne `NODE_ENV=production` und ohne Testzugangsvariablen bleibt der bisherige lokale Einstieg erhalten. Für einen lokalen Cloud-Test können die Cloud-Werte in einer privaten `.env` stehen; Online-Tunnel und Startskripte sind unverändert.

## Noch nicht behauptet

34 automatisierte Tests, frische Paketinstallation und lokale Prozessstarts sind geprüft. Ein echtes Deployment im eigenen Render-Konto, eigene LiveKit-Zugangsdaten, native Browser-Passwortdialoge auf Zielgeräten und reale Zwei-/Zehn-Geräte-Medienläufe müssen bei der Inbetriebnahme geprüft werden. Keine echten Geheimnisse gehören in Git, ZIP-Weitergaben oder öffentliche Logs. `.gitignore` schützt Git-Uploads, aber keinen manuell ausgewählten Browser-Upload.
