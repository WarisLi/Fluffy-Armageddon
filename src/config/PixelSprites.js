import { SpriteCache } from '../systems/SpriteCache.js';
import { CustomPixelSprites, CustomEnemySprites } from './CustomPixelSprites.js';

const _customSpriteImages = {};
const _customEnemyImages = {};
if (typeof Image !== 'undefined') {
  if (CustomPixelSprites) {
    for (const [key, dataUri] of Object.entries(CustomPixelSprites)) {
      if (!dataUri) continue;
      const img = new Image();
      img.onload = () => {
        if (SpriteCache && SpriteCache.cache) {
          for (const ck of [...SpriteCache.cache.keys()]) {
            if (ck.includes(`:${key}`)) SpriteCache.cache.delete(ck);
          }
        }
      };
      img.src = dataUri;
      _customSpriteImages[key] = img;
    }
  }
  if (CustomEnemySprites) {
    for (const [key, dataUri] of Object.entries(CustomEnemySprites)) {
      if (!dataUri) continue;
      const img = new Image();
      img.onload = () => {
        if (SpriteCache && SpriteCache.cache) {
          for (const ck of [...SpriteCache.cache.keys()]) {
            if (ck.includes(`:${key}`)) SpriteCache.cache.delete(ck);
          }
        }
      };
      img.src = dataUri;
      _customEnemyImages[key] = img;
    }
  }
}

/**
 * PixelSprites.js
 * Handcrafted 16-bit / Wizard-of-Legend style pixel matrices and frame painters
 * baked into SpriteCache for razor-sharp 2x integer pixel rendering at 60 FPS.
 */

const PAL = {
  // Outlines & shadows
  K: '#0e0918', // Deep ink outline
  D: '#1e162e', // Dark slate shadow
  S: '#334155', // Mid steel
  M: '#64748b', // Light steel
  W: '#f8fafc', // Pure highlight white
  G: '#fbbf24', // Gold trim
  g: '#b45309', // Dark gold / bronze
  O: '#f97316', // Bright orange
  o: '#9a3412', // Burnt orange / wood
  B: '#78350f', // Deep wood brown
  R: '#ef4444', // Crimson red
  r: '#991b1b', // Dark crimson
  P: '#f472b6', // Pastel pink
  p: '#be185d', // Deep pink
  C: '#38bdf8', // Arcane cyan
  c: '#0284c7', // Deep cyan / ice
  L: '#bae6fd', // Pale ice cyan
  V: '#a855f7', // Arcane violet
  v: '#581c87', // Deep violet
  U: '#3b0764', // Abyssal purple
  Y: '#fde047', // Bright yellow
  y: '#ca8a04', // Ochre yellow
  E: '#34d399', // Emerald glow
  e: '#047857', // Dark emerald
  N: '#84cc16', // Goblin lime
  n: '#4d7c0f', // Olive shadow
  T: '#fef3c7', // Cream fur / bone
  t: '#d97706', // Amber / shiba fur
  H: '#a16207', // Capybara brown
  h: '#713f12', // Dark fur shadow
  Z: '#181424', // Obsidian black wing body
  J: '#322a45', // Dark charcoal wing highlight
  j: '#0d0a14'  // Abyssal wing shade
};

// -------------------- GUARDIAN ANIMALS (3/4 Side Profile & Size Contrast) --------------------

// 1. Duck Paladin: Standing 3/4 side profile facing right (knight helm + pink plume + orange beak)
const DUCK_BASE = [
  '.....KKKK........',
  '....KPPPPK.......',
  '...KPKMMMMK......',
  '...KMMMMMMMMK....',
  '..KMMGGGGGGMK....',
  '..KYYYYYKWKYK....',
  '..KYPPYYYYOOOK...',
  '.KYYYYYYYYOOOK...',
  '.KYYYYTTTYYKK....',
  'KYYTTTTTTTTYK....',
  'KYYYYYYYYYYK.....',
  '.KKYYYYYYYKK.....',
  '...KKOOKKOOK.....',
  '....KooKKooK.....'
];

// 2. Warrior Hamster: Visibly TINY & compact furball (~12x9) with red headband & blush
const HAMSTER_BASE = [
  '..KK...KK...',
  '.KPKKKKTPK..',
  '.KRRRRRRRRK.',
  'KtttKWKtttK.',
  'KttPPTTTTKK.',
  'KttttttttK..',
  '.KTTTTTTK...',
  '..KK..KK....'
];

// 3. Blizzard Penguin: 3/4 side-profile standing penguin with cyan scarf & round tummy
const PENGUIN_BASE = [
  '....KKKKKK......',
  '...KDDDDDDK.....',
  '..KDDDDDDDDK....',
  '..KDDDWWKWKWK...',
  '..KDDDTTKKOOOK..',
  '..KCCCCCCCCCCK..',
  '.KcCCWWWWWWWWcK.',
  '.KDDWWWWWWWWWWK.',
  '.KDDKDDWWWWWWWK.',
  '.KDDDDKWWWWWWWK.',
  '..KDDDDWWWWWWK..',
  '...KDDDDDDDDK...',
  '...KKOOKKOOKK...',
  '....KooKKooK....'
];

// 4. Golden Shiba Inu: Full 3/4 side profile 4-legged dog with curly tail, red bandana & white socks!
const SHIBA_BASE = [
  '.........KKK...KKK..',
  '........KtPKK.KtPK..',
  '........KtttttttttK.',
  '........KttttWWtttK.',
  '..KKK...KttttKWKTTTK',
  '.KtTK..KttttttTTTTKK',
  '.KttK.KttttttTTTTTK.',
  'KtttKKtKKKKRRRRRRK..',
  'KttttttttttTRRRRK...',
  'KttttttttttTTTTTK...',
  '.KTTTTTTTTTTTTTTK...',
  '.KKtttKK..KKtttKK...',
  '..KtttK....KtttK....',
  '..KTTTK....KTTTK....',
  '...KKK......KKK.....'
];

// 5. Zen Onsen Capybara: Proper side-profile boxy capybara loaf relaxing in cedar tub with Yuzu on head!
const CAPYBARA_BASE = [
  '........KEEEeK......',
  '.......KOOOOOOK.....',
  '.......KOYOOOOK.....',
  '....KhKKKKKKKKKKK...',
  '...KHHHHHHHHHHHHHK..',
  '...KHHHHHHKKKHHHHKK.',
  '..KHHHHHHPPHHHHHHHK.',
  '..KHHHHHHHHHHHHHhhK.',
  '.KKKKKHHHHHHHHKKKK..',
  '.KCCCCHHHHHHHHCCCCK.',
  '.KLLLLCCCCCCCCLLLLK.',
  '.KBBBBBBBBBBBBBBBBK.',
  '.KooBooooBBooooBooK.',
  '..KKKKKKKKKKKKKKKK..'
];

// -------------------- 64x64 HIGH-DETAIL PIXEL PAINTER --------------------

class PixelPainter64 {
  constructor() {
    this.canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    if (this.canvas) {
      this.canvas.width = 64;
      this.canvas.height = 64;
      this.ctx = this.canvas.getContext('2d');
      this.ctx.imageSmoothingEnabled = false;
    } else {
      this.ctx = null;
    }
  }

  px(x, y, color) {
    if (!this.ctx) return;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x + 32), Math.round(y + 32), 1, 1);
  }

  rect(x, y, w, h, color) {
    if (!this.ctx) return;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x + 32), Math.round(y + 32), Math.round(w), Math.round(h));
  }

  ellipse(cx, cy, rx, ry, color) {
    if (!this.ctx) return;
    this.ctx.fillStyle = color;
    const x0 = Math.floor(cx - rx);
    const x1 = Math.ceil(cx + rx);
    const y0 = Math.floor(cy - ry);
    const y1 = Math.ceil(cy + ry);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        if (nx * nx + ny * ny <= 1.0) {
          this.ctx.fillRect(Math.round(x + 32), Math.round(y + 32), 1, 1);
        }
      }
    }
  }

  shadedEllipse(cx, cy, rx, ry, base, shadow, highlight) {
    this.ellipse(cx, cy, rx, ry, shadow);
    this.ellipse(cx - 0.5, cy - 0.8, Math.max(1, rx - 1.2), Math.max(1, ry - 1.2), base);
    if (highlight) {
      this.ellipse(cx - rx * 0.28, cy - ry * 0.35, Math.max(1, rx * 0.48), Math.max(1, ry * 0.36), highlight);
    }
  }

  tri(x1, y1, x2, y2, x3, y3, color) {
    if (!this.ctx) return;
    const minX = Math.floor(Math.min(x1, x2, x3));
    const maxX = Math.ceil(Math.max(x1, x2, x3));
    const minY = Math.floor(Math.min(y1, y2, y3));
    const maxY = Math.ceil(Math.max(y1, y2, y3));
    const edge = (ax, ay, bx, by, px, py) => (px - ax) * (by - ay) - (py - ay) * (bx - ax);
    this.ctx.fillStyle = color;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const w1 = edge(x1, y1, x2, y2, x, y);
        const w2 = edge(x2, y2, x3, y3, x, y);
        const w3 = edge(x3, y3, x1, y1, x, y);
        if ((w1 >= 0 && w2 >= 0 && w3 >= 0) || (w1 <= 0 && w2 <= 0 && w3 <= 0)) {
          this.ctx.fillRect(Math.round(x + 32), Math.round(y + 32), 1, 1);
        }
      }
    }
  }

  eye(x, y, r = 2.6, iris = '#0e0918') {
    this.ellipse(x, y, r, r, '#0e0918');
    if (iris !== '#0e0918') this.ellipse(x, y + 0.4, r - 0.8, r - 0.8, iris);
    this.rect(x - 1, y - 1, 2, 2, '#ffffff');
    this.rect(x + 1, y + 1, 1, 1, '#e2e8f0');
  }

  capsule(x1, y1, x2, y2, r, color) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 2));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      this.ellipse(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, r, r, color);
    }
  }

  diamond(cx, cy, rx, ry, color) {
    if (!this.ctx) return;
    this.ctx.fillStyle = color;
    for (let dy = Math.floor(-ry); dy <= Math.ceil(ry); dy++) {
      for (let dx = Math.floor(-rx); dx <= Math.ceil(rx); dx++) {
        if (Math.abs(dx) / rx + Math.abs(dy) / ry <= 1.0) {
          this.ctx.fillRect(Math.round(cx + dx + 32), Math.round(cy + dy + 32), 1, 1);
        }
      }
    }
  }

  ribbon(pts, color) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1, r1] = pts[i];
      const [x2, y2, r2] = pts[i + 1];
      const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 2.5));
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        const r = r1 + (r2 - r1) * t;
        this.ellipse(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, r, r * 0.85, color);
      }
    }
  }

  applyOutlineAndBlit(targetCtx, outlineHex = '#0e0918') {
    if (!this.ctx || !this.canvas) return;
    const img = this.ctx.getImageData(0, 0, 64, 64);
    const d = img.data;
    const out = new Uint8ClampedArray(d);
    const r = parseInt(outlineHex.slice(1, 3), 16);
    const g = parseInt(outlineHex.slice(3, 5), 16);
    const b = parseInt(outlineHex.slice(5, 7), 16);

    for (let y = 1; y < 63; y++) {
      for (let x = 1; x < 63; x++) {
        const idx = (y * 64 + x) * 4;
        if (d[idx + 3] > 20) continue;
        const n = d[((y - 1) * 64 + x) * 4 + 3] > 20;
        const s = d[((y + 1) * 64 + x) * 4 + 3] > 20;
        const w = d[(y * 64 + (x - 1)) * 4 + 3] > 20;
        const e = d[(y * 64 + (x + 1)) * 4 + 3] > 20;
        if (n || s || w || e) {
          out[idx] = r; out[idx + 1] = g; out[idx + 2] = b; out[idx + 3] = 255;
        }
      }
    }
    img.data.set(out);
    this.ctx.putImageData(img, 0, 0);
    targetCtx.imageSmoothingEnabled = false;
    targetCtx.drawImage(this.canvas, -32, -32);
  }
}

