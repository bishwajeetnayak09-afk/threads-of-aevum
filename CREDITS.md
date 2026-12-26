# Credits & Asset Attribution — Threads of Aevum

All pixel-art terrain, buildings, props, and character sprites used in the village square overhaul come from the **Liberated Pixel Cup (LPC)** open-source ecosystem and are used under **OGA-BY 3.0**, **CC-BY-SA 3.0**, and/or **GPL 3.0** licenses.

## 1. LPC Base Tilesets & Castle Exterior
- **Source**: [OpenGameArt/LiberatedPixelCup](https://github.com/OpenGameArt/LiberatedPixelCup) & [OpenGameArt LPC Base Assets](https://opengameart.org/content/liberated-pixel-cup-lpc-base-assets-sprites-map-tiles)
- **Artists**:
  - Lanea Zimmerman (Sharm) — `grass.png`, `grassalt.png`, `dirt.png`, `dirt2.png`, `water.png`, `watergrass.png`, `bridges.png`, `treetop.png`, `trunk.png`, `rock.png`, `sharm_house.png`, `sharm_barrel.png`, `sharm_buckets.png`, `sharm_chests.png`, `sharm_signs.png`, `sharm_shadow.png`
  - Daniel Armstrong (HughSpectrum) — `castle_outside.png`, `castle_lightsources.png`
  - Zachariah Husiar (Zabin) & Stephen Challener (Redshrike) — `vendors_table.png`, `vendors_table_shadow.png` ([OGA node 81361](https://opengameart.org/node/81361), CC-BY-SA 3.0 / OGA-BY 3.0)
- **Licenses**: CC-BY-SA 3.0 / GPL 3.0 / OGA-BY 3.0

## 2. LPC Revised Collection (Terrain, Structures, Props)
- **Source**: [ElizaWy/LPC](https://github.com/ElizaWy/LPC)
- **Files Used**:
  - Terrain: `terrain_spring.png`, `trees_spring.png`, `plants_spring.png`, `flowers.png`, `wildflowers_spring.png`, `tilled_soil.png`, `wood_bridge_rails.png`
  - Buildings: `brick_house_a.png`, `brick_house_b.png`, `paneled_house_a.png`
  - Props: `fountain_a.png`, `lighting_outdoors.png`, `eliza_barrel.png`, `eliza_crate.png`, `fence_plain.png`, `fence_ornamental.png`, `hay_straw.png`, `baskets_a.png`, `boxes.png`, `tools_smithing.png`, `anvil.png`, `awnings.png`, `cauldron.png`, `planter.png`, `sign_backgrounds.png`, `sign_icons.png`
- **Artists**: Eliza Wyatt (DeathsDarling), Lanea Zimmerman (Sharm), Stephen Challener (Redshrike), Johannes Sjölund (Wulax), BlueCarrot16, BenCreating, Durrani, YuriNikolai
- **License**: OGA-BY 3.0 (see `src/assets/lpc/credits/elizawy_credits.txt`)

## 3. Universal LPC Spritesheet Character Generator (Player & NPCs)
- **Source**: [LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator](https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator)
- **Composited Sheets** (`src/assets/lpc/chars/`):
  - Player aging stages (Male & Female): `player_child.png`, `player_teen.png`, `player_adult.png`, `player_elder.png`, `player_female_child.png`, `player_female_teen.png`, `player_female_elder.png` (+ matching `*_portrait.png`)
  - Distinct race & gender sprites across all life stages (`src/assets/lpc/chars/player_{f|m}_{human|elf|dwarf|beastfolk|tidefolk|emberborn|mixed}[_{child|teen|elder}].png` + matching `*_portrait.png`) composited from official ULPC layers (`body/bodies/{female|male|teen|child}`, `head/heads/human/{female|female_elderly|male|male_elderly|child}`, `head/heads/wolf/{female|male}`, `head/ears/elven`, `head/ears/wolf`, `head/fins/fin`, `head/horns/curled`, `beards/beard/medium`, `hair/{curly_long|bangslong|braid|plain}`, `torso/clothes/longsleeve`, `legs/skirts/plain/thin`, `legs/pants`, `feet/boots/basic`).
  - Village square residents: `npc_sylvie.png`, `npc_maren.png`, `npc_garret.png`, `npc_alder.png`, `npc_tamsin.png`, `npc_vespera.png`, `npc_bram.png`, `npc_pip.png` (+ matching `*_portrait.png`)
- **Contributors** (from official `CREDITS.csv`):
  - Stephen Challener (Redshrike), Johannes Sjölund (wulax), bluecarrot16, JaidynReiman, Benjamin K. Smith (BenCreating), Eliza Wyatt (ElizaWy), TheraHedwig, Evert, MuffinElZangano, Durrani, Pierre Vigier (pvigier), Matthew Krohn (makrohn), Nila122, kheftel, and community contributors listed in the generator repository.
- **Licenses**: OGA-BY 3.0, CC-BY-SA 3.0, GPL 3.0 (see `src/assets/lpc/credits/ulpc_license.txt`)

## 4. Modifications
- Character sheets in `src/assets/lpc/chars/` were composited and palette-tinted from the original ULPC base layers using ImageMagick while preserving original outlines and pixel art proportions, with front-facing portraits cropped directly from row 2, frame 0.
- Child, teen, and elder variants for all six non-human races (`elf`, `dwarf`, `beastfolk`, `tidefolk`, `emberborn`, `mixed`) were derived with crisp nearest-neighbor pixel processing (smaller child/teen body proportions, clean-shaven young dwarves, silver-haired/bearded elders, slightly stooped elder posture, and unified `#1a2233` portrait backdrops).
- The Heartland village square uses natural LPC terrain tiles with soft variation, smooth path edges, varied LPC buildings with signs and props, and dynamic Y-depth sorting.

## 5. Custom Illustrated Backdrops & Audio
- **Key-Art Backdrops** (`src/assets/images/title_bg_1798192797091.jpg`, `combat_bg_1798192799133.jpg`, `world_map_bg_1798192796289.jpg`): Custom illustrated scene artwork authored specifically for *Threads of Aevum*.
- **Audio & Fallback Procedural Pixel Art**: Local Web Audio API synthesizer (`src/game/audio.ts`) and fallback procedural tile canvas generators (`src/game/pixelArt.ts`) authored for *Threads of Aevum*.

