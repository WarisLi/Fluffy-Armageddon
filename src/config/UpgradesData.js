import { BalanceConfig } from './BalanceConfig.js';

/**
 * UpgradesData.js
 * Meta-progression trees & endless-scaling costs powered by BalanceConfig.js
 */
const uCfg = BalanceConfig.upgrades;
const unlockCfg = BalanceConfig.animalUnlocks;
const bossGateCfg = BalanceConfig.animalBossGates || {};
const upgradeMultCfg = BalanceConfig.animalUpgradeCostMult || {};

const BOSS_GATE_LABELS = {
  11: 'ผ่านบอสเวฟ 10 (จอมทัพออร์ค)',
  21: 'ผ่านบอสเวฟ 20 (มังกรแดงเพลิง)',
  31: 'ผ่านบอสเวฟ 30 (จอมมารแห่งความมืด)'
};

export function getAnimalCostMultiplier(weaponId = 'duck') {
  if (upgradeMultCfg[weaponId] != null) return upgradeMultCfg[weaponId];
  const unlockCost = unlockCfg[weaponId] || 0;
  return unlockCost > 0 ? 1 + unlockCost * 0.0008 : 1.0;
}

function makeCostFormula(cfg, scaleByAnimal = false) {
  return (lvl, weaponId = 'duck') => {
    const base = cfg.baseCost * Math.pow(cfg.growth, lvl) + lvl * cfg.linearCost;
    const mult = scaleByAnimal ? getAnimalCostMultiplier(weaponId) : 1.0;
    return Math.round(base * mult);
  };
}

const UNLOCK_DESCRIPTIONS = {
  penguin: { name: 'รับเลี้ยงเพนกวินพายุหิมะ', desc: 'เพนกวินจอมซนจากแดนน้ำแข็ง ขว้างบอลหิมะแตกกระจายเป็นพายุเกล็ดน้ำแข็งเย็นเฉียบพัดกวาดฝูงศัตรู' },
  capybara: { name: 'รับเลี้ยงคาปิบาร่าออนเซ็น', desc: 'คาปิบาร่าผู้รักความสงบกับส้มยูซุบนหัว เสกคลื่นน้ำพุร้อนสมุนไพรหลอมละลายม่านบาเรียเวทมนตร์' },
  shiba: { name: 'รับเลี้ยงหมาน้อยชิบะ', desc: 'หมาน้อยชิบะผู้ภักดี รวบรวมแสงอาทิตย์สีทองปลดปล่อยลำแสงศักดิ์สิทธิ์ทะลวงเกราะแข็งแกร่ง' },
  hamster: { name: 'รับเลี้ยงแฮมสเตอร์สายฟ้า', desc: 'หนูแฮมสเตอร์จอมพลัง วิ่งปั่นกงล้อปล่อยประจุไฟฟ้าชิ่งผ่านฝูงศัตรูให้ชะงักงันกลางสนามรบ' },
  cat: { name: 'รับเลี้ยงแมวกวักนำโชค', desc: 'แมวกวักศักดิ์สิทธิ์ประจำวิหาร กวักอุ้งเท้าร่ายพรแห่งโชคลาภปลุกขวัญกำลังใจให้ผองเพื่อนทั้งทีม' },
  raccoon: { name: 'รับเลี้ยงแรคคูนหมอผีคำสาป', desc: 'แรคคูนหมอผีลึกลับ ร่ายวงเวทคำสาปปกคลุมทั่วสมรภูมิ บั่นทอนเรี่ยวแรงของเหล่าศัตรู' },
  monkey: { name: 'รับเลี้ยงลิงจ๋อกลองศึก', desc: 'ลิงจ๋อนักรัวกลองศึกผู้เปี่ยมพลัง ทุบจังหวะกลองกึกก้องส่งคลื่นกระแทกรอบวิหารซัดศัตรูถอยร่น' },
  fox: { name: 'รับเลี้ยงจิ้งจอกเก้าหาง', desc: 'จิ้งจอกวิญญาณแห่งเปลวเพลิง ร่ายวงเวทดูดรวบฝูงศัตรูเข้ากลางแล้วระเบิดเพลิงเก้าหางรอบทิศ' },
  unicorn: { name: 'รับเลี้ยงยูนิคอร์นลำแสงรุ้ง', desc: 'ยูนิคอร์นในตำนาน รวบรวมมนตราสายรุ้งก่อตัวเป็นลูกแก้วมหึมากลิ้งพุ่งทะลวงศัตรูทั้งแถว' }
};

