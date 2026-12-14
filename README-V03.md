# Seminarraum – PROTOTYP V03

V03 setzt die gemeinsam freigegebenen Anforderungen um. Die Zielabnahme ist ein reales Meeting mit zehn Personen auf Laptops, Smartphones und Tablets. Die Anwendung hat weiterhin eine konfigurierbare Obergrenze bis 50; ein Medienlasttest mit 50 wurde nicht vereinbart und ist nicht nachgewiesen.

## Für die Vorführung: Online-Test einrichten

Node.js 24 ist vorausgesetzt. Das vollständige Windows-x64-Paket enthält die JavaScript-Abhängigkeiten, den lokalen LiveKit-Medienserver und den festgelegten HTTPS-Testtunnel. Die alte Version vorher vollständig schließen und V03 in einen eigenen, möglichst kurzen Ordner entpacken.

1. Unter **https://cloud.livekit.io** ein eigenes Konto und ein Projekt im **kostenlosen Build-Tarif** anlegen. Keinen kostenpflichtigen Tarif aktivieren. Vor dem Test die verfügbaren Kontingente im Projekt prüfen.
2. Im Projekt die **Projekt-URL**, den **API Key** und das **API Secret** bereithalten. Sie gehören nicht in einen Einladungslink und müssen nicht an ChatGPT geschickt werden.
3. **`EINRICHTEN-ONLINE.cmd` doppelklicken.** Die drei Angaben eintragen. Das Secret wird beim Tippen nicht angezeigt. Der Assistent prüft den Zugang und speichert die Angaben ausschließlich lokal in `.env`. Bei einem fehlgeschlagenen Test wird eine vorhandene Konfiguration nicht ersetzt.
4. **`START-ONLINE.cmd` doppelklicken.** Das startet Website und Testtunnel. Das Fenster während des Meetings offen lassen.
5. Das Fenster zeigt eine Adresse wie **`https://…trycloudflare.com`**. Sie wird auch in `MEETING-LINK.txt` abgelegt; unter Windows versucht der Starter, sie im Browser zu öffnen. Falls die Seite noch nicht erreichbar ist, einige Sekunden warten und neu laden.
6. **Auch der Host öffnet diese HTTPS-Adresse**, nicht `localhost`. „Als Host starten“, eigenen Namen, Raumnamen und einen selbst gewählten Host-Code mit mindestens acht Zeichen eingeben.
7. Im folgenden Fenster Kamera und Mikrofon einzeln wählen. Beide sind zunächst aus. Dann „Jetzt beitreten“.
8. Im Meeting über **„Einladen“** den Raumlink kopieren und den anderen Personen schicken. Gäste brauchen nur ihren Namen, keinen Host-Code und keine eigene Installation.
9. Teilnehmer öffnen den Link auf ihren eigenen Geräten. Auf mobilen Geräten bei Bedarf **„Ton und Video wiedergeben“** antippen, damit der Browser den Ton freigibt.

Der Testtunnel benötigt kein Cloudflare-Konto. Er ist ein vorübergehender Entwicklungszugang und endet, wenn der Starter geschlossen wird. Bei jedem Neustart entsteht ein neuer Link. Es werden keine Routerfreigaben benötigt. Der Host-Rechner und alle teilnehmenden Geräte benötigen Internetzugang; das Hochschulnetz muss die Verbindungen zu den externen Diensten zulassen. Das wird vor der Präsentation mit zwei Geräten geprüft.

Die Website und ihre Steuerdaten gehen über den Tunnel, die Audio-/Videodaten direkt über LiveKit Cloud. Die Website verwendet jetzt WebSockets für die Raumereignisse, weil der einfache Testtunnel die früher verwendeten Server-Sent Events nicht unterstützt.

### Kostenloser Tarif: Umfang und Grenzen

Nach den am 5. Dezember 2026 geprüften LiveKit-Unterlagen hat Build ein kostenloses Kontingent mit einer Gleichzeitigkeit oberhalb unserer zehn Testpersonen. Verbrauchte Minuten und Datentransfer zählen dennoch zum Kontingent. Im kostenlosen Build-Tarif sind die enthaltenen Mengen laut Anbieter harte Grenzen: Weitere Anfragen schlagen danach fehl. Die aktuellen Projektgrenzen im Dashboard sind maßgeblich; ein Testtunnel besitzt keine Verfügbarkeitsgarantie.

Quellen: https://docs.livekit.io/deploy/admin/quotas-and-limits/ und https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/

