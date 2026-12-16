import { app, BrowserWindow, dialog, ipcMain, Menu, session, shell } from 'electron';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { autoUpdater } from 'electron-updater';
import { bundleCodeProject, VirtualCodeFile } from '../server/codeRuntime';

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', '.next', 'build', '.turbo', 'coverage']);
const BINARY_EXTS = new Set([
  'png',
  'jpg',
  'jpeg',
  'webp',
  'gif',
  'ico',
  'bmp',
  'woff',
  'woff2',
  'ttf',
  'otf',
  'eot',
  'mp3',
  'mp4',
  'pdf',
]);

let mainWindow: BrowserWindow | null = null;

function getProjectsDir(): string {
  // Stored in userData (%APPDATA%/Forma Design Studio/projects) completely separate from install files
  const dir = path.resolve(app.getPath('userData'), 'projects');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function sanitizeProjectId(id: string): string {
  const clean = String(id || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!clean) {
    throw new Error('Invalid project identifier.');
  }
  return clean;
}

function resolveProjectFile(id: string): string {
  const baseDir = getProjectsDir();
  const fileName = `${sanitizeProjectId(id)}.forma.json`;
  const resolved = path.resolve(baseDir, fileName);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error('Blocked unsafe storage path access.');
  }
  return resolved;
}

function readReleaseMeta(): { version: string; appId: string; githubOwner: string; githubRepo: string } {
  const fallback = {
    version: app.getVersion() || '1.0.0',
    appId: 'com.formastudio.app',
    githubOwner: 'Soomaali211',
    githubRepo: 'Design-UI-UX-',
  };
  try {
    const candidates = [
      path.join(process.cwd(), 'version.json'),
      path.join(app.getAppPath(), 'version.json'),
    ];
    for (const p of candidates) {
      if (fs.existsSync(p)) {
        const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
        return {
          version: parsed.version || fallback.version,
          appId: parsed.appId || fallback.appId,
          githubOwner: parsed.githubOwner || fallback.githubOwner,
          githubRepo: parsed.githubRepo || fallback.githubRepo,
        };
      }
    }
  } catch {
    // Use fallback cleanly
  }
  return fallback;
}

function detectMime(filePath: string): string {
  const ext = path.extname(filePath).slice(1).toLowerCase();
  const map: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    gif: 'image/gif',
    ico: 'image/x-icon',
    svg: 'image/svg+xml',
    woff: 'font/woff',
    woff2: 'font/woff2',
    ttf: 'font/ttf',
    otf: 'font/otf',
  };
  return map[ext] || 'application/octet-stream';
}

function detectLanguage(filePath: string, isBinary: boolean): string {
  if (isBinary) return 'asset';
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'html';
  if (lower.endsWith('.css')) return 'css';
  if (lower.endsWith('.scss')) return 'scss';
  if (lower.endsWith('.tsx')) return 'tsx';
  if (lower.endsWith('.jsx')) return 'jsx';
  if (lower.endsWith('.ts')) return 'typescript';
  if (lower.endsWith('.js') || lower.endsWith('.mjs')) return 'javascript';
  if (lower.endsWith('.vue')) return 'vue';
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.md')) return 'markdown';
  if (lower.endsWith('.svg')) return 'svg';
  return 'text';
}

function walkDirectorySafely(rootDir: string): VirtualCodeFile[] {
  const realRoot = fs.realpathSync(rootDir);
  const collected: VirtualCodeFile[] = [];

  const visit = (curDir: string) => {
    for (const entry of fs.readdirSync(curDir, { withFileTypes: true })) {
      if (SKIP_DIRS.has(entry.name)) continue;
      if (entry.isSymbolicLink()) continue;
      const fullPath = path.join(curDir, entry.name);
      let realFull: string;
      try {
        realFull = fs.realpathSync(fullPath);
      } catch {
        continue;
      }
      if (!realFull.startsWith(realRoot + path.sep) && realFull !== realRoot) continue;

      if (entry.isDirectory()) {
        visit(realFull);
        continue;
      }

      const stat = fs.statSync(realFull);
      if (!stat.isFile() || stat.size > 3 * 1024 * 1024) continue;
      const rel = path.relative(realRoot, realFull).replace(/\\/g, '/');
      const ext = path.extname(rel).slice(1).toLowerCase();
      const isBinary = BINARY_EXTS.has(ext);
      if (isBinary) {
        const mime = detectMime(rel);
        const b64 = fs.readFileSync(realFull).toString('base64');
        collected.push({
          path: rel,
          content: `data:${mime};base64,${b64}`,
          isBinary: true,
          mimeType: mime,
          size: stat.size,
          language: 'asset',
        });
      } else {
        const content = fs.readFileSync(realFull, 'utf8');
        collected.push({
          path: rel,
          content,
          isBinary: false,
          size: stat.size,
          language: detectLanguage(rel, false),
        });
      }
      if (collected.length >= 600) break;
    }
  };

  visit(realRoot);
  return collected;
}