export function paintAnimalSprite(ctx, weaponKey, phase) {
  const step = Math.sin(phase * Math.PI * 2);
  const by = step > 0 ? -2 : 0;
  const legL = step > 0 ? -1 : 1;
  const legR = step > 0 ? 1 : -1;

  // If a custom 64x64 transparent PNG exists in assets/sprites/<weaponKey>_64.png, render it crisply with animated bobbing!
  const customImg = _customSpriteImages[weaponKey];
  if (customImg && customImg.complete && customImg.naturalWidth > 0) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(customImg, -32, -32 + by, 64, 64);
    ctx.restore();
    return;
  }

  const p = new PixelPainter64();
  if (!p.ctx) return;

  if (weaponKey === 'duck') {
    // Smooth 64x64 Sonic Duck (Variant 2A — matched to Style A Artwork: Crimson Brass-Trimmed Scarf, Crystal Brooch & Wood-Brass Megaphone!)
    const flutter = step * 1.4;
    // 1. Flowing S-curve crimson scarf trailing behind with brass embroidered end
    p.ribbon([[-8, -2 + by, 3.1], [-15, -4.5 + by + flutter * 0.5, 3.3], [-22, -2.5 + by + flutter, 3.1], [-26.5, 1 + by + flutter, 2.3]], '#7f1d1d');
    p.ribbon([[-8, -3 + by, 2.7], [-15, -5.5 + by + flutter * 0.5, 2.9], [-22, -3.5 + by + flutter, 2.7], [-26, -0.4 + by + flutter, 1.9]], '#b93838');
    p.ribbon([[-14, -5.8 + by + flutter * 0.5, 1.2], [-21, -4.2 + by + flutter, 1.1]], '#dc5c5c');
    p.capsule(-25.5, -1.0 + by + flutter, -27, 1.5 + by + flutter, 1.4, '#c89b54');
    p.capsule(-25.7, -0.8 + by + flutter, -26.5, 0.8 + by + flutter, 0.7, '#fde68a');

    // 2. Curved orange webbed duck feet (back + stepping front)
    p.capsule(-9, 10 + by + legL, -11, 14.5 + by + legL, 1.3, '#c2410c');
    p.ellipse(-9.5, 15 + by + legL, 4.2, 1.6, '#ea580c');
    p.ellipse(-9.5, 14.5 + by + legL, 3.2, 1.0, '#fb923c');

    p.capsule(1, 10 + by + legR, 3, 15 + by + legR, 1.4, '#c2410c');
    p.ellipse(5, 15.5 + by + legR, 4.8, 1.7, '#ea580c');
    p.ellipse(5.5, 15 + by + legR, 3.5, 1.0, '#fb923c');

    // 3. Cute curved upturned fluffy tail feathers
    p.capsule(-12, 4 + by, -18, -0.5 + by, 2.6, '#d97706');
    p.capsule(-12, 3 + by, -17.5, -1.2 + by, 2.0, '#facc15');
    p.capsule(-14, 2 + by, -18.5, -2.0 + by, 1.1, '#fef08a');

    // 4. Plump soft-shaded yellow body + soft cream tummy
    p.shadedEllipse(-4, 4.5 + by, 11.5, 9.5, '#fde047', '#d97706', '#fef9c3');
    p.ellipse(-1.5, 6.5 + by, 7.2, 5.8, '#fef9c3');

    // 5. Crimson scarf wrap around neck + hanging front drape with brass trim
    p.ribbon([[-12.5, -3.5 + by, 2.5], [-5, -2 + by, 2.7], [3, -3 + by, 2.3]], '#7f1d1d');
    p.ribbon([[-12, -4.2 + by, 2.1], [-5, -2.8 + by, 2.3], [2.5, -3.6 + by, 1.9]], '#b93838');
    p.ribbon([[0.5, -2 + by, 2.4], [2.2, 3.5 + by, 2.3], [1.2, 8.5 + by, 2.0]], '#9e2a2b');
    p.capsule(-0.4, 8.2 + by, 2.8, 8.6 + by, 1.1, '#c89b54');
    p.capsule(0.2, 8.0 + by, 2.2, 8.2 + by, 0.6, '#fde68a');

    // 6. Faceted Diamond Sanctuary Crystal Brooch (sky-blue in antique brass bezel)
    p.diamond(-9.2, -2.4 + by, 3.6, 4.8, '#78350f');
    p.diamond(-9.2, -2.4 + by, 3.1, 4.2, '#c89b54');
    p.diamond(-9.2, -2.4 + by, 2.2, 3.2, '#0284c7');
    p.diamond(-9.5, -2.8 + by, 1.7, 2.4, '#38bdf8');
    p.diamond(-9.8, -3.4 + by, 0.9, 1.3, '#e0f2fe');

    // 7. Soft round duckling head + curved head feather tuft
    p.shadedEllipse(-4, -11.8 + by, 9.8, 8.8, '#fde047', '#d97706', '#fef9c3');
    p.capsule(-5.5, -19.5 + by, -4.2, -23.2 + by, 1.3, '#facc15');
    p.capsule(-8.2, -18.5 + by, -7.8, -21.4 + by, 1.1, '#eab308');
    p.capsule(-5.5, -20.0 + by, -4.5, -22.6 + by, 0.7, '#fef08a');

    // 8. Expressive glossy dark eye + subtle warm cream-peach cheek (no loud pink)
    p.ellipse(-6.2, -9.6 + by, 2.8, 1.9, '#fed7aa');
    p.ellipse(-2.2, -13.8 + by, 2.5, 2.7, '#1c120d');
    p.ellipse(-2.0, -13.4 + by, 1.6, 1.8, '#3b2316');
    p.ellipse(-2.8, -14.7 + by, 0.95, 0.95, '#ffffff');

    // 9. Smooth curved open orange duck bill blowing into megaphone
    p.capsule(3.5, -12.2 + by, 9.2, -14.0 + by, 1.7, '#ea580c');
    p.capsule(3.8, -12.8 + by, 8.8, -14.4 + by, 1.0, '#fdba74');
    p.capsule(3.2, -10.0 + by, 8.2, -9.2 + by, 1.4, '#c2410c');
    p.capsule(3.8, -10.3 + by, 7.6, -9.8 + by, 0.8, '#fb923c');

    // 10. Ornate Curved Wood-and-Brass Megaphone Horn
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const hx = 7.5 + t * 16.5;
      const hy = -11.2 + by - t * 2.2;
      const hr = 1.8 + Math.pow(t, 1.55) * 7.8;
      const outerCol = t < 0.42 ? '#6b3818' : '#9a6b24';
      const midCol = t < 0.42 ? '#92400e' : '#c89b54';
      const hiCol = t < 0.42 ? '#b45309' : '#fde68a';
      p.ellipse(hx, hy, hr * 0.45, hr, outerCol);
      p.ellipse(hx - 0.2, hy - hr * 0.12, hr * 0.36, hr * 0.82, midCol);
      p.ellipse(hx - 0.3, hy - hr * 0.35, hr * 0.25, hr * 0.38, hiCol);
    }
    p.ellipse(14.5, -12.1 + by, 1.3, 4.4, '#78350f');
    p.ellipse(14.5, -12.1 + by, 0.9, 4.0, '#fde68a');
    p.ellipse(24.0, -13.4 + by, 3.8, 9.6, '#c89b54');
    p.ellipse(23.8, -13.4 + by, 3.0, 8.4, '#6b3818');
    p.ellipse(23.4, -13.4 + by, 2.1, 6.8, '#36180a');
    // Curved horn handle underneath
    p.capsule(9.5, -9.0 + by, 13.5, -7.5 + by, 1.1, '#9a6b24');
    p.capsule(13.5, -7.5 + by, 15.2, -9.8 + by, 1.0, '#c89b54');

    // 11. Fluffy yellow wing reaching up to grip horn
    p.ribbon([[-4, 1.5 + by, 3.4], [2, -2.5 + by, 3.2], [8.5, -7.5 + by, 2.5]], '#d97706');
    p.ribbon([[-4, 0.8 + by, 2.8], [2, -3.2 + by, 2.6], [8.5, -8.0 + by, 2.0]], '#fde047');
    p.ribbon([[0, -2.8 + by, 1.4], [6.5, -7.2 + by, 1.2]], '#fef9c3');
  } else if (weaponKey === 'penguin') {
    // Smooth 64x64 Blizzard Penguin (matched to Style A Artwork: Espresso Baby Penguin, Flowing Crimson Brass-Trimmed Scarf, Crystal Brooch & Frost Snowball!)
    const flutter = step * 1.5;
    const wy = step * 1.6;

    // 1. Dual flowing crimson scarf tails streaming high behind (-X) with brass fringe
    p.ribbon([[-7, -7.5 + by, 2.5], [-14, -13.5 + by + flutter * 0.6, 2.6], [-21, -17.5 + by + flutter, 2.3], [-25.5, -17.0 + by + flutter, 1.7]], '#7f1d1d');
    p.ribbon([[-7, -8.2 + by, 2.0], [-14, -14.2 + by + flutter * 0.6, 2.1], [-21, -18.2 + by + flutter, 1.8], [-25, -17.6 + by + flutter, 1.3]], '#b93838');
    p.capsule(-24.8, -18.2 + by + flutter, -27.2, -17.2 + by + flutter, 1.0, '#c89b54');
    p.capsule(-25.2, -18.2 + by + flutter, -26.8, -17.6 + by + flutter, 0.5, '#fde68a');

    p.ribbon([[-8, -5.5 + by, 2.2], [-15, -9.8 + by + flutter * 0.8, 2.3], [-22, -12.0 + by + flutter * 1.1, 2.0], [-26.5, -10.8 + by + flutter * 1.1, 1.5]], '#7f1d1d');
    p.ribbon([[-8, -6.2 + by, 1.8], [-15, -10.4 + by + flutter * 0.8, 1.9], [-22, -12.6 + by + flutter * 1.1, 1.6], [-26, -11.4 + by + flutter * 1.1, 1.1]], '#9e2a2b');
    p.capsule(-25.8, -11.8 + by + flutter * 1.1, -28.0, -10.4 + by + flutter * 1.1, 0.95, '#c89b54');
    p.capsule(-26.0, -11.8 + by + flutter * 1.1, -27.5, -10.8 + by + flutter * 1.1, 0.45, '#fde68a');

    // 2. Waddling charcoal-brown webbed feet
    p.capsule(-8, 12 + by + legL, -10.5, 16.5 + by + legL, 1.4, '#3b322c');
    p.ellipse(-10.5, 17.2 + by + legL, 3.8, 1.6, '#574b42');
    p.ellipse(-10.5, 16.7 + by + legL, 2.6, 0.9, '#786b62');

    p.capsule(2, 12.5 + by + legR, 4, 17 + by + legR, 1.4, '#3b322c');
    p.ellipse(5.5, 17.5 + by + legR, 4.4, 1.6, '#574b42');
    p.ellipse(5.8, 17.0 + by + legR, 3.0, 0.9, '#786b62');

    // 3. Back balance flipper cleanly below scarf tails (-X) + cute tiny upturned tail
    p.capsule(-9, 10 + by, -14, 12.5 + by, 2.0, '#29221e');
    p.capsule(-9.5, 9.5 + by, -13.2, 11.8 + by, 1.3, '#443a34');
    p.ribbon([[-7, 0.2 + by, 3.1], [-14.0, -2.5 + by - wy * 0.6, 2.7], [-20.5, -5.2 + by - wy * 0.9, 1.8]], '#29221e');
    p.ribbon([[-7, 0.7 + by, 2.4], [-14.0, -1.8 + by - wy * 0.6, 2.0], [-19.8, -4.6 + by - wy * 0.9, 1.2]], '#f5efe6');
    p.ribbon([[-8, -0.8 + by, 1.3], [-14.8, -3.5 + by - wy * 0.6, 1.1], [-20.2, -5.4 + by - wy * 0.9, 0.75]], '#4a3f38');

    // 4. Plump espresso-brown body + warm ivory-cream fluffy belly
    p.shadedEllipse(-2, 5.5 + by, 10.5, 11.2, '#3b322c', '#1f1916', '#574b42');
    p.shadedEllipse(0.5, 6.5 + by, 8.2, 9.5, '#faf6ee', '#e2d5c1', '#ffffff');

    // 5. Front flipper reaching forward (+X) to launch frost snowball
    p.ribbon([[4.5, -1 + by, 3.0], [10.5, 0.5 + by + wy * 0.4, 2.5], [14.5, 2.2 + by + wy * 0.5, 2.0]], '#29221e');
    p.ribbon([[4.5, -0.2 + by, 2.2], [10.5, 1.2 + by + wy * 0.4, 1.8], [14.0, 2.6 + by + wy * 0.5, 1.3]], '#efe7da');

    // 6. Cozy wrapped crimson scarf around neck + front hanging tail with brass trim
    p.ribbon([[-10.5, -3.5 + by, 2.9], [-2, -1.8 + by, 3.2], [6.5, -3.2 + by, 2.7]], '#7f1d1d');
    p.ribbon([[-10, -4.3 + by, 2.4], [-2, -2.6 + by, 2.7], [6, -3.8 + by, 2.2]], '#b93838');
    p.ribbon([[-5, -3.0 + by, 1.1], [2.5, -2.5 + by, 1.1]], '#dc5c5c');
    // Front scarf drape hanging back-downward with brass fringe
    p.ribbon([[-4.5, -1.5 + by, 2.6], [-8.5, 3.2 + by, 2.7], [-12.5, 7.2 + by, 2.5]], '#7f1d1d');
    p.ribbon([[-4.5, -2.1 + by, 2.1], [-8.5, 2.6 + by, 2.2], [-12.2, 6.6 + by, 2.0]], '#9e2a2b');
    p.capsule(-13.8, 5.8 + by, -11.4, 8.6 + by, 1.2, '#c89b54');
    p.capsule(-13.6, 6.1 + by, -11.8, 8.1 + by, 0.65, '#fde68a');

    // 7. Faceted Sky-Blue Sanctuary Crystal Brooch on scarf knot
    p.diamond(-3.2, -2.2 + by, 3.3, 4.4, '#78350f');
    p.diamond(-3.2, -2.2 + by, 2.8, 3.8, '#c89b54');
    p.diamond(-3.2, -2.2 + by, 2.0, 2.9, '#0284c7');
    p.diamond(-3.5, -2.6 + by, 1.5, 2.2, '#38bdf8');
    p.diamond(-3.8, -3.1 + by, 0.85, 1.2, '#e0f2fe');

    // 8. Round baby penguin head + soft cream heart-shaped face mask
    p.shadedEllipse(0, -11.5 + by, 9.2, 8.8, '#3b322c', '#1f1916', '#574b42');
    p.ellipse(2.8, -9.8 + by, 6.4, 6.4, '#faf6ee');
    p.ellipse(5.8, -9.5 + by, 3.4, 4.8, '#faf6ee');
    p.ellipse(1.5, -10.8 + by, 4.6, 4.6, '#ffffff');
    // Subtle forehead V-dip of dark plumage (clear of eye)
    p.capsule(2.2, -17.2 + by, 5.2, -14.2 + by, 1.3, '#29221e');

    // 9. Glossy dark eye + cute open charcoal-grey penguin beak
    p.ellipse(1.2, -11.8 + by, 2.2, 2.3, '#1c120d');
    p.ellipse(1.4, -11.5 + by, 1.3, 1.4, '#3b2316');
    p.ellipse(0.6, -12.6 + by, 0.85, 0.85, '#ffffff');
    // Subtle warm beige cheek tint (no pink)
    p.ellipse(-1.4, -8.8 + by, 2.2, 1.4, '#efe2d0');
    // Open chirping beak facing right
    p.capsule(6.8, -10.4 + by, 11.2, -9.4 + by, 1.3, '#3b322c');
    p.capsule(7.0, -10.8 + by, 10.6, -9.8 + by, 0.75, '#786b62');
    p.capsule(6.6, -8.5 + by, 10.0, -7.8 + by, 1.0, '#29221e');
    p.ellipse(8.2, -9.0 + by, 1.4, 0.8, '#7f1d1d');

    // 10. Clean Frost Snowball held in outstretched flipper (+X) (attack shards appear on fire!)
    const sbX = 20.5;
    const sbY = 2.5 + by + wy * 0.4;
    p.ellipse(sbX, sbY, 7.2, 7.0, '#7dd3fc');
    p.shadedEllipse(sbX, sbY, 6.2, 6.0, '#e0f2fe', '#bae6fd', '#ffffff');
    p.ellipse(sbX - 1.2, sbY - 1.4, 3.4, 3.0, '#ffffff');
  } else if (weaponKey === 'capybara') {
    // Smooth 64x64 Onsen Capybara (matched to Style A Artwork: Zen Capybara in Cedar Tub, Crimson Draped Banner & Crystal Brooch, Folded Towel + Yuzu, Matcha Splash & Steam!)
    const bob = by * 0.55;
    const sp = step * 1.1;

    // 1. Back rim of Cedar Onsen Tub + Matcha-Herbal Green Hot Water (clean idle tub — splashes appear on mortar!)
    p.ellipse(-1, 5.5, 19.5, 5.8, '#4a2b13');
    p.ellipse(-1, 5.5, 18.2, 4.9, '#8c5a30');
    p.ellipse(-1, 6.2, 16.5, 3.8, '#65a30d');
    p.ellipse(-1, 6.2, 14.8, 3.0, '#bef264');
    p.ellipse(2, 6.4, 10.5, 2.0, '#ecfccb');

    // 3. Plump Cinnamon-Taupe Capybara Body sitting in tub (facing 3/4 right)
    p.shadedEllipse(-2.5, 2.0 + bob, 11.2, 9.2, '#b88b61', '#855c39', '#d4ab82');
    // Soft chest fur shading
    p.ellipse(1.5, 3.0 + bob, 6.5, 6.2, '#c99e75');

    // 4. Cute Capybara Head (classic boxy-rounded snout facing right) + small dark ear
    p.ellipse(-9.5, -13.0 + bob, 2.7, 2.7, '#5c3b21');
    p.ellipse(-9.2, -13.0 + bob, 1.5, 1.5, '#855c39');
    p.shadedEllipse(-1.5, -9.8 + bob, 9.2, 7.6, '#b88b61', '#855c39', '#d4ab82');
    // Prominent rounded capybara snout extending right (+X) with smooth cheek blend
    p.shadedEllipse(5.6, -9.2 + bob, 5.6, 5.3, '#b88b61', '#855c39', '#c99e75');
    p.ellipse(2.2, -9.5 + bob, 4.5, 4.4, '#b88b61');
    p.ellipse(9.2, -10.5 + bob, 2.0, 1.3, '#5c3b21'); // Dark nostril
    p.ellipse(9.0, -10.7 + bob, 1.0, 0.6, '#3b2316');
    // Vertical philtrum & calm serene smile line
    p.capsule(8.6, -8.8 + bob, 8.6, -5.8 + bob, 0.55, '#4a2b13');
    p.capsule(5.2, -5.2 + bob, 8.6, -5.8 + bob, 0.55, '#4a2b13');
    // Calm half-lidded zen eye (no loud pink cheek)
    p.ellipse(1.5, -12.0 + bob, 2.1, 1.3, '#1c120d');
    p.capsule(-0.6, -12.6 + bob, 3.6, -12.4 + bob, 0.6, '#3b2316');
    p.px(1.0, -12.2 + bob, '#ffffff');

    // 5. Outstretched Zen Paws gesturing toward the herbal splash
    p.capsule(4.5, -1.2 + bob, 11.2, -3.5 + bob + sp * 0.4, 2.1, '#855c39');
    p.capsule(4.8, -1.6 + bob, 10.6, -3.8 + bob + sp * 0.4, 1.5, '#b88b61');
    p.capsule(10.5, -3.8 + bob + sp * 0.4, 13.0, -4.6 + bob + sp * 0.4, 1.0, '#5c3b21');

    p.capsule(1.5, 1.2 + bob, 8.2, -0.2 + bob - sp * 0.3, 2.0, '#7c5332');
    p.capsule(1.8, 0.8 + bob, 7.6, -0.6 + bob - sp * 0.3, 1.4, '#b88b61');
    p.capsule(7.6, -0.6 + bob - sp * 0.3, 10.0, -1.4 + bob - sp * 0.3, 0.95, '#5c3b21');

    // 6. Folded White Spa Towel + Plump Yuzu Citrus Orange & Leaf on Head
    p.capsule(-8.2, -16.8 + bob, 2.6, -16.8 + bob, 2.1, '#cbd5e1');
    p.capsule(-8.0, -17.5 + bob, 2.4, -17.5 + bob, 1.7, '#f8fafc');
    p.capsule(-7.4, -16.8 + bob, 1.8, -16.8 + bob, 0.45, '#94a3b8'); // Towel fold line
    // Plump Yuzu Orange
    p.shadedEllipse(-2.8, -22.2 + bob, 4.6, 4.2, '#f97316', '#c2410c', '#fde047');
    p.ellipse(-4.0, -23.6 + bob, 1.6, 1.1, '#fef08a');
    // Stem + green leaf
    p.capsule(-2.8, -26.2 + bob, -2.5, -27.5 + bob, 0.6, '#4a2b13');
    p.capsule(-2.2, -26.8 + bob, 1.2, -27.4 + bob, 1.2, '#4d7c0f');
    p.capsule(-1.8, -27.1 + bob, 0.8, -27.6 + bob, 0.7, '#84cc16');

    // 7. Front Cedar Wooden Onsen Tub Wall (curved barrel staves + lower brass hoop)
    for (let y = 7; y <= 19; y++) {
      const t = (y - 7) / 12;
      const halfW = 19.2 - t * 2.4;
      const curveDip = Math.sin(t * Math.PI * 0.5) * 1.2;
      for (let x = Math.round(-1 - halfW); x <= Math.round(-1 + halfW); x++) {
        const nx = (x + 1) / halfW;
        const stave = Math.abs((x + 1) % 6) === 0;
        let col = nx < -0.55 || nx > 0.55 ? '#7c4d25' : (nx < 0.15 ? '#b37b48' : '#9c6637');
        if (stave) col = '#5c3618';
        if (Math.abs(x - Math.round(-1 - halfW)) <= 0 || Math.abs(x - Math.round(-1 + halfW)) <= 0) col = '#4a2b13';
        p.px(x, Math.round(y + curveDip), col);
      }
    }
    // Curved bottom wooden lip & lower antique brass hoop
    p.ribbon([[-17.8, 19.6, 1.2], [-1, 21.8, 1.3], [15.8, 19.6, 1.2]], '#4a2b13');
    p.ribbon([[-17.5, 17.6, 1.3], [-1, 19.8, 1.4], [15.5, 17.6, 1.3]], '#78350f');
    p.ribbon([[-17.4, 17.2, 1.0], [-1, 19.4, 1.1], [15.4, 17.2, 1.0]], '#c89b54');
    p.ribbon([[-10, 18.4, 0.55], [4, 18.8, 0.55]], '#fde68a');
    // Curved front wooden top rim
    p.ribbon([[-19.2, 6.2, 1.2], [-1, 9.2, 1.3], [17.2, 6.2, 1.2]], '#5c3618');
    p.ribbon([[-18.8, 5.8, 0.85], [-1, 8.7, 0.9], [16.8, 5.8, 0.85]], '#c48f5a');

    // 8. Draped Crimson Banner wrapped around tub + Brass Trim + Sanctuary Crystal Brooch
    p.ribbon([[-19.2, 8.8, 2.3], [-10, 12.2, 2.7], [-1, 12.8, 2.7], [8, 12.0, 2.5], [17.0, 8.8, 2.2]], '#7f1d1d');
    p.ribbon([[-18.8, 8.4, 1.9], [-10, 11.7, 2.2], [-1, 12.2, 2.2], [8, 11.5, 2.0], [16.6, 8.4, 1.8]], '#b93838');
    // Brass gold trim along bottom edge of crimson wrap
    p.ribbon([[-18.5, 10.6, 0.75], [-10, 14.0, 0.85], [-1, 14.5, 0.85], [8, 13.8, 0.8], [16.4, 10.5, 0.75]], '#c89b54');
    // Hanging crimson knot drape on front-right of tub
    p.ribbon([[4.8, 12.0, 2.6], [5.4, 16.5, 2.9], [5.2, 20.2, 2.7]], '#7f1d1d');
    p.ribbon([[4.8, 11.8, 2.1], [5.4, 16.2, 2.4], [5.2, 19.6, 2.2]], '#9e2a2b');
    p.capsule(3.0, 20.6, 7.4, 20.4, 0.95, '#c89b54');
    p.capsule(3.6, 20.4, 6.8, 20.2, 0.45, '#fde68a');
    // Faceted Sky-Blue Sanctuary Crystal Brooch pinned at the knot
    p.diamond(5.2, 12.5, 3.0, 4.1, '#78350f');
    p.diamond(5.2, 12.5, 2.5, 3.5, '#c89b54');
    p.diamond(5.2, 12.5, 1.8, 2.6, '#0284c7');
    p.diamond(4.9, 12.1, 1.3, 1.9, '#38bdf8');
    p.diamond(4.6, 11.6, 0.75, 1.0, '#e0f2fe');
  } else if (weaponKey === 'hamster') {
    // Smooth 64x64 Thunder Hamster (matched to Storybook Chubby Artwork: Ultra-Chubby Hamster in Wooden-Brass Wheel, Crimson Bandana + Scarf + Crystal Brooch, Brass Thunder-Mace & Violet-Gold Sparks!)
    const run = step * 1.6;
    const sp = step > 0 ? 1 : -1;

    // 1. Wooden Wheel Stand Base at bottom
    p.capsule(-14, 19.5, -18, 25.5, 1.5, '#6b3d1a');
    p.capsule(-19.5, 25.5, -7.5, 25.5, 1.4, '#92592c');
    p.capsule(12, 19.5, 16, 25.5, 1.5, '#6b3d1a');
    p.capsule(7.5, 25.5, 18.5, 25.5, 1.4, '#92592c');

    // 2. Smooth Wooden-and-Brass Hamster Wheel Rim (two clean passes so rim is crisp, not speckled!)
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      p.ellipse(Math.cos(a) * 21.5, Math.sin(a) * 21.5 - 1, 2.3, 2.3, '#6b3d1a');
    }
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      p.ellipse(Math.cos(a) * 21.5, Math.sin(a) * 21.5 - 1, 1.25, 1.25, '#c89b54');
    }
    // Rotating wooden spokes behind hamster
    const spokeRot = phase * Math.PI * 0.5;
    for (let s = 0; s < 4; s++) {
      const a = spokeRot + (s * Math.PI) / 2;
      p.capsule(0, -1, Math.cos(a) * 19.5, Math.sin(a) * 19.5 - 1, 1.0, '#7c4a22');
    }

    // 3. Stubby Pink Running Feet inside wheel
    p.ellipse(-6.5, 15.5 + by + legL, 3.2, 2.0, '#e8a2a8');
    p.ellipse(8.5, 14.5 + by + legR, 3.2, 2.0, '#e8a2a8');

    // 4. Ultra-Chubby Golden-Cream Squishy Body + Snowy Cream Belly
    p.shadedEllipse(0.5, 6.5 + by, 11.8, 10.2, '#e8b36b', '#b87d38', '#f7d59c');
    p.shadedEllipse(1.2, 7.8 + by, 8.6, 8.2, '#fdf6e3', '#e8d8be', '#ffffff');

    // 5. Crimson Brass-Trimmed Scarf + Faceted Sky-Blue Sanctuary Crystal Brooch
    p.ribbon([[-9.5, -0.5 + by, 2.2], [0.5, 1.2 + by, 2.5], [10.0, -0.5 + by, 2.2]], '#7f1d1d');
    p.ribbon([[-9.0, -1.0 + by, 1.7], [0.5, 0.7 + by, 2.0], [9.5, -1.0 + by, 1.7]], '#b93838');
    p.ribbon([[0.0, 1.5 + by, 2.6], [-2.5, 6.2 + by, 2.4], [-3.0, 9.2 + by, 2.1]], '#9e2a2b');
    p.ribbon([[2.2, 1.5 + by, 2.4], [4.5, 6.0 + by, 2.3], [5.0, 8.8 + by, 2.0]], '#7f1d1d');
    p.capsule(-4.4, 9.0 + by, -1.4, 9.2 + by, 0.75, '#c89b54');
    p.capsule(3.6, 8.6 + by, 6.4, 8.8 + by, 0.75, '#c89b54');
    p.diamond(1.2, 1.8 + by, 3.0, 4.0, '#78350f');
    p.diamond(1.2, 1.8 + by, 2.5, 3.4, '#c89b54');
    p.diamond(1.2, 1.8 + by, 1.8, 2.5, '#0284c7');
    p.diamond(0.9, 1.4 + by, 1.3, 1.9, '#38bdf8');
    p.diamond(0.6, 0.9 + by, 0.7, 1.0, '#e0f2fe');

    // 6. Chubby Round Hamster Head + Giant Puffed Cream Cheeks + Cute Round Ears
    p.shadedEllipse(-7.5, -14.5 + by, 3.2, 3.2, '#d9984a', '#9c6222', '#f5cb86');
    p.ellipse(-7.5, -14.5 + by, 1.7, 1.7, '#e8a2a8');
    p.shadedEllipse(7.5, -14.5 + by, 3.2, 3.2, '#d9984a', '#9c6222', '#f5cb86');
    p.ellipse(7.5, -14.5 + by, 1.7, 1.7, '#e8a2a8');
    p.shadedEllipse(0.5, -7.2 + by, 10.5, 8.4, '#e8b36b', '#b87d38', '#f7d59c');
    // Giant puffed cream cheeks
    p.ellipse(-5.8, -4.8 + by, 5.2, 4.3, '#fdf6e3');
    p.ellipse(6.8, -4.8 + by, 5.2, 4.3, '#fdf6e3');
    p.ellipse(0.5, -4.2 + by, 5.5, 3.8, '#ffffff');

    // 7. Crimson Headband with Fluttering Tail
    p.ribbon([[-9.5, -11.8 + by, 1.6], [0.5, -13.0 + by, 1.7], [9.5, -11.5 + by, 1.5]], '#7f1d1d');
    p.ribbon([[-9.0, -12.2 + by, 1.2], [0.5, -13.3 + by, 1.3], [9.0, -11.8 + by, 1.1]], '#b93838');
    p.ribbon([[-9.5, -11.8 + by, 1.4], [-14.8, -13.5 + by + run * 0.4, 1.4], [-18.2, -11.8 + by + run * 0.6, 1.0]], '#9e2a2b');

    // 8. Huge Glossy Storybook Eyes + Cute Pink Nose & Happy Bucktooth Smile
    p.ellipse(-3.2, -8.5 + by, 2.3, 2.4, '#1c120d');
    p.ellipse(-3.8, -9.3 + by, 0.9, 0.9, '#ffffff');
    p.ellipse(4.6, -8.5 + by, 2.3, 2.4, '#1c120d');
    p.ellipse(4.0, -9.3 + by, 0.9, 0.9, '#ffffff');
    p.ellipse(1.0, -6.2 + by, 1.3, 0.95, '#e08b95');
    // Happy upturned bucktooth smile!
    p.px(-1.0, -4.8 + by, '#4a2b13');
    p.px(0.0, -4.2 + by, '#4a2b13');
    p.px(1.0, -4.4 + by, '#4a2b13');
    p.px(2.0, -4.2 + by, '#4a2b13');
    p.px(3.0, -4.8 + by, '#4a2b13');
    p.px(1.0, -3.4 + by, '#ffffff'); // Cute bucktooth!

    // 9. Cute Raised Paws + Brass Spiked Thunder-Mace
    p.ellipse(11.5, 0.5 + by - run * 0.4, 2.5, 2.1, '#e8a2a8');
    p.capsule(-10.5, 1.5 + by, -13.5, -1.5 + by + run * 0.4, 1.9, '#e8b36b');
    p.ellipse(-13.8, -2.0 + by + run * 0.4, 2.1, 1.9, '#e8a2a8');
    // Brass Thunder-Mace held in left paw
    p.capsule(-14.2, -1.5 + by + run * 0.4, -17.2, -8.5 + by + run * 0.4, 1.1, '#78350f');
    p.shadedEllipse(-17.8, -10.5 + by + run * 0.4, 3.6, 3.6, '#c89b54', '#78350f', '#fde68a');
    p.px(-17.8, -14.5 + by + run * 0.4, '#fde68a');
    p.px(-21.8, -10.5 + by + run * 0.4, '#fde68a');
    p.px(-14.0, -11.5 + by + run * 0.4, '#fde68a');
  } else if (weaponKey === 'shiba') {
    // Smooth 64x64 Solar Shiba (matched to Storybook Chubby Artwork: Plump Loaf Shiba Puppy, Crimson Brass-Trimmed Capelet, Crystal Brooch & Golden Solar Beam!)
    const flutter = step * 1.2;

    // 1. Super Fluffy Curled Donut Tail (-X)
    p.shadedEllipse(-16.5, -2.5 + by + legL * 0.6, 5.8, 5.6, '#d99248', '#a66324', '#faf4e6');
    p.ellipse(-15.5, -2.5 + by + legL * 0.6, 3.2, 3.0, '#faf4e6');
    p.capsule(-17.5, -3.0 + by + legL * 0.6, -15.5, -1.5 + by + legL * 0.6, 0.7, '#a66324');

    // 2. Short Stubby Shiba Puppy Legs with Cute Cream Socks
    p.capsule(-12.5, 9.5 + by, -13.5, 15.8 + by + legL, 2.7, '#d99248');
    p.ellipse(-13.2, 16.5 + by + legL, 3.0, 2.0, '#faf4e6');
    p.capsule(-4.5, 10.5 + by, -5.0, 16.5 + by + legR, 2.5, '#b87430');
    p.ellipse(-4.5, 17.0 + by + legR, 2.8, 1.8, '#e8dfd0');

    p.capsule(0.5, 10.5 + by, 0.0, 17.0 + by + legL, 2.9, '#d99248');
    p.ellipse(0.5, 17.8 + by + legL, 3.2, 2.0, '#faf4e6');
    p.capsule(7.5, 10.0 + by, 8.2, 16.2 + by + legR, 2.8, '#d99248');
    p.ellipse(8.8, 17.0 + by + legR, 3.2, 2.0, '#faf4e6');

    // 3. Plump Chubby Loaf Shiba Body + Fluffy Ivory Chest
    p.shadedEllipse(-4.5, 6.2 + by, 12.2, 8.6, '#d99248', '#a66324', '#f0b878');
    p.ellipse(1.5, 7.8 + by, 7.5, 6.0, '#faf4e6');

    // 4. Crimson Battle Capelet draped over back + Antique Brass Trim + Sanctuary Crystal Brooch
    p.ribbon([[-18.5, 7.5 + by + flutter * 0.4, 3.2], [-11.5, 2.5 + by, 4.4], [-3.0, 0.5 + by, 3.8], [7.5, 1.5 + by, 2.8]], '#7f1d1d');
    p.ribbon([[-17.8, 6.8 + by + flutter * 0.4, 2.6], [-11.0, 1.8 + by, 3.7], [-3.0, -0.2 + by, 3.1], [7.0, 0.8 + by, 2.3]], '#b93838');
    p.ribbon([[-18.8, 9.2 + by + flutter * 0.4, 0.9], [-11.5, 5.2 + by, 1.0], [-2.5, 3.2 + by, 1.0], [7.8, 3.2 + by, 0.9]], '#c89b54');
    // Faceted Sky-Blue Sanctuary Crystal Brooch on chest
    p.diamond(2.2, 3.5 + by, 3.2, 4.3, '#78350f');
    p.diamond(2.2, 3.5 + by, 2.7, 3.7, '#c89b54');
    p.diamond(2.2, 3.5 + by, 1.9, 2.8, '#0284c7');
    p.diamond(1.9, 3.1 + by, 1.4, 2.1, '#38bdf8');
    p.diamond(1.6, 2.6 + by, 0.8, 1.1, '#e0f2fe');

    // 5. Pointed Fluffy Shiba Ears
    p.tri(-8.8, -12.5 + by, -7.8, -22.5 + by, -1.5, -16.5 + by, '#c47d34');
    p.tri(-7.5, -14.0 + by, -7.0, -19.8 + by, -3.2, -16.2 + by, '#faf4e6');
    p.tri(2.0, -16.8 + by, 7.8, -23.0 + by, 9.8, -13.0 + by, '#c47d34');
    p.tri(3.8, -16.5 + by, 7.0, -20.2 + by, 8.2, -14.2 + by, '#faf4e6');

    // 6. Big Round Fluffy Shiba Head + Cream Urajiro Cheeks + Maru-Mayu Eyebrow Dots
    p.shadedEllipse(1.0, -8.5 + by, 11.2, 9.4, '#d99248', '#a66324', '#f0b878');
    p.ellipse(-4.5, -5.0 + by, 5.6, 4.8, '#faf4e6');
    p.ellipse(6.5, -5.2 + by, 5.4, 4.6, '#faf4e6');
    p.ellipse(1.5, -4.8 + by, 7.2, 4.6, '#ffffff');
    // Subtle warm cream-peach cheek blush (no loud pink)
    p.ellipse(-6.2, -5.6 + by, 2.2, 1.4, '#f5cbb0');
    // Iconic Shiba cream eyebrow dots
    p.ellipse(-1.5, -14.2 + by, 1.8, 1.2, '#faf4e6');
    p.ellipse(5.2, -14.4 + by, 1.7, 1.2, '#faf4e6');

    // 7. Big Glossy Storybook Eyes + Cute Nose + Open 'o' Mouth Firing Solar Beam!
    p.ellipse(-2.0, -10.2 + by, 2.2, 2.3, '#1c120d');
    p.ellipse(-2.6, -11.0 + by, 0.9, 0.9, '#ffffff');
    p.ellipse(6.0, -10.4 + by, 2.0, 2.2, '#1c120d');
    p.ellipse(5.5, -11.2 + by, 0.85, 0.85, '#ffffff');
    p.ellipse(3.4, -8.6 + by, 1.6, 1.1, '#291a12'); // Dark button nose
    p.ellipse(3.4, -5.6 + by, 2.1, 2.5, '#5c1919'); // Cute happy open mouth
    p.ellipse(3.0, -4.4 + by, 1.3, 1.2, '#e89090'); // Little tongue
  } else if (weaponKey === 'cat') {
    // Smooth 64x64 Lucky Maneki Cat (matched to Style A Artwork: Calico Beckoning Cat, Crimson Collar + Gold Bell + Crystal Pendant, Raised Paw & Antique Gold Coin!)
    const wave = step * 1.6;
    const wag = step * 1.3;

    // 1. Curved Calico Tail trailing behind (-X, bottom-left) with ginger, cream & dark charcoal tip
    p.ribbon([[-7, 10 + by, 2.8], [-14, 13.5 + by + wag * 0.5, 2.7], [-17.5, 19 + by + wag, 2.4], [-14.5, 22.5 + by + wag, 2.2]], '#d97724');
    p.ribbon([[-7, 9.5 + by, 2.1], [-13.5, 13 + by + wag * 0.5, 2.0]], '#f59e0b');
    p.ellipse(-16.8, 17.8 + by + wag * 0.8, 2.4, 2.2, '#faf6ee');
    p.ellipse(-14.8, 21.8 + by + wag, 2.6, 2.5, '#3b322c');
    p.ellipse(-14.2, 21.2 + by + wag, 1.5, 1.4, '#574b42');

    // 2. Dynamic Prancing Hind Legs (left planted down, right kicking happily out +X)
    p.capsule(-6.5, 11 + by, -9.5, 20.5 + by + legL * 0.7, 3.0, '#dfd5c5');
    p.capsule(-6.2, 11 + by, -9.0, 20.0 + by + legL * 0.7, 2.4, '#faf6ee');
    p.ellipse(-10.2, 21.8 + by + legL * 0.7, 3.2, 2.0, '#faf6ee');

    p.capsule(5.5, 10 + by, 14.5, 13.5 + by + legR * 0.7, 3.1, '#dfd5c5');
    p.capsule(5.5, 9.5 + by, 14.0, 12.8 + by + legR * 0.7, 2.5, '#faf6ee');
    p.ellipse(16.2, 13.0 + by + legR * 0.7, 3.0, 2.4, '#faf6ee');
    p.ellipse(16.5, 13.2 + by + legR * 0.7, 1.3, 1.2, '#c48f6a'); // Toe bean

    // 3. Plump Fluffy Warm-White Calico Body + Hip Spots
    p.shadedEllipse(-1.5, 6.2 + by, 10.8, 10.5, '#faf6ee', '#dfd5c5', '#ffffff');
    // Left flank ginger & charcoal calico spots
    p.ellipse(-9.2, 6.5 + by, 3.2, 4.2, '#d97724');
    p.ellipse(-7.5, 10.5 + by, 3.2, 3.2, '#3b322c');
    // Right hip charcoal & ginger calico spots
    p.ellipse(7.8, 5.5 + by, 3.0, 2.8, '#3b322c');
    p.ellipse(9.4, 8.2 + by, 2.5, 2.4, '#d97724');

    // 4. Left Paw reaching out (-X) holding Antique Gold Coin with Square Hole
    p.capsule(-8.5, 0.5 + by, -16.8, 2.2 + by - wave * 0.3, 3.2, '#dfd5c5');
    p.capsule(-8.5, 0.0 + by, -16.5, 1.6 + by - wave * 0.3, 2.6, '#faf6ee');
    p.ellipse(-10.5, -0.8 + by, 2.6, 2.2, '#d97724'); // Shoulder ginger patch
    // Antique Gold Coin with square center hole
    const coinX = -20.5;
    const coinY = 1.0 + by - wave * 0.3;
    p.ellipse(coinX, coinY, 4.6, 5.4, '#9a6b24');
    p.ellipse(coinX, coinY, 3.7, 4.5, '#eab308');
    p.ellipse(coinX - 0.6, coinY - 0.8, 2.5, 3.2, '#fde047');
    p.rect(coinX - 1.2, coinY - 1.2, 2.4, 2.4, '#5c3618'); // Square coin hole
    // Paw curling around bottom of coin
    p.ellipse(-18.2, 3.2 + by - wave * 0.3, 2.8, 2.2, '#faf6ee');

    // 5. Raised Beckoning Right Paw (+X, high up) with Soft Toe Beans
    p.ribbon([[6.5, -0.5 + by, 3.8], [12.5, -7.5 + by - wave * 0.5, 3.6], [15.5, -15.8 + by - wave, 3.5]], '#dfd5c5');
    p.ribbon([[6.5, -1.0 + by, 3.2], [12.5, -8.0 + by - wave * 0.5, 3.1], [15.5, -16.2 + by - wave, 3.1]], '#faf6ee');
    p.ellipse(15.2, -12.8 + by - wave * 0.8, 2.2, 2.4, '#f59e0b'); // Subtle ginger wrist spot
    // Plump paw pad + toe beans
    p.ellipse(15.8, -17.5 + by - wave, 4.0, 3.8, '#faf6ee');
    p.ellipse(15.8, -16.8 + by - wave, 2.0, 1.6, '#d4927d');
    p.px(13.8, -19.2 + by - wave, '#c47c64');
    p.px(15.6, -19.8 + by - wave, '#c47c64');
    p.px(17.4, -19.2 + by - wave, '#c47c64');

    // 6. Crimson Leather Collar + Round Brass Bell + Faceted Sky-Blue Sanctuary Crystal Pendant
    p.ribbon([[-9.5, -4.5 + by, 2.0], [-1.5, -2.5 + by, 2.2], [6.5, -4.5 + by, 1.9]], '#7f1d1d');
    p.ribbon([[-9.0, -5.0 + by, 1.5], [-1.5, -3.1 + by, 1.7], [6.0, -5.0 + by, 1.4]], '#b93838');
    // Round Brass Jingle Bell (left of center, bright warm gold)
    p.shadedEllipse(-5.2, -0.6 + by, 2.5, 2.5, '#eab308', '#9a6b24', '#fef08a');
    p.capsule(-6.4, -0.2 + by, -4.0, -0.2 + by, 0.45, '#5c3618');
    // Faceted Sky-Blue Sanctuary Crystal Pendant on chest
    p.diamond(1.5, 0.6 + by, 3.3, 4.4, '#78350f');
    p.diamond(1.5, 0.6 + by, 2.8, 3.8, '#c89b54');
    p.diamond(1.5, 0.6 + by, 2.0, 2.9, '#0284c7');
    p.diamond(1.2, 0.2 + by, 1.5, 2.2, '#38bdf8');
    p.diamond(0.9, -0.3 + by, 0.85, 1.2, '#e0f2fe');

    // 7. Pointed Calico Cat Ears (with soft dusty-peach inner ears)
    p.tri(-10.5, -13 + by, -10.8, -23.5 + by, -3.5, -17.5 + by, '#d97724');
    p.tri(-9.5, -14.5 + by, -9.6, -21.0 + by, -5.0, -17.5 + by, '#e8b4a0');
    p.tri(1.5, -18.0 + by, 6.2, -24.0 + by, 7.2, -14.0 + by, '#3b322c');
    p.tri(2.8, -17.8 + by, 5.5, -21.5 + by, 6.0, -15.5 + by, '#e8b4a0');

    // 8. Fluffy Round Calico Cat Head + Distinct Calico Forehead & Cheek Patches
    p.shadedEllipse(-1.5, -12.0 + by, 9.6, 8.2, '#faf6ee', '#dfd5c5', '#ffffff');
    // Left ginger forehead/cheek patch + top charcoal crown patch
    p.ellipse(-7.2, -11.8 + by, 4.2, 4.6, '#d97724');
    p.ellipse(-7.6, -12.6 + by, 2.8, 3.0, '#f59e0b');
    p.ellipse(-3.5, -17.5 + by, 4.2, 2.6, '#3b322c');
    // Right temple charcoal patch
    p.ellipse(5.8, -13.5 + by, 2.8, 3.0, '#3b322c');

    // 9. Expressive Warm Amber-Gold Eyes, Soft Nose & Happy ':3' Smile
    // Left eye (facing 3/4 right)
    p.ellipse(-1.8, -12.6 + by, 2.3, 1.9, '#1c120d');
    p.ellipse(-1.8, -12.5 + by, 1.6, 1.3, '#d97706');
    p.ellipse(-1.5, -12.5 + by, 0.9, 1.2, '#1c120d');
    p.px(-2.4, -13.2 + by, '#ffffff');
    // Right eye
    p.ellipse(4.4, -12.8 + by, 1.9, 1.8, '#1c120d');
    p.ellipse(4.4, -12.7 + by, 1.3, 1.2, '#d97706');
    p.ellipse(4.6, -12.7 + by, 0.75, 1.1, '#1c120d');
    p.px(3.9, -13.3 + by, '#ffffff');
    // Cute soft nose & happy upturned ':3' smile
    p.ellipse(2.0, -10.2 + by, 1.2, 0.85, '#c47c64');
    p.px(2.0, -9.2 + by, '#4a2b13');
    p.px(1.0, -8.3 + by, '#4a2b13');
    p.px(0.0, -8.8 + by, '#4a2b13');
    p.px(3.0, -8.3 + by, '#4a2b13');
    p.px(4.0, -8.8 + by, '#4a2b13');
  } else if (weaponKey === 'raccoon') {
    // Smooth 64x64 Witch-Doctor Raccoon (matched to Storybook Chubby Artwork: Chubby Silver-Cream Raccoon, Oversized Crimson-Plum Witch Hat, Crimson Capelet + Crystal Brooch & Amethyst Hex Staff!)
    const wag = step * 1.4;
    const sp = step > 0 ? 1 : -1;

    // 1. Extra-Bushy Striped Raccoon Tail (-X)
    p.ribbon([[-8, 12 + by, 3.8], [-15, 11 + by + wag * 0.5, 4.6], [-20, 6.5 + by + wag, 4.2]], '#d6cbbd');
    p.capsule(-11.5, 9.0 + by + wag * 0.3, -12.5, 14.5 + by + wag * 0.3, 1.3, '#3b2b22');
    p.capsule(-16.2, 6.2 + by + wag * 0.7, -17.8, 12.2 + by + wag * 0.7, 1.4, '#3b2b22');
    p.ellipse(-20.8, 5.5 + by + wag, 3.3, 3.1, '#3b2b22');

    // 2. Cute Dark Espresso Raccoon Feet
    p.ellipse(-6.5, 18.5 + by + legL, 3.6, 2.0, '#4a3b31');
    p.ellipse(4.5, 18.5 + by + legR, 3.6, 2.0, '#4a3b31');

    // 3. Plump Round Silver-Cream Raccoon Body + Soft Cream Belly
    p.shadedEllipse(-1.5, 8.8 + by, 10.6, 9.6, '#b8aca0', '#7c7065', '#e3dbd0');
    p.shadedEllipse(-0.5, 9.8 + by, 7.6, 7.6, '#f3ece2', '#d8cec0', '#ffffff');

    // 4. Outstretched Little Paws (left balancing, right raising crooked staff)
    p.capsule(-9.5, 4.0 + by, -14.2, 5.5 + by, 2.0, '#8c7e72');
    p.ellipse(-15.0, 6.0 + by, 2.2, 1.8, '#4a3b31');
    p.capsule(6.5, 2.5 + by, 12.2, -2.5 + by, 2.1, '#a6998c');
    p.ellipse(12.8, -3.2 + by, 2.2, 2.0, '#4a3b31');

    // 5. Crimson Brass-Trimmed Mystic Capelet + Faceted Sky-Blue Sanctuary Crystal Brooch
    p.ribbon([[-12.2, 4.2 + by, 2.8], [-5.5, 2.2 + by, 3.6], [1.5, 2.5 + by, 3.4], [8.5, 1.5 + by, 2.6]], '#7f1d1d');
    p.ribbon([[-11.6, 3.6 + by, 2.2], [-5.5, 1.6 + by, 3.0], [1.5, 1.9 + by, 2.8], [8.0, 0.9 + by, 2.1]], '#b93838');
    p.ribbon([[-12.5, 5.8 + by, 0.85], [-5.5, 4.4 + by, 0.9], [1.5, 4.6 + by, 0.9], [8.6, 3.4 + by, 0.85]], '#c89b54');
    // Faceted Sky-Blue Sanctuary Crystal Brooch (clear below chin)
    p.diamond(-0.2, 4.0 + by, 3.1, 4.2, '#78350f');
    p.diamond(-0.2, 4.0 + by, 2.6, 3.6, '#c89b54');
    p.diamond(-0.2, 4.0 + by, 1.9, 2.7, '#0284c7');
    p.diamond(-0.5, 3.6 + by, 1.4, 2.0, '#38bdf8');
    p.diamond(-0.8, 3.1 + by, 0.75, 1.1, '#e0f2fe');

    // 6. Big Round Fluffy Raccoon Head + Dark Bandit Eye-Mask + Glossy Storybook Eyes
    p.shadedEllipse(-1.5, -5.8 + by, 10.2, 8.2, '#c9bfb3', '#8c7e72', '#f3ece2');
    // Classic dark espresso bandit mask
    p.ellipse(-5.5, -6.2 + by, 4.0, 3.2, '#3b2b22');
    p.ellipse(3.2, -6.6 + by, 3.8, 3.1, '#3b2b22');
    // Cream muzzle + dark nose + cute ':3' smile
    p.ellipse(-0.8, -3.2 + by, 4.6, 3.1, '#f7f2ea');
    p.ellipse(-0.4, -4.4 + by, 1.5, 1.0, '#291a12');
    p.px(-0.4, -3.4 + by, '#3b2b22');
    p.px(-1.4, -2.5 + by, '#3b2b22');
    p.px(-2.4, -3.0 + by, '#3b2b22');
    p.px(0.6, -2.5 + by, '#3b2b22');
    p.px(1.6, -3.0 + by, '#3b2b22');
    // Big glossy storybook eyes inside bandit mask
    p.ellipse(-5.0, -6.4 + by, 2.0, 2.1, '#140c08');
    p.ellipse(-5.6, -7.1 + by, 0.85, 0.85, '#ffffff');
    p.ellipse(2.8, -6.8 + by, 2.0, 2.1, '#140c08');
    p.ellipse(2.2, -7.5 + by, 0.85, 0.85, '#ffffff');

    // 7. Jaunty Oversized Crimson-Plum Witch Hat with Brass Band & Peeking Ears
    p.ribbon([[-15.5, -9.8 + by, 2.0], [-2.5, -13.5 + by, 2.4], [10.5, -13.0 + by, 1.8]], '#581c47');
    p.ribbon([[-14.5, -10.4 + by, 1.5], [-2.5, -14.0 + by, 1.9], [9.5, -13.5 + by, 1.3]], '#7f1d38');
    // Peeking fluffy raccoon ears under brim
    p.ellipse(-10.0, -11.8 + by, 2.6, 2.6, '#7c7065');
    p.ellipse(-10.0, -11.8 + by, 1.4, 1.4, '#f3ece2');
    p.ellipse(3.5, -14.5 + by, 2.3, 2.3, '#7c7065');
    p.ellipse(3.5, -14.5 + by, 1.2, 1.2, '#f3ece2');
    // Curved witch hat cone
    p.tri(-10.5, -13.5 + by, 4.5, -15.5 + by, -7.5, -26.0 + by, '#7f1d1d');
    p.tri(-7.5, -26.0 + by, -12.5, -22.5 + by, -9.5, -18.0 + by, '#581c47');
    p.tri(-8.5, -14.5 + by, 2.5, -15.5 + by, -6.5, -24.0 + by, '#9e2a2b');
    // Antique brass hatband
    p.ribbon([[-9.8, -14.2 + by, 1.6], [-2.5, -16.0 + by, 1.7], [4.0, -15.8 + by, 1.5]], '#c89b54');
    p.ribbon([[-7.5, -14.8 + by, 0.8], [1.5, -16.1 + by, 0.8]], '#fde68a');

    // 8. Crooked Wooden Hex Staff + Glowing Amethyst Orb + Purple-Emerald Arcane Wisps (+X)
    p.ribbon([[13.5, 16.5 + by, 1.3], [14.2, 6.0 + by, 1.4], [13.0, -3.5 + by, 1.4], [14.8, -11.5 + by, 1.3]], '#6b3818');
    p.ribbon([[13.8, 16.0 + by, 0.8], [14.4, 6.0 + by, 0.9], [13.2, -3.5 + by, 0.9], [15.0, -11.5 + by, 0.8]], '#9c5c30');
    // Glowing Amethyst Crystal Orb at staff tip (clean idle staff — curse wisps appear when casting!)
    p.shadedEllipse(15.2, -14.5 + by, 4.2, 4.2, '#a855f7', '#581c87', '#e9d5ff');
    p.ellipse(14.0, -15.8 + by, 1.5, 1.3, '#ffffff');
  } else if (weaponKey === 'monkey') {
    // Smooth 64x64 War-Drum Monkey (Style 1 Crisp Colors + Style 2 Graceful Artwork Silhouette, Curved Crimson Capelet & Enclosed Glossy Eyes!)
    const beat = step * 1.6;
    const wag = step * 1.2;

    // 1. Slender Graceful Curled S-Tail (-X)
    p.ribbon([[-9, 15 + by, 1.9], [-17, 16 + by + wag * 0.3, 1.8], [-22, 10 + by + wag * 0.5, 1.7], [-21, 1 + by + wag * 0.6, 1.7], [-18, -7 + by + wag * 0.7, 1.8], [-22, -11 + by + wag * 0.8, 1.7], [-25, -9 + by + wag * 0.8, 1.5], [-24, -6 + by + wag * 0.8, 1.2]], '#7c431d');
    p.ribbon([[-9, 14.5 + by, 1.3], [-17, 15.4 + by + wag * 0.3, 1.2], [-21.5, 9.6 + by + wag * 0.5, 1.15], [-20.6, 0.8 + by + wag * 0.6, 1.15], [-17.8, -7.2 + by + wag * 0.7, 1.2], [-22, -11.3 + by + wag * 0.8, 1.15], [-24.6, -9.2 + by + wag * 0.8, 1.0]], '#c47c3e');

    // 2. Dynamic Stepping Monkey Legs (back planted, front stepping playfully)
    p.capsule(-6.5, 14 + by, -6.5, 24.5 + by + legL * 0.5, 3.0, '#7c431d');
    p.capsule(-6.5, 13.5 + by, -6.0, 24.0 + by + legL * 0.5, 2.3, '#b8723a');
    p.ellipse(-4.0, 26.0 + by + legL * 0.5, 4.4, 1.9, '#f3d1b8');
    p.capsule(4.5, 13 + by, 10.5, 20.5 + by + legR * 0.5, 2.9, '#7c431d');
    p.capsule(4.5, 12.5 + by, 10.2, 20.0 + by + legR * 0.5, 2.2, '#b8723a');
    p.ellipse(13.5, 20.5 + by + legR * 0.5, 4.5, 1.9, '#f3d1b8');

    // 3. Plump Chubby Body + Warm Cream Belly
    p.shadedEllipse(-2.5, 9.0 + by, 9.6, 9.8, '#b8723a', '#7c431d', '#d89555');
    p.ellipse(1.5, 10.5 + by, 6.2, 6.8, '#f7dec8');

    // 4. Raised Right Arm + Animated Upper Drumstick (+X, high)
    p.capsule(5.5, -3.5 + by, 15.0, -11.5 + by - beat * 0.7, 2.9, '#7c431d');
    p.capsule(5.5, -4.0 + by, 14.6, -12.0 + by - beat * 0.7, 2.2, '#b8723a');
    p.ellipse(16.2, -13.5 + by - beat * 0.7, 2.7, 2.6, '#f3d1b8');
    p.capsule(18.5, -9.5 + by - beat * 0.7, 11.2, -25.5 + by - beat * 1.1, 1.0, '#8c5228');
    p.capsule(18.2, -9.8 + by - beat * 0.7, 11.5, -25.2 + by - beat * 1.1, 0.55, '#e2b170');
    p.ellipse(11.0, -26.0 + by - beat * 1.1, 1.3, 1.3, '#e2b170');

    // 5. Lush Curved Crimson Battle Capelet (Style 2 drape with deep fold & sleek gold hem)
    p.ribbon([[-16.5, 5.2 + by + wag * 0.25, 3.6], [-11.5, -1.0 + by, 5.2], [-3.0, -4.5 + by, 4.6], [6.5, -4.0 + by, 3.2]], '#7f1d1d');
    p.ribbon([[-15.2, 4.2 + by + wag * 0.25, 2.8], [-10.5, -1.8 + by, 4.4], [-2.5, -5.0 + by, 3.8], [6.0, -4.5 + by, 2.5]], '#b93838');
    p.ribbon([[-10.5, -3.0 + by, 2.0], [-3.0, -5.8 + by, 1.8], [3.5, -5.2 + by, 1.4]], '#d44848');
    p.ribbon([[-16.8, 6.8 + by + wag * 0.25, 0.75], [-10.5, 2.2 + by, 0.8], [-2.0, -1.2 + by, 0.75], [6.8, -2.0 + by, 0.7]], '#c89b54');

    // 6. Compact Wooden-and-Brass Taiko War Drum tucked at belly
    p.ellipse(13.5, 10.0 + by * 0.6, 10.5, 6.8, '#663516');
    p.rect(3.2, 3.2 + by * 0.6, 20.6, 7.2, '#8c5228');
    p.rect(4.6, 3.8 + by * 0.6, 17.8, 6.2, '#a86434');
    for (let i = 0; i < 5; i++) {
      const rx = 5.5 + i * 3.9;
      p.capsule(rx, 4.0 + by * 0.6, rx + 2.0, 11.4 + by * 0.6, 0.55, '#d4b483');
      p.px(rx, 4.2 + by * 0.6, '#fde68a');
    }
    p.ellipse(13.5, 12.0 + by * 0.6, 10.5, 2.8, '#c89b54');
    p.ellipse(13.5, 11.0 + by * 0.6, 9.8, 2.2, '#8c5228');
    p.ellipse(13.5, 2.8 + by * 0.6, 10.5, 4.2, '#c89b54');
    p.ellipse(13.5, 2.4 + by * 0.6, 9.4, 3.5, '#fef3d8');
    p.ellipse(15.0, 2.0 + by * 0.6, 4.8, 1.6, '#fffaf0');

    // 7. Left Arm reaching across drum + Animated Striking Drumstick
    p.capsule(-6.0, 3.2 + by, 1.5, 5.2 + by + beat * 0.4, 2.8, '#7c431d');
    p.capsule(-6.0, 2.8 + by, 1.5, 4.8 + by + beat * 0.4, 2.2, '#b8723a');
    p.ellipse(2.8, 5.0 + by + beat * 0.4, 2.5, 2.3, '#f3d1b8');
    p.capsule(-1.5, 7.6 + by + beat * 0.4, 13.5, -0.4 + by + beat * 0.9, 1.0, '#8c5228');
    p.capsule(-1.2, 7.3 + by + beat * 0.4, 13.2, -0.7 + by + beat * 0.9, 0.55, '#e2b170');
    p.ellipse(13.8, -1.0 + by + beat * 0.9, 1.3, 1.3, '#e2b170');

    // 8. Faceted Sky-Blue Sanctuary Crystal Brooch
    p.diamond(4.5, -4.5 + by, 2.9, 3.8, '#78350f');
    p.diamond(4.5, -4.5 + by, 2.4, 3.2, '#c89b54');
    p.diamond(4.5, -4.5 + by, 1.7, 2.4, '#0284c7');
    p.diamond(4.2, -4.9 + by, 1.15, 1.75, '#38bdf8');
    p.px(4.5, -5.8 + by, '#ffffff');

    // 9. Cute Round Monkey Head, Ear & Clean Cream Face Mask
    p.ellipse(-9.5, -14.0 + by, 3.4, 3.6, '#7c431d');
    p.ellipse(-9.2, -14.0 + by, 2.2, 2.4, '#f3d1b8');
    p.ellipse(-9.0, -14.0 + by, 1.1, 1.2, '#d99e82');
    p.shadedEllipse(-0.5, -15.5 + by, 9.8, 9.2, '#b8723a', '#7c431d', '#d89555');
    p.ellipse(1.8, -15.2 + by, 5.2, 4.8, '#f7dec8');
    p.ellipse(5.8, -15.6 + by, 4.2, 4.4, '#f7dec8');
    p.ellipse(3.6, -12.2 + by, 6.2, 4.4, '#fff4e6');
    p.ellipse(0.2, -12.6 + by, 2.0, 1.2, '#f4a0a6');
    p.ellipse(7.8, -13.2 + by, 1.5, 1.0, '#f4a0a6');

    // 10. Style 2 Enclosed 4x4 Glossy Storybook Eyes + Joyful Smile
    // Left eye (solid dark rounded 4x4 with enclosed inner white catchlight)
    p.rect(1, -17 + by, 2, 1, '#1c120d');
    p.rect(0, -16 + by, 4, 2, '#1c120d');
    p.rect(1, -14 + by, 2, 1, '#1c120d');
    p.px(1, -16 + by, '#ffffff');
    p.px(2, -15 + by, '#4a3228');
    // Right eye (3x4 rounded with enclosed inner white catchlight)
    p.rect(6, -18 + by, 2, 1, '#1c120d');
    p.rect(6, -17 + by, 3, 2, '#1c120d');
    p.rect(6, -15 + by, 2, 1, '#1c120d');
    p.px(6, -17 + by, '#ffffff');
    p.px(7, -16 + by, '#4a3228');
    p.ellipse(5.5, -14.0 + by, 1.2, 0.75, '#d86874'); // Cute pink nose
    p.ellipse(4.8, -11.0 + by, 2.2, 1.6, '#6e1d24'); // Joyful open smile
    p.ellipse(4.6, -10.4 + by, 1.4, 0.85, '#f08c96'); // Tongue
  } else if (weaponKey === 'fox') {
    // Smooth 64x64 Nine-Tailed Pyro Kitsune (Style 1 Crisp Colors + Style 2 Flowing 9-Tail Silhouette, Curved Crimson Capelet & Enclosed Glossy Eyes!)
    const sway = step * 1.1;

    // 1. Lush Curved Flowing Leaf-Shaped Nine Tails fanning in a graceful crescent arc (-X)
    const curvedTails = [
      [[-3, 12 + by, 3.6], [-11, 16 + by + sway * 0.4, 4.6], [-19, 17 + by + sway * 0.7, 3.8], [-25, 15 + by + sway, 2.2], [-27, 14 + by + sway, 1.1]],
      [[-4, 8 + by, 3.8], [-14, 9 + by + sway * 0.3, 4.8], [-22, 6 + by + sway * 0.6, 3.9], [-27, 2 + by + sway * 0.8, 2.3], [-29, 0 + by + sway * 0.9, 1.1]],
      [[-4, 4 + by, 4.0], [-14, 0 + by - sway * 0.2, 5.0], [-22, -5 + by - sway * 0.4, 4.0], [-26, -10 + by - sway * 0.6, 2.4], [-27, -12 + by - sway * 0.7, 1.2]],
      [[-3, 0 + by, 3.8], [-11, -8 + by - sway * 0.3, 4.8], [-18, -15 + by - sway * 0.6, 3.9], [-22, -19 + by - sway * 0.8, 2.3], [-24, -20 + by - sway * 0.9, 1.1]],
      [[-2, -2 + by, 3.6], [-8, -13 + by + sway * 0.2, 4.6], [-11, -21 + by + sway * 0.4, 3.7], [-13, -25 + by + sway * 0.6, 2.2], [-14, -27 + by + sway * 0.7, 1.1]],
      [[0, -2 + by, 3.2], [-2, -13 + by - sway * 0.2, 3.8], [-2, -20 + by - sway * 0.4, 3.0], [-3, -24 + by - sway * 0.5, 1.8]]
    ];
    for (const pts of curvedTails) {
      const shadowPts = pts.map(([x, y, r]) => [x, y + 1.0, r]);
      p.ribbon(shadowPts, '#a84416');
      p.ribbon(pts, '#eb863c');
      const hiPts = pts.slice(0, -1).map(([x, y, r]) => [x + 0.5, y - 0.8, r * 0.58]);
      p.ribbon(hiPts, '#f7ad6a');
      const tip = pts[pts.length - 1];
      const pre = pts[pts.length - 2];
      const mid = pts[pts.length - 3];
      const mx = (mid[0] + pre[0]) * 0.5;
      const my = (mid[1] + pre[1]) * 0.5;
      p.ribbon([[mx, my, pre[2] * 1.1], [pre[0], pre[1], pre[2] * 0.95], [tip[0], tip[1], tip[2] * 0.95]], '#fdf2dc');
      p.ellipse(tip[0], tip[1], Math.max(1.1, tip[2] * 0.8), Math.max(1.1, tip[2] * 0.8), '#ffffff');
    }

    // 2. Graceful Prancing Fox Legs (3 planted + delicate raised front-right paw)
    p.capsule(-4.0, 13.5 + by, -4.5, 22.5 + by + legL * 0.4, 2.8, '#b8501a');
    p.capsule(-4.0, 13.0 + by, -4.2, 22.0 + by + legL * 0.4, 2.2, '#eb863c');
    p.ellipse(-3.2, 23.2 + by + legL * 0.4, 3.1, 1.6, '#eb863c');

    p.capsule(3.5, 13.5 + by, 5.2, 21.5 + by + legR * 0.4, 2.5, '#a84416');
    p.ellipse(6.0, 22.2 + by + legR * 0.4, 2.8, 1.5, '#cf6224');

    p.capsule(10.5, 12.5 + by, 11.2, 23.8 + by + legL * 0.3, 2.9, '#b8501a');
    p.capsule(10.5, 12.0 + by, 11.2, 23.2 + by + legL * 0.3, 2.3, '#eb863c');
    p.ellipse(12.0, 24.4 + by + legL * 0.3, 3.1, 1.6, '#eb863c');

    p.capsule(15.2, 10.5 + by, 20.5, 13.5 + by - sway * 0.6, 2.6, '#b8501a');
    p.capsule(15.2, 10.0 + by, 20.2, 13.0 + by - sway * 0.6, 2.0, '#eb863c');
    p.capsule(20.2, 13.0 + by - sway * 0.6, 19.2, 17.5 + by - sway * 0.6, 2.1, '#eb863c');
    p.ellipse(18.6, 18.0 + by - sway * 0.6, 2.3, 1.7, '#f7ad6a');

    // 3. Plump Compact Fox Body + Fluffy Ivory Chest
    p.shadedEllipse(5.5, 9.5 + by, 10.8, 7.6, '#eb863c', '#b8501a', '#f7ad6a');
    p.ellipse(13.5, 10.5 + by, 6.2, 6.2, '#fdf2dc');
    p.ellipse(14.2, 9.8 + by, 4.2, 4.4, '#ffffff');

    // 4. Lush Curved U-Draped Crimson Battle Capelet (Style 2 cloak silhouette + sleek gold hem)
    p.shadedEllipse(9.2, 4.2 + by, 8.8, 5.4, '#b93838', '#7f1d1d', '#d44848');
    p.ribbon([[2.2, 3.0 + by, 3.2], [8.5, 5.2 + by, 4.4], [15.5, 3.2 + by, 3.5], [20.2, 3.8 + by, 2.2]], '#b93838');
    p.ribbon([[1.6, 5.8 + by, 0.8], [8.5, 9.2 + by, 0.85], [15.2, 6.6 + by, 0.8], [20.4, 5.6 + by, 0.7]], '#c89b54');
    // Faceted Sky-Blue Sanctuary Crystal Brooch at front clasp
    p.diamond(17.0, 2.8 + by, 2.9, 3.8, '#78350f');
    p.diamond(17.0, 2.8 + by, 2.4, 3.2, '#c89b54');
    p.diamond(17.0, 2.8 + by, 1.7, 2.4, '#0284c7');
    p.diamond(16.7, 2.4 + by, 1.15, 1.8, '#38bdf8');
    p.px(17.0, 1.5 + by, '#ffffff');

    // 5. Tall Fluffy Pointed Fox Ears with Dark Espresso Tips
    p.tri(4.0, -9.5 + by, 6.0, -24.5 + by, 12.8, -14.2 + by, '#eb863c');
    p.tri(5.6, -11.2 + by, 6.8, -21.2 + by, 10.8, -14.6 + by, '#fdf2dc');
    p.tri(5.2, -20.2 + by, 6.0, -24.5 + by, 8.8, -19.8 + by, '#3b2418');

    p.tri(14.5, -14.2 + by, 21.5, -24.8 + by, 22.8, -10.8 + by, '#eb863c');
    p.tri(16.2, -13.8 + by, 20.5, -21.2 + by, 21.4, -12.2 + by, '#fdf2dc');
    p.tri(18.6, -20.2 + by, 21.5, -24.8 + by, 22.2, -19.2 + by, '#3b2418');

    // 6. Adorable Rounded Chubby Fox Head + Fluffy Cream Cheeks & Snout
    p.shadedEllipse(14.2, -8.5 + by, 10.2, 8.4, '#eb863c', '#b8501a', '#f7ad6a');
    p.ellipse(9.5, -4.8 + by, 5.8, 4.4, '#fdf2dc');
    p.ellipse(19.8, -5.6 + by, 5.2, 4.0, '#fdf2dc');
    p.ellipse(15.2, -4.6 + by, 7.6, 4.2, '#ffffff');
    p.ellipse(13.2, -13.4 + by, 1.5, 0.9, '#fdf2dc');
    p.ellipse(19.6, -13.6 + by, 1.4, 0.9, '#fdf2dc');
    p.ellipse(9.8, -5.6 + by, 2.2, 1.2, '#f4a296');
    p.ellipse(22.2, -6.2 + by, 1.4, 0.9, '#f4a296');

    // 7. Style 2 Enclosed 4x4 Glossy Storybook Eyes + Cute Button Nose & Gentle Smile
    // Left eye (solid dark 4x4 rounded with enclosed inner white catchlight)
    p.rect(12, -11 + by, 2, 1, '#1c120d');
    p.rect(11, -10 + by, 4, 2, '#1c120d');
    p.rect(12, -8 + by, 2, 1, '#1c120d');
    p.px(12, -10 + by, '#ffffff');
    p.px(13, -9 + by, '#4a3228');
    // Right eye (3x4 rounded with enclosed inner white catchlight)
    p.rect(20, -11 + by, 2, 1, '#1c120d');
    p.rect(19, -10 + by, 3, 2, '#1c120d');
    p.rect(20, -8 + by, 2, 1, '#1c120d');
    p.px(20, -10 + by, '#ffffff');
    p.px(21, -9 + by, '#4a3228');

    p.ellipse(20.2, -6.8 + by, 1.5, 1.0, '#291a12'); // Dark button nose
    p.px(16, -5 + by, '#3b2418');
    p.px(17, -4 + by, '#3b2418');
    p.px(18, -4 + by, '#3b2418');
    p.px(19, -4 + by, '#3b2418');
    p.px(20, -5 + by, '#3b2418');
  } else if (weaponKey === 'unicorn') {
    // Smooth 64x64 Prism Unicorn (Variant 1B — matched to Storybook Chubby Artwork: Big Cute Head, Short Crimson Brass Capelet, Pearlescent Pastel Mane & Tail, Rearing Golden Hooves!)
    const hop = step * 1.3;

    // 1. Flowing Pearlescent Pastel Tail (-X) — smooth blended hair strands (cream-pearl base + soft blush/lavender/sky wisps)
    p.ribbon([[-9.5, 7.5 + by, 2.8], [-15.8, 10.2 + by + hop * 0.4, 3.4], [-21.0, 6.2 + by + hop * 0.6, 2.7], [-20.0, 2.2 + by + hop * 0.7, 1.6]], '#e6d8e8');
    p.ribbon([[-9.8, 7.2 + by, 2.2], [-15.6, 9.6 + by + hop * 0.4, 2.7], [-20.4, 6.0 + by + hop * 0.6, 2.0], [-19.6, 2.5 + by + hop * 0.7, 1.1]], '#fdf6f8');
    // Delicate flowing pastel streaks along tail curve
    p.ribbon([[-11.5, 6.5 + by, 1.1], [-16.2, 8.2 + by + hop * 0.4, 1.2], [-19.8, 4.8 + by + hop * 0.6, 0.9]], '#f7bed4');
    p.ribbon([[-11.8, 8.2 + by, 1.0], [-16.5, 10.4 + by + hop * 0.4, 1.1], [-20.6, 6.8 + by + hop * 0.6, 0.85]], '#c4e6fb');
    p.ribbon([[-13.5, 9.0 + by, 0.75], [-17.8, 9.2 + by + hop * 0.4, 0.75]], '#ddd4fb');

    // 2. Stubby Hind Legs + Antique Gold Hooves
    p.capsule(-8.5, 11.2 + by, -10.0, 17.8 + by + legL, 2.4, '#e8dfd2');
    p.capsule(-8.3, 11.2 + by, -9.7, 17.4 + by + legL, 1.9, '#faf8f4');
    p.ellipse(-10.0, 19.0 + by + legL, 2.3, 1.5, '#b8893c');
    p.px(-10.5, 18.6 + by + legL, '#fde68a');

    p.capsule(-2.2, 11.8 + by, -1.6, 17.8 + by + legR, 2.3, '#dcd2c4');
    p.capsule(-2.0, 11.8 + by, -1.4, 17.4 + by + legR, 1.8, '#f5f0e8');
    p.ellipse(-1.2, 19.0 + by + legR, 2.3, 1.5, '#9a6b24');
    p.px(-1.6, 18.6 + by + legR, '#fde68a');

    // 3. Compact Plump Chubby Snow-White Pony Body
    p.shadedEllipse(-3.2, 8.5 + by, 8.6, 6.4, '#faf8f4', '#e3dacd', '#ffffff');
    p.shadedEllipse(1.2, 4.5 + by, 5.6, 4.8, '#faf8f4', '#e3dacd', '#ffffff');

    // 4. Playful Rearing Front Legs + Antique Gold Hooves (+X)
    p.capsule(4.8, 5.0 + by, 10.4, 4.2 + by - hop * 0.4, 2.1, '#e3dacd');
    p.capsule(4.8, 4.6 + by, 10.2, 3.8 + by - hop * 0.4, 1.65, '#ffffff');
    p.capsule(10.2, 3.8 + by - hop * 0.4, 12.2, 6.6 + by - hop * 0.4, 1.75, '#faf8f4');
    p.ellipse(12.9, 7.6 + by - hop * 0.4, 2.1, 1.5, '#b8893c');
    p.px(12.4, 7.2 + by - hop * 0.4, '#fde68a');

    p.capsule(1.8, 6.5 + by, 6.2, 8.8 + by - hop * 0.25, 2.2, '#faf8f4');
    p.ellipse(6.8, 10.2 + by - hop * 0.25, 2.1, 1.5, '#b8893c');
    p.px(6.4, 9.8 + by - hop * 0.25, '#fde68a');

    // 5. Short Sleek Royal Crimson Capelet hugging shoulders + Brass Trim + Sanctuary Crystal Brooch
    p.ribbon([[-9.5, 4.6 + by, 2.0], [-3.8, 2.2 + by, 2.4], [2.2, 1.6 + by, 2.2], [6.4, 2.2 + by, 1.8]], '#7f1d1d');
    p.ribbon([[-9.0, 4.2 + by, 1.5], [-3.6, 1.8 + by, 1.9], [2.2, 1.2 + by, 1.7], [6.0, 1.8 + by, 1.4]], '#b93838');
    p.ribbon([[-9.8, 5.6 + by, 0.7], [-3.8, 3.6 + by, 0.75], [2.2, 3.0 + by, 0.75], [6.6, 3.2 + by, 0.65]], '#c89b54');
    // Faceted Sky-Blue Sanctuary Crystal Brooch on chest
    p.diamond(4.8, 2.0 + by, 2.5, 3.4, '#78350f');
    p.diamond(4.8, 2.0 + by, 2.0, 2.9, '#c89b54');
    p.diamond(4.8, 2.0 + by, 1.4, 2.0, '#0284c7');
    p.diamond(4.5, 1.6 + by, 1.0, 1.4, '#38bdf8');
    p.diamond(4.2, 1.2 + by, 0.55, 0.8, '#e0f2fe');

    // 6. Billowing Pearlescent Pastel Mane behind head (natural flowing streaks, NOT blocky stripes!)
    p.ribbon([[-4.8, -16.2 + by, 3.4], [-10.2, -10.5 + by, 3.9], [-10.5, -3.5 + by, 3.4], [-8.5, 1.2 + by, 2.4]], '#e4d6e8');
    p.ribbon([[-4.2, -15.8 + by, 2.8], [-9.4, -10.2 + by, 3.2], [-9.6, -3.8 + by, 2.7], [-8.0, 0.5 + by, 1.8]], '#fdf6f8');
    // Soft flowing pastel watercolor wisps along the mane
    p.ribbon([[-5.2, -16.0 + by, 1.3], [-10.4, -10.8 + by, 1.4], [-10.8, -4.2 + by, 1.2]], '#f7bed4');
    p.ribbon([[-3.8, -14.2 + by, 1.1], [-8.4, -9.2 + by, 1.2], [-8.6, -3.2 + by, 1.0]], '#ddd4fb');
    p.ribbon([[-4.5, -11.5 + by, 0.9], [-8.8, -6.5 + by, 1.0], [-8.4, -1.2 + by, 0.85]], '#c4e6fb');

    // 7. Bigger Adorable Round Storybook Pony Head + Soft Muzzle & Warm Glossy Brown Eye
    p.tri(-3.2, -14.8 + by, -2.0, -21.8 + by, 1.8, -16.5 + by, '#faf8f4');
    p.tri(-2.2, -15.8 + by, -1.6, -19.8 + by, 0.6, -16.8 + by, '#f5d0d8');
    p.shadedEllipse(2.5, -9.5 + by, 8.6, 7.8, '#ffffff', '#e5ddd0', '#ffffff');
    // Soft petite rounded snout
    p.ellipse(9.4, -7.2 + by, 3.7, 3.4, '#fff8f6');
    p.ellipse(10.8, -6.8 + by, 2.1, 2.0, '#f9e3df');
    p.px(11.3, -7.6 + by, '#5c3b21'); // Tiny nostril dot
    p.px(8.8, -5.0 + by, '#78533d');  // Delicate happy smile
    p.px(9.8, -5.0 + by, '#78533d');
    p.px(10.8, -5.6 + by, '#78533d');
    // Soft pearlescent pastel forelock curl
    p.ribbon([[0.8, -16.8 + by, 2.2], [5.4, -16.2 + by, 2.0], [8.8, -14.2 + by, 1.3]], '#fdf6f8');
    p.ribbon([[1.4, -16.6 + by, 1.2], [5.5, -16.0 + by, 1.1]], '#f7bed4');
    p.ribbon([[3.2, -15.6 + by, 0.9], [7.2, -14.8 + by, 0.85]], '#c4e6fb');
    // Big warm glossy brown storybook eye + subtle blush
    p.ellipse(1.2, -7.0 + by, 2.2, 1.4, '#f9ded9');
    p.ellipse(4.6, -10.2 + by, 2.4, 2.6, "#2c1810");
    p.ellipse(4.9, -9.7 + by, 1.4, 1.5, "#6b3e26");
    p.ellipse(3.9, -11.3 + by, 1.0, 1.0, "#ffffff");
    p.px(5.6, -9.2 + by, "#ffffff");

    // 8. Clean Gleaming Golden Spiral Horn on Forehead
    p.tri(6.6, -14.6 + by, 9.8, -13.2 + by, 14.8, -22.2 + by, '#c89b54');
    p.capsule(8.0, -14.2 + by, 14.0, -21.4 + by, 0.8, '#fde047');
    p.px(10.0, -16.8 + by, '#9a6b24');
    p.px(12.2, -19.2 + by, '#9a6b24');
  }

  p.applyOutlineAndBlit(ctx, '#0e0918');
}

