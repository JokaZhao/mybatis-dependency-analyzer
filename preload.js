const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  selectDirectory: () => ipcRenderer.invoke('select-directory'),
  analyzeDirectory: (directory) => ipcRenderer.invoke('analyze-directory', directory),
  onAnalysisProgress: (callback) => ipcRenderer.on('analysis-progress', callback)
});
