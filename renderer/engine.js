// Player: owns the clock, walks the word timeline and drives the active template.
import { gsap, el, emojiFor } from './lib.js';
import { Glow } from './glow.js';
import { TEMPLATES } from './templates/index.js';

export class Player {
  constructor(root, opts = {}) {
    this.root = root;
    this.opts = { leadMs: 60, glow: null, showStatus: true, ...opts };
    root.classList.add('player');
    this.stage = el('div', 'stage', root);
    this.glow = new Glow(root);
    if (opts.glow) this.glow.set(opts.glow);
    el('div', 'fader', root);
    this.statusEl = el('div', 'status', root);
    this.toastEl = el('div', 'toast', root);
    this.track = null;
    this.tl = { position: 0, at: Date.now(), playing: false };
    this.lyrics = null; // { status, data }
    this.words = [];
    this.lastT = null;
    this.cur = -1;
    this.curLine = -1;
    this.inGap = false;
    this.tpl = null;
    this.tplId = null;
    this.audio = null;
    this.clock = null; // optional external clock (demo)
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(root);
    this.resize();
    this._raf = this._raf.bind(this);
    this.prevNow = performance.now();
    requestAnimationFrame(this._raf);
  }

  resize() {
    const r = this.root.getBoundingClientRect();
    this.W = r.width; this.H = r.height; this.u = Math.min(r.width, r.height) / 100;
    this.root.style.setProperty('--u', this.u + 'px');
    this.root.style.setProperty('--W', this.W + 'px');
    this.root.style.setProperty('--H', this.H + 'px');
    this.glow.resize();
    if (this.tplId && this._lastSize && (Math.abs(this._lastSize[0] - this.W) > 2 || Math.abs(this._lastSize[1] - this.H) > 2)) {
      this.setTemplate(this.tplId, true);
    }
    this._lastSize = [this.W, this.H];
  }

  env() {
    return {
      W: this.W, H: this.H, u: this.u, track: this.track, emoji: emojiFor, audio: this.audio?.snap,
      lines: this.lyrics?.data?.lines || [], player: this,
    };
  }

  setTemplate(id, force) {
    const T = TEMPLATES[id] || TEMPLATES.rough;
    if (!force && this.tplId === id) return;
    if (this.tpl) { try { this.tpl.destroy && this.tpl.destroy(); } catch (e) { console.error(e); } }
    gsap.killTweensOf(this.stage.querySelectorAll('*'));
    this.stage.innerHTML = '';
    this.stage.style.cssText = '';
    this.tplId = id in TEMPLATES ? id : 'rough';
    const host = el('div', 'fill', this.stage);
    this.tpl = T.create(host, this.env());
    this.glow.setColors(this.tpl.colors || T.colors);
    this.cur = -1; this.curLine = -1; this.inGap = false;
    this.lastT = null; // forces a 'jump' render at current position
  }

  setGlow(cfg) { this.glow.set(cfg); }
  setTrack(t) {
    const changed = !this.track || !t || this.track.key !== t.key;
    this.track = t;
    if (changed) { this.cur = -1; this.curLine = -1; if (this.tpl?.track) this.tpl.track(t, this.env()); }
  }
  setTimeline(tl) { this.tl = tl; }
  setLyrics(l) {
    this.lyrics = l;
    const lines = l?.data?.lines || [];
    this.words = [];
    lines.forEach((line, li) => line.words.forEach((w, wi) => this.words.push({ ...w, li, wi, line })));
    this.words.forEach((w, i) => { w.i = i; });
    this.cur = -1; this.curLine = -1; this.lastT = null;
    if (this.tpl?.lyrics) this.tpl.lyrics(lines, this.env());
    if (this.tpl?.clear) this.tpl.clear();
  }

  toast(text) {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('on');
    clearTimeout(this._tt);
    this._tt = setTimeout(() => this.toastEl.classList.remove('on'), 1600);
  }

  // current playback time in seconds, aligned to lyrics
  now() {
    if (this.clock) return this.clock();
    const tl = this.tl;
    let t = tl.position;
    if (tl.playing) t += (Date.now() - tl.at) / 1000;
    const off = (this.track?.offsetMs || 0) / 1000;
    return t - off + this.opts.leadMs / 1000;
  }

  status(html) {
    if (!this.opts.showStatus) html = '';
    if (this._status === html) return;
    this._status = html;
    this.statusEl.innerHTML = html;
  }

