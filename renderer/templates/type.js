// Big-type templates: giant serif with next-word preview, full-width mega words, running lines.
import { gsap, el, blobs, driftBlobs, fit, isComplex, emojiFor, svg } from '../lib.js';

const bg = (host, css) => el('div', 'fill', host, { background: css });

// ---------------------------------------------------------------- Do No Good (giant soft serif, next word waiting below)
export const giant = {
  id: 'giant', name: 'Giant', colors: ['#e9e4dc', '#3a3a3a'],
  create(host, env) {
    const { W, H } = env;
    bg(host, 'radial-gradient(ellipse at 50% 35%, #2a2a2a 0%, #121212 55%, #070707 100%)');
    const b = blobs(host, [
      { x: 50, y: 0, w: 70, h: 40, c: 'rgba(255,255,255,.07)' },
      { x: 15, y: 70, w: 40, h: 60, c: 'rgba(255,255,255,.05)' },
    ]);
    driftBlobs(b.nodes, 5, 0.4);
    // thin crescent strokes on the sides, like light leaks
    const s = svg('svg', { width: W, height: H, style: 'position:absolute;inset:0' }, host);
    const arcs = [
      `M ${W * 0.14} ${H * 0.25} Q ${W * 0.06} ${H * 0.5} ${W * 0.15} ${H * 0.78}`,
      `M ${W * 0.86} ${H * 0.3} Q ${W * 0.95} ${H * 0.52} ${W * 0.84} ${H * 0.74}`,
    ].map(d => svg('path', { d, stroke: 'rgba(255,255,255,.55)', 'stroke-width': Math.max(1.5, H * 0.003), fill: 'none', 'stroke-linecap': 'round', style: 'filter:blur(1.2px)' }, s));
    arcs.forEach((a, i) => gsap.to(a, { opacity: 0.25, duration: 2 + i, yoyo: true, repeat: -1, ease: 'sine.inOut' }));

    const layer = el('div', 'fill', host);
    let main = null, preview = null;
    const mainStyle = {
      fontFamily: 'var(--f-fraunces)', fontWeight: 900, color: '#ebe6df', fontVariationSettings: '"opsz" 144, "SOFT" 100, "WONK" 1',
      lineHeight: 1, letterSpacing: '-0.02em', whiteSpace: 'pre',
    };
    const mk = (text, size, op) => {
      const n = el('div', 'w center', layer, { ...mainStyle, fontSize: size + 'px', opacity: op });
      n.textContent = text;
      const r = n.getBoundingClientRect();
      if (r.width > W * 0.9) n.style.fontSize = size * (W * 0.9) / r.width + 'px';
      gsap.set(n, { xPercent: -50, yPercent: -50, x: 0, y: 0 });
      return n;
    };
    return {
      word(c) {
        const bigPx = H * 0.33;
        if (main) { const m = main; gsap.to(m, { y: -H * 0.25, scale: 0.4, opacity: 0, filter: 'blur(8px)', duration: 0.24, ease: 'power2.in', onComplete: () => m.remove() }); }
        if (preview && preview.textContent === c.text) {
          main = preview;
          const ratio = bigPx / parseFloat(main.style.fontSize);
          main.style.fontSize = bigPx + 'px';
          const r = main.getBoundingClientRect();
          if (r.width > W * 0.9) main.style.fontSize = bigPx * (W * 0.9) / r.width + 'px';
          gsap.fromTo(main, { y: H * 0.3, scale: 1 / ratio, opacity: 0.5 }, { y: 0, scale: 1, opacity: 1, duration: 0.26, ease: 'power3.out' });
        } else {
          if (preview) preview.remove();
          main = mk(c.text, bigPx, 1);
          gsap.from(main, { y: H * 0.15, opacity: 0, filter: 'blur(14px)', duration: 0.26, ease: 'power3.out', clearProps: 'filter' });
        }
        const nx = c.next();
        preview = null;
        if (nx && nx.li === c.li) {
          preview = mk(nx.text, H * 0.055, 0.45);
          gsap.set(preview, { y: H * 0.3 });
          gsap.from(preview, { opacity: 0, duration: 0.3, delay: 0.08 });
        }
      },
      clear() { [main, preview].forEach(n => n && gsap.to(n, { opacity: 0, duration: 0.3, onComplete: () => n.remove() })); main = preview = null; },
    };
  },
};

// ---------------------------------------------------------------- Mega (one word fills the screen, colours rotate)
export const mega = {
  id: 'mega', name: 'Mega', colors: ['#1d23ff', '#f6e23a'],
  create(host, env) {
    const { W, H } = env;
    const base = bg(host, '#1d23ff');
    const cols = ['#f6e23a', '#3fe6ff', '#c6ff3a', '#f6e23a', '#ffffff'];
    const layer = el('div', 'fill', host);
    let cur = null, n = 0;
    return {
      word(c) {
        n++;
        if (cur) cur.remove();
        const node = el('div', 'w center', layer, {
          fontFamily: 'var(--f-rubik)', fontWeight: 900, color: cols[n % cols.length], lineHeight: 0.9, letterSpacing: '-0.035em',
        }, c.text);
        fit(node, W * 0.94, H * 0.8, H * 0.75);
        gsap.set(node, { xPercent: -50, yPercent: -50 });
        gsap.from(node, { scale: 1.12, duration: 0.16, ease: 'power2.out' });
        cur = node;
      },
      clear() { if (cur) gsap.to(cur, { opacity: 0, duration: 0.3 }); cur = null; },
    };
  },
};

