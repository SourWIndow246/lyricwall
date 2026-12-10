const { contextBridge, ipcRenderer } = require('electron');

const channels = ['config', 'track', 'timeline', 'lyrics', 'visible', 'toast', 'displays'];

contextBridge.exposeInMainWorld('lw', {
  on(ch, fn) {
    if (!channels.includes(ch)) return;
    ipcRenderer.on(ch, (_e, payload) => fn(payload));
  },
  getState: () => ipcRenderer.invoke('get-state'),
  setTemplate: (displayId, id) => ipcRenderer.invoke('set-template', displayId, id),
  setConfig: patch => ipcRenderer.invoke('set-config', patch),
  nudgeOffset: ms => ipcRenderer.invoke('nudge-offset', ms),
  reloadLyrics: () => ipcRenderer.invoke('reload-lyrics'),
  log: (...a) => ipcRenderer.send('log', ...a.map(String)),
});
