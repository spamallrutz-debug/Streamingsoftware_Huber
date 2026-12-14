# Seminarraum V03 – GitHub und Render

## 01 Ziel & Überblick

Diese Anleitung führt vom vorbereiteten Quellcodepaket zu einer geschützten Online-Testadresse. Du benötigst ein GitHub-Repository, genau einen kostenlosen Render-Web-Service und ein eigenes kostenloses LiveKit-Cloud-Build-Projekt. Unser Repository ist seit der Bereitstellung am 14.12.2026 auf Wunsch öffentlich: https://github.com/spamallrutz-debug/Streamingsoftware_Huber. Vor der bekannten Seminarraum-Oberfläche erscheint künftig eine Browser-Anmeldung für die eingeladene Testgruppe. Host-Code und Meetingbedienung bleiben erhalten.

Die Softwareanpassungen sind umgesetzt und automatisiert geprüft. Eine bereits veröffentlichte Render-Adresse wird hier nicht behauptet. Die Kontoverbindung und eigene Schlüssel musst du in deinen Konten einrichten; echte Passwörter gehören nicht in diesen Chat. Arbeite die Hauptstrecke mit dem Blueprint durch. Die manuelle Render-Einrichtung ist nur eine Alternative – nicht zusätzlich einen zweiten Dienst anlegen.

Grundlage: Anwendung 0.3.0 / PROTOTYP V03, Hosting-Erweiterung R1 vom 06.12.2026. Die lokale Originalinstallation und die vollständige V03-Windows-Sicherung bleiben erhalten. Dieses neue Paket enthält Quellcode; native Windows-Programme und node_modules werden nicht hochgeladen.

<!-- PAGE: ANALYSE UND HOSTING-AUFBAU -->

## 02 Ausgangsstand & Hosting-Konzept

| Bereich | Ergebnis der Projektanalyse |
| --- | --- |
| Frontend | HTML, CSS und JavaScript in public/; kein React, Vue oder Frontend-Build. Alle Frontend-Dateien bleiben byteidentisch. |
| Backend | Node.js 24 mit eingebautem HTTP-Server; WebSocket-Bibliothek ws. Keine Umstellung auf Express erforderlich. |
| Pakete | livekit-client 2.26.2, livekit-server-sdk 2.19.2 und ws 8.18.3; feste Lockdatei. Node-Teststand 24.22.3. |
| Speicherung | Räume, Chat, Host-Hashes und Sitzungen im RAM. Keine Datenbank, Uploads oder dauerhaften Benutzerkonten. Nur Ansichtsgrößen im Browser gespeichert. |
| Schnittstellen | Relative API-Adressen und WebSocket aus der aktuellen Website-Adresse; Dateien relativ zum Servermodul. Externe Medienadressen kommen aus der Konfiguration. |
| Zugriff | Bisher Host-Code und zufällige Sitzungstoken; zusätzlich vorgeschalteter Testzugang für Website, API und WebSocket. |

### So sind die Dienste verbunden

GitHub speichert den öffentlich freigegebenen Quellcode. Render installiert und startet daraus den gemeinsamen Website-/API-/WebSocket-Server. Die Browser senden Audio und Video direkt an LiveKit Cloud. Auf Render läuft kein eigener SFU und kein cloudflared-Tunnel. Eine Render Static Site allein würde das Backend nicht ausführen.

Render liefert die öffentliche HTTPS-Adresse und WSS für die Raumereignisse. Der bereitgestellte Code übernimmt Render-Port und externe Website-Origin. Schlüssel bleiben im Backend. Ein CORS-Sternchen und getrennte Frontend-/Backend-Domains werden nicht benötigt.

Die Umsetzung und alle betroffenen Dateien sind in ANALYSE-HOSTING.md aufgeführt. Die bisherigen Moderations-, Freigabe- und Galerieregeln stehen weiter in README-V03.md und ANFORDERUNGEN-V03.md.

<!-- PAGE: GRATIS-TARIFE UND DATENSPEICHERUNG -->

### Kosten und Grenzen vor dem Anlegen prüfen

| Bestandteil | Offiziell dokumentierter Gratisumfang am 06.12.2026 |
| --- | --- |
| GitHub Free | Private Repositories enthalten; für diesen Aufbau keine Actions, Codespaces oder Packages erforderlich. [Q1] |
| Render Free / Hobby | 750 kostenlose Instanzstunden pro Workspace/Monat, eine Instanz. Schlafmodus nach 15 Minuten ohne eingehenden HTTP-/WebSocket-Verkehr; Wiederanlauf ungefähr eine Minute. Keine dauerhafte Disk. [Q2] |
| Render-Nutzung | Hobby: 5 GB ausgehender Traffic und 500 Starter-Build-Minuten monatlich. Mit hinterlegter Zahlungsmethode kann Mehrverbrauch kostenpflichtig sein. Ohne Zahlungsmethode greifen Pausen/Build-Grenzen. [Q3, Q4] |
| LiveKit Build | 5.000 WebRTC-Teilnehmerminuten, 50 GB Downstream und 100 gleichzeitige Verbindungen. Das Gratis-Kontingent ist eine harte Grenze; kostenlose Projekte eines Nutzers teilen Grenzen. [Q5, Q6] |

Eigenes Rechenbeispiel: Zehn Personen für 60 Minuten verbrauchen 600 Teilnehmerminuten. Minuten sind nur eine der Grenzen; zusätzlich den Datentransfer im eigenen Projekt kontrollieren. Wähle ausschließlich die genannten kostenlosen Pläne, hinterlege möglichst keine Zahlungsmethode und aktiviere keine bezahlten Zusatzdienste. Falls eine verpflichtende Zahlungs- oder Tarifänderung erscheint, nicht bestätigen; erst deren Ursache klären. Die Kontoanzeige beim tatsächlichen Einrichten bleibt maßgeblich.

