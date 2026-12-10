// Render each template in demo mode and save screenshots, for visual checks.
// usage: npx electron scripts/capture.js <outDir> [templateId,...|all] [time,...] [WxH]
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');

const out = process.argv[2] || path.join(__dirname, '..', 'captures');
const only = (process.argv[3] && process.argv[3] !== 'all') ? process.argv[3].split(',') : null;
const times = (process.argv[4] || '5.2,11.6').split(',').map(Number);
const [W, H] = (process.argv[5] || '1600x900').split('x').map(Number);
const list = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'renderer', 'templates', 'list.json'), 'utf8'));

app.whenReady().then(async () => {
  fs.mkdirSync(out, { recursive: true });
  const win = new BrowserWindow({ x: 20, y: 20, width: W, height: H, show: true, frame: false, skipTaskbar: true, focusable: false, useContentSize: true, webPreferences: { backgroundThrottling: false } });
  win.setIgnoreMouseEvents(true);
  const errors = [];
  win.webContents.on('console-message', (e) => { const { level, message } = e; if (level === 'error' || /error/i.test(message)) errors.push(message); });
  for (const t of list) {
    if (only && !only.includes(t.id)) continue;
    for (const time of times) {
      // approach the frame through real time so enter animations play out
      await win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'), { query: { demo: '1', template: t.id, t: String(time - 0.9) } });
      await new Promise(r => setTimeout(r, 250));
      await win.webContents.executeJavaScript(`(()=>{const p=window.player;const t0=performance.now();const base=${time - 0.9};p.clock=()=>Math.min(${time}, base+(performance.now()-t0)/1000);})()`);
      await new Promise(r => setTimeout(r, 1500));
      const img = await win.webContents.capturePage();
      fs.writeFileSync(path.join(out, `${t.id}-${time}.png`), img.toPNG());
      process.stdout.write(`${t.id}@${time} `);
    }
  }
  if (errors.length) console.log('\nERRORS:\n' + [...new Set(errors)].join('\n'));
  console.log('\ndone');
  app.quit();
});
