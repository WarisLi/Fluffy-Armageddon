/**
 * SpriteCache.js
 * 1:1 Virtual Pixel-Art Offscreen Sprite Cache (480x320 grid scaled 2x onto 960x640).
 * Bakes multi-frame pixel-art sprites + solid-white Hit-Flash silhouettes once on startup
 * so 200+ enemies & guardians render razor-sharp pixel art at 60 FPS with a single drawImage().
 */
class SpriteCacheManager {
  constructor() {
    this.cache = new Map();
    this.pixelScale = 2; // 1 virtual pixel = 2x2 screen pixels (480x320 -> 960x640)
  }

  isSupported() {
    return typeof document !== 'undefined' && typeof document.createElement === 'function';
  }

  /**
   * Bake or retrieve a multi-frame pixel sprite + matching hit-flash white silhouettes.
   * @param {string} key Unique cache key
   * @param {number} halfVirtualPx Half width/height in virtual pixels (e.g. 16 => 32x32 virtual canvas)
   * @param {number} frameCount Number of animation frames
   * @param {Function} paintFn (ctx, framePhase, helper) => void (draws on centered integer virtual pixels)
   */
  getOrBakePixel(key, halfVirtualPx, frameCount, paintFn) {
    if (!this.isSupported()) return null;

    let entry = this.cache.get(key);
    if (entry) return entry;

    const size = halfVirtualPx * 2;
    const frames = [];
    const flashFrames = [];

    for (let i = 0; i < frameCount; i++) {
      const off = document.createElement('canvas');
      off.width = size;
      off.height = size;
      const octx = off.getContext('2d');
      octx.imageSmoothingEnabled = false;

      octx.save();
      octx.translate(halfVirtualPx, halfVirtualPx);
      paintFn(octx, i / frameCount);
      octx.restore();
      frames.push(off);

      // Bake solid white hit-flash silhouette for crisp pixel combat feedback
      const white = document.createElement('canvas');
      white.width = size;
      white.height = size;
      const wctx = white.getContext('2d');
      wctx.imageSmoothingEnabled = false;
      wctx.drawImage(off, 0, 0);
      wctx.globalCompositeOperation = 'source-in';
      wctx.fillStyle = '#ffffff';
      wctx.fillRect(0, 0, size, size);
      flashFrames.push(white);
    }

    entry = { frames, flashFrames, halfVirtualPx, size };
    this.cache.set(key, entry);
    return entry;
  }

  /**
   * Draw baked pixel frame centered at (drawX, drawY).
   * Use scale=1 when drawing onto a 480x320 virtual pixel buffer, or scale=2 onto 960x640.
   */
  drawPixelFrame(ctx, entry, frameIndex, isFlash = false, drawX = 0, drawY = 0, scale = this.pixelScale) {
    const arr = isFlash ? entry.flashFrames : entry.frames;
    const frame = arr[frameIndex % arr.length];
    const h = entry.halfVirtualPx * scale;
    const s = entry.size * scale;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frame, Math.round(drawX - h), Math.round(drawY - h), s, s);
  }

  /**
   * Helper: Draw a crisp pixel-art ASCII matrix onto virtual pixel canvas.
   * Each character maps to a hex color in palette ('.' or ' ' is transparent).
   */
  drawMatrix(ctx, rows, palette, offsetX = 0, offsetY = 0) {
    const h = rows.length;
    const w = rows[0] ? rows[0].length : 0;
    const startX = Math.round(offsetX - w / 2);
    const startY = Math.round(offsetY - h / 2);

    for (let y = 0; y < h; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const color = palette[ch];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(startX + x, startY + y, 1, 1);
      }
    }
  }

  clear() {
    this.cache.clear();
  }
}

export const SpriteCache = new SpriteCacheManager();