// -------------------- DEMON ARMY & BOSSES --------------------

const GOBLIN_BASE = [
  '.KK........KK.',
  'KNnK..KK..KnNK',
  '.KNNKNNNNKNNK.',
  '..KNNNNNNNNK..',
  '..KNRnKKnRNK..',
  '..KNNWWWWNNK..',
  '...KnnnnnnK...',
  '..KooNNNNnnK..',
  '..KooKnnKooK..',
  '...KK....KK...'
];

const WITCH_BASE = [
  '......KKKK......',
  '.....KUUUUK.....',
  '....KUUUUUUK....',
  '...KvvvvvvvvK...',
  '..KGGGGGGGGGGK..',
  '.KKKKKKKKKKKKKK.',
  '...KUUKEEKUUK...',
  '..KvvvUUUUvvvK..',
  '..KvvvvGGvvvvK..',
  '..KvvvUUUUvvvK..',
  '...KvvUUUUvvK...',
  '...KKUUUUUUKK...'
];

const PHANTOM_BASE = [
  '....KKKKKK....',
  '...KLLLLLLK...',
  '..KLCCCCCCLK..',
  '..KCKWKKWKCK..',
  '..KCCCCCCCCK..',
  '..KCcCCCCcCK..',
  '..KCcCcCcCCK..',
  '...K.K..K.K...'
];