### Was dauerhaft gespeichert wird – und was nicht

Quellcode liegt im öffentlichen GitHub-Repository; Zugangsdaten liegen ausschließlich als Render-Einstellungen vor. Die Anwendung speichert weiterhin keine dauerhaften Meetings oder Chats. Serverneustart, Deployment und Schlafmodus verwerfen diesen RAM-Zustand. Aktualisiere deshalb außerhalb laufender Besprechungen. Die Sicherung schützt den Entwicklungsstand, nicht eine laufende WebRTC-Sitzung.

Eine lokale SQLite-Datei auf der Gratisinstanz wäre keine belastbare Dauerablage. Free Render Postgres läuft nach 30 Tagen ab; Free Key Value ist nicht dauerhaft [Q2]. Für später gewünschte dauerhafte Daten wurde Neon Free als mögliche externe PostgreSQL-Alternative geprüft [Q7]. Es wurde bewusst keine neue Datenbank ohne Entscheidung über Datenmodell und Aufbewahrung eingeführt. Details: HOSTING-KONZEPT.md.

<!-- PAGE: VORBEREITUNG UND ACCOUNTS -->

## 03 Einrichtung Schritt für Schritt

### Schritt 01: Das neue Quellcodepaket verwenden

Seminarraum_GitHub_Render_2026-12-06.zip herunterladen und über „Alle extrahieren …“ vollständig in einen neuen Ordner entpacken. Den Unterordner seminarraum öffnen. Maßgeblich ist der Ordner, in dem package.json und render.yaml unmittelbar liegen. Die alte vollständige Windows-Installation nicht überschreiben. Die separate Sicherung ist für Wiederherstellung gedacht und gehört nicht zu GitHub.

### Schritt 02: Dateien kontrollieren

Im Programmordner müssen public/, scripts/, test/, package.json, package-lock.json, server.mjs, media-service.mjs, config.mjs, test-access.mjs, render.yaml und die Dokumentation liegen. Dazu gehören .gitignore, .dockerignore, .node-version, .env.example und .env.production.example. Die Dateien mit example enthalten Muster. Eine echte Datei .env, eigene Schlüssel, Logs, node_modules oder runtime dürfen nicht im Upload liegen. Die ZIP-Datei selbst nicht als Projektdatei hochladen.

### Schritt 03: GitHub-Konto vorbereiten

https://github.com öffnen und ein vorhandenes persönliches Konto verwenden oder „Sign up“ wählen. Benutzername, eigene E-Mail und ein eigenes Konto-Passwort festlegen; die angeforderte Bestätigung abschließen. GitHub Free genügt. Die angebotenen kostenpflichtigen Produkte nicht aktivieren. Wenn möglich Zwei-Faktor-Anmeldung für das Konto einschalten. Das Konto-Passwort wird später nicht an Testteilnehmende gegeben.

### Schritt 04: Render-Konto vorbereiten

https://dashboard.render.com öffnen und registrieren bzw. anmelden. Ein persönlicher Hobby-Workspace reicht. GitHub als Anmeldeweg ist möglich; alternativ das eigene Render-Konto mit GitHub verbinden. Keine bezahlte Workspace- oder Compute-Auswahl bestätigen. Am Ende soll genau ein Free-Web-Service vorhanden sein. Die Mitgliedschaft im Render-Workspace ist nicht erforderlich, damit andere Personen später an Meetings teilnehmen.

### Schritt 05: LiveKit-Konto bereithalten

https://cloud.livekit.io öffnen und das eigene vorhandene kostenlose Build-Projekt verwenden oder ein Konto mit Projekt anlegen. Keine Agenten, Telefonie oder Aufzeichnungsdienste einrichten. V03 braucht hier ausschließlich WebRTC-Medientransport. Die konkreten Projektangaben werden in Schritt 11–14 vorbereitet.

<!-- PAGE: PRIVATES GITHUB-REPOSITORY UND UPLOAD -->

### Schritt 06: Privates Repository anlegen

Für unser Projekt ist dieser Schritt bereits erledigt: Das Repository spamallrutz-debug/Streamingsoftware_Huber besteht und ist ausdrücklich öffentlich. Bei einer separaten Neueinrichtung auf GitHub oben „+“ und „New repository“ wählen, Owner und Namen festlegen sowie die gewünschte Sichtbarkeit kontrollieren. Für den Browser-Upload „Add a README file“ aktivieren, damit die normale Dateiansicht verfügbar ist; zusätzliche .gitignore-Vorlagen nicht auswählen. „Create repository“ anklicken. [Q8]

### Schritt 07: Den entpackten Inhalt hochladen

Im neuen Repository „Add file > Upload files“ wählen. Dateien und Unterordner aus dem inneren seminarraum-Programmordner in die Uploadfläche ziehen. Den Inhalt hochladen, nicht noch eine zusätzliche äußere Ordnerhülle. Die vorhandene README.md aus unserem Paket ersetzt dabei die anfängliche leere README. Falls der Browser das Ersetzen verweigert, zuerst nur die erzeugte README löschen oder sie über den Editor mit unserer README ersetzen und dann die übrigen Dateien hochladen. [Q9]

### Schritt 08: Uploadliste vor dem Commit prüfen