// ---------------------------------------------------------------- Sentence (lime card, blue running line with emoji)
export const sentence = {
  id: 'sentence', name: 'Sentence', colors: ['#c4f23e', '#1f2bff'],
  create(host, env) {
    const { W, H } = env;
    bg(host, '#c4f23e');
    const layer = el('div', 'center', host, {
      width: W * 0.8 + 'px', textAlign: 'center', fontFamily: 'var(--f-rubik)', fontWeight: 800, color: '#1f2bff',
      fontSize: H * 0.075 + 'px', lineHeight: 1.15, letterSpacing: '-0.01em',
    });
    let lineEl = null;
    return {
      line() {
        if (lineEl) { const o = lineEl; gsap.to(o, { y: -H * 0.05, opacity: 0, duration: 0.18, onComplete: () => o.remove() }); }
        lineEl = el('div', null, layer, { position: 'absolute', left: 0, right: 0, top: 0, transform: 'translateY(-50%)' });
      },
      word(c) {
        if (!lineEl) this.line(c);
        if (c.jump) {
          lineEl.textContent = '';
          c.lineWords.slice(0, c.wi).forEach(w => addWord(lineEl, w.text, false));
        }
        addWord(lineEl, c.text, true);
      },
      clear() { if (lineEl) { const o = lineEl; gsap.to(o, { opacity: 0, duration: 0.3, onComplete: () => o.remove() }); lineEl = null; } },
    };
    function addWord(parent, text, anim) {
      const w = el('span', 'w', parent, null, text);
      const e = emojiFor(text);
      if (e) el('span', null, w, { fontSize: '0.8em', marginLeft: '0.12em' }, e);
      parent.appendChild(document.createTextNode(' '));
      if (anim) gsap.from(w, { y: H * 0.03, opacity: 0, duration: 0.16, ease: 'power2.out' });
    }
  },
};

// ---------------------------------------------------------------- Cobalt (blue, white words stacking into lines)
export const cobalt = {
  id: 'cobalt', name: 'Cobalt', colors: ['#1616f0', '#ffffff'],
  create(host, env) {
    const { W, H } = env;
    bg(host, '#1616f0');
    const box = el('div', 'center', host, {
      width: W * 0.86 + 'px', textAlign: 'center', fontFamily: 'var(--f-rubik)', fontWeight: 800, color: '#fff',
      fontSize: H * 0.13 + 'px', lineHeight: 0.98, letterSpacing: '-0.02em',
    });
    let lineEl = null;
    const newLine = () => {
      if (lineEl) { const o = lineEl; gsap.to(o, { opacity: 0, scale: 0.92, duration: 0.15, onComplete: () => o.remove() }); }
      lineEl = el('div', null, box, { position: 'absolute', left: 0, right: 0, top: '50%', transform: 'translateY(-50%)' });
    };
    const add = (text, anim) => {
      const w = el('span', 'w', lineEl, null, text);
      lineEl.appendChild(document.createTextNode(' '));
      if (anim) gsap.from(w, { yPercent: 60, opacity: 0, duration: 0.14, ease: 'power3.out' });
    };
    return {
      line() { newLine(); },
      word(c) {
        if (!lineEl) newLine();
        if (c.jump) { lineEl.textContent = ''; c.lineWords.slice(0, c.wi).forEach(w => add(w.text, false)); }
        add(c.text, true);
        // keep long lines inside the screen
        const r = lineEl.getBoundingClientRect();
        if (r.height > H * 0.8) box.style.fontSize = parseFloat(box.style.fontSize) * 0.85 + 'px';
      },
      clear() { if (lineEl) { const o = lineEl; gsap.to(o, { opacity: 0, duration: 0.3, onComplete: () => o.remove() }); lineEl = null; } box.style.fontSize = H * 0.13 + 'px'; },
    };
  },
};

// ---------------------------------------------------------------- Punch (pink poster, heavy dark text)
export const punch = {
  id: 'punch', name: 'Punch', colors: ['#ff2a8c', '#2b0716'],
  create(host, env) {
    const { W, H } = env;
    bg(host, '#ff2a8c');
    const box = el('div', 'abs', host, {
      left: W * 0.08 + 'px', right: W * 0.08 + 'px', top: '50%', transform: 'translateY(-50%)',
      fontFamily: 'var(--f-inter)', fontWeight: 900, color: '#22060f', fontSize: H * 0.11 + 'px', lineHeight: 1.02,
      letterSpacing: '-0.035em', textAlign: 'left',
    });
    let n = 0;
    return {
      line() { box.textContent = ''; box.style.fontSize = H * 0.11 + 'px'; n = 0; },
      word(c) {
        if (c.jump) { box.textContent = ''; c.lineWords.slice(0, c.wi).forEach(w => { el('span', 'w', box, null, w.text); box.appendChild(document.createTextNode(' ')); }); }
        const w = el('span', 'w', box, null, c.text);
        box.appendChild(document.createTextNode(' '));
        gsap.from(w, { scale: 1.35, opacity: 0, duration: 0.14, ease: 'back.out(3)', transformOrigin: '0% 80%' });
        if (box.getBoundingClientRect().height > H * 0.82) box.style.fontSize = parseFloat(box.style.fontSize) * 0.85 + 'px';
        n++;
      },
      clear() { box.textContent = ''; },
    };
  },
};
