/**
 * EnemiesData.js
 * Definitions and stats for "The Demon Lord's Army (กองทัพจอมมาร)"
 */
export const EnemiesData = {
  // Wave 1+: Basic Swarm
  goblin_swarm: {
    id: 'goblin_swarm',
    name: 'ฝูงก็อบลินจิ๋ว',
    hp: 26,
    speed: 52,
    radius: 8,
    armor: 0,
    shield: 0,
    color: '#84cc16', // Goblin Green
    scrapValue: 2,
    damageToBase: 5,
    attackInterval: 1.0,
    desc: 'ทหารแนวหน้าตัวจ้อยของกองทัพมืด ชอบเฮโลถือกระบองบุกเข้ามาเป็นฝูงใหญ่หวังรุมทึ้งคริสตัลศักดิ์สิทธิ์'
  },

  // Wave 2+: Healer Witch
  healer_witch: {
    id: 'healer_witch',
    name: 'แม่มดต้มยา',
    hp: 75,
    speed: 42,
    radius: 13,
    armor: 0,
    shield: 0,
    color: '#10b981', // Emerald Witch
    scrapValue: 5,
    damageToBase: 5,
    attackInterval: 1.5,
    healRadius: 130,
    healAmountPerSec: 22,
    desc: 'แม่มดผู้แบกหม้อปรุงยาเวทมนตร์ติดตัว คอยพ่นไอหมอกสมุนไพรฟื้นฟูบาดแผลให้เหล่าอสูรที่เดินเคียงข้าง'
  },

  // Wave 3+: Phantom Specter (Evasive Ghost)
  phantom_specter: {
    id: 'phantom_specter',
    name: 'วิญญาณหลบหลีก',
    hp: 58,
    speed: 48,
    radius: 10,
    armor: 0,
    shield: 0,
    evasion: 0.35, // 35% dodge chance
    color: '#67e8f9',
    scrapValue: 4,
    damageToBase: 7,
    attackInterval: 1.2,
    desc: 'ดวงวิญญาณเร่ร่อนร่างโปร่งแสง เคลื่อนไหวพริ้วไหวราวสายลมจนการโจมตีทั่วไปมักทะลุผ่านร่างไปได้'
  },

  // Wave 9+: Fast Kamikaze Rusher
  kamikaze_slime: {
    id: 'kamikaze_slime',
    name: 'สไลม์ระเบิดตัวเอง',
    hp: 52,
    speed: 82,
    radius: 9,
    armor: 0,
    shield: 0,
    color: '#f97316',
    scrapValue: 5,
    damageToBase: 40, // Explodes on impact
    desc: 'สไลม์เพลิงอารมณ์ร้อนที่พุ่งทะยานด้วยความเร็วสูง พร้อมจุดชนวนระเบิดตัวเองทันทีที่สัมผัสวิหารคริสตัล'
  },

  // Wave 11+: Risen Skeleton (Emerges from the ground around the Crystal!)
  risen_skeleton: {
    id: 'risen_skeleton',
    name: 'โครงกระดูกผุดจากพื้น',
    hp: 68,
    speed: 44,
    radius: 11,
    armor: 1,
    shield: 0,
    emergeDuration: 1.4,
    color: '#cbd5e1',
    scrapValue: 5,
    damageToBase: 8,
    attackInterval: 1.15,
    desc: 'นักรบโครงกระดูกต้องสาปที่แอบคลานผุดขึ้นมาจากผืนดินรอบวิหารเพื่อเข้าจู่โจมจากระยะประชิดโดยไม่ทันตั้งตัว'
  },

  // Wave 4+: Shadow Saboteur
  shadow_saboteur: {
    id: 'shadow_saboteur',
    name: 'เงาปีศาจป่วนระบบ',
    hp: 90,
    speed: 52,
    radius: 11,
    armor: 1,
    shield: 0,
    color: '#f43f5e',
    scrapValue: 7,
    damageToBase: 0,
    empLockDuration: 4.0,
    desc: 'ภูตเงาเจ้าเล่ห์ผู้เชี่ยวชาญมนตร์ผนึก หากมันแทรกซึมมาถึงวิหารได้จะร่ายคำสาปสะกดให้ผู้พิทักษ์ขยับไม่ได้ชั่วขณะ'
  },

  // Wave 5+: Skeleton Mage (Magic Barrier)
  skeleton_mage: {
    id: 'skeleton_mage',
    name: 'โครงกระดูกกางบาเรีย',
    hp: 85,
    speed: 40,
    radius: 13,
    armor: 1,
    shield: 150, // Sturdy magic barrier
    color: '#c084fc',
    scrapValue: 8,
    damageToBase: 9,
    attackInterval: 1.3,
    desc: 'นักบวชโครงกระดูกผู้ห่อหุ้มร่างด้วยม่านบาเรียเวทมนตร์สีม่วงอันเหนียวแน่น สะท้อนการโจมตีกายภาพทั่วไปได้ง่ายดาย'
  },

  // Wave 16+: Shield Orc (Heavy Frontline Armor)
  shield_orc: {
    id: 'shield_orc',
    name: 'ออร์คถือโล่ยักษ์',
    hp: 260,
    speed: 28,
    radius: 16,
    armor: 8,
    shield: 0,
    ccResist: 0.35,
    color: '#b45309',
    scrapValue: 10,
    damageToBase: 13,
    attackInterval: 1.4,
    desc: 'นักรบออร์คร่างกำยำที่สวมเกราะเหล็กหนาหนักเป็นกำแพงเหล็กแนวหน้า คอยรับแรงกระแทกแทนกองทัพความมืด'
  },

  // Wave 7+: Armored Golem (Heavy Armor)
  armored_golem: {
    id: 'armored_golem',
    name: 'โกเลมหินหุ้มเกราะ',
    hp: 480,
    speed: 21,
    radius: 19,
    armor: 9,
    shield: 0,
    ccResist: 0.60,
    color: '#78716c',
    scrapValue: 15,
    damageToBase: 20,
    attackInterval: 1.6,
    desc: 'ยักษ์ศิลาโบราณที่ถูกปลุกชีพด้วยมนตร์ดำ ร่างกายแข็งแกร่งดุจภูผา เดินย่ำเข้ามาอย่างเชื่องช้าแต่ยากจะทำลาย'
  },

  // Wave 24+: Imp Carrier
  imp_carrier: {
    id: 'imp_carrier',
    name: 'อิมป์ยานแม่',
    hp: 620,
    speed: 18,
    radius: 23,
    armor: 4,
    shield: 0,
    ccResist: 0.45,
    color: '#9333ea',
    scrapValue: 20,
    damageToBase: 15,
    attackInterval: 1.8,
    standoffDistance: 285,
    spawnInterval: 3.0,
    desc: 'อสูรมีปีกขนาดมหึมาที่แบกกรงขังลอยคุมเชิงอยู่รอบนอก คอยปลดปล่อยฝูงสมุนลงสู่สนามรบอย่างไม่ขาดสาย'
  },

  // Wave 7+: Goblin Archer (Ranged Sniper)
  goblin_archer: {
    id: 'goblin_archer',
    name: 'ก็อบลินพลธนูเพลิง',
    hp: 54,
    speed: 46,
    radius: 10,
    armor: 0,
    shield: 0,
    color: '#f97316',
    scrapValue: 4,
    damageToBase: 7,
    attackInterval: 2.1,
    attackRange: 225,
    projectileKind: 'arrow',
    projectileSpeed: 280,
    desc: 'พลแม่นธนูก็อบลินที่ค่อยๆ รุกคืบพร้อมระดมยิงศรเพลิงจากระยะไกล เพื่อเผาผลาญคริสตัลศักดิ์สิทธิ์'
  },

  // Wave 18+: Void Warlock (Ranged + Blink Teleport)
  void_warlock: {
    id: 'void_warlock',
    name: 'จอมเวทมิติมืด',
    hp: 190,
    speed: 36,
    radius: 14,
    armor: 2,
    shield: 110,
    ccResist: 0.25,
    color: '#a855f7',
    scrapValue: 12,
    damageToBase: 14,
    attackInterval: 2.2,
    attackRange: 255,
    projectileKind: 'void_orb',
    projectileSpeed: 240,
    blinkCooldown: 5.5,
    desc: 'จอมเวทผู้ควบคุมรอยแยกแห่งความมืด ระดมยิงลูกแก้วอาคมจากระยะไกลและหายตัววาร์ปหลบหลีกไปมาได้อย่างลึกลับ'
  },

  // Wave 26+: Frost Catapult (Siege Ranged + Chill Turret)
  frost_catapult: {
    id: 'frost_catapult',
    name: 'รถยิงหินเยือกแข็ง',
    hp: 680,
    speed: 19,
    radius: 22,
    armor: 10,
    shield: 0,
    ccResist: 0.50,
    color: '#38bdf8',
    scrapValue: 22,
    damageToBase: 24,
    attackInterval: 3.2,
    attackRange: 300,
    projectileKind: 'frost_boulder',
    projectileSpeed: 210,
    chillDuration: 3.0,
    desc: 'เครื่องจักรสงครามหุ้มเกราะจากแดนเหมันต์ ยิงก้อนศิลาน้ำแข็งจากระยะไกลแผ่ไอเย็นให้เหล่าผู้พิทักษ์เคลื่อนไหวเชื่องช้าลง'
  },

  // Wave 31+: Astral Splitter (Splits into 3 fast Star-Mites on death!)
  astral_splitter: {
    id: 'astral_splitter',
    name: 'สไลม์ดาราแยกตัว',
    hp: 210,
    speed: 46,
    radius: 13,
    armor: 2,
    shield: 80,
    splitCount: 3,
    color: '#38bdf8',
    scrapValue: 11,
    damageToBase: 12,
    attackInterval: 1.1,
    desc: 'สิ่งมีชีวิตผลึกดาราจากฟากฟ้าอันไกลโพ้น เมื่อร่างหลักถูกทำลายจะแตกกระจายเป็นร่างย่อยพุ่งเข้าจู่โจมต่อทันที'
  },

  // Wave 33+: Mirror Knight (Hybrid Heavy Armor + Magic Barrier)
  mirror_knight: {
    id: 'mirror_knight',
    name: 'อัศวินกระจกมิติ',
    hp: 520,
    speed: 27,
    radius: 16,
    armor: 10,
    shield: 260,
    ccResist: 0.40,
    color: '#bae6fd',
    scrapValue: 16,
    damageToBase: 18,
    attackInterval: 1.4,
    desc: 'อัศวินต้องสาปในชุดเกราะผลึกแก้ว ผสานทั้งเกราะเหล็กอันแข็งแกร่งและม่านบาเรียเวทมนตร์เข้าไว้ด้วยกัน'
  },

  // Wave 35+: Void Leech (Ranged Mana-Drain Jellyfish)
  void_leech: {
    id: 'void_leech',
    name: 'ปรสิตดูดมานา',
    hp: 260,
    speed: 42,
    radius: 12,
    armor: 2,
    shield: 140,
    color: '#e879f9',
    scrapValue: 14,
    damageToBase: 13,
    attackInterval: 2.5,
    attackRange: 245,
    projectileKind: 'void_drain',
    projectileSpeed: 265,
    chillDuration: 2.8,
    desc: 'อสูรแมงกะพรุนแห่งห้วงความว่างเปล่า ส่งคลื่นดูดกลืนพลังเวทจากระยะไกลทำให้เหล่าผู้พิทักษ์อ่อนล้าและเชื่องช้าลง'
  },

  // Boss Wave 10: Giant Orc Warlord
  orc_warlord: {
    id: 'orc_warlord',
    name: 'ออร์คนักรบยักษ์',
    isBoss: true,
    hp: 2600,
    speed: 24,
    radius: 30,
    armor: 6,
    shield: 0,
    ccResist: 0.65,
    color: '#65a30d',
    scrapValue: 100,
    damageToBase: 20,
    attackInterval: 1.6,
    throwRange: 310,
    throwInterval: 3.8,
    projectileKind: 'spiked_club',
    projectileSpeed: 250,
    stunSlotDuration: 2.5,
    desc: 'จอมทัพออร์คร่างมหึมาผู้เกรี้ยวกราด เดินบุกเข้ามาพร้อมเขวี้ยงกระบองหนามยักษ์กระแทกให้เหล่าผู้พิทักษ์มึนงงจนตั้งตัวไม่ติด'
  },

  // Boss Wave 20: The Crimson Dragon
  crimson_dragon: {
    id: 'crimson_dragon',
    name: 'มังกรแดงเพลิง',
    isBoss: true,
    hp: 4500,
    speed: 22,
    radius: 36,
    armor: 8,
    shield: 1200,
    ccResist: 0.70,
    color: '#ef4444',
    scrapValue: 140,
    damageToBase: 26,
    attackInterval: 1.5,
    throwRange: 340,
    throwInterval: 3.4,
    projectileKind: 'dragon_fireball',
    projectileSpeed: 240,
    chillDuration: 2.2,
    desc: 'มังกรแดงเพลิงโบราณผู้ครองน่านฟ้า โฉบวนเหนือสมรภูมิพร้อมพ่นลูกไฟเพลิงแผดเผาคริสตัลและแผ่ไอร้อนบั่นทอนกำลังผู้พิทักษ์'
  },

  // Boss Wave 30+: The Demon Lord
  demon_lord: {
    id: 'demon_lord',
    name: 'จอมมารแห่งความมืด',
    isBoss: true,
    hp: 9000,
    speed: 19,
    radius: 38,
    armor: 12,
    shield: 2400,
    ccResist: 0.75,
    color: '#7f1d1d',
    scrapValue: 220,
    damageToBase: 35,
    attackInterval: 1.4,
    throwRange: 360,
    throwInterval: 3.4,
    projectileKind: 'demon_meteor',
    projectileSpeed: 230,
    stunSlotDuration: 2.0,
    desc: 'ราชาปีศาจผู้ปกครองกองทัพความมืด ปลดปล่อยอุกกาบาตคำสาปผนึกผู้พิทักษ์ ยิ่งบาดเจ็บหนักยิ่งปลุกความบ้าคลั่งและเรียกกองทัพสมุนเข้าถล่ม'
  },

  // Boss Wave 40+: The Astral Sovereign (Biome 4 Cosmic Overlord)
  astral_sovereign: {
    id: 'astral_sovereign',
    name: 'ราชันย์มิติ',
    isBoss: true,
    hp: 15500,
    speed: 21,
    radius: 40,
    armor: 16,
    shield: 4800,
    ccResist: 0.80,
    color: '#38bdf8',
    scrapValue: 350,
    damageToBase: 58,
    attackInterval: 1.3,
    throwRange: 440,
    throwInterval: 2.8,
    projectileKind: 'astral_orb',
    projectileSpeed: 285,
    stunSlotDuration: 2.2,
    chillDuration: 2.8,
    blinkCooldown: 5.5,
    desc: 'ผู้ครองบัลลังก์แห่งห้วงมิติดวงดาว วาร์ปผ่านรอยแยกมิติ เปิดประตูเรียกสมุน และในร่างสุดท้ายจะชาร์จ "ลูกพลังงานดารา" ที่ต้องรีบทำลายก่อนถึงคริสตัล!'
  }
};
