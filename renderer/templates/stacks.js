// Stack-style templates: the sung word is big, the words before it sit smaller above it.
import { gsap, el, blobs, driftBlobs, smearIn, splitChars, isComplex, rand, svg, id } from '../lib.js';
import { makeStack } from './_stack.js';

const bg = (host, css) => el('div', 'fill', host, { background: css });

// ---------------------------------------------------------------- Rough (dark, red + yellow)
export const rough = {
  id: 'rough', name: 'Rough', colors: ['#ff2b1c', '#e9b730'],
  create(host, env) {
    bg(host, '#060303');
    const b = blobs(host, [
      { x: 82, y: 12, w: 85, h: 90, c: 'rgba(150,58,28,.55)' },
      { x: 20, y: 95, w: 70, h: 60, c: 'rgba(90,28,12,.45)' },
      { x: 55, y: 55, w: 60, h: 50, c: 'rgba(60,18,8,.35)' },
    ]);
    driftBlobs(b.nodes, 5, 0.6);
    let n = 0;
    const big = (c, text) => {
      const dirt = (n % 3) !== 1;
      return {
        y: 0.56, size: 0.2, font: dirt ? 'var(--f-dirt)' : 'var(--f-rubik)', weight: dirt ? 400 : 900, italic: !dirt,
        skew: dirt ? -9 : -2, color: '#ff2416', icon: 'left',
        shadow: '0 0.02em 0 #8a0d06, 0 0 0.25em rgba(255,40,20,.25)',
      };
    };
    const st = makeStack(host, env, {
      slots: [
        big,
        { y: 0.385, size: 0.085, font: 'var(--f-shrik)', color: '#e8b52f', skew: -4, shadow: '0 0.03em 0 #7a5a10' },
        { y: 0.305, size: 0.042, font: 'var(--f-rubik)', weight: 800, italic: true, color: '#c99a28' },
      ],
      shiftY: -0.05,
      enter(node) {
        gsap.from(node, { scale: 1.45, opacity: 0, filter: 'blur(16px)', rotation: rand(-6, 6), duration: 0.24, ease: 'power3.out', clearProps: 'filter' });
      },
      exitCurrent(old) {
        gsap.to(old, { y: -env.H * 0.16, scale: 0.42, opacity: 0, duration: 0.2, ease: 'power2.in', onComplete: () => old.remove() });
      },
    });
    return {
      word(c) { n++; st.push(c); },
      clear: () => st.clear(),
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------- Cream (black, warm cream sans)
export const cream = {
  id: 'cream', name: 'Cream', colors: ['#d8d0a8', '#7a7458'],
  create(host, env) {
    bg(host, 'radial-gradient(ellipse at 50% 120%, #16130c 0%, #050505 60%)');
    const st = makeStack(host, env, {
      slots: [
        { y: 0.54, size: 0.17, font: 'var(--f-rubik)', weight: 800, color: '#d6cea6', track: '-0.02em' },
        { y: 0.39, size: 0.055, font: 'var(--f-rubik)', weight: 700, color: '#a69f7f' },
      ],
      enter(node) { gsap.from(node, { y: env.H * 0.06, opacity: 0, filter: 'blur(10px)', duration: 0.22, ease: 'power3.out', clearProps: 'filter' }); },
    });
    return { word: c => st.push(c), clear: () => st.clear() };
  },
};

// ---------------------------------------------------------------- Lime (lime bg, chunky blue)
function popTemplate({ id: tid, name, bgCss, main, small, mainFont = 'var(--f-rubik)', colors }) {
  return {
    id: tid, name, colors,
    create(host, env) {
      bg(host, bgCss);
      const st = makeStack(host, env, {
        slots: [
          { y: 0.53, size: 0.18, font: mainFont, weight: 900, color: main, track: '-0.02em', lh: 1.05 },
          { y: 0.4, size: 0.04, font: 'var(--f-rubik)', weight: 800, color: small },
          { y: 0.355, size: 0.026, font: 'var(--f-rubik)', weight: 700, color: small, opacity: 0.8 },
        ],
        shiftY: -0.03,
        enter(node) {
          gsap.from(node, { y: -env.H * 0.12, scaleY: 1.7, scaleX: 0.85, opacity: 0, filter: 'blur(8px)', duration: 0.24, ease: 'power3.out', clearProps: 'filter' });
          smearIn(node, { axis: 'y', dist: env.H * 0.22, n: 6, dur: 0.24, opacity: 0.55 });
        },
        exitCurrent(old) { gsap.to(old, { y: -env.H * 0.11, scale: 0.25, opacity: 0, duration: 0.18, ease: 'power2.in', onComplete: () => old.remove() }); },
      });
      return { word: c => st.push(c), clear: () => st.clear() };
    },
  };
}
export const lime = popTemplate({ id: 'lime', name: 'Lime', bgCss: '#b4ee3b', main: '#1a29ff', small: '#ff3d4e', colors: ['#b4ee3b', '#1a29ff'] });
export const navy = popTemplate({ id: 'navy', name: 'Navy', bgCss: 'radial-gradient(ellipse at 50% 40%, #1d1990 0%, #100d63 70%)', main: '#e9ecff', small: '#cfd4ff', colors: ['#3b35ff', '#c9ccff'] });

// ---------------------------------------------------------------- Noir (black, purple glow, white serif)
export const noir = {
  id: 'noir', name: 'Noir', colors: ['#b13cff', '#ff4fb0'],
  create(host, env) {
    bg(host, '#030303');
    const b = blobs(host, [
      { x: 2, y: 88, w: 60, h: 85, c: 'rgba(170,60,255,.75)' },
      { x: 100, y: 105, w: 55, h: 60, c: 'rgba(255,80,170,.35)' },
      { x: 60, y: -10, w: 80, h: 50, c: 'rgba(120,60,200,.18)' },
    ]);
    driftBlobs(b.nodes, 4, 0.5);
    const st = makeStack(host, env, {
      slots: [
        { y: 0.53, size: 0.105, font: 'var(--f-fraunces)', weight: 800, color: '#ffffff', icon: 'right', fvs: '"opsz" 72, "SOFT" 0, "WONK" 0', track: '-0.01em' },
        { y: 0.455, size: 0.026, font: 'var(--f-fraunces)', weight: 700, color: '#f4f0ff' },
        { y: 0.425, size: 0.018, font: 'var(--f-fraunces)', weight: 600, color: '#d9d2ea', x: 0.485 },
      ],
      shiftY: -0.02,
      enter(node) {
        gsap.from(node, { y: env.H * 0.08, scaleY: 1.6, opacity: 0, filter: 'blur(10px)', duration: 0.26, ease: 'power3.out', clearProps: 'filter' });
        smearIn(node, { axis: 'y', dist: -env.H * 0.2, n: 7, dur: 0.26, opacity: 0.6 });
      },
      exitCurrent(old) { gsap.to(old, { y: -env.H * 0.07, scale: 0.3, opacity: 0, duration: 0.18, ease: 'power2.in', onComplete: () => old.remove() }); },
    });
    return { word: c => st.push(c), clear: () => st.clear() };
  },
};

// ---------------------------------------------------------------- Rose (dark, hot pink serif + heart)
export const rose = {
  id: 'rose', name: 'Rose', colors: ['#ff2fa0', '#ff9ad2'],
  create(host, env) {
    bg(host, '#070205');
    const b = blobs(host, [
      { x: 50, y: 60, w: 90, h: 80, c: 'rgba(110,30,70,.55)' },
      { x: 100, y: 100, w: 60, h: 60, c: 'rgba(255,40,150,.35)' },
    ]);
    driftBlobs(b.nodes, 4, 0.5);
    const st = makeStack(host, env, {
      slots: [
        { y: 0.54, size: 0.15, font: 'var(--f-rubik)', weight: 800, color: '#ff3aa6', icon: 'right', track: '-0.02em' },
        { y: 0.39, size: 0.05, font: 'var(--f-rubik)', weight: 700, color: '#ffc1e3' },
      ],
      enter(node) { gsap.from(node, { scale: 0.6, opacity: 0, filter: 'blur(12px)', duration: 0.24, ease: 'back.out(2)', clearProps: 'filter' }); },
    });
    return { word: c => st.push(c), clear: () => st.clear() };
  },
};

// ---------------------------------------------------------------- Fein (yellow glow, wide caps)
export const fein = {
  id: 'fein', name: 'Fein', colors: ['#f2ea3c', '#7d7a10'],
  create(host, env) {
    bg(host, '#0a0a06');
    const b = blobs(host, [
      { x: 38, y: 40, w: 95, h: 110, c: 'rgba(205,200,20,.62)' },
      { x: 80, y: 15, w: 50, h: 50, c: 'rgba(150,150,10,.35)' },
      { x: 100, y: 100, w: 80, h: 60, c: 'rgba(0,0,0,.9)' },
    ]);
    driftBlobs(b.nodes, 6, 0.7);
    const st = makeStack(host, env, {
      slots: [
        { y: 0.56, size: 0.15, font: 'var(--f-archivo)', color: '#f3ea42', upper: true, track: '0.01em', shadow: '0 0 0.3em rgba(0,0,0,.35)' },
        { y: 0.42, size: 0.048, font: 'var(--f-archivo)', color: '#f3ea42' },
      ],
      shiftY: -0.04,
      enter(node) {
        const span = node.firstElementChild;
        const text = span.textContent;
        if (isComplex(text)) { gsap.from(node, { scaleY: 2, opacity: 0, duration: 0.25, ease: 'power3.out' }); return; }
        const chars = splitChars(span, text);
        gsap.from(chars, {
          scaleY: 2.4, yPercent: (i) => (i % 2 ? -40 : 40), opacity: 0, filter: 'blur(6px)', duration: 0.3, ease: 'power3.out',
          stagger: { each: 0.025, from: 'start' }, transformOrigin: '50% 50%', clearProps: 'filter',
        });
      },
      exitCurrent(old) {
        gsap.to(old, { y: -env.H * 0.13, scale: 0.32, opacity: 0, duration: 0.2, ease: 'power2.in', onComplete: () => old.remove() });
      },
    });
    return { word: c => st.push(c), clear: () => st.clear() };
  },
};

// ---------------------------------------------------------------- Violet (purple haze, white stacked)
export const violet = {
  id: 'violet', name: 'Violet', colors: ['#8d6bff', '#e2d9ff'],
  create(host, env) {
    bg(host, '#0a0716');
    const b = blobs(host, [
      { x: 20, y: 20, w: 80, h: 90, c: 'rgba(110,80,220,.55)' },
      { x: 90, y: 90, w: 70, h: 70, c: 'rgba(70,40,160,.5)' },
    ]);
    driftBlobs(b.nodes, 5, 0.5);
    const st = makeStack(host, env, {
      slots: [
        { y: 0.56, size: 0.12, font: 'var(--f-archivo)', color: '#efeaff', upper: true },
        { y: 0.43, size: 0.12, font: 'var(--f-archivo)', color: '#b9adf0', upper: true, opacity: 0.85 },
      ],
      shiftY: -0.02,
      enter(node) { gsap.from(node, { y: env.H * 0.12, opacity: 0, filter: 'blur(10px)', duration: 0.22, ease: 'power3.out', clearProps: 'filter' }); },
    });
    return { word: c => st.push(c), clear: () => st.clear() };
  },
};

// ---------------------------------------------------------------- Frost (two-word serif conveyor, icy glow)
export const frost = {
  id: 'frost', name: 'Frost', colors: ['#7fd6e6', '#2a6e8c'],
  create(host, env) {
    bg(host, '#060708');
    const b = blobs(host, [
      { x: 0, y: 0, w: 55, h: 70, c: 'rgba(120,200,225,.42)' },
      { x: 100, y: 0, w: 50, h: 60, c: 'rgba(110,170,210,.3)' },
      { x: 0, y: 100, w: 50, h: 60, c: 'rgba(90,170,200,.32)' },
      { x: 100, y: 100, w: 55, h: 70, c: 'rgba(130,210,230,.38)' },
    ]);
    driftBlobs(b.nodes, 5, 0.5);
    const st = makeStack(host, env, {
      slots: [
        { y: 0.585, size: 0.125, font: 'var(--f-fraunces)', weight: 800, color: '#ffffff', fvs: '"opsz" 72, "SOFT" 50', lh: 1 },
        { y: 0.43, size: 0.125, font: 'var(--f-fraunces)', weight: 800, color: '#f2f2f2', fvs: '"opsz" 72, "SOFT" 50', lh: 1 },
      ],
      shiftY: -0.1,
      outDur: 0.22,
      enter(node) { gsap.from(node, { y: env.H * 0.09, opacity: 0, filter: 'blur(12px)', duration: 0.26, ease: 'power3.out', clearProps: 'filter' }); },
      exitCurrent(old) { gsap.to(old, { opacity: 0, duration: 0.12, onComplete: () => old.remove() }); },
    });
    return { word: c => st.push(c), clear: () => st.clear() };
  },
};

// ---------------------------------------------------------------- Neon (magenta word, lime whispers, boxed words)
export const neon = {
  id: 'neon', name: 'Neon', colors: ['#e43cff', '#d7ff3a'],
  create(host, env) {
    bg(host, '#0b0309');
    const b = blobs(host, [
      { x: 70, y: -5, w: 90, h: 55, c: 'rgba(220,40,255,.6)' },
      { x: 0, y: 90, w: 55, h: 55, c: 'rgba(210,255,40,.28)' },
      { x: 100, y: 70, w: 50, h: 60, c: 'rgba(255,40,120,.35)' },
    ]);
    driftBlobs(b.nodes, 6, 0.6);
    let n = 0;
    const st = makeStack(host, env, {
      slots: [
        () => (n % 3 === 2
          ? { y: 0.53, size: 0.1, font: 'var(--f-inter)', weight: 900, color: '#fff', box: '#ff1f55', track: '-0.02em' }
          : { y: 0.53, size: 0.11, font: 'var(--f-inter)', weight: 900, color: '#e63cff', track: '-0.03em', shadow: '0 0 0.25em rgba(230,60,255,.45)' }),
        { y: 0.43, size: 0.03, font: 'var(--f-inter)', weight: 800, color: '#dcff3a' },
        { y: 0.395, size: 0.022, font: 'var(--f-inter)', weight: 700, color: '#dcff3a', opacity: 0.75 },
      ],
      shiftY: -0.03,
      enter(node) {
        gsap.from(node, { x: rand(-1, 1) > 0 ? env.W * 0.03 : -env.W * 0.03, skewX: 18, opacity: 0, filter: 'blur(8px)', duration: 0.2, ease: 'power3.out', clearProps: 'filter' });
        const r = node.cloneNode(true), cy = node.cloneNode(true);
        [r, cy].forEach((g, k) => {
          g.style.color = k ? '#00f0ff' : '#ff2050'; g.style.background = 'none'; g.style.mixBlendMode = 'screen'; g.style.opacity = '0.8';
          node.parentNode.insertBefore(g, node);
          gsap.fromTo(g, { x: (k ? 1 : -1) * env.W * 0.012 }, { x: 0, opacity: 0, duration: 0.22, ease: 'power2.out', onComplete: () => g.remove() });
        });
      },
    });
    return { word: c => { n++; st.push(c); }, clear: () => st.clear() };
  },
};

// ---------------------------------------------------------------- Bubblegum (magenta, wobbling blob letters)
function blobTemplate({ id: tid, name, bgCss, main, small, colors }) {
  return {
    id: tid, name, colors,
    create(host, env) {
      bg(host, bgCss);
      const fid = id('wob');
      const defs = svg('svg', { width: 0, height: 0, style: 'position:absolute' }, host);
      const f = svg('filter', { id: fid, x: '-30%', y: '-30%', width: '160%', height: '160%' }, defs);
      const turb = svg('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.012 0.02', numOctaves: '2', seed: '3', result: 'n' }, f);
      const disp = svg('feDisplacementMap', { in: 'SourceGraphic', in2: 'n', scale: '0', xChannelSelector: 'R', yChannelSelector: 'G' }, f);
      const st = makeStack(host, env, {
        slots: [
          { y: 0.56, size: 0.19, font: 'var(--f-rubik)', weight: 900, color: main, track: '-0.02em', css: { filter: `url(#${fid})` } },
          { y: 0.4, size: 0.065, font: 'var(--f-rubik)', weight: 800, color: small },
          { y: 0.335, size: 0.03, font: 'var(--f-rubik)', weight: 700, color: small, opacity: 0.85 },
        ],
        shiftY: -0.04,
        enter(node) {
          const o = { s: env.H * 0.09, f: 0.03 };
          gsap.to(o, { s: 0, f: 0.008, duration: 0.42, ease: 'power3.out', onUpdate: () => { disp.setAttribute('scale', o.s.toFixed(1)); turb.setAttribute('baseFrequency', `${o.f} ${o.f * 1.6}`); } });
          gsap.from(node, { scale: 0.82, opacity: 0, duration: 0.2, ease: 'power2.out' });
        },
        exitCurrent(old) { old.style.filter = 'blur(2px)'; gsap.to(old, { y: -env.H * 0.15, scale: 0.35, opacity: 0, duration: 0.2, ease: 'power2.in', onComplete: () => old.remove() }); },
      });
      return { word: c => st.push(c), clear: () => st.clear() };
    },
  };
}
export const bubblegum = blobTemplate({ id: 'bubblegum', name: 'Bubblegum', bgCss: '#ff1fd2', main: '#c9c4ff', small: '#6fe2ff', colors: ['#ff1fd2', '#c9c4ff'] });
export const midnight = blobTemplate({ id: 'midnight', name: 'Midnight', bgCss: 'radial-gradient(ellipse at 50% 50%, #17137c, #0c0a52)', main: '#d04bff', small: '#ffffff', colors: ['#2a22ff', '#d04bff'] });
