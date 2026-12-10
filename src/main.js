const { app, BrowserWindow, screen, ipcMain, Tray, Menu, globalShortcut, nativeImage, session, desktopCapturer } = require('electron');
const path = require('path');
const fs = require('fs');
const { SMTCMonitor } = require('@coooookies/windows-smtc-monitor');
const lyricsLib = require('./lyrics');
const wallpaper = require('./wallpaper');

const ROOT = path.join(__dirname, '..');
const TEMPLATES = JSON.parse(fs.readFileSync(path.join(ROOT, 'renderer', 'templates', 'list.json'), 'utf8'));
const TEMPLATE_IDS = TEMPLATES.map(t => t.id);

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }

app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const DEBUG = process.argv.includes('--debug');
const log = (...a) => { if (DEBUG) console.log('[lyricwall]', ...a); };

// ---------------- config ----------------
const DEFAULTS = {
  mode: 'wallpaper',            // 'wallpaper' (behind icons) | 'window' (borderless fullscreen windows)
  hideWhenPaused: true,
  cycle: 'off',                 // 'off' | 'song' | '30' | '60' (seconds)
  favorites: [],                // template ids used for cycling (empty = all)
  lyricPref: 'auto',            // 'auto' (word sync if available) | 'line'
  leadMs: 60,                   // show words slightly early so the motion lands on the beat
  glow: { enabled: false, brightness: 0.55, width: 0.45, speed: 0.35, blur: 0.6, balance: 0.65, particles: 0 },
  displays: {},                 // { [displayId]: { template } }
  songOffsets: {},              // { [trackKey]: ms } positive = lyrics later
};
let configPath;
let config;
function loadConfig() {
  configPath = path.join(app.getPath('userData'), 'config.json');
  try { config = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(configPath, 'utf8')) }; } catch { config = { ...DEFAULTS }; }
  config.glow = { ...DEFAULTS.glow, ...(config.glow || {}) };
}
let saveTimer = null;
function saveConfig() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => fs.writeFileSync(configPath, JSON.stringify(config, null, 2)), 300);
}

// ---------------- media state ----------------
let track = null;      // { key, appId, title, artist, album, duration, art }
let timeline = null;   // { position, at, playing }
let lyrics = { key: null, status: 'idle', data: null };
let lastPlayingAt = 0;

function mime(buf) {
  if (!buf || buf.length < 4) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50) return 'image/png';
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg';
  if (buf[0] === 0x42 && buf[1] === 0x4d) return 'image/bmp';
  if (buf[0] === 0x52 && buf[1] === 0x49) return 'image/webp';
  if (buf[0] === 0x47 && buf[1] === 0x49) return 'image/gif';
  return 'image/png';
}

function pickSession() {
  let list = [];
  try { list = SMTCMonitor.getMediaSessions() || []; } catch (e) { log('smtc error', e.message); return null; }
  list = list.filter(s => s && s.media && s.media.title);
  if (!list.length) return null;
  let cur = null;
  try { cur = SMTCMonitor.getCurrentMediaSession(); } catch { /* ignore */ }
  const playing = list.filter(s => s.playback && s.playback.playbackStatus === 4);
  if (playing.length) {
    if (cur && playing.find(s => s.sourceAppId === cur.sourceAppId)) return playing.find(s => s.sourceAppId === cur.sourceAppId);
    if (track && playing.find(s => s.sourceAppId === track.appId)) return playing.find(s => s.sourceAppId === track.appId);
    return playing[0];
  }
  if (track) { const same = list.find(s => s.sourceAppId === track.appId); if (same) return same; }
  return (cur && list.find(s => s.sourceAppId === cur.sourceAppId)) || list[0];
}

function poll() {
  const s = pickSession();
  if (!s) {
    if (timeline && timeline.playing) { timeline = { ...timeline, playing: false }; broadcast('timeline', timeline); updateVisibility(); }
    return;
  }
  const m = s.media;
  const duration = (s.timeline && s.timeline.duration) || 0;
  const key = `${s.sourceAppId}|${m.artist}|${m.title}`;
  if (!track || track.key !== key) {
    let art = null;
    if (m.thumbnail && m.thumbnail.length) art = `data:${mime(m.thumbnail)};base64,${Buffer.from(m.thumbnail).toString('base64')}`;
    track = { key, appId: s.sourceAppId, title: m.title, artist: m.artist || m.albumArtist || '', album: m.albumTitle || '', duration, art };
    log('track', track.title, '-', track.artist, `(${Math.round(duration)}s) via ${s.sourceAppId}`);
    broadcast('track', publicTrack());
    onNewSong();
    loadLyrics();
  } else if (!track.art && m.thumbnail && m.thumbnail.length) {
    track.art = `data:${mime(m.thumbnail)};base64,${Buffer.from(m.thumbnail).toString('base64')}`;
    broadcast('track', publicTrack());
  } else if (duration && Math.abs(duration - track.duration) > 1) {
    track.duration = duration;
  }
  const playing = s.playback && s.playback.playbackStatus === 4;
  const position = (s.timeline && s.timeline.position) || 0;
  const at = s.lastUpdatedTime || Date.now();
  if (!timeline || timeline.playing !== playing || Math.abs(timeline.position - position) > 0.001 || timeline.at !== at) {
    timeline = { position, at, playing };
    broadcast('timeline', timeline);
  }
  if (playing) lastPlayingAt = Date.now();
  updateVisibility();
}

