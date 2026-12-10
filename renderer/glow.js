// "Screen glow": soft light that breathes around the screen edges in the style's own colours.
// Settings (0..1): brightness, width, speed, blur, balance (main vs secondary colour), particles.

import { hex2rgb } from './lib.js';

export class Glow {
  constructor(parent) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'glow';
    parent.appendChild(this.canvas);
    this.g = this.canvas.getContext('2d');
    this.t = Math.random() * 100;
    this.colors = ['#ffffff', '#888888'];
    this.cfg = { enabled: false, brightness: 0.55, width: 0.45, speed: 0.35, blur: 0.6, balance: 0.65, particles: 0 };
    this.canvas.style.display = 'none';
    this.parts = [];
    this.resize();
  }

  set(cfg) { this.cfg = { ...this.cfg, ...cfg }; this.canvas.style.display = this.cfg.enabled ? '' : 'none'; }
  setColors(c) { if (c && c.length) this.colors = [c[0], c[1] || c[0]]; }

  resize() {
    const r = this.canvas.parentNode.getBoundingClientRect();
    this.W = r.width; this.H = r.height;
    this.s = 0.25; // render at quarter res, it's all soft light anyway
    this.canvas.width = Math.max(2, Math.round(r.width * this.s));
    this.canvas.height = Math.max(2, Math.round(r.height * this.s));
    this.canvas.style.width = r.width + 'px';
    this.canvas.style.height = r.height + 'px';
  }

  frame(dt, audio) {
    const c = this.cfg;
    if (!c.enabled) return;
    const g = this.g, w = this.canvas.width, h = this.canvas.height;
    this.t += dt * (0.05 + c.speed * 0.9);
    g.clearRect(0, 0, w, h);
    const pulse = audio ? audio.pulse * 0.35 + audio.level * 0.25 : 0;
    const alpha = Math.min(1, (0.15 + c.brightness * 0.85) * (0.75 + pulse));
    const thick = (0.06 + c.width * 0.28) * Math.min(w, h);
    const [a, b] = this.colors.map(hex2rgb);
    const per = 2 * (w + h);
    const n = 7;
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      // walk around the perimeter
      const phase = ((i / n) + this.t * (0.04 + (i % 3) * 0.013) * (i % 2 ? 1 : -1)) % 1;
      const d = ((phase + 1) % 1) * per;
      let x, y;
      if (d < w) { x = d; y = 0; } else if (d < w + h) { x = w; y = d - w; } else if (d < 2 * w + h) { x = w - (d - w - h); y = h; } else { x = 0; y = h - (d - 2 * w - h); }
      const useMain = (i / n) < c.balance;
      const [r, gg, bb] = useMain ? a : b;
      const rad = thick * (1.2 + 0.5 * Math.sin(this.t * 2 + i));
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, `rgba(${r},${gg},${bb},${0.55 * alpha})`);
      grd.addColorStop(1, `rgba(${r},${gg},${bb},0)`);
      g.fillStyle = grd;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // particles
    const want = Math.round(c.particles * 160);
    while (this.parts.length < want) this.parts.push({ x: Math.random() * w, y: Math.random() * h, v: 4 + Math.random() * 14, r: 0.4 + Math.random() * 1.4, p: Math.random() * 6.28 });
    if (this.parts.length > want) this.parts.length = want;
    for (const p of this.parts) {
      p.y -= p.v * dt * (0.4 + c.speed);
      p.x += Math.sin(this.t * 3 + p.p) * 0.15;
      if (p.y < -4) { p.y = h + 4; p.x = Math.random() * w; }
      const [r, gg, bb] = p.p > 3 ? a : b;
      g.fillStyle = `rgba(${r},${gg},${bb},${0.6 * alpha})`;
      g.beginPath(); g.arc(p.x, p.y, p.r * (1 + pulse), 0, 6.283); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    this.canvas.style.filter = `blur(${(c.blur * 30 + 4) * this.s * 4}px)`;
  }
}
