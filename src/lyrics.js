// Lyrics lookup (LRCLIB) + parsing into a common word-timed format.
// Output shape:
//   { kind: 'word'|'line'|'plain'|'none', source, lines: [{ start, end, text, words: [{ text, start, end }] }] }
// All times are seconds.

const fs = require('fs');
const path = require('path');
const YAML = require('yaml');

const UA = 'LyricWall/0.1 (personal desktop lyrics app)';
const BASE = 'https://lrclib.net/api';

let cacheDir = null;
let fetchImpl = (...a) => fetch(...a);
function setFetch(f) { fetchImpl = f; }
function setCacheDir(dir) {
  cacheDir = dir;
  fs.mkdirSync(dir, { recursive: true });
}

function cacheFile(key) {
  const safe = key.toLowerCase().replace(/[^a-z0-9ऀ-ॿ]+/gi, '_').slice(0, 150);
  return path.join(cacheDir, safe + '.json');
}

async function fetchJson(url, timeoutMs = 45000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { headers: { 'User-Agent': UA, 'Lrclib-Client': UA }, signal: ctl.signal });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// ---------- title cleanup (YouTube, browsers) ----------
const JUNK = /\s*[([{【](?:[^)\]}】]*?)(official|video|audio|lyric|lyrics|visualizer|visualiser|music video|mv|hd|hq|4k|remaster(?:ed)?|live|full song|explicit|clean|from\s|prod\.?)[^)\]}】]*[)\]}】]/gi;
function cleanTitle(t) {
  return (t || '')
    .replace(JUNK, '')
    .replace(/\s*\|.*$/, '')
    .replace(/\s*(?:ft\.?|feat\.?|featuring)\s.*$/i, '')
    .replace(/\s*-\s*(?:official|lyrics?|audio|video).*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}
function cleanArtist(a) {
  return (a || '')
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/VEVO$/i, '')
    .replace(/\s*(?:official)$/i, '')
    .trim();
}
function candidates(track) {
  const out = [];
  const title = cleanTitle(track.title);
  const artist = cleanArtist(track.artist);
  const firstArtist = artist.split(/,|&| x | and |\//i)[0].trim();
  out.push({ title, artist });
  if (firstArtist && firstArtist !== artist) out.push({ title, artist: firstArtist });
  const m = title.match(/^(.+?)\s+[-–—]\s+(.+)$/); // "Artist - Song"
  if (m) {
    out.push({ title: cleanTitle(m[2]), artist: m[1].trim() });
    out.push({ title: cleanTitle(m[1]), artist: m[2].trim() });
  }
  return out;
}

// ---------- parsing ----------
function parseLyricsfile(text) {
  let doc;
  try { doc = YAML.parse(text); } catch { return null; }
  if (!doc || !Array.isArray(doc.lines) || !doc.lines.length) return null;
  const lines = [];
  for (const l of doc.lines) {
    const start = (l.start_ms ?? 0) / 1000;
    const end = (l.end_ms ?? (l.start_ms + 3000)) / 1000;
    let words = [];
    if (Array.isArray(l.words) && l.words.length) {
      words = l.words.map((w, i, arr) => {
        const ws = (w.start_ms ?? l.start_ms) / 1000;
        const we = w.end_ms != null ? w.end_ms / 1000 : (i + 1 < arr.length ? (arr[i + 1].start_ms ?? l.end_ms) / 1000 : end);
        return { text: String(w.text ?? '').trim(), start: ws, end: Math.max(we, ws + 0.05) };
      }).filter(w => w.text);
    }
    const textLine = String(l.text ?? words.map(w => w.text).join(' ')).trim();
    if (!words.length) words = estimateWords(textLine, start, end);
    if (!textLine && !words.length) continue;
    lines.push({ start, end, text: textLine, words });
  }
  return lines.length ? lines : null;
}

const TS = /\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]/g;
function tsToSec(m, s) { return parseInt(m, 10) * 60 + parseFloat(String(s).replace(':', '.')); }

function parseLrc(text) {
  const raw = [];
  let enhanced = false;
  for (const line of text.split(/\r?\n/)) {
    const stamps = [...line.matchAll(TS)];
    if (!stamps.length) continue;
    const body = line.replace(TS, '').trim();
    for (const st of stamps) raw.push({ start: tsToSec(st[1], st[2]), body });
    if (/<\d{1,3}:\d{1,2}[.:]\d{1,3}>/.test(body)) enhanced = true;
  }
  raw.sort((a, b) => a.start - b.start);
  const lines = [];
  for (let i = 0; i < raw.length; i++) {
    const r = raw[i];
    const next = raw[i + 1] ? raw[i + 1].start : r.start + 6;
    let words;
    let textLine = r.body;
    if (enhanced && /</.test(r.body)) {
      // Enhanced LRC: <mm:ss.xx>word <mm:ss.xx>word
      words = [];
      const re = /<(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)>([^<]*)/g;
      let m;
      while ((m = re.exec(r.body))) {
        const t = m[3].trim();
        if (t) words.push({ text: t, start: tsToSec(m[1], m[2]), end: 0 });
      }
      words.forEach((w, k) => { w.end = words[k + 1] ? words[k + 1].start : Math.min(next, w.start + 1.2); });
      textLine = words.map(w => w.text).join(' ');
    }
    if (!textLine) continue; // blank line = instrumental gap
    const span = next - r.start;
    const nWords = textLine.split(/\s+/).length;
    const singEnd = r.start + Math.min(span * 0.92, Math.max(1.2, nWords * 0.75));
    if (!words || !words.length) words = estimateWords(textLine, r.start, singEnd);
    lines.push({ start: r.start, end: Math.max(singEnd, words[words.length - 1].end), text: textLine, words });
  }
  return lines.length ? lines : null;
}

