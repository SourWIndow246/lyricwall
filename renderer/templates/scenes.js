// Scene templates: a living background element that the words orbit around.
import { gsap, el, svg, id, rand, blobs, driftBlobs, isComplex, clamp } from '../lib.js';

const bg = (host, css) => el('div', 'fill', host, { background: css });

function stars(host, n, color = '#fff') {
  const wrap = el('div', 'fill', host);
  for (let i = 0; i < n; i++) {
    const s = el('div', 'abs', wrap, {
      left: rand(0, 100) + '%', top: rand(0, 100) + '%', width: rand(1.5, 3.5) + 'px', height: rand(1.5, 3.5) + 'px',
      borderRadius: '50%', background: color, opacity: rand(0.2, 0.9),
    });
    gsap.to(s, { opacity: 0.1, duration: rand(0.8, 2.5), repeat: -1, yoyo: true, ease: 'sine.inOut', delay: rand(0, 2) });
  }
  return wrap;
}

// ---------------------------------------------------------------- Eye
export const eye = {
  id: 'eye', name: 'Eye', colors: ['#1b1bff', '#bff4ff'],
  create(host, env) {
    const { W, H } = env;
    bg(host, 'radial-gradient(ellipse at 50% 55%, #2626ff 0%, #1212e6 55%, #0b0bcc 100%)');
    stars(host, 70, '#cfe0ff');
    const ew = Math.min(W * 0.48, H * 0.95);
    const holder = el('div', 'abs', host, { left: (W - ew) / 2 + 'px', top: H * 0.56 - ew * 0.3 + 'px', width: ew + 'px', height: ew * 0.6 + 'px', filter: `drop-shadow(0 0 ${H * 0.03}px rgba(190,240,255,.55))` });
    const s = svg('svg', { viewBox: '0 0 400 240', width: '100%', height: '100%', style: 'overflow:visible' }, holder);
    const gid = id('eg'), iid = id('ig'), cid = id('ec'), nid = id('en');
    const defs = svg('defs', null, s);
    const lg = svg('radialGradient', { id: gid, cx: '45%', cy: '40%', r: '70%' }, defs);
    svg('stop', { offset: '0%', 'stop-color': '#ffffff' }, lg);
    svg('stop', { offset: '70%', 'stop-color': '#dff8ff' }, lg);
    svg('stop', { offset: '100%', 'stop-color': '#a9e9f7' }, lg);
    const ig = svg('radialGradient', { id: iid, cx: '45%', cy: '40%', r: '60%' }, defs);
    svg('stop', { offset: '0%', 'stop-color': '#9ff0f2' }, ig);
    svg('stop', { offset: '100%', 'stop-color': '#3cbccc' }, ig);
    const clip = svg('clipPath', { id: cid }, defs);
    const almond = 'M14 120 Q200 -28 386 120 Q200 268 14 120 Z';
    svg('path', { d: almond }, clip);
    const noise = svg('filter', { id: nid }, defs);
    svg('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.9', numOctaves: '2', result: 'n' }, noise);
    svg('feColorMatrix', { in: 'n', type: 'saturate', values: '0', result: 'g' }, noise);
    svg('feComposite', { in: 'SourceGraphic', in2: 'g', operator: 'arithmetic', k1: '0.25', k2: '0.9', k3: '0', k4: '0' }, noise);
    const lid = svg('g', { style: 'transform-origin:200px 120px' }, s);
    svg('path', { d: almond, fill: `url(#${gid})`, filter: `url(#${nid})` }, lid);
    const inner = svg('g', { 'clip-path': `url(#${cid})` }, lid);
    const iris = svg('g', null, inner);
    svg('circle', { cx: 200, cy: 122, r: 74, fill: `url(#${iid})` }, iris);
    svg('circle', { cx: 200, cy: 122, r: 30, fill: '#050505' }, iris);
    svg('circle', { cx: 186, cy: 108, r: 8, fill: 'rgba(255,255,255,.85)' }, iris);

    const look = () => {
      gsap.to(iris, { x: rand(-70, 70), y: rand(-22, 22), duration: rand(0.35, 0.8), ease: 'power2.inOut' });
    };
    const blink = () => gsap.timeline().to(lid, { scaleY: 0.06, duration: 0.07, ease: 'power2.in' }).to(lid, { scaleY: 1, duration: 0.12, ease: 'power2.out' });
    const lookT = setInterval(look, 1400);
    const blinkT = setInterval(() => { if (Math.random() < 0.5) blink(); }, 2600);

    const layer = el('div', 'fill', host);
    const spots = [[0.33, 0.33, -12], [0.64, 0.3, 8], [0.27, 0.56, -6], [0.71, 0.6, 10], [0.5, 0.24, -4], [0.42, 0.42, -14], [0.6, 0.45, 6]];
    let k = 0;
    const live = [];
    return {
      word(c) {
        const [x, y, rot] = spots[k++ % spots.length];
        const big = c.text.length <= 4;
        const n = el('div', 'w', layer, {
          position: 'absolute', left: x * W + 'px', top: y * H + 'px', fontFamily: 'var(--f-rubik)', fontWeight: 800,
          fontSize: H * (big ? 0.15 : 0.11) + 'px', color: '#f3f8ff', lineHeight: 1,
          textShadow: `0 0 ${H * 0.02}px rgba(255,255,255,.9), 0 0 ${H * 0.06}px rgba(190,230,255,.7)`,
        }, c.text);
        gsap.set(n, { xPercent: -50, yPercent: -50, rotation: rot });
        gsap.from(n, { scale: 0.5, opacity: 0, filter: 'blur(16px)', duration: 0.28, ease: 'power3.out' });
        gsap.to(n, { filter: 'blur(2px)', duration: 0.01, delay: 0.29 });
        live.push(n);
        while (live.length > 2) { const o = live.shift(); gsap.to(o, { opacity: 0, scale: 1.2, filter: 'blur(10px)', duration: 0.3, onComplete: () => o.remove() }); }
        if (live.length === 2) gsap.to(live[0], { opacity: 0.45, filter: 'blur(5px)', duration: 0.2 });
        // the eye glances toward the new word
        gsap.to(iris, { x: clamp((x - 0.5) * 260, -70, 70), y: clamp((y - 0.5) * 90, -22, 22), duration: 0.25, ease: 'power2.out' });
        if (c.isLineStart && Math.random() < 0.6) blink();
      },
      frame(dt, a) { if (a && a.beat && Math.random() < 0.25) blink(); },
      clear() { live.splice(0).forEach(o => gsap.to(o, { opacity: 0, duration: 0.3, onComplete: () => o.remove() })); },
      destroy() { clearInterval(lookT); clearInterval(blinkT); },
    };
  },
};

