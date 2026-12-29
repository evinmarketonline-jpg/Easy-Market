const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('easyMarketDesktop', {
  isDesktop: true,
  getDataPath: () => ipcRenderer.invoke('pos:get-data-path'),
  loadSnapshot: () => ipcRenderer.invoke('pos:load-snapshot'),
  saveSnapshot: (payload) => ipcRenderer.invoke('pos:save-snapshot', payload),
  saveDailyBackup: (dayKey, jsonText) =>
    ipcRenderer.invoke('pos:save-daily-backup', dayKey, jsonText),
  quitApp: () => ipcRenderer.send('pos:quit-app'),
});