export const UpgradesData = {
  // 3-Branch Guardian Animal Unlocks (each branch has 3 tiers)
  animalBranches: BalanceConfig.animalBranches.map((branch) => ({
    ...branch,
    tiers: branch.animals.map((weaponId, tierIdx) => {
      const reqWave = bossGateCfg[weaponId] || 1;
      return {
        weaponId,
        tier: tierIdx + 1,
        cost: unlockCfg[weaponId],
        reqWave,
        reqBossLabel: BOSS_GATE_LABELS[reqWave] || null,
        name: UNLOCK_DESCRIPTIONS[weaponId]?.name || weaponId,
        desc: UNLOCK_DESCRIPTIONS[weaponId]?.desc || ''
      };
    })
  })),

  // Flat list preserved for backward compatibility (balance-sim.mjs, etc.)
  weaponUnlocks: BalanceConfig.animalBranches.flatMap((branch) =>
    branch.animals.map((weaponId) => {
      const reqWave = bossGateCfg[weaponId] || 1;
      return {
        weaponId,
        branchId: branch.id,
        cost: unlockCfg[weaponId],
        reqWave,
        reqBossLabel: BOSS_GATE_LABELS[reqWave] || null,
        name: UNLOCK_DESCRIPTIONS[weaponId]?.name || weaponId,
        desc: UNLOCK_DESCRIPTIONS[weaponId]?.desc || ''
      };
    })
  ),

  // Individual Endless Upgrades (No max level cap!)
  animalStats: {
    damage: {
      id: 'damage',
      name: 'พลังโจมตี',
      icon: '💥',
      desc: `เพิ่มพลังทำลายล้างต่อเนื่องไม่จำกัดเลเวล (+${Math.round(uCfg.damage.linearPower * 100)}% และคูณสะสมต่อขั้น)`,
      maxLevel: Infinity,
      costFormula: makeCostFormula(uCfg.damage, true),
      valueFormula: (lvl) => (1 + lvl * uCfg.damage.linearPower) * Math.pow(uCfg.damage.compoundPower, lvl)
    },
    fire_rate: {
      id: 'fire_rate',
      name: 'ความเร็วการยิง',
      icon: '⚡',
      desc: `ยิงรัวขึ้น +${Math.round(uCfg.fire_rate.speedGainPerLevel * 100)}% ความเร็วต่อเนื่องทุกเลเวล (ไม่ตัน)`,
      maxLevel: Infinity,
      costFormula: makeCostFormula(uCfg.fire_rate, true),
      valueFormula: (lvl) => 1 / (1 + lvl * uCfg.fire_rate.speedGainPerLevel)
    },
    max_ammo: {
      id: 'max_ammo',
      name: 'ความจุกระสุน',
      icon: '🍞',
      desc: `ขยายความจุกระสุน/อาหาร +${Math.round(uCfg.max_ammo.gainPerLevel * 100)}% ต่อเลเวล (ยิงได้นานขึ้นเรื่อยๆ)`,
      maxLevel: Infinity,
      costFormula: makeCostFormula(uCfg.max_ammo, true),
      valueFormula: (lvl) => 1.0 + (lvl * uCfg.max_ammo.gainPerLevel)
    },
    reload_speed: {
      id: 'reload_speed',
      name: 'ความเร็วป้อนอาหาร',
      icon: '⏱️',
      desc: `ป้อนอาหาร/ลูบหัวไวขึ้น +${Math.round(uCfg.reload_speed.speedGainPerLevel * 100)}% ต่อเลเวล (ไม่ตัน)`,
      maxLevel: Infinity,
      costFormula: makeCostFormula(uCfg.reload_speed, true),
      valueFormula: (lvl) => 1 / (1 + lvl * uCfg.reload_speed.speedGainPerLevel)
    }
  },

  // Global Endless Sanctuary Defense Upgrades (No max level cap!)
  globalStats: {
    base_hp: {
      id: 'base_hp',
      category: 'defense',
      name: 'ศิลาคริสตัลศักดิ์สิทธิ์',
      desc: `เพิ่มพลังชีวิตสูงสุดของคริสตัลศักดิ์สิทธิ์แบบไร้ขีดจำกัด (เริ่มจาก ${BalanceConfig.playerBase.startHp} HP)`,
      maxLevel: Infinity,
      costFormula: makeCostFormula(uCfg.base_hp),
      valueFormula: (lvl) => Math.round(BalanceConfig.playerBase.startHp + (lvl * uCfg.base_hp.linearHp) + Math.pow(lvl, uCfg.base_hp.bonusExp) * uCfg.base_hp.bonusPowHp)
    },
    base_armor: {
      id: 'base_armor',
      category: 'defense',
      name: 'ม่านพลังออร่าสัตว์เลี้ยง',
      desc: `ลดทอนความเสียหายเมื่อศัตรูโจมตีคริสตัลแบบไร้ขีดจำกัด (+${uCfg.base_armor.linearArmor} และเพิ่มตามระดับ)`,
      maxLevel: Infinity,
      costFormula: makeCostFormula(uCfg.base_armor),
      valueFormula: (lvl) => Math.round(BalanceConfig.playerBase.startArmor + lvl * uCfg.base_armor.linearArmor + Math.pow(lvl, uCfg.base_armor.bonusExp))
    }
  }
};

export function getCatBuffStats(dmgLvl = 0, frLvl = 0, ammoLvl = 0, rldLvl = 0) {
  const aStats = UpgradesData.animalStats;
  return {
    damageMult: Math.min(2.20, 1.20 + dmgLvl * 0.06),
    fireRateMult: Math.min(2.20, 1.25 + frLvl * 0.06),
    duration: Math.min(10.0, 5.0 + ammoLvl * 0.5),
    cooldown: Math.max(7.5, 15.0 * aStats.reload_speed.valueFormula(rldLvl))
  };
}