function sendUpdaterEvent(payload: Record<string, unknown>) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('forma:updater-event', payload);
  }
}

function setupAutoUpdater() {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.allowDowngrade = false;

  autoUpdater.on('checking-for-update', () => {
    sendUpdaterEvent({ type: 'checking' });
  });

  autoUpdater.on('update-available', (info) => {
    sendUpdaterEvent({
      type: 'available',
      version: info.version,
      releaseNotes: typeof info.releaseNotes === 'string' ? info.releaseNotes : '',
      releaseDate: info.releaseDate,
    });
  });

  autoUpdater.on('update-not-available', (info) => {
    sendUpdaterEvent({
      type: 'not-available',
      version: info.version,
    });
  });

  autoUpdater.on('download-progress', (progress) => {
    sendUpdaterEvent({
      type: 'progress',
      percent: Math.round(progress.percent),
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    sendUpdaterEvent({
      type: 'downloaded',
      version: info.version,
    });
  });

  autoUpdater.on('error', (err) => {
    sendUpdaterEvent({
      type: 'error',
      message: err?.message || 'Electron auto-updater encountered an error.',
    });
  });
}

function createWindow() {
  const preloadPath = path.join(__dirname, 'preload.cjs');
  const iconPath = path.join(app.getAppPath(), 'build-assets', 'icon.ico');

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 960,
    minHeight: 640,
    title: 'Forma Design Studio',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    backgroundColor: '#0F172A',
    webPreferences: {
      preload: preloadPath,
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
    },
  });

  Menu.setApplicationMenu(null);

  // Prevent untrusted popup windows or arbitrary external navigation inside main frame
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' && (parsed.hostname === 'github.com' || parsed.hostname.endsWith('.github.io'))) {
        void shell.openExternal(url);
      }
    } catch {
      // ignore invalid URLs
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (ev, targetUrl) => {
    const devUrl = process.env.VITE_DEV_SERVER_URL;
    if (devUrl) {
      try {
        if (new URL(targetUrl).origin === new URL(devUrl).origin) return;
      } catch {
        // Invalid URL; fall through and block navigation
      }
    }
    if (targetUrl.startsWith('file://')) return;
    ev.preventDefault();
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    void mainWindow.loadURL(devServerUrl);
  } else {
    const distHtml = path.join(app.getAppPath(), 'dist', 'index.html');
    void mainWindow.loadFile(distHtml);
  }
}

