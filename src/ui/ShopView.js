import { UpgradesData, getGuardianStatDisplay, getGuardianDynamicDesc, getAnimalPerkState, getAnimalProgressionState, getAnimalTotalLevel, getPerkResetCost, getStatResetCost, getAnimalStatRefund, SP_LEVEL_STEP, SPEED_TIERS, REBIRTH_POWER_PER_STAR, CRYSTAL_RUNES, RUNE_ROLL_COST, RUNE_MAX_LEVEL, RUNE_SLOT_UNLOCK_WAVES, getUnlockedRuneSlots, getCrystalRuneDef, getCrystalMilestoneLevel, getCrystalVisualState, getRuneRollCost } from '../config/UpgradesData.js';
import { BaseCore } from '../entities/BaseCore.js';
import { WeaponsData } from '../config/WeaponsData.js';
import { EnemiesData } from '../config/EnemiesData.js';
import { BalanceConfig } from '../config/BalanceConfig.js';
import { paintAnimalSprite, paintEnemySprite } from '../config/PixelSprites.js';
import { CustomPixelSprites } from '../config/CustomPixelSprites.js';
import { GuardianArtworks } from '../config/GuardianArtworks.js';
import { EnemyArtworks } from '../config/EnemyArtworks.js';
import { SaveManager } from '../core/SaveManager.js';
import { svgIcon } from './Icons.js';

/**
 * ShopView.js
 * Sanctuary Pet Ranch:
 * 1. Squad & Individual Endless Upgrades on the same screen (expandable/collapsible drawers)
 * 2. Next Animal Adoption in progressive sequence
 * 3. Endless Sanctuary Crystal & Aura Upgrades (Base HP, Base Armor)
 */
const TAB_ORDER = ['squad', 'defense', 'bestiary'];
const ROMAN_PAGES = [
  ['I', 'II'],
  ['III', 'IV'],
  ['V', 'VI']
];

export class ShopView {
  constructor(saveData, onStateChanged, onStartRun, soundManager = null, onClose = null) {
    this.saveData = saveData;
    this.onStateChanged = onStateChanged;
    this.onStartRun = onStartRun;
    this.soundManager = soundManager;
    this.onClose = onClose;

    this.modal = document.getElementById('shop-modal');
    this.coinsDisplay = document.getElementById('shop-coins');
    this.shardsDisplay = document.getElementById('shop-shards');
    this.defenseTabBadge = document.getElementById('defense-tab-badge');
    this.bestiaryTabBadge = document.getElementById('bestiary-tab-badge');
    this.contentArea = document.getElementById('shop-content-area');
    this._lastRuneRollBanner = null;
    this.tabs = document.querySelectorAll('.shop-tabs .tab-btn');
    this.btnClose = document.getElementById('btn-close-shop');
    this.btnStart = document.getElementById('btn-shop-start-run');

    this.activeTab = 'squad';
    this.selectedAnimal = 'duck';
    this.selectedEnemy = 'goblin_swarm';
    this.portraitMode = 'artwork'; // 'artwork' | 'pixel'
    this._bestiaryIconCache = new Map();
    this._animalIconCache = new Map();
    this._flipTimer = null;
    this._crystalPreviewRaf = null;

    this.initEvents();
  }

  _renderPageFooter(side) {
    const idx = Math.max(0, TAB_ORDER.indexOf(this.activeTab));
    const pair = ROMAN_PAGES[idx] || ['I', 'II'];
    if (side === 'left') {
      const prevTab = idx > 0 ? TAB_ORDER[idx - 1] : null;
      const prevBtn = prevTab
        ? `<button type="button" class="book-turn-corner turn-prev" data-turn-tab="${prevTab}">‹ หน้าก่อน</button>`
        : '';
      return `<div class="book-page-footer">${prevBtn}<span class="book-page-num">— ${pair[0]} —</span></div>`;
    }
    const nextTab = idx < TAB_ORDER.length - 1 ? TAB_ORDER[idx + 1] : null;
    const nextBtn = nextTab
      ? `<button type="button" class="book-turn-corner turn-next" data-turn-tab="${nextTab}">หน้าถัดไป ›</button>`
      : '';
    return `<div class="book-page-footer"><span class="book-page-num">— ${pair[1]} —</span>${nextBtn}</div>`;
  }

  switchTab(nextTab) {
    if (!nextTab || nextTab === this.activeTab) return;
    const prevIdx = TAB_ORDER.indexOf(this.activeTab);
    const nextIdx = TAB_ORDER.indexOf(nextTab);
    const direction = nextIdx >= prevIdx ? 'next' : 'prev';

    if (this._flipTimer) {
      clearTimeout(this._flipTimer);
      this._flipTimer = null;
    }

    const existingStage = this.contentArea ? this.contentArea.querySelector('.book-flip-stage') : null;
    if (existingStage) existingStage.remove();

    const stripIds = (html) => html.replace(/\sid="[^"]*"/g, '');
    const oldLeft = this.contentArea ? stripIds(this.contentArea.querySelector('.book-page-left')?.outerHTML || '') : '';
    const oldRight = this.contentArea ? stripIds(this.contentArea.querySelector('.book-page-right')?.outerHTML || '') : '';

    this.activeTab = nextTab;
    if (nextTab !== 'defense') this._lastRuneRollBanner = null;
    this.tabs.forEach(t => {
      t.classList.toggle('active', t.dataset.tab === nextTab);
    });
    this.render();

    if (!this.contentArea || !oldLeft || !oldRight) return;
    const spread = this.contentArea.querySelector('.book-spread');
    const newLeft = spread ? stripIds(spread.querySelector('.book-page-left')?.outerHTML || '') : '';
    const newRight = spread ? stripIds(spread.querySelector('.book-page-right')?.outerHTML || '') : '';
    if (!spread || !newLeft || !newRight) return;

    const stage = document.createElement('div');
    stage.className = 'book-flip-stage';
    if (direction === 'next') {
      stage.innerHTML = `
        <div class="book-flip-underlay underlay-left">${oldLeft}</div>
        <div class="book-flip-leaf flip-next">
          <div class="book-flip-face face-front">${oldRight}</div>
          <div class="book-flip-face face-back">${newLeft}</div>
        </div>
      `;
    } else {
      stage.innerHTML = `
        <div class="book-flip-underlay underlay-right">${oldRight}</div>
        <div class="book-flip-leaf flip-prev">
          <div class="book-flip-face face-front">${oldLeft}</div>
          <div class="book-flip-face face-back">${newRight}</div>
        </div>
      `;
    }
    spread.appendChild(stage);

    const cleanup = () => {
      if (this._flipTimer) {
        clearTimeout(this._flipTimer);
        this._flipTimer = null;
      }
      stage.remove();
    };
    const leaf = stage.querySelector('.book-flip-leaf');
    if (leaf) {
      leaf.addEventListener('animationend', cleanup, { once: true });
    }
    this._flipTimer = setTimeout(cleanup, 520);
  }

