# 🐾 Fluffy Armageddon — Project Context & Handoff Guide (`v1.0.23`)

> **Purpose:** This file captures the architecture, design decisions, balance rules, performance guarantees, and developer workflows so any new chat session (even after moving the project folder) can continue seamlessly without losing history.

---

## 1. Project Overview & Current Release
- **Title:** Fluffy Armageddon (`v1.0.23`)
- **Tech Stack:** Pure Vanilla ES Modules + HTML5 Canvas 2D (`1280×720`) + Synthesized Web Audio API (zero runtime npm dependencies).
- **Standalone Releases (FIXED FILENAMES in `dist/`):**
  - `dist/index.html` — Single-file playable game (double-clickable & Cloudflare Pages ready).
  - `dist/showcase.html` — 4-tab Dev/Design Showcase (`Boss & Enemy Lab`, `Guardian Skill Lab`, `Crystal Lab`, `Artwork & Pixel Gallery`).
- **Build & Verification Commands:**
  - `npm run build` / `npm run build:patch` / `npm run build:minor` — Bundles ES Modules in `fileOrder` (`build.mjs`), auto-syncs `assets/sprites/` PNGs into `CustomPixelSprites.js`, inlines CSS & assets, bumps `package.json` version.
  - `npm run check` (`npm test && npm run perf`) — **ALWAYS run after edits/builds!** Runs 17 functional/regression unit tests (`scripts/test-game.mjs`) + 240-frame 4× stress perf benchmark (`scripts/perf-bench.mjs`, currently ~2.5–2.8 ms/frame).
  - `npm run sim -- boss | dps | campaign | gate | perks` — CLI balance simulator (`scripts/balance-sim.mjs`) across 3 player profiles (`active` ชิลจริงจัง, `semi` ชิลกึ่งปล่อย, `afk` ปล่อย Auto).

---

## 2. Core Design Decisions (DO NOT REGRESS)

### A. Onboarding, Progression & Boss-Gated Unlocks
- **Progressive Branch Reveal (`ShopView.js`):**
  - New run / before clearing W1 (`highestWave < 2`): only **Duck** is visible in the Guardian Grimoire.
  - Clear W1 (`highestWave >= 2`): reveal Branch 1 (`penguin`, `capybara`, `shiba`).
  - Clear W3 (`highestWave >= 4`): reveal Branch 2 (`hamster`, `cat`, `raccoon`).
  - Clear W5 (`highestWave >= 6`): reveal Branch 3 (`monkey`, `fox`, `unicorn`).
- **Boss-Gated Unlocks + Tiered Adoption Costs (`BalanceConfig.js` & `UpgradesData.js`):**
  - **Tier 1 (W1–W10, max 4 guardians with Duck):** `penguin` (`300g`), `hamster` (`500g`), `monkey` (`800g`) — `reqWave: 1`.
  - **Tier 2 (W11–W20, max 7):** `capybara` (`2,500g`), `cat` (`3,500g`), `fox` (`5,000g`) — `reqWave: 11` (Boss W10 cleared).
  - **Tier 3 (W21–W40, max 8–10):** `raccoon` (`12,000g`, `reqWave: 21`), `shiba` (`18,000g`, `reqWave: 21`), `unicorn` (`30,000g`, `reqWave: 31`).
  - **Spoiler-Free Lock UI (`ShopView.js` & `Game.js`):** NEVER spoil wave numbers or boss names on locked guardians! If `!bossGateMet`, show only a lock icon and *"ยังไม่ปลดผนึก — ลุยศึกต่อไปให้ไกลขึ้นเพื่อคลายผนึกผู้พิทักษ์ตนนี้"*. Only if `bossGateMet && !prevOwned`, show *"ต้องรับเลี้ยง [prevName] ในสายเดียวกันก่อน"*.
  - **Decoupled Upgrade Cost Multiplier (`BalanceConfig.animalUpgradeCostMult`):** Stat upgrade costs use explicit `1.0x – 3.1x` multipliers rather than scaling from adoption prices, so Tier 2–3 upgrade costs never explode.
- **Limit Break, Rebirth & Stat Reset (`UpgradesData.js` & `ShopView.js`):**
  - Level caps: `20 / 40 / 60 / 80 / Unlimited` (`SP_LEVEL_STEP = 20`).
  - `LIMIT_BREAK_COSTS = [1, 2, 4, 8]` Star Shards; `getRebirthCost(n) = 16 * 2^n` Star Shards.
  - Per-guardian **Stat Reset** button refunds 100% of stat upgrade coins (preserves Limit Break / Perks / Rebirths) for a gold fee scaling by LB tier: `[100, 500, 1500, 4000, 10000]`.
- **Crystal Runes & Time Magic:**
  - Crystal Runes strictly cap at **3 equipped slots** (unlocked at W21, W31, W41).
  - `#btn-speed-toggle` is **hidden** during battle until Time Magic (`speedLevel > 1`) is unlocked.
  - Selected speed is remembered across runs and reloads via `saveData.preferredSpeed` (`SaveManager.js` + `Game.js`), automatically dropping to `1×` only on uncleared frontier waves without overwriting `preferredSpeed`.
- **Game Over Summary (`GameOverModal.js` & `index.html`):**
  - Shows both Coins earned/total AND **Star Shards (`ผลึกดาว`) earned/total**.