## Optional: nur auf einem PC testen

**`START-WINDOWS.cmd`** startet den mitgelieferten lokalen Medienserver und die Website. Beide Fenster offen lassen und **http://localhost:3000** öffnen. Dieser Starter erzwingt die lokalen Medienadressen, ohne deine Online-Konfiguration zu überschreiben.

Dieser lokale Modus ist für zwei Browserfenster auf demselben Rechner gedacht. Für andere Geräte nimm den Online-Modus mit HTTPS. Eine lokale `http://192.168…`-Adresse reicht für Kamera und Mikrofon in normalen Browsern nicht.

## Bedienung im Meeting

### Hauptfenster und Galerie

- Standardmäßig steht der Host im Hauptfenster. Mit der **Stecknadel** bestimmst du eine andere Kamera für deine eigene Ansicht.
- Eine aktive Bildschirmfreigabe erscheint immer vorrangig im Hauptfenster. Nach deren Ende kehrt die vorher gewählte Kamera zurück.
- Die Galerie zeigt höchstens fünf weitere Personen. Mit dem **Galerie-Symbol** heftest du Personen dauerhaft in deiner eigenen Galerie an. Die restlichen Plätze werden mit den zuletzt Sprechenden gefüllt. Solange noch niemand gesprochen hat, werden vorhandene Personen als Ausgangsansicht genutzt.
- Höchstens fünf Galerie-Anheftungen sind möglich. Eine bestehende Anheftung lässt sich mit demselben Symbol lösen. Eine Person im Kamera-Hauptfenster wird nicht zusätzlich als Galeriekamera dargestellt.
- „Galerie ausblenden“ blendet die Kacheln aus und bestellt die nicht mehr sichtbaren Kameravideos ab. Mikrofonton und die gemeinsame Kommunikation bleiben nutzbar.
- Unter **„Ansicht“** lassen sich Galeriekacheln, Seitenmenü und Hauptfenster getrennt einstellen. Die kompakteren Standardgrößen sind wiederherstellbar. Größen werden nur in deinem Browser gespeichert.

### Kamera, Mikrofon und Handzeichen

Jeder kann Kamera und Mikrofon selbst einschalten. Ein vom Host stummgeschalteter Teilnehmer darf sich jederzeit wieder selbst einschalten. Niemand wird vom Host automatisch hörbar geschaltet.

Mit „Hand heben“ bzw. „Hand senken“ stellst du dein eigenes Handzeichen um. Die Anzahl offener Handzeichen ist sichtbar und öffnet die Teilnehmerliste. Der Host kann dort einzelne Hände senken. Die Liste sortiert wartende Handzeichen nach Zeitpunkt.

### Bildschirmfreigabe und Tab-Ton

Alle Desktop-Teilnehmenden dürfen teilen. Es kann genau eine durch die Anwendung vergebene Freigabe gleichzeitig aktiv sein. Eine neue Freigabe löst eine laufende Gast-Freigabe ab. Eine laufende Host-Freigabe ist gegen diese Ablösung geschützt.

1. Auf „Bildschirm“ klicken und im Browser einen Bildschirm, ein Fenster oder einen Tab wählen.
2. Für Video mit Ton einen Browser-Tab wählen und **im Browserdialog die Audiofreigabe aktivieren**, soweit der Browser diese anbietet.
3. Nach dem Start lässt sich der erfasste Ton über **„Tab-Ton“** stumm- und wieder einschalten. Wurde keine Audiospur freigegeben, kann die Anwendung sie nachträglich nicht ohne erneute Auswahl erzeugen.
4. Die Freigabe über denselben Bildschirm-Button oder über die Browserleiste beenden.

Smartphones und Tablets müssen ihren eigenen Bildschirm nicht teilen können. Sie empfangen Kamera, Mikrofonton, Bildschirm und freigegebenen Tab-Ton; der Teilen-Button wird bei fehlender Browserfunktion ausgeblendet.

Die Vergabe erfolgt serverseitig mit kurzlebigen Startberechtigungen und eindeutigen Freigabe-IDs. Abgelöste Freigaben können die neue Freigabe nicht versehentlich beenden. Im LiveKit-Token sind Bildschirmquellen zunächst gesperrt; die Anwendung gibt sie nur dem aktuellen Freigabeinhaber frei. Nach Ablauf, Ablösung oder Beendigung werden diese Quellen wieder gesperrt.

### Host-Rechte und Meetingende

Im Reiter **„Teilnehmende“** kann der Host:

