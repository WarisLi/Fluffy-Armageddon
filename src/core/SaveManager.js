import { BalanceConfig } from '../config/BalanceConfig.js';
import { UpgradesData, LIMIT_BREAK_COSTS, getRebirthCost } from '../config/UpgradesData.js';

/**
 * SaveManager.js
 * Persistent Meta-Progression using LocalStorage
 */
const STORAGE_KEY = 'THE_FLUFF_GUARDIANS_SAVE_V1';

// Legacy adoption costs (v1.0.0 - v1.0.6) used to refund players fairly when re-sealing over-unlocked guardians
const LEGACY_ADOPTION_COSTS = {
  penguin: 200,
  capybara: 650,
  shiba: 2200,
  hamster: 260,
  cat: 800,
  raccoon: 1800,
  monkey: 320,
  fox: 950,
  unicorn: 2600
};

const BRANCH_REVEAL_WAVES = [2, 4, 6];

const DEFAULT_DATA = {
  coins: 0,
  starShards: 0,
  unlockedSlots: 1,
  equipped: ['duck'],
  unlockedWeapons: ['duck'],
  upgrades: {
    duck_damage: 0,
    duck_fire_rate: 0,
    duck_max_ammo: 0,
    duck_reload_speed: 0,
    base_hp: 0,
    base_armor: 0
  },
  perks: {},
  limitBreaks: {},
  rebirths: {},
  crystalRunes: {},
  equippedRunes: [],
  seenRuneTier: 0,
  seenEnemies: [],
  viewedEnemies: [],
  speedLevel: 1,
  preferredSpeed: 1,
  highestWave: 1,
  totalKills: 0
};

