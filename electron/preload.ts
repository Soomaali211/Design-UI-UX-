import { contextBridge, ipcRenderer } from 'electron';

const formaDesktop = {
  getPlatformInfo: () => ipcRenderer.invoke('forma:get-platform-info'),
  storageListProjects: () => ipcRenderer.invoke('forma:storage-list'),
  storageLoadProject: (id: string) => ipcRenderer.invoke('forma:storage-load', id),
  storageSaveProject: (project: unknown) => ipcRenderer.invoke('forma:storage-save', project),
  storageDeleteProject: (id: string) => ipcRenderer.invoke('forma:storage-delete', id),
  storageGetPath: () => ipcRenderer.invoke('forma:storage-get-path'),
  dialogOpenDirectory: () => ipcRenderer.invoke('forma:dialog-open-dir'),
  dialogOpenZip: () => ipcRenderer.invoke('forma:dialog-open-zip'),
  dialogSaveFile: (opts: { defaultName: string; base64: string }) =>
    ipcRenderer.invoke('forma:dialog-save-file', opts),
  bundleCode: (payload: unknown) => ipcRenderer.invoke('forma:bundle-code', payload),
  updaterCheck: (owner: string, repo: string) =>
    ipcRenderer.invoke('forma:updater-check', owner, repo),
  updaterDownload: () => ipcRenderer.invoke('forma:updater-download'),
  updaterInstallAndRestart: () => ipcRenderer.invoke('forma:updater-install'),
  onUpdaterEvent: (cb: (ev: unknown) => void) => {
    const listener = (_event: unknown, payload: unknown) => cb(payload);
    ipcRenderer.on('forma:updater-event', listener);
    return () => {
      ipcRenderer.removeListener('forma:updater-event', listener);
    };
  },
  openExternalUrl: (url: string) => ipcRenderer.invoke('forma:open-external', url),
};

contextBridge.exposeInMainWorld('formaDesktop', formaDesktop);