package.json und render.yaml müssen nach dem Upload direkt im Repository-Hauptverzeichnis liegen. public/app.js muss unter public/ stehen. Die wichtigen Punktdateien ausdrücklich in der Uploadliste kontrollieren; falls sie beim Ziehen fehlen, über „choose your files“ einzeln hinzufügen. Besonders .gitignore, .node-version und beide example-Dateien dürfen nicht fehlen. Eine .gitignore ist kein Schutzfilter für die manuelle Auswahl im Browser: persönliche Dateien gar nicht erst auswählen.

### Schritt 09: Ersten Softwarestand speichern

Unter „Commit changes“ eine Beschreibung wie „Geschuetzten Seminarraum-Render-Teststand einrichten“ eingeben und auf dem Branch main speichern. Danach die Dateiliste öffnen und die Inhalte von render.yaml und package.json kontrollieren. Unser Repository zeigt weiterhin „Public“ an; der Testzugang zur Website wird davon unabhängig geschützt. Niemand aus der Testgruppe braucht einen GitHub-Zugang zum Repository.

### Schritt 10: Häufige Strukturfehler ausschließen

Wenn GitHub nur eine ZIP-Datei zeigt, ist der Upload falsch. Wenn package.json erst unter seminarraum/ liegt, wurde ein zusätzlicher Ordner hochgeladen. Für unsere Blueprint-Hauptstrecke die Dateien in die Repository-Wurzel bringen, statt Root Directory und Blueprint Path widersprüchlich anzupassen. Keine node_modules hochladen; Render installiert die exakten Pakete selbst.

<!-- PAGE: LIVEKIT-PROJEKT UND SCHLÜSSEL -->

### Schritt 11: Das richtige Cloud-Projekt auswählen

Im LiveKit-Dashboard das gewünschte Projekt öffnen. Prüfen, dass der Tarif Build aktiv ist und ausreichend freies Kontingent für Probe und Präsentation übrig ist. Die Nutzungsanzeige „Usage and limits“ prüfen. Eine vorhandene lokale .env wird nicht zu Render hochgeladen; die Werte werden dort separat eingetragen. [Q5]

### Schritt 12: Project URL kopieren

In den Projekteinstellungen die Project URL suchen. Sie hat die Form wss://euer-projekt.livekit.cloud. Die Adresse aus deinem tatsächlichen Projekt verwenden; das hier ist nur ein Muster. Keinen Dashboard-Link, Raumnamen, Einladungslink oder einen lokalen ws://localhost-Wert verwenden. [Q10]

### Schritt 13: Zusammengehöriges API-Key-/Secret-Paar bereitstellen

Im selben Projekt den Bereich für API-Schlüssel öffnen. Ein vorhandenes Server-Schlüsselpaar nutzen, dessen Secret du sicher besitzt, oder ein eigenes Paar erzeugen. Falls das Secret nur einmal gezeigt wird, sicher für die Eingabe in Render bereithalten. Nicht mit einem Teilnehmer-Token verwechseln. Die genaue Position und Beschriftung der Dashboard-Menüs kann sich ändern; benötigt werden API Key und API Secret desselben Projekts wie die Project URL.

### Schritt 14: Die beiden Medienadressen unterscheiden

LIVEKIT_PUBLIC_URL erhält die unveränderte wss://-Projektadresse für Browser. Für LIVEKIT_API_URL wird bei derselben Projektadresse nur wss:// durch https:// ersetzt. Keine weiteren Pfade anhängen. API Key und Secret gehören zu diesem Serverzugriff und bleiben ausschließlich in Render. Beispiel: wss://euer-projekt.livekit.cloud und https://euer-projekt.livekit.cloud. Es ist kein zusätzlich manuell angelegter LiveKit-Raum nötig; die Anwendung verwaltet ihre Medienräume.

Die temporären Windows-Tunneldateien START-ONLINE.cmd und EINRICHTEN-ONLINE.cmd werden auf Render nicht gestartet. Hier ersetzt Render die lokale Website samt Testtunnel. Die Medien bleiben bei deinem LiveKit-Projekt.

<!-- PAGE: RENDER-BLUEPRINT VERBINDEN -->

### Schritt 15: Den Blueprint-Hauptweg starten

Im Render-Dashboard „New > Blueprint“ wählen. Wenn die GitHub-Verbindung fehlt, GitHub autorisieren. Bei der Auswahl der Repositories möglichst „Only select repositories“ verwenden und nur seminarraum-v03-test freigeben. Falls das Repository in einer Organisation liegt, kann deren Administration die Freigabe bestätigen müssen. [Q11, Q12]

### Schritt 16: Repository und Branch verbinden

Neben dem privaten Repository „Connect“ anklicken. Einen Blueprint-Namen wählen, beispielsweise seminarraum-test. Branch main verwenden. Blueprint Path bleibt render.yaml. Unsere Datei liegt direkt in der Repository-Wurzel; ein Root Directory wird dafür nicht benötigt. Der Dienst übernimmt seine eigene Definition aus dieser Datei.

### Schritt 17: Die geplanten Ressourcen prüfen

Die Vorschau muss genau einen Web-Service seminarraum-v03-test mit Runtime Node und Plan Free zeigen. Die gewählte Region ist Frankfurt. Es dürfen keine Datenbank, persistente Disk, Worker oder zusätzlichen Dienste hinzugefügt werden. Die kostenlose Workspace-Auswahl allein genügt nicht: Auch der konkrete Compute-Plan des Dienstes muss Free bleiben. Wenn stattdessen eine kostenpflichtige Ressource erscheint, nicht bestätigen.

### Schritt 18: Die vier LiveKit-Werte eingeben

Der Blueprint fragt nach LIVEKIT_API_URL, LIVEKIT_PUBLIC_URL, LIVEKIT_API_KEY und LIVEKIT_API_SECRET, weil sie in render.yaml mit sync: false markiert sind. Werte aus Schritt 12–14 einfügen. Keine Anführungszeichen oder Leerzeichen hinzufügen. LIVEKIT_API_URL beginnt mit https://, LIVEKIT_PUBLIC_URL mit wss://. Die Werte niemals als Commit in render.yaml eintragen.

