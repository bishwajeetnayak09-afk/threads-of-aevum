# Threads of Aevum — Progress Tracker

## Done (Working & Verified Locally — Zero AI API Calls)
- **All-8-Region Deep Living Simulation & Autonomous Migration** (`src/game/regionalSim.ts`, `src/game/villageSim.ts`):
  - Every one of the 8 regions (*Heartland, Varos, Sylwood, Karn Peaks, Ashen Wastes, Pearl Coast, Frostmarch, Hollow Deep*) runs independent resident wallets, savings, daily needs, illness/recovery, dynamic bread/iron prices, shops/staff availability, true/false witness rumors, treasury upkeep, and regional news logs.
  - Autonomous cross-region **NPC migration** moves eligible residents away from famine, high crime, war, or unemployment to safer/prosperous regions, recording migration headlines in both regions and `state.migrationLog`.
  - `DebugModal` includes an **8-region switcher** in the `NPCs` tab and displays recent **Cross-Region NPC Migrations** in the `7-Day Report` tab.
- **Enterable NPC Home Interiors & Doorway Schedules Across All 8 Regions** (`src/game/worldGen.ts`, `src/game/interiorGen.ts`, `src/game/PhaserWorld.ts`):
  - All 8 regions generate 3 furnished, enterable NPC resident homes alongside landmarks.
  - Stepping into any NPC home spawns the actual living residents assigned to that house (`residentIds`) with `(Ill)` / `(Home)` status tags and full click/`E` dialogue support inside.
  - Court halls include a **Throne Room** station (`action: 'throne_room'`).
- **Live Animated Canvas Career Mini-Games & Multi-Round Courtroom Trial** (`src/components/CareerMinigames.tsx`, `CareerModal.tsx`):
  - **Forge Anvil** (`blacksmith` / `miner`): 60fps HTML5 `<canvas>` heat-bar striker with spark particle bursts across 3 rounds.
  - **Line Tension Fishing** (`fisher` / `sailor`): 60fps HTML5 `<canvas>` drifting fish band & hold-to-reel tension meter.
  - **Courtroom Trial** (`judge` / `ruler` / `scholar`): 3-round interactive trial script with witness testimony, contradiction exposure, and verdict consequences.
- **Playable Turn-Based Tactical War Battlefield** (`src/game/tacticalWar.ts`, `src/components/TacticalWarModal.tsx`):
  - Launch **Command Tactical Battle** directly from `Life → War`.
  - Full 6×4 grid squad tactics (Hero, Shield Vanguard, Longbow Squad, Field Medics vs Enemy Shieldwall, Flank Raiders, Crossbow Line, War Captain) with Hill (+20% ATK), Forest/Trench cover, flanking bonuses (+25% DMG), medic healing, enemy AI turns, and real post-battle outcomes (gold, rep, wounds, trauma, veteran rank, popular support).
- **Physical Royal Throne Room Audience Screen** (`src/game/throneRoom.ts`, `src/components/ThroneRoomModal.tsx`):
  - Animated pixel-art **Royal Throne Room `<canvas>`** featuring vaulted pillars, royal banners, stained-window light shafts, flickering braziers, the sovereign on the throne, guards, and a queue of named NPC courtiers.
  - Dynamic petitions generated from actual world state (famine, war, tax levy, migration waves, faith rites, trade charters, noble plots) with Mercy / Balance / Harsh decree choices.
  - Accessible from `Realm → Throne → Enter Throne Room` or any court hall's `Throne Room` station.
