// Shared helpers for templates.
export const gsap = window.gsap;

export function el(tag, cls, parent, style, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (style) Object.assign(n.style, style);
  if (text != null) n.textContent = text;
  if (parent) parent.appendChild(n);
  return n;
}

export function svg(tag, attrs, parent) {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  if (attrs) for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(n);
  return n;
}

let uid = 0;
export const id = p => `${p || 'lw'}${++uid}`;

// keyword -> emoji, used by styles that drop an icon next to a word
const EMOJI = {
  love: '❤️', loved: '❤️', lover: '❤️', heart: '❤️', hearts: '💕', baby: '💗', babe: '💗',
  world: '🌍', earth: '🌍', globe: '🌍', mouth: '👄', lips: '👄', kiss: '💋', kissed: '💋',
  fire: '🔥', burn: '🔥', burning: '🔥', hot: '🔥', money: '💸', cash: '💸', rich: '💰',
  star: '⭐', stars: '✨', moon: '🌙', night: '🌙', sun: '☀️', sunshine: '☀️', sky: '☁️', rain: '🌧️',
  ocean: '🌊', sea: '🌊', wave: '🌊', waves: '🌊', time: '⏱️', times: '⏱️', clock: '⏰',
  cry: '😢', tears: '😢', crying: '😢', smile: '😊', eyes: '👀', see: '👀', look: '👀',
  dance: '💃', dancing: '💃', music: '🎵', song: '🎵', sing: '🎤', phone: '📞', call: '📞', calling: '📞',
  car: '🚗', drive: '🚗', king: '👑', queen: '👑', crown: '👑', rose: '🌹', roses: '🌹', flower: '🌸',
  gold: '🪙', diamond: '💎', diamonds: '💎', ice: '🧊', cold: '🥶', angel: '😇', devil: '😈', ghost: '👻',
  dream: '💭', dreams: '💭', home: '🏠', run: '🏃', fly: '🕊️', wings: '🪽', bet: '🎲', party: '🎉',
  ishq: '❤️', pyaar: '❤️', pyar: '❤️', dil: '❤️', chaand: '🌙', 'इश्क़': '❤️', 'दिल': '❤️', 'प्यार': '❤️', 'चाँद': '🌙',
};
export function bare(word) {
  return String(word || '').toLowerCase().replace(/[^\p{L}\p{N}\p{M}']/gu, '').replace(/'s$/, '');
}
export function emojiFor(word) { return EMOJI[bare(word)] || null; }

// Is the text in a script that should not be italicised / skewed?
export function isComplex(text) { return /[ऀ-෿؀-ۿ฀-๿]/.test(text); }

export function rand(a = 0, b = 1) { return a + Math.random() * (b - a); }
export function pick(arr, i) { return arr[((i % arr.length) + arr.length) % arr.length]; }
export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }

// Fit a single-line element's font size (px) into a box.
export function fit(node, maxW, maxH, maxPx = 4000, minPx = 6) {
  let lo = minPx, hi = maxPx;
  node.style.whiteSpace = 'pre';
  for (let k = 0; k < 18; k++) {
    const mid = (lo + hi) / 2;
    node.style.fontSize = mid + 'px';
    const r = node.getBoundingClientRect();
    if (r.width <= maxW && r.height <= maxH) lo = mid; else hi = mid;
  }
  node.style.fontSize = lo + 'px';
  return lo;
}

// Measure text width for a font string without touching the DOM.
const mctx = document.createElement('canvas').getContext('2d');
export function measure(text, font) { mctx.font = font; return mctx.measureText(text).width; }

export function splitChars(node, text) {
  node.textContent = '';
  const out = [];
  for (const c of Array.from(text)) out.push(el('span', 'ch', node, null, c));
  return out;
}

// Motion-smear: ghost copies trailing along an axis that collapse into the word.
export function smearIn(target, { axis = 'y', dist = 1, n = 7, dur = 0.28, opacity = 0.5, ease = 'power3.out' } = {}) {
  const parent = target.parentNode;
  if (!parent) return;
  const ghosts = [];
  const cs = getComputedStyle(target);
  for (let i = 1; i <= n; i++) {
    const g = target.cloneNode(true);
    g.classList.add('ghost');
    g.style.pointerEvents = 'none';
    g.style.opacity = String(opacity * (1 - i / (n + 1)));
    g.style.filter = `blur(${i * 0.6}px)`;
    parent.insertBefore(g, target);
    ghosts.push(g);
  }
  const off = (i) => (axis === 'y' ? { y: -dist * i / n } : { x: -dist * i / n });
  ghosts.forEach((g, k) => {
    gsap.fromTo(g, { ...off(k + 1) }, { x: 0, y: 0, duration: dur, ease, onComplete: () => g.remove() });
  });
  return ghosts;
}

// Distribute N decorative blurred colour blobs (used for glowy backgrounds).
export function blobs(parent, specs) {
  const wrap = el('div', 'fill', parent, { overflow: 'hidden' });
  const nodes = specs.map(s => el('div', 'abs', wrap, {
    left: s.x + '%', top: s.y + '%', width: s.w + '%', height: s.h + '%',
    background: `radial-gradient(closest-side, ${s.c}, transparent)`, opacity: s.o ?? 1,
    transform: 'translate(-50%, -50%)', filter: `blur(${s.blur || 0}px)`, mixBlendMode: s.blend || 'normal',
  }));
  return { wrap, nodes };
}

export function driftBlobs(nodes, amp = 6, speed = 1) {
  nodes.forEach((n, i) => {
    gsap.to(n, { xPercent: `+=${rand(-amp, amp)}`, yPercent: `+=${rand(-amp, amp)}`, scale: rand(0.85, 1.2), duration: rand(5, 9) / speed, ease: 'sine.inOut', repeat: -1, yoyo: true, delay: -i * 1.7 });
  });
}

export function killTree(node) {
  if (!node) return;
  gsap.killTweensOf(node);
  node.querySelectorAll('*').forEach(n => gsap.killTweensOf(n));
}

// Removes words beyond a limit from a container (oldest first)
export function trim(container, max) {
  while (container.children.length > max) {
    const n = container.firstElementChild;
    gsap.killTweensOf(n);
    n.remove();
  }
}

export function hex2rgb(h) {
  const m = h.replace('#', '');
  const n = parseInt(m.length === 3 ? m.split('').map(c => c + c).join('') : m, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgba(h, a) { const [r, g, b] = hex2rgb(h); return `rgba(${r},${g},${b},${a})`; }
