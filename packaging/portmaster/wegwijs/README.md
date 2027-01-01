# WEGWIJS (PortMaster)

WEGWIJS is een open-wereld browseravontuur dat op de RG35XX SP (muOS) via
PortMaster en retsurf wordt gestart. Deze port bevat alleen de game, de
launcher en de updatebootstrapper. **retsurf wordt niet meegeleverd**; installeer
eerst de aparte retsurf-port via PortMaster.

## Installatie

1. Installeer **retsurf** via PortMaster (Ports → PortMaster → retsurf).
2. Installeer deze **WEGWIJS**-zip via PortMaster of pak hem uit in de ports-map
   (`WEGWIJS.sh` naast de map `wegwijs/`).
3. Start **WEGWIJS** vanuit de Ports-lijst.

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
profiel, saves en sitegegevens blijft daarbij volledig onaangeroerd.

Zonder internet, of bij een onbereikbaar/ongeldig manifest, een verkeerde
sha256 of een kapot archief, start de lokaal geïnstalleerde game gewoon door.
De laatste controle staat in `update.log`; de launcher schrijft naar `log.txt`
(met de vorige sessie in `log.prev.txt`).

## Credits

Game en port: [Sjomp](https://github.com/Sjomp). Browserruntime:
[retsurf](https://github.com/mxmgorin/retsurf) van mxmgorin.
