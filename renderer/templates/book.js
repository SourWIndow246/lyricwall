// Book page: the lyric line is set into a zoomed-in page of serif prose and highlighted as it is sung.
import { gsap, el, rand } from '../lib.js';

// Original filler prose (written for this app).
const PROSE = [
  'The morning came in slowly over the harbour, and the boats knocked softly against the pier.',
  'Nobody on the street seemed to notice how the light had changed since the evening before.',
  'She kept the letters in a tin box under the window, tied with a ribbon gone grey with age.',
  'By noon the market had filled with voices, and the smell of bread drifted across the square.',
  'He walked the long way home, past the station and the shuttered cinema with its faded posters.',
  'There were several roads out of the valley, though only one of them was ever used in winter.',
  'The river ran high that spring, carrying branches and leaves down toward the old stone bridge.',
  'In the attic the clocks had all stopped at different hours, as if each had given up alone.',
  'A dog barked somewhere beyond the fields, and then the night was quiet again for a while.',
  'They talked until the candles burned low and the windows turned pale with the coming dawn.',
  'The train was late, so the passengers stood along the platform watching their breath in the cold.',
  'At the edge of town the houses thinned out into orchards, rows of trees heavy with fruit.',
  'Every summer the small shop by the corner painted its door a slightly different shade of blue.',
  'The wind came off the water in long gusts that rattled the shutters and bent the tall grass.',
  'For a long time nothing was said, and the only sound was the kettle beginning to sing.',
  'Somewhere below, a radio was playing an old song that everyone knew but nobody could name.',
  'The roof leaked in two places, and they set out bowls that rang like bells when it rained.',
  'When the lamps came on along the avenue, the whole city seemed to lean a little closer.',
  'Her handwriting sloped to the right, hurried and uneven, as though the words were running away.',
  'The garden had gone wild, roses climbing over the wall and into the neighbour’s apple tree.',
  'It was possible to see where the path had been, a faint line through the snow toward the hills.',
  'On the far side of the lake a single window stayed lit long after the others had gone dark.',
  'The bells rang the hour, and for a moment everyone in the square looked up at the same time.',
  'He folded the map and put it away, deciding that getting lost was the better part of the trip.',
];

function variant(cfg) {
  return {
    id: cfg.id, name: cfg.name, colors: cfg.colors,
    create(host, env) {
      const { W, H } = env;
      el('div', 'fill', host, { background: cfg.paper });
      const cam = el('div', 'fill', host);
      const fs = H * 0.083;
      const block = el('div', 'abs', cam, {
        left: 0, top: '50%', fontFamily: 'var(--f-lora)', fontWeight: 500, fontSize: fs + 'px', lineHeight: 1.14,
        color: cfg.ink, whiteSpace: 'nowrap', letterSpacing: '-0.005em',
      });
      let lyricSpan = null, marker = null, words = [], pi = Math.floor(rand(0, PROSE.length));
      const prose = () => PROSE[(pi++) % PROSE.length];
      const ROWS = 9, MID = 4;

      function buildPage(line) {
        block.textContent = '';
        words = [];
        for (let r = 0; r < ROWS; r++) {
          const row = el('div', null, block, { fontStyle: r === 0 ? 'italic' : 'normal' });
          if (r !== MID) { row.textContent = prose() + ' ' + prose(); continue; }
          const p = prose();
          const cut = p.lastIndexOf(' ', Math.floor(p.length * rand(0.45, 0.75)));
          el('span', null, row, null, p.slice(0, cut) + '. ');
          lyricSpan = el('span', null, row, {
            position: 'relative', fontFamily: 'var(--f-inter)', fontWeight: 800, fontSize: '0.86em', color: cfg.lyric,
            letterSpacing: '-0.01em', fontStyle: 'normal',
          });
          marker = el('span', 'abs', lyricSpan, {
            left: '-0.12em', top: '0.08em', height: '1.02em', width: '0px', background: cfg.mark, borderRadius: '0.12em',
            zIndex: 0, transform: 'skewX(-6deg)',
          });
          line.words.forEach((w, k) => {
            const s = el('span', null, lyricSpan, { position: 'relative', zIndex: 1 }, w.text);
            words.push(s);
            if (k < line.words.length - 1) lyricSpan.appendChild(document.createTextNode(' '));
          });
          el('span', null, row, null, ' ' + prose());
        }
        // place the lyric about a third of the way in, keep its end on screen
        const lr = lyricSpan.getBoundingClientRect(), br = block.getBoundingClientRect();
        const lyricLeft = lr.left - br.left;
        let target = W * 0.27;
        if (target + lr.width > W * 0.93) target = Math.max(W * 0.05, W * 0.93 - lr.width);
        gsap.set(block, { x: target - lyricLeft, yPercent: -50, y: -fs * 0.0 });
      }

      function markTo(k, dur) {
        if (!lyricSpan || !words[k]) return;
        const lr = lyricSpan.getBoundingClientRect();
        const wr = words[k].getBoundingClientRect();
        const s = cam._s || 1;
        gsap.to(marker, { width: (wr.right - lr.left) / s + fs * 0.12 + 'px', duration: Math.min(0.22, Math.max(0.08, dur * 0.6)), ease: 'power2.out' });
      }

      // gentle camera drift
      gsap.to(cam, { x: -W * 0.02, y: -H * 0.01, rotation: -0.6, duration: 9, ease: 'sine.inOut', yoyo: true, repeat: -1 });

      return {
        line(c) {
          const first = !lyricSpan;
          if (first || c.jump) { buildPage(c.line); return; }
          gsap.timeline()
            .to(block, { y: -H * 0.16, filter: 'blur(14px)', opacity: 0.4, duration: 0.14, ease: 'power2.in' })
            .add(() => buildPage(c.line))
            .fromTo(block, { y: H * 0.16, filter: 'blur(14px)', opacity: 0.4 }, { y: 0, filter: 'blur(0px)', opacity: 1, duration: 0.2, ease: 'power3.out', clearProps: 'filter' });
        },
        word(c) {
          if (!lyricSpan) buildPage(c.line);
          // wait for page swap to land before measuring
          const go = () => markTo(c.wi, c.dur);
          if (gsap.isTweening(block)) setTimeout(go, 160); else go();
        },
        clear() { if (marker) gsap.to(marker, { width: 0, duration: 0.3 }); },
      };
    },
  };
}

export const book = variant({ id: 'book', name: 'Book', paper: 'linear-gradient(180deg,#f2f3f7,#e3e6ee)', ink: '#27314c', lyric: '#151a2c', mark: '#e3f43a', colors: ['#e3f43a', '#ffffff'] });
export const ink = variant({ id: 'ink', name: 'Ink', paper: 'linear-gradient(180deg,#f4f4f2,#e8e9ee)', ink: '#2a3fd6', lyric: '#1d2ee0', mark: '#d9f53a', colors: ['#2a3fd6', '#d9f53a'] });
export const redline = variant({ id: 'redline', name: 'Redline', paper: 'linear-gradient(180deg,#f6f5f3,#e9e7e4)', ink: '#3b3a3d', lyric: '#121212', mark: '#ff6a5c', colors: ['#ff6a5c', '#ffffff'] });