export function getRaccoonDebuffStats(dmgLvl = 0, frLvl = 0, ammoLvl = 0, rldLvl = 0) {
  const aStats = UpgradesData.animalStats;
  const dmgReducePct = Math.min(60, 30 + frLvl * 3);
  return {
    damageTakenMult: 1.25 + dmgLvl * 0.08,
    dmgReducePct,
    outgoingDamageMult: 1 - dmgReducePct / 100,
    duration: Math.min(10.0, 5.0 + ammoLvl * 0.5),
    cooldown: Math.max(7.5, 15.0 * aStats.reload_speed.valueFormula(rldLvl))
  };
}

export function getGuardianDynamicDesc(wData, _upgradesMap = {}) {
  return wData.desc;
}

/**
 * Single source of truth for per-animal skill-specific stat labels & numeric values.
 */
export function getGuardianStatDisplay(wData, statKey, lvl) {
  const inputType = wData.inputType || 'reload';
  const aStats = UpgradesData.animalStats;

  if (inputType === 'buff') {
    if (statKey === 'damage') {
      const s = getCatBuffStats(lvl, 0, 0, 0);
      return { icon: '⚔️', name: 'บัฟดาเมจทีม', text: `+${Math.round((s.damageMult - 1) * 100)}%` };
    }
    if (statKey === 'fire_rate') {
      const s = getCatBuffStats(0, lvl, 0, 0);
      return { icon: '⚡', name: 'บัฟยิงไวทีม', text: `+${Math.round((s.fireRateMult - 1) * 100)}%` };
    }
    if (statKey === 'max_ammo') {
      const s = getCatBuffStats(0, 0, lvl, 0);
      return { icon: '⏳', name: 'ระยะเวลาพร', text: `${s.duration.toFixed(1)} วิ` };
    }
    const s = getCatBuffStats(0, 0, 0, lvl);
    return { icon: '🔄', name: 'คูลดาวน์', text: `${s.cooldown.toFixed(1)} วิ` };
  }

  if (inputType === 'debuff') {
    if (statKey === 'damage') {
      const s = getRaccoonDebuffStats(lvl, 0, 0, 0);
      return { icon: '💀', name: 'ศัตรูโดนแรงขึ้น', text: `+${Math.round((s.damageTakenMult - 1) * 100)}%` };
    }
    if (statKey === 'fire_rate') {
      const s = getRaccoonDebuffStats(0, lvl, 0, 0);
      return { icon: '🛡️', name: 'ลดพลังโจมตีศัตรู', text: `-${s.dmgReducePct}%` };
    }
    if (statKey === 'max_ammo') {
      const s = getRaccoonDebuffStats(0, 0, lvl, 0);
      return { icon: '⏳', name: 'ระยะเวลาคำสาป', text: `${s.duration.toFixed(1)} วิ` };
    }
    const s = getRaccoonDebuffStats(0, 0, 0, lvl);
    return { icon: '🔄', name: 'คูลดาวน์', text: `${s.cooldown.toFixed(1)} วิ` };
  }

  if (inputType === 'mash') {
    if (statKey === 'damage') {
      return { icon: '💥', name: 'ดาเมจคลื่นกลอง', text: `${Math.round(wData.damage * aStats.damage.valueFormula(lvl)).toLocaleString()}` };
    }
    if (statKey === 'fire_rate') {
      return { icon: '🥁', name: 'จังหวะกลอง', text: `${Math.max(0.25, wData.fireRate * aStats.fire_rate.valueFormula(lvl)).toFixed(2)} วิ` };
    }
    if (statKey === 'max_ammo') {
      const decayRate = (wData.hypeDecayPerSec || 18) / (1 + lvl * 0.18);
      return { icon: '⏳', name: 'คงเกจคึกคัก', text: `-${decayRate.toFixed(1)}%/วิ` };
    }
    return { icon: '🌊', name: 'รัศมีช็อกเวฟ', text: `${Math.min(310, 190 + lvl * 12)} px` };
  }

  if (inputType === 'aim') {
    if (statKey === 'damage') {
      return { icon: '🦊', name: 'ดาเมจเก้าหาง', text: `${Math.round(wData.damage * aStats.damage.valueFormula(lvl)).toLocaleString()}` };
    }
    if (statKey === 'fire_rate') {
      return { icon: '🌀', name: 'รัศมีรวบ & ระเบิด', text: `${Math.min(165, 95 + lvl * 8)} px` };
    }
    if (statKey === 'max_ammo') {
      return { icon: '🔥', name: 'ชาร์จสูงสุด', text: `${Math.min(8, 3 + lvl)} ลูก` };
    }
    return { icon: '⏱️', name: 'รีชาร์จ', text: `${Math.max(1.2, (wData.baseReloadTime || 4.2) * aStats.reload_speed.valueFormula(lvl)).toFixed(2)} วิ` };
  }

  if (inputType === 'hold') {
    if (statKey === 'damage') {
      return { icon: '🌈', name: 'ดาเมจพื้นฐาน', text: `${Math.round(wData.damage * aStats.damage.valueFormula(lvl)).toLocaleString()}` };
    }
    if (statKey === 'fire_rate') {
      return { icon: '✨', name: 'ตัวคูณชาร์จเต็ม', text: `${((wData.maxDamageMult || 5.5) + lvl * 0.5).toFixed(1)}×` };
    }
    if (statKey === 'max_ammo') {
      return { icon: '💥', name: 'ขนาดลูกบอลรุ้ง', text: `${Math.min(220, 100 + lvl * 12)}%` };
    }
    return { icon: '🔄', name: 'คูลดาวน์', text: `${Math.max(2.8, (wData.cooldown || 8.5) * aStats.reload_speed.valueFormula(lvl)).toFixed(2)} วิ` };
  }

  // Default: Classic 'reload' guardians
  if (statKey === 'damage') {
    return { icon: '💥', name: 'พลังโจมตี', text: `${Math.round(wData.damage * aStats.damage.valueFormula(lvl)).toLocaleString()}` };
  }
  if (statKey === 'fire_rate') {
    return { icon: '⚡', name: 'ความเร็วการยิง', text: `${Math.max(0.08, wData.fireRate * aStats.fire_rate.valueFormula(lvl)).toFixed(2)} วิ` };
  }
  if (statKey === 'max_ammo') {
    return { icon: '🍞', name: 'ความจุกระสุน', text: `${Math.round(wData.baseAmmo * aStats.max_ammo.valueFormula(lvl)).toLocaleString()}` };
  }
  return { icon: '⏱️', name: 'ความเร็วป้อน', text: `${Math.max(0.40, wData.baseReloadTime * aStats.reload_speed.valueFormula(lvl)).toFixed(2)} วิ` };
}

