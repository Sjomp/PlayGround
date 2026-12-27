# Werkvolgorde (compact en zuinig)

Kies eerst de omvang van de aanvraag. Houd kleine wijzigingen klein en snel.

## Klein (standaard)

Geldt voor tekst, kleuren, coördinaten, afbeeldingen, één spellogica-tweak of één bestand zonder gedragswijziging in besturing, botsingen, verkeer, voetgangers of opslag.

1. Zoek gericht (`grep`, of `read` met offset/limit); lees geen hele bestanden of mappen als een paar regels genoeg zijn.
2. Pas alleen het relevante stuk aan.
3. Kopieer alleen gewijzigde bestanden naar `dist/` als de preview daarvan afhankelijk is (`dist/src/<bestand>`).
4. Doe één snelle controle: `node --check` op gewijzigde JS-bestanden en/of `git diff --check`.
5. Alleen bij een zichtbare wijziging: maak maximaal één gerichte screenshot van het relevante gebied en bekijk alleen die. Geen `capture.sh`, geen desktop/mobiel/landschap-reeks en geen volledige audit/regressietest.
6. Stop zodra de gevraagde wijziging werkt. Voeg geen extra verbeteringen of brede hercontroles toe.

## Groot

Alleen bij wijzigingen aan besturing, camera, botsingen, verkeer, voetgangers, save/load, layout/responsiviteit of meerdere systemen:

- Draai een gerichte functionele check.
- Draai `capture.sh` voor desktop en mobiel en controleer op consolefouten.
- Geen volledige wereld-audit tenzij expliciet gevraagd of iets onverklaarbaar kapot is.

## Uitvoeringsregels

- Hergebruik de bestaande server en browsersessies; start niet onnodig opnieuw.
- Bundel onafhankelijke tool-calls en gebruik `waitForFunction` in plaats van vaste `sleep`-tijden.
- Herhaal geen checks die al geslaagd zijn.
- Houd het eindantwoord kort: wat is gewijzigd en welke controle is gedaan.
