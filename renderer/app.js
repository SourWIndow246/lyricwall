import { Player } from './engine.js';
import { Audio } from './audio.js';
import { startDemo } from './demo.js';

// Never let GSAP slow time down after a hitch: lyrics must stay locked to the music clock.
window.gsap.ticker.lagSmoothing(0);

const q = new URLSearchParams(location.search);
const root = document.getElementById('root');
const player = new Player(root, { leadMs: 60 });
window.player = player;

if (q.has('demo')) {
  player.opts.showStatus = false;
  player.setTemplate(q.get('template') || 'rough');
  if (q.has('glow')) player.setGlow({ enabled: q.get('glow') !== '0' });
  startDemo(player, { fixedTime: q.has('t') ? parseFloat(q.get('t')) : null });
} else {
  const lw = window.lw;
  lw.on('config', cfg => {
    player.opts.leadMs = cfg.leadMs ?? 60;
    player.setGlow(cfg.glow);
    player.setTemplate(cfg.template);
  });
  lw.on('track', t => player.setTrack(t));
  lw.on('timeline', tl => player.setTimeline(tl));
  lw.on('lyrics', l => player.setLyrics(l));
  lw.on('visible', v => root.classList.toggle('hidden', !v));
  lw.on('toast', t => player.toast(t));
  const audio = new Audio();
  audio.start().then(ok => { if (ok) player.audio = audio; lw.log('audio', ok ? 'on' : 'off'); });
  window.addEventListener('error', e => lw.log('error', e.message, e.filename, e.lineno));
  window.addEventListener('unhandledrejection', e => lw.log('rejection', e.reason && e.reason.stack || e.reason));
}