export const SP_LEVEL_STEP = 20;
export const LIMIT_BREAK_COSTS = [1, 2, 4, 8]; // Star Shards for Tier 1..4 (Lv.20->40->60->80->100)
export const MAX_LIMIT_BREAK_TIER = 4;
export const REBIRTH_POWER_PER_STAR = 0.35; // +35% permanent power per Rebirth Star

export function getBossStarShardDrop(waveNumber = 10) {
  const tier = Math.max(1, Math.floor(waveNumber / 10));
  if (tier <= 4) return Math.pow(2, tier - 1); // W10=1, W20=2, W30=4, W40=8
  return Math.round(8 * Math.pow(1.5, tier - 4)); // W50=12, W60=18, W70=27, ...
}

export function getRebirthCost(rebirthCount = 0) {
  return 16 * Math.pow(2, rebirthCount); // 16, 32, 64, 128, ...
}

export const STAT_RESET_COSTS_BY_LB = [100, 500, 1500, 4000, 10000]; // Coin fee by Limit Break tier (LB 0..4)

export function getStatResetCost(limitBreakTier = 0) {
  const idx = Math.max(0, Math.min(STAT_RESET_COSTS_BY_LB.length - 1, parseInt(limitBreakTier, 10) || 0));
  return STAT_RESET_COSTS_BY_LB[idx];
}

export function getAnimalStatRefund(upgrades, weaponId) {
  const statKeys = ['damage', 'fire_rate', 'max_ammo', 'reload_speed'];
  let totalRefund = 0;
  for (const sk of statKeys) {
    const curLvl = Math.max(0, parseInt(upgrades?.[`${weaponId}_${sk}`], 10) || 0);
    const formula = UpgradesData.animalStats?.[sk]?.costFormula;
    if (formula && curLvl > 0) {
      for (let lvl = 0; lvl < curLvl; lvl++) {
        totalRefund += formula(lvl, weaponId);
      }
    }
  }
  return totalRefund;
}

export function getAnimalProgressionState(saveData, weaponId) {
  const totalLvl = getAnimalTotalLevel(saveData?.upgrades || {}, weaponId);
  const limitBreakTier = Math.max(0, Math.min(MAX_LIMIT_BREAK_TIER, parseInt(saveData?.limitBreaks?.[weaponId], 10) || 0));
  const rebirthCount = Math.max(0, parseInt(saveData?.rebirths?.[weaponId], 10) || 0);
  const canLimitBreakMore = limitBreakTier < MAX_LIMIT_BREAK_TIER;
  const levelCap = (limitBreakTier + 1) * SP_LEVEL_STEP; // 20, 40, 60, 80, (100 = Rebirth req, Endless stat upgrades!)
  const isAtCap = canLimitBreakMore && totalLvl >= levelCap;
  const nextLimitBreakCost = canLimitBreakMore ? (LIMIT_BREAK_COSTS[limitBreakTier] || 16) : 0;
  const nextLevelCap = canLimitBreakMore ? (limitBreakTier + 2) * SP_LEVEL_STEP : levelCap;
  const readyToLimitBreak = canLimitBreakMore && totalLvl >= levelCap;
  const rebirthReqLvl = (MAX_LIMIT_BREAK_TIER + 1) * SP_LEVEL_STEP; // 100
  const rebirthCost = getRebirthCost(rebirthCount);
  const readyToRebirth = !canLimitBreakMore && totalLvl >= rebirthReqLvl;
  const rebirthPowerMult = 1 + rebirthCount * REBIRTH_POWER_PER_STAR;
  return {
    totalLvl,
    limitBreakTier,
    levelCap,
    nextLevelCap,
    isAtCap,
    canLimitBreakMore,
    nextLimitBreakCost,
    readyToLimitBreak,
    rebirthCount,
    rebirthReqLvl,
    rebirthCost,
    readyToRebirth,
    rebirthPowerMult
  };
}