function registerIpcHandlers() {
  ipcMain.handle('forma:get-platform-info', () => {
    const meta = readReleaseMeta();
    return {
      platform: process.platform === 'win32' ? 'windows' : 'windows',
      osLabel: `${os.type()} ${os.release()}`,
      arch: process.arch,
      appVersion: app.getVersion() || meta.version,
      androidVersionCode: 0,
      appId: meta.appId,
      runtimeMode: 'electron-desktop',
      storageLocation: getProjectsDir(),
    };
  });

  ipcMain.handle('forma:storage-get-path', () => getProjectsDir());

  ipcMain.handle('forma:storage-list', () => {
    const dir = getProjectsDir();
    const summaries: Array<{
      id: string;
      name: string;
      category: string;
      updatedAt: string;
      pageCount: number;
      approvalStatus: 'draft' | 'approved';
    }> = [];
    for (const fileName of fs.readdirSync(dir)) {
      if (!fileName.endsWith('.forma.json')) continue;
      try {
        const raw = fs.readFileSync(path.join(dir, fileName), 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed?.metadata?.id) {
          summaries.push({
            id: parsed.metadata.id,
            name: parsed.metadata.name || 'Untitled Project',
            category: parsed.metadata.category || 'Web Application',
            updatedAt: parsed.metadata.updatedAt || new Date().toISOString(),
            pageCount: Array.isArray(parsed.pages) ? parsed.pages.length : 1,
            approvalStatus: parsed.approval?.status === 'approved' ? 'approved' : 'draft',
          });
        }
      } catch {
        // Skip unreadable entry without crashing workspace
      }
    }
    return summaries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  });

  ipcMain.handle('forma:storage-load', (_ev, id: string) => {
    try {
      const target = resolveProjectFile(id);
      if (!fs.existsSync(target)) return null;
      return JSON.parse(fs.readFileSync(target, 'utf8'));
    } catch {
      return null;
    }
  });

  ipcMain.handle('forma:storage-save', (_ev, project: { metadata?: { id?: string } }) => {
    const id = project?.metadata?.id;
    if (!id) throw new Error('Missing project metadata id.');
    const target = resolveProjectFile(id);
    const tmpTarget = `${target}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpTarget, JSON.stringify(project, null, 2), 'utf8');
    fs.renameSync(tmpTarget, target);
    return { ok: true, path: target };
  });

  ipcMain.handle('forma:storage-delete', (_ev, id: string) => {
    try {
      const target = resolveProjectFile(id);
      if (fs.existsSync(target)) fs.unlinkSync(target);
      return { ok: true };
    } catch {
      return { ok: false };
    }
  });

  ipcMain.handle('forma:dialog-open-dir', async () => {
    const res = await dialog.showOpenDialog({
      title: 'Import Existing Source Directory',
      properties: ['openDirectory'],
    });
    if (res.canceled || res.filePaths.length === 0) {
      return { canceled: true };
    }
    const folderPath = res.filePaths[0];
    const files = walkDirectorySafely(folderPath);
    return {
      canceled: false,
      folderName: path.basename(folderPath),
      files,
    };
  });

  ipcMain.handle('forma:dialog-open-zip', async () => {
    const res = await dialog.showOpenDialog({
      title: 'Import Project ZIP Archive',
      properties: ['openFile'],
      filters: [{ name: 'Project Archives', extensions: ['zip', 'json'] }],
    });
    if (res.canceled || res.filePaths.length === 0) {
      return { canceled: true };
    }
    const target = res.filePaths[0];
    const b64 = fs.readFileSync(target).toString('base64');
    return {
      canceled: false,
      name: path.basename(target),
      base64: b64,
    };
  });

  ipcMain.handle('forma:dialog-save-file', async (_ev, opts: { defaultName: string; base64: string }) => {
    const safeName = path.basename(opts.defaultName || 'export.zip');
    const res = await dialog.showSaveDialog({
      title: 'Export Project Bundle',
      defaultPath: safeName,
    });
    if (res.canceled || !res.filePath) {
      return { canceled: true };
    }
    fs.writeFileSync(res.filePath, Buffer.from(opts.base64, 'base64'));
    return { canceled: false, savedPath: res.filePath };
  });

  ipcMain.handle(
    'forma:bundle-code',
    async (
      _ev,
      payload: {
        files: Record<string, VirtualCodeFile>;
        activeRoute: string;
        envVars: Record<string, string>;
      }
    ) => {
      return bundleCodeProject(payload.files || {}, payload.activeRoute || '/', payload.envVars || {});
    }
  );

  ipcMain.handle('forma:updater-check', async (_ev, owner: string, repo: string) => {
    try {
      if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) {
        return { ok: false, error: 'Invalid GitHub owner or repository name.' };
      }
      autoUpdater.setFeedURL({
        provider: 'github',
        owner,
        repo,
      });
      await autoUpdater.checkForUpdates();
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Update check failed.',
      };
    }
  });

  ipcMain.handle('forma:updater-download', async () => {
    try {
      await autoUpdater.downloadUpdate();
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Update download failed.',
      };
    }
  });

  ipcMain.handle('forma:updater-install', () => {
    try {
      autoUpdater.quitAndInstall(false, true);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to install update.',
      };
    }
  });

  ipcMain.handle('forma:open-external', async (_ev, rawUrl: string) => {
    try {
      const parsed = new URL(rawUrl);
      if (
        parsed.protocol === 'https:' &&
        (parsed.hostname === 'github.com' || parsed.hostname.endsWith('.github.com'))
      ) {
        await shell.openExternal(parsed.toString());
      }
    } catch {
      // Ignore invalid external URLs
    }
  });
}

app.whenReady().then(() => {
  // Block unneeded permission requests from webviews/iframes
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(permission === 'clipboard-read' || permission === 'clipboard-sanitized-write');
  });

  registerIpcHandlers();
  setupAutoUpdater();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
