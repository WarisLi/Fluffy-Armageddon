/**
 * BalanceConfig.js
 * ศูนย์รวมตัวเลขปรับสมดุลเกมทั้งหมด (Master Balance Knobs)
 * แก้ไขตัวเลขในไฟล์นี้ไฟล์เดียว ระบบอัปเกรด, ราคาสัตว์, จำนวนกองทัพ และความโหดศัตรูจะเปลี่ยนตามทั้งเกมทันที!
 */
export const BalanceConfig = {
  // 1. ฐานคริสตัลเริ่มต้น (Starter Crystal)
  playerBase: {
    startHp: 120,
    startArmor: 0,
    radius: 38,
    maxSlots: 10
  },

  // 2. สายปลดล็อกสัตว์ 3 สาย (สายละ 3 ตัว: ต้องซื้อตัวแรกก่อนถึงซื้อตัวถัดไปได้)
  animalBranches: [
    {
      id: 'classic',
      name: 'ผู้พิทักษ์แห่งวิหาร',
      desc: 'เหล่าผู้พิทักษ์แนวหน้าที่ยืนหยัดปกป้องคริสตัลด้วยพลังโจมตีอันมั่นคง',
      animals: ['penguin', 'capybara', 'shiba']
    },
    {
      id: 'support',
      name: 'ผู้ร่ายพรและคำสาป',
      desc: 'เหล่าผู้ใช้มนตราคอยหยุดยั้งศัตรู เสริมขวัญผองเพื่อน และสาปแช่งกองทัพความมืด',
      animals: ['hamster', 'cat', 'raccoon']
    },
    {
      id: 'rhythm',
      name: 'จ้าวแห่งจังหวะเวท',
      desc: 'เหล่าผู้เชี่ยวชาญพลังเวทอันทรงอานุภาพที่ปลดปล่อยความรุนแรงตามจังหวะการควบคุม',
      animals: ['monkey', 'fox', 'unicorn']
    }
  ],

  // ราคาปลดล็อกรับเลี้ยงสัตว์ร่วมทีม (Guardian Adoption Costs — ปรับเป็นขั้นตาม Tier)
  animalUnlocks: {
    // สาย 1: Classic
    penguin: 300,
    capybara: 2500,
    shiba: 18000,
    // สาย 2: Support & Curse
    hamster: 500,
    cat: 3500,
    raccoon: 12000,
    // สาย 3: Active Rhythm
    monkey: 800,
    fox: 5000,
    unicorn: 30000
  },

  // เงื่อนไขบอสที่ต้องผ่านก่อนรับเลี้ยงสัตว์ขั้น 2 และ 3 (ค่า = highestWave ที่ต้องถึง เช่น ผ่านบอสเวฟ 10 => highestWave >= 11)
  animalBossGates: {
    // ขั้น 1 (เวฟ 1-10): ไม่มีแคปบอส ปลดตามการผ่านเวฟ 1/3/5
    penguin: 1,
    hamster: 1,
    monkey: 1,
    // ขั้น 2 (เวฟ 11-20): ต้องผ่านบอสเวฟ 10 (จอมทัพออร์ค)
    capybara: 11,
    cat: 11,
    fox: 11,
    // ขั้น 3 (เวฟ 21-40): ต้องผ่านบอสเวฟ 20 (มังกรแดงเพลิง) / บอสเวฟ 30 (จอมมารแห่งความมืด)
    raccoon: 21,
    shiba: 21,
    unicorn: 31
  },

  // ตัวคูณราคาอัปเกรดสเตตัสต่อสัตว์แต่ละตัว (แยกจากราคาปลดล็อก เพื่อไม่ให้ค่าอัปเกรดแพงกระโดด)
  animalUpgradeCostMult: {
    duck: 1.0,
    penguin: 1.18,
    hamster: 1.22,
    monkey: 1.28,
    capybara: 1.55,
    cat: 1.65,
    fox: 1.80,
    raccoon: 2.45,
    shiba: 2.75,
    unicorn: 3.10
  },

  // 3. สูตรอัปเกรดไม่จำกัดเลเวล (Endless Upgrades: cost = round(baseCost * (growth^lvl) + lvl * linearCost))
  upgrades: {
    damage: {
      baseCost: 18,
      growth: 1.25,
      linearCost: 16,
      linearPower: 0.22, // +22% ต่อเลเวล
      compoundPower: 1.04 // คูณทบต้น x1.04 ต่อเลเวล
    },
    fire_rate: {
      baseCost: 20,
      growth: 1.26,
      linearCost: 18,
      speedGainPerLevel: 0.13 // ยิงไวขึ้น +13% ต่อเลเวล (สูตร 1 / (1 + lvl * gain))
    },
    max_ammo: {
      baseCost: 14,
      growth: 1.24,
      linearCost: 14,
      gainPerLevel: 0.25 // +25% กระสุนต่อเลเวล
    },
    reload_speed: {
      baseCost: 15,
      growth: 1.24,
      linearCost: 14,
      speedGainPerLevel: 0.13 // ป้อนอาหารไวขึ้น +13% ต่อเลเวล
    },
    base_hp: {
      baseCost: 35,
      growth: 1.24,
      linearCost: 25,
      linearHp: 65,
      bonusPowHp: 12,
      bonusExp: 1.40
    },
    base_armor: {
      baseCost: 45,
      growth: 1.25,
      linearCost: 30,
      linearArmor: 2,
      bonusExp: 1.32
    }
  },

  // 4. จังหวะการบุก & ขนาดกองทัพ (Army Spawning & Pacing)
  waveSpawning: {
    swarmWave1: 10,          // เวฟ 1 มีก็อบลิน 10 ตัว (เปิดเกมสบายๆ ไม่รุมเกินไป)
    swarmBase: 9,            // สูตรเวฟ 2+: round(base + w*perWave + expBase^w)
    swarmPerWave: 6.5,
    swarmExpBase: 1.21,
    maxSwarmPerWave: 420,    // เพดานก็อบลินหลักต่อเวฟระดับกองทัพ
    baseSquadSize: 3,        // ขนาดแถวต่อขบวนเริ่มต้น
    squadSizePerWave: 1.1,
    maxSquadSize: 24,
    squadIntervalBase: 3.0,  // เวลาระหว่างขบวน (วินาที)
    squadIntervalStep: 0.15,
    minSquadInterval: 0.55,
    intermissionSec: 2.4,
    maxActiveEnemies: 360,

    // เวฟที่เริ่มปรากฏตัวของศัตรูแต่ละชนิด (เว้นระยะทุก 2-3 เวฟ)
    unlockWaves: {
      healer_witch: 3,
      phantom_specter: 5,
      goblin_archer: 7,
      kamikaze_slime: 9,
      risen_skeleton: 11,
      skeleton_mage: 12,
      shadow_saboteur: 14,
      shield_orc: 16,
      void_warlock: 18,
      armored_golem: 22,
      imp_carrier: 24,
      frost_catapult: 26,
      astral_splitter: 31,
      mirror_knight: 33,
      void_leech: 35
    }
  },

  // 5. การไต่ระดับความโหดของศัตรูแบบไม่รู้จบ (Endless Enemy Wave Scaling)
  enemyScaling: {
    hpLinear: 0.16,          // (1 + (w-1)*hpLinear) * hpExp^(w-1)
    hpExp: 1.08,
    dmgLinear: 0.10,         // (1 + (w-1)*dmgLinear) * dmgExp^(w-1)
    dmgExp: 1.045,
    speedPerWave: 0.02,      // +2% ความเร็ว/เวฟ
    maxSpeedMult: 2.1,       // สูงสุด 2.1x
    armorScalePerWave: 0.10, // เกราะเพิ่ม 10% ต่อเวฟ
    lateArmorStartWave: 11,  // เวฟ 11+ ตัวไม่มีเกราะเริ่มมีเกราะหนาขึ้นเรื่อยๆ
    lateArmorRate: 0.45,
    rewardPerWave: 0.07,     // เหรียญรางวัลต่อตัวเพิ่ม +7%/เวฟ
    rewardExpStartWave: 15,  // หลังเวฟ 15 เพิ่มโบนัสเหรียญทบต้นเบาๆ เพื่อให้ไต่ถึง W40 ได้ลื่น
    rewardExpBase: 1.045,
    rewardExpCapWave: 60,    // ขยายเพดานโบนัสเหรียญถึง W60 รองรับการไต่ตื่นรู้ 5★ สู่ W60–W70
    endgameWallWave: 40,     // เริ่มไต่ระดับความโหด Endgame หลัง W40 (ตื่นรู้ 5★ เล่นได้ถึง ~W60–W70)
    wallHpExp: 1.055,        // หลัง W40 เลือดศัตรูคูณเพิ่ม 1.055^(w-40)
    wallDmgExp: 1.035,       // หลัง W40 ดาเมจศัตรูคูณเพิ่ม 1.035^(w-40)
    wallArmorPerWave: 1.0    // หลัง W40 เกราะศัตรูเพิ่ม +1.0/เวฟ
  }
};