export const SPEED_TIERS = [
  { level: 2, mult: 2, cost: 450, reqHighestWave: 11, bossLabel: 'ผ่านเวฟ 10', name: 'เวทเร่งเวลา 2×' },
  { level: 3, mult: 3, cost: 2500, reqHighestWave: 21, bossLabel: 'ผ่านเวฟ 20', name: 'เวทเร่งเวลา 3×' },
  { level: 4, mult: 4, cost: 12000, reqHighestWave: 31, bossLabel: 'ผ่านเวฟ 30', name: 'เวทเร่งเวลา 4×' }
];

const AUTO_RELOAD_PERK = {
  id: 'auto_reload',
  icon: '🤖',
  name: 'ป้อนอาหารอัตโนมัติ',
  desc: 'เมื่อกระสุนหมดจะรอดีเลย์ 3× ของเวลารีโหลด แล้วรีโหลดให้อัตโนมัติ (ยังกดป้อนเองทันทีได้)'
};

export const GUARDIAN_PERKS = {
  duck: [
    { id: 'split', icon: '🔱', name: 'คลื่นเสียงแยก 3 ทิศ', desc: 'เป่าคลื่นเสียงโซนิคออก 3 ทิศพร้อมกัน (กลาง 100% + ซ้าย/ขวา 50%)' },
    { id: 'homing', icon: '🎯', name: 'คลื่นเสียงติดตาม', desc: 'คลื่นเสียงเลี้ยวโค้งไล่ตามศัตรูอัตโนมัติ (เมื่อรวมกับทะลุแถว สามารถวนกลับมาตีบอส/เป้าหมายเดิมซ้ำได้จนครบ 3 ฮิต!)' },
    { id: 'pierce', icon: '🏹', name: 'คลื่นเสียงทะลุแถว', desc: 'คลื่นเสียงโซนิคพุ่งทะลุศัตรูได้สูงสุด 3 ตัวต่อนัด' },
    AUTO_RELOAD_PERK
  ],
  penguin: [
    { id: 'frost', icon: '❄️', name: 'แช่แข็งชะงัก', desc: 'สะเก็ดน้ำแข็งสโลว์ศัตรูที่โดน 35% นาน 2.0 วิ' },
    { id: 'nova', icon: '🌪️', name: 'พายุหมุน 360°', desc: 'ทุกๆ การยิง 4 ครั้ง จะระเบิดพายุหิมะกระจายรอบตัว 360°' },
    { id: 'mackerel', icon: '🐟', name: 'ปลาแช่แข็งยักษ์', desc: 'แทรกปลาแช่แข็งทะลุ 3 ตัวและผลักศัตรูถอยหลัง' },
    AUTO_RELOAD_PERK
  ],
  capybara: [
    { id: 'wide', icon: '🌋', name: 'บ่อออนเซ็นยักษ์', desc: 'ขยายรัศมีบ่อน้ำพุร้อน +40% และอยู่นานขึ้น +1.5 วิ' },
    { id: 'cluster', icon: '🍊', name: 'ส้มแตกกระจาย', desc: 'เมื่อส้มตกพื้น จะแตกส้มลูกเล็กสร้างบ่อย่อยเพิ่ม 3 จุด' },
    { id: 'steam', icon: '💚', name: 'ไอน้ำฟื้นพลัง', desc: 'ขณะมีบ่อออนเซ็นในสนาม จะฟื้นเลือดคริสตัลต่อเนื่อง' },
    AUTO_RELOAD_PERK
  ],
  shiba: [
    { id: 'wide_beam', icon: '☀️', name: 'ลำแสงกว้างพิเศษ', desc: 'ขยายความกว้างลำแสง +120% และเพิ่มพลังทำลายลำแสง +15%' },
    { id: 'solar_burn', icon: '🔥', name: 'เพลิงสุริยะตกค้าง', desc: 'ศัตรูที่โดนลำแสงติดไฟเผาไหม้รุนแรง (30% ของดาเมจ/วิ นาน 3.0 วิ)' },
    { id: 'adrenaline', icon: '⚡', name: 'ชาร์จไวเมื่อสังหาร', desc: 'ทุกศัตรูที่ตายจากลำแสง (หรือยิงโดนบอส) ลดเวลารอนัดถัดไป 0.35 วิ' },
    AUTO_RELOAD_PERK
  ],
  hamster: [
    { id: 'overload', icon: '⛓️', name: 'สายฟ้าชิ่งทวีคูณ', desc: 'ชิ่งสายฟ้าเพิ่ม +4 เป้าหมาย และชิ่งไกลขึ้น +40%' },
    { id: 'paralysis', icon: '⚡', name: 'สตันนานขึ้น', desc: 'โอกาสสตันเพิ่มเป็น 90% และสตันนานขึ้น +0.45 วิ' },
    { id: 'static', icon: '🌩️', name: 'สนามไฟฟ้าสถิต', desc: 'เป้าหมายแรกจะระเบิดคลื่นไฟฟ้าใส่ศัตรูรอบตัวรัศมี 85px' },
    AUTO_RELOAD_PERK
  ],
  cat: [
    { id: 'jackpot', icon: '🪙', name: 'พรเรียกทรัพย์', desc: 'ระหว่างเปิดพร ศัตรูที่ตายดรอปทองเพิ่ม +40%' },
    { id: 'renewal', icon: '💖', name: 'พรฟื้นฟูคริสตัล', desc: 'กดเปิดพรฟื้น HP ทันที 8% และฟื้นต่อเนื่อง 1.8%/วิ ตลอดช่วงเปิดพร' },
    { id: 'haste', icon: '🔔', name: 'พรเร่งรีโหลด', desc: 'ระหว่างเปิดพร เพื่อนทั้งทีมป้อนอาหาร/รีชาร์จไวขึ้น +35%' },
    { id: 'ward', icon: '🛡️', name: 'พรเกราะทอง', desc: 'ระหว่างเปิดพร คริสตัลได้รับความเสียหายลดลง 25%' }
  ],
  raccoon: [
    { id: 'hex_shatter', icon: '🧊', name: 'คำสาปสโลว์ & ทลายเกราะ', desc: 'ศัตรูที่ติดคำสาปเดินช้าลง 40% และเกราะกายภาพลดลง 50%' },
    { id: 'contagion', icon: '☠️', name: 'คำสาปแพร่ระบาด', desc: 'ศัตรูที่ตายขณะติดคำสาป จะระเบิดพิษและแพร่คำสาปต่อ' },
    { id: 'venom', icon: '🩸', name: 'พิษกัดกร่อน', desc: 'ศัตรูที่ติดคำสาปเสีย HP ต่อเนื่อง 2.5%/วิ (บอส 0.8%/วิ)' },
    { id: 'hex_seal', icon: '⛓️', name: 'คำสาปชะงักตี', desc: 'ศัตรู/บอสที่ติดคำสาปโจมตีช้าลง 30% และศัตรูทั่วไปติดสตัน 0.8 วิเมื่อโดนสาป' }
  ],
  monkey: [
    { id: 'fever', icon: '🔥', name: 'Hype ติดเครื่องไว', desc: 'กดหนึ่งครั้งได้เกจ Hype +50% และเกจลดช้าลงครึ่งหนึ่ง' },
    { id: 'echo', icon: '💥', name: 'คลื่นกระแทกสะท้อน', desc: 'ทุบคลื่นช็อกเวฟซ้ำลูกที่ 2 รัศมีกว้างขึ้น +25% ทันที' },
    { id: 'warcry', icon: '🛡️', name: 'Overdrive ตรึงทัพ', desc: 'Overdrive 100% แรงขึ้น +35% ผลักศัตรูไกลขึ้น +50% และสตัน 1.0 วิ' },
    { id: 'rhythm', icon: '🥁', name: 'จังหวะกลองไม่ตก', desc: 'เกจ Hype จะไม่ลดต่ำกว่า 25% ช่วยรักษารอบทุบกลองต่อเนื่อง' }
  ],
  fox: [
    { id: 'gravity', icon: '🌀', name: 'แรงดึงดูดเก้าหาง', desc: 'รัศมีรวบกว้างขึ้น +30% และดูดศัตรูเข้ากลางแน่นขึ้น' },
    { id: 'foxfire', icon: '🔥', name: 'ทุ่งเพลิงเก้าหาง', desc: 'หลังระเบิดจะทิ้งบ่อเพลิงวิญญาณเผาศัตรูต่ออีก 3.0 วิ' },
    { id: 'seeking', icon: '✨', name: 'ลูกไฟวิญญาณติดตาม', desc: 'ลูกไฟ 9 ทิศจะโค้งติดตามศัตรูที่อยู่ใกล้โดยอัตโนมัติ' },
    { id: 'aftershock', icon: '🌋', name: 'ระเบิดเก้าหางซ้อน', desc: 'หลังระเบิดลูกแรก 0.45 วิ จะเกิดระเบิดเพลิงวิญญาณซ้ำลูกที่ 2 แรง 55%' }
  ],
  unicorn: [
    { id: 'quick', icon: '⚡', name: 'ชาร์จเร็วพิเศษ', desc: 'ลดเวลาชาร์จเต็มลง 45% (จาก 2.0 วิ เหลือ 1.1 วิ) แต่ได้พลังเต็มเท่าเดิม' },
    { id: 'shatter', icon: '🌈', name: 'รุ้งแตกตัว 5 แฉก', desc: 'เมื่อลูกบอลรุ้งสุดระยะหรือขอบจอ จะระเบิดกระจายกระสุนรุ้ง 5 นัดรอบทิศ 360°' },
    { id: 'trail', icon: '✨', name: 'ออร่าสะท้อนสายรุ้ง', desc: 'ศัตรูที่โดนลูกบอลรุ้งถูกผลักแรงขึ้นและสโลว์ 35% นาน 2.5 วิ' },
    { id: 'prism_pierce', icon: '💎', name: 'แสงรุ้งทะลวงมิติ', desc: 'ลูกบอลรุ้งทำดาเมจใส่เกราะเวท 2× และตีบอสแรงขึ้น +35%' }
  ]
};

