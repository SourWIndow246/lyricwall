// Chat: lyrics are typed into a message box, then sent as bubbles that alternate sides.
// Inline: the line builds left-to-right with a serif lead word and a sliding highlight box.
import { gsap, el, svg, isComplex } from '../lib.js';

function sendIcon(parent, size, color) {
  const s = svg('svg', { width: size, height: size, viewBox: '0 0 24 24', style: 'display:block' }, parent);
  svg('circle', { cx: 12, cy: 12, r: 12, fill: color }, s);
  svg('path', { d: 'M12 17V7M7.5 11.5 12 7l4.5 4.5', stroke: '#fff', 'stroke-width': 2.4, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, s);
  return s;
}

export const chat = {
  id: 'chat', name: 'Chat', colors: ['#ff3b30', '#2f7bff'],
  create(host, env) {
    const { W, H } = env;
    el('div', 'fill', host, { background: '#f4f4f6' });
    const colW = Math.min(W * 0.62, H * 1.15);
    const col = el('div', 'abs', host, { left: (W - colW) / 2 + 'px', width: colW + 'px', top: 0, bottom: 0 });
    el('div', 'abs', col, { left: 0, right: 0, top: H * 0.07 + 'px', textAlign: 'center', font: `600 ${H * 0.018}px var(--f-inter)`, color: '#8e8e93' }, 'Now Playing');
    const list = el('div', 'abs', col, { left: 0, right: 0, bottom: H * 0.29 + 'px', display: 'flex', flexDirection: 'column', gap: H * 0.022 + 'px' });
    const bar = el('div', 'abs', col, {
      left: 0, right: 0, bottom: H * 0.17 + 'px', height: H * 0.085 + 'px', display: 'flex', alignItems: 'center',
      padding: `0 ${H * 0.012}px 0 ${H * 0.03}px`, gap: H * 0.02 + 'px',
    });
    const input = el('div', null, bar, {
      flex: 1, font: `600 ${H * 0.045}px var(--f-inter)`, color: '#111', whiteSpace: 'nowrap', overflow: 'hidden', letterSpacing: '-0.01em',
    });
    const caret = el('span', null, null, { display: 'inline-block', width: H * 0.004 + 'px', height: '1em', background: '#2f7bff', verticalAlign: '-0.12em', marginLeft: '0.04em' });
    gsap.to(caret, { opacity: 0, duration: 0.5, repeat: -1, yoyo: true, ease: 'steps(1)' });
    const send = el('div', null, bar, { width: H * 0.06 + 'px', height: H * 0.06 + 'px', flex: 'none' });
    sendIcon(send, H * 0.06, '#2f7bff');
    el('div', 'abs', col, { left: '20%', right: '20%', bottom: H * 0.05 + 'px', height: H * 0.006 + 'px', borderRadius: '9px', background: '#d1d1d6' });
    let typed = [], side = 0;

    function bubble(text) {
      if (!text.trim()) return;
      const right = side++ % 2 === 0;
      const b = el('div', null, list, {
        alignSelf: right ? 'flex-end' : 'flex-start', background: right ? '#ff3b30' : '#e5e5ea', color: right ? '#fff' : '#111',
        font: `700 ${H * 0.042}px var(--f-inter)`, padding: `${H * 0.014}px ${H * 0.03}px`, borderRadius: H * 0.04 + 'px',
        maxWidth: '75%', whiteSpace: 'nowrap', letterSpacing: '-0.01em',
      }, text);
      gsap.from(b, { y: H * 0.12, scale: 0.6, opacity: 0, transformOrigin: right ? '100% 100%' : '0% 100%', duration: 0.28, ease: 'back.out(1.6)' });
      gsap.from(send, { scale: 0.8, duration: 0.25, ease: 'back.out(3)' });
      while (list.children.length > 4) list.firstElementChild.remove();
      [...list.children].forEach((n, i, arr) => gsap.to(n, { opacity: 1 - (arr.length - 1 - i) * 0.18, duration: 0.2 }));
    }
    function renderInput(animLast) {
      input.textContent = '';
      typed.forEach((t, k) => {
        const s = el('span', 'w', input, null, t + (k < typed.length - 1 ? ' ' : ''));
        if (animLast && k === typed.length - 1) gsap.from(s, { opacity: 0, x: -H * 0.01, duration: 0.12 });
      });
      input.appendChild(caret);
    }
    function flush() { if (typed.length) { bubble(typed.join(' ')); typed = []; renderInput(); } }

    renderInput();
    return {
      line(c) { if (!c.jump) flush(); else { typed = []; renderInput(); } },
      word(c) {
        if (c.jump) typed = c.lineWords.slice(Math.max(0, c.wi - (c.wi % 3)), c.wi).map(w => w.text);
        // send in short chunks so the conversation keeps moving
        if (typed.length >= 3 || (typed.length >= 2 && /[,.!?]$/.test(typed[typed.length - 1]))) flush();
        typed.push(c.text);
        renderInput(true);
      },
      gap() { flush(); },
      clear() { typed = []; renderInput(); },
    };
  },
};

function inlineVariant({ id: tid, name, bgc, ink, boxc, arrow, colors }) {
  return {
    id: tid, name, colors,
    create(host, env) {
      const { W, H } = env;
      el('div', 'fill', host, { background: bgc });
      const row = el('div', 'center', host, { whiteSpace: 'nowrap', display: 'flex', alignItems: 'baseline', gap: '0' });
      const box = el('div', 'abs', host, { background: boxc, borderRadius: H * 0.008 + 'px', opacity: 0, zIndex: 0 });
      row.style.zIndex = 1;
      let spans = [], btn = null;
      function build(line, upto) {
        row.textContent = ''; spans = [];
        line.words.forEach((w, k) => {
          const lead = k === 0 && !isComplex(w.text);
          const s = el('span', 'w', row, {
            font: lead ? `italic 400 ${H * 0.1}px var(--f-dmserif)` : `600 ${H * 0.046}px var(--f-inter)`,
            color: ink, letterSpacing: lead ? '-0.02em' : '-0.01em', padding: `0 ${H * 0.006}px`, opacity: k <= upto ? 1 : 0,
            marginRight: lead ? H * 0.006 + 'px' : 0,
          }, w.text);
          spans.push(s);
        });
        btn = el('span', null, row, { marginLeft: H * 0.016 + 'px', alignSelf: 'center', opacity: 0 });
        sendIcon(btn, H * 0.045, arrow);
        // shrink long lines to fit
        const r = row.getBoundingClientRect();
        if (r.width > W * 0.9) row.style.transform = `translate(-50%,-50%) scale(${(W * 0.9) / r.width})`;
        else row.style.transform = 'translate(-50%,-50%)';
      }
      function moveBox(k, dur) {
        const s = spans[k]; if (!s) return;
        const r = s.getBoundingClientRect(), hr = host.getBoundingClientRect();
        if (k === 0 && /dmserif/.test(s.style.font)) { gsap.to(box, { opacity: 0, duration: 0.1 }); return; }
        gsap.to(box, { left: r.left - hr.left, top: r.top - hr.top + r.height * 0.05, width: r.width, height: r.height * 0.95, opacity: 1, duration: Math.min(0.16, dur * 0.5), ease: 'power2.out' });
      }
      return {
        line(c) { build(c.line, c.jump ? c.wi - 1 : -1); },
        word(c) {
          if (!spans.length) build(c.line, c.wi - 1);
          const s = spans[c.wi];
          if (s) gsap.fromTo(s, { opacity: 0, y: H * 0.015, filter: 'blur(6px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.16, ease: 'power2.out', clearProps: 'filter' });
          moveBox(c.wi, c.dur);
          if (c.isLineEnd && btn) gsap.to(btn, { opacity: 1, duration: 0.2, delay: 0.1 });
        },
        clear() { row.textContent = ''; spans = []; gsap.to(box, { opacity: 0, duration: 0.2 }); },
      };
    },
  };
}
export const inline = inlineVariant({ id: 'inline', name: 'Inline', bgc: '#fbfbfb', ink: '#151515', boxc: '#cfe9d4', arrow: '#2f7bff', colors: ['#2f7bff', '#cfe9d4'] });
export const inlineDark = inlineVariant({ id: 'inline-dark', name: 'Inline Dark', bgc: '#050505', ink: '#f4f4f4', boxc: '#3f7d5a', arrow: '#2f7bff', colors: ['#2f7bff', '#3f7d5a'] });
