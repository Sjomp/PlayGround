# WEGWIJS (PortMaster)

WEGWIJS is een open-wereld browseravontuur dat op de RG35XX SP en RG34XX SP
(muOS, Anbernic H700) via PortMaster en retsurf wordt gestart. Deze port bevat
de game, de launcher, de updatebootstrapper en de **retsurf-runtime** onder
`wegwijs/retsurf/`. Je hoeft retsurf niet apart te installeren. De
handheld-layout ondersteunt zowel 640×480 (RG35XX SP) als 720×480 (RG34XX SP).

## Installatie

1. Installeer deze **WEGWIJS**-zip via PortMaster of pak hem uit in de ports-map
   (`WEGWIJS.sh` naast de map `wegwijs/`).
2. Start **WEGWIJS** vanuit de Ports-lijst.

Een bestaande aparte retsurf-port blijft als fallback werken, maar de
meegeleverde runtime heeft voorrang. De retsurf-licenties staan in
`wegwijs/retsurf/licenses/`.

De launcher gebruikt `retsurf --kiosk "$GAMEDIR/game/play.html"` en zet
`RETSURF_DATA_DIR` op `$GAMEDIR/retsurf-data`. De retsurf-configuratie in die map
houdt Game Mode op `input_map = "gamepad"` en laat Start vrij voor Opties in de
game; Start + Select sluit af.

## Bediening

| Knop | Actie |
| -- | -- |
| D-pad / linkerstick | Lopen of sturen |
| A | Actie / bevestigen |
| B | Terug / sluiten |
| X | Claxonneren |
| Y | Bezorgritten |
| LB / Select | Grote kaart |
| RB | Trailer koppelen of losmaken |
| LT / RT | Remmen / gas |
| Start | Opties |
| Start + Select | Afsluiten |

In vensters kiest de D-pad of stick een knop, bevestigt **A** en sluit **B**.

## Updates en offline spelen

Bij het starten controleert `bootstrap.sh` het manifest op de vaste
release-tag [`wegwijs-port`](https://github.com/Sjomp/PlayGround/releases/tag/wegwijs-port).
Als er een nieuwere versie is, wordt `wegwijs-game.tar.gz` gedownload, op
sha256 gecontroleerd en atomair in `game/` gezet. De map `retsurf-data/` met
profiel, saves en sitegegevens blijft daarbij volledig onaangeroerd, net als de
meegeleverde runtime in `retsurf/`. Game-updates bevatten bewust alleen de
game; een nieuwe retsurf-runtime komt mee in een nieuwe `WEGWIJS.zip`.

Zonder internet, of bij een onbereikbaar/ongeldig manifest, een verkeerde
sha256 of een kapot archief, start de lokaal geïnstalleerde game gewoon door.
De laatste controle staat in `update.log`; de launcher schrijft naar `log.txt`
(met de vorige sessie in `log.prev.txt`).

## Credits

Game en port: [Sjomp](https://github.com/Sjomp). Browserruntime:
[retsurf](https://github.com/mxmgorin/retsurf) van mxmgorin.