// Spread a line's words over [start, end], weighted by rough syllable count.
function estimateWords(text, start, end) {
  const toks = text.split(/\s+/).filter(Boolean);
  if (!toks.length) return [];
  const weight = t => {
    const letters = t.replace(/[^\p{L}\p{N}]/gu, '');
    const vowels = (letters.match(/[aeiouyáéíóúàèìòùäëïöüâêîôû]/gi) || []).length;
    const syl = Math.max(1, vowels || Math.ceil(letters.length / 3));
    return 0.6 + syl + (/[,.!?;:]$/.test(t) ? 0.5 : 0);
  };
  const ws = toks.map(weight);
  const total = ws.reduce((a, b) => a + b, 0);
  const span = Math.max(0.3, end - start);
  let acc = start;
  return toks.map((t, i) => {
    const d = (ws[i] / total) * span;
    const w = { text: t, start: acc, end: acc + d };
    acc += d;
    return w;
  });
}

function parsePlain(text) {
  const ls = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  return ls.map(t => ({ start: 0, end: 0, text: t, words: t.split(/\s+/).map(w => ({ text: w, start: 0, end: 0 })) }));
}

function build(rec, pref) {
  if (!rec) return null;
  if (rec.instrumental) return { kind: 'none', source: 'lrclib', instrumental: true, lines: [] };
  const wordLines = rec.lyricsfile ? parseLyricsfile(rec.lyricsfile) : null;
  const lineLines = rec.syncedLyrics ? parseLrc(rec.syncedLyrics) : null;
  const hasRealWords = wordLines && wordLines.some(l => l.words.length > 1);
  let pick;
  if (pref === 'line' && lineLines) pick = { kind: 'line', lines: lineLines };
  else if (hasRealWords) pick = { kind: 'word', lines: wordLines };
  else if (lineLines) pick = { kind: 'line', lines: lineLines };
  else if (rec.plainLyrics) pick = { kind: 'plain', lines: parsePlain(rec.plainLyrics) };
  if (!pick) return null;
  return {
    ...pick,
    source: 'lrclib',
    id: rec.id,
    alt: !!(hasRealWords && lineLines),
    meta: { track: rec.trackName, artist: rec.artistName, duration: rec.duration },
  };
}

function score(rec, track) {
  let s = 0;
  if (rec.lyricsfile) s += 4;
  if (rec.syncedLyrics) s += 6;
  if (rec.plainLyrics) s += 1;
  if (track.duration > 1 && rec.duration) {
    const d = Math.abs(rec.duration - track.duration);
    s += d < 2 ? 5 : d < 5 ? 3 : d < 12 ? 0 : -6;
  }
  return s;
}

async function lookupRecord(track, log, errs = { n: 0 }) {
  const dur = track.duration > 1 ? Math.round(track.duration) : null;
  for (const c of candidates(track)) {
    if (!c.title) continue;
    const q = new URLSearchParams({ track_name: c.title, artist_name: c.artist || '' });
    if (track.album) q.set('album_name', track.album);
    if (dur) q.set('duration', String(dur));
    for (const ep of ['get-cached', 'get']) {
      try {
        const r = await fetchJson(`${BASE}/${ep}?${q}`, ep === 'get-cached' ? 15000 : 45000);
        if (r && (r.syncedLyrics || r.lyricsfile)) return r;
      } catch (e) { errs.n++; log && log(`lrclib ${ep} failed: ${e.message}`); }
    }
  }
  // fuzzy search
  for (const c of candidates(track)) {
    if (!c.title) continue;
    const q = new URLSearchParams({ track_name: c.title });
    if (c.artist) q.set('artist_name', c.artist);
    try {
      const list = await fetchJson(`${BASE}/search?${q}`, 45000);
      if (Array.isArray(list) && list.length) {
        list.sort((a, b) => score(b, track) - score(a, track));
        if (score(list[0], track) > 0) return list[0];
      }
    } catch (e) { errs.n++; log && log(`lrclib search failed: ${e.message}`); }
  }
  try {
    const list = await fetchJson(`${BASE}/search?q=${encodeURIComponent(cleanTitle(track.title) + ' ' + cleanArtist(track.artist))}`, 45000);
    if (Array.isArray(list) && list.length) {
      list.sort((a, b) => score(b, track) - score(a, track));
      if (score(list[0], track) > 0) return list[0];
    }
  } catch (e) { errs.n++; log && log(`lrclib q-search failed: ${e.message}`); }
  return null;
}

async function getLyrics(track, pref = 'auto', log) {
  const key = `${cleanArtist(track.artist)}|${cleanTitle(track.title)}|${Math.round(track.duration || 0)}`;
  let rec = null;
  const file = cacheDir ? cacheFile(key) : null;
  if (file && fs.existsSync(file)) {
    try { rec = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { rec = null; }
  }
  if (!rec || (rec.notFound && Date.now() - rec.at > 6 * 3600e3)) {
    // fetch (or retry a miss after a few hours); only cache a miss when the network actually answered
    const errs = { n: 0 };
    rec = await lookupRecord(track, log, errs);
    if (file && (rec || errs.n === 0)) fs.writeFileSync(file, JSON.stringify(rec || { notFound: true, at: Date.now() }));
    if (!rec && errs.n) throw new Error('lyrics service unreachable');
  }
  if (!rec || rec.notFound) return { kind: 'none', source: 'lrclib', lines: [] };
  return build(rec, pref) || { kind: 'none', source: 'lrclib', lines: [] };
}

module.exports = { setFetch, setCacheDir, getLyrics, parseLrc, parseLyricsfile, estimateWords, cleanTitle, cleanArtist };