- **Merchant & Bulk Trade, Charity/Fame/Trust, 4 Religions, Adult Love Letters & Path to Throne** (`src/game/realmSystems.ts`, `RealmModal.tsx`).
- **Gratitude & Bonding System** (`src/game/gratitudeBonding.ts`, `src/components/SocialModal.tsx`):
  - Help any resident with **Money, Food, Healing, Work, Rescue, or Listening** (`Standard` vs `Big Sacrifice`), with genuine player costs, sacrifice multipliers, and diminishing returns for repeated identical favors.
  - Five distinct personality reactions (**Grateful, Shy, Suspicious, Too Proud to Accept, Taking Advantage**) plus detection for helping only to win affection (trust loss).
  - Grateful NPCs unlock regional shop **discounts**, **Return Favor (+Gold)**, **Defend My Name (+Rep)**, **Share Info**, and combat **rescue** when fatally wounded; family kin hear of your deeds and warm toward you.
  - **Gratitude to Love** (adults only, non-explicit): grows strictly through compatibility, shared time, trust, values, and commitment across orientation preferences (`Women`, `Men`, `Anyone`), advancing naturally to hints, love letters, or heartfelt confessions that the player can **Accept**, **Decline Kindly**, or keep as **Friends**.
  - Full chronological **Relationship History** timeline in the `People` directory showing every interaction and exact Bond/Trust/Gratitude/Spark shifts.
- **Unit Tests**: `src/game/rules.test.ts` (39 tests covering core mechanics, living village sim, human life, realm systems, all-8-region sim, NPC migration, NPC home interiors, tactical war battlefield, throne room petitions, gratitude & bonding, safe save export/import, childhood tutorial, shareable life story card, and a full birth-to-death playthrough).
- **Security Hardening & Asset Compliance (Part 1 Fixes)**:
  - Removed unused packages from `package.json` (`@google/genai`, `dotenv`, `express`, `autoprefixer`, `@types/express`); dependency audit reports 0 vulnerabilities.
  - Added Cloudflare Pages `public/_headers` (copied to `dist/_headers`) with `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and `Permissions-Policy`.
  - Hardened `localStorage` persistence and JSON save import/export (`src/game/storage.ts`) with a `2 MB` size cap, recursive/reviver stripping of `__proto__`, `constructor`, and `prototype` keys, structural bounds validation, and sanitized player name / will message inputs (`CharacterCreator.tsx`, `LifeModal.tsx`).
  - Updated `CREDITS.md` (copied to `dist/CREDITS.md`), `JournalModal.tsx`, and added a **Credits & Licenses** modal on `TitleScreen.tsx` attributing Liberated Pixel Cup (`OGA-BY 3.0`, `CC-BY-SA 3.0`, `GPL 3.0`) contributors and custom backdrops.
  - Gated `DebugModal`, HUD debug button, `?autostart=1`, and backtick debug shortcut behind `import.meta.env.DEV` so debug tools and source maps are excluded from production `dist/`.
- **Part 2 Improvements & Feature Freeze**:
  - **Childhood Tutorial Through Play** (`src/game/tutorial.ts`, `src/components/TutorialBanner.tsx`): interactive early-game guide teaching movement, speaking with villagers, opening the satchel, exploring interiors/world map, and helping a neighbor, rewarding `+15g, +10 Mood, +5 Reputation` on completion (or skippable anytime).
  - **Shareable "Life Story" Card** (`src/game/lifeCard.ts`, `src/components/OutcomeModal.tsx`): generates a privacy-safe downloadable PNG card and plain-text chronicle on death containing strictly fictional life highlights (no account, device, file path, or save metadata).
  - **Safe Save Export & Import** (`src/game/storage.ts`, `src/components/PauseSaveModal.tsx`): export active games or slots to `.json` and import validated `.json` saves into a chosen slot with prototype-pollution and size protections.
- **Feature Freeze & Full-Life Playthrough**:
  - Frozen new features; tested a complete birth (Age 0) -> Childhood -> Teen -> Adult (homeownership, gratitude bonding, marriage, 84-day childbirth) -> Elder (retirement & will) -> Old-Age Death -> Heir Legacy -> Shareable Card flow.

## Partial
- None from the original checklist — all previously partial items are now playable end-to-end.

## Missing
- None from the original checklist — all previously missing items are now implemented locally without AI API calls.
