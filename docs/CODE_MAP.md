# Codekaart WEGWIJS

Korte gids om snel de juiste plek te vinden. Gebruik
`tools/dev/code-map.sh` voor actuele sectienummers en
`tools/dev/code-map.sh <term>` voor een gerichte zoekactie.

## Bestanden

| Bestand | Inhoud |
| --- | --- |
| `index.html` | Titel, HUD, help-, opties-, ritten-, voertuig-, kaart- en bevestigingsmodals. |
| `styles.css` | Alle layout, thema's, modals, handheld 640×480-regels en controllerfocus. |
| `src/game.js` | Hoofdloop, state, save/load, controllerinvoer, HUD, kaart, voertuigen, ritten en acties. |
| `src/world.js` | Wereldopbouw, deuren, gebouwen, botsingsraster. |
| `src/ground.js` | Grond, paden, wegen, water en aankleding. |
| `src/art.js` | Procedurele tekeningen voor gebouwen, mensen, voertuigen en props. |
| `src/interiors.js` / `src/interiorArt.js` | Interieurindeling, thema's, bewoners en interieurtekeningen. |
| `src/expansion.js` / `src/expansion2.js` | Extra wijken, landmarks, wegen en bewoners. |
| `src/vehicles.js` | Voertuigmodellen, tuning, kleuren en voertuiglogica. |
| `src/deliveries.js` | Bezorgcatalogus, markt en ritten. |
| `src/pedestrians.js` / `src/traffic.js` | Voetgangers en verkeer. |
| `src/gps.js` / `src/stations.js` / `src/audio.js` | GPS, tankstations en geluid. |
| `src/data.js` / `src/utils.js` | Gedeelde data en wiskunde-/tekenhulpen. |

## Veelvoorkomende wijzigingen

- **Tekst, knop of modal:** `index.html`; styling in `styles.css`.
- **Spelregel, HUD, actie of save:** `src/game.js` (secties in `code-map.sh`).
- **Controller / handheld:** `src/game.js` bij `Controller / gamepad` en `Input bindings`; layout in `styles.css` bij `handheld`.
- **Voertuig of tuning:** `src/vehicles.js` en de voertuigpunt-sectie in `src/game.js`.
- **Rit, markt of lading:** `src/deliveries.js` en de sectie `Deliveries & market board` in `src/game.js`.
- **Wereld, weg of gebouw:** `src/world.js`, `src/ground.js` en `src/expansion2.js`.
- **PortMaster-pakket of update:** `packaging/portmaster/` en `tools/portmaster/`.

## Handige commando's

```bash
tools/dev/sync-preview.sh                 # gewijzigde bestanden naar dist/
tools/dev/sync-preview.sh src/game.js     # alleen dit bestand naar dist/
tools/dev/check.sh                        # snelle statische controle
tools/dev/check.sh --release              # controle + PortMaster-assets bouwen
node tools/dev/check-handheld.mjs         # controller/handheld-smoke op :3000
tools/portmaster/publish-release.sh       # build + publiceren op tag wegwijs-port
```
