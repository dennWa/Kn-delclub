# Knödelclub

Öffne `index.html` per Doppelklick für eine Vorschau mit einem Knöd und Kamin. Für gemeinsamen Chat und mehrere Knödel starte die Lounge mit Node.js. In PowerShell:

```powershell
cd C:\Codex
node server.mjs
```

Öffne anschließend http://localhost:3000 und wähle einen Namen. Zwei Browserfenster bekommen je einen Knöd. Ihr könnt euch über den begehbaren Boden bewegen, den Kamin umschalten und im Raumchat schreiben. Für einen anderen Namen lade die Seite neu und tritt erneut bei.

## Im selben WLAN spielen

Starte den Server mit `$env:HOST = '0.0.0.0'; node server.mjs`. Nutzt im Browser die lokale IP-Adresse des Server-PCs mit Port 3000. Wenn beide die Seite über diese Adresse öffnen, lässt sich der Link auch mit „Einladen“ teilen.

## Über das Internet spielen

Für die gemeinsame Lounge ist eine laufende Node-Instanz nötig. So geht es zum Beispiel als Render Web Service:

1. Lege die Dateien aus `C:\Codex` in ein GitHub-Repository.
2. Erstelle bei Render einen Web Service mit Laufzeit Node und verbinde das Repository.
3. Verwende `npm install` als Build Command und `npm start` als Start Command. Setze die Umgebungsvariable `HOST=0.0.0.0`.
4. Öffnet beide die HTTPS-Adresse, die Render dem Dienst gibt. Alle mit dieser Adresse betreten dieselbe Lounge.

[Render-Anleitung für Node-Webdienste](https://render.com/docs/deploy-node-express-app)

Für andere Anbieter gilt dasselbe Prinzip. `PORT` und `HOST` lassen sich per Umgebung einstellen. Ein vorgeschalteter Proxy muss den Ereignisstrom unter `/events` unverzögert durchreichen. Chatverlauf und Kaminzustand liegen im Arbeitsspeicher dieser Instanz.

Im Spiele-Tab sind die Modi „Solo“ und „Mit Freunden“ auswählbar. Dort kommen die Spiele hinzu, sobald die Titel feststehen.