// ---------------------------------------------------------------- Orbit (green aurora, arc above, spinning light strokes)
export const orbit = {
  id: 'orbit', name: 'Orbit', colors: ['#38e07b', '#c7b6ff'],
  create(host, env) {
    const { W, H } = env;
    bg(host, '#0b0c0d');
    const b = blobs(host, [
      { x: 88, y: 10, w: 75, h: 90, c: 'rgba(50,220,120,.6)' },
      { x: 100, y: 60, w: 40, h: 60, c: 'rgba(30,180,130,.4)' },
      { x: 5, y: 30, w: 50, h: 70, c: 'rgba(160,150,220,.28)' },
      { x: 40, y: 100, w: 60, h: 50, c: 'rgba(90,90,110,.3)' },
    ]);
    driftBlobs(b.nodes, 7, 0.7);
    const cx = W / 2, cy = H * 0.5, R = H * 0.28;
    const s = svg('svg', { width: W, height: H, style: 'position:absolute;inset:0;overflow:visible' }, host);
    const ring = svg('g', { style: `transform-origin:${cx}px ${cy}px` }, s);
    const strokes = [[200, 250], [20, 65], [300, 335]].map(([a0, a1], i) => {
      const r = R * (1 + i * 0.12);
      const p = (a) => [cx + r * Math.cos(a * Math.PI / 180), cy + r * 0.82 * Math.sin(a * Math.PI / 180)];
      const [x0, y0] = p(a0), [x1, y1] = p(a1);
      return svg('path', { d: `M${x0} ${y0} A ${r} ${r * 0.82} 0 0 1 ${x1} ${y1}`, stroke: 'rgba(255,255,255,.8)', 'stroke-width': H * (0.004 - i * 0.001), fill: 'none', 'stroke-linecap': 'round', style: 'filter:blur(1.5px)' }, ring);
    });
    let spin = 0, boost = 0;

    // arc text for the previous word
    const pid = id('oa');
    const ar = H * 0.15;
    svg('path', { id: pid, d: `M ${cx - ar} ${cy - H * 0.02} A ${ar} ${ar * 0.75} 0 0 1 ${cx + ar} ${cy - H * 0.02}`, fill: 'none' }, s);
    const arcText = svg('text', { 'font-family': 'Rubik Variable, sans-serif', 'font-weight': 800, 'font-size': H * 0.045, fill: '#d6a8ff', 'text-anchor': 'middle', opacity: 0 }, s);
    const tp = svg('textPath', { href: `#${pid}`, startOffset: '50%' }, arcText);

    const layer = el('div', 'fill', host);
    let cur = null;
    return {
      word(c) {
        if (cur) { const o = cur; gsap.to(o, { scale: 0.35, opacity: 0, filter: 'blur(10px)', duration: 0.2, ease: 'power2.in', onComplete: () => o.remove() }); }
        const n = el('div', 'w', layer, {
          position: 'absolute', left: cx + 'px', top: cy + H * 0.04 + 'px', fontFamily: 'var(--f-rubik)', fontWeight: 800, fontSize: H * 0.095 + 'px',
          color: '#ebe8ff', lineHeight: 1, letterSpacing: '-0.01em',
        }, c.text);
        gsap.set(n, { xPercent: -50, yPercent: -50 });
        gsap.from(n, { scale: 2.8, opacity: 0, filter: 'blur(26px)', duration: 0.3, ease: 'expo.out', clearProps: 'filter' });
        // radial ghosts for the zoom-blur look
        for (let i = 1; i <= 4; i++) {
          const g = n.cloneNode(true);
          g.style.opacity = String(0.35 - i * 0.06);
          layer.insertBefore(g, n);
          gsap.fromTo(g, { scale: 1 + i * 0.35, filter: `blur(${i * 4}px)` }, { scale: 1, opacity: 0, duration: 0.3, ease: 'expo.out', onComplete: () => g.remove() });
        }
        cur = n;
        const p = c.prev();
        tp.textContent = p && p.li === c.li ? p.text : '';
        gsap.fromTo(arcText, { opacity: 0 }, { opacity: 1, duration: 0.25 });
        boost = 1;
      },
      frame(dt, a) {
        boost = Math.max(0, boost - dt * 2.5);
        spin += dt * (18 + boost * 220 + (a ? a.pulse * 80 : 0));
        ring.style.transform = `rotate(${spin}deg)`;
      },
      clear() { if (cur) gsap.to(cur, { opacity: 0, duration: 0.3 }); cur = null; tp.textContent = ''; },
    };
  },
};