- eine Person oder **alle anderen Teilnehmenden** stummschalten;
- eine gehobene Hand senken;
- eine Person nach Bestätigung entfernen.

Entfernte Personen kehren zur Einstiegsseite zurück und dürfen über denselben Link als neue Sitzung erneut beitreten. Die alte Sitzung erhält keinen weiteren App-Zugriff und keine neuen Medien-Token.

Wenn der Host **„Meeting beenden“** wählt, endet das Meeting für alle. Die Anwendung beendet die Sitzungen und löscht den Medienraum. Bei einem kurzen Verbindungsabbruch des Hosts ist eine automatische Wiederverbindung innerhalb von 20 Sekunden möglich; danach wird das Meeting ebenfalls beendet. Eine zweite gleichzeitig verbundene Host-Sitzung wird verweigert.

Es gibt einen gemeinsamen Textchat, keine privaten Nachrichten, keine Aufzeichnung und keine Benutzerkonten für Gäste. Räume und Nachrichten liegen im Arbeitsspeicher und werden bei Meetingende gelöscht.

## Später auf dem Professor-Server

Die Node-Anwendung ist weiterhin selbst hostbar. `compose.server.yaml`, `livekit.server.yaml.example`, `.env.example` und `Caddyfile.example` enthalten die Grundlagen für Linux, HTTPS, LiveKit und Medienports. Für restriktive Netzwerke muss TURN passend zum eigenen Server eingerichtet werden.

Der temporäre Cloud-Zugang ist nur der Testweg. Für einen dauerhaften eigenen Betrieb werden erreichbare Domains, Zertifikate, passende Netzwerkfreigaben und eigene Server-Schlüssel eingerichtet. Die Beispiele enthalten lokale Entwicklungswerte, keine fertige Hochschulinstallation.

## Festgelegter Softwarestand

| Bestandteil | Stand |
| --- | --- |
| Anzeige | PROTOTYP V03 |
| Anwendung | 0.3.0 |
| Node.js der automatisierten Prüfung | 24.22.3 |
| LiveKit-Client | 2.26.2 |
| LiveKit-Server-SDK | 2.19.2 |
| WebSocket-Paket | ws 8.18.3 |
| Lokaler LiveKit-Server | 1.13.9 |
| Mitgelieferter Testtunnel | cloudflared 2026.12.0 |

Die Starter installieren und aktualisieren keine Pakete. Beim Tunnel ist Auto-Update ausdrücklich abgeschaltet. JavaScript-Pakete und native Windows-Programme sind im vollständigen Paket enthalten; Versionsauflösung und Integritätswerte stehen in `package-lock.json` und `SHA256SUMS`.

Browser und vorübergehend genutzte Cloud-Dienste werden unabhängig von dieser Anwendung betrieben. Für einen vollständig selbst kontrollierten Softwarestand ist der spätere eigene Server vorgesehen.

## Prüfung und Abnahme

```sh
npm run check
npm test
```

Die automatisierten Tests prüfen echte HTTP-/WebSocket-Kommunikation sowie das echte LiveKit-Server-SDK gegen einen lokalen API-Testserver. Sie ersetzen keinen realen Medienlauf mit zehn Geräten. Der Browser-/Gerätetest ist in `ABNAHME-V03.md` beschrieben; der genaue Prüfstand steht in `TESTBERICHT.md`.

## Dateien

| Datei | Zweck |
| --- | --- |
| `public/index.html`, `public/styles.css` | Oberfläche und responsive Größen |
| `public/app.js` | Geräteauswahl, Medien, Moderation, Chat und eigene Ansicht |
| `public/layout.js` | Galerie, Sprechhistorie und Hauptfenster |
| `server.mjs` | WebSocket-Räume, Berechtigungen und Freigabe-Vergabe |
| `media-service.mjs` | LiveKit-Räume, Quellenrechte und Moderations-API |
| `EINRICHTEN-ONLINE.cmd` | Lokale Eingabe und Prüfung der Cloud-Zugangsdaten |
| `START-ONLINE.cmd` | Öffentlicher HTTPS-Testzugang |
| `START-WINDOWS.cmd` | Lokaler Test auf einem PC |
| `ANFORDERUNGEN-V03.md` | Freigegebener Funktionsumfang |
| `ABNAHME-V03.md` | Praktischer Abnahmeablauf vor der Präsentation |
| `runtime/`, `node_modules/` | Festgelegte Programme und Bibliotheken samt Lizenzen |
