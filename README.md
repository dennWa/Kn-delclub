# Knödelclub

Unter **Spiele** findest du Knödelkompass, Vier gewinnt und Montagsmaler.

Öffne `index.html` per Doppelklick für eine Vorschau mit einem Knöd und Kamin. Für gemeinsamen Chat und mehrere Knödel starte die Lounge mit Node.js. In PowerShell:

```powershell
cd C:\Codex
node server.mjs
```

Öffne anschließend http://localhost:3000 und wähle einen Namen. Zwei Browserfenster bekommen je einen Knöd. Ihr könnt euch über den begehbaren Boden bewegen, den Kamin umschalten und im Raumchat schreiben. Für einen anderen Namen lade die Seite neu und tritt erneut bei.

Klicke aufs Sofa, um dich hinzusetzen. Auf dem eigenen Knöd kannst du dann Schlafen oder Aufstehen wählen. Der Tisch gibt dir eine Tasse Kakao und nimmt sie beim nächsten Klick zurück. Andere Knödel lassen sich anklicken, um sie zu grüßen, ihnen privat zu schreiben oder sie einzuladen. Über das Zahnrad bei „Im Raum“ kannst du den Testknöd Momo hinzufügen und entfernen.

## Im selben WLAN spielen

Starte den Server mit `$env:HOST = '0.0.0.0'; node server.mjs`. Nutzt im Browser die lokale IP-Adresse des Server-PCs mit Port 3000. Alle Mitspieler öffnen dieselbe Adresse.

## Über das Internet spielen

Für die gemeinsame Lounge ist eine laufende Node-Instanz nötig. So geht es zum Beispiel als Render Web Service:

1. Lege die Dateien aus `C:\Codex` in ein GitHub-Repository.
2. Erstelle bei Render einen Web Service mit Laufzeit Node und verbinde das Repository.
3. Verwende `npm install` als Build Command und `npm start` als Start Command. Setze die Umgebungsvariable `HOST=0.0.0.0`.
4. Öffnet beide die HTTPS-Adresse, die Render dem Dienst gibt. Alle mit dieser Adresse betreten dieselbe Lounge.

[Render-Anleitung für Node-Webdienste](https://render.com/docs/deploy-node-express-app)

Für andere Anbieter gilt dasselbe Prinzip. `PORT` und `HOST` lassen sich per Umgebung einstellen. Ein vorgeschalteter Proxy muss den Ereignisstrom unter `/events` unverzögert durchreichen. Chatverlauf und Kaminzustand liegen im Arbeitsspeicher dieser Instanz.

## Montagsmaler

In der Live-Lounge wählen zwei bis acht Personen **Spiele → Montagsmaler → Platz nehmen**. Der erste Knöd wählt Zeitlimit und Anzahl der Bilder pro Person. Zeichnet abwechselnd. Wer zuerst richtig rät, erhält zwei Punkte, der Zeichner einen. Überspringen und Zeitablauf bringen keine Punkte. Verlässt jemand den Tisch während einer Partie, geht die Gruppe zurück zur Vorbereitung.

## Knödelkompass

Unter **Spiele** Europa (50 Länder einschließlich Kosovo, Zypern, Türkei und Südkaukasus) oder Deutschland (16 Bundesländer) wählen. Solo funktioniert auch in der Dateivorschau. Für zwei Personen in der Live-Lounge „Miteinander“ oder „Gegeneinander“ wählen und den anderen Knöd einladen. Nach der Zusage startet der Gastgeber das Spiel.

Pro Ziel gibt es drei Versuche und maximal einen Punkt. Im Team teilt ihr die Versuche und seht den Partnerzeiger. Im Duell spielt ihr dieselben Ziele im eigenen Tempo. Mit Mausrad oder +/− zoomen, zum Verschieben ziehen. Punkte auf der Karte markieren kleine Staaten.

Die vereinfachten Karten in `atlas.js` beruhen auf [Natural Earth 1:10m](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-countries/) und [deutschlandGeoJSON](https://github.com/isellsoap/deutschlandGeoJSON) (DIVA-GIS). Europa zeigt einen Ausschnitt von 26° W bis 52° O und 34° bis 71,5° N.

## Knödelkino

Öffnet den Röhrenfernseher rechts neben dem Baum in der Live-Lounge. Ein eingefügter YouTube-Link erscheint als gemeinsamer Vorschlag. Über „Abspielen“ startet er sofort. „+ Anstellen“, Rechtsklick oder langes Drücken auf den Vorschlag hängen ihn an die Warteschlange. Alle können die Wiedergabe steuern. „Ausschalten“ leert auch die Liste.

Mit × oder Escape kehrst du zur Lounge zurück. Der Player läuft mit 30 Prozent deiner Lautstärke weiter. Beim Öffnen des Fernsehers erhältst du wieder die ursprüngliche Lautstärke. Mit dem Mausrad zoomst du in der Lounge.

YouTube muss die Einbettung erlauben. Wenn der Browser den automatischen Start blockiert, tippe im Video auf Play. Werbung und Qualität steuert YouTube für jeden Zuschauer einzeln. Der Server gleicht die Position alle drei Sekunden ab und wartet bei Ladepausen bis zu zehn Sekunden.


## Vier gewinnt

In der Live-Lounge **Spiele → Vier gewinnt** öffnen. Wähle einen freien Knöd aus der Lobby und lade ihn ein. Alternativ klicken zwei beliebige Knödel auf **Spielpartner suchen**; sobald beide warten, startet automatisch eine gemeinsame Partie. Es spielen immer genau zwei Personen (Rot und Gelb), mit abwechselnden Zügen und gemeinsamem Spielfeld. Mit „Spiel verlassen“ beendet ihr die Partie für beide. In der Dateivorschau bleibt die lokale Variante am selben Gerät möglich.

## Kochecke

Klicke auf den Herd rechts in der Lounge. Dein Knöd läuft hin, rührt fünf Sekunden im Topf und stellt einen Teller Knödel auf die Arbeitsplatte. Anschließend kann ein Knöd auf die Arbeitsplatte klicken, um den Teller zu holen. Der Teller bleibt beim Herumlaufen sichtbar; klicke auf deinen eigenen Knöd und wähle „Teller abstellen“, um ihn wegzuräumen. Wenn du während des Kochens wegläufst, wird der Kochvorgang abgebrochen. Die Station wird in der Live-Lounge von allen geteilt; in der Dateivorschau funktioniert sie auch allein.