// ---------------------------------------------------------------- Arc (blue, words curling over the sung word)
export const arc = {
  id: 'arc', name: 'Arc', colors: ['#1a1aff', '#efe9d6'],
  create(host, env) {
    const { W, H } = env;
    bg(host, '#1a1af5');
    const cx = W / 2, cy = H * 0.52;
    const s = svg('svg', { width: W, height: H, style: 'position:absolute;inset:0;overflow:visible' }, host);
    const pid = id('ap');
    const r = H * 0.2;
    svg('path', { id: pid, d: `M ${cx - r * 1.2} ${cy + r * 0.25} A ${r * 1.2} ${r} 0 0 1 ${cx + r * 1.2} ${cy + r * 0.25}`, fill: 'none' }, s);
    const g = svg('g', { style: `transform-origin:${cx}px ${cy + r * 0.25}px` }, s);
    const t = svg('text', { 'font-family': 'Rubik Variable, sans-serif', 'font-weight': 800, 'font-size': H * 0.062, fill: '#efe9d6', 'text-anchor': 'middle', 'letter-spacing': '-0.01em' }, g);
    const tp = svg('textPath', { href: `#${pid}`, startOffset: '50%' }, t);
    const layer = el('div', 'fill', host);
    let cur = null, nxt = null;
    const font = { fontFamily: 'var(--f-rubik)', fontWeight: 900, color: '#efe9d6', lineHeight: 1, letterSpacing: '-0.02em' };
    return {
      word(c) {
        if (cur) { const o = cur; gsap.to(o, { y: -H * 0.08, scale: 0.6, opacity: 0, duration: 0.16, onComplete: () => o.remove() }); }
        if (nxt) { nxt.remove(); nxt = null; }
        cur = el('div', 'w', layer, { ...font, position: 'absolute', left: cx + 'px', top: cy + H * 0.05 + 'px', fontSize: H * 0.13 + 'px' }, c.text);
        gsap.set(cur, { xPercent: -50, yPercent: -50 });
        gsap.from(cur, { y: H * 0.07, scale: 0.7, opacity: 0, duration: 0.2, ease: 'back.out(2)' });
        const prevs = [];
        for (let k = 1; k <= 4; k++) { const p = c.prev(k); if (!p || p.li !== c.li) break; prevs.unshift(p.text); }
        tp.textContent = prevs.join(' ');
        gsap.fromTo(g, { rotation: 18 }, { rotation: 0, duration: 0.3, ease: 'power3.out' });
        const n = c.next();
        if (n && n.li === c.li) {
          nxt = el('div', 'w', layer, { ...font, position: 'absolute', left: cx + 'px', top: cy + H * 0.15 + 'px', fontSize: H * 0.05 + 'px', opacity: 0.9 }, n.text);
          gsap.set(nxt, { xPercent: -50, yPercent: -50 });
          gsap.from(nxt, { opacity: 0, y: H * 0.03, duration: 0.2, delay: 0.06 });
        }
      },
      clear() { tp.textContent = ''; [cur, nxt].forEach(n => n && n.remove()); cur = nxt = null; },
    };
  },
};