### B. Guardian Roles, Targeting & Perks
- **Crystal-Centered Range (`WeaponSlot.js`):** Both hover range ring (`drawRangeIndicator`) and targeting (`_findBestTarget`) measure from Crystal center `(640, 360)` for 360° symmetry, with `+55px` projectile/beam travel buffer (`+160px` for Duck homing).
- **Pure Support / Curse:** `cat` (`buff`) and `raccoon` (`debuff`) do **NOT** fire passive bullets and do **NOT** show hover attack range rings.
- **ID Refactor (`frog` → `raccoon`):** Fully migrated across codebase. `SaveManager.migrateLegacyKeys()` automatically upgrades old `frog` saves to `raccoon`, and `SaveManager.enforceGuardianGates()` re-seals & refunds coins/shards for legacy saves that exceeded boss gates.
- **Key Perk Mechanics:**
  - **Duck `homing` + `pierce`:** Boomerang re-hit combo! High turn rate (`10.5 rad/s`), `300px` acquisition; when no fresh enemy exists (e.g. solo boss), loops back after `0.18s` cooldown to re-hit up to `maxHits = 3`.
  - **Monkey (`mash`):** Swirling translucent spiral sonic shockwaves (`shockwaveRings`, capped at 6 concurrent rings so rapid beats never cut off or clutter the screen) with distinct colors/arm counts per Perk (`fever`, `echo`, `warcry`, `rhythm`). Passive beat scaled so active pressing clearly outperforms AFK (`rhythm` floor = 25%).
  - **Shiba (`beam`):** `adrenaline` reduces `fireTimer` properly after firing (including on boss hits); `wide_beam` gives `+120%` width & `+15%` dmg; `solar_burn` burns for `30%` beam dmg/s for `3.0s`.
  - **Armor Penetration (`armorPen`) & Barrier Multiplier (`shieldMult`):** Data-driven on every guardian in `WeaponsData.js`.

### C. Enemies, 3-Phase Bosses & Endless Scaling
- **20 Enemies (16 regular + 4 Bosses):** W10 `orc_warlord`, W20 `crimson_dragon`, W30 `demon_lord`, W40 `astral_sovereign`.
- **CC Resistance (`ccResist`, `0..0.80`):** Scales stun/slow/knockback with anti-perma-stun immunity on bosses (`ccResist >= 0.35`).
- **Raid Boss AI (`Enemy.js`):**
  - `astral_sovereign`: pure ranged `215px` orbit, Phase 3 targetable `astral_nova` (Option A Instant Wipe if it reaches Crystal; destroying it triggers 4.5s Backlash Stun bypassing `ccResist`).
  - `demon_lord`: Phase 2 orbits summoning golems → stands & fires 3 meteors; Phase 3 flies back → summons golems + goblin packs → sieges.
  - All summoned minions drop `0` gold (`isSummoned = true`, `scrapValue = 0`).
  - Dimensional Portals (`ParticleSystem.addPortal`) render on ground plane strictly under characters/enemies.
- **W50+ Endless Armada (`WaveSystem.js` & `BalanceConfig.js`):** Boss count ramps `2 → 3 → 4 → 5 → 6` (`W50..W90+`); wall scaling tuned (`wallHpExp: 1.055`, `wallDmgExp: 1.035`, `wallArmorPerWave: 1.0`, `rewardExpCapWave: 60`).

### D. Performance Architecture
- Zero-allocation Spatial Grid in `CombatSystem.js`.
- Pre-allocated flat **Particle Pool** (`320` slots, $O(1)$ Swap-and-Pop) + automatic `3×/4×` particle emit scaling (`0.6x` / `0.42x`) in `ParticleSystem.js`.
- Zero-allocation `this._drawList` reuse in `Game.js`.
- Cached offscreen gradients/sprites (`ArenaRenderer` baked biomes, `AcidPuddle` Onsen & Foxfire sprites, `Game._damageFlashGrad`, zero-gradient enemy shield domes).
- HUD DOM synced once per rendered frame (`_syncBattleHud`), never inside the 4× substep loop.

---

## 3. Important File Map
- `build.mjs` — Bundler (`fileOrder` & `showcaseFileOrder`; remember to add any newly created `.js` files here!).
- `src/config/BalanceConfig.js` — Master balance knobs (prices, boss gates, wave pacing, enemy scaling).
- `src/config/WeaponsData.js` — All 10 guardian base stats (`armorPen`, `shieldMult`, `range`, etc.).
- `src/config/EnemiesData.js` — All 20 enemy/boss definitions (`ccResist`, armor, shield, standoff range).
- `src/config/UpgradesData.js` — Upgrade formulas, Limit Break, Rebirth, Stat Reset, Perks, Crystal Runes.
- `src/core/SaveManager.js` — LocalStorage persistence (`THE_FLUFF_GUARDIANS_SAVE_V1`) + legacy migrations.
- `src/core/Game.js` — Main loop, intro warp, speed control, chest QTE, game over, render pipeline.
- `src/core/SoundManager.js` — 100% synthesized Web Audio BGM & SFX.
- `src/entities/WeaponSlot.js` — Guardian AI, input mechanics, ground VFX, targeting.
- `src/entities/Enemy.js` — Enemy & 3-phase Boss AI, CC resist, drawing.
- `src/systems/CombatSystem.js` — Spatial grid collisions, boomerang homing+pierce, damage/gold/shard accounting.
- `src/systems/WaveSystem.js` — Wave spawning, special waves, W50+ Endless Boss Armada.
- `src/systems/ParticleSystem.js` — Pooled particles, beams, lightning, ground cracks, portals, shockwaves.
- `src/ui/ShopView.js` — Guardian Grimoire, Crystal upgrades/runes, Bestiary.
- `scripts/test-game.mjs` / `scripts/perf-bench.mjs` / `scripts/balance-sim.mjs` — Automated QA & balance suite.