const SLIME_BASE = [
  '.......KYK....',
  '......KoK.....',
  '...KKKKKKK....',
  '..KOOOOOOOK...',
  '.KOYOOOOOYOK..',
  '.KOOKROOKROK..',
  'KOOOOOYYOOOOK.',
  'KOOOooooooOOK.',
  '.KKKKKKKKKKK..'
];

const SABOTEUR_BASE = [
  '..KK........KK..',
  '.KVK..KKKK..KVK.',
  '..KVKvvvvvvKVK..',
  '..KvvvvvvvvvvK..',
  '..KvRvvKKvvRvK..',
  '..KvvWWKKWWvvK..',
  '..KvvvvvvvvvvK..',
  '...KvvUUUUvvK...',
  '....KK....KK....'
];

// Inspired directly by the Wizard of Legend dark hooded purple mage!
const SKELETON_MAGE_BASE = [
  '....KKKKKK....',
  '...KTKKKKTK...',
  '..KTTTTTTTKT..',
  '..KTKVTTVKTK..',
  '..KTTTTTTTTK..',
  '...KTWWWWK....',
  '..KvvvvvvvvK..',
  '.KvvUGGGGUvvK.',
  '.KvvUUUUUUvvK.',
  '..KvvUUUUvvK..',
  '..KDDDDDDDDK..',
  '...KK....KK...'
];

