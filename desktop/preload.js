const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('maternalCareDesktop', {
  isDesktop: true,
  platform: process.platform,
  appVersion: '1.0.0',
  saveOfflineSnapshot: (json) => ipcRenderer.invoke('offline:save-snapshot', json),
  loadOfflineSnapshot: () => ipcRenderer.invoke('offline:load-snapshot'),
  saveOfflineQueue: (json) => ipcRenderer.invoke('offline:save-queue', json),
  loadOfflineQueue: () => ipcRenderer.invoke('offline:load-queue'),
  printCurrentPage: () => ipcRenderer.invoke('app:print'),
  openServerSettings: () => ipcRenderer.invoke('settings:open'),
  getServerConfig: () => ipcRenderer.invoke('settings:get'),
  setServerConfig: (config) => ipcRenderer.invoke('settings:set', config),
  retryConnection: () => ipcRenderer.invoke('app:retry-connection'),
})