### Schritt 19: Den ersten Deploy auslösen

Die geprüfte Änderung über die angezeigte Schaltfläche „Deploy Blueprint“ bzw. „Apply“ bestätigen. Render liest die Dienstdefinition, installiert die Pakete, führt Syntaxprüfung und Tests aus und startet erst anschließend die Anwendung. Den Deploy in der Dienstansicht „Events“/„Deploys“ verfolgen. Die konkrete Beschriftung kann sich ändern; auf den Status und die geplanten Ressourcen achten. Den manuellen Alternativweg auf der übernächsten Seite nicht zusätzlich ausführen.

<!-- PAGE: RENDER-ENVIRONMENT UND DEPLOY-KONTROLLE -->

### Schritt 20: Umgebungsvariablen im Dienst kontrollieren

Im Web-Service „Environment“ öffnen und die folgenden Werte prüfen. Der Blueprint erzeugt TEST_ACCESS_PASSWORD zufällig; diesen Wert für die Browser-Anmeldung kopieren. Keine Screenshots der Geheimnisse weitergeben.

| Variable | Erwarteter Wert / Herkunft |
| --- | --- |
| NODE_VERSION / NODE_ENV | 24.22.3 / production |
| HOST / MAX_PARTICIPANTS | 0.0.0.0 / 50; Raumlimit inklusive Host, keine gemessene Kapazitätszusage |
| LiveKit-Adressen | LIVEKIT_API_URL: eigene Projektadresse mit https://; LIVEKIT_PUBLIC_URL: dieselbe Adresse mit wss:// |
| LIVEKIT_API_KEY / LIVEKIT_API_SECRET | Zusammengehörige private Server-Schlüssel aus LiveKit |
| Testzugang | TEST_ACCESS_USER: tester; TEST_ACCESS_PASSWORD: automatisch erzeugter zufälliger Wert |
| Automatische Variablen | PORT und RENDER_EXTERNAL_URL liefert Render; nicht selbst setzen |
| PUBLIC_ORIGIN | Für die normale Render-Adresse nicht setzen; die App übernimmt RENDER_EXTERNAL_URL |

### Schritt 21: Build und Start verstehen

Build Command ist der folgende Befehl für gesperrte Pakete und Prüfungen. Start Command: npm start. Health Check Path: /health. Ein separater Publish-Ordner oder React-Build ist nicht erforderlich.

```sh
npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm run check && npm test
```

### Schritt 22: Erfolgreichen Status abwarten

Alle 34 Tests müssen bestehen. Erwartete Startmeldung: „Seminarraum V03 bereit auf Port …; Testzugang geschützt.“. Erst erfolgreicher Deploy/„Live“ und gesunder Healthcheck bestätigen den Webprozess; eine Konfigurationsfehlermeldung ist kein erfolgreicher Start. Kameraübertragung wird separat geprüft.

### Schritt 23: Eigene Render-Adresse öffnen

Die tatsächliche Adresse aus dem Dienstkopf öffnen; https://euer-dienst.onrender.com ist nur ein Muster. An deine Adresse /health anhängen: Erwartet werden ok: true und version: 0.3.0. Nur dieser minimale Status ist ohne Passwort erreichbar. Startseite und API müssen geschützt sein.

<!-- PAGE: ALTERNATIVE MANUELLE RENDER-EINRICHTUNG -->

### Schritt 24: Nur falls der Blueprint-Weg nicht verwendet wird

Statt New > Blueprint kann „New > Web Service“ verwendet werden. Privates GitHub-Repository verbinden, Branch main und Runtime/Language Node auswählen. Keine Static Site und keinen Docker-Runtime-Weg wählen. Root Directory leer lassen, wenn package.json direkt in der Repository-Wurzel liegt. Region Frankfurt wählen, Dienstname vergeben und Compute Free wählen. [Q13]

### Schritt 25: Befehle und Variablen manuell setzen

Build Command aus Schritt 21 übernehmen; Start Command npm start. Unter Advanced den Healthcheck /health eintragen. Im Environment sämtliche Werte aus Schritt 20 setzen, mit Ausnahme der automatisch gelieferten PORT- und RENDER_EXTERNAL_URL-Werte. Bei TEST_ACCESS_PASSWORD einen zufälligen Wert aus einem Passwortmanager mit mindestens 16 Zeichen benutzen; wenn Render eine Erzeugungsfunktion anbietet, diese verwenden. Kein Passwort aus dieser Anleitung übernehmen.

### Schritt 26: Automatische Updates aktivieren

Auto-Deploy für den Branch main auf „On Commit“ stellen, sofern das Formular diese Auswahl zeigt; andernfalls nach dem Anlegen unter Settings prüfen. Unsere Build-Prüfungen laufen trotzdem bei jedem Deploy. Es wird keine zusätzliche GitHub-Actions-Pipeline benötigt. Max Shutdown Delay bleibt bei 30 Sekunden. Keine persistente Disk und keinen Pre-Deploy-Datenbankbefehl ergänzen.

### Schritt 27: Manuell deployen und zum Hauptweg zurückkehren

„Deploy Web Service“ wählen, Build und Start verfolgen und die Kontrolle aus Schritt 22–23 durchführen. Ein rein manuell angelegter Dienst wird nicht automatisch dadurch zum Blueprint-Dienst, dass render.yaml im Repository liegt; Einstellungen in diesem Fall im Dashboard pflegen. Nicht gleichzeitig denselben Aufbau ein zweites Mal als Blueprint anlegen. Anschließend gilt die folgende Testzugangsanleitung für beide Wege.