// ---------------------------------------------------------------- Polaroid (album-art photos tossed onto a table, caption)
export const polaroid = {
  id: 'polaroid', name: 'Polaroid', colors: ['#ffffff', '#c9ccd6'],
  create(host, env) {
    const { W, H } = env;
    bg(host, 'radial-gradient(ellipse at 50% 40%, #fafbfd 0%, #e6e8ee 100%)');
    const table = el('div', 'fill', host);
    const cap = el('div', 'abs', host, {
      left: '6%', right: '6%', top: H * 0.82 + 'px', textAlign: 'center', fontFamily: 'var(--f-rubik)', fontWeight: 700,
      fontSize: H * 0.05 + 'px', letterSpacing: '-0.01em', whiteSpace: 'nowrap',
    });
    let art = env.track?.art || null;
    let spans = [];
    const tints = ['none', 'grayscale(1) contrast(1.15)', 'sepia(.5) saturate(1.3)', 'hue-rotate(25deg) saturate(1.4)', 'contrast(1.2) brightness(1.05)'];
    let n = 0;
    function card() {
      const cw = H * 0.5, chh = H * 0.42;
      const c = el('div', 'abs', table, {
        left: W / 2 + 'px', top: H * 0.43 + 'px', width: cw + 'px', height: chh + 'px', background: '#fff',
        padding: `${H * 0.014}px`, boxShadow: `0 ${H * 0.012}px ${H * 0.04}px rgba(0,0,0,.25)`,
      });
      const img = el('div', null, c, {
        width: '100%', height: '100%', backgroundColor: '#222', backgroundSize: 'cover', backgroundPosition: `${rand(20, 80)}% ${rand(20, 80)}%`,
        backgroundImage: art ? `url("${art}")` : 'linear-gradient(135deg,#ff5f6d,#ffc371)', filter: tints[n % tints.length],
      });
      img.style.transform = `scale(${1 + (n % 3) * 0.25})`;
      c.style.overflow = 'hidden';
      const rot = rand(-11, 11);
      gsap.set(c, { xPercent: -50, yPercent: -50, rotation: rot, x: rand(-W * 0.04, W * 0.04), y: rand(-H * 0.02, H * 0.02) });
      gsap.from(c, { x: rand(-1, 1) > 0 ? W * 0.6 : -W * 0.6, y: H * 0.5, rotation: rot + rand(-40, 40), duration: 0.45, ease: 'power3.out' });
      n++;
      while (table.children.length > 5) table.firstElementChild.remove();
    }
    function caption(line, upto) {
      cap.textContent = ''; spans = [];
      line.words.forEach((w, k) => {
        spans.push(el('span', null, cap, { color: k <= upto ? '#17171b' : 'rgba(23,23,27,.28)', transition: 'color .12s' }, w.text));
        cap.appendChild(document.createTextNode(' '));
      });
      const r = cap.getBoundingClientRect();
      cap.style.fontSize = H * 0.05 * Math.min(1, (W * 0.88) / r.width) + 'px';
    }
    return {
      track(t) { art = t?.art || null; },
      line(c) { card(); caption(c.line, c.jump ? c.wi - 1 : -1); },
      word(c) { if (!spans.length) caption(c.line, c.wi - 1); if (spans[c.wi]) spans[c.wi].style.color = '#17171b'; },
      clear() { cap.textContent = ''; spans = []; },
    };
  },
};