export function getAnimalTotalLevel(upgradesMap = {}, weaponId) {
  return (upgradesMap[`${weaponId}_damage`] || 0)
    + (upgradesMap[`${weaponId}_fire_rate`] || 0)
    + (upgradesMap[`${weaponId}_max_ammo`] || 0)
    + (upgradesMap[`${weaponId}_reload_speed`] || 0);
}

export function getAnimalPerkState(saveData, weaponId) {
  const perksList = GUARDIAN_PERKS[weaponId] || [];
  const prog = getAnimalProgressionState(saveData, weaponId);
  const earnedSp = Math.min(perksList.length, prog.limitBreakTier);
  const unlockedIds = Array.isArray(saveData?.perks?.[weaponId]) ? saveData.perks[weaponId] : [];
  const availableSp = Math.max(0, earnedSp - unlockedIds.length);
  const nextSpAtLvl = prog.canLimitBreakMore ? prog.levelCap : null;
  return {
    totalLvl: prog.totalLvl,
    earnedSp,
    availableSp,
    unlockedIds,
    nextSpAtLvl,
    perks: perksList,
    progression: prog
  };
}

export function getPerkResetCost(weaponId, unlockedCount = 1) {
  if (unlockedCount <= 0) return 0;
  return Math.round(100 * getAnimalCostMultiplier(weaponId) * unlockedCount);
}

