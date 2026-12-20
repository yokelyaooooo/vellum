const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('qijian', {
  command: (action, args) => ipcRenderer.invoke('command', action, args),
  paths: files => Array.from(files).map(file => webUtils.getPathForFile(file)).filter(Boolean),
  onProgress: callback => { const handler = (_event, data) => callback(data); ipcRenderer.on('progress', handler); return () => ipcRenderer.removeListener('progress', handler); },
  platform: process.platform
});
