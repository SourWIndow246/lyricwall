// Runs in an Electron utility process: polls Windows media sessions (SMTC) off the UI thread,
// because the blocking WinRT calls can deadlock Electron's main thread.
const { SMTCMonitor } = require('@coooookies/windows-smtc-monitor');

const port = process.parentPort;

function snapshot() {
  let list = [];
  let current = null;
  try { list = SMTCMonitor.getMediaSessions() || []; } catch (e) { return { error: e.message, sessions: [] }; }
  try { const c = SMTCMonitor.getCurrentMediaSession(); current = c ? c.sourceAppId : null; } catch { /* ignore */ }
  const sessions = list.filter(s => s && s.media).map(s => {
    const key = `${s.sourceAppId}|${s.media.artist}|${s.media.title}|${s.media.thumbnail ? s.media.thumbnail.length : 0}`;
    return {
      sourceAppId: s.sourceAppId,
      media: { title: s.media.title, artist: s.media.artist, albumTitle: s.media.albumTitle, albumArtist: s.media.albumArtist },
      playback: s.playback, timeline: s.timeline, lastUpdatedTime: s.lastUpdatedTime,
      thumbKey: key,
      // thumbnails are sent separately, only when they change
      thumb: s.media.thumbnail && s.media.thumbnail.length ? s.media.thumbnail : null,
    };
  });
  return { sessions, current };
}

const sent = new Set();
function tick() {
  const snap = snapshot();
  for (const s of snap.sessions) {
    if (s.thumb && !sent.has(s.thumbKey)) {
      port.postMessage({ type: 'thumb', key: s.thumbKey, data: Buffer.from(s.thumb).toString('base64') });
      sent.add(s.thumbKey);
      if (sent.size > 50) sent.delete(sent.values().next().value);
    }
    delete s.thumb;
  }
  port.postMessage({ type: 'snap', ...snap });
}

setInterval(tick, 250);
tick();