  findWord(t) {
    const ws = this.words;
    let lo = 0, hi = ws.length - 1, ans = -1;
    while (lo <= hi) {
      const m = (lo + hi) >> 1;
      if (ws[m].start <= t) { ans = m; lo = m + 1; } else hi = m - 1;
    }
    return ans;
  }

  ctxFor(i, jump) {
    const ws = this.words;
    const w = ws[i];
    const line = w.line;
    const next = ws[i + 1];
    return {
      ...this.env(),
      w, text: w.text, i, li: w.li, wi: w.wi, line, jump: !!jump,
      lineWords: line.words,
      isLineStart: w.wi === 0, isLineEnd: w.wi === line.words.length - 1,
      dur: Math.max(0.08, (next && next.li === w.li ? next.start : Math.min(w.end, line.end)) - w.start),
      lineDur: line.end - line.start,
      prev: (n = 1) => ws[i - n],
      next: (n = 1) => ws[i + n],
      nextLine: this.lyrics?.data?.lines?.[w.li + 1],
      emojiFor,
    };
  }

  _raf(ts) {
    if (this.dead) return;
    requestAnimationFrame(this._raf);
    const dt = Math.min(0.1, (ts - this.prevNow) / 1000);
    this.prevNow = ts;
    const a = this.audio ? this.audio.update(dt) : null;
    try { this.step(dt, a); } catch (e) { console.error(e); }
    this.glow.frame(dt, a);
  }

  step(dt, audio) {
    const tpl = this.tpl;
    if (!tpl) return;
    const l = this.lyrics;
    const t = this.now();
    if (tpl.frame) tpl.frame(dt, audio, t);

    if (!this.track) { this.status(''); return; }
    if (!l || l.status === 'loading') { this.status(`<b>${esc(this.track.title)}</b>${esc(this.track.artist)}<br>finding lyrics…`); return; }
    if (l.status === 'error') { this.status(`<b>${esc(this.track.title)}</b>${esc(this.track.artist)}<br>can't reach the lyrics service, retrying…`); return; }
    if (l.status !== 'ok' || !this.words.length || l.data.kind === 'plain') {
      this.status(`<b>${esc(this.track.title)}</b>${esc(this.track.artist)}<br>${l.data?.instrumental ? 'instrumental' : l.data?.kind === 'plain' ? 'no synced lyrics for this song' : 'no lyrics found'}`);
      return;
    }
    this.status('');

    const jumped = this.lastT == null || t < this.lastT - 0.35 || t > this.lastT + 1.5;
    this.lastT = t;
    const i = this.findWord(t);

    if (i < 0) { // before the first word
      if (this.cur !== -1 || jumped) { this.cur = -1; this.curLine = -1; tpl.clear && tpl.clear(); }
      if (tpl.intro && !this._introShown) { this._introShown = true; }
      return;
    }

    const w = this.words[i];
    const nextW = this.words[i + 1];
    const lineOver = t > w.line.end + 0.6;
    const longGap = !nextW || nextW.start - t > 1.4;
    if (lineOver && longGap) {
      if (!this.inGap) { this.inGap = true; tpl.gap ? tpl.gap(this.env()) : tpl.clear && tpl.clear(); }
      return;
    }

    if (i === this.cur && !jumped && !(this.inGap)) return;
    const wasGap = this.inGap;
    this.inGap = false;

    if (jumped || i < this.cur || i - this.cur > 4) {
      // re-sync: render only the current word (template can reconstruct line context)
      tpl.clear && tpl.clear();
      this.curLine = -1;
      const c = this.ctxFor(i, true);
      if (tpl.line) { tpl.line(c); this.curLine = w.li; }
      tpl.word(c);
      this.cur = i;
      return;
    }

    // play every word we passed (normally exactly one)
    for (let k = Math.max(this.cur + 1, 0); k <= i; k++) {
      const c = this.ctxFor(k, false);
      c.afterGap = wasGap && k === this.cur + 1;
      if (this.words[k].li !== this.curLine) {
        if (tpl.line) tpl.line(c);
        this.curLine = this.words[k].li;
      }
      tpl.word(c);
    }
    this.cur = i;
  }

  destroy() {
    this.dead = true;
    this.resizeObs.disconnect();
    if (this.tpl?.destroy) this.tpl.destroy();
  }
}

function esc(s) { return String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