// ---------------------------------------------------------------- Map (route draws through a dark city map)
export const map = {
  id: 'map', name: 'Map', colors: ['#2fd39a', '#ff3b3b'],
  create(host, env) {
    const { W, H } = env;
    bg(host, '#0c0d10');
    const s = svg('svg', { width: W, height: H, style: 'position:absolute;inset:0' }, host);
    const world = svg('g', null, s);
    const span = Math.max(W, H) * 6;
    // streets: a loose grid with a few diagonals
    const streets = svg('g', { stroke: '#2b2e35', 'stroke-width': H * 0.0035, fill: 'none', 'stroke-linecap': 'round' }, world);
    const step = H * 0.11;
    for (let x = -span; x < span; x += step * rand(0.7, 1.6)) svg('line', { x1: x, y1: -span, x2: x + rand(-step, step), y2: span }, streets);
    for (let y = -span; y < span; y += step * rand(0.7, 1.6)) svg('line', { x1: -span, y1: y, x2: span, y2: y + rand(-step, step) }, streets);
    for (let k = 0; k < 40; k++) { const x = rand(-span, span), y = rand(-span, span); svg('line', { x1: x, y1: y, x2: x + rand(-1, 1) * span * 0.3, y2: y + rand(-1, 1) * span * 0.3, stroke: '#24272d' }, streets); }
    const major = svg('g', { stroke: '#3a3f48', 'stroke-width': H * 0.007, fill: 'none' }, world);
    for (let k = 0; k < 8; k++) svg('line', { x1: -span, y1: rand(-span, span), x2: span, y2: rand(-span, span) }, major);
    const route = svg('polyline', { fill: 'none', stroke: '#2fd39a', 'stroke-width': H * 0.008, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', points: '' }, world);
    const pin = svg('g', null, s);
    svg('circle', { r: H * 0.016, fill: '#ff3b3b', stroke: '#fff', 'stroke-width': H * 0.004 }, pin);
    svg('circle', { r: H * 0.005, fill: '#2f7bff', cy: H * 0.03 }, pin);
    const label = el('div', 'abs', host, {
      left: W / 2 + 'px', top: H / 2 + H * 0.075 + 'px', transform: 'translate(-50%,-50%)', fontFamily: 'var(--f-inter)', fontWeight: 700,
      fontSize: H * 0.05 + 'px', color: '#fff', whiteSpace: 'nowrap', textShadow: '0 2px 10px rgba(0,0,0,.6)',
    });
    const small = el('div', 'abs', host, {
      left: W / 2 + 'px', top: H / 2 + H * 0.025 + 'px', transform: 'translate(-50%,-50%)', fontFamily: 'var(--f-inter)', fontWeight: 600,
      fontSize: H * 0.018 + 'px', color: 'rgba(255,255,255,.6)', whiteSpace: 'nowrap', letterSpacing: '0.04em',
    });
    const pts = [[0, 0]];
    let heading = 0;
    const cam = { x: 0, y: 0 };
    const applyCam = () => { world.setAttribute('transform', `translate(${W / 2 - cam.x} ${H / 2 - cam.y})`); };
    pin.setAttribute('transform', `translate(${W / 2} ${H / 2})`);
    applyCam();
    return {
      word(c) {
        const [x0, y0] = pts[pts.length - 1];
        if (Math.random() < 0.55) heading += (Math.random() < 0.5 ? 1 : -1) * (Math.random() < 0.7 ? 90 : 45);
        const len = H * rand(0.08, 0.16);
        const x1 = x0 + len * Math.cos(heading * Math.PI / 180), y1 = y0 + len * Math.sin(heading * Math.PI / 180);
        pts.push([x1, y1]);
        if (pts.length > 60) pts.shift();
        const head = { x: x0, y: y0 };
        gsap.to(head, {
          x: x1, y: y1, duration: Math.min(0.35, Math.max(0.12, c.dur * 0.8)), ease: 'power2.inOut',
          onUpdate: () => {
            const p = pts.slice(0, -1).concat([[head.x, head.y]]);
            route.setAttribute('points', p.map(q => q.join(',')).join(' '));
            cam.x = head.x; cam.y = head.y; applyCam();
          },
        });
        label.textContent = c.text;
        gsap.fromTo(label, { opacity: 0, y: H * 0.01 }, { opacity: 1, y: 0, duration: 0.15 });
        const p = c.prev();
        small.textContent = p && p.li === c.li ? p.text.toUpperCase() : '';
      },
      clear() { label.textContent = ''; small.textContent = ''; },
    };
  },
};
