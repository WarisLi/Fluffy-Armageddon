/**
 * WeaponsData.js
 * Definitions and stats for "The Fluff Guardians (แก๊งสัตว์ป่วนผู้พิทักษ์)"
 */
export const WeaponsData = {
  duck: {
    id: 'duck',
    name: 'เป็ดน้อยโซนิค',
    shortName: 'เป็ดน้อย',
    feedAction: 'ป้อนขนมปัง',
    desc: 'เป็ดน้อยผู้ร่าเริงแห่งวิหาร ชอบเป่าแตรโซนิคส่งคลื่นเสียงใสพุ่งโจมตีศัตรูอย่างแม่นยำ ยิ่งได้ขนมปังหอมๆ ยิ่งเป่าสนุกไม่หยุด',
    color: '#facc15', // Duck Yellow
    subColor: '#38bdf8', // Sonic Bubble Blue
    icon: '🐥',
    foodIcon: '🍞',
    baseAmmo: 12,        // Starts with 12 shots - calm early pacing, upgradeable to rapid-fire!
    baseReloadTime: 2.0, // 2.0s to feed bread (feels meaningful to upgrade reload speed!)
    fireRate: 0.80,      // ~1.25 shots/sec at Lv.0, upgradeable to rapid-fire!
    damage: 24,
    armorPen: 0.35,
    shieldMult: 0.55,
    range: 410,
    bulletSpeed: 750,
    sound: 'duck_quack',
    counters: ['goblin_swarm', 'kamikaze_slime', 'healer_witch', 'boss_phase3'],
    type: 'bullet'
  },

  penguin: {
    id: 'penguin',
    name: 'เพนกวินพายุหิมะ',
    shortName: 'เพนกวิน',
    feedAction: 'ป้อนปลาสด',
    desc: 'เพนกวินจอมซนจากแดนน้ำแข็ง ขว้างบอลหิมะแตกกระจายเป็นพายุเกล็ดน้ำแข็งเย็นเฉียบพัดกวาดฝูงศัตรูให้หนาวสั่นจนเคลื่อนที่ช้าลง',
    color: '#0284c7', // Ice Blue
    subColor: '#e0f2fe',
    icon: '🐧',
    foodIcon: '🐟',
    baseAmmo: 5,
    baseReloadTime: 2.2,
    fireRate: 1.55,      // Deliberate blizzard slide at Lv.0, upgradeable to slide much faster
    damage: 20, // per ice shard
    armorPen: 0.25,
    shieldMult: 0.70,
    pellets: 9,
    spreadAngle: Math.PI * 0.42, // ~75-degree tight cone so shards hit incoming squads reliably
    range: 315,
    bulletSpeed: 620,
    sound: 'penguin_slide',
    counters: ['goblin_swarm', 'phantom_specter', 'boss_phase3'],
    type: 'spread'
  },

  shiba: {
    id: 'shiba',
    name: 'หมาน้อยชิบะลำแสง',
    shortName: 'หมาชิบะ',
    feedAction: 'ลูบหัวชิบะ',
    desc: 'หมาน้อยชิบะผู้ภักดี เพียงได้ลูบหัวให้กำลังใจก็จะทำหน้าจริงจัง รวบรวมแสงอาทิตย์สีทองปลดปล่อยลำแสงศักดิ์สิทธิ์ทะลวงเกราะแข็งแกร่ง',
    color: '#fbbf24', // Golden Doge
    subColor: '#ffffff',
    icon: '🐕',
    foodIcon: '👋',
    baseAmmo: 1,
    baseReloadTime: 3.0,
    fireRate: 3.4,       // Heavy holy cannon with recharge pause, upgradeable to fire faster
    damage: 240,
    armorPen: 1.0,
    shieldMult: 0.40,
    pierceCount: 999,
    range: 510,
    bulletSpeed: 1900,
    sound: 'shiba_bark',
    counters: ['armored_golem', 'imp_carrier', 'crimson_dragon', 'boss_phase2'],
    type: 'beam'
  },

  capybara: {
    id: 'capybara',
    name: 'คาปิบาร่าออนเซ็น',
    shortName: 'คาปิบาร่า',
    feedAction: 'วางส้มบนหัว',
    desc: 'คาปิบาร่าผู้รักความสงบกับส้มยูซุคู่ใจบนหัว เสกคลื่นน้ำพุร้อนสมุนไพรและส้มยักษ์ตกลงมาหลอมละลายม่านบาเรียเวทมนตร์ของศัตรู',
    color: '#f97316', // Yuzu Orange
    subColor: '#22c55e', // Onsen Green
    icon: '🦫',
    foodIcon: '🍊',
    baseAmmo: 4,
    baseReloadTime: 2.7,
    fireRate: 2.5,       // Lofting mortar shell, upgradeable for rapid bombardment
    damage: 55,
    armorPen: 0.30,
    shieldMult: 1.80,
    puddleDamage: 28,
    puddleRadius: 75,
    puddleDuration: 4.0,
    range: 450,
    shellSpeed: 440,
    sound: 'capybara_splash',
    counters: ['skeleton_mage', 'shield_orc', 'boss_phase1'],
    type: 'mortar'
  },

  hamster: {
    id: 'hamster',
    name: 'หนูแฮมสเตอร์สายฟ้า',
    shortName: 'แฮมสเตอร์',
    feedAction: 'ป้อนเมล็ดทานตะวัน',
    desc: 'หนูแฮมสเตอร์จอมพลังผู้หลงใหลเมล็ดทานตะวัน วิ่งปั่นกงล้อจนเกิดประจุไฟฟ้าชิ่งผ่านฝูงศัตรู ช็อตให้ชะงักงันกลางสนามรบ',
    color: '#a855f7', // Electric Violet
    subColor: '#fef08a',
    icon: '🐹',
    foodIcon: '🌻',
    baseAmmo: 6,
    baseReloadTime: 2.8,
    fireRate: 1.45,      // Wheel charging delay, upgradeable to continuous lightning
    damage: 32,
    armorPen: 0.20,
    shieldMult: 2.50,
    chainCount: 4,
    chainRange: 120,
    stunChance: 0.60,
    stunDuration: 0.48,
    range: 330,
    sound: 'hamster_squeak',
    counters: ['kamikaze_slime', 'skeleton_mage', 'shadow_saboteur', 'boss_phase1'],
    type: 'lightning'
  },

  // --- NEW TACTICAL INPUT GUARDIANS (6-10) ---
  cat: {
    id: 'cat',
    name: 'แมวกวักนำโชค',
    shortName: 'แมวกวัก',
    inputType: 'buff',
    feedAction: 'กดเปิดพรนำโชค',
    desc: 'แมวกวักศักดิ์สิทธิ์ประจำวิหาร กวักอุ้งเท้าร่ายพรแห่งโชคลาภปลุกขวัญกำลังใจให้ผองเพื่อนสัตว์ผู้พิทักษ์ต่อสู้ได้ดุดันและว่องไวยิ่งขึ้น',
    color: '#fde047', // Lucky Gold
    subColor: '#fb7185', // Red-pink collar
    icon: '🐱',
    foodIcon: '🪙',
    baseAmmo: 1,
    baseReloadTime: 14.0, // Cooldown duration
    buffDuration: 5.0,
    buffFireRateMult: 1.25,
    buffDamageMult: 1.20,
    buffGoldMult: 1.15,
    healPctPerSec: 0.008,
    fireRate: 1.6,
    damage: 14,
    armorPen: 0.20,
    shieldMult: 0.80,
    range: 350,
    bulletSpeed: 760,
    sound: 'cat_buff',
    counters: ['goblin_swarm', 'healer_witch'],
    type: 'bullet'
  },

  raccoon: {
    id: 'raccoon',
    name: 'แรคคูนหมอผีคำสาป',
    shortName: 'แรคคูน',
    inputType: 'debuff',
    feedAction: 'กดปล่อยคำสาป',
    desc: 'แรคคูนหมอผีลึกลับผู้เชี่ยวชาญศาสตร์มนตร์ดำ ร่ายวงเวทคำสาปปกคลุมทั่วสมรภูมิ บั่นทอนเรี่ยวแรงและทำให้ศัตรูอ่อนแอลงในพริบตา',
    color: '#a855f7', // Hex Violet
    subColor: '#94a3b8', // Fluffy Raccoon Silver
    icon: '🦝',
    foodIcon: '🔮',
    baseAmmo: 1,
    baseReloadTime: 15.0, // Cooldown duration
    debuffDuration: 5.0,
    debuffSpeedMult: 0.75,
    debuffArmorMult: 0.65,
    debuffDamageTakenMult: 1.25,
    fireRate: 1.7,
    damage: 18,
    armorPen: 0.30,
    shieldMult: 1.20,
    range: 370,
    bulletSpeed: 700,
    sound: 'raccoon_debuff',
    counters: ['healer_witch', 'armored_golem', 'shield_orc'],
    type: 'bullet'
  },

  monkey: {
    id: 'monkey',
    name: 'ลิงจ๋อกลองศึก',
    shortName: 'ลิงตีกลอง',
    inputType: 'mash',
    feedAction: 'กดรัวๆ ปั่นกลอง!',
    desc: 'ลิงจ๋อนักรัวกลองศึกผู้เปี่ยมพลัง ยิ่งรัวกลองให้คึกคักเท่าไร จังหวะกลองยิ่งกึกก้องส่งคลื่นกระแทกรอบวิหารซัดศัตรูให้กระเด็นถอยร่น',
    color: '#f97316', // Drum Orange
    subColor: '#fef08a',
    icon: '🐵',
    foodIcon: '🥁',
    baseAmmo: 100, // Represents max hype gauge 100%
    baseReloadTime: 1.0,
    hypePerPress: 16,
    hypeDecayPerSec: 18,
    overdriveCooldown: 5.0,
    shockwaveRadius: 155,
    fireRate: 1.9, // Base slow passive beat (speeds up dramatically with Hype!)
    damage: 42,
    armorPen: 0.35,
    shieldMult: 1.00,
    range: 170,
    sound: 'monkey_drum',
    counters: ['goblin_swarm', 'kamikaze_slime', 'shield_orc'],
    type: 'shockwave'
  },

  fox: {
    id: 'fox',
    name: 'จิ้งจอกเก้าหาง',
    shortName: 'จิ้งจอก',
    inputType: 'aim',
    feedAction: 'กดปล่อยระเบิดเก้าหาง',
    desc: 'จิ้งจอกวิญญาณผู้สง่างามแห่งเปลวเพลิง ร่ายวงเวทมนตราดูดรวบฝูงศัตรูเข้าสู่ใจกลาง แล้วระเบิดเพลิงเก้าหางแผดเผารอบทิศ',
    color: '#fb7185', // Fox Flame Pink-Red
    subColor: '#fbbf24',
    icon: '🦊',
    foodIcon: '☄️',
    baseAmmo: 3, // Max meteor charges
    baseReloadTime: 7.5, // Seconds per charge recharge
    meteorRadius: 95,
    puddleDuration: 3.5,
    fireRate: 1.7, // Passive mini fireball
    damage: 165,
    armorPen: 0.50,
    shieldMult: 1.40,
    passiveDamage: 20,
    range: 460,
    bulletSpeed: 800,
    sound: 'fox_meteor',
    counters: ['shield_orc', 'skeleton_mage', 'armored_golem'],
    type: 'meteor_aim'
  },

  unicorn: {
    id: 'unicorn',
    name: 'ยูนิคอร์นลำแสงรุ้ง',
    shortName: 'ยูนิคอร์น',
    inputType: 'hold',
    feedAction: 'กดค้างชาร์จแล้วยิง',
    desc: 'ยูนิคอร์นในตำนานแห่งแสงประกาย รวบรวมมนตราจากสายรุ้งก่อตัวเป็นลูกแก้วสีรุ้งขนาดมหึมา กลิ้งพุ่งทะลวงกวาดศัตรูที่ขวางหน้า',
    color: '#e879f9', // Prism Magenta
    subColor: '#38bdf8', // Rainbow Cyan
    icon: '🦄',
    foodIcon: '🌈',
    baseAmmo: 1,
    baseReloadTime: 0.8,
    minChargeTime: 0.25,
    maxChargeTime: 2.0,
    maxDamageMult: 5.5,
    cooldown: 8.5,
    fireRate: 0.2,
    damage: 240,
    armorPen: 0.65,
    shieldMult: 1.50,
    range: 540,
    bulletSpeed: 1150,
    sound: 'unicorn_blast',
    counters: ['armored_golem', 'imp_carrier', 'crimson_dragon', 'boss_phase2'],
    type: 'charge_beam'
  }
};
