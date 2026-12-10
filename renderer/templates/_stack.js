// Word stack: slot 0 is the word being sung, slots 1..n hold the previous words.
// Each slot has its own typography; when a word arrives, every slot cross-fades to its new text
// (old text slides out, new text slides in), which reads as the words travelling up the stack.
import { gsap, el, isComplex } from '../lib.js';

export function makeStack(host, env, cfg) {
  const layer = el('div', 'fill', host);
  const slots = cfg.slots.map(() => null);
  const hist = [];
  const H = env.H, W = env.W;

  function style(node, s, text) {
    Object.assign(node.style, {
      position: 'absolute', left: (s.x ?? 0.5) * W + 'px', top: s.y * H + 'px', whiteSpace: 'pre',
      fontFamily: s.font, fontWeight: s.weight || 400, color: s.color, lineHeight: s.lh || 1,
      letterSpacing: s.track || 'normal', textTransform: s.upper ? 'uppercase' : 'none',
      fontVariationSettings: s.fvs || 'normal', textShadow: s.shadow || 'none',
      fontStyle: s.italic && !isComplex(text) ? 'italic' : 'normal', opacity: s.opacity ?? 1,
      ...(s.css || {}),
    });
    node.style.fontSize = s.size * H + 'px';
    if (s.box) Object.assign(node.style, { background: s.box, padding: '0.02em 0.16em 0.06em', borderRadius: s.radius || '0.06em' });
  }

  function make(k, text, c) {
    const s = typeof cfg.slots[k] === 'function' ? cfg.slots[k](c, text) : cfg.slots[k];
    const node = el('div', 'w', layer);
    const inner = el('span', null, node, null, text);
    style(node, s, text);
    const skew = s.skew && !isComplex(text) ? s.skew : 0;
    if (s.icon && c && c.emojiFor) {
      const e = c.emojiFor(text);
      if (e) {
        const ic = el('span', null, null, { fontSize: '0.55em', margin: s.icon === 'left' ? '0 0.18em 0 0' : '0 0 0 0.16em', verticalAlign: '0.18em', fontStyle: 'normal', display: 'inline-block' }, e);
        if (s.icon === 'left') node.insertBefore(ic, inner); else node.appendChild(ic);
      }
    }
    const maxW = (s.maxW ?? 0.92) * W;
    const r = node.getBoundingClientRect();
    if (r.width > maxW) node.style.fontSize = (parseFloat(node.style.fontSize) * maxW / r.width) + 'px';
    gsap.set(node, { xPercent: s.anchor === 'left' ? 0 : -50, yPercent: -50, skewX: skew, rotation: s.rot || 0, transformOrigin: '50% 60%' });
    node._slot = k;
    return node;
  }

  function push(c) {
    const text = c.text;
    hist.unshift(text);
    hist.length = Math.min(hist.length, cfg.slots.length);
    const dy = (cfg.shiftY ?? -0.06) * H;
    for (let k = cfg.slots.length - 1; k >= 0; k--) {
      const old = slots[k];
      if (old) {
        if (k === 0 && cfg.exitCurrent) cfg.exitCurrent(old, c);
        else gsap.to(old, { y: `+=${dy}`, opacity: 0, duration: cfg.outDur ?? 0.16, ease: 'power2.in', onComplete: () => old.remove() });
      }
      const t = hist[k];
      if (t == null) { slots[k] = null; continue; }
      const node = make(k, t, c);
      slots[k] = node;
      if (k === 0) {
        (cfg.enter || defaultEnter)(node, c, env);
      } else {
        gsap.from(node, { y: -dy * 0.9, opacity: 0, duration: cfg.inDur ?? 0.22, ease: 'power3.out' });
      }
    }
  }

  function clear(fade = true) {
    hist.length = 0;
    slots.forEach((n, k) => {
      if (!n) return;
      if (fade) gsap.to(n, { opacity: 0, duration: 0.35, onComplete: () => n.remove() }); else n.remove();
      slots[k] = null;
    });
  }

  return { layer, push, clear, slots, hist };
}

export function defaultEnter(node) {
  gsap.from(node, { scale: 1.3, opacity: 0, filter: 'blur(14px)', duration: 0.22, ease: 'power3.out', clearProps: 'filter' });
}