function publicTrack() {
  if (!track) return null;
  return { ...track, offsetMs: config.songOffsets[songKey()] || 0 };
}
function songKey() { return track ? `${track.artist}|${track.title}` : ''; }

let lyricsSeq = 0;
async function loadLyrics() {
  if (!track) return;
  const seq = ++lyricsSeq;
  const key = track.key;
  lyrics = { key, status: 'loading', data: null };
  broadcast('lyrics', lyrics);
  try {
    const data = await lyricsLib.getLyrics(track, config.lyricPref, log);
    if (seq !== lyricsSeq) return;
    lyrics = { key, status: data.kind === 'none' ? 'none' : 'ok', data };
    log('lyrics', lyrics.status, data.kind, data.lines.length, 'lines');
  } catch (e) {
    if (seq !== lyricsSeq) return;
    lyrics = { key, status: 'error', data: null, error: e.message };
    log('lyrics error', e.message);
  }
  broadcast('lyrics', lyrics);
  updateVisibility();
}

// ---------------- windows ----------------
const wins = new Map(); // displayId -> { win, display, attached }
let visible = true;      // user toggle
let shownState = null;

function templateFor(displayId, index) {
  const d = config.displays[displayId];
  if (d && TEMPLATE_IDS.includes(d.template)) return d.template;
  // defaults: first screen gets the 'rough' stack, others alternate
  const defaults = ['rough', 'lime', 'noir', 'fein'];
  return defaults[index % defaults.length];
}

function physical(display) {
  const b = display.bounds;
  const s = display.scaleFactor;
  return { x: Math.round(b.x * s), y: Math.round(b.y * s), width: Math.round(b.width * s), height: Math.round(b.height * s) };
}

function createWindows() {
  for (const { win } of wins.values()) { try { if (config.mode === 'wallpaper') wallpaper.detach(win); win.destroy(); } catch { /* */ } }
  wins.clear();
  const displays = screen.getAllDisplays();
  displays.forEach((display, i) => {
    const b = display.bounds;
    const win = new BrowserWindow({
      x: b.x, y: b.y, width: b.width, height: b.height,
      frame: false, show: false, resizable: false, movable: false, minimizable: false, maximizable: false,
      skipTaskbar: true, focusable: config.mode !== 'wallpaper', hasShadow: false, enableLargerThanScreen: true,
      backgroundColor: '#000000', title: 'LyricWall',
      webPreferences: { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false, contextIsolation: true },
    });
    win.setMenu(null);
    const entry = { win, display, attached: false, template: templateFor(String(display.id), i) };
    wins.set(String(display.id), entry);
    win.loadFile(path.join(ROOT, 'renderer', 'index.html'), { query: { display: String(display.id) } });
    win.webContents.on('did-finish-load', () => sendAll(entry));
    win.once('ready-to-show', () => {
      if (config.mode === 'wallpaper') {
        try {
          const r = wallpaper.attach(win, physical(display));
          entry.attached = true;
          log('wallpaper attached', r.layout, 'display', display.id);
        } catch (e) {
          log('wallpaper attach failed, using window mode', e.message);
          win.setBounds(b);
        }
      } else {
        win.setBounds(b);
      }
      shownState = null;
      updateVisibility();
    });
    win.webContents.on('before-input-event', (ev, input) => {
      if (input.type === 'keyDown' && input.key === 'Escape' && config.mode === 'window') { visible = false; updateVisibility(); }
    });
  });
}

function sendAll(entry) {
  const { win } = entry;
  if (win.isDestroyed()) return;
  win.webContents.send('config', winConfig(entry));
  win.webContents.send('track', publicTrack());
  if (timeline) win.webContents.send('timeline', timeline);
  win.webContents.send('lyrics', lyrics);
}

function winConfig(entry) {
  return {
    displayId: String(entry.display.id), template: entry.template, glow: config.glow, leadMs: config.leadMs,
    mode: config.mode, cycle: config.cycle,
  };
}

function broadcast(ch, payload) {
  for (const { win } of wins.values()) if (!win.isDestroyed()) win.webContents.send(ch, payload);
  if (control && !control.isDestroyed()) control.webContents.send(ch, payload);
}

