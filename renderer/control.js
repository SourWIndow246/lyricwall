import { Player } from './engine.js';
import { startDemo } from './demo.js';

window.gsap.ticker.lagSmoothing(0);
const lw = window.lw;
const $ = (id) => document.getElementById(id);
let state = await lw.getState();
let selDisplay = state.displays.find(d => d.primary)?.id || state.displays[0]?.id;

function seg(el, options, value, onPick) {
  el.textContent = '';
  for (const [v, label] of options) {
    const b = document.createElement('button');
    b.textContent = label;
    if (String(v) === String(value)) b.className = 'on';
    b.onclick = () => onPick(v);
    el.appendChild(b);
  }
}

async function patch(p) { state.config = await lw.setConfig(p); renderSettings(); }

function renderNow() {
  const t = state.track;
  const now = $('now');
  now.textContent = '';
  if (t?.art) { const i = document.createElement('img'); i.src = t.art; now.appendChild(i); } else { const d = document.createElement('div'); d.className = 'ph'; now.appendChild(d); }
  const info = document.createElement('div');
  const b = document.createElement('b'); b.textContent = t ? t.title : 'Nothing playing';
  const s = document.createElement('span');
  const l = state.lyrics;
  const ls = !t ? 'Play something in Spotify, a browser or any media app' : l?.status === 'ok' ? `${t.artist} · ${l.data.kind === 'word' ? 'word-synced' : l.data.kind === 'line' ? 'line-synced' : 'unsynced'} lyrics` : l?.status === 'loading' ? `${t.artist} · finding lyrics…` : `${t.artist} · no synced lyrics`;
  s.textContent = ls;
  info.append(b, s);
  now.appendChild(info);
  $('off').textContent = `${t?.offsetMs || 0} ms`;
}

function renderTabs() {
  const tabs = $('tabs');
  tabs.textContent = '';
  state.displays.forEach((d, i) => {
    const b = document.createElement('button');
    b.className = 'tab' + (d.id === selDisplay ? ' on' : '');
    const name = state.templates.find(t => t.id === d.template)?.name || d.template;
    b.textContent = `Display ${i + 1}${d.primary ? ' (main)' : ''} · ${name}`;
    b.onclick = () => { selDisplay = d.id; renderTabs(); markSelected(); };
    tabs.appendChild(b);
  });
  $('count').textContent = `${state.templates.length} styles`;
}

const cards = new Map();
function renderGrid() {
  const grid = $('grid');
  state.templates.forEach((t, i) => {
    const card = document.createElement('div');
    card.className = 'card';
    const pv = document.createElement('div'); pv.className = 'pv';
    const lbl = document.createElement('div'); lbl.className = 'lbl'; lbl.textContent = t.name;
    const fav = document.createElement('button'); fav.className = 'fav'; fav.textContent = '★'; fav.title = 'Favourite (used when cycling)';
    fav.onclick = (e) => {
      e.stopPropagation();
      const f = new Set(state.config.favorites);
      f.has(t.id) ? f.delete(t.id) : f.add(t.id);
      patch({ favorites: [...f] });
    };
    card.append(pv, lbl, fav);
    card.onclick = async () => { state.displays = await lw.setTemplate(selDisplay, t.id); renderTabs(); markSelected(); };
    grid.appendChild(card);
    cards.set(t.id, { card, fav, pv, player: null, i });
  });
  // only animate the previews that are on screen
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      const id = [...cards].find(([, c]) => c.card === en.target)?.[0];
      const c = cards.get(id);
      if (en.isIntersecting && !c.player) {
        c.player = new Player(c.pv, { showStatus: false });
        c.player.setTemplate(id);
        startDemo(c.player, { offset: c.i * 1.3 });
      } else if (!en.isIntersecting && c.player) {
        c.player.destroy(); c.pv.textContent = ''; c.pv.className = 'pv'; c.player = null;
      }
    }
  }, { rootMargin: '100px' });
  for (const c of cards.values()) io.observe(c.card);
  markSelected();
}
function markSelected() {
  const d = state.displays.find(x => x.id === selDisplay);
  for (const [id, c] of cards) {
    c.card.classList.toggle('sel', d && d.template === id);
    c.fav.classList.toggle('on', state.config.favorites.includes(id));
  }
}

const GLOW = [['brightness', 'Brightness'], ['width', 'Width'], ['speed', 'Speed'], ['blur', 'Blurriness'], ['balance', 'Colour balance'], ['particles', 'Particles']];
function renderSettings() {
  const c = state.config;
  seg($('mode'), [['wallpaper', 'Wallpaper'], ['window', 'Window']], c.mode, v => patch({ mode: v }));
  seg($('cycle'), [['off', 'Off'], ['song', 'Song'], ['30', '30 s'], ['60', '1 min']], c.cycle, v => patch({ cycle: v }));
  seg($('pref'), [['auto', 'Word'], ['line', 'Line']], c.lyricPref, v => patch({ lyricPref: v }));
  $('hidePaused').checked = c.hideWhenPaused;
  $('glowOn').checked = c.glow.enabled;
  $('lead').value = c.leadMs; $('leadv').textContent = c.leadMs + 'ms';
  const gs = $('glowSliders');
  if (!gs.children.length) {
    for (const [k, label] of GLOW) {
      const row = document.createElement('div'); row.className = 'row';
      row.innerHTML = `<label>${label}</label><input type="range" min="0" max="100" data-k="${k}"><span class="val"></span>`;
      const input = row.querySelector('input');
      input.oninput = () => { row.querySelector('.val').textContent = input.value + '%'; };
      input.onchange = () => patch({ glow: { [k]: input.value / 100 } });
      gs.appendChild(row);
    }
  }
  for (const input of gs.querySelectorAll('input')) {
    input.value = Math.round(c.glow[input.dataset.k] * 100);
    input.nextElementSibling.textContent = input.value + '%';
  }
  markSelected();
}

$('hidePaused').onchange = (e) => patch({ hideWhenPaused: e.target.checked });
$('glowOn').onchange = (e) => patch({ glow: { enabled: e.target.checked } });
$('lead').oninput = (e) => { $('leadv').textContent = e.target.value + 'ms'; };
$('lead').onchange = (e) => patch({ leadMs: Number(e.target.value) });
$('early').onclick = async () => { state.track = await lw.nudgeOffset(-100); renderNow(); };
$('late').onclick = async () => { state.track = await lw.nudgeOffset(100); renderNow(); };
$('reload').onclick = () => lw.reloadLyrics();

lw.on('track', t => { state.track = t; renderNow(); });
lw.on('lyrics', l => { state.lyrics = l; renderNow(); });
lw.on('displays', d => { state.displays = d; renderTabs(); markSelected(); });

renderNow();
renderTabs();
renderGrid();
renderSettings();