// Inspired directly by the Wizard of Legend armored vanguard knights with gold trim!
const SHIELD_ORC_BASE = [
  '....KKKKKK......',
  '...KMMMMMMK.....',
  '..KGGGGGGGGK....',
  '..KSSKWKWSSK....',
  '..KSnTTTTnSKKKKK',
  '.KGGSnKKnSSKooGK',
  '.KSSSKnnKSSKoWGK',
  '.KSSSSSSSSSKoooK',
  '..KDDDDDDDDKooGK',
  '..KooK..KooKoooK',
  '...KK....KKKKKKK'
];

const GOLEM_BASE = [
  '...KK........KK...',
  '..KMK.KKKKKK.KMK..',
  '.KSSSKSSSSSSKSSSK.',
  'KSSMMSSSSSSSSMMSSK',
  'KSSSKYYSSSSYYKSSSK',
  'KSSSKDDSSSSDDKSSSK',
  'KSSSDDDGGGGDDDSSSK',
  'KSSSDDGOOOOGDDSSSK',
  'KSSSDDDGGGGDDDSSSK',
  '.KSSSDDDDDDDDSSSK.',
  '.KDDKSSDDDDSSKDDK.',
  '..KK.KKDDDDKK.KK..'
];

const IMP_CARRIER_BASE = [
  '....KK............KK....',
  '...KYK..KKKKKKKK..KYK...',
  '....KYKKvvvvvvvvKKYK....',
  '...KvvvvvvvvvvvvvvvvK...',
  '..KvKKvvvvvvvvvvvvKKvK..',
  '..KvRRvvvKKKKKKvvvRRvK..',
  '..KvvvvWWvvvvvvWWvvvvK..',
  '...KvvvvUUUUUUUUvvvvK...',
  '....KvvvUUUUUUUUvvvK....',
  '.....KKvvvvvvvvvvKK.....',
  '......KK........KK......'
];

// Sculpted pixel-art wings (no rectangular side blocks!)
const WING_SM_UP = [
  '.KK......',
  'KVvK.....',
  'KvvvKK...',
  'KvvvvvKK.',
  '.KvvvvvvK',
  '.KvvKKvvK',
  '..KK..KK.'
];

const WING_SM_DN = [
  '.....KK..',
  '...KKvvK.',
  '.KKvvvvvK',
  'KvvvvvvvK',
  'KvvKKvvKK',
  '.KK..KK..'
];

const WING_IMP_UP = [
  '.KK.........',
  'KGYK........',
  'KvvvKK......',
  'KvvvvvKK....',
  '.KvvvvvvKK..',
  '.KvvvvvvvvK.',
  '..KvvvKKvvvK',
  '..KvvK..KvvK',
  '...KK....KK.'
];

const WING_IMP_DN = [
  '........KK..',
  '.....KKKvvK.',
  '..KKKvvvvvvK',
  '.KvvvvvvvvvK',
  'KGYvvvvvvvvK',
  'KvvvKKvvKKvK',
  '.KK...KK..KK'
];

// Majestic Crimson Dragon (Side/3/4 profile showing Head, Jaw Flames, Armored Chest, Claws & Curved Tail!)
const DRAGON_SIDE_BODY = [
  '....................................KK.....KK.....',
  '...................................KGYK...KGYK....',
  '....................................KGYK.KGYK.....',
  '.................................KKKKRRRRRRRK.....',
  '................................KRRRRRKYWKRORK....',
  '..............................KKRRRRRRRRRRRRRRK...',
  '.............................KRRRRRRRWWRRWWRRRK...',
  '............................KRRRRRROO..........OO.',
  '.........................KKKRRRRRROYYKK.....KKOYY.',
  '.......................KKRRRRRRRRRRWWK............',
  '..KK................KKKRRRRRRRRRRRRK..............',
  '.KGYK...........KKKKRRRRRRRRRROYYORK..............',
  'KGYRK.......KKKKRRRRRRRRRRRRROYYYYRK..............',
  '.KKRRKKKKKKKRRRRRRRRRRRRRRRROYYYYYRK..............',
  '...KKRRRRRRRRRRRRRRRRRRRRRRROYYYYRK...............',
  '.....KKKKRRRRRRRRRRRRRRRRRRROOOORK................',
  '.........KKKKRRRRRRRKKKKKRRRRRRKK.................',
  '............KRRRKKKK....KRRRK.KK..................',
  '...........KRRRK........KRRRK.....................',
  '..........KRRRRK.......KRRRRK.....................',
  '..........KWWKK........KWWKK......................'
];

const DRAGON_WING_UP = [
  '..KK......................',
  '.KGYK.....................',
  '.KRRRKK...................',
  'KrrrrrrKKK................',
  'KrrRrrrrrrKKK.............',
  '.KrrrrrRrrrrrKKK..........',
  '.KrrrrrrrrRrrrrrKK........',
  '..KrrrrrKKrrrrrRrrK.......',
  '..KrrrKK..KrrrKKrrK.......',
  '...KKK.....KKK..KK........'
];

const DRAGON_WING_DN = [
  '..................KK......',
  '..............KKKKGYK.....',
  '..........KKKKrrrrrrK.....',
  '......KKKKrrrrrRrrrrrK....',
  '..KKKKrrrrRrrrrrrrrrrK....',
  'KrrrrrrrrKKrrrrrKKrrrK....',
  '.KKKrrrKK..KKrrKK..KK.....'
];

// Cool Humanoid Demon Lord with Giant Black Fallen-Angel / Bat Wings & Runic Greatsword!
const DEMON_LORD_BODY = [
  '..KKK..........KKK..',
  '.KRRRK........KRRRK.',
  '..KRRRK.KKKK.KRRRK..',
  '...KRRKKZZZZKKRRK...',
  '....KZZZZZZZZZZK....',
  '....KZZVVZZVVZZK....',
  '.....KZZZZZZZZK.....',
  '..KKKKGGZZZZGGKKKK..',
  '.KGGZZZZZZZZZZZZGGK.',
  'KZZJZZZZKGGKZZZZJZZK',
  'KZZZKKKKGVVGKKKKZZZK',
  '.KKK.KZZGVVGZZK.KKK.',
  '.....KZZKGGKZZK.....',
  '.....KGGGGGGGGK.....',
  '....KZUZZZZZZUZK....',
  '....KZUUKKKKUUZK....',
  '...KZUUK....KUUZK...',
  '...KZZZK....KZZZK...',
  '...KZZZK....KZZZK...',
  '..KGGGKK....KKGGGK..',
  '..KKKK........KKKK..'
];

const DEMON_WING_BLACK_UP = [
  '..KK..................',
  '.KGGK.................',
  '.KZZZKK...............',
  'KZZZZZZKK.............',
  'KZZJZZZZZKKK..........',
  'KZZZZJZZZZZZKKK.......',
  '.KZZZZZJZZZZZZZKK.....',
  '.KZZZZZZZZJZZZZZZK....',
  '..KZZJZZZZZZZZZZZZK...',
  '..KZZZZZZZKKZZZZZZZK..',
  '...KZZZKKK..KKZZZKKK..',
  '...KZZK.......KZZK....',
  '....KK.........KK.....'
];

const DEMON_WING_BLACK_DN = [
  '...............KK.....',
  '...........KKKKGGK....',
  '.......KKKKZZZZZZZK...',
  '...KKKKZZJZZZZZZZZZK..',
  '.KKZZZZZZZZJZZZZZZZK..',
  'KZZZZZJZZZZZZZZJZZZK..',
  'KZZZKKKZZZZZKKKZZZK...',
  '.KKK...KKZZKK..KKK....',
  '.........KK...........'
];

function drawMirroredMatrix(ctx, matrix, palette, offsetX, offsetY) {
  SpriteCache.drawMatrix(ctx, matrix, palette, offsetX, offsetY);
  ctx.save();
  ctx.scale(-1, 1);
  SpriteCache.drawMatrix(ctx, matrix, palette, offsetX, offsetY);
  ctx.restore();
}

export function getCustomEnemyFrameSize(typeKey) {
  const img = _customEnemyImages[typeKey];
  if (img && img.complete && img.naturalHeight > 0) {
    return img.naturalHeight;
  }
  return 0;
}

