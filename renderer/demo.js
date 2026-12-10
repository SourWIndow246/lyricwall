// Demo lyrics (original lines written for previews) with generated word timings.
const LINES = [
  'when the city lights are fading',
  'I keep dancing on my own',
  'every heartbeat is a promise',
  'that I never said out loud',
  'so turn it up and let it ring',
  'the world is moving, we were young',
  'and I love you like the summer',
  'hold me close until the morning',
];

export function demoLyrics() {
  let t = 0.6;
  const lines = LINES.map((text) => {
    const toks = text.split(' ');
    const words = toks.map((w) => {
      const d = 0.24 + Math.min(0.32, w.length * 0.045);
      const word = { text: w, start: t, end: t + d };
      t += d;
      return word;
    });
    const line = { start: words[0].start, end: t, text, words };
    t += 0.45;
    return line;
  });
  return { lines, total: t + 0.8 };
}

export function startDemo(player, { offset = 0, fixedTime = null } = {}) {
  const { lines, total } = demoLyrics();
  const t0 = performance.now() - offset * 1000;
  player.clock = fixedTime != null ? () => fixedTime : () => ((performance.now() - t0) / 1000) % total;
  player.setTrack({ key: 'demo', title: 'Demo', artist: 'LyricWall', duration: total, art: null, offsetMs: 0 });
  player.setLyrics({ status: 'ok', data: { kind: 'word', lines } });
  return { lines, total };
}