export class SaveManager {
  static hasSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!parsed) return false;
      // Consider an existing save if player made progress
      if ((parsed.coins && parsed.coins > 0) ||
          (parsed.highestWave && parsed.highestWave > 1) ||
          (parsed.totalKills && parsed.totalKills > 0) ||
          (parsed.unlockedWeapons && parsed.unlockedWeapons.length > 1)) {
        return true;
      }
      if (parsed.upgrades) {
        const hasAnyUpgrade = Object.values(parsed.upgrades).some(lvl => lvl > 0);
        if (hasAnyUpgrade) return true;
      }
      return false;
    } catch (e) {
      return false;
    }
  }

  /**
   * Automatically migrate legacy guardian IDs (e.g. 'frog' -> 'raccoon') so old saves keep 100% of their progress.
   */
  static migrateLegacyKeys(parsed) {
    if (!parsed || typeof parsed !== 'object') return false;
    let changed = false;
    const renameArr = (arr) => {
      if (!Array.isArray(arr)) return arr;
      let hit = false;
      const out = arr.map((id) => {
        if (id === 'frog') { hit = true; return 'raccoon'; }
        return id;
      });
      if (hit) { changed = true; return [...new Set(out)]; }
      return arr;
    };
    if (Array.isArray(parsed.unlockedWeapons)) parsed.unlockedWeapons = renameArr(parsed.unlockedWeapons);
    if (Array.isArray(parsed.equipped)) parsed.equipped = renameArr(parsed.equipped);

    if (parsed.upgrades && typeof parsed.upgrades === 'object') {
      for (const sk of ['damage', 'fire_rate', 'max_ammo', 'reload_speed']) {
        const oldK = `frog_${sk}`;
        const newK = `raccoon_${sk}`;
        if (parsed.upgrades[oldK] !== undefined) {
          parsed.upgrades[newK] = Math.max(parsed.upgrades[newK] || 0, parsed.upgrades[oldK] || 0);
          delete parsed.upgrades[oldK];
          changed = true;
        }
      }
    }
    for (const mapKey of ['perks', 'limitBreaks', 'rebirths']) {
      const m = parsed[mapKey];
      if (m && typeof m === 'object' && m.frog !== undefined) {
        if (m.raccoon === undefined) m.raccoon = m.frog;
        delete m.frog;
        changed = true;
      }
    }
    return changed;
  }

  static load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULT_DATA));
      const parsed = JSON.parse(raw);
      const didKeyMigrate = SaveManager.migrateLegacyKeys(parsed);
      // Auto-sync unlocked animals with squad slots, preserving player's custom slot order
      const unlocked = parsed.unlockedWeapons && parsed.unlockedWeapons.length > 0
        ? [...new Set(parsed.unlockedWeapons)]
        : ['duck'];
      const rawEquipped = Array.isArray(parsed.equipped) ? parsed.equipped : unlocked;
      const equipped = rawEquipped.filter((id) => unlocked.includes(id));
      for (const id of unlocked) {
        if (!equipped.includes(id)) equipped.push(id);
      }

      const rawCoins = parseInt(parsed.coins, 10);
      const safeCoins = isNaN(rawCoins) || rawCoins < 0 ? 0 : rawCoins;
      const rawShards = parseInt(parsed.starShards, 10);
      const safeShards = isNaN(rawShards) || rawShards < 0 ? 0 : rawShards;
      const loadedPerks = { ...(parsed.perks || {}) };
      const loadedLimitBreaks = { ...(parsed.limitBreaks || {}) };
      const loadedRebirths = { ...(parsed.rebirths || {}) };
      const loadedUpgrades = { ...DEFAULT_DATA.upgrades, ...(parsed.upgrades || {}) };

      // Backward-compatible migration: map legacy saves strictly by totalLvl to the matching Limit Break tier
      for (const wId of unlocked) {
        const totalLvl = (loadedUpgrades[`${wId}_damage`] || 0)
          + (loadedUpgrades[`${wId}_fire_rate`] || 0)
          + (loadedUpgrades[`${wId}_max_ammo`] || 0)
          + (loadedUpgrades[`${wId}_reload_speed`] || 0);
        const tierFromLvl = totalLvl > 20 ? Math.min(4, Math.ceil((totalLvl - 20) / 20)) : 0;
        const hasSavedTier = parsed.limitBreaks && parsed.limitBreaks[wId] !== undefined;
        const savedTier = hasSavedTier ? Math.max(0, Math.min(4, parseInt(parsed.limitBreaks[wId], 10) || 0)) : 0;
        loadedLimitBreaks[wId] = Math.max(savedTier, tierFromLvl);
        loadedRebirths[wId] = Math.max(0, parseInt(loadedRebirths[wId], 10) || 0);
      }

      const safeHighestWave = Math.max(1, parseInt(parsed.highestWave, 10) || 1);

      const loadedRunes = { ...(parsed.crystalRunes || {}) };
      const loadedEquippedRunes = Array.isArray(parsed.equippedRunes)
        ? [...new Set(parsed.equippedRunes)].filter((id) => (loadedRunes[id] || 0) > 0)
        : [];
      const safeSeenRuneTier = Math.max(0, Math.min(4, parseInt(parsed.seenRuneTier, 10) || 0));
      const safeSeenEnemies = Array.isArray(parsed.seenEnemies) ? [...new Set(parsed.seenEnemies)] : [];
      const safeViewedEnemies = Array.isArray(parsed.viewedEnemies) ? [...new Set(parsed.viewedEnemies)] : [...safeSeenEnemies];

      const safeSpeedLevel = Math.max(1, Math.min(4, parseInt(parsed.speedLevel, 10) || 1));
      const safePreferredSpeed = Math.max(1, Math.min(safeSpeedLevel, parseInt(parsed.preferredSpeed, 10) || 1));

      const saveObj = {
        ...DEFAULT_DATA,
        ...parsed,
        highestWave: safeHighestWave,
        coins: safeCoins,
        starShards: safeShards,
        upgrades: loadedUpgrades,
        perks: loadedPerks,
        limitBreaks: loadedLimitBreaks,
        rebirths: loadedRebirths,
        crystalRunes: loadedRunes,
        equippedRunes: loadedEquippedRunes,
        seenRuneTier: safeSeenRuneTier,
        seenEnemies: safeSeenEnemies,
        viewedEnemies: safeViewedEnemies,
        speedLevel: safeSpeedLevel,
        preferredSpeed: safePreferredSpeed,
        unlockedWeapons: unlocked,
        equipped,
        unlockedSlots: equipped.length
      };

      const migration = SaveManager.enforceGuardianGates(saveObj);
      if (didKeyMigrate || migration.sealedIds.length > 0) {
        SaveManager.save(saveObj);
      }
      return saveObj;
    } catch (e) {
      console.warn('Failed to load save data, resetting to default:', e);
      return JSON.parse(JSON.stringify(DEFAULT_DATA));
    }
  }

  /**
   * Re-seal any guardians from older saves that exceed current wave/boss gates,
   * refunding all coins (adoption + stat upgrades) and star shards (limit breaks + rebirths).
   */
  static enforceGuardianGates(saveData) {
    const highestWave = Math.max(1, parseInt(saveData.highestWave, 10) || 1);
    const unlocked = Array.isArray(saveData.unlockedWeapons) ? saveData.unlockedWeapons : ['duck'];
    const allowedSet = new Set(['duck']);

    // Evaluate each branch tier-by-tier so higher tiers can only remain unlocked if lower tiers stay unlocked
    const branches = BalanceConfig.animalBranches || [];
    branches.forEach((branch, bIdx) => {
      const revealWave = BRANCH_REVEAL_WAVES[bIdx] || 2;
      let prevKept = true;
      for (const wId of branch.animals) {
        if (!unlocked.includes(wId)) {
          prevKept = false;
          continue;
        }
        const reqWave = BalanceConfig.animalBossGates?.[wId] || 1;
        const canKeep = prevKept && highestWave >= revealWave && highestWave >= reqWave;
        if (canKeep) {
          allowedSet.add(wId);
        } else {
          prevKept = false;
        }
      }
    });

    const sealedIds = unlocked.filter((wId) => wId !== 'duck' && !allowedSet.has(wId));
    if (sealedIds.length === 0) {
      return { sealedIds: [], refundedCoins: 0, refundedShards: 0 };
    }

    let refundedCoins = 0;
    let refundedShards = 0;
    const statKeys = ['damage', 'fire_rate', 'max_ammo', 'reload_speed'];

    for (const wId of sealedIds) {
      // 1. Refund legacy adoption fee
      refundedCoins += LEGACY_ADOPTION_COSTS[wId] || BalanceConfig.animalUnlocks?.[wId] || 0;

      // 2. Refund all stat upgrade levels spent on this guardian
      for (const sk of statKeys) {
        const upKey = `${wId}_${sk}`;
        const curLvl = Math.max(0, parseInt(saveData.upgrades?.[upKey], 10) || 0);
        const formula = UpgradesData.animalStats?.[sk]?.costFormula;
        if (formula && curLvl > 0) {
          for (let lvl = 0; lvl < curLvl; lvl++) {
            refundedCoins += formula(lvl, wId);
          }
        }
        if (saveData.upgrades) delete saveData.upgrades[upKey];
      }

      // 3. Refund Limit Break & Rebirth star shards if any
      const lbTier = Math.max(0, Math.min(4, parseInt(saveData.limitBreaks?.[wId], 10) || 0));
      for (let i = 0; i < lbTier; i++) {
        refundedShards += LIMIT_BREAK_COSTS[i] || 0;
      }
      if (saveData.limitBreaks) delete saveData.limitBreaks[wId];

      const rbCount = Math.max(0, parseInt(saveData.rebirths?.[wId], 10) || 0);
      for (let i = 0; i < rbCount; i++) {
        refundedShards += getRebirthCost(i);
      }
      if (saveData.rebirths) delete saveData.rebirths[wId];

      if (saveData.perks) delete saveData.perks[wId];
    }

    saveData.coins = (saveData.coins || 0) + refundedCoins;
    saveData.starShards = (saveData.starShards || 0) + refundedShards;
    saveData.unlockedWeapons = unlocked.filter((wId) => wId === 'duck' || allowedSet.has(wId));
    if (saveData.unlockedWeapons.length === 0) saveData.unlockedWeapons = ['duck'];
    const keptSet = new Set(saveData.unlockedWeapons);
    saveData.equipped = (saveData.equipped || []).filter((wId) => keptSet.has(wId));
    for (const wId of saveData.unlockedWeapons) {
      if (!saveData.equipped.includes(wId)) saveData.equipped.push(wId);
    }
    saveData.unlockedSlots = saveData.equipped.length;

    return { sealedIds, refundedCoins, refundedShards };
  }

  static save(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.error('Failed to save game data:', e);
    }
  }

  static reset() {
    localStorage.removeItem(STORAGE_KEY);
    return JSON.parse(JSON.stringify(DEFAULT_DATA));
  }
}