<!-- PAGE: GESCHÜTZTER TESTZUGANG UND ERSTER RAUM -->

### Schritt 28: Testzugang im privaten Browserfenster prüfen

Die Render-Startadresse in einem neuen privaten/Inkognito-Fenster öffnen. Erwartet wird eine Browser-Abfrage für Benutzername und Passwort, bevor die Seminarraum-Oberfläche sichtbar wird. Benutzer tester und das TEST_ACCESS_PASSWORD aus dem Render-Environment eingeben. Einmal bewusst falsche Angaben testen: Die Oberfläche darf damit nicht erscheinen. Nach zu vielen Fehlversuchen eine Minute warten. Die Begrenzung ist konservativ, da der Server keine ungeprüften Forwarded-IP-Angaben vertraut.

### Schritt 29: Die verschiedenen Zugangsdaten auseinanderhalten

| Zugang | Wer benötigt ihn? |
| --- | --- |
| GitHub-/Render-/LiveKit-Konto | Nur die Person, die Quellcode, Hosting und Medienprojekt verwaltet |
| TEST_ACCESS_USER / TEST_ACCESS_PASSWORD | Jede eingeladene Testperson für die vorgeschaltete Website-Anmeldung |
| Seminarraum-Host-Code | Nur der Host des jeweiligen Meetings; wird wie bisher beim Raumstart festgelegt |
| LiveKit API Key / API Secret | Nur das Backend über Render-Environment; niemals die Testgruppe |

### Schritt 30: Als Host ein Meeting öffnen

Nach erfolgreichem Website-Zugang muss PROTOTYP V03 erscheinen. „Als Host starten“ wählen, Namen und Raumnamen wie medienlabor-test eingeben, eigenen Host-Code mit mindestens acht Zeichen festlegen und den Raum öffnen. Im Kamera-/Mikrofonfenster beide Geräte bewusst auswählen und Browserrechte erlauben. Die ursprüngliche V03-Bedienung gilt weiter. Der Raumstatus muss anschließend „Audio, Video und Chat verbunden“ anzeigen.

### Schritt 31: Andere Personen einladen

Im Meeting „Einladen > Link kopieren“ verwenden. Der vollständige Link enthält den Raumparameter. Diesen Link und die gemeinsamen Testzugangsdaten der Testgruppe über einen geeigneten privaten Weg geben. Gäste melden sich zuerst beim vorgeschalteten Zugang an, wählen dann „An einem Raum teilnehmen“, geben ihren Namen ein und treten ohne Host-Code bei. Niemand benötigt GitHub-Repository-Rechte oder einen eigenen LiveKit-Account.

### Schritt 32: Anmeldung beenden oder Passwort wechseln

Für Tests ein privates Browserfenster verwenden und danach alle zugehörigen privaten Fenster schließen. Browser können HTTP-Basic-Zugangsdaten zwischenspeichern; es gibt keinen zusätzlichen Konto-Logout innerhalb der unveränderten App. Das signierte Testcookie gilt zwölf Stunden. Für Entzug des Gruppenzugangs TEST_ACCESS_PASSWORD in Render ändern und den dadurch nötigen Neustart außerhalb eines Meetings ausführen. Alte Cookies sind danach ungültig. Der gemeinsame Zugang ersetzt keine personenbezogene Benutzerverwaltung.

<!-- PAGE: ECHTE GERÄTE UND FUNKTIONSABNAHME -->

## 04 Online aufrufen & Funktionen testen

### Schritt 33: Zuerst zwei getrennte Geräte verbinden

Host-Laptop und zweites echtes Gerät mit dem aktuellen Raumlink verbinden. Headsets verwenden oder Geräte räumlich trennen. Beide müssen Website-Passwortabfrage und Raumbeitritt erfolgreich durchlaufen. Auf beiden den vollständigen Medienstatus prüfen. Einen funktionierenden Chat nicht als Audio-/Video-Nachweis werten. Auf Smartphone/Tablet gegebenenfalls „Ton und Video wiedergeben“ antippen.

### Schritt 34: Bild, Ton und Kommunikation beidseitig prüfen

A spricht eine kurze Testfolge, B wiederholt sie; danach Richtungen tauschen. Mikrofon aus- und wieder einschalten und die tatsächliche Wirkung auf der Gegenstelle bestätigen lassen. Kameras beidseitig mit bewegter Hand prüfen. Je eine Chatnachricht senden und Hände heben/senken. Ein eigenes Vorschaubild zählt nicht als empfangenes Bild. Datum, Gerät und Browser festhalten.

### Schritt 35: Freigabe und Moderation prüfen

Desktop teilt einen Browser-Tab mit bewusst aktivierter Audiooption. Gegenstelle bestätigt Bild und Tab-Ton, einschließlich Stumm-/Wiedereinschalten. Danach Gast-Freigabe durch anderen Gast ablösen und den Schutz einer Host-Freigabe prüfen. Persönliche Kamerafixierung muss nach Freigabeende zurückkehren. Einzel-/Gruppenstummschaltung, selbstständiges Wiederaktivieren, Hände senken, Entfernen und erlaubten erneuten Gastbeitritt testen.

### Schritt 36: Mit ungefähr zehn echten Personen testen

Nach bestandenem Zwei-Geräte-Test die Gruppe schrittweise erweitern; Host mitzählen und Smartphone/Tablet einbeziehen. ABNAHME-V03.md vollständig durchgehen. Galerie-Anheftungen, Fünfergrenze, zuletzt Sprechende, Galerie-Ausblenden und lokale Größenregler prüfen. Der Servertransport wurde mit zehn WebSocket-Sitzungen getestet; das ersetzt keinen Zehn-Geräte-Medienlauf im Hochschulnetz.