  initEvents() {
    this.tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        this.switchTab(tab.dataset.tab);
      });
    });

    if (this.btnClose) {
      this.btnClose.addEventListener('click', () => {
        if (this.onClose) {
          this.onClose();
        } else {
          this.hide();
        }
      });
    }

    if (this.btnStart) {
      this.btnStart.addEventListener('click', () => {
        if (this.onStartRun) {
          this.onStartRun();
        } else {
          this.hide();
        }
      });
    }

    // Centralized Event Delegation on contentArea - robust, prevents missing listeners on re-render
    if (this.contentArea) {
      this.contentArea.addEventListener('click', (e) => {
        // 0. Page-corner Previous/Next Page Turn Buttons
        const turnBtn = e.target.closest('.book-turn-corner[data-turn-tab]');
        if (turnBtn) {
          this.switchTab(turnBtn.dataset.turnTab);
          return;
        }

        // 0b. Toggle Artwork / Pixel Portrait Mode in Grimoire Right Page
        const modeBtn = e.target.closest('.btn-portrait-mode[data-mode]');
        if (modeBtn && !modeBtn.disabled) {
          const nextMode = modeBtn.dataset.mode;
          if (nextMode && nextMode !== this.portraitMode) {
            this.portraitMode = nextMode;
            if (this.soundManager) this.soundManager.play('coin_chime');
            this.render();
          }
          return;
        }
        const clickablePortrait = e.target.closest('.grim-portrait-clickable');
        if (clickablePortrait) {
          this.portraitMode = this.portraitMode === 'pixel' ? 'artwork' : 'pixel';
          if (this.soundManager) this.soundManager.play('coin_chime');
          this.render();
          return;
        }

        // 1. Adopt New Animal from 3 Branches (must own previous tier in same branch + clear required Boss gate!)
        const adoptBtn = e.target.closest('.btn-adopt-animal');
        if (adoptBtn) {
          if (adoptBtn.disabled) return;
          const weaponId = adoptBtn.dataset.weapon;
          const cost = parseInt(adoptBtn.dataset.cost, 10);
          const joined = this.saveData.unlockedWeapons || ['duck'];
          const info = this._getAnimalBranchInfo(weaponId);
          const prereqMet = !info || info.prereqMet;

          if (prereqMet && this.saveData.coins >= cost && !joined.includes(weaponId)) {
            this.saveData.coins -= cost;
            this.saveData.unlockedWeapons.push(weaponId);
            if (!Array.isArray(this.saveData.equipped)) {
              this.saveData.equipped = [...this.saveData.unlockedWeapons];
            } else if (!this.saveData.equipped.includes(weaponId)) {
              this.saveData.equipped.push(weaponId);
            }
            this.saveData.unlockedSlots = this.saveData.equipped.length;

            // Initialize default stat upgrades for the newly joined animal
            const statKeys = ['damage', 'fire_rate', 'max_ammo', 'reload_speed'];
            for (const k of statKeys) {
              const upKey = `${weaponId}_${k}`;
              if (this.saveData.upgrades[upKey] === undefined) {
                this.saveData.upgrades[upKey] = 0;
              }
            }

            this.selectedAnimal = weaponId;
            SaveManager.save(this.saveData);
            if (this.soundManager) this.soundManager.play('feed_complete');
            if (this.onStateChanged) this.onStateChanged();
            this.render();
          }
          return;
        }

        // 2. Select Animal in Master-Detail List
        const selectBtn = e.target.closest('.btn-select-animal');
        if (selectBtn) {
          const animalId = selectBtn.dataset.animal;
          if (animalId) {
            this.selectedAnimal = animalId;
            this.render();
          }
          return;
        }

        // 2b. Select Enemy in Bestiary List
        const selectEnemyBtn = e.target.closest('.btn-select-enemy');
        if (selectEnemyBtn) {
          const enemyId = selectEnemyBtn.dataset.enemy;
          if (enemyId) {
            this.selectedEnemy = enemyId;
            this.render();
          }
          return;
        }

        // 3. Upgrade Animal Stat Button (gated by Limit Break Level Cap)
        const upgradeBtn = e.target.closest('.btn-upgrade-animal-stat');
        if (upgradeBtn) {
          if (upgradeBtn.disabled) return;
          const upgradeKey = upgradeBtn.dataset.stat;
          const statKey = upgradeBtn.dataset.statkey;
          const animalId = upgradeBtn.dataset.animal || (upgradeKey ? upgradeKey.split('_')[0] : 'duck');
          const statDef = statKey ? UpgradesData.animalStats[statKey] : null;
          const curLvl = this.saveData.upgrades[upgradeKey] || 0;
          const cost = statDef ? statDef.costFormula(curLvl, animalId) : parseInt(upgradeBtn.dataset.cost, 10);
          const maxLvl = statDef && Number.isFinite(statDef.maxLevel) ? statDef.maxLevel : Infinity;
          const prog = getAnimalProgressionState(this.saveData, animalId);

          if (!prog.isAtCap && this.saveData.coins >= cost && curLvl < maxLvl) {
            this.saveData.coins -= cost;
            this.saveData.upgrades[upgradeKey] = curLvl + 1;
            SaveManager.save(this.saveData);
            if (this.soundManager) this.soundManager.play('coin_chime');
            if (this.onStateChanged) this.onStateChanged();
            const prevScroll = this.contentArea.scrollTop;
            this.render();
            this.contentArea.scrollTop = prevScroll;
          }
          return;
        }

        // 3a2. Limit Break (spend Star Shards at Level Cap -> +20 Level Cap + 1 SP for a Perk)
        const limitBreakBtn = e.target.closest('.btn-limit-break');
        if (limitBreakBtn) {
          if (limitBreakBtn.disabled) return;
          const animalId = limitBreakBtn.dataset.animal;
          const prog = getAnimalProgressionState(this.saveData, animalId);
          const shards = this.saveData.starShards || 0;
          if (prog.readyToLimitBreak && shards >= prog.nextLimitBreakCost) {
            this.saveData.starShards = shards - prog.nextLimitBreakCost;
            if (!this.saveData.limitBreaks) this.saveData.limitBreaks = {};
            this.saveData.limitBreaks[animalId] = prog.limitBreakTier + 1;
            SaveManager.save(this.saveData);
            if (this.soundManager) this.soundManager.play('reload_complete');
            if (this.onStateChanged) this.onStateChanged();
            const prevScroll = this.contentArea.scrollTop;
            this.render();
            this.contentArea.scrollTop = prevScroll;
          }
          return;
        }

        // 3a3. Rebirth / จุติ (at Lv.100 & Tier 4 -> reset stats & perks, gain permanent Star +35% Power!)
        const rebirthBtn = e.target.closest('.btn-rebirth-animal');
        if (rebirthBtn) {
          if (rebirthBtn.disabled) return;
          const animalId = rebirthBtn.dataset.animal;
          const prog = getAnimalProgressionState(this.saveData, animalId);
          const shards = this.saveData.starShards || 0;
          if (prog.readyToRebirth && shards >= prog.rebirthCost) {
            this.saveData.starShards = shards - prog.rebirthCost;
            this.saveData.upgrades[`${animalId}_damage`] = 0;
            this.saveData.upgrades[`${animalId}_fire_rate`] = 0;
            this.saveData.upgrades[`${animalId}_max_ammo`] = 0;
            this.saveData.upgrades[`${animalId}_reload_speed`] = 0;
            if (!this.saveData.limitBreaks) this.saveData.limitBreaks = {};
            this.saveData.limitBreaks[animalId] = 0;
            if (!this.saveData.perks) this.saveData.perks = {};
            this.saveData.perks[animalId] = [];
            if (!this.saveData.rebirths) this.saveData.rebirths = {};
            this.saveData.rebirths[animalId] = prog.rebirthCount + 1;
            SaveManager.save(this.saveData);
            if (this.soundManager) this.soundManager.play('unicorn_charge_full');
            if (this.onStateChanged) this.onStateChanged();
            const prevScroll = this.contentArea.scrollTop;
            this.render();
            this.contentArea.scrollTop = prevScroll;
          }
          return;
        }

        // 3b. Unlock Guardian Perk using earned Skill Point (1 SP every 15 total upgrade levels)
        const perkBtn = e.target.closest('.btn-unlock-perk');
        if (perkBtn) {
          if (perkBtn.disabled) return;
          const animalId = perkBtn.dataset.animal;
          const perkId = perkBtn.dataset.perk;
          const perkState = getAnimalPerkState(this.saveData, animalId);
          if (perkState.availableSp > 0 && !perkState.unlockedIds.includes(perkId)) {
            if (!this.saveData.perks) this.saveData.perks = {};
            if (!Array.isArray(this.saveData.perks[animalId])) this.saveData.perks[animalId] = [];
            this.saveData.perks[animalId].push(perkId);
            SaveManager.save(this.saveData);
            if (this.soundManager) this.soundManager.play('feed_complete');
            if (this.onStateChanged) this.onStateChanged();
            const prevScroll = this.contentArea.scrollTop;
            this.render();
            this.contentArea.scrollTop = prevScroll;
          }
          return;
        }

        // 3b2. Reset Guardian Perks for gold (refunds all spent SP for that animal)
        const resetPerkBtn = e.target.closest('.btn-reset-perks');
        if (resetPerkBtn) {
          if (resetPerkBtn.disabled) return;
          const animalId = resetPerkBtn.dataset.animal;
          const perkState = getAnimalPerkState(this.saveData, animalId);
          const resetCost = getPerkResetCost(animalId, perkState.unlockedIds.length);
          if (perkState.unlockedIds.length > 0 && this.saveData.coins >= resetCost) {
            this.saveData.coins -= resetCost;
            if (!this.saveData.perks) this.saveData.perks = {};
            this.saveData.perks[animalId] = [];
            SaveManager.save(this.saveData);
            if (this.soundManager) this.soundManager.play('coin_chime');
            if (this.onStateChanged) this.onStateChanged();
            const prevScroll = this.contentArea.scrollTop;
            this.render();
            this.contentArea.scrollTop = prevScroll;
          }
          return;
        }

        // 3b3. Reset Guardian Stat Levels for gold (fee scales with Limit Break tier; refunds 100% stat upgrade coins)
        const resetStatsBtn = e.target.closest('.btn-reset-stats');
        if (resetStatsBtn) {
          if (resetStatsBtn.disabled) return;
          const animalId = resetStatsBtn.dataset.animal;
          const totalLvl = getAnimalTotalLevel(this.saveData.upgrades, animalId);
          const prog = getAnimalProgressionState(this.saveData, animalId);
          const fee = getStatResetCost(prog.limitBreakTier);
          if (totalLvl > 0 && this.saveData.coins >= fee) {
            const refund = getAnimalStatRefund(this.saveData.upgrades, animalId);
            this.saveData.coins = this.saveData.coins - fee + refund;
            for (const sk of ['damage', 'fire_rate', 'max_ammo', 'reload_speed']) {
              this.saveData.upgrades[`${animalId}_${sk}`] = 0;
            }
            SaveManager.save(this.saveData);
            if (this.soundManager) this.soundManager.play('coin_chime');
            if (this.onStateChanged) this.onStateChanged();
            const prevScroll = this.contentArea.scrollTop;
            this.render();
            this.contentArea.scrollTop = prevScroll;
          }
          return;
        }

        // 3c. Unlock Game Speed Multiplier (2x / 3x / 4x after passing Boss Waves 10 / 20 / 30)
        const speedBtn = e.target.closest('.btn-buy-speed');
        if (speedBtn) {
          if (speedBtn.disabled) return;
          const targetLvl = parseInt(speedBtn.dataset.level, 10);
          const tier = SPEED_TIERS.find(t => t.level === targetLvl);
          const curSpeedLvl = this.saveData.speedLevel || 1;
          const highest = this.saveData.highestWave || 1;
          if (tier && curSpeedLvl === tier.level - 1 && highest >= tier.reqHighestWave && this.saveData.coins >= tier.cost) {
            this.saveData.coins -= tier.cost;
            this.saveData.speedLevel = tier.level;
            SaveManager.save(this.saveData);
            if (this.soundManager) this.soundManager.play('feed_complete');
            if (this.onStateChanged) this.onStateChanged();
            const prevScroll = this.contentArea.scrollTop;
            this.render();
            this.contentArea.scrollTop = prevScroll;
          }
          return;
        }

        // 3d. Roll a Crystal Rune using Star Shards (step-scaled cost 3..12, duplicate auto-levels up to Lv.5)
        const rollRuneBtn = e.target.closest('.btn-roll-crystal-rune');
        if (rollRuneBtn) {
          if (rollRuneBtn.disabled) return;
          const unlockedSlots = getUnlockedRuneSlots(this.saveData.highestWave || 1);
          const shards = this.saveData.starShards || 0;
          const rollCost = getRuneRollCost(this.saveData);
          if (unlockedSlots < 1 || shards < rollCost) return;
          if (!this.saveData.crystalRunes) this.saveData.crystalRunes = {};
          const pool = CRYSTAL_RUNES.filter((r) => (this.saveData.crystalRunes[r.id] || 0) < RUNE_MAX_LEVEL);
          if (pool.length === 0) return;

          const picked = pool[Math.floor(Math.random() * pool.length)];
          const prevLvl = this.saveData.crystalRunes[picked.id] || 0;
          const nextLvl = Math.min(RUNE_MAX_LEVEL, prevLvl + 1);
          this.saveData.starShards = shards - rollCost;
          this.saveData.crystalRunes[picked.id] = nextLvl;
          if (!Array.isArray(this.saveData.equippedRunes)) this.saveData.equippedRunes = [];
          if (!this.saveData.equippedRunes.includes(picked.id) && this.saveData.equippedRunes.length < unlockedSlots) {
            this.saveData.equippedRunes.push(picked.id);
          }
          this._lastRuneRollBanner = {
            id: picked.id,
            name: picked.name,
            color: picked.color,
            isNew: prevLvl === 0,
            prevLvl,
            nextLvl
          };
          SaveManager.save(this.saveData);
          if (this.soundManager) this.soundManager.play('unicorn_charge_full');
          if (this.onStateChanged) this.onStateChanged();
          this.render();
          return;
        }

        // 3e. Equip / Unequip a Crystal Rune
        const toggleRuneBtn = e.target.closest('.btn-toggle-rune');
        if (toggleRuneBtn) {
          const runeId = toggleRuneBtn.dataset.rune;
          if (!runeId || !(this.saveData.crystalRunes && this.saveData.crystalRunes[runeId] > 0)) return;
          const unlockedSlots = getUnlockedRuneSlots(this.saveData.highestWave || 1);
          if (!Array.isArray(this.saveData.equippedRunes)) this.saveData.equippedRunes = [];
          const idx = this.saveData.equippedRunes.indexOf(runeId);
          if (idx >= 0) {
            this.saveData.equippedRunes.splice(idx, 1);
          } else if (this.saveData.equippedRunes.length < unlockedSlots) {
            this.saveData.equippedRunes.push(runeId);
          } else if (unlockedSlots > 0) {
            this.saveData.equippedRunes.shift();
            this.saveData.equippedRunes.push(runeId);
          }
          SaveManager.save(this.saveData);
          if (this.soundManager) this.soundManager.play('coin_chime');
          if (this.onStateChanged) this.onStateChanged();
          this.render();
          return;
        }

        // 3. Global Stat Upgrades (Crystal & Aura Defense - Endless progression)
        const globalBtn = e.target.closest('.btn-upgrade-global-stat');
        if (globalBtn) {
          if (globalBtn.disabled) return;
          const statId = globalBtn.dataset.stat;
          const curLvl = this.saveData.upgrades[statId] || 0;
          const statDef = UpgradesData.globalStats[statId];
          if (!statDef) return;
          const cost = statDef.costFormula(curLvl);
          const maxLvl = Number.isFinite(statDef.maxLevel) ? statDef.maxLevel : Infinity;

          if (this.saveData.coins >= cost && curLvl < maxLvl) {
            this.saveData.coins -= cost;
            this.saveData.upgrades[statId] = curLvl + 1;
            SaveManager.save(this.saveData);
            if (this.soundManager) this.soundManager.play('coin_chime');
            if (this.onStateChanged) this.onStateChanged();
            const prevScroll = this.contentArea.scrollTop;
            this.render();
            this.contentArea.scrollTop = prevScroll;
          }
          return;
        }

        // 4. Expand All Drawers
        if (e.target.closest('.btn-expand-all')) {
          const joined = this.saveData.unlockedWeapons || ['duck'];
          joined.forEach(id => this.expandedAnimals.add(id));
          const nextToAdopt = UpgradesData.weaponUnlocks.find(u => !joined.includes(u.weaponId));
          if (nextToAdopt) this.expandedAnimals.add(nextToAdopt.weaponId);
          const prevScroll = this.contentArea.scrollTop;
          this.render();
          this.contentArea.scrollTop = prevScroll;
          return;
        }

        // 5. Collapse All Drawers
        if (e.target.closest('.btn-collapse-all')) {
          this.expandedAnimals.clear();
          const prevScroll = this.contentArea.scrollTop;
          this.render();
          this.contentArea.scrollTop = prevScroll;
          return;
        }

        // 6. Toggle Drawer (by toggle button or clicking the animal header row)
        const toggleBtn = e.target.closest('.btn-toggle-upgrades');
        const headerCard = e.target.closest('.animal-header-clickable');
        if (toggleBtn || headerCard) {
          const animalId = (toggleBtn || headerCard).dataset.animal;
          if (animalId) {
            if (this.expandedAnimals.has(animalId)) {
              this.expandedAnimals.delete(animalId);
            } else {
              this.expandedAnimals.add(animalId);
            }
            const prevScroll = this.contentArea.scrollTop;
            this.render();
            this.contentArea.scrollTop = prevScroll;
          }
          return;
        }
      });
    }
  }

  _stopCrystalPreview() {
    if (this._crystalPreviewRaf) {
      cancelAnimationFrame(this._crystalPreviewRaf);
      this._crystalPreviewRaf = null;
    }
  }

  _startCrystalPreview() {
    this._stopCrystalPreview();
    const canvas = document.getElementById('crystal-preview-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    const scale = 1.32;
    const vW = canvas.width / scale;
    const vH = canvas.height / scale;
    const core = new BaseCore(Math.round(vW / 2), Math.round(vH * 0.56), 500, 0);
    core.visualState = getCrystalVisualState(this.saveData);
    let lastTs = performance.now();

    const tick = (now) => {
      if (!canvas.isConnected || this.activeTab !== 'defense' || (this.modal && this.modal.classList.contains('hidden'))) {
        this._crystalPreviewRaf = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      core.rotation += dt * 0.45;
      core.pulsePhase += dt * 2.5;

      // 16-bit Pixel Art White Marble Sanctuary Temple Backdrop
      const W = canvas.width;
      const H = canvas.height;
      const floorY = 92;

      // Upper sanctuary domed wall (soft sunlit marble gradient)
      const wallGrad = ctx.createLinearGradient(0, 0, 0, floorY);
      wallGrad.addColorStop(0, '#ded6c8');
      wallGrad.addColorStop(0.55, '#ede7dc');
      wallGrad.addColorStop(1, '#f7f3eb');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, W, floorY);

      // Subtle arched sanctuary alcove behind the crystal
      ctx.fillStyle = '#e5ded0';
      ctx.beginPath();
      ctx.arc(W / 2, floorY, 74, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#f4efe6';
      ctx.beginPath();
      ctx.arc(W / 2, floorY, 64, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(200, 155, 84, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(W / 2, floorY, 66, Math.PI, 0);
      ctx.stroke();

      // 4 White Marble Fluted Pillars (2 left, 2 right) with gold capitals
      for (const px of [16, 56, W - 76, W - 36]) {
        // Pillar body
        ctx.fillStyle = '#cfc5b4';
        ctx.fillRect(px, 0, 20, floorY);
        ctx.fillStyle = '#ebe5da';
        ctx.fillRect(px + 2, 0, 14, floorY);
        ctx.fillStyle = '#fbf9f4';
        ctx.fillRect(px + 4, 0, 6, floorY);
        // Subtle vertical marble flute shadow
        ctx.fillStyle = '#d9d0c1';
        ctx.fillRect(px + 12, 0, 2, floorY);
        // Gold temple trim bands (top & base)
        ctx.fillStyle = '#c89b54';
        ctx.fillRect(px - 2, 10, 24, 4);
        ctx.fillRect(px - 2, floorY - 6, 24, 6);
        ctx.fillStyle = '#f3d999';
        ctx.fillRect(px - 2, 10, 24, 2);
        ctx.fillRect(px - 2, floorY - 6, 24, 2);
      }

      // Checkered White Marble Sanctuary Floor
      const tileH = 16;
      const tileW = 24;
      for (let ty = floorY; ty < H; ty += tileH) {
        const row = Math.floor((ty - floorY) / tileH);
        for (let tx = -12; tx < W + 12; tx += tileW) {
          const col = Math.floor((tx + 12) / tileW);
          const isLight = (row + col) % 2 === 0;
          ctx.fillStyle = isLight ? '#f4f0e8' : '#e4ddd0';
          ctx.fillRect(tx, ty, tileW, tileH);
        }
      }
      // Subtle pixel grout lines + gold floor border seam
      ctx.fillStyle = 'rgba(181, 150, 104, 0.32)';
      for (let ty = floorY; ty < H; ty += tileH) {
        ctx.fillRect(0, ty, W, 1);
      }
      ctx.fillStyle = '#c89b54';
      ctx.fillRect(0, floorY - 1, W, 2);

      // Soft warm sanctuary skylight beam slanting onto the crystal
      const beamGrad = ctx.createRadialGradient(W / 2, 46, 10, W / 2, 104, 130);
      beamGrad.addColorStop(0, 'rgba(255, 252, 240, 0.55)');
      beamGrad.addColorStop(0.6, 'rgba(254, 243, 199, 0.14)');
      beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(0, 0, W, H);

      // Subtle floating sunlit sanctuary dust motes
      const motes = [[42, 28], [254, 34], [92, 18], [208, 24], [148, 14], [74, 62], [228, 58]];
      for (let i = 0; i < motes.length; i++) {
        const [mx, my] = motes[i];
        const a = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(now * 0.0028 + i * 1.5));
        const dy = Math.round(Math.sin(now * 0.0018 + i) * 3);
        ctx.fillStyle = `rgba(217, 169, 78, ${a.toFixed(2)})`;
        ctx.fillRect(mx, my + dy, 2, 2);
      }

      // Soft warm edge vignette to frame the marble hall neatly
      const vig = ctx.createRadialGradient(W / 2, H * 0.5, W * 0.32, W / 2, H * 0.5, W * 0.64);
      vig.addColorStop(0, 'rgba(44, 30, 22, 0)');
      vig.addColorStop(1, 'rgba(44, 30, 22, 0.22)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.scale(scale, scale);
      core.drawFloor(ctx, now);
      core.drawCrystal(ctx, now);
      ctx.restore();

      this._crystalPreviewRaf = requestAnimationFrame(tick);
    };

    this._crystalPreviewRaf = requestAnimationFrame(tick);
  }

  show() {
    this.modal.classList.remove('hidden');
    this.render();
  }

  hide() {
    this._stopCrystalPreview();
    this._lastRuneRollBanner = null;
    this.modal.classList.add('hidden');
  }

  render() {
    if (this.coinsDisplay) {
      this.coinsDisplay.textContent = this.saveData.coins.toLocaleString();
    }
    if (this.shardsDisplay) {
      this.shardsDisplay.textContent = (this.saveData.starShards || 0).toLocaleString();
    }

    // Update "ใหม่!" notification badge on Crystal tab when player unlocks W10 Time Magic or W20/W30/W40 Rune slots
    const crystalMilestone = getCrystalMilestoneLevel(this.saveData.highestWave || 1);
    if (this.activeTab === 'defense' && crystalMilestone > (this.saveData.seenRuneTier || 0)) {
      this.saveData.seenRuneTier = crystalMilestone;
      SaveManager.save(this.saveData);
    }
    if (this.defenseTabBadge) {
      const hasNewCrystalMilestone = crystalMilestone > (this.saveData.seenRuneTier || 0);
      this.defenseTabBadge.classList.toggle('hidden', !hasNewCrystalMilestone);
    }

    // Update "ใหม่!" notification badge on Bestiary tab when player discovers new enemies
    if (!Array.isArray(this.saveData.viewedEnemies)) {
      this.saveData.viewedEnemies = [...(this.saveData.seenEnemies || [])];
    }
    const seenList = this.saveData.seenEnemies || [];
    if (this.activeTab === 'bestiary') {
      const firstUnviewed = seenList.find((k) => !this.saveData.viewedEnemies.includes(k));
      if (firstUnviewed && (!seenList.includes(this.selectedEnemy) || this.saveData.viewedEnemies.includes(this.selectedEnemy))) {
        this.selectedEnemy = firstUnviewed;
      }
      if (seenList.includes(this.selectedEnemy) && !this.saveData.viewedEnemies.includes(this.selectedEnemy)) {
        this.saveData.viewedEnemies.push(this.selectedEnemy);
        SaveManager.save(this.saveData);
      }
    }
    if (this.bestiaryTabBadge) {
      const hasNewEnemy = seenList.some((k) => !this.saveData.viewedEnemies.includes(k));
      this.bestiaryTabBadge.classList.toggle('hidden', !hasNewEnemy);
    }

    if (!this.contentArea) return;

    const prevContentScroll = this.contentArea.scrollTop;
    const prevPageBodyScrolls = Array.from(this.contentArea.querySelectorAll('.book-page-body')).map((el) => el.scrollTop);
    const prevBestiaryScroll = document.getElementById('bestiary-sidebar-list')?.scrollTop || 0;
    const prevSquadScroll = document.getElementById('squad-sidebar-list')?.scrollTop || 0;

    if (this.activeTab === 'defense') {
      this._renderGlobalTab('defense');
      this._startCrystalPreview();
    } else if (this.activeTab === 'bestiary') {
      this._stopCrystalPreview();
      this._renderBestiaryTab();
    } else {
      this._stopCrystalPreview();
      this.activeTab = 'squad';
      this._renderSquadAndUpgradesTab();
    }

    this.contentArea.scrollTop = prevContentScroll;
    const nextPageBodies = this.contentArea.querySelectorAll('.book-page-body');
    nextPageBodies.forEach((el, idx) => {
      if (prevPageBodyScrolls[idx]) el.scrollTop = prevPageBodyScrolls[idx];
    });
    const nextBestiaryList = document.getElementById('bestiary-sidebar-list');
    if (nextBestiaryList) nextBestiaryList.scrollTop = prevBestiaryScroll;
    const nextSquadList = document.getElementById('squad-sidebar-list');
    if (nextSquadList) nextSquadList.scrollTop = prevSquadScroll;
  }

  _getAnimalBranchInfo(weaponId) {
    const joined = this.saveData.unlockedWeapons || ['duck'];
    const highestWave = this.saveData.highestWave || 1;
    const branches = UpgradesData.animalBranches || [];
    for (const branch of branches) {
      const tIdx = branch.tiers.findIndex((t) => t.weaponId === weaponId);
      if (tIdx !== -1) {
        const tierItem = branch.tiers[tIdx];
        const prevWeaponId = tIdx > 0 ? branch.tiers[tIdx - 1].weaponId : null;
        const prevOwned = tIdx === 0 || joined.includes(prevWeaponId);
        const reqWave = tierItem.reqWave || 1;
        const bossGateMet = highestWave >= reqWave;
        const prereqMet = prevOwned && bossGateMet;
        return {
          branch,
          tIdx,
          tierItem,
          prevWeaponId,
          prevOwned,
          reqWave,
          reqBossLabel: tierItem.reqBossLabel || null,
          bossGateMet,
          prereqMet
        };
      }
    }
    return null;
  }

  _getShopAnimalOrder() {
    const joined = this.saveData.unlockedWeapons || ['duck'];
    const joinedSet = new Set(joined);
    const allIds = Object.keys(WeaponsData);
    const owned = allIds.filter((id) => joinedSet.has(id));
    const available = [];
    const locked = [];
    for (const id of allIds) {
      if (joinedSet.has(id)) continue;
      const info = this._getAnimalBranchInfo(id);
      if (!info || info.prereqMet) available.push(id);
      else locked.push(id);
    }
    return [...owned, ...available, ...locked];
  }

  _renderSquadAndUpgradesTab() {
    const joined = this.saveData.unlockedWeapons || ['duck'];
    const joinedSet = new Set(joined);
    const branches = UpgradesData.animalBranches || [];
    const highestWave = this.saveData.highestWave || 1;
    // Progressive branch reveal:
    // Before clearing W1: only Duck | Cleared W1 (highest>=2): Branch 1 | Cleared W3 (>=4): Branch 2 | Cleared W5 (>=6): Branch 3
    const branchRevealWave = [2, 4, 6];
    const groupedBranches = [];
    branches.forEach((b, bIdx) => {
      const hasOwnedInBranch = b.animals.some((id) => joinedSet.has(id));
      const revealed = highestWave >= (branchRevealWave[bIdx] || 2) || hasOwnedInBranch;
      if (bIdx === 0) {
        groupedBranches.push({
          id: b.id,
          name: b.name,
          animals: revealed ? ['duck', ...b.animals] : ['duck']
        });
      } else if (revealed) {
        groupedBranches.push({
          id: b.id,
          name: b.name,
          animals: [...b.animals]
        });
      }
    });
    const allAnimals = groupedBranches.flatMap((b) => b.animals);
    if (!allAnimals.includes(this.selectedAnimal)) {
      this.selectedAnimal = allAnimals[0] || 'duck';
    }

    const wId = this.selectedAnimal;
    const wData = WeaponsData[wId] || WeaponsData.duck;
    const isSelectedOwned = joinedSet.has(wId);
    const selectedBranchInfo = this._getAnimalBranchInfo(wId);
    const isSelectedLocked = !isSelectedOwned && selectedBranchInfo && !selectedBranchInfo.prereqMet;
    const statKeys = ['damage', 'fire_rate', 'max_ammo', 'reload_speed'];

    const renderAnimalBtn = (id) => {
      const d = WeaponsData[id];
      if (!d) return '';
      const active = id === wId;
      const isOwned = joinedSet.has(id);
      const info = this._getAnimalBranchInfo(id);
      const prereqMet = isOwned || !info || info.prereqMet;
      const animalIconUrl = this._getAnimalShopIcon(id);

      let badgeHtml = '';
      let displayName = d.shortName;
      let spriteFilter = '';
      let itemOpacity = '1';

      if (isOwned) {
        const totalLvl = getAnimalTotalLevel(this.saveData.upgrades, id);
        const perkState = getAnimalPerkState(this.saveData, id);
        const badgeColor = perkState.availableSp > 0 ? '#9e2a2b' : '#7a4d00';
        const badgeText = perkState.availableSp > 0 ? `Lv.${totalLvl} ★` : `Lv.${totalLvl}`;
        badgeHtml = `<span style="font-family: var(--font-mono); font-size: 10px; color: ${badgeColor}; background: rgba(210, 185, 142, 0.78); border-radius: 999px; padding: 1px 6px; flex-shrink: 0;">${badgeText}</span>`;
      } else if (prereqMet) {
        const cost = info ? info.tierItem.cost : 0;
        const canAfford = this.saveData.coins >= cost;
        badgeHtml = `<span style="font-family: var(--font-mono); font-size: 10px; font-weight: 800; color: ${canAfford ? '#7a4d00' : '#6b4f35'}; background: ${canAfford ? '#e5cf9c' : 'rgba(210, 185, 142, 0.5)'}; border: 1px solid ${canAfford ? '#b58932' : '#c4a674'}; border-radius: 999px; padding: 1px 6px; flex-shrink: 0; display: inline-flex; align-items: center; gap: 3px;">${svgIcon('coin', 11)}${cost.toLocaleString()}</span>`;
      } else {
        displayName = '???';
        spriteFilter = 'filter: brightness(0) opacity(0.72);';
        itemOpacity = '0.72';
        badgeHtml = `<span style="font-size: 10px; color: #7c6042; flex-shrink: 0;">${svgIcon('lock', 11, '#7c6042')}</span>`;
      }

      return `
        <button type="button" class="btn-select-animal ${active ? 'active' : ''}" data-animal="${id}" style="
          display: flex; align-items: center; justify-content: space-between; gap: 7px;
          width: 100%; padding: 8px 9px; border-radius: 9px; cursor: pointer; text-align: left;
          font-family: var(--font-thai); font-size: 13px; font-weight: 800; opacity: ${itemOpacity};
          background: ${active ? '#d5bc8f' : (isOwned ? 'rgba(226, 207, 170, 0.58)' : 'rgba(214, 192, 152, 0.36)')};
          border: 2px solid ${active ? '#9e2a2b' : (isOwned ? '#b59668' : '#c4a674')};
          box-shadow: ${active ? 'inset 1px 1px 0 rgba(255, 250, 235, 0.45), 2px 2px 0 #3c261b' : '2px 2px 0 #3c261b'};
          color: ${active ? '#2c1e16' : '#5c4028'};
        ">
          <span style="display: flex; align-items: center; gap: 8px; min-width: 0; overflow: hidden;">
            <img src="${animalIconUrl}" alt="" style="width: 34px; height: 34px; image-rendering: pixelated; flex-shrink: 0; background: #e4d1aa; border: 1.5px solid #b59668; border-radius: 7px; padding: 1px; ${spriteFilter}" />
            <span style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${displayName}</span>
          </span>
          ${badgeHtml}
        </button>
      `;
    };

    const sidebarHtml = groupedBranches.map((group) => `
      <div style="margin-bottom: 10px;">
        <div style="font-size: 12px; font-weight: 800; color: #7a4d00; margin-bottom: 5px; padding-left: 2px; letter-spacing: 0.2px;">
          ${group.name}
        </div>
        <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px;">
          ${group.animals.map(renderAnimalBtn).join('')}
        </div>
      </div>
    `).join('');

    const perkState = getAnimalPerkState(this.saveData, wId);
    const prog = perkState.progression;
    const playerShards = this.saveData.starShards || 0;

    const statsHtml = statKeys.map(statKey => {
      const statDef = UpgradesData.animalStats[statKey];
      const upgradeKey = `${wId}_${statKey}`;
      const curLvl = this.saveData.upgrades[upgradeKey] || 0;
      const cost = statDef.costFormula(curLvl, wId);
      const canAfford = !prog.isAtCap && this.saveData.coins >= cost;

      const curDisp = getGuardianStatDisplay(wData, statKey, curLvl);
      const nextDisp = getGuardianStatDisplay(wData, statKey, curLvl + 1);

      let currentValText = `${curDisp.text} ➔ <span style="color: #8a5a00;">${nextDisp.text}</span>`;
      const isStacked = (curDisp.text.length + nextDisp.text.length) > 18;

      const actionHtml = `
        <div style="display: flex; align-items: center; gap: 6px; flex-shrink: 0;">
          <span class="item-cost" style="font-size: 11.5px; display: inline-flex; align-items: center; gap: 3px; ${canAfford ? '' : 'color: #8a7054; opacity: 0.65;'}">${prog.isAtCap ? `ตัน Lv.${prog.levelCap}` : `${svgIcon('coin', 12)}${cost.toLocaleString()}`}</span>
          <button class="retro-btn-small btn-upgrade-animal-stat" data-animal="${wId}" data-stat="${upgradeKey}" data-statkey="${statKey}" data-cost="${cost}" ${canAfford ? '' : 'disabled'} style="padding: 3px 8px; font-size: 11.5px;">
            ${canAfford ? `${svgIcon('arrowUp', 11)} อัป` : `${svgIcon('lock', 11)} ${prog.isAtCap ? 'ตัน' : 'อัป'}`}
          </button>
        </div>
      `;

      if (isStacked) {
        return `
          <div class="stat-upgrade-row is-stacked">
            <div style="min-width: 0; text-align: left;">
              <div style="display: flex; align-items: center; gap: 6px;">
                <span class="item-name" style="font-size: 12.5px;">${curDisp.name}</span>
                <span class="item-tier-badge" style="font-size: 10px; padding: 1px 6px; flex-shrink: 0;">Lv.${curLvl}</span>
              </div>
              <div style="font-size: 11.5px; color: #3a2619; font-weight: 700; margin-top: 2px; line-height: 1.35;">${currentValText}</div>
            </div>
            ${actionHtml}
          </div>
        `;
      }

      return `
        <div class="stat-upgrade-row">
          <div style="display: flex; align-items: center; gap: 6px; min-width: 0;">
            <span class="item-name" style="font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${curDisp.name}</span>
            <span class="item-tier-badge" style="font-size: 10px; padding: 1px 6px; flex-shrink: 0;">Lv.${curLvl}</span>
          </div>
          <div style="font-size: 12px; color: #3a2619; font-weight: 700; white-space: nowrap; text-align: center;">${currentValText}</div>
          ${actionHtml}
        </div>
      `;
    }).join('');

    const spProgressText = `ปลดผนึก ${prog.limitBreakTier}/4`;
    const resetCost = getPerkResetCost(wId, perkState.unlockedIds.length);
    const canAffordReset = perkState.unlockedIds.length > 0 && this.saveData.coins >= resetCost;
    const resetBtnHtml = perkState.unlockedIds.length > 0
      ? `<button class="retro-btn-small btn-reset-perks" data-animal="${wId}" ${canAffordReset ? '' : 'disabled'} data-tip-icon="refresh" data-tip-title="รีเซ็ต Perk" data-tip-body="คืนแต้ม Perk ทั้งหมดเพื่อเลือกใหม่ (ใช้ ${resetCost.toLocaleString()} เหรียญ)" style="flex-shrink: 0; white-space: nowrap; font-size: 10.5px; padding: 3px 7px; display: inline-flex; align-items: center; gap: 3px; background: ${canAffordReset ? '#6e1919' : '#dfd0ae'}; border-color: ${canAffordReset ? '#c89b54' : '#c4a674'}; color: ${canAffordReset ? '#fef3c7' : '#78716c'};">
          ${svgIcon("refresh", 10)} รีเซ็ต ${svgIcon('coin', 10)}${resetCost.toLocaleString()}
        </button>`
      : '';

    const perksHtml = perkState.perks.map((perk, pIdx) => {
      const isUnlocked = perkState.unlockedIds.includes(perk.id);
      const canUnlock = !isUnlocked && perkState.availableSp > 0;
      const iconName = `perk_${perk.id}`;
      const alignCls = pIdx === 0 ? 'align-left' : (pIdx === perkState.perks.length - 1 ? 'align-right' : 'align-center');
      const stateCls = isUnlocked ? 'is-unlocked' : (canUnlock ? 'can-unlock' : '');
      const miniBadge = isUnlocked
        ? svgIcon('check', 10, '#7a4d00')
        : (canUnlock ? svgIcon('star', 9, '#fffbeb') : svgIcon('lock', 9, '#7c6042'));

      return `
        <div class="perk-medallion-wrap ${alignCls}">
          <button type="button" class="perk-medallion-btn ${stateCls} ${canUnlock ? 'btn-unlock-perk' : ''}" data-animal="${wId}" data-perk="${perk.id}" aria-label="${perk.name}" style="cursor: ${canUnlock ? 'pointer' : 'default'};">
            ${svgIcon(iconName, 20)}
            <span class="perk-medallion-badge">${miniBadge}</span>
          </button>
          <div class="perk-tooltip-card">
            <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 4px; border-bottom: 1px solid rgba(200, 155, 84, 0.28); padding-bottom: 4px;">
              <span style="font-size: 12.5px; font-weight: 800; color: #f6d88b;">${svgIcon(iconName, 13, '#f6d88b')} ${perk.name}</span>
            </div>
            <div style="font-size: 11.5px; color: #efe2c6; line-height: 1.45;">${perk.desc}</div>
            ${isUnlocked ? '' : `
              <div style="margin-top: 6px; padding-top: 5px; border-top: 1px dashed rgba(200, 155, 84, 0.28); font-size: 11px; font-weight: 700; color: ${canUnlock ? '#fde047' : '#a88c68'};">
                ${canUnlock ? `${svgIcon('sp', 13)} คลิกที่ไอคอนเพื่อปลดล็อก (ใช้ 1)` : `${svgIcon('lock', 11, '#a88c68')} แต้ม Perk ยังไม่พอ`}
              </div>
            `}
          </div>
        </div>
      `;
    }).join('');

    const softEdgeMask = '-webkit-mask-image: radial-gradient(ellipse 50% 50% at 50% 50%, #000 76%, rgba(0,0,0,0.82) 88%, transparent 100%); mask-image: radial-gradient(ellipse 50% 50% at 50% 50%, #000 76%, rgba(0,0,0,0.82) 88%, transparent 100%);';
    const renderPortraitStage = (animalId, data, sizePx) => {
      const artUrl = GuardianArtworks[animalId];
      const hasArt = !!artUrl;
      const showPixel = !hasArt || this.portraitMode === 'pixel';
      const pixelSize = Math.round(sizePx * 0.84);
      const pixelSrc = this._getAnimalShopIcon(animalId);

      const visualHtml = showPixel
        ? `<img src="${pixelSrc}" alt="${data.shortName}" class="${hasArt ? 'grim-portrait-clickable' : ''}" title="${hasArt ? 'คลิกเพื่อสลับเป็นภาพบันทึก' : 'ร่างจริง'}" style="width: ${pixelSize}px; height: ${pixelSize}px; object-fit: contain; display: block; margin: 0 auto; image-rendering: pixelated; filter: drop-shadow(0 5px 10px rgba(44, 30, 22, 0.28));" />`
        : `<img src="${artUrl}" alt="${data.shortName}" class="grim-portrait-clickable" title="คลิกเพื่อสลับเป็นร่างจริง" style="width: ${sizePx}px; height: ${sizePx}px; object-fit: contain; display: block; margin: 0 auto; mix-blend-mode: multiply; ${softEdgeMask}" />`;

      const toggleHtml = hasArt
        ? `
          <div class="grim-portrait-toggle" role="group" aria-label="สลับโหมดภาพ">
            <button type="button" class="btn-portrait-mode ${!showPixel ? 'active' : ''}" data-mode="artwork" title="ดูภาพบันทึกในตำรา">ภาพบันทึก</button>
            <button type="button" class="btn-portrait-mode ${showPixel ? 'active' : ''}" data-mode="pixel" title="ดูร่างจริงในสมรภูมิ">ร่างจริง</button>
          </div>
        `
        : `
          <div class="grim-portrait-toggle" role="group" aria-label="โหมดร่างจริง">
            <button type="button" class="btn-portrait-mode" data-mode="artwork" disabled title="ยังไม่มีภาพบันทึก">ภาพบันทึก</button>
            <button type="button" class="btn-portrait-mode active" data-mode="pixel">ร่างจริง</button>
          </div>
        `;

      return `
        <div class="grim-portrait-stage" style="min-height: ${sizePx}px;">
          ${toggleHtml}
          ${visualHtml}
        </div>
      `;
    };

    let rightPageBodyHtml = '';
    if (isSelectedOwned) {
      const artUrl = GuardianArtworks[wId];
      const hasArt = !!artUrl;
      const showPixel = !hasArt || this.portraitMode === 'pixel';
      const portraitPx = 116;
      const pixelPx = 98;
      const pixelSrc = this._getAnimalShopIcon(wId);
      const compactVisualHtml = showPixel
        ? `<img src="${pixelSrc}" alt="${wData.shortName}" class="${hasArt ? 'grim-portrait-clickable' : ''}" title="${hasArt ? 'คลิกเพื่อสลับเป็นภาพบันทึก' : 'ร่างจริง'}" style="width: ${pixelPx}px; height: ${pixelPx}px; object-fit: contain; display: block; image-rendering: pixelated; filter: drop-shadow(0 4px 8px rgba(44, 30, 22, 0.28));" />`
        : `<img src="${artUrl}" alt="${wData.shortName}" class="grim-portrait-clickable" title="คลิกเพื่อสลับเป็นร่างจริง" style="width: ${portraitPx}px; height: ${portraitPx}px; object-fit: contain; display: block; mix-blend-mode: multiply; ${softEdgeMask}" />`;
      const compactToggleHtml = hasArt
        ? `
          <div style="display: inline-flex; gap: 2px; background: rgba(213, 188, 143, 0.55); border: 1px solid #b59668; border-radius: 999px; padding: 1.5px; flex-shrink: 0;">
            <button type="button" class="btn-portrait-mode ${!showPixel ? 'active' : ''}" data-mode="artwork" style="padding: 2px 7px; font-size: 9.5px;">ภาพบันทึก</button>
            <button type="button" class="btn-portrait-mode ${showPixel ? 'active' : ''}" data-mode="pixel" style="padding: 2px 7px; font-size: 9.5px;">ร่างจริง</button>
          </div>
        `
        : '';

      const rebirthBadgeHtml = prog.rebirthCount > 0
        ? `<span class="item-tier-badge" data-tip-icon="awaken" data-tip-title="พลังตื่นรู้ขั้น ${prog.rebirthCount}" data-tip-body="เพิ่มพลังพื้นฐานถาวร +${Math.round(prog.rebirthCount * REBIRTH_POWER_PER_STAR * 100)}% และเสริมออร่าบนแท่นยืนในสนาม" style="font-size: 10.5px; color: #581c87; background: #ede9fe; border-color: #a855f7; padding: 1px 7px; display: inline-flex; align-items: center; gap: 3px; cursor: help;">${svgIcon('awaken', 12)} ตื่นรู้ ${prog.rebirthCount} (+${Math.round(prog.rebirthCount * REBIRTH_POWER_PER_STAR * 100)}%)</span>`
        : '';

      const canDoLB = prog.readyToLimitBreak && playerShards >= prog.nextLimitBreakCost;
      const canDoRebirth = prog.readyToRebirth && playerShards >= prog.rebirthCost;
      const lbLvlOk = prog.totalLvl >= prog.levelCap;
      const lbShardOk = playerShards >= prog.nextLimitBreakCost;
      const rbLvlOk = prog.totalLvl >= prog.rebirthReqLvl;
      const rbShardOk = playerShards >= prog.rebirthCost;

      const showAscensionRow = prog.totalLvl >= SP_LEVEL_STEP || prog.limitBreakTier > 0 || prog.rebirthCount > 0;
      const showPerksSection = prog.limitBreakTier > 0 || perkState.unlockedIds.length > 0;

      const ascensionRowHtml = !showAscensionRow
        ? ''
        : (prog.canLimitBreakMore
        ? `
          <div class="stat-upgrade-row" style="background: ${canDoLB ? 'rgba(14, 116, 144, 0.14)' : 'rgba(92, 64, 40, 0.08)'}; border-color: ${canDoLB ? '#0891b2' : 'rgba(92, 64, 40, 0.25)'};">
            <div style="display: flex; align-items: center; gap: 6px; min-width: 0;">
              <span class="item-name" data-tip-icon="starShard" data-tip-title="ปลดผนึกเลเวล" data-tip-body="เมื่ออัปเวลรวมครบเพดาน ใช้ผลึกดาวเพื่อขยายเพดานอีก +20 เลเวล (ขั้น 4 ปลดไม่จำกัด) พร้อมรับแต้ม Perk +1" style="font-size: 12.5px; color: #164e63; white-space: nowrap; cursor: help;">ปลดผนึก</span>
              <span class="item-tier-badge" style="font-size: 10px; padding: 1px 6px; flex-shrink: 0;">${prog.limitBreakTier}/4</span>
            </div>
            <div style="font-size: 11.5px; color: #3a2619; font-weight: 700; text-align: center; display: inline-flex; align-items: center; justify-content: center; gap: 4px; flex-wrap: wrap;">
              <span>Lv.${prog.levelCap} ➔ <span style="color: #0e7490;">${prog.nextLevelCap === 100 ? '∞' : `Lv.${prog.nextLevelCap}`}</span></span>
              <span style="opacity: 0.4;">·</span>
              <span style="display: inline-flex; align-items: center; gap: 2px; color: #6d28d9;">+1 ${svgIcon('sp', 12)}</span>
            </div>
            <div style="display: flex; align-items: center; gap: 6px; flex-shrink: 0;">
              <div style="display: flex; flex-direction: column; align-items: flex-end; line-height: 1.2; font-size: 10.5px; font-weight: 700;">
                <span style="color: ${lbLvlOk ? '#15803d' : '#7c2d12'};">Lv.${prog.totalLvl}/${prog.levelCap}</span>
                <span style="color: ${lbShardOk ? '#0e7490' : '#7c2d12'}; display: inline-flex; align-items: center; gap: 2px;">${svgIcon('starShard', 11)}${prog.nextLimitBreakCost}</span>
              </div>
              <button type="button" class="retro-btn-small btn-limit-break" data-animal="${wId}" ${canDoLB ? '' : 'disabled'} style="padding: 3px 8px; font-size: 11.5px; background: ${canDoLB ? '#0e7490' : '#dfd0ae'}; border-color: ${canDoLB ? '#67e8f9' : '#c4a674'}; color: ${canDoLB ? '#ecfeff' : '#78716c'};">
                ${canDoLB ? 'ปลดผนึก' : `${svgIcon('lock', 10)} ปลด`}
              </button>
            </div>
          </div>
        `
        : `
          <div class="stat-upgrade-row" style="background: ${canDoRebirth ? 'rgba(126, 34, 206, 0.14)' : 'rgba(92, 64, 40, 0.08)'}; border-color: ${canDoRebirth ? '#9333ea' : 'rgba(92, 64, 40, 0.25)'};">
            <div style="display: flex; align-items: center; gap: 5px; min-width: 0;">
              <span class="item-name" data-tip-icon="awaken" data-tip-title="ตื่นรู้ (Awaken)" data-tip-body="เมื่อปลดผนึกครบ 4 ขั้นและเวลรวมถึง 100+ ใช้ผลึกดาวเพื่อรีเซ็ตเลเวลและ Perk กลับ Lv.0 แลกกับบัฟพลังถาวร +35% ต่อขั้น" style="font-size: 12.5px; color: #581c87; display: inline-flex; align-items: center; gap: 3px; white-space: nowrap; cursor: help;">${svgIcon('awaken', 13)} ตื่นรู้</span>
              <span class="item-tier-badge" style="font-size: 10px; padding: 1px 6px; flex-shrink: 0; color: #581c87; background: #ede9fe; border-color: #a855f7;">ขั้น ${prog.rebirthCount}</span>
            </div>
            <div style="font-size: 11px; color: #3a2619; font-weight: 700; text-align: center; line-height: 1.25;">
              <div>พลัง +${Math.round(prog.rebirthCount * REBIRTH_POWER_PER_STAR * 100)}% ➔ <span style="color: #7e22ce;">+${Math.round((prog.rebirthCount + 1) * REBIRTH_POWER_PER_STAR * 100)}%</span></div>
              <div style="font-size: 9.5px; color: #6b4f35; font-weight: 600;">รีเซ็ตเวล & Perk</div>
            </div>
            <div style="display: flex; align-items: center; gap: 6px; flex-shrink: 0;">
              <div style="display: flex; flex-direction: column; align-items: flex-end; line-height: 1.2; font-size: 10.5px; font-weight: 700;">
                <span style="color: ${rbLvlOk ? '#15803d' : '#7c2d12'};">Lv.${prog.totalLvl}/${prog.rebirthReqLvl}+</span>
                <span style="color: ${rbShardOk ? '#0e7490' : '#7c2d12'}; display: inline-flex; align-items: center; gap: 2px;">${svgIcon('starShard', 11)}${prog.rebirthCost}</span>
              </div>
              <button type="button" class="retro-btn-small btn-rebirth-animal" data-animal="${wId}" ${canDoRebirth ? '' : 'disabled'} style="padding: 3px 8px; font-size: 11.5px; display: inline-flex; align-items: center; gap: 3px; background: ${canDoRebirth ? '#7e22ce' : '#dfd0ae'}; border-color: ${canDoRebirth ? '#e879f9' : '#c4a674'}; color: ${canDoRebirth ? '#faf5ff' : '#78716c'};">
                ${canDoRebirth ? `${svgIcon('awaken', 11)} ตื่นรู้` : `${svgIcon('lock', 10)} ตื่นรู้`}
              </button>
            </div>
          </div>
        `);

      const perksSectionHtml = showPerksSection
        ? `
        <div style="margin-top: 7px; padding-top: 6px; border-top: 1.5px dashed rgba(92, 64, 40, 0.28); display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: nowrap;">
          <div style="display: flex; align-items: center; gap: 8px; min-width: 0;">
            <div style="text-align: left; cursor: help; flex-shrink: 0;" data-tip-icon="sp" data-tip-title="แต้มปลดล็อก Perk" data-tip-body="ได้รับ +1 แต้มทุกครั้งที่ปลดผนึกเลเวล ใช้คลิกที่เหรียญ Perk ด้านขวาเพื่อปลดล็อกความสามารถพิเศษ">
              <div style="font-size: 12px; font-weight: 800; color: #8a5a00;">Perks</div>
              <div style="font-size: 10px; color: ${perkState.availableSp > 0 ? '#9e2a2b' : '#6b4f35'}; font-weight: 700; display: inline-flex; align-items: center; gap: 3px; white-space: nowrap;">${svgIcon('sp', 12)} ${perkState.availableSp} · ${spProgressText}</div>
            </div>
            <div class="perk-medallion-bar" style="gap: 6px;">
              ${perksHtml}
            </div>
          </div>
          ${resetBtnHtml}
        </div>
        `
        : '';

      const lvlBadgeText = prog.canLimitBreakMore ? `Lv.${perkState.totalLvl}/${prog.levelCap}` : `รวม Lv.${perkState.totalLvl}`;
      const statResetFee = getStatResetCost(prog.limitBreakTier);
      const statRefundCoins = perkState.totalLvl > 0 ? getAnimalStatRefund(this.saveData.upgrades, wId) : 0;
      const canAffordStatReset = this.saveData.coins >= statResetFee;
      const statResetBtnHtml = perkState.totalLvl > 0
        ? `<button type="button" class="retro-btn-small btn-reset-stats" data-animal="${wId}" ${canAffordStatReset ? '' : 'disabled'} data-tip-icon="refresh" data-tip-title="รีเซ็ตสเตตัส (${prog.limitBreakTier > 0 ? `ปลดลิมิตขั้น ${prog.limitBreakTier}` : 'ขั้นเริ่มต้น'})" data-tip-body="รีเซ็ตสเตตัสทั้ง 4 ช่องกลับเป็น Lv.0 และคืนเหรียญอัปเกรด ${statRefundCoins.toLocaleString()} เหรียญ (ค่าธรรมเนียม ${statResetFee.toLocaleString()} เหรียญ • คง Limit Break / Perk / จุติ ไว้ครบ)" style="flex-shrink: 0; white-space: nowrap; font-size: 10px; padding: 1px 7px; display: inline-flex; align-items: center; gap: 3px; background: ${canAffordStatReset ? '#6e1919' : '#dfd0ae'}; border-color: ${canAffordStatReset ? '#c89b54' : '#c4a674'}; color: ${canAffordStatReset ? '#fef3c7' : '#78716c'};">
            ${svgIcon('refresh', 10, canAffordStatReset ? '#fef3c7' : '#78716c')} รีเซ็ต ${svgIcon('coin', 10, canAffordStatReset ? '#fcd34d' : '#78716c')}${statResetFee.toLocaleString()}
          </button>`
        : '';

      rightPageBodyHtml = `
        <div style="display: flex; align-items: center; gap: 12px; text-align: left; padding-bottom: 8px; margin-bottom: 8px; border-bottom: 1.5px solid rgba(92, 64, 40, 0.24);">
          <div style="width: 116px; height: 116px; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
            ${compactVisualHtml}
          </div>
          <div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px;">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap;">
              <span style="font-size: 16px; font-weight: 900; color: #2c1e16; line-height: 1.2;">${wData.name}</span>
              ${compactToggleHtml}
            </div>
            <div style="display: flex; align-items: center; gap: 5px; flex-wrap: wrap;">
              <span class="item-tier-badge" style="font-size: 10.5px; color: #7a4d00; background: #e5cf9c; border-color: #b58932; padding: 1px 7px;">${lvlBadgeText}</span>
              ${statResetBtnHtml}
              ${rebirthBadgeHtml}
              ${(wData.inputType === 'buff' || wData.inputType === 'debuff')
                ? `<span class="item-tier-badge" style="font-size: 10px; color: ${wData.inputType === 'buff' ? '#854d0e' : '#5b21b6'}; background: ${wData.inputType === 'buff' ? 'rgba(250, 204, 21, 0.20)' : 'rgba(139, 92, 246, 0.16)'}; border-color: ${wData.inputType === 'buff' ? 'rgba(180, 130, 20, 0.5)' : 'rgba(124, 58, 237, 0.45)'}; padding: 1px 7px; display: inline-flex; align-items: center; gap: 3px;">${wData.inputType === 'buff' ? `${svgIcon('star', 10, '#a16207')} สายซัพพอร์ตทั้งทีม` : `${svgIcon('orb', 10, '#6d28d9')} สายคำสาปทั้งฉาก`}</span>`
                : `<span class="item-tier-badge" data-tip-icon="shield" data-tip-title="ค่าเจาะเกราะ ${Math.round((wData.armorPen || 0) * 100)}%" data-tip-body="มองข้ามเกราะกายภาพของศัตรู ${Math.round((wData.armorPen || 0) * 100)}% ทุกครั้งที่โจมตี" style="font-size: 10px; color: #78350f; background: rgba(217, 119, 6, 0.14); border-color: rgba(180, 83, 9, 0.45); padding: 1px 6px; display: inline-flex; align-items: center; gap: 3px; cursor: help;">${svgIcon('shield', 10, '#92400e')} เจาะเกราะ ${Math.round((wData.armorPen || 0) * 100)}%</span>
              <span class="item-tier-badge" data-tip-icon="orb" data-tip-title="พลังทำลายบาเรีย ${Math.round((wData.shieldMult || 1) * 100)}%" data-tip-body="ตัวคูณความเสียหายเมื่อโจมตีใส่ม่านบาเรียเวทมนตร์ของศัตรูและบอส" style="font-size: 10px; color: #5b21b6; background: rgba(139, 92, 246, 0.14); border-color: rgba(124, 58, 237, 0.45); padding: 1px 6px; display: inline-flex; align-items: center; gap: 3px; cursor: help;">${svgIcon('orb', 10, '#6d28d9')} บาเรีย ${Math.round((wData.shieldMult || 1) * 100)}%</span>`
              }
            </div>
            <div style="font-size: 11px; color: #5c4028; line-height: 1.38;">
              ${getGuardianDynamicDesc(wData, this.saveData.upgrades)}
            </div>
          </div>
        </div>
        <div style="display: flex; flex-direction: column; gap: 4px;">
          ${statsHtml}
          ${ascensionRowHtml}
        </div>
        ${perksSectionHtml}
      `;
    } else if (isSelectedLocked) {
      const branchName = selectedBranchInfo ? selectedBranchInfo.branch.name : 'ผู้พิทักษ์แห่งวิหาร';
      const isSealed = selectedBranchInfo && !selectedBranchInfo.bossGateMet;
      const nextUnlockTier = selectedBranchInfo
        ? selectedBranchInfo.branch.tiers.find((t) => !joinedSet.has(t.weaponId))
        : null;
      const nextUnlockId = nextUnlockTier ? nextUnlockTier.weaponId : null;
      const nextUnlockName = nextUnlockId ? (WeaponsData[nextUnlockId]?.shortName || nextUnlockId) : '';

      const lockMessageHtml = isSealed
        ? `
          ${svgIcon('lock', 12, '#9e2a2b')} ยังไม่ปลดผนึก<br>
          ลุยศึกต่อไปให้ไกลขึ้นเพื่อคลายผนึกผู้พิทักษ์ตนนี้
        `
        : `
          ${svgIcon('lock', 12, '#9e2a2b')} ยังไม่สามารถรับเลี้ยงได้<br>
          ต้องรับเลี้ยง <strong style="color: #9e2a2b;">${nextUnlockName}</strong> ในสายเดียวกันก่อน
        `;

      rightPageBodyHtml = `
        <div style="font-size: 14px; font-weight: 800; color: #6b4f35; border-bottom: 1.5px solid rgba(92, 64, 40, 0.28); padding-bottom: 6px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center;">
          <span>${svgIcon('lock', 14, '#6b4f35')} ผู้พิทักษ์ปริศนา</span>
          <span style="font-size: 11px; color: #7a4d00; font-weight: 700;">${branchName}</span>
        </div>
        <div style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 16px 12px; gap: 12px;">
          <div style="width: 104px; height: 104px; background: #e4d1aa; border: 2px dashed #b59668; border-radius: 14px; display: flex; align-items: center; justify-content: center; box-shadow: inset 0 2px 8px rgba(44, 30, 22, 0.22);">
            <img src="${this._getAnimalShopIcon(wId)}" alt="???" style="width: 84px; height: 84px; image-rendering: pixelated; filter: brightness(0) opacity(0.75);" />
          </div>
          <div style="font-size: 20px; font-weight: 900; color: #6b4f35; letter-spacing: 2px;">???</div>
          <div style="font-size: 12.5px; color: #6b4f35; line-height: 1.55; max-width: 320px;">
            ${lockMessageHtml}
          </div>
          ${(!isSealed && nextUnlockId) ? `
            <button type="button" class="retro-btn-small btn-select-animal" data-animal="${nextUnlockId}" style="margin-top: 4px; padding: 6px 14px;">
              ไปดู ${nextUnlockName} ›
            </button>
          ` : ''}
        </div>
      `;
    } else {
      const branchName = selectedBranchInfo ? selectedBranchInfo.branch.name : 'ผู้พิทักษ์แห่งวิหาร';
      const cost = selectedBranchInfo ? selectedBranchInfo.tierItem.cost : 0;
      const canAfford = this.saveData.coins >= cost;

      const adoptPortraitHtml = renderPortraitStage(wId, wData, 224);

      rightPageBodyHtml = `
        <div style="font-size: 14px; font-weight: 800; color: #9e2a2b; border-bottom: 1.5px solid rgba(92, 64, 40, 0.28); padding-bottom: 6px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center;">
          <span>${svgIcon('paw', 14, '#9e2a2b')} รับเลี้ยงผู้พิทักษ์ใหม่</span>
          <span style="font-size: 11px; color: #7a4d00; font-weight: 700;">${branchName}</span>
        </div>
        <div style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 8px 14px; gap: 12px;">
          ${adoptPortraitHtml}
          <div>
            <div style="font-size: 18px; font-weight: 900; color: #2c1e16;">${wData.name}</div>
            <div style="font-size: 13px; color: #5c4028; margin-top: 6px; line-height: 1.55; max-width: 340px;">
              ${wData.desc}
            </div>
          </div>
          <div style="width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 10px; background: #e5cf9c; border: 1.5px solid #b58932; border-radius: 10px; padding: 10px 14px; margin-top: 4px;">
            <div style="text-align: left;">
              <div style="font-size: 11.5px; color: #6b4f35; font-weight: 600;">ค่าธรรมเนียมรับเลี้ยงเข้าทีม</div>
              <div style="font-size: 16px; font-weight: 900; color: ${canAfford ? '#704300' : '#8a7054'}; font-family: var(--font-mono);">${svgIcon('coin', 14, '#8a5a00')} ${cost.toLocaleString()} เหรียญ</div>
            </div>
            <button type="button" class="retro-btn neon-btn-gold btn-adopt-animal" data-weapon="${wId}" data-cost="${cost}" ${canAfford ? '' : 'disabled'} style="padding: 8px 18px; font-size: 13.5px;">
              ${canAfford ? `${svgIcon('paw', 14)} รับเลี้ยงเข้าทีม` : `${svgIcon('lock', 13)} เหรียญไม่พอ`}
            </button>
          </div>
        </div>
      `;
    }

    this.contentArea.innerHTML = `
      <div class="book-spread">
        <div class="book-page-left">
          <div class="book-page-body">
            <div style="font-size: 14px; font-weight: 800; color: #9e2a2b; border-bottom: 1.5px solid rgba(92, 64, 40, 0.28); padding-bottom: 6px; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center;">
              <span>${svgIcon('book', 14, '#9e2a2b')} สารบัญผู้พิทักษ์</span>
              <span style="font-size: 11.5px; color: #6b4f35; font-weight: 700;">ร่วมทีม ${joined.length} / ${allAnimals.length} ตัว</span>
            </div>
            <div id="squad-sidebar-list">
              ${sidebarHtml}
            </div>
          </div>
          ${this._renderPageFooter('left')}
        </div>

        <div class="book-page-right">
          <div class="book-page-body">
            ${rightPageBodyHtml}
          </div>
          ${this._renderPageFooter('right')}
        </div>
      </div>
    `;
  }

  _ensureBestiaryTooltipStyle() {
    if (document.getElementById('bestiary-info-style')) return;
    const style = document.createElement('style');
    style.id = 'bestiary-info-style';
    style.textContent = `
      .bestiary-info-badge {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 15px;
        height: 15px;
        margin-left: 4px;
        font-size: 10px;
        font-weight: 700;
        border-radius: 50%;
        background: rgba(148, 163, 184, 0.2);
        border: 1px solid rgba(148, 163, 184, 0.55);
        color: #5c4028;
        cursor: help;
        vertical-align: middle;
      }
      .bestiary-info-tip {
        opacity: 0;
        pointer-events: none;
        position: absolute;
        bottom: calc(100% + 6px);
        left: 0;
        width: max-content;
        max-width: 290px;
        background: #2a1d17;
        border: 2px solid #c89b54;
        border-radius: 8px;
        padding: 7px 9px;
        color: #f6e7c8;
        font-size: 11px;
        font-weight: 400;
        line-height: 1.5;
        z-index: 60;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.55);
        white-space: normal;
        text-align: left;
        transition: opacity 0.12s ease;
      }
      .bestiary-info-badge:hover .bestiary-info-tip {
        opacity: 1;
      }
    `;
    document.head.appendChild(style);
  }

  _getAnimalShopIcon(weaponKey) {
    if (CustomPixelSprites && CustomPixelSprites[weaponKey]) {
      return CustomPixelSprites[weaponKey];
    }
    if (this._animalIconCache.has(weaponKey)) {
      return this._animalIconCache.get(weaponKey);
    }
    const raw = document.createElement('canvas');
    raw.width = 64;
    raw.height = 64;
    const rctx = raw.getContext('2d');
    rctx.imageSmoothingEnabled = false;
    rctx.save();
    rctx.translate(32, 32);
    paintAnimalSprite(rctx, weaponKey, 0.25);
    rctx.restore();

    // Auto-center the visible pixel bounding box cleanly inside 64x64 (integer shift, zero blur)
    const img = rctx.getImageData(0, 0, 64, 64).data;
    let minX = 64, minY = 64, maxX = -1, maxY = -1;
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        if (img[(y * 64 + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    if (maxX >= minX && maxY >= minY) {
      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      const dx = Math.round((64 - bw) / 2);
      const dy = Math.round((64 - bh) / 2);
      ctx.drawImage(raw, minX, minY, bw, bh, dx, dy, bw, bh);
    } else {
      ctx.drawImage(raw, 0, 0);
    }
    const url = c.toDataURL();
    this._animalIconCache.set(weaponKey, url);
    return url;
  }

  _getEnemyBestiaryIcon(typeKey, isSilhouette) {
    const cacheKey = `${typeKey}:${isSilhouette ? 'sil' : 'full'}`;
    if (this._bestiaryIconCache.has(cacheKey)) {
      return this._bestiaryIconCache.get(cacheKey);
    }
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      ctx.save();
      ctx.translate(32, 32);
      paintEnemySprite(ctx, typeKey, 0.25, 1);
      ctx.restore();
      if (isSilhouette) {
        ctx.globalCompositeOperation = 'source-in';
        ctx.fillStyle = '#070910';
        ctx.fillRect(0, 0, 64, 64);
      }
    }
    const url = c.toDataURL();
    this._bestiaryIconCache.set(cacheKey, url);
    return url;
  }

  _renderBestiaryTab() {
    const allKeys = Object.keys(EnemiesData);
    const seenSet = new Set(this.saveData.seenEnemies || []);
    if (!allKeys.includes(this.selectedEnemy)) {
      this.selectedEnemy = allKeys[0] || 'goblin_swarm';
    }

    const unlockWaves = BalanceConfig.waveSpawning?.unlockWaves || {};
    const getWaveLabel = (key, def) => {
      if (key === 'goblin_swarm') return 'เวฟ 1+';
      if (key === 'orc_warlord') return 'บอสเวฟ 10';
      if (key === 'crimson_dragon') return 'บอสเวฟ 20';
      if (key === 'demon_lord') return 'บอสเวฟ 30+';
      if (key === 'astral_sovereign') return 'บอสเวฟ 40+';
      if (unlockWaves[key]) return `เวฟ ${unlockWaves[key]}+`;
      return def.isBoss ? 'บอส' : 'สมรภูมิ';
    };

    const sidebarHtml = allKeys.map((key) => {
      const def = EnemiesData[key];
      const seen = seenSet.has(key);
      const isNewEnemy = seen && !(this.saveData.viewedEnemies || []).includes(key);
      const active = key === this.selectedEnemy;
      const iconUrl = this._getEnemyBestiaryIcon(key, !seen);
      return `
        <button type="button" class="btn-select-enemy ${active ? 'active' : ''}" data-enemy="${key}" style="
          display: flex; align-items: center; gap: 8px;
          width: 100%; padding: 7px 8px; border-radius: 9px; cursor: pointer; text-align: left;
          font-family: var(--font-thai); font-size: 12.5px; font-weight: 800;
          background: ${active ? '#d5bc8f' : 'rgba(226, 207, 170, 0.56)'};
          border: 2px solid ${active ? '#9e2a2b' : (isNewEnemy ? '#c89b54' : '#b59668')};
          box-shadow: ${active ? 'inset 1px 1px 0 rgba(255, 250, 235, 0.45), 2px 2px 0 #3c261b' : '2px 2px 0 #3c261b'};
          color: ${seen ? (active ? '#2c1e16' : '#5c4028') : '#8a7054'};
        ">
          <img src="${iconUrl}" alt="" style="width: 32px; height: 32px; image-rendering: pixelated; flex-shrink: 0; background: #e4d1aa; border: 1.5px solid #b59668; border-radius: 7px; padding: 1px;" />
          <span style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1;">
            ${seen ? def.name : '??? (ยังไม่พบ)'}
          </span>
          ${isNewEnemy ? `<span class="tab-new-badge" style="font-size: 9px; padding: 1px 5px; margin-left: 0; flex-shrink: 0;">ใหม่</span>` : (def.isBoss ? `<span style="font-size: 10px; color: ${seen ? '#9e2a2b' : '#8a7054'}; border: 1px solid currentColor; padding: 0 4px; flex-shrink: 0;">BOSS</span>` : '')}
        </button>
      `;
    }).join('');

    const selKey = this.selectedEnemy;
    const selDef = EnemiesData[selKey];
    const isSeen = seenSet.has(selKey);
    const bigIconUrl = this._getEnemyBestiaryIcon(selKey, !isSeen);

    let detailHtml = '';
    if (isSeen) {
      this._ensureBestiaryTooltipStyle();
      const traits = [];
      if (selDef.evasion > 0) traits.push('หลบหลีกการโจมตี');
      if (selDef.healRadius > 0) traits.push('ฟื้นฟูพลังพวกพ้อง');
      if (selDef.empLockDuration > 0) traits.push('สาปผนึกผู้พิทักษ์');
      if (selDef.spawnInterval > 0) traits.push('ปล่อยฝูงสมุนกลางอากาศ');
      if (selDef.splitCount > 0) traits.push('แตกตัวเมื่อถูกกำจัด');
      if (selKey === 'kamikaze_slime') traits.push('ระเบิดพลีชีพ');
      if (selDef.attackRange > 0) traits.push('โจมตีระยะไกล');
      if (selDef.throwRange > 0) {
        const throwLabels = {
          spiked_club: 'เขวี้ยงกระบองหนาม',
          dragon_fireball: 'พ่นลูกไฟเพลิง',
          demon_meteor: 'ยิงอุกกาบาตคำสาป',
          astral_orb: 'ยิงลูกแก้วมิติ'
        };
        traits.push(throwLabels[selDef.projectileKind] || 'โจมตีระยะไกล');
      }
      if (selDef.stunSlotDuration > 0) traits.push('ทำให้ผู้พิทักษ์มึนงง');
      if (selDef.blinkCooldown > 0) traits.push('วาร์ปหลบหลีก');
      if (selDef.chillDuration > 0) traits.push('ลดความเร็วผู้พิทักษ์');
      if (selKey === 'demon_lord' || selKey === 'astral_sovereign') traits.push('เปิดประตูเรียกสมุน');
      if (selDef.isBoss) traits.push('บอสประจำเวฟ');

      const enemyArtUrl = EnemyArtworks ? EnemyArtworks[selKey] : null;
      const hasEnemyArt = !!enemyArtUrl;
      const showEnemyPixel = !hasEnemyArt || this.portraitMode === 'pixel';
      const softEdgeMask = '-webkit-mask-image: radial-gradient(ellipse 50% 50% at 50% 50%, #000 76%, rgba(0,0,0,0.82) 88%, transparent 100%); mask-image: radial-gradient(ellipse 50% 50% at 50% 50%, #000 76%, rgba(0,0,0,0.82) 88%, transparent 100%);';

      const portraitHtml = hasEnemyArt
        ? `
          <div style="display: flex; flex-direction: column; align-items: center; gap: 6px; flex-shrink: 0;">
            <div style="width: 126px; height: 126px; display: flex; align-items: center; justify-content: center;">
              ${showEnemyPixel
                ? `<img src="${bigIconUrl}" alt="${selDef.name}" class="grim-portrait-clickable" title="คลิกเพื่อสลับเป็นภาพบันทึก" style="width: 108px; height: 108px; object-fit: contain; image-rendering: pixelated; filter: drop-shadow(0 4px 8px rgba(44, 30, 22, 0.35));" />`
                : `<img src="${enemyArtUrl}" alt="${selDef.name}" class="grim-portrait-clickable" title="คลิกเพื่อสลับเป็นร่างจริง" style="width: 126px; height: 126px; object-fit: contain; mix-blend-mode: multiply; ${softEdgeMask}" />`
              }
            </div>
            <div class="grim-portrait-toggle" role="group" aria-label="สลับโหมดภาพศัตรู" style="position: static; transform: none;">
              <button type="button" class="btn-portrait-mode ${!showEnemyPixel ? 'active' : ''}" data-mode="artwork" title="ดูภาพบันทึกในตำรา">ภาพบันทึก</button>
              <button type="button" class="btn-portrait-mode ${showEnemyPixel ? 'active' : ''}" data-mode="pixel" title="ดูร่างจริงในสมรภูมิ">ร่างจริง</button>
            </div>
          </div>
        `
        : `
          <div style="width: 96px; height: 96px; background: #e4d1aa; border: 2px solid #b59668; border-radius: 10px; box-shadow: inset 0 2px 6px rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
            <img src="${bigIconUrl}" alt="${selDef.name}" style="width: 88px; height: 88px; image-rendering: pixelated;" />
          </div>
        `;

      detailHtml = `
        <div style="display: flex; gap: 16px; align-items: center; border-bottom: 2px solid #d5bc8f; padding-bottom: 12px; margin-bottom: 12px;">
          ${portraitHtml}
          <div style="flex: 1;">
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
              <span style="font-size: 18px; font-weight: 700; color: ${selDef.isBoss ? '#9e2a2b' : '#2c1e16'};">${selDef.name}</span>
              <span class="item-tier-badge">${getWaveLabel(selKey, selDef)}</span>
            </div>
            <div style="font-size: 13px; color: #5c4028; margin-top: 6px; line-height: 1.45;">${selDef.desc}</div>
            ${traits.length > 0 ? `<div style="margin-top: 8px; display: flex; gap: 6px; flex-wrap: wrap;">
              ${traits.map(t => `<span style="font-size: 11.5px; font-weight: 700; background: rgba(158, 42, 43, 0.13); border: 1.5px solid #9e2a2b; border-radius: 999px; color: #7f1d1d; padding: 2px 9px;">✦ ${t}</span>`).join('')}
            </div>` : ''}
          </div>
        </div>
        <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px;">
          <div class="shop-item-card" style="background: rgba(220, 198, 158, 0.58); border-color: #c4a674; border-radius: 10px; padding: 8px 11px;">
            <span style="font-size: 12px; color: #6b4f35; white-space: nowrap;">${svgIcon("heart", 13, "#9e2a2b")} เลือดพื้นฐาน</span>
            <span style="font-size: 14px; font-weight: 700; color: #7a4d00; white-space: nowrap;">${(selDef.hp || 0).toLocaleString()}</span>
          </div>
          <div class="shop-item-card" style="background: rgba(220, 198, 158, 0.58); border-color: #c4a674; border-radius: 10px; padding: 8px 11px;">
            <span style="font-size: 12px; color: #6b4f35; white-space: nowrap;">${svgIcon("bolt", 13, "#1d4e89")} ความเร็วเดิน</span>
            <span style="font-size: 14px; font-weight: 700; color: #9e2a2b; white-space: nowrap;">${(selDef.speed || 0).toLocaleString()}</span>
          </div>
          <div class="shop-item-card" style="background: rgba(220, 198, 158, 0.58); border-color: #c4a674; border-radius: 10px; padding: 8px 11px;">
            <span style="font-size: 12px; color: #6b4f35; white-space: nowrap;">${svgIcon("sword", 13, "#9e2a2b")} ดาเมจต่อฐาน</span>
            <span style="font-size: 14px; font-weight: 700; color: #9e2a2b; white-space: nowrap;">${(selDef.damageToBase || 0).toLocaleString()}</span>
          </div>
          <div class="shop-item-card" style="background: rgba(220, 198, 158, 0.58); border-color: #c4a674; border-radius: 10px; padding: 8px 11px;">
            <span style="font-size: 12px; color: #6b4f35; white-space: nowrap;">${svgIcon("shield", 13, "#4a3220")} เกราะ
              <span class="bestiary-info-badge">?
                <span class="bestiary-info-tip" style="border-color: #6b4f35;">
                  <div style="font-weight: 700; color: #fde68a; margin-bottom: 3px;">${svgIcon("shield", 12, "#fde68a")} เกราะป้องกัน</div>
                  • ลดความเสียหายจากการโจมตีทั่วไปและน้ำพุร้อนออนเซ็น<br>
                  • เจาะเกราะได้ดี: หมาน้อยชิบะ, ยูนิคอร์น, จิ้งจอกเก้าหาง<br>
                  • บั่นทอนเกราะทั้งฉากได้ด้วยคำสาปของแรคคูนหมอผี
                </span>
              </span>
            </span>
            <span style="font-size: 14px; font-weight: 700; color: #5c4028; white-space: nowrap;">${(selDef.armor || 0).toLocaleString()}</span>
          </div>
          <div class="shop-item-card" style="background: rgba(220, 198, 158, 0.58); border-color: #c4a674; border-radius: 10px; padding: 8px 11px;">
            <span style="font-size: 12px; color: #6b4f35; white-space: nowrap;">${svgIcon("orb", 13, "#6d28d9")} บาเรียเวท
              <span class="bestiary-info-badge" style="background: rgba(192, 132, 252, 0.16); border-color: rgba(192, 132, 252, 0.5); color: #6d28d9;">?
                <span class="bestiary-info-tip" style="border-color: #6d28d9;">
                  <div style="font-weight: 700; color: #fde68a; margin-bottom: 3px;">${svgIcon("orb", 12, "#fde68a")} บาเรียเวท</div>
                  • ม่านพลังดูดซับความเสียหายก่อนเข้าพลังชีวิต ต้านทานการโจมตีกายภาพได้ดี<br>
                  • ทำลายบาเรียได้ดี: คาปิบาร่าออนเซ็น, แฮมสเตอร์สายฟ้า, ยูนิคอร์น, จิ้งจอกเก้าหาง
                </span>
              </span>
            </span>
            <span style="font-size: 14px; font-weight: 700; color: #6d28d9; white-space: nowrap;">${(selDef.shield || 0).toLocaleString()}</span>
          </div>
          <div class="shop-item-card" style="background: rgba(220, 198, 158, 0.58); border-color: #c4a674; border-radius: 10px; padding: 8px 11px;">
            <span style="font-size: 12px; color: #6b4f35; white-space: nowrap;">${svgIcon("star", 13, "#0369a1")} ต้านสถานะ
              <span class="bestiary-info-badge" style="background: rgba(56, 189, 248, 0.16); border-color: rgba(56, 189, 248, 0.5); color: #0369a1;">?
                <span class="bestiary-info-tip" style="border-color: #0369a1;">
                  <div style="font-weight: 700; color: #fde68a; margin-bottom: 3px;">${svgIcon("star", 12, "#fde68a")} ต้านทานสถานะ</div>
                  • ลดระยะเวลาติดสตัน, สโลว์ และระยะถูกผลักกระเด็น<br>
                  • ยิ่งค่าสูงจะไม่ถูกผลักกระเด็นและมีช่วงป้องกันไม่ให้ติดสตันซ้ำต่อเนื่อง
                </span>
              </span>
            </span>
            <span style="font-size: 14px; font-weight: 700; color: #0369a1; white-space: nowrap;">${Math.round((selDef.ccResist || 0) * 100)}%</span>
          </div>
          <div class="shop-item-card" style="background: rgba(220, 198, 158, 0.58); border-color: #c4a674; border-radius: 10px; padding: 8px 11px;">
            <span style="font-size: 12px; color: #6b4f35; white-space: nowrap;">${svgIcon("coin", 13, "#8a5a00")} รางวัลพื้นฐาน</span>
            <span style="font-size: 14px; font-weight: 700; color: #8a5a00; white-space: nowrap;">+${(selDef.scrapValue || 0).toLocaleString()}</span>
          </div>
        </div>
      `;
    } else {
      detailHtml = `
        <div style="display: flex; gap: 16px; align-items: center; border-bottom: 2px solid #d5bc8f; padding-bottom: 12px; margin-bottom: 12px;">
          <div style="width: 96px; height: 96px; background: #e4d1aa; border: 2px solid #b59668; border-radius: 10px; box-shadow: inset 0 2px 6px rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
            <img src="${bigIconUrl}" alt="???" style="width: 88px; height: 88px; image-rendering: pixelated; opacity: 0.9;" />
          </div>
          <div style="flex: 1;">
            <div style="font-size: 18px; font-weight: 700; color: #8a7054;">??? (ยังไม่เคยพบ)</div>
            <div style="font-size: 13px; color: #6b4f35; margin-top: 6px; line-height: 1.45;">
              เผชิญหน้ากับศัตรูตัวนี้ในสมรภูมิเพื่อบันทึกลงสมุดและเปิดเผยค่าสถานะทั้งหมด
            </div>
          </div>
        </div>
        <div style="padding: 20px; text-align: center; background: #e4d1aa; border: 2px dashed #b59668; border-radius: 10px; color: #8a7054; font-size: 13px;">
          ${svgIcon("lock", 13, "#6b4f35")} ข้อมูลความสามารถ จุดอ่อน และค่าพลังถูกซ่อนอยู่จนกว่าจะพบเจอในสนามรบ
        </div>
      `;
    }

    this.contentArea.innerHTML = `
      <div class="book-spread">
        <div class="book-page-left">
          <div class="book-page-body">
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1.5px solid rgba(92, 64, 40, 0.28); padding-bottom: 6px; margin-bottom: 10px;">
              <span style="font-size: 14px; font-weight: 800; color: #9e2a2b;">${svgIcon("book", 14, "#9e2a2b")} สมุดบันทึกศัตรู</span>
              <span style="font-size: 12px; font-weight: 700; color: #8a5a00;">ค้นพบ ${seenSet.size} / ${allKeys.length}</span>
            </div>
            <div id="bestiary-sidebar-list" style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; overflow-y: auto; flex: 1;">
              ${sidebarHtml}
            </div>
          </div>
          ${this._renderPageFooter('left')}
        </div>

        <div class="book-page-right" style="text-align: left;">
          <div class="book-page-body">
            ${detailHtml}
          </div>
          ${this._renderPageFooter('right')}
        </div>
      </div>
    `;
  }

  _renderAdoptTab() {
    const joinedWeapons = this.saveData.unlockedWeapons || ['duck'];
    const branches = UpgradesData.animalBranches || [];
    const renderBranchBlock = (branch) => {
      if (!branch) return '';
      const cards = branch.tiers.map((tierItem, tIdx) => {
        const wData = WeaponsData[tierItem.weaponId];
        const isOwned = joinedWeapons.includes(tierItem.weaponId);
        const prevOwned = tIdx === 0 || joinedWeapons.includes(branch.tiers[tIdx - 1].weaponId);
        const canAfford = this.saveData.coins >= tierItem.cost;
        const prevAnimalName = tIdx > 0 ? (WeaponsData[branch.tiers[tIdx - 1].weaponId]?.shortName || '') : '';
        const spriteUrl = this._getAnimalShopIcon(tierItem.weaponId);

        return `
          <div style="background: ${isOwned ? '#e5cf9c' : (prevOwned ? 'rgba(226, 207, 170, 0.65)' : 'rgba(210, 188, 150, 0.42)')}; border: 1.5px solid ${isOwned ? '#b58932' : (prevOwned ? '#9e2a2b' : '#c4a674')}; border-radius: 8px; padding: 7px 9px; opacity: ${prevOwned || isOwned ? '1' : '0.62'};">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 6px;">
              <span style="display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 700; color: #2c1e16;">
                <img src="${spriteUrl}" alt="" style="width: 24px; height: 24px; image-rendering: pixelated; background: #e4d1aa; border-radius: 5px;" />
                ${wData ? wData.shortName : tierItem.weaponId}
              </span>
              ${isOwned ? `<span class="item-tier-badge" style="color: #7a4d00; background: #d9be82; border-color: #b58932;">${svgIcon("check", 11, "#7a4d00")} ร่วมทีม</span>` : ''}
            </div>
            <div style="font-size: 11px; color: #5c4028; margin: 3px 0 5px 0; line-height: 1.35;">
              ${wData ? wData.desc : tierItem.desc}
            </div>
            ${isOwned ? '' : prevOwned ? `
              <div style="display: flex; justify-content: space-between; align-items: center; gap: 6px;">
                <span class="item-cost" style="font-size: 12px; ${canAfford ? '' : 'color: #8a7054; opacity: 0.65;'}">${tierItem.cost.toLocaleString()} เหรียญ</span>
                <button class="retro-btn-small btn-adopt-animal" data-weapon="${tierItem.weaponId}" data-cost="${tierItem.cost}" ${canAfford ? '' : 'disabled'} style="padding: 3px 10px;">
                  ${canAfford ? `${svgIcon('paw', 12)} รับเลี้ยง` : `${svgIcon('lock', 12)} รับเลี้ยง`}
                </button>
              </div>
            ` : `
              <div style="font-size: 11px; color: #6b4f35;">${svgIcon("lock", 11)} ต้องรับเลี้ยง ${prevAnimalName} ก่อน</div>
            `}
          </div>
        `;
      }).join('');

      return `
        <div style="margin-bottom: 10px; text-align: left;">
          <div style="font-size: 13px; font-weight: 800; color: #9e2a2b; border-bottom: 1px dashed rgba(92, 64, 40, 0.35); padding-bottom: 4px; margin-bottom: 6px;">
            ${branch.name}
          </div>
          <div style="display: flex; flex-direction: column; gap: 6px;">${cards}</div>
        </div>
      `;
    };

    const squadRosterHtml = joinedWeapons.map((id) => `
      <div style="display: inline-flex; align-items: center; gap: 5px; background: #e5cf9c; border: 1px solid #b58932; border-radius: 999px; padding: 2px 9px 2px 4px; font-size: 11.5px; font-weight: 700; color: #2c1e16;">
        <img src="${this._getAnimalShopIcon(id)}" alt="" style="width: 18px; height: 18px; image-rendering: pixelated;" />
        ${WeaponsData[id]?.shortName || id}
      </div>
    `).join('');

    this.contentArea.innerHTML = `
      <div class="book-spread">
        <div class="book-page-left">
          ${renderBranchBlock(branches[0])}
          ${renderBranchBlock(branches[1])}
          ${this._renderPageFooter('left')}
        </div>
        <div class="book-page-right">
          ${renderBranchBlock(branches[2])}
          <div style="margin-top: 8px; padding-top: 8px; border-top: 1.5px dashed rgba(92, 64, 40, 0.3); text-align: left;">
            <div style="font-size: 12.5px; font-weight: 800; color: #8a5a00; margin-bottom: 6px;">
              ${svgIcon('paw', 13, '#8a5a00')} สมาชิกในทีมปัจจุบัน (${joinedWeapons.length} / 10)
            </div>
            <div style="display: flex; flex-wrap: wrap; gap: 5px;">${squadRosterHtml}</div>
          </div>
          ${this._renderPageFooter('right')}
        </div>
      </div>
    `;
  }

  _renderGlobalTab(category) {
    let html = '';
    const stats = Object.values(UpgradesData.globalStats).filter(s => s.category === category);

    for (const stat of stats) {
      const currentLevel = this.saveData.upgrades[stat.id] || 0;
      const isMax = Number.isFinite(stat.maxLevel) && currentLevel >= stat.maxLevel;
      const cost = isMax ? 0 : stat.costFormula(currentLevel);
      const canAfford = this.saveData.coins >= cost;
      const levelBadge = `Lv.${currentLevel}`;

      const curVal = stat.valueFormula(currentLevel);
      const nextVal = isMax ? curVal : stat.valueFormula(currentLevel + 1);
      const statPreview = stat.id === 'base_hp'
        ? `HP: ${curVal.toLocaleString()} ➔ <span style="color: #8a5a00;">${nextVal.toLocaleString()}</span>`
        : `ลดดาเมจ: ${curVal.toLocaleString()} ➔ <span style="color: #8a5a00;">${nextVal.toLocaleString()}</span>`;

      html += `
        <div class="shop-item-card">
          <div class="item-info">
            <span class="item-name">
              ${stat.name}
              <span class="item-tier-badge">${levelBadge}</span>
            </span>
            <span class="item-desc"><strong>${statPreview}</strong></span>
          </div>
          <div class="item-buy-action">
            ${isMax ? `
              <span class="item-tier-badge" style="color: #7a4d00; background: #e5cf9c; border-color: #b58932; padding: 4px 8px;">เลเวลสูงสุดแล้ว</span>
            ` : `
              <span class="item-cost" style="${canAfford ? '' : 'color: #8a7054; opacity: 0.65;'}">${cost.toLocaleString()} เหรียญ</span>
              <button class="retro-btn-small btn-upgrade-global-stat" data-stat="${stat.id}" data-cost="${cost}" ${canAfford ? '' : 'disabled'}>
                ${canAfford ? `${svgIcon('arrowUp', 12)} อัปเกรด` : `${svgIcon('lock', 12)} อัปเกรด`}
              </button>
            `}
          </div>
        </div>
      `;
    }

    let speedHtml = '';
    let rightHtml = '';
    if (category === 'defense') {
      const curSpeedLvl = this.saveData.speedLevel || 1;
      const highest = this.saveData.highestWave || 1;
      speedHtml = highest >= 11
        ? `
        <div style="margin-bottom: 10px;">
        <div style="font-size: 13.5px; font-weight: 800; color: #9e2a2b; border-bottom: 1.5px solid rgba(92, 64, 40, 0.28); padding-bottom: 4px; margin: 0 0 4px; text-align: left;">
          ${svgIcon("fastForward", 13, "#9e2a2b")} เวทแห่งกาลเวลา
        </div>
        <div style="font-size: 10.5px; color: #5c4028; margin-bottom: 6px; text-align: left; line-height: 1.35;">
          ปลุกพลังกาลเวลาของคริสตัลเพื่อเร่งจังหวะการต่อสู้ในด่านที่เคยพิชิตแล้ว
        </div>
        <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px;">
          ${SPEED_TIERS.map((tier) => {
        const isOwned = curSpeedLvl >= tier.level;
        const prevOwned = curSpeedLvl >= tier.level - 1;
        const bossCleared = highest >= tier.reqHighestWave;
        const canBuy = !isOwned && prevOwned && bossCleared && this.saveData.coins >= tier.cost;
        const reqShort = `W${tier.reqHighestWave - 1}`;
        return `
              <div style="background: ${isOwned ? '#e5cf9c' : 'rgba(220, 198, 158, 0.58)'}; border: 1.5px solid ${isOwned ? '#b58932' : (canBuy ? '#9e2a2b' : '#c4a674')}; border-radius: 9px; padding: 6px 5px; display: flex; flex-direction: column; align-items: center; justify-content: space-between; gap: 4px; text-align: center;">
                <div style="font-size: 13px; font-weight: 800; color: ${isOwned ? '#7a4d00' : '#2c1e16'};">เร่งเวลา ${tier.mult}×</div>
                ${isOwned
            ? `<span class="item-tier-badge" style="color: #7a4d00; background: #d9be82; border-color: #b58932; font-size: 10px; padding: 2px 6px;">${svgIcon("check", 10, "#7a4d00")} ปลดล็อก</span>`
            : !bossCleared
              ? `<span style="font-size: 10px; color: #8a7054;">${svgIcon("lock", 10)} ผ่าน ${reqShort}</span>`
              : !prevOwned
                ? `<span style="font-size: 10px; color: #8a7054;">${svgIcon("lock", 10)} ซื้อ ${tier.level - 1}× ก่อน</span>`
                : `<button class="retro-btn-small btn-buy-speed" data-level="${tier.level}" ${canBuy ? '' : 'disabled'} style="width: 100%; justify-content: center; padding: 3px 5px; font-size: 10.5px; display: inline-flex; align-items: center; gap: 3px;">
                     ${svgIcon('coin', 10)} ${tier.cost.toLocaleString()}
                   </button>`
          }
              </div>
            `;
      }).join('')}
        </div>
        </div>
      `
        : '';

      // Right Page: Crystal Runes (Gacha with Star Shards, unlocked after W10, slots 2 & 3 at W20 / W30)
      const unlockedSlots = getUnlockedRuneSlots(highest);
      const ownedRunes = this.saveData.crystalRunes || {};
      const equippedRunes = Array.isArray(this.saveData.equippedRunes) ? this.saveData.equippedRunes.slice(0, unlockedSlots) : [];
      const shards = this.saveData.starShards || 0;
      const rollCost = getRuneRollCost(this.saveData);
      const allMaxed = CRYSTAL_RUNES.every((r) => (ownedRunes[r.id] || 0) >= RUNE_MAX_LEVEL);
      const canRoll = unlockedSlots >= 1 && !allMaxed && shards >= rollCost;

      const slotsHtml = RUNE_SLOT_UNLOCK_WAVES.map((reqW, idx) => {
        const isUnlocked = highest >= reqW;
        const eqId = equippedRunes[idx] || null;
        const eqDef = eqId ? getCrystalRuneDef(eqId) : null;
        const eqLvl = eqId ? (ownedRunes[eqId] || 1) : 0;
        if (!isUnlocked) {
          return `
            <div style="flex: 1; padding: 8px 6px; border-radius: 9px; background: rgba(92, 64, 40, 0.08); border: 1.5px dashed rgba(92, 64, 40, 0.3); text-align: center; opacity: 0.72;">
              <div style="font-size: 11px; color: #6b4f35; font-weight: 700;">${svgIcon('lock', 11)} ช่องที่ ${idx + 1}</div>
              <div style="font-size: 10px; color: #9e2a2b; margin-top: 2px;">ผ่านเวฟ ${reqW - 1}</div>
            </div>
          `;
        }
        if (eqDef) {
          return `
            <button type="button" class="btn-toggle-rune" data-rune="${eqDef.id}" data-tip-icon="rune_${eqDef.id}" data-tip-title="${eqDef.name} (Lv.${eqLvl}/${RUNE_MAX_LEVEL})" data-tip-body="${eqDef.formatDesc(eqLvl)} · คลิกเพื่อถอดออก" style="flex: 1; padding: 7px 6px; border-radius: 9px; background: #2b1a12; border: 2px solid ${eqDef.color}; color: #f6e7c8; cursor: pointer; text-align: center; box-shadow: 0 3px 8px rgba(0,0,0,0.28);">
              <div style="display: flex; align-items: center; justify-content: center; gap: 4px; color: ${eqDef.color}; font-size: 11px; font-weight: 800;">
                ${svgIcon(`rune_${eqDef.id}`, 14, eqDef.color)} Lv.${eqLvl}
              </div>
              <div style="font-size: 10px; color: #f6e7c8; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${eqDef.name.replace('รูน', '')}</div>
            </button>
          `;
        }
        return `
          <div style="flex: 1; padding: 8px 6px; border-radius: 9px; background: rgba(200, 155, 84, 0.14); border: 1.5px dashed #b58932; text-align: center;">
            <div style="font-size: 11px; color: #7a4d00; font-weight: 800;">ช่องที่ ${idx + 1}</div>
            <div style="font-size: 10px; color: #6b4f35; margin-top: 2px;">ว่าง (คลิกรูนใส่)</div>
          </div>
        `;
      }).join('');

      const ownedList = CRYSTAL_RUNES.filter((r) => (ownedRunes[r.id] || 0) > 0);
      const lastRolled = this._lastRuneRollBanner;
      const collectionHtml = ownedList.length > 0
        ? `
          <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px 6px; margin-top: 10px;">
            ${ownedList.map((r) => {
              const lvl = ownedRunes[r.id];
              const isEq = equippedRunes.includes(r.id);
              const isJustRolled = lastRolled && lastRolled.id === r.id;
              const pillHtml = isJustRolled
                ? `<span class="rune-roll-pill" style="background: ${lastRolled.isNew ? '#0284c7' : '#15803d'}; color: #fef9c3; border: 1px solid ${r.color};">${lastRolled.isNew ? 'ใหม่!' : 'Lv.↑'}</span>`
                : '';
              return `
                <button type="button" class="btn-toggle-rune${isJustRolled ? ' rune-card-just-rolled' : ''}" data-rune="${r.id}" data-tip-icon="rune_${r.id}" data-tip-title="${r.name} (Lv.${lvl}/${RUNE_MAX_LEVEL})" data-tip-body="${r.formatDesc(lvl)}" style="--rune-glow: ${r.color}; position: relative; display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 6px 8px; border-radius: 8px; background: ${isEq ? '#2b1a12' : 'rgba(220, 198, 158, 0.62)'}; border: 1.5px solid ${(isEq || isJustRolled) ? r.color : '#c4a674'}; color: ${isEq ? '#f6e7c8' : '#2c1e16'}; cursor: pointer; text-align: left;">
                  ${pillHtml}
                  <span style="display: flex; align-items: center; gap: 5px; min-width: 0;">
                    ${svgIcon(`rune_${r.id}`, 14, (isEq || isJustRolled) ? r.color : '#6b4f35')}
                    <span style="font-size: 11px; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${r.name}</span>
                  </span>
                  <span style="font-size: 10px; font-weight: 800; flex-shrink: 0; color: ${isEq ? '#fde047' : '#7a4d00'};">Lv.${lvl}</span>
                </button>
              `;
            }).join('')}
          </div>
        `
        : `<div style="margin-top: 10px; padding: 12px; border-radius: 8px; background: rgba(92, 64, 40, 0.08); font-size: 11.5px; color: #6b4f35; text-align: center;">ยังไม่มีรูนคริสตัล — กดสุ่มด้วยผลึกดาวด้านบนเพื่อปลดล็อก!</div>`;

      rightHtml = unlockedSlots < 1
        ? ''
        : `
        <div style="font-size: 14px; font-weight: 800; color: #164e63; border-bottom: 1.5px solid rgba(92, 64, 40, 0.28); padding-bottom: 6px; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center;">
          <span style="display: inline-flex; align-items: center; gap: 5px;">${svgIcon('orb', 14, '#164e63')} รูนแห่งคริสตัล</span>
          <span style="font-size: 11px; color: #6b4f35; font-weight: 700;">ช่อง ${equippedRunes.length}/${unlockedSlots}</span>
        </div>
        <div style="display: flex; gap: 6px; margin-bottom: 10px;">
          ${slotsHtml}
        </div>
        <div style="padding: 8px 10px; border-radius: 9px; background: rgba(14, 116, 144, 0.12); border: 1.5px solid #0891b2; display: flex; align-items: center; justify-content: space-between; gap: 8px;">
          <div style="text-align: left;">
            <div style="font-size: 12px; font-weight: 800; color: #164e63;">อัญเชิญรูนคริสตัล</div>
            <div style="font-size: 10.5px; color: #5c4028;">รูนที่ซ้ำจะอัปเกรดระดับพลังอัตโนมัติ</div>
          </div>
          <button type="button" class="retro-btn-small btn-roll-crystal-rune" ${canRoll ? '' : 'disabled'} style="flex-shrink: 0; padding: 5px 10px; font-size: 12px; display: inline-flex; align-items: center; gap: 4px; background: ${canRoll ? '#0e7490' : '#dfd0ae'}; border-color: ${canRoll ? '#67e8f9' : '#c4a674'}; color: ${canRoll ? '#ecfeff' : '#78716c'};">
            ${allMaxed ? 'ครบ MAX แล้ว' : `${svgIcon('starShard', 13)} ${rollCost} สุ่มรูน`}
          </button>
        </div>
        ${collectionHtml}
      `;
    }

    let crystalShowcaseHtml = '';
    if (category === 'defense') {
      crystalShowcaseHtml = `
        <div style="display: flex; justify-content: center; align-items: center; margin-bottom: 12px;">
          <canvas id="crystal-preview-canvas" width="300" height="206" style="width: 100%; max-width: 320px; height: auto; aspect-ratio: 300 / 206; image-rendering: pixelated; border-radius: 10px; border: 2px solid #8b6a3e; background: #ede7dc; box-shadow: inset 0 2px 8px rgba(44, 30, 22, 0.25);"></canvas>
        </div>
      `;
    }

    this.contentArea.innerHTML = `
      <div class="book-spread">
        <div class="book-page-left">
          <div class="book-page-body">
            <div style="font-size: 14px; font-weight: 800; color: #9e2a2b; border-bottom: 1.5px solid rgba(92, 64, 40, 0.28); padding-bottom: 6px; margin-bottom: 10px; text-align: left;">
              ${svgIcon('crystal', 14, '#9e2a2b')} อัปเกรดคริสตัลศักดิ์สิทธิ์
            </div>
            ${crystalShowcaseHtml}
            <div style="display: flex; flex-direction: column; gap: 8px;">${html}</div>
          </div>
          ${this._renderPageFooter('left')}
        </div>
        <div class="book-page-right">
          <div class="book-page-body">
            ${speedHtml}
            ${rightHtml}
          </div>
          ${this._renderPageFooter('right')}
        </div>
      </div>
    `;
  }
}