// ---------- Crystal Runes (Gacha with Star Shards, unlocked after clearing W20 / W30 / W40) ----------
export const RUNE_ROLL_COST = 3;
export const RUNE_MAX_LEVEL = 5;
export const RUNE_SLOT_UNLOCK_WAVES = [21, 31, 41]; // Clear W20, W30, W40

export function getUnlockedRuneSlots(highestWave = 1) {
  let slots = 0;
  for (const req of RUNE_SLOT_UNLOCK_WAVES) {
    if (highestWave >= req) slots++;
  }
  return slots;
}

export function getCrystalMilestoneLevel(highestWave = 1) {
  let lvl = 0;
  if (highestWave >= 11) lvl = 1; // W10 cleared: Time Acceleration
  if (highestWave >= 21) lvl = 2; // W20 cleared: Rune Summoning
  return lvl;
}

export function getRuneRollCost(saveData) {
  const owned = saveData?.crystalRunes || {};
  let totalRolls = 0;
  for (const val of Object.values(owned)) {
    totalRolls += Math.max(0, parseInt(val, 10) || 0);
  }
  return Math.min(12, RUNE_ROLL_COST + Math.floor(totalRolls / 5)); // 3, 4, 5 ... 12 (+1 every 5 rolls)
}

export const CRYSTAL_RUNES = [
  {
    id: 'thorns',
    name: 'รูนหนามสะท้อน',
    color: '#fb923c',
    values: [2.0, 2.75, 3.5, 4.25, 5.0],
    formatDesc: (lvl) => {
      const pct = [200, 275, 350, 425, 500][Math.min(4, Math.max(0, lvl - 1))];
      return `ศัตรูที่ตีคริสตัลโดนสะท้อนดาเมจกลับ ${pct}% + เกราะคริสตัล ×3`;
    }
  },
  {
    id: 'aegis',
    name: 'รูนบาเรียฉุกเฉิน',
    color: '#38bdf8',
    values: [2.5, 3.0, 3.5, 4.0, 4.5],
    formatDesc: (lvl) => {
      const sec = [2.5, 3.0, 3.5, 4.0, 4.5][Math.min(4, Math.max(0, lvl - 1))];
      return `เมื่อ HP คริสตัลต่ำกว่า 35% ผลักศัตรูรอบตัวและอมตะ ${sec.toFixed(1)} วิ (1 ครั้ง/รอบ)`;
    }
  },
  {
    id: 'purify',
    name: 'รูนต้านคำสาป',
    color: '#c084fc',
    values: [0.30, 0.40, 0.50, 0.60, 0.70],
    formatDesc: (lvl) => {
      const pct = [30, 40, 50, 60, 70][Math.min(4, Math.max(0, lvl - 1))];
      return `ลดระยะเวลาที่สัตว์ผู้พิทักษ์โดนบอสสตันหรือสโลว์ลง ${pct}%`;
    }
  },
  {
    id: 'vital',
    name: 'รูนชีพจรฟื้นฟู',
    color: '#4ade80',
    values: [0.06, 0.09, 0.12, 0.15, 0.18],
    formatDesc: (lvl) => {
      const pct = [6, 9, 12, 15, 18][Math.min(4, Math.max(0, lvl - 1))];
      return `เมื่อจบแต่ละเวฟ ฟื้นพลังชีวิตคริสตัลทันที ${pct}%`;
    }
  },
  {
    id: 'crit',
    name: 'รูนตาเหยี่ยว',
    color: '#f43f5e',
    values: [0.08, 0.11, 0.14, 0.17, 0.20],
    formatDesc: (lvl) => {
      const pct = [8, 11, 14, 17, 20][Math.min(4, Math.max(0, lvl - 1))];
      return `สัตว์ทุกตัวในทีมได้โอกาสคริติคอล +${pct}% (ความเสียหาย 1.75×)`;
    }
  },
  {
    id: 'bossbane',
    name: 'รูนพิฆาตบอส',
    color: '#ef4444',
    values: [0.12, 0.16, 0.20, 0.25, 0.30],
    formatDesc: (lvl) => {
      const pct = [12, 16, 20, 25, 30][Math.min(4, Math.max(0, lvl - 1))];
      return `สัตว์ทุกตัวทำดาเมจใส่บอสและเกราะเวทแรงขึ้น +${pct}%`;
    }
  },
  {
    id: 'haste',
    name: 'รูนเร่งจังหวะ',
    color: '#fde047',
    values: [0.10, 0.14, 0.18, 0.21, 0.25],
    formatDesc: (lvl) => {
      const pct = [10, 14, 18, 21, 25][Math.min(4, Math.max(0, lvl - 1))];
      return `สัตว์ทุกตัวป้อนอาหารและลดคูลดาวน์สกิลไวขึ้น +${pct}%`;
    }
  },
  {
    id: 'fortune',
    name: 'รูนขุมทรัพย์',
    color: '#fbbf24',
    values: [0.15, 0.21, 0.27, 0.33, 0.40],
    formatDesc: (lvl) => {
      const pct = [15, 21, 27, 33, 40][Math.min(4, Math.max(0, lvl - 1))];
      return `เพิ่มเหรียญทองที่ได้รับจากศัตรูตลอดรอบ +${pct}%`;
    }
  },
  {
    id: 'astral_luck',
    name: 'รูนนำโชคดวงดาว',
    color: '#67e8f9',
    values: [0.10, 0.15, 0.20, 0.25, 0.30],
    formatDesc: (lvl) => {
      const pct = [10, 15, 20, 25, 30][Math.min(4, Math.max(0, lvl - 1))];
      return `เพิ่มโอกาสดรอปผลึกดาวเมื่อเปิดหีบสมบัติสำเร็จ +${pct}%`;
    }
  },
  {
    id: 'storm',
    name: 'รูนสายฟ้าพิทักษ์',
    color: '#a855f7',
    values: [6.0, 5.5, 5.0, 4.5, 4.0],
    formatDesc: (lvl) => {
      const sec = [6.0, 5.5, 5.0, 4.5, 4.0][Math.min(4, Math.max(0, lvl - 1))];
      return `ทุกๆ ${sec.toFixed(1)} วิ คริสตัลผ่าสายฟ้าใส่ศัตรูใกล้สุด + สตัน 1.0 วิ`;
    }
  }
];