### Schritt 37: Neustart und Schutz gezielt abnehmen

Erst nach den normalen Funktionen das Host-Meetingende prüfen; alle müssen herausfallen. Danach ein neues Meeting öffnen und einen geplanten Render-Neustart ohne wichtige Gesprächsinhalte testen: Sitzungen/Chat werden nicht fortgesetzt; anschließend neu beitreten. In einem weiteren privaten Fenster ohne Testzugang kontrollieren, dass die Startseite weiterhin gesperrt bleibt. Fehler mit Zeitpunkt, Gerät, Browser und vollständiger Meldung dokumentieren; keine Secrets im Protokoll.

<!-- PAGE: UPDATES OHNE ZUSÄTZLICHE KOSTENPFLICHTIGE CI -->

## 05 Updates veröffentlichen & wiederherstellen

### Schritt 38: Für ein Update einen ruhigen Zeitpunkt wählen

GitHub-Commits auf main lösen automatisch einen neuen Render-Deploy aus. Wegen der flüchtigen Meetings nur aktualisieren, wenn keine Besprechung läuft. Den funktionierenden Commit auf GitHub und den letzten erfolgreichen Deploy in Render vorher notieren. Eigene LiveKit-Schlüssel bleiben im Render-Environment; sie werden nicht mit Quellcodeupdates ersetzt.

### Schritt 39: Kleine Änderungen im GitHub-Browser speichern

Im Repository die betreffende Datei öffnen, das Stiftsymbol zum Bearbeiten wählen, Änderung vornehmen und „Commit changes“ verwenden. Für mehrere ersetzte Dateien „Add file > Upload files“ nutzen; Verzeichnisstruktur beibehalten. Kurz beschreiben, was geändert wurde. Vor dem Commit prüfen, dass keine persönliche Konfiguration oder Geheimnisse ausgewählt sind. Erst das Speichern des Commits auf main löst das Update aus.

### Schritt 40: Render-Ergebnis kontrollieren

Im Dienst „Events“/„Deploys“ öffnen. Zum passenden GitHub-Commit den Build beobachten. Die mitgelieferten Syntax- und Funktionstests laufen im Build. Schlägt dieser fehl, den ersten eigentlichen Fehler in den Logs suchen und korrigieren; ein fehlgeschlagener Build ersetzt einen bereits laufenden erfolgreichen Stand normalerweise nicht. Erst nach erfolgreichem Start Healthcheck, Website-Zugang und kurzen Zwei-Geräte-Test wiederholen. [Q13]

### Schritt 41: Später GitHub Desktop verwenden

Bei regelmäßigen Änderungen ist GitHub Desktop eine Alternative zum Browser-Upload: Repository klonen, Dateien lokal bearbeiten, Änderungen und Diff prüfen, auf main committen und „Push origin“ ausführen. Die App-Passwörter bleiben außerhalb des Repositorys. Für die Funktionsprüfung Node.js 24 verwenden, npm ci ausführen und vor dem Push npm run check sowie npm test starten. Ein kostenpflichtiger Actions-Workflow ist dafür nicht nötig.

