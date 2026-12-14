# Prüfstand – Seminarraum V03 / 0.3.0

Historischer V03-Prüfstand vor der Hosting-Erweiterung. Aktueller Stand mit 34 Prüfungen: TESTBERICHT-RENDER.md.

Stand: 5. Dezember 2026. Node.js 24.22.3.

## Automatisiert

JavaScript-Syntax aller Anwendungs- und Einrichtungsmodule geprüft. **23 automatisierte Prüfungen bestanden**, darunter:

- Zehn tatsächlich geöffnete WebSocket-Verbindungen gegen den eigenen HTTP-/WebSocket-Server; Chat wird an alle zugestellt, Handzeichen und Zustände werden synchronisiert.
- Atomare Raumgrenze trotz gleichzeitig eintreffender Beitritte; zehn als ausgewiesenes Abnahmeziel.
- Host-Code, exklusive Host-Rolle, keine Hochstufung durch Statusfelder und keine unberechtigten Moderationsaufrufe.
- Einzel- und Gruppenstummschaltung über den Medienadapter; anschließendes Selbsteinschalten bleibt möglich.
- Hand senken, Entfernen, Entzug des alten Sitzungszugriffs und erlaubter erneuter Beitritt.
- Host-Verlassen beendet alle App-Sitzungen und ruft das Löschen des Medienraums auf.
- WebSocket-Wiederverbindung in der Frist; nach Host-Ablauf endet der Raum.
- Fehler bei Medienentfernung wird nicht als erfolgreicher Ausschluss ausgegeben.
- Raumtrennung, Eingabeprüfung und lokale Bibliotheksauslieferung.
- Ersetzen von Gast-Freigaben, Schutz der Host-Freigabe, gleichzeitige Anfragen und Schutz vor veralteten Freigabe-IDs.
- Ablauf nicht gestarteter Freigaben; kein Fälschen des Sharing-Status per Statusfeld.
- Hauptfenster, Sprecherhistorie, Galerie-Anheftungen, Fünfergrenze und kein Galerie-Videoempfang bei ausgeblendeter Galerie.
- Freigegebener Text, PROTOTYP V03, eindeutige HTML-IDs und vorhandene Bedienelemente.
- Feste Paketversionen und abgeschaltetes Tunnel-Auto-Update.
- Das echte LiveKit-Server-SDK spricht einen lokalen HTTP-Testserver an. Token werden kryptografisch geprüft. SDK-Aufrufe für Raumverwaltung, Veröffentlichungsquellen, Mikrofonstummschaltung sowie Bildschirm-Video- und Audiospuren werden geprüft.

Die Medienadapter in den Servertests sind Testdoubles. Die WebSocket-Verbindungen sind real, aber **keine zehn WebRTC-Medienverbindungen**. Der SDK-Test prüft API-Kommunikation gegen einen Testserver, nicht Kamera und Ton auf realen Geräten.

## Dateiprüfung

Die Windows-Programme sind unveränderte Originaldateien mit geprüfter Herkunft bzw. Archiv-Prüfsumme. Paketversionen sind gesperrt. Der Einrichtungsassistent ist so geschrieben, dass Zugangsdaten lokal bleiben und nicht in das Lieferpaket aufgenommen werden. Der Tunnelprozess erhält das LiveKit-Secret nicht in seiner Umgebung.

## Noch offen

- Interaktive Browserprüfung: Der vorgesehene Vorschau-Dienst ist hier nicht erreichbar. Es wurde kein Ersatz-Browserpfad eingerichtet.
- Windows-Startprogramme auf einem tatsächlichen Windows-PC.
- Echter Cloud-Zugang mit deinem eigenen kostenlosen Projekt. Zum Entwicklungsbeginn lag noch kein solches Konto vor; deshalb wurden keine Cloud-Zugangsdaten angenommen oder erfunden.
- Echte Audio-, Video-, Bildschirm- und Tab-Tonübertragung zwischen getrennten Geräten.
- Host-Moderation gegen tatsächlich veröffentlichte Medien auf diesen Geräten.
- Zehn reale Teilnehmende, einschließlich Smartphone und Tablet, im vorgesehenen Netz.

Ein früherer Startversuch des nativen Linux-Medienservers in dieser Umgebung scheiterte am nicht erlaubten Zugriff auf Netzwerkschnittstellen. Diese Beschränkung wurde nicht umgangen. Der mitgelieferte Windows-Server dient weiterhin nur als lokaler Alternativmodus.

**Die praktische Abnahme bleibt bis zum Durchlauf von ABNAHME-V03.md offen.** Es gibt keine Aussage, dass ein realer Zehn-Geräte-Test bereits bestanden sei.
