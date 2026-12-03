---
trigger: always_on
---

# Fluffy Armageddon — Workspace Rules

Read `PROJECT_CONTEXT.md` when you need full architecture or balance details. Always follow these core project rules:

## Build, Release & QA
- **Fixed release filenames:** Build outputs go strictly to `dist/index.html` and `dist/showcase.html` (do not emit duplicate HTML bundles in root).
- **Adding new JS files:** Always register any new `src/**/*.js` file in `build.mjs` (`fileOrder` and/or `showcaseFileOrder`).
- **Mandatory verification:** After code edits, run `npm run build:patch && npm run check` (or `npm run build && npm run check`) so all unit tests (`scripts/test-game.mjs`) and the 4× stress performance benchmark (`scripts/perf-bench.mjs`) pass.
- **Balance testing:** Use `npm run sim -- boss | dps | campaign | gate | perks` before/after balance changes.

## Core Design Guardrails
- **Spoiler-free boss gates:** Never reveal exact wave numbers or boss names on locked guardians in `ShopView.js` or unlock notices in `Game.js`. If `!bossGateMet`, show only a mysterious seal message.
- **Pure Support / Curse:** `cat` (`buff`) and `raccoon` (`debuff`) do NOT fire passive bullets and do NOT show hover attack range rings.
- **Guardian IDs:** Always use `raccoon` (never `frog`, except inside `SaveManager.migrateLegacyKeys` and its migration test).
- **Crystal-centered range:** Both hover range indicators (`drawRangeIndicator`) and targeting (`_findBestTarget`) measure from Crystal center `(640, 360)`.
- **Time Magic UI:** Hide `#btn-speed-toggle` until `speedLevel > 1`; persist the player's chosen speed in `saveData.preferredSpeed`.
- **Crystal Runes:** Cap equipped runes strictly at **3 slots** (W21, W31, W41).
- **Performance:** Keep zero-allocation `drawList`, pooled `ParticleSystem` (with 3×/4× emit scaling), cached offscreen gradients, and once-per-frame HUD sync (`_syncBattleHud`).
- **Communication:** Reply concisely in Thai with clickable `file://` links.