export function paintEnemySprite(ctx, typeKey, phase, bossPhase = 1, spriteSize = 64) {
  const step = Math.sin(phase * Math.PI * 2);
  const by = step > 0 ? -2 : 0;

  // If a custom 64x64 / 112x112 PNG or 4-frame strip exists in assets/sprites/enemy_<typeKey>_*.png, render it 1:1 crisply!
  const customEnemy = _customEnemyImages[typeKey];
  if (customEnemy && customEnemy.complete && customEnemy.naturalWidth > 0) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const half = spriteSize / 2;
    const isStrip = customEnemy.naturalWidth >= customEnemy.naturalHeight * 2;
    if (isStrip) {
      const frameCount = Math.max(1, Math.round(customEnemy.naturalWidth / customEnemy.naturalHeight));
      const frameIdx = Math.floor((((phase % 1) + 1) % 1) * frameCount) % frameCount;
      const fw = customEnemy.naturalWidth / frameCount;
      ctx.drawImage(customEnemy, frameIdx * fw, 0, fw, customEnemy.naturalHeight, -half, -half, spriteSize, spriteSize);
    } else {
      ctx.drawImage(customEnemy, -half, -half + by, spriteSize, spriteSize);
    }
    ctx.restore();
    return;
  }

  const p = new PixelPainter64();
  if (!p.ctx) return;

  if (typeKey === 'goblin_swarm' || typeKey === 'flesh_swarm') {
    // Hunched Agile Goblin Raider: Angular Skull, Long Pointy Ears, Leather Tunic, Walking Legs & Spiked Club!
    const legL = step > 0 ? -1 : 1;
    const legR = step > 0 ? 1 : -1;
    // Bent Goblin Legs & Boots
    p.rect(-6, 10 + by + legL, 4, 5, '#65a30d');
    p.rect(2, 10 + by + legR, 4, 5, '#65a30d');
    p.rect(-7, 14 + by + legL, 5, 3, '#451a03');
    p.rect(2, 14 + by + legR, 5, 3, '#451a03');
    // Angular Leather Vest, Belt & Loincloth (No round ball!)
    p.tri(-8, -1 + by, 8, -1 + by, 6, 10 + by, '#78350f');
    p.tri(-8, -1 + by, 6, 10 + by, -6, 10 + by, '#9a3412');
    p.rect(-6, 8 + by, 12, 2, '#451a03'); // Belt
    p.rect(-1, 8 + by, 2, 2, '#fbbf24');  // Buckle
    p.tri(-3, 10 + by, 3, 10 + by, 0, 14 + by, '#78350f'); // Loincloth
    // Left Arm + Claw
    p.rect(-10, 0 + by, 3, 7, '#65a30d');
    p.rect(-11, 6 + by, 3, 3, '#bef264');
    // Long Swept Pointy Goblin Ears
    p.tri(-6, -8 + by, -17, -13 + by, -6, -4 + by, '#65a30d');
    p.tri(6, -8 + by, 16, -13 + by, 6, -4 + by, '#84cc16');
    // Angular Goblin Head, Pointed Chin & Hooked Nose
    p.tri(-7, -11 + by, 7, -11 + by, 5, -2 + by, '#84cc16');
    p.tri(-7, -11 + by, 5, -2 + by, -5, -2 + by, '#65a30d');
    p.tri(-4, -2 + by, 4, -2 + by, 1, 2 + by, '#65a30d'); // Pointed chin
    p.tri(5, -8 + by, 11, -5 + by, 5, -4 + by, '#bef264'); // Pointed nose
    // Fierce Slanted Red Eyes & Fangs
    p.rect(-4, -8 + by, 3, 2, '#ef4444');
    p.rect(2, -8 + by, 3, 2, '#ef4444');
    p.rect(-3, -3 + by, 6, 1, '#0e0918');
    p.rect(-2, -4 + by, 1, 2, '#f8fafc');
    p.rect(2, -4 + by, 1, 2, '#f8fafc');
    // Right Arm + Heavy Spiked Wooden Club
    p.rect(7, 0 + by, 4, 6, '#84cc16');
    p.tri(10, 5 + by, 12, -11 + by, 16, -11 + by, '#9a3412');
    p.tri(10, 5 + by, 16, -11 + by, 13, 6 + by, '#78350f');
    p.tri(16, -9 + by, 20, -8 + by, 16, -6 + by, '#cbd5e1');
    p.tri(15, -4 + by, 19, -3 + by, 15, -1 + by, '#cbd5e1');
  } else if (typeKey === 'healer_witch' || typeKey === 'repair_node') {
    // Tall Slender Swamp Witch: Crooked Hat, Angular Face, Corseted Robe, Bubbling Potion Flask & Crystal Staff!
    // Flared Triangular Witch Dress & Tattered Hem
    p.tri(-4, 1 + by, 4, 1 + by, 12, 18 + by, '#4c1d95');
    p.tri(-4, 1 + by, 12, 18 + by, -12, 18 + by, '#3b0764');
    p.tri(-3, 2 + by, 3, 2 + by, 5, 17 + by, '#6d28d9'); // Center dress fold
    // Corseted Waist, Gold Belt & Shawl Shoulders
    p.tri(-8, -4 + by, 8, -4 + by, 4, 2 + by, '#581c87');
    p.tri(-8, -4 + by, 4, 2 + by, -4, 2 + by, '#4c1d95');
    p.rect(-4, 1 + by, 8, 2, '#fbbf24'); // Gold waist belt
    // Left Hand Holding Bubbling Emerald Cauldron/Flask
    p.rect(-10, -2 + by, 3, 6, '#581c87');
    p.rect(-14, 2 + by, 6, 6, '#1e293b'); // Mini cauldron pot
    p.rect(-15, 1 + by, 8, 2, '#334155'); // Cauldron rim
    p.rect(-13, 0 + by, 4, 2, '#34d399'); // Bubbling green brew
    p.rect(-12, -3 + by + (step > 0 ? -1 : 0), 2, 2, '#6ee7b7'); // Rising healing vapor
    // Angular Witch Face, Pointed Chin & Hooked Nose
    p.rect(-5, -11 + by, 10, 6, '#6ee7b7');
    p.tri(-5, -5 + by, 5, -5 + by, 1, -1 + by, '#34d399'); // Pointed chin
    p.tri(4, -9 + by, 9, -6 + by, 4, -5 + by, '#a7f3d0');  // Hooked witch nose
    p.rect(-3, -9 + by, 2, 2, '#064e3b');
    p.rect(2, -9 + by, 2, 2, '#064e3b');
    p.rect(-2, -9 + by, 1, 1, '#34d399');
    p.rect(3, -9 + by, 1, 1, '#34d399');
    // Wide Jagged Hat Brim & Crooked Pointed Witch Hat
    p.tri(-16, -11 + by, 16, -11 + by, 0, -15 + by, '#2e1065');
    p.tri(-8, -13 + by, 8, -13 + by, -2, -25 + by, '#4c1d95');
    p.tri(-2, -25 + by, 4, -20 + by, -11, -28 + by, '#581c87'); // Bent crooked tip!
    p.rect(-7, -14 + by, 14, 2, '#fbbf24'); // Hat band
    // Right Hand + Gnarled Healing Staff with Diamond Emerald
    p.rect(11, -12 + by, 3, 29, '#78350f');
    p.tri(12, -22 + by, 17, -16 + by, 12, -10 + by, '#10b981');
    p.tri(12, -22 + by, 7, -16 + by, 12, -10 + by, '#34d399');
    p.rect(11, -17 + by, 3, 3, '#ffffff');
  } else if (typeKey === 'phantom_specter' || typeKey === 'ghost_pixel') {
    // Hooded Grim Wraith: Pointed Cowl, Hollow Abyss Face, Ribbed Spectral Cloak, Wispy Tail & Claws!
    const wy = step > 0 ? -3 : 3;
    // Tapered Tattered Wraith Cloak & Floating Tail Ribbons (No round ball!)
    p.tri(-11, -3 + by, 11, -3 + by, 6, 9 + by, '#0369a1');
    p.tri(-11, -3 + by, 6, 9 + by, -6, 9 + by, '#075985');
    p.tri(-8, 7 + by, -12, 19 + wy, -2, 11 + by, '#0284c7');
    p.tri(-3, 8 + by, -2, 22 - wy, 4, 10 + by, '#0369a1');
    p.tri(2, 8 + by, 8, 20 + wy, 7, 7 + by, '#38bdf8');
    // Spectral Rib-Armor Chest Streaks
    p.rect(-5, 0 + by, 10, 1, '#67e8f9');
    p.rect(-4, 3 + by, 8, 1, '#67e8f9');
    p.rect(-3, 6 + by, 6, 1, '#38bdf8');
    // Broad Angular Shoulder Mantle
    p.tri(-15, -2 + by, 0, -7 + by, -6, 3 + by, '#0284c7');
    p.tri(15, -2 + by, 0, -7 + by, 6, 3 + by, '#38bdf8');
    // Pointed Wraith Hood & Hollow Dark Face Abyss
    p.tri(-9, -5 + by, 9, -5 + by, -2, -21 + by, '#0284c7');
    p.tri(-7, -5 + by, 7, -5 + by, 0, -18 + by, '#38bdf8');
    p.tri(-6, -5 + by, 6, -5 + by, 0, -14 + by, '#082f49'); // Dark void inside hood
    // Glowing Spectral Slit Eyes
    p.rect(-4, -9 + by, 3, 2, '#ffffff');
    p.rect(2, -9 + by, 3, 2, '#ffffff');
    p.rect(-3, -10 + by, 2, 1, '#67e8f9');
    p.rect(3, -10 + by, 2, 1, '#67e8f9');
    // Reaching Spectral Claw Hands
    p.tri(-13, 1 + by, -19, 5 + by, -12, 6 + by, '#bae6fd');
    p.tri(12, 0 + by, 20, 3 + by, 13, 5 + by, '#bae6fd');
    p.tri(12, 4 + by, 19, 7 + by, 12, 8 + by, '#67e8f9');
  } else if (typeKey === 'kamikaze_slime' || typeKey === 'kamikaze_runner') {
    // Volatile Jagged Magma-Crystal Bomb Fiend with Iron Straps, Plunger Fuse & Spiky Shards!
    const hot = step > 0 ? '#ef4444' : '#f97316';
    const core = step > 0 ? '#ffffff' : '#fde047';
    // Flat Rippling Magma Base & Tendrils (Not a ball!)
    p.rect(-13, 12 + by, 26, 4, '#7c2d12');
    p.tri(-14, 15 + by, -9, 10 + by, -5, 16 + by, '#9a3412');
    p.tri(5, 16 + by, 10, 10 + by, 15, 15 + by, '#9a3412');
    // Angular Multifaceted Jagged Magma Body & Crystal Spikes
    p.tri(-13, 13 + by, 0, -8 + by, 13, 13 + by, '#c2410c');
    p.tri(-11, 12 + by, -18, 0 + by, -4, 1 + by, hot);   // Left jagged shard
    p.tri(11, 12 + by, 18, 0 + by, 4, 1 + by, hot);     // Right jagged shard
    p.tri(-9, 6 + by, -11, -7 + by, 0, 0 + by, '#ea580c'); // Upper-left spike
    p.tri(9, 6 + by, 11, -7 + by, 0, 0 + by, '#ea580c');   // Upper-right spike
    p.tri(-8, 12 + by, 0, -5 + by, 8, 12 + by, hot);
    // Glowing Volatile Inner Core
    p.tri(-5, 10 + by, 0, -1 + by, 5, 10 + by, core);
    // Iron Bomb Strap Belt & Rivets
    p.rect(-12, 5 + by, 24, 3, '#1e293b');
    p.rect(-9, 6 + by, 2, 1, '#94a3b8');
    p.rect(7, 6 + by, 2, 1, '#94a3b8');
    // Top Dynamite Detonator Cap & Sparking Fuse
    p.rect(-4, -10 + by, 8, 4, '#334155');
    p.rect(-1, -15 + by, 3, 5, '#78350f');
    p.tri(1, -15 + by, -5, -22 + by, 6, -19 + by, '#f97316');
    p.rect(-1, -19 + by, 4, 4, core);
    // Angry Slanted Eyes & Jagged Maw
    p.tri(-8, 0 + by, -2, 3 + by, -7, 4 + by, core);
    p.tri(8, 0 + by, 2, 3 + by, 7, 4 + by, core);
    p.rect(-6, 9 + by, 12, 3, '#0e0918');
    p.rect(-4, 9 + by, 2, 2, core);
    p.rect(2, 9 + by, 2, 2, core);
  } else if (typeKey === 'shadow_saboteur' || typeKey === 'emp_saboteur') {
    // Sleek Winged Shadow-Ninja Assassin Imp with Twin EMP Daggers & Horned Cowl!
    const wy = step > 0 ? -4 : 3;
    const legL = step > 0 ? -1 : 1;
    const legR = step > 0 ? 1 : -1;
    // Sharp Scalloped Bat-Blade Wings
    p.tri(-4, -2 + by, -26, -16 + wy, -20, -2 + wy, '#3b0764');
    p.tri(-4, -2 + by, -20, -2 + wy, -12, 5 + wy, '#581c87');
    p.tri(4, -2 + by, 26, -16 + wy, 20, -2 + wy, '#3b0764');
    p.tri(4, -2 + by, 20, -2 + wy, 12, 5 + wy, '#581c87');
    // Agile Ninja Legs & Greaves
    p.rect(-6, 9 + by + legL, 4, 7, '#1e162e');
    p.rect(2, 9 + by + legR, 4, 7, '#1e162e');
    p.rect(-6, 12 + by + legL, 4, 2, '#f43f5e'); // Crimson shin wrap
    p.rect(2, 12 + by + legR, 4, 2, '#f43f5e');
    // V-Shaped Void Armor Torso & Crimson Waist Sash
    p.tri(-8, -3 + by, 8, -3 + by, 4, 8 + by, '#3b0764');
    p.tri(-8, -3 + by, 4, 8 + by, -4, 8 + by, '#1e162e');
    p.rect(-5, 7 + by, 10, 2, '#f43f5e'); // Belt sash
    p.tri(-5, -2 + by, 5, -2 + by, 0, 5 + by, '#6d28d9');
    // Angular Horned Assassin Hood & Mask
    p.tri(-8, -11 + by, -13, -22 + by, -3, -13 + by, '#fbbf24');
    p.tri(8, -11 + by, 13, -22 + by, 3, -13 + by, '#fbbf24');
    p.tri(-7, -4 + by, 7, -4 + by, 0, -17 + by, '#4c1d95');
    p.rect(-5, -11 + by, 10, 6, '#1e162e'); // Ninja face mask
    p.rect(-4, -9 + by, 3, 2, '#f43f5e');  // Glowing magenta eyes
    p.rect(2, -9 + by, 3, 2, '#f43f5e');
    // Twin Glowing Crimson EMP Daggers (Left & Right)
    p.tri(-8, 1 + by, -20, 6 + by, -10, 7 + by, '#f43f5e');
    p.tri(8, -1 + by, 22, 3 + by, 10, 6 + by, '#f43f5e');
    p.tri(10, 1 + by, 19, 3 + by, 11, 4 + by, '#fda4af');
  } else if (typeKey === 'skeleton_mage') {
    // Tall Undead Lich Necromancer: Angular Skull, Spiked Pauldrons, Exposed Ribcage, Tattered Robe & Crystal Staff!
    // Tattered Necromancer Robe Skirt (Triangular flare, no oval!)
    p.tri(-5, 5 + by, 5, 5 + by, 11, 19 + by, '#3b0764');
    p.tri(-5, 5 + by, 11, 19 + by, -11, 19 + by, '#1e162e');
    p.rect(-8, 17 + by, 16, 2, '#7e22ce'); // Robe trim
    // Exposed Bony Ribcage & Spine
    p.rect(-5, -3 + by, 10, 9, '#0e0918');
    p.rect(-1, -3 + by, 2, 9, '#cbd5e1'); // Spine column
    p.rect(-5, -2 + by, 10, 1, '#fef3c7'); // Rib 1
    p.rect(-5, 1 + by, 10, 1, '#fef3c7');  // Rib 2
    p.rect(-4, 4 + by, 8, 1, '#fef3c7');   // Rib 3
    p.rect(-5, 6 + by, 10, 2, '#fbbf24');  // Gold lich belt
    // Spiked Dark Pauldrons & Bony Arms
    p.tri(-5, -4 + by, -14, -7 + by, -9, 1 + by, '#581c87');
    p.tri(5, -4 + by, 14, -7 + by, 9, 1 + by, '#581c87');
    p.rect(-9, 0 + by, 2, 6, '#fef3c7');
    p.rect(7, 0 + by, 4, 2, '#fef3c7');
    // Pointed Lich Hood + Chiseled Angular Skull + Jawbone
    p.tri(-9, -4 + by, 9, -4 + by, 0, -21 + by, '#4c1d95');
    p.rect(-6, -13 + by, 12, 6, '#fef3c7'); // Upper cranium
    p.rect(-4, -7 + by, 8, 4, '#cbd5e1');   // Narrower jawbone
    p.rect(-3, -5 + by, 1, 2, '#0e0918');   // Teeth gaps
    p.rect(0, -5 + by, 1, 2, '#0e0918');
    p.rect(2, -5 + by, 1, 2, '#0e0918');
    // Glowing Purple Eye Sockets
    p.rect(-4, -11 + by, 3, 3, '#0e0918');
    p.rect(2, -11 + by, 3, 3, '#0e0918');
    p.rect(-3, -10 + by, 2, 2, '#c084fc');
    p.rect(2, -10 + by, 2, 2, '#c084fc');
    // Tall Bone-and-Wood Staff with Diamond Arcane Crystal
    p.rect(12, -12 + by, 3, 30, '#78350f');
    p.tri(13, -23 + by, 19, -16 + by, 13, -9 + by, '#9333ea');
    p.tri(13, -23 + by, 7, -16 + by, 13, -9 + by, '#c084fc');
    p.rect(12, -17 + by, 3, 3, '#ffffff');
  } else if (typeKey === 'risen_skeleton') {
    // Graveyard Risen Skeleton Warrior: Cracked Angular Skull, Glowing Emerald Eyes, Ribcage, Tattered Grave Rags & Bone Cleaver!
    const legL = step > 0 ? -1 : 1;
    const legR = step > 0 ? 1 : -1;
    // Bony Femurs & Grave-Dirt Boots
    p.rect(-6, 9 + by + legL, 3, 8, '#cbd5e1');
    p.rect(3, 9 + by + legR, 3, 8, '#cbd5e1');
    p.rect(-7, 15 + by + legL, 4, 3, '#44403c');
    p.rect(3, 15 + by + legR, 4, 3, '#44403c');
    // Tattered Grave Shroud & Pelvis
    p.tri(-7, 5 + by, 7, 5 + by, 9, 13 + by, '#334155');
    p.tri(-7, 5 + by, 9, 13 + by, -9, 13 + by, '#1e293b');
    p.rect(-4, 6 + by, 8, 3, '#cbd5e1');
    // Exposed Ribcage & Spine
    p.rect(-5, -3 + by, 10, 9, '#0e0918');
    p.rect(-1, -3 + by, 2, 9, '#94a3b8');
    p.rect(-5, -2 + by, 10, 2, '#f1f5f9');
    p.rect(-5, 1 + by, 10, 2, '#e2e8f0');
    p.rect(-4, 4 + by, 8, 1, '#cbd5e1');
    // Bony Arms & Rusted Shoulder Shard
    p.tri(-5, -4 + by, -12, -6 + by, -8, 0 + by, '#475569');
    p.rect(-9, 0 + by, 2, 7, '#e2e8f0');
    p.rect(6, -1 + by, 5, 2, '#e2e8f0');
    // Angular Cracked Skull + Rusted Iron Crown Shard
    p.rect(-6, -15 + by, 12, 7, '#f8fafc');
    p.rect(-4, -8 + by, 8, 4, '#cbd5e1');
    p.tri(-6, -15 + by, -1, -20 + by, 3, -15 + by, '#64748b'); // Rusted helm shard
    p.rect(1, -14 + by, 2, 3, '#334155'); // Skull crack
    // Teeth gaps
    p.rect(-3, -6 + by, 1, 2, '#0e0918');
    p.rect(0, -6 + by, 1, 2, '#0e0918');
    p.rect(2, -6 + by, 1, 2, '#0e0918');
    // Glowing Necromantic Emerald Eyes
    p.rect(-4, -12 + by, 3, 3, '#0e0918');
    p.rect(2, -12 + by, 3, 3, '#0e0918');
    p.rect(-3, -11 + by, 2, 2, '#34d399');
    p.rect(2, -11 + by, 2, 2, '#34d399');
    // Jagged Grave Bone-Cleaver Sword
    p.rect(10, -4 + by, 3, 11, '#78350f');
    p.tri(9, -4 + by, 15, -4 + by, 13, -18 + by, '#94a3b8');
    p.rect(11, -14 + by, 2, 8, '#e2e8f0');
    p.rect(8, -4 + by, 7, 2, '#475569'); // Crossguard
  } else if (typeKey === 'shield_orc' || typeKey === 'siege_ram') {
    // Hulking Iron-Clad Orc Juggernaut: Trapezoidal Muscular Torso, Square Jaw + Tusks, Pauldron & Tower Shield!
    const legL = step > 0 ? -1 : 1;
    const legR = step > 0 ? 1 : -1;
    // Heavy Armored Boots & Legs
    p.rect(-10, 11 + by + legL, 6, 8, '#365314');
    p.rect(1, 11 + by + legR, 6, 8, '#365314');
    p.rect(-11, 15 + by + legL, 7, 4, '#1e293b');
    p.rect(1, 15 + by + legR, 7, 4, '#1e293b');
    // Broad Trapezoidal Muscular Orc Torso & Iron Belt (No round ball!)
    p.tri(-13, -4 + by, 9, -4 + by, 6, 11 + by, '#4d7c0f');
    p.tri(-13, -4 + by, 6, 11 + by, -9, 11 + by, '#365314');
    p.rect(-9, -2 + by, 12, 8, '#65a30d'); // Pectoral armor/muscle plates
    p.rect(-9, 9 + by, 15, 3, '#78350f');  // Thick leather belt
    p.rect(-3, 9 + by, 4, 3, '#fbbf24');   // Gold buckle
    // Left Spiked Iron Shoulder Pauldron & Back Cleaver Arm
    p.tri(-16, -6 + by, -7, -6 + by, -12, 3 + by, '#475569');
    p.tri(-14, -6 + by, -18, -13 + by, -10, -6 + by, '#cbd5e1'); // Shoulder spike
    p.rect(-15, 1 + by, 4, 7, '#4d7c0f');
    // Chiseled Square-Jawed Orc Head, Iron Helm & Boar Tusks
    p.rect(-8, -15 + by, 14, 11, '#65a30d'); // Square skull/jaw
    p.rect(-9, -9 + by, 16, 5, '#4d7c0f');   // Heavy lower jaw
    p.tri(-9, -15 + by, 7, -15 + by, -1, -21 + by, '#334155'); // Iron helm dome
    p.rect(-9, -15 + by, 16, 3, '#64748b');  // Helm brow band
    p.tri(-2, -19 + by, 0, -25 + by, 2, -19 + by, '#cbd5e1');  // Helm spike
    // Upward Ivory Boar Tusks & Glowing Red Eyes
    p.tri(-8, -5 + by, -11, -12 + by, -5, -6 + by, '#fef3c7');
    p.tri(6, -5 + by, 9, -12 + by, 3, -6 + by, '#fef3c7');
    p.rect(-5, -12 + by, 3, 2, '#ef4444');
    p.rect(2, -12 + by, 3, 2, '#ef4444');
    // Massive Bevelled Oak & Iron Front Tower Shield
    p.rect(6, -13 + by, 14, 30, '#475569'); // Outer steel frame
    p.rect(8, -10 + by, 10, 24, '#78350f'); // Oak planks
    p.rect(12, -10 + by, 2, 24, '#451a03'); // Plank seam
    p.rect(6, -13 + by, 15, 3, '#94a3b8');  // Top steel rim
    p.rect(6, 14 + by, 15, 3, '#94a3b8');   // Bottom steel rim
    p.tri(13, -4 + by, 18, 2 + by, 13, 8 + by, '#fbbf24'); // Diamond shield boss
    p.tri(13, -4 + by, 8, 2 + by, 13, 8 + by, '#f59e0b');
    p.tri(20, 0 + by, 25, 2 + by, 20, 4 + by, '#cbd5e1');  // Front shield spike
  } else if (typeKey === 'armored_golem' || typeKey === 'armored_tank') {
    // Chiseled Polygonal Obsidian-Stone Titan Golem: Zero Ellipses, Monolith Shoulders, Hulking Fists & Molten Core!
    const legL = step > 0 ? -1 : 1;
    const legR = step > 0 ? 1 : -1;
    // Pillar Stone Legs
    p.rect(-11, 10 + by + legL, 8, 9, '#1e293b');
    p.rect(3, 10 + by + legR, 8, 9, '#1e293b');
    p.rect(-12, 12 + by + legL, 9, 3, '#475569');
    p.rect(3, 12 + by + legR, 9, 3, '#475569');
    // Narrow Stone Waist & Polygonal Trapezoid Chest Monolith
    p.rect(-7, 7 + by, 14, 4, '#334155');
    p.tri(-15, -7 + by, 15, -7 + by, 9, 8 + by, '#475569');
    p.tri(-15, -7 + by, 9, 8 + by, -9, 8 + by, '#334155');
    p.tri(-12, -6 + by, 12, -6 + by, 0, 5 + by, '#64748b'); // Upper chest bevel
    // Towering Jagged Stone Shoulder Pauldrons & Giant Articulated Fists
    p.tri(-12, -6 + by, -22, -12 + by, -18, 3 + by, '#64748b');
    p.tri(12, -6 + by, 22, -12 + by, 18, 3 + by, '#64748b');
    p.rect(-20, 1 + by - legL, 7, 10, '#334155'); // Left stone gauntlet
    p.rect(13, 1 + by - legR, 7, 10, '#334155');  // Right stone gauntlet
    p.rect(-20, 2 + by - legL, 7, 2, '#f97316');  // Runic magma band on arm
    p.rect(13, 2 + by - legR, 7, 2, '#f97316');
    // Diamond Molten Magma Core in Chest
    p.tri(0, -5 + by, 6, 1 + by, 0, 7 + by, '#ea580c');
    p.tri(0, -5 + by, -6, 1 + by, 0, 7 + by, '#f97316');
    p.tri(0, -3 + by, 3, 1 + by, 0, 5 + by, '#fde047');
    p.tri(0, -3 + by, -3, 1 + by, 0, 5 + by, '#ffffff');
    // Flat-Topped Chiseled Monolith Head & Glowing Golden Visor
    p.rect(-8, -17 + by, 16, 10, '#475569');
    p.tri(-8, -17 + by, 8, -17 + by, 0, -21 + by, '#94a3b8');
    p.rect(-6, -13 + by, 12, 3, '#0e0918'); // Visor recess
    p.rect(-5, -12 + by, 10, 2, '#fde047'); // Glowing visor slit
  } else if (typeKey === 'imp_carrier' || typeKey === 'carrier') {
    // Winged Gargoyle Arch-Demon Carrier: Multi-Ribbed Bat Wings, Armored Carapace, Spawn Cage & 4-Horned Skull!
    const wy = step > 0 ? -5 : 4;
    // Giant Multi-Ribbed Bat Wings (Left & Right with Scalloped Membranes)
    p.tri(-6, -4 + by, -30, -20 + wy, -25, 0 + wy, '#3b0764');
    p.tri(-6, -4 + by, -25, 0 + wy, -15, 8 + wy, '#581c87');
    p.tri(-6, -4 + by, -30, -20 + wy, -20, -14 + wy, '#a855f7'); // Wing bone ridge
    p.tri(-27, -18 + wy, -30, -22 + wy, -24, -17 + wy, '#fbbf24'); // Wing claw

    p.tri(6, -4 + by, 30, -20 + wy, 25, 0 + wy, '#3b0764');
    p.tri(6, -4 + by, 25, 0 + wy, 15, 8 + wy, '#581c87');
    p.tri(6, -4 + by, 30, -20 + wy, 20, -14 + wy, '#a855f7'); // Wing bone ridge
    p.tri(27, -18 + wy, 30, -22 + wy, 24, -17 + wy, '#fbbf24'); // Wing claw

    // Hanging Iron Goblin-Spawn Cage Under Belly + Clawed Talons
    p.rect(-8, 8 + by, 16, 10, '#1e162e');
    p.rect(-9, 7 + by, 18, 2, '#475569');  // Upper cage frame
    p.rect(-9, 17 + by, 18, 2, '#475569'); // Lower cage frame
    p.rect(-6, 9 + by, 2, 8, '#64748b');   // Cage bars
    p.rect(-1, 9 + by, 2, 8, '#64748b');
    p.rect(4, 9 + by, 2, 8, '#64748b');
    p.rect(-4, 12 + by, 2, 2, '#84cc16');  // Goblin eyes inside cage!
    p.rect(2, 12 + by, 2, 2, '#84cc16');
    // Gargoyle Hind Talons gripping the cage
    p.tri(-11, 4 + by, -8, 12 + by, -6, 6 + by, '#7e22ce');
    p.tri(11, 4 + by, 8, 12 + by, 6, 6 + by, '#7e22ce');

    // Angular V-Shaped Armored Demon Carapace Torso (No round ball!)
    p.tri(-13, -6 + by, 13, -6 + by, 8, 8 + by, '#6d28d9');
    p.tri(-13, -6 + by, 8, 8 + by, -8, 8 + by, '#4c1d95');
    p.tri(-9, -5 + by, 9, -5 + by, 0, 6 + by, '#9333ea');
    p.rect(-5, -2 + by, 10, 1, '#fbbf24'); // Rib armor gold trim
    p.rect(-4, 1 + by, 8, 1, '#fbbf24');

    // 4-Horned Angular Gargoyle Demon Head & 4 Glowing Eyes
    p.tri(-7, -12 + by, -16, -24 + by, -3, -15 + by, '#fde047'); // Outer left horn
    p.tri(7, -12 + by, 16, -24 + by, 3, -15 + by, '#fde047');    // Outer right horn
    p.tri(-4, -14 + by, -8, -26 + by, -1, -16 + by, '#f59e0b');  // Inner left horn
    p.tri(4, -14 + by, 8, -26 + by, 1, -16 + by, '#f59e0b');     // Inner right horn
    p.tri(-9, -15 + by, 9, -15 + by, 6, -5 + by, '#7e22ce');     // Angular skull
    p.tri(-9, -15 + by, 6, -5 + by, -6, -5 + by, '#581c87');
    p.tri(-5, -5 + by, 5, -5 + by, 0, -2 + by, '#4c1d95');       // Pointed demon jaw
    p.rect(-6, -12 + by, 2, 2, '#ef4444');
    p.rect(-3, -10 + by, 2, 2, '#fde047');
    p.rect(1, -10 + by, 2, 2, '#fde047');
    p.rect(4, -12 + by, 2, 2, '#ef4444');
  } else if (typeKey === 'goblin_archer') {
    // Hooded Goblin Ranger Sniper with Quiver, Longbow & Flaming Arrow!
    const legL = step > 0 ? -1 : 1;
    const legR = step > 0 ? 1 : -1;
    // Quiver of arrows on back
    p.rect(-10, -8 + by, 5, 13, '#78350f');
    p.rect(-10, -11 + by, 2, 3, '#f97316');
    p.rect(-7, -11 + by, 2, 3, '#fde047');
    // Ranger Legs & Boots
    p.rect(-6, 10 + by + legL, 4, 6, '#365314');
    p.rect(2, 10 + by + legR, 4, 6, '#365314');
    p.rect(-7, 15 + by + legL, 5, 3, '#451a03');
    p.rect(2, 15 + by + legR, 5, 3, '#451a03');
    // Tapered Forest Ranger Tunic & Cloak
    p.tri(-8, -2 + by, 8, -2 + by, 6, 10 + by, '#15803d');
    p.tri(-8, -2 + by, 6, 10 + by, -6, 10 + by, '#166534');
    p.rect(-6, 6 + by, 12, 2, '#78350f');
    // Pointed Goblin Ears & Hooded Ranger Cowl
    p.tri(-6, -9 + by, -16, -13 + by, -5, -5 + by, '#84cc16');
    p.tri(-8, -5 + by, 8, -5 + by, 0, -19 + by, '#15803d'); // Ranger hood
    p.tri(-6, -5 + by, 6, -5 + by, 0, -14 + by, '#65a30d');  // Goblin face
    p.tri(4, -9 + by, 10, -7 + by, 4, -6 + by, '#84cc16');   // Sharp nose
    p.rect(-3, -10 + by, 2, 2, '#f97316');
    p.rect(2, -10 + by, 2, 2, '#f97316');
    // Curved Wooden Longbow & Nocked Flaming Arrow
    p.rect(10, -14 + by, 3, 28, '#92400e');
    p.rect(13, -12 + by, 2, 6, '#78350f');
    p.rect(13, 6 + by, 2, 6, '#78350f');
    p.rect(9, -12 + by, 1, 24, '#e2e8f0'); // Bowstring
    p.rect(4, -1 + by, 15, 2, '#78350f');  // Arrow shaft
    p.tri(18, -4 + by, 24, 0 + by, 18, 4 + by, '#f97316'); // Flame arrowhead
    p.rect(19, -1 + by, 3, 2, '#fde047');
  } else if (typeKey === 'void_warlock') {
    // Floating Void Warlock Sorcerer: Horned Crown, Angular Void Robes & Floating Dark Orb Staff!
    const floatY = step > 0 ? -3 : 2;
    // Tattered Floating Robe Tails
    p.tri(-10, -2 + floatY, 10, -2 + floatY, 8, 16 + floatY, '#3b0764');
    p.tri(-10, -2 + floatY, 8, 16 + floatY, -8, 16 + floatY, '#1e162e');
    p.tri(-9, 14 + floatY, -12, 22 + floatY, -3, 15 + floatY, '#581c87');
    p.tri(-3, 15 + floatY, 0, 23 + floatY, 4, 15 + floatY, '#4c1d95');
    p.tri(3, 15 + floatY, 10, 22 + floatY, 9, 14 + floatY, '#581c87');
    // Gold-Trimmed Sorcerer Mantle & Chest Rune
    p.tri(-13, -4 + floatY, 13, -4 + floatY, 0, 5 + floatY, '#6d28d9');
    p.rect(-3, 0 + floatY, 6, 4, '#f43f5e');
    // Angular Horned Warlock Hood & Void Mask
    p.tri(-7, -12 + floatY, -14, -24 + floatY, -3, -15 + floatY, '#a855f7');
    p.tri(7, -12 + floatY, 14, -24 + floatY, 3, -15 + floatY, '#a855f7');
    p.tri(-8, -5 + floatY, 8, -5 + floatY, 0, -20 + floatY, '#4c1d95');
    p.rect(-5, -12 + floatY, 10, 6, '#0e0918');
    p.rect(-4, -10 + floatY, 3, 2, '#f43f5e');
    p.rect(2, -10 + floatY, 3, 2, '#f43f5e');
    // Obsidian Void Staff + Diamond Orbiting Crystal
    p.rect(13, -14 + floatY, 3, 30, '#1e293b');
    p.tri(14, -24 + floatY, 19, -17 + floatY, 14, -10 + floatY, '#a855f7');
    p.tri(14, -24 + floatY, 9, -17 + floatY, 14, -10 + floatY, '#f43f5e');
    p.rect(13, -18 + floatY, 3, 3, '#ffffff');
  } else if (typeKey === 'frost_catapult') {
    // Siege Frost Catapult: Spiked Iron Wheels, Heavy Oak Frame, Throwing Arm & Glowing Ice Boulder!
    const armShift = step > 0 ? -2 : 1;
    // Heavy Oak Siege Chassis
    p.rect(-20, 4, 40, 8, '#78350f');
    p.rect(-18, 6, 36, 4, '#92400e');
    p.rect(-21, 5, 42, 2, '#475569'); // Iron reinforcement bar
    // Spiked Front Battering Ram & Rear Counterweight
    p.tri(19, 3, 26, 8, 19, 12, '#94a3b8');
    p.rect(-19, -4, 7, 8, '#334155');
    // Triangular Siege Frame Supports
    p.tri(-8, 5, 0, -12, 8, 5, '#451a03');
    p.tri(-4, 5, 0, -8, 4, 5, '#78350f');
    // Catapult Throwing Arm & Cup holding Glowing Frost Boulder
    p.rect(-14, -10 + armShift, 24, 4, '#92400e');
    p.rect(-17, -14 + armShift, 8, 5, '#475569'); // Spoon cup
    // Polygonal Ice Boulder
    p.tri(-16, -15 + armShift, -13, -24 + armShift, -8, -15 + armShift, '#0284c7');
    p.rect(-15, -20 + armShift, 5, 5, '#38bdf8');
    p.rect(-14, -19 + armShift, 2, 2, '#ffffff');
    // Angular Spiked Siege Wheels (Octagonal/Square Pixel Wheels)
    p.rect(-16, 10, 10, 10, '#1e293b');
    p.rect(-14, 12, 6, 6, '#64748b');
    p.rect(-12, 14, 2, 2, '#fbbf24');
    p.rect(6, 10, 10, 10, '#1e293b');
    p.rect(8, 12, 6, 6, '#64748b');
    p.rect(10, 14, 2, 2, '#fbbf24');
  } else if (typeKey === 'orc_warlord') {
    // Massive Horned Orc Warlord Boss: Crimson Armor, Spiked Pauldrons, Boar Tusks, Battle Axe & Spiked Throwing Club!
    const legL = step > 0 ? -1 : 1;
    const legR = step > 0 ? 1 : -1;
    // Heavy Armored Boots & Legs
    p.rect(-11, 12 + by + legL, 8, 9, '#365314');
    p.rect(3, 12 + by + legR, 8, 9, '#365314');
    p.rect(-12, 17 + by + legL, 9, 5, '#1e293b');
    p.rect(3, 17 + by + legR, 9, 5, '#1e293b');
    p.rect(-12, 19 + by + legL, 9, 2, '#fbbf24');
    p.rect(3, 19 + by + legR, 9, 2, '#fbbf24');
    // Broad Muscular Warlord Torso + Crimson Battle Harness + Belt
    p.tri(-15, -6 + by, 15, -6 + by, 10, 12 + by, '#4d7c0f');
    p.tri(-15, -6 + by, 10, 12 + by, -10, 12 + by, '#365314');
    p.tri(-12, -5 + by, 12, -5 + by, 0, 8 + by, '#991b1b'); // Crimson chest armor
    p.rect(-11, 9 + by, 22, 3, '#78350f'); // Belt
    p.rect(-3, 8 + by, 6, 5, '#fbbf24');  // Gold skull belt buckle
    // Towering Spiked Steel Pauldrons
    p.tri(-18, -7 + by, -8, -7 + by, -14, 3 + by, '#475569');
    p.tri(18, -7 + by, 8, -7 + by, 14, 3 + by, '#475569');
    p.tri(-16, -7 + by, -22, -16 + by, -11, -7 + by, '#cbd5e1');
    p.tri(16, -7 + by, 22, -16 + by, 11, -7 + by, '#cbd5e1');
    // Chiseled Square Orc Warlord Head, Horned Iron Helm & Giant Tusks
    p.rect(-8, -17 + by, 16, 11, '#65a30d');
    p.rect(-9, -10 + by, 18, 5, '#4d7c0f');
    p.tri(-9, -17 + by, 9, -17 + by, 0, -24 + by, '#7f1d1d'); // Warlord helm
    p.tri(-8, -19 + by, -15, -28 + by, -4, -20 + by, '#fef3c7'); // Left helm horn
    p.tri(8, -19 + by, 15, -28 + by, 4, -20 + by, '#fef3c7');    // Right helm horn
    p.tri(-8, -6 + by, -11, -13 + by, -5, -7 + by, '#ffffff');   // Left tusk
    p.tri(8, -6 + by, 11, -13 + by, 5, -7 + by, '#ffffff');      // Right tusk
    p.rect(-5, -14 + by, 3, 2, '#ef4444');
    p.rect(2, -14 + by, 3, 2, '#ef4444');
    // Left Arm: Giant Spiked Throwing Club!
    p.rect(-19, -2 + by, 5, 11, '#65a30d');
    p.rect(-23, -15 + by, 5, 18, '#78350f');
    p.rect(-25, -16 + by, 9, 8, '#92400e');
    p.rect(-27, -15 + by, 3, 2, '#cbd5e1');
    p.rect(-27, -11 + by, 3, 2, '#cbd5e1');
    // Right Arm: Massive Crimson-Steel Battle Axe!
    p.rect(14, -2 + by, 5, 11, '#65a30d');
    p.rect(17, -22 + by, 4, 30, '#475569');
    p.tri(19, -21 + by, 29, -15 + by, 19, -7 + by, '#cbd5e1');
    p.tri(21, -19 + by, 28, -15 + by, 21, -10 + by, '#ef4444');
  } else if (typeKey === 'crimson_dragon') {
    // Sleek, Angular Crimson Wyrm/Dragon: S-Curve Neck, Wedge Snout, Fanged Jaw, Wing Ribs, Segmented Belly & Whip Tail!
    const wy = step > 0 ? -5 : 3;
    const legL = step > 0 ? -1 : 1;
    const legR = step > 0 ? 1 : -1;

    // Far Background Wing (darker maroon for 3D depth)
    p.tri(2, -4 + by, -10, -28 + wy, 6, -18 + wy, '#450a0a');
    p.tri(2, -4 + by, 6, -18 + wy, 11, -10 + wy, '#7f1d1d');

    // Whipping S-Curve Dragon Tail + Dorsal Spikes + Spade Tip
    p.tri(-7, 5 + by, -18, 12 + by, -10, 10 + by, '#b91c1c');
    p.tri(-15, 11 + by, -26, 4 + by, -19, 13 + by, '#dc2626');
    p.tri(-24, 6 + by, -29, -3 + by, -21, 3 + by, '#ef4444');
    // Golden Tail Spade Tip
    p.tri(-29, -3 + by, -30, -9 + by, -25, -4 + by, '#fbbf24');
    p.tri(-29, -3 + by, -25, -4 + by, -26, 1 + by, '#f59e0b');

    // Main Foreground Dragon Wing (Broad Bat-Wing with Finger Bones & Scalloped Membrane)
    // Wing upper bone & thumb claw
    p.tri(-1, -2 + by, -24, -26 + wy, -20, -22 + wy, '#f87171');
    p.tri(-23, -25 + wy, -27, -29 + wy, -20, -25 + wy, '#fbbf24');
    // 3 Scalloped Wing Membranes
    p.tri(-1, -2 + by, -24, -26 + wy, -28, -9 + wy, '#991b1b');
    p.tri(-1, -2 + by, -28, -9 + wy, -18, -1 + wy, '#b91c1c');
    p.tri(-1, -2 + by, -18, -1 + wy, -9, 3 + wy, '#dc2626');
    // Wing Finger Ribs (lighter crimson bones)
    p.tri(-22, -24 + wy, -28, -9 + wy, -25, -10 + wy, '#f87171');
    p.tri(-21, -23 + wy, -18, -1 + wy, -16, -2 + wy, '#f87171');

    // Lean Reptilian Torso (Angular Wedge Chest tapering to Waist — NOT round!)
    p.tri(-10, 6 + by, 6, -2 + by, 8, 8 + by, '#dc2626');
    p.tri(-10, 6 + by, 8, 8 + by, -5, 11 + by, '#b91c1c');
    p.tri(-6, 3 + by, 6, -2 + by, 4, 4 + by, '#ef4444'); // Upper back muscle highlight

    // Segmented Golden Dragon Belly Plates (along chest & underside)
    p.tri(-4, 9 + by, 7, 2 + by, 8, 8 + by, '#fbbf24');
    p.rect(2, 4 + by, 5, 1, '#b45309');
    p.rect(0, 7 + by, 6, 1, '#b45309');

    // Elongated S-Curve Muscular Dragon Neck
    p.tri(3, 1 + by, 10, -13 + by, 13, -7 + by, '#dc2626');
    p.tri(3, 1 + by, 13, -7 + by, 8, 4 + by, '#ef4444');
    // Golden Throat Scales on front of neck
    p.tri(8, 2 + by, 13, -8 + by, 14, -3 + by, '#fde047');
    p.rect(10, -5 + by, 3, 1, '#b45309');
    p.rect(9, -2 + by, 4, 1, '#b45309');

    // Dorsal Spine Spikes along Neck & Back
    p.tri(7, -11 + by, 4, -15 + by, 9, -8 + by, '#fbbf24');
    p.tri(4, -5 + by, 1, -9 + by, 6, -2 + by, '#fbbf24');
    p.tri(-4, 2 + by, -7, -2 + by, -2, 4 + by, '#fbbf24');
    p.tri(-10, 5 + by, -13, 1 + by, -8, 7 + by, '#fbbf24');

    // Muscular Reptilian Hind Leg & Talons
    p.tri(-9, 7 + by + legL, -3, 8 + by + legL, -6, 15 + by + legL, '#991b1b');
    p.rect(-8, 14 + by + legL, 4, 5, '#b91c1c');
    p.rect(-9, 18 + by + legL, 7, 2, '#dc2626');
    p.rect(-3, 18 + by + legL, 2, 2, '#fef3c7'); // Claws

    // Muscular Foreleg & Talons
    p.tri(2, 6 + by + legR, 7, 6 + by + legR, 5, 14 + by + legR, '#b91c1c');
    p.rect(4, 13 + by + legR, 4, 6, '#dc2626');
    p.rect(3, 18 + by + legR, 7, 2, '#ef4444');
    p.rect(9, 18 + by + legR, 2, 2, '#fef3c7'); // Claws

    // Swept-Back Dragon Horns (2 layered horns)
    p.tri(10, -14 + by, -2, -23 + by, 7, -11 + by, '#f59e0b');
    p.tri(12, -16 + by, 1, -27 + by, 9, -13 + by, '#fde047');

    // Angular Reptilian Head & Long Wedge Snout (No round ball!)
    p.tri(8, -14 + by, 17, -18 + by, 16, -9 + by, '#ef4444'); // Cranium wedge
    p.tri(14, -17 + by, 27, -13 + by, 15, -10 + by, '#dc2626'); // Long upper snout
    p.tri(14, -17 + by, 24, -15 + by, 18, -13 + by, '#f87171'); // Snout bridge highlight
    p.rect(24, -15 + by, 2, 2, '#7f1d1d'); // Nostril flare

    // Lower Snarling Jaw + White Fangs + Fire Breath Tongue
    p.tri(12, -9 + by, 25, -6 + by, 15, -5 + by, '#991b1b'); // Lower jaw
    p.rect(18, -10 + by, 2, 2, '#ffffff'); // Upper fang 1
    p.rect(22, -10 + by, 2, 2, '#ffffff'); // Upper fang 2
    p.rect(20, -8 + by, 2, 2, '#ffffff');  // Lower fang
    // Flickering Fire Breath at Maw
    p.tri(22, -10 + by, 30, -11 + wy, 25, -6 + by, '#f97316');
    p.tri(23, -9 + by, 28, -9 + wy, 25, -7 + by, '#fde047');

    // Fierce Slit Dragon Eye & Armored Brow Ridge
    p.tri(12, -17 + by, 19, -16 + by, 14, -14 + by, '#fbbf24'); // Brow ridge
    p.rect(14, -14 + by, 3, 2, '#fde047'); // Glowing gold eye
    p.rect(15, -14 + by, 1, 2, '#0e0918'); // Vertical reptile pupil
  } else if (typeKey === 'demon_lord') {
    // Humanoid Dark Overlord with Giant Sculpted Black Wings & Runic Greatsword!
    const wy = step > 0 ? -4 : 3;
    const runeColor = bossPhase === 2 ? '#38bdf8' : (bossPhase === 3 ? '#ef4444' : '#a855f7');
    const capeColor = bossPhase === 2 ? '#1e3a5f' : (bossPhase === 3 ? '#4c0519' : '#2e1065');

    // Giant Sculpted Fallen-Angel / Bat Wings (spanning nearly full 64x64 frame)
    // Left Wing
    p.tri(-4, -3 + by, -30, -24 + wy, -25, 4 + wy, '#0f0b1a');
    p.tri(-4, -3 + by, -25, 4 + wy, -16, 13 + wy, '#18122b');
    p.tri(-4, -3 + by, -16, 13 + wy, -8, 17 + wy, '#241c3d');
    // Left Wing Bone Ridge & Claws
    p.tri(-4, -4 + by, -30, -24 + wy, -22, -16 + wy, '#3b3054');
    p.tri(-28, -22 + wy, -30, -25 + wy, -25, -20 + wy, '#fbbf24');
    p.tri(-25, 4 + wy, -28, 9 + wy, -21, 5 + wy, '#0f0b1a');
    p.tri(-16, 13 + wy, -19, 18 + wy, -12, 13 + wy, '#18122b');

    // Right Wing
    p.tri(4, -3 + by, 30, -24 + wy, 25, 4 + wy, '#0f0b1a');
    p.tri(4, -3 + by, 25, 4 + wy, 16, 13 + wy, '#18122b');
    p.tri(4, -3 + by, 16, 13 + wy, 8, 17 + wy, '#241c3d');
    // Right Wing Bone Ridge & Claws
    p.tri(4, -4 + by, 30, -24 + wy, 22, -16 + wy, '#3b3054');
    p.tri(28, -22 + wy, 30, -25 + wy, 25, -20 + wy, '#fbbf24');
    p.tri(25, 4 + wy, 28, 9 + wy, 21, 5 + wy, '#0f0b1a');
    p.tri(16, 13 + wy, 19, 18 + wy, 12, 13 + wy, '#18122b');

    // Flowing Demon Cape behind legs
    p.tri(-6, -3 + by, -11, 24 + by, 0, 21 + by, capeColor);
    p.tri(6, -3 + by, 11, 24 + by, 0, 21 + by, capeColor);
    p.rect(-5, 6 + by, 10, 15, capeColor);

    // Humanoid Armored Legs & Greaves (with walking stride)
    const legL = step > 0 ? -1 : 1;
    const legR = step > 0 ? 1 : -1;
    p.rect(-5, 9 + by + legL, 4, 10, '#1e162e'); // Left thigh/shin
    p.rect(1, 9 + by + legR, 4, 10, '#1e162e');  // Right thigh/shin
    p.rect(-5, 13 + by + legL, 4, 2, '#475569'); // Left knee plate
    p.rect(1, 13 + by + legR, 4, 2, '#475569');  // Right knee plate
    p.rect(-6, 19 + by + legL, 5, 5, '#0f172a'); // Left armored boot
    p.rect(1, 19 + by + legR, 5, 5, '#0f172a');  // Right armored boot
    p.rect(-6, 22 + by + legL, 5, 2, '#fbbf24'); // Gold boot trim
    p.rect(1, 22 + by + legR, 5, 2, '#fbbf24');

    // Narrow Waist, Belt & V-Shaped Armored Torso
    p.rect(-4, 6 + by, 8, 4, '#0d0a14');
    p.rect(-5, 6 + by, 10, 2, '#fbbf24'); // Gold belt
    p.rect(-1, 5 + by, 2, 4, runeColor);  // Belt buckle gem
    p.tri(-8, -5 + by, 8, -5 + by, 4, 6 + by, '#1e162e');
    p.tri(-8, -5 + by, 4, 6 + by, -4, 6 + by, '#1e162e');
    p.rect(-5, -4 + by, 10, 6, '#2a213d'); // Chestplate highlight
    p.ellipse(0, -1 + by, 2.5, 2.5, runeColor); // Glowing Chest Core

    // Spiked Pauldrons (Shoulders)
    p.shadedEllipse(-8, -4 + by, 4.5, 3.5, '#2a213d', '#0d0a14', '#475569');
    p.shadedEllipse(8, -4 + by, 4.5, 3.5, '#2a213d', '#0d0a14', '#475569');
    p.tri(-10, -6 + by, -14, -12 + by, -7, -7 + by, '#fbbf24');
    p.tri(10, -6 + by, 14, -12 + by, 7, -7 + by, '#fbbf24');

    // Left Arm + Dark Magic Rune Orb
    p.rect(-11, -1 + by, 3, 8, '#1e162e');
    p.rect(-13, 5 + by, 4, 4, '#334155'); // Gauntlet
    p.ellipse(-14, 4 + by, 3, 3, runeColor);
    p.ellipse(-14, 4 + by, 1.5, 1.5, '#ffffff');

    // Right Arm + Long Runic Greatsword
    p.rect(8, -1 + by, 3, 8, '#1e162e');
    p.rect(9, 4 + by, 4, 4, '#334155'); // Gauntlet gripping hilt
    p.rect(13, -24 + by, 4, 28, '#94a3b8'); // Broad blade
    p.rect(14, -22 + by, 2, 23, runeColor); // Glowing rune channel
    p.tri(13, -24 + by, 15, -28 + by, 17, -24 + by, '#e2e8f0'); // Sword tip
    p.rect(10, 4 + by, 10, 2, '#fbbf24'); // Crossguard
    p.rect(14, 6 + by, 2, 5, '#78350f');  // Grip

    // Neck & Proportional Horned Dark-Knight Head
    p.rect(-2, -8 + by, 4, 4, '#0d0a14'); // Neck
    p.shadedEllipse(0, -13 + by, 5.5, 6, '#1e162e', '#0d0a14', '#334155');
    // Curved Demon Horns
    p.tri(-4, -17 + by, -11, -27 + by, -1, -18 + by, '#ef4444');
    p.tri(4, -17 + by, 11, -27 + by, 1, -18 + by, '#ef4444');
    p.rect(-5, -18 + by, 10, 2, '#fbbf24'); // Crown band
    // Glowing Eyes
    p.eye(-2, -13 + by, 1.6, runeColor);
    p.eye(2, -13 + by, 1.6, runeColor);
  } else if (typeKey === 'astral_splitter') {
    // Cosmic Crystal-Slime (Faceted Indigo-Cyan Body, Glowing Star Core & Orbiting Stardust!)
    const squish = step > 0 ? 1 : -1;
    // Translucent cosmic crystal gel body
    p.shadedEllipse(0, 4 + by, 12 + squish, 9 - squish * 0.5, '#6366f1', '#312e81', '#818cf8');
    p.shadedEllipse(0, 3 + by, 8.5 + squish * 0.5, 6.5, '#38bdf8', '#0284c7', '#bae6fd');
    // Faceted crystal crown spikes on top
    p.tri(-6, -3 + by, -2, -13 + by, 1, -4 + by, '#38bdf8');
    p.tri(-1, -4 + by, 3, -15 + by, 7, -3 + by, '#e879f9');
    p.tri(1, -5 + by, 3, -13 + by, 5, -5 + by, '#ffffff');
    // Glowing 4-point star nucleus inside
    p.diamond(0, 3 + by, 3.5, 4.2, '#ffffff');
    p.diamond(0, 3 + by, 2.0, 2.5, '#fde047');
    // Cute glowing cosmic eyes
    p.rect(-5, 2 + by, 2, 3, '#0e0918');
    p.rect(3, 2 + by, 2, 3, '#0e0918');
    p.px(-5, 2 + by, '#ffffff');
    p.px(3, 2 + by, '#ffffff');
    // Orbiting stardust flecks
    p.diamond(-14, -4 + by - squish, 1.8, 1.8, '#bae6fd');
    p.diamond(14, -2 + by + squish, 1.8, 1.8, '#f0abfc');
  } else if (typeKey === 'mirror_knight') {
    // Astral Mirror-Armor Paladin with Shimmering Prismatic Crystal Tower Shield!
    const legL = step > 0 ? -1 : 1;
    const legR = step > 0 ? 1 : -1;
    // Armored Silver-Indigo Boots
    p.rect(-8, 10 + by + legL, 5, 7, '#312e81');
    p.rect(3, 10 + by + legR, 5, 7, '#312e81');
    p.rect(-8, 14 + by + legL, 6, 3, '#94a3b8');
    p.rect(3, 14 + by + legR, 6, 3, '#94a3b8');
    // Flowing Cosmic Mantle + Silver Breastplate
    p.tri(-12, 12 + by, -8, -6 + by, 8, -6 + by, '#4338ca');
    p.shadedEllipse(0, 2 + by, 9, 9, '#cbd5e1', '#475569', '#f8fafc');
    p.rect(-5, -2 + by, 10, 6, '#38bdf8');
    p.rect(-3, 0 + by, 6, 2, '#ffffff');
    // Crested Astral Helm + Glowing Cyan Visor
    p.shadedEllipse(0, -11 + by, 7.5, 7.5, '#e2e8f0', '#475569', '#ffffff');
    p.tri(-2, -18 + by, 0, -26 + by, 3, -18 + by, '#38bdf8');
    p.rect(-5, -12 + by, 10, 3, '#0f172a');
    p.rect(-4, -11 + by, 8, 1.5, '#38bdf8');
    // Giant Shimmering Prismatic Mirror Shield on front (+X)
    p.diamond(12, 1 + by, 7.2, 13.5, '#1e3a8a');
    p.diamond(12, 1 + by, 5.8, 11.8, '#38bdf8');
    p.diamond(11.5, 0 + by, 4.2, 9.2, '#bae6fd');
    p.capsule(9.5, -6 + by, 14.2, -1 + by, 1.2, '#ffffff');
    p.capsule(9.0, 2 + by, 13.5, 6 + by, 0.9, '#e0f2fe');
  } else if (typeKey === 'void_leech') {
    // Floating Cosmic Mana-Drain Jellyfish with Glowing Cyan Nucleus & Waving Void Tentacles!
    const bob = Math.round(Math.sin(phase * Math.PI * 2) * 2.5);
    const sway = step * 2.2;
    // Waving Void Tentacles trailing below
    p.ribbon([[-7, 3 + bob, 1.8], [-9 + sway, 10 + bob, 1.5], [-7 - sway * 0.5, 17 + bob, 1.0]], '#7e22ce');
    p.ribbon([[-2, 4 + bob, 1.9], [-1 - sway, 12 + bob, 1.5], [-3 + sway * 0.6, 19 + bob, 1.0]], '#d946ef');
    p.ribbon([[3, 4 + bob, 1.9], [4 + sway, 12 + bob, 1.5], [2 - sway * 0.6, 19 + bob, 1.0]], '#a855f7');
    p.ribbon([[8, 3 + bob, 1.7], [10 - sway, 10 + bob, 1.4], [8 + sway * 0.5, 16 + bob, 0.9]], '#38bdf8');
    // Translucent Cosmic Bell Dome
    p.shadedEllipse(0, -4 + bob, 12.5, 9.5, '#a855f7', '#4c1d95', '#f0abfc');
    p.ellipse(0, -6 + bob, 8.5, 6.0, '#d946ef');
    p.ellipse(-3, -8 + bob, 4.0, 2.5, '#fae8ff');
    // Glowing Neon Cyan Eye-Nucleus
    p.ellipse(0, -3 + bob, 4.6, 4.2, '#0f172a');
    p.ellipse(0, -3 + bob, 3.2, 3.0, '#38bdf8');
    p.ellipse(0, -3 + bob, 1.5, 1.5, '#ffffff');
    // Draining energy rim along bell skirt
    p.ribbon([[-11, 2 + bob, 1.5], [0, 4 + bob, 1.6], [11, 2 + bob, 1.5]], '#67e8f9');
  } else if (typeKey === 'astral_sovereign') {
    // Wave 40 Boss: The Astral Sovereign (Floating Crowned Cosmic Overlord with Orbiting Star-Rings & Phase Aura!)
    const auraColor = bossPhase === 1 ? '#38bdf8' : (bossPhase === 2 ? '#e879f9' : '#fde047');
    const floatY = Math.round(Math.sin(phase * Math.PI * 2) * 2.2);

    // 1. Wide Cosmic Starfield Mantle & Orbiting Halo Ring behind
    p.tri(-22, 18 + floatY, -10, -10 + floatY, 10, -10 + floatY, '#1e1b4b');
    p.tri(22, 18 + floatY, -10, -10 + floatY, 10, -10 + floatY, '#312e81');
    p.tri(-16, 15 + floatY, 0, -8 + floatY, 16, 15 + floatY, '#4338ca');
    // Orbiting celestial ring behind shoulders
    p.ribbon([[-24, -4 + floatY, 1.6], [0, -14 + floatY, 1.8], [24, -4 + floatY, 1.6]], auraColor);
    p.diamond(-24, -4 + floatY, 3.0, 3.0, '#ffffff');
    p.diamond(24, -4 + floatY, 3.0, 3.0, '#ffffff');

    // 2. Regal Indigo-Gold Sovereign Robes & Glowing Astral Core
    p.shadedEllipse(0, 4 + floatY, 11.5, 14, '#1e1b4b', '#090518', '#4338ca');
    p.rect(-10, -4 + floatY, 20, 3, '#c89b54'); // Gold mantle collar
    p.diamond(0, 4 + floatY, 4.8, 6.5, '#c89b54');
    p.diamond(0, 4 + floatY, 3.4, 4.8, auraColor);
    p.diamond(0, 3.5 + floatY, 1.6, 2.4, '#ffffff');

    // 3. Levitating Sovereign Arms + Twin Rift Scepters / Orbs
    p.shadedEllipse(-15, 2 + floatY, 4.2, 4.2, '#312e81', '#090518', '#818cf8');
    p.diamond(-19, -5 + floatY, 4.2, 5.2, auraColor);
    p.diamond(-19, -5 + floatY, 2.0, 2.6, '#ffffff');

    p.shadedEllipse(15, 2 + floatY, 4.2, 4.2, '#312e81', '#090518', '#818cf8');
    p.capsule(18, -22 + floatY, 18, 12 + floatY, 1.6, '#c89b54'); // Cosmic Staff
    p.diamond(18, -24 + floatY, 4.5, 5.5, auraColor);
    p.diamond(18, -24 + floatY, 2.1, 2.8, '#ffffff');

    // 4. Hooded Celestial Head, Single Glowing Sovereign Eye & Floating Golden Crown
    p.shadedEllipse(0, -13 + floatY, 7.2, 7.2, '#0f172a', '#05030d', '#312e81');
    // Glowing celestial eye-slit
    p.ellipse(0, -13 + floatY, 4.2, 2.2, auraColor);
    p.ellipse(0, -13 + floatY, 1.8, 1.8, '#ffffff');
    // Floating 3-Spire Antique Gold Astral Crown above head
    p.rect(-8, -22 + floatY, 16, 2.5, '#c89b54');
    p.tri(-8, -22 + floatY, -10, -28 + floatY, -4, -22 + floatY, '#fde047');
    p.tri(-3, -22 + floatY, 0, -30 + floatY, 3, -22 + floatY, '#fde047');
    p.tri(4, -22 + floatY, 10, -28 + floatY, 8, -22 + floatY, '#fde047');
    p.diamond(0, -25 + floatY, 1.8, 2.2, '#38bdf8');
  }

  p.applyOutlineAndBlit(ctx, '#0e0918');
}