### Optional: dieselben lokalen Prüfbefehle

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
npm test
```

Diese Befehle im geklonten Programmordner ausführen, nicht im Download-Verzeichnis der ZIP-Datei. Geänderte Abhängigkeiten immer gemeinsam mit der Lockdatei prüfen; nicht beiläufig npm update verwenden. Die Hosting-Anpassung hat keine Paketversionen aktualisiert.

<!-- PAGE: ROLLBACK UND LOKALER BETRIEB -->

### Schritt 42: Ein fehlgeschlagenes Update zurücknehmen

Bei einer fehlerhaften Änderung die betroffenen Dateien auf den letzten bekannten sicheren Hosting-Stand zurücksetzen und einen neuen Korrektur-Commit auf main speichern. Alternativ einen verfügbaren früheren erfolgreichen Deploy in Render über dessen Rollback-Funktion wählen; vorher kontrollieren, dass dieser Stand den Testschutz bereits enthält. Nicht die ungeschützte ursprüngliche V03 öffentlich als Rollback starten. Ein Rollback stellt keinen alten RAM-Chat wieder her und behebt nicht automatisch später veränderte Environment-Werte.

### Schritt 43: Schlüssel oder Testpasswort ändern

Im Render-Web-Service „Environment“ öffnen, nur die betroffenen Werte bearbeiten und die Änderung samt Neustart/Deploy speichern. Bei LiveKit immer ein zusammengehöriges Key-/Secret-Paar verwenden. Anschließend Schutz und Medienzugang erneut prüfen. Wenn ein Secret versehentlich auf GitHub gelandet ist, zuerst den betroffenen Schlüssel beim Anbieter ersetzen bzw. sperren; bloßes Löschen der aktuellen Datei entfernt ihn nicht aus der Git-Historie. Keine pauschale History-Umschreibung ohne konkrete Prüfung vornehmen.

### Schritt 44: Den neuen Quellstand lokal starten

Quellcode in einen eigenen lokalen Ordner klonen/entpacken, Node.js 24 bereitstellen und npm ci ausführen. Für lokale Medien die unveränderten runtime/-Dateien aus der ursprünglichen vollständigen V03-Windows-Sicherung in den lokalen runtime-Ordner kopieren. Diese EXE-Dateien bleiben außerhalb Git. Dann START-WINDOWS.cmd wie bisher verwenden. Ohne native Programme kann der reine Node-Prozess zwar Website/Chat starten, aber keinen lokalen LiveKit-Medienserver ersetzen.

### Schritt 45: Lokale und produktive Konfiguration trennen

Für lokale Entwicklung .env.example als private .env kopieren; Node-Start über npm start liest sie. Ein separat laufender lokaler LiveKit-Server oder gültige Cloud-Daten sind nötig. Ohne NODE_ENV=production und ohne Testzugangsvariablen gilt der bisherige lokale Einstieg. Ein lokal gesetzter Host-Code ist unabhängig von Render. Bei Cloud-Nutzung die vier LiveKit-Werte lokal setzen, persönliche .env nie hochladen. Die bisherigen Online-Tunnel-Starter bleiben für lokale Tests erhalten, sind aber nicht der Render-Startweg.

<!-- PAGE: FEHLER BEIM BAUEN UND SERVERSTART -->

## 06 Fehler erkennen & beheben

Die vier Stufen getrennt prüfen: GitHub-Dateien, Render-Build, Serverstart und tatsächliche Medienverbindung. Für Serverfehler Render-Logs zum letzten Deploy öffnen. Browsermeldungen und Zeitpunkt notieren. Keine Passwörter oder Schlüssel in Screenshots, Tickets oder Chats kopieren.

| Meldung / Symptom | Konkreter Prüfweg |
| --- | --- |
| package.json nicht gefunden | GitHub-Wurzel prüfen. Bei unserem Paket müssen package.json und render.yaml direkt nebeneinander liegen; Root Directory leer. |
| Cannot find module / Datei fehlt | Neue Module config.mjs und test-access.mjs sowie public/ und vollständige Paketmetadaten hochgeladen? Verzeichnisnamen und Groß-/Kleinschreibung prüfen. |
| npm ci schlägt fehl | package.json und package-lock.json müssen zusammenpassen. Vollständigen zusammengehörigen Stand hochladen; Lockdatei nicht löschen, um den Fehler zu verdecken. |
| Tests schlagen fehl | Ersten fehlgeschlagenen Test und Assertion lesen; Änderung lokal korrigieren und erneut prüfen. Tests nicht aus dem Build entfernen. |
| Geschützter Testzugang fehlt | TEST_ACCESS_USER und mindestens 16 Zeichen TEST_ACCESS_PASSWORD im Render-Environment setzen; Blueprint bzw. manuellen Dienst korrekt konfigurieren. |
| Ungültige LiveKit-/Origin-Konfiguration | LIVEKIT_API_URL mit https://, LIVEKIT_PUBLIC_URL mit wss://; echte eigene Key-/Secret-Werte; lokale Defaults verboten. PUBLIC_ORIGIN bei normaler Render-Adresse weglassen. |
| No open ports / Start schlägt fehl | Runtime Node, Start npm start, HOST=0.0.0.0. Keine feste eigene PORT-Variable; automatisch gelieferten Wert übernehmen. |
| Healthcheck schlägt fehl | Pfad exakt /health; Startlog prüfen. Der Healthcheck benötigt kein Testpasswort, keine Medienverbindung und keine Teilnehmer. |
| Repository wird nicht angeboten | Render-GitHub-Verbindung und Auswahl von spamallrutz-debug/Streamingsoftware_Huber prüfen; nach Freigabe neu laden. Für automatische Updates GitHub als Provider verbinden. |

<!-- PAGE: FEHLER BEI ZUGANG UND AUDIO/VIDEO -->

| Meldung / Symptom | Konkreter Prüfweg |
| --- | --- |
| Passwortabfrage erscheint immer wieder | tester und Render-TEST_ACCESS_PASSWORD verwenden; nicht Host-Code oder Kontopasswort. Private Browserfenster vollständig schließen und neu versuchen. Bei 429 eine Minute warten. Cookies müssen erlaubt sein. |
| 403 bei API oder WebSocket | Exakte Render-HTTPS-Adresse verwenden. Ein selbst gesetztes PUBLIC_ORIGIN muss mit ihr exakt übereinstimmen, ohne Pfad. Keine fremde Einbettung oder separate Frontend-Domain verwenden. |
| Nach Pause zunächst Ladeseite | Gratisinstanz startet möglicherweise erst wieder. Auf den abgeschlossenen Start warten und Seite erneut öffnen. Alte Meetings werden danach nicht fortgesetzt. |
| Chat verbunden, Medien offline | Eigene LiveKit-Adressen/Schlüssel, Kontingent und sichtbare Medienfehlermeldung prüfen. „Audio und Video verbinden“ verwenden. Erst tatsächlichen Bild-/Tonerfolg als bestanden melden. |
| Kamera/Mikrofon verweigert oder belegt | Website- und Betriebssystemrechte prüfen, andere Konferenzprogramme schließen, Kamerablende/Headset kontrollieren. Für externe Geräte HTTPS nutzen. V03 hat keine eigene Geräte-Dropdownliste. |
| Mobil kein Ton | „Ton und Video wiedergeben“ antippen, Lautstärke/Ausgabegerät prüfen und App im Vordergrund lassen. Headsets vermeiden Rückkopplung im selben Raum. |
| Tab-Bild ohne Ton | Freigabe beenden, geeigneten Browser-Tab neu wählen und dessen Audiooption im Browserdialog aktivieren. Erst erfasster Ton lässt sich über „Tab-Ton“ umschalten. |
| Alle nach Update oder Host-Schließen herausgefallen | Erwartete Folge des flüchtigen Standes bzw. Host-Meetingendes. Neu als Host öffnen und Gäste erneut beitreten lassen. Kein automatischer Chat-Wiederaufbau. |
| Dienst pausiert / Kontingent erreicht | Render Billing sowie LiveKit Usage and limits prüfen. Keine bezahlte Tarifänderung als automatische Reparatur. Nach Gratisgrenzen nach Plan weiterarbeiten. |

Eine laufende Host-Seite nicht als ersten Reparaturversuch neu laden: Das kann das gesamte Meeting beenden. Im Hochschulnetz gegebenenfalls mit der IT prüfen, ob Render und LiveKit erreichbar sind. Einen anderen erlaubten Internetzugang zum Eingrenzen nutzen; keine Schutzfunktionen abschalten.

<!-- PAGE: PRÜFSTAND UND OFFENE PUNKTE -->

## 07 Umsetzung, Sicherung & verbleibende Schritte

| Punkt | Tatsächlicher Stand |
| --- | --- |
| Sicherung | Originalordner und Windows-ZIP unverändert; separate ZIP-Sicherung gegen Original per SHA-256 verglichen. Lokaler Git-Tag v03-vor-render. |
| Hosting-Anpassungen | Konfigurationsprüfung, vorgeschalteter Zugang, signiertes Cookie, Origin-Schutz, sichere Header, begrenzte Fehlversuche, bestmögliches begrenztes Shutdown-Cleanup, Blueprint und Git-Ausschlüsse umgesetzt. |
| Regression | Alle Frontend-Dateien byteidentisch mit V03. Medienadapter und bestehende lokale Startskripte unverändert. |
| Prüfung | 34 Tests bestanden; frische npm-Installation mit Build-Prüfung sowie tatsächliche lokale/produktive CLI-Starts und SIGTERM geprüft. |
| Öffentliche Inbetriebnahme | Erst nach Verbindung deiner Konten und Eintrag eigener LiveKit-Schlüssel abgeschlossen. Noch keine tatsächliche Render-Adresse als fertig eingerichtet ausgewiesen. |
| Geräteabnahme | Nativer Browser-Passwortdialog, Render-Proxy/TLS, reale zwei und ungefähr zehn Geräte sowie tatsächlicher Schlaf-/Neustartfall stehen vor Ort noch aus. |

Die Tests verwenden für Medien Testadapter bzw. einen lokalen API-Testserver. Sie belegen keine reale Kamerarunde. Beim regulären Stoppen wird versucht, alle Meetings und zugehörigen Medienräume zu schließen; nach einem harten Abbruch ist vollständige Bereinigung nicht garantiert.

### Was der Zugang schützt

Ohne Testzugang werden Website, App-Dateien, API und WebSocket-Upgrade abgewiesen. Das bestehende Host-Rollensystem bleibt zusätzlich aktiv. Die Anwendung speichert das gemeinsame Passwort nicht im Frontend und schreibt keine Geheimnisse in Startlogs. Der öffentliche /health-Endpunkt zeigt nur Laufstatus und Version.

Es handelt sich um einen gemeinsamen Gruppenzugang, nicht um individuelle Konten mit persönlichem Widerruf. Nur vertrauenswürdige Testpersonen einladen und Pseudonyme verwenden. Die App zeichnet nichts auf, aber die beteiligten Anbieter verarbeiten Verbindungsdaten und Medien; die Lösung behauptet keine zusätzlich eingerichtete Ende-zu-Ende-Verschlüsselung. Eine dauerhafte Chatdatenbank oder neue Benutzerverwaltung wäre eine gesonderte Architekturentscheidung.

<!-- PAGE: OFFIZIELLE QUELLEN UND DATEINACHWEISE -->

## 08 Quellen & zugehörige Dateien

Die Kontobedingungen wurden am 06.12.2026 geprüft. Oberflächenbeschriftungen und Tarife können sich ändern; bei einer abweichenden Kontoanzeige deren Ressourcen und Kosten vor Bestätigung kontrollieren.

[Q1] GitHub Free und private Repositories: https://docs.github.com/en/get-started/learning-about-github/githubs-plans

[Q2] Render Free, Schlafmodus, Instanzstunden und Speichergrenzen: https://render.com/docs/free

[Q3] Render ausgehender Traffic und Abrechnung: https://render.com/docs/outbound-bandwidth

[Q4] Render Build-Pipeline und Kontingente: https://render.com/docs/build-pipeline

[Q5] LiveKit Quotas, kostenlose harte Grenzen und Nutzung: https://docs.livekit.io/deploy/admin/quotas-and-limits/

[Q6] LiveKit Tarife: https://livekit.com/pricing

[Q7] Neon Free als spätere Datenbankoption: https://neon.com/pricing

[Q8] Privates GitHub-Repository anlegen: https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-new-repository

[Q9] Dateien auf GitHub hochladen: https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository

[Q10] LiveKit Project URL und Verbindung: https://docs.livekit.io/intro/basics/connect/

[Q11] Render Blueprint-Einrichtung: https://render.com/docs/infrastructure-as-code

[Q12] Render-Git-Provider-Verbindung: https://render.com/docs/git-provider

[Q13] Render Web-Service-Einrichtung und Deploy: https://render.com/docs/deploy-node-express-app

[Q14] Blueprint-Felder, Secrets und Auto-Deploy: https://render.com/docs/blueprint-spec

[Q15] Render Node-Version: https://render.com/docs/node-version

[Q16] Render automatisch gesetzte Variablen: https://render.com/docs/environment-variables

Interne Nachweise im Paket: ANALYSE-HOSTING.md, HOSTING-KONZEPT.md, TESTBERICHT-RENDER.md, ABNAHME-V03.md, README-V03.md und SHA256SUMS. Die Einzeltests liegen in test/. Maßgebliche neue Konfigurationsdateien sind config.mjs, test-access.mjs, render.yaml und .env.production.example.
