# Werkvolgorde (compact en zuinig)

Kies eerst de omvang van de aanvraag. Houd kleine wijzigingen klein en snel.
Gebruik de vaste scripts hieronder in plaats van dezelfde stappen steeds opnieuw
met de hand uit te voeren.

## Eerst oriënteren (goedkoop)

- `tools/dev/code-map.sh` toont de sectiekaart van alle `src/*.js`-bestanden.
- `tools/dev/code-map.sh <zoekterm>` geeft direct de relevante regels.
- `docs/CODE_MAP.md` zegt per soort wijziging welk bestand/sectie je nodig hebt.
- Lees daarna alleen de gevonden regels (`grep`, `read` met offset/limit).

## Klein (standaard)

Geldt voor tekst, kleuren, coördinaten, afbeeldingen, één spellogica-tweak of één bestand zonder gedragswijziging in besturing, botsingen, verkeer, voetgangers of opslag.

1. Pas alleen het relevante stuk aan.
2. Sync de preview: `tools/dev/sync-preview.sh` (of `tools/dev/sync-preview.sh src/game.js`).
3. Doe één snelle controle: `tools/dev/check.sh`.
4. Alleen bij een zichtbare wijziging: maak maximaal één gerichte screenshot van het relevante gebied en bekijk alleen die. Geen `capture.sh`, geen desktop/mobiel/landschap-reeks en geen volledige audit/regressietest.
5. Stop zodra de gevraagde wijziging werkt. Voeg geen extra verbeteringen of brede hercontroles toe.

## Groot

Alleen bij wijzigingen aan besturing, camera, botsingen, verkeer, voetgangers, save/load, layout/responsiviteit of meerdere systemen:

- `tools/dev/sync-preview.sh`
- `tools/dev/check.sh`
- `node tools/dev/check-handheld.mjs` voor de handheld- en gamepad-smoke (standaard 640×480; `VIEWPORT=720x480` voor de RG34XX SP; server op poort 3000; `SHOT_DIR=/tmp/...` voor screenshots).
- Draai `capture.sh` voor desktop en mobiel en controleer op consolefouten.
- Geen volledige wereld-audit tenzij expliciet gevraagd of iets onverklaarbaar kapot is.

## Release (PortMaster)

- Alleen bouwen: `tools/dev/check.sh --release` of `tools/portmaster/build-release.sh`.
- Publiceren onder vaste tag `wegwijs-port`: `GH_TOKEN=... tools/portmaster/publish-release.sh`.
- Gamebestanden staan in `dist/wegwijs-release/`; `WEGWIJS.zip` bevat de gepinde retsurf-runtime onder `wegwijs/retsurf/`, terwijl `wegwijs-game.tar.gz` geen retsurf bevat.

## Uitvoeringsregels

- Hergebruik de bestaande server (`start.sh`, poort 3000) en browsersessies; start niet onnodig opnieuw.
- Bundel onafhankelijke tool-calls en gebruik `waitForFunction` in plaats van vaste `sleep`-tijden.
- Herhaal geen checks die al geslaagd zijn.
- Houd het eindantwoord kort: wat is gewijzigd en welke controle is gedaan.
