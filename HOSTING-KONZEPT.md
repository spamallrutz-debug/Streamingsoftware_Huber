# Hosting-Konzept und Kosten – geprüft am 06.12.2026

## Geeigneter Aufbau

| Aufgabe | Dienst | Geplante Kosten |
| --- | --- | --- |
| Quellcode, Versionen, Update-Auslöser | Auf Wunsch öffentliches Repository auf GitHub Free | 0, ohne zusätzliche Actions, Packages oder Codespaces |
| Website, REST-API, Raumereignisse | Ein Render Web Service, Node, free, Hobby-Workspace | 0 innerhalb der verfügbaren Kontingente |
| Audio, Video, Bildschirm und Tab-Ton | Eigenes LiveKit-Cloud-Projekt, Build | 0 innerhalb des kostenlosen Kontingents |
| Datenbank / dauerhafte Chatablage | Bisher nicht vorhanden und für diesen Schritt nicht eingeführt | Keine zusätzliche Komponente |

Browser laden Website und Chat von Render; Medien gehen direkt zu LiveKit. Ein ausgeschalteter eigener Laptop unterbricht einen bereits eingerichteten Render-Dienst nicht. Ein Render-Neustart unterbricht jedoch die flüchtigen Meetings. Render- und LiveKit-Kontingente sind getrennt.

Ein Render Static Site reicht für dieses Node-Backend nicht. Render dokumentiert HTTP-Weiterleitung und WebSocket-Unterstützung; der bisherige selbst gehostete LiveKit-Server benötigt zusätzlich eigene Medienports. Daher wird er nicht in den Render-Web-Service gezwängt. LiveKit Cloud ist die bereits von V03 unterstützte passende Alternative, kein neuer Medien-Architekturwechsel. Quellen: [Render Web Services](https://render.com/docs/web-services), [WebSockets](https://render.com/docs/websocket), Paket livekit.server.yaml.example.

## Grenzen der kostenlosen Komponenten

| Komponente | Aktuell dokumentierte Grenze und Folge |
| --- | --- |
| Render Free | 750 Instanzstunden pro Workspace/Monat; nach 15 Minuten ohne eingehenden HTTP-/WebSocket-Verkehr Schlafmodus, Wiederanlauf ungefähr eine Minute. Keine dauerhafte Disk, eine Instanz, Neustarts möglich. Free Postgres läuft nach 30 Tagen ab; Free Key Value ist nicht dauerhaft. [Quelle](https://render.com/docs/free) |
| Render Hobby – Transfer | 5 GB ausgehender Traffic pro Monat. Mit Zahlungsmethode wird Mehrverbrauch berechnet; ohne Zahlungsmethode werden Dienste bei Überschreitung pausiert. [Quelle](https://render.com/docs/outbound-bandwidth) |
| Render Build-Pipeline | 500 Starter-Pipeline-Minuten monatlich im Hobby-Workspace. Die sichtbaren Kontingente unter Billing prüfen. [Quelle](https://render.com/docs/build-pipeline) |
| LiveKit Build | 5.000 WebRTC-Teilnehmerminuten und 50 GB Downstream; 100 gleichzeitige Verbindungen. Kostenloses Kontingent ist eine harte Grenze, keine Überziehungsrechnung; Grenzen werden über die kostenlosen Projekte eines Nutzers geteilt. [Limits](https://docs.livekit.io/deploy/admin/quotas-and-limits/), [Tarife](https://livekit.com/pricing) |
| GitHub Free | Private Repositories sind enthalten. Für diesen Aufbau ist kein kostenpflichtiges Zusatzprodukt erforderlich. [Quelle](https://docs.github.com/en/get-started/learning-about-github/githubs-plans) |

Eigenes Rechenbeispiel: Zehn Personen für eine Stunde ergeben 600 Teilnehmerminuten. Rein nach Minuten wären ungefähr acht solche Treffen im monatlichen LiveKit-Kontingent; Testwiederholungen, weitere Projekte und die separate Transfergrenze verkleinern den Spielraum. Das ist keine Kapazitäts- oder Verfügbarkeitsgarantie.

Für eine möglichst verlässliche Null-Euro-Grenze keine Zahlungsmethode hinzufügen und keine bezahlten Dienste aktivieren. Wenn ein Konto eine Zahlungsmethode oder kostenpflichtige Änderung zwingend verlangt, diese nicht bestätigen. Das Setup anhalten und die konkrete Forderung prüfen. Kein künstlicher Dauer-Ping wird eingerichtet. Alle Tarifangaben können sich ändern; vor dem Anlegen die tatsächliche Kontoanzeige vergleichen. Die Preis-Webseite von Render wurde geprüft; für die einzelnen aktuellen Kontingente sind hier die ausdrücklich verlinkten offiziellen Fachdokumente maßgeblich.

## Dauerhafte Daten: Entscheidung offen statt Scheinlösung

Im bestehenden Projekt gibt es keine dauerhafte Datenbank, Uploads oder Benutzerkonten. Chats und Räume werden bislang beim Meetingende gelöscht. Eine SQLite-Datei auf der Gratisinstanz wäre deshalb keine verlässliche neue Datenablage. Auch kostenloses Render Postgres ist wegen seines Ablaufs für einen länger dauernden Test ungeeignet.

Falls später ausdrücklich dauerhafte Daten gewünscht werden, ist beispielsweise Neon Free als externer PostgreSQL-Dienst technisch anschließbar: laut [offizieller Preisseite](https://neon.com/pricing) ohne Zeitlimit und ohne Kreditkarte, derzeit 1 GB Speicher je Projekt und 100 CU-Stunden monatlich. Eine solche Anbindung benötigt Tabellenmodell, Treiber, Aufbewahrungsregeln, Migration und eigene Backups. Sie wurde nicht ohne Zustimmung umgesetzt. Ein Datenbank-Backup würde außerdem keine unterbrochenen WebRTC-Sitzungen fortsetzen.

## Zugang und Datenschutz

Der gemeinsame Testzugang ist eine Schranke für eine kleine eingeladene Gruppe, kein personenbezogenes Kontensystem. Wer das Passwort kennt, kann die Testwebsite nutzen; der Host-Code schützt weiterhin die Moderation eines bestimmten Raums. Passwörter und LiveKit-Admin-Schlüssel liegen nur im Render-Environment. Die App zeichnet nichts auf, aber Namen, Verbindungsdaten und Medien werden über die beteiligten Anbieter verarbeitet. Pseudonyme für Tests verwenden; nicht vertrauliche Hochschulgespräche ungeprüft darüber führen. Bestehende Transportverschlüsselung ist keine zusätzlich eingerichtete Ende-zu-Ende-Verschlüsselung.