export function getCrystalRuneDef(runeId) {
  return CRYSTAL_RUNES.find((r) => r.id === runeId) || null;
}

export function getEquippedRuneEffects(saveData) {
  const unlockedSlots = getUnlockedRuneSlots(saveData?.highestWave || 1);
  const owned = saveData?.crystalRunes || {};
  const equipped = Array.isArray(saveData?.equippedRunes) ? saveData.equippedRunes.slice(0, unlockedSlots) : [];
  const fx = {
    thornsMult: 0,
    aegisDuration: 0,
    purifyPct: 0,
    vitalPct: 0,
    critChance: 0,
    bossbanePct: 0,
    hastePct: 0,
    fortunePct: 0,
    astralLuckPct: 0,
    stormInterval: 0,
    stormLvl: 0
  };
  for (const id of equipped) {
    const lvl = Math.min(RUNE_MAX_LEVEL, Math.max(0, parseInt(owned[id], 10) || 0));
    if (lvl <= 0) continue;
    const def = getCrystalRuneDef(id);
    if (!def) continue;
    const val = def.values[lvl - 1];
    if (id === 'thorns') fx.thornsMult = val;
    else if (id === 'aegis') fx.aegisDuration = val;
    else if (id === 'purify') fx.purifyPct = val;
    else if (id === 'vital') fx.vitalPct = val;
    else if (id === 'crit') fx.critChance = val;
    else if (id === 'bossbane') fx.bossbanePct = val;
    else if (id === 'haste') fx.hastePct = val;
    else if (id === 'fortune') fx.fortunePct = val;
    else if (id === 'astral_luck') fx.astralLuckPct = val;
    else if (id === 'storm') { fx.stormInterval = val; fx.stormLvl = lvl; }
  }
  return fx;
}

export function getCrystalVisualState(saveData) {
  const hpLvl = saveData?.upgrades?.base_hp || 0;
  const armorLvl = saveData?.upgrades?.base_armor || 0;
  const speedLevel = Math.max(1, parseInt(saveData?.speedLevel, 10) || 1);
  const unlockedSlots = getUnlockedRuneSlots(saveData?.highestWave || 1);
  const owned = saveData?.crystalRunes || {};
  const equipped = Array.isArray(saveData?.equippedRunes) ? saveData.equippedRunes.slice(0, unlockedSlots) : [];
  const equippedRuneColors = [];
  for (const id of equipped) {
    if ((parseInt(owned[id], 10) || 0) <= 0) continue;
    const def = getCrystalRuneDef(id);
    if (def?.color) equippedRuneColors.push(def.color);
  }
  return { hpLvl, armorLvl, speedLevel, equippedRuneColors };
}
