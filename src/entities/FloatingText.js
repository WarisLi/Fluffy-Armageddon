/**
 * FloatingText.js
 * Retro damage numbers and status notifications ("MISS", "STUN", "BLOCKED", "RELOAD!")
 */
export class FloatingText {
  constructor(x, y, text, color = '#ffffff', fontSize = 10, duration = 0.75) {
    this.x = x + (Math.random() - 0.5) * 10;
    this.y = y;
    this.text = text;
    this.color = color;
    this.fontSize = fontSize;
    this.duration = duration;
    this.life = duration;
    this.vy = -35 - Math.random() * 15;
    this.vx = (Math.random() - 0.5) * 20;
    this.active = true;
  }

  update(dt) {
    this.life -= dt;
    if (this.life <= 0) {
      this.active = false;
      return;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }

  draw(ctx) {
    ctx.save();
    const alpha = Math.max(0, this.life / this.duration);
    ctx.globalAlpha = alpha;
    ctx.font = `bold ${Math.max(12, this.fontSize)}px 'Kanit', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Shadow
    ctx.fillStyle = '#000000';
    ctx.fillText(this.text, this.x + 1, this.y + 1);

    // Text
    ctx.fillStyle = this.color;
    ctx.fillText(this.text, this.x, this.y);
    ctx.restore();
  }
}