function shouldShow() {
  if (!visible) return false;
  if (!track) return false;
  if (!config.hideWhenPaused) return true;
  const playing = timeline && timeline.playing;
  return playing || Date.now() - lastPlayingAt < 4000;
}

function updateVisibility() {
  const want = shouldShow();
  if (want === shownState) return;
  shownState = want;
  for (const { win } of wins.values()) {
    if (win.isDestroyed()) continue;
    if (want) { win.showInactive(); win.webContents.send('visible', true); }
    else {
      win.webContents.send('visible', false);
      setTimeout(() => { if (!shouldShow() && !win.isDestroyed()) win.hide(); }, 700);
    }
  }
  if (!want && config.mode === 'wallpaper') setTimeout(() => { if (!shouldShow()) wallpaper.refreshWallpaper(); }, 900);
}

// ---------------- templates / cycling ----------------
function setTemplate(displayId, id) {
  const entry = wins.get(String(displayId));
  if (!entry || !TEMPLATE_IDS.includes(id)) return;
  entry.template = id;
  config.displays[String(displayId)] = { template: id };
  saveConfig();
  entry.win.webContents.send('config', winConfig(entry));
  if (control && !control.isDestroyed()) control.webContents.send('displays', listDisplays());
  rebuildTray();
}

function stepTemplate(displayId, dir) {
  const entry = wins.get(String(displayId));
  if (!entry) return;
  const pool = TEMPLATE_IDS;
  const i = pool.indexOf(entry.template);
  setTemplate(displayId, pool[(i + dir + pool.length) % pool.length]);
  toast(displayId, TEMPLATES.find(t => t.id === entry.template).name);
}

function cyclePool() {
  const fav = config.favorites.filter(id => TEMPLATE_IDS.includes(id));
  return fav.length ? fav : TEMPLATE_IDS;
}

function cycleAll() {
  const pool = cyclePool();
  const used = new Set();
  for (const [id, entry] of wins) {
    let choice;
    for (let k = 0; k < 8; k++) {
      choice = pool[Math.floor(Math.random() * pool.length)];
      if (choice !== entry.template && !used.has(choice)) break;
    }
    used.add(choice);
    entry.template = choice;
    entry.win.webContents.send('config', winConfig(entry));
  }
  if (control && !control.isDestroyed()) control.webContents.send('displays', listDisplays());
}

function onNewSong() { if (config.cycle === 'song') cycleAll(); }
let cycleTimer = null;
function restartCycleTimer() {
  clearInterval(cycleTimer);
  const sec = parseInt(config.cycle, 10);
  if (sec > 0) cycleTimer = setInterval(() => { if (shouldShow()) cycleAll(); }, sec * 1000);
}

function displayUnderCursor() {
  const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  return String(d.id);
}

function toast(displayId, text) {
  const entry = wins.get(String(displayId));
  if (entry && !entry.win.isDestroyed()) entry.win.webContents.send('toast', text);
}

function nudgeOffset(ms) {
  if (!track) return;
  const k = songKey();
  const v = (config.songOffsets[k] || 0) + ms;
  if (v === 0) delete config.songOffsets[k]; else config.songOffsets[k] = v;
  saveConfig();
  broadcast('track', publicTrack());
  for (const id of wins.keys()) toast(id, `Lyrics ${v > 0 ? '+' : ''}${v} ms ${v > 0 ? '(later)' : v < 0 ? '(earlier)' : ''}`);
}

// ---------------- control panel ----------------
let control = null;
function openControl() {
  if (control && !control.isDestroyed()) { control.show(); control.focus(); return; }
  control = new BrowserWindow({
    width: 1280, height: 860, minWidth: 900, minHeight: 600, title: 'LyricWall', backgroundColor: '#f4f4f6',
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true },
  });
  control.loadFile(path.join(ROOT, 'renderer', 'control.html'));
  control.on('closed', () => { control = null; });
}

function listDisplays() {
  const primary = screen.getPrimaryDisplay().id;
  return [...wins.values()].map(({ display, template }, i) => ({
    id: String(display.id), label: display.label || `Display ${i + 1}`, primary: display.id === primary,
    width: display.size.width, height: display.size.height, template,
  }));
}

ipcMain.handle('get-state', () => ({
  config, templates: TEMPLATES, displays: listDisplays(), track: publicTrack(), timeline, lyrics,
}));
ipcMain.handle('set-template', (_e, displayId, id) => { setTemplate(displayId, id); return listDisplays(); });
ipcMain.handle('set-config', (_e, patch) => {
  const before = { mode: config.mode, lyricPref: config.lyricPref, cycle: config.cycle };
  config = { ...config, ...patch, glow: { ...config.glow, ...(patch.glow || {}) } };
  saveConfig();
  if (patch.mode && patch.mode !== before.mode) { createWindows(); }
  else for (const entry of wins.values()) entry.win.webContents.send('config', winConfig(entry));
  if (patch.lyricPref && patch.lyricPref !== before.lyricPref) loadLyrics();
  if (patch.cycle && patch.cycle !== before.cycle) restartCycleTimer();
  rebuildTray();
  return config;
});
ipcMain.handle('nudge-offset', (_e, ms) => { nudgeOffset(ms); return publicTrack(); });
ipcMain.handle('reload-lyrics', () => { loadLyrics(); return true; });
ipcMain.on('log', (_e, ...a) => log('[renderer]', ...a));

// ---------------- tray ----------------
let tray = null;
function rebuildTray() {
  if (!tray) return;
  const displayMenus = [...wins.entries()].map(([id, entry], i) => ({
    label: `Display ${i + 1}: ${TEMPLATES.find(t => t.id === entry.template)?.name || entry.template}`,
    submenu: TEMPLATES.map(t => ({ label: t.name, type: 'radio', checked: entry.template === t.id, click: () => setTemplate(id, t.id) })),
  }));
  const menu = Menu.buildFromTemplate([
    { label: track ? `♪ ${track.title} — ${track.artist}`.slice(0, 60) : 'Nothing playing', enabled: false },
    { type: 'separator' },
    { label: 'Open LyricWall…', click: openControl },
    ...displayMenus,
    { type: 'separator' },
    { label: 'Show lyrics', type: 'checkbox', checked: visible, click: (i) => { visible = i.checked; updateVisibility(); } },
    { label: 'Live wallpaper (behind icons)', type: 'checkbox', checked: config.mode === 'wallpaper', click: (i) => { config.mode = i.checked ? 'wallpaper' : 'window'; saveConfig(); createWindows(); rebuildTray(); } },
    { label: 'Screen glow', type: 'checkbox', checked: config.glow.enabled, click: (i) => { config.glow.enabled = i.checked; saveConfig(); for (const e of wins.values()) e.win.webContents.send('config', winConfig(e)); } },
    {
      label: 'Cycle styles', submenu: [['off', 'Off'], ['song', 'Every song'], ['30', 'Every 30 s'], ['60', 'Every minute']].map(([v, l]) => ({
        label: l, type: 'radio', checked: config.cycle === v, click: () => { config.cycle = v; saveConfig(); restartCycleTimer(); },
      })),
    },
    { label: 'Lyrics earlier (−100 ms)', click: () => nudgeOffset(-100) },
    { label: 'Lyrics later (+100 ms)', click: () => nudgeOffset(100) },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]);
  tray.setContextMenu(menu);
  tray.setToolTip(track ? `LyricWall — ${track.title}` : 'LyricWall');
}

// ---------------- boot ----------------
app.whenReady().then(() => {
  loadConfig();
  lyricsLib.setCacheDir(path.join(app.getPath('userData'), 'lyrics-cache'));

  // System audio (loopback) for beat detection, no picker.
  session.defaultSession.setDisplayMediaRequestHandler((_req, cb) => {
    desktopCapturer.getSources({ types: ['screen'] }).then(srcs => cb({ video: srcs[0], audio: 'loopback' })).catch(() => cb({}));
  });

  tray = new Tray(nativeImage.createFromPath(path.join(ROOT, 'assets', 'icon.png')).resize({ width: 16, height: 16 }));
  tray.on('click', openControl);

  createWindows();
  rebuildTray();
  restartCycleTimer();
  setInterval(poll, 250);
  setInterval(rebuildTray, 5000);
  poll();

  const reg = (acc, fn) => { try { globalShortcut.register(acc, fn); } catch (e) { log('shortcut failed', acc); } };
  reg('Control+Alt+L', () => { visible = !visible; updateVisibility(); rebuildTray(); });
  reg('Control+Alt+]', () => stepTemplate(displayUnderCursor(), 1));
  reg('Control+Alt+[', () => stepTemplate(displayUnderCursor(), -1));
  reg('Control+Alt+=', () => nudgeOffset(50));
  reg('Control+Alt+-', () => nudgeOffset(-50));
  reg('Control+Alt+K', openControl);

  screen.on('display-added', () => setTimeout(createWindows, 800));
  screen.on('display-removed', () => setTimeout(createWindows, 800));
  screen.on('display-metrics-changed', () => { clearTimeout(app._dmc); app._dmc = setTimeout(createWindows, 1200); });

  if (process.argv.includes('--control')) openControl();
});

app.on('second-instance', openControl);
app.on('window-all-closed', (e) => e.preventDefault());
app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (config && config.mode === 'wallpaper') {
    for (const { win } of wins.values()) wallpaper.detach(win);
    wallpaper.refreshWallpaper();
  }
});
