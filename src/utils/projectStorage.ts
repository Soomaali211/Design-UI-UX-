import JSZip from 'jszip';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { RELEASE_CONFIG } from '../config/releaseConfig';
import {
  AppSettingsConfig,
  CodeFileEntry,
  ProjectState,
  SavedProjectSummary,
} from '../types/studio';
import { detectFileLanguage, normalizeRepoPath } from './codeAnalyzer';
import { serializeProjectSave } from './projectSaveQueue';
import { mergeProjectSummaries, selectNewestProject } from './projectReconciliation';
import { buildCodeProjectConfig } from './codeProjectImporter';
import {
  deleteSavedProject as deleteLocalStorageProject,
  listSavedProjects as listLocalStorageProjects,
  loadProjectById as loadLocalStorageProject,
  saveProjectToStorage as saveLocalStorageProject,
} from './studioReducer';

const DB_NAME = 'forma_design_studio_db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const STORE_SETTINGS = 'settings';
const SETTINGS_KEY = 'app_settings_v1';
const ANDROID_PROJECTS_DIR = 'FormaStudio/projects';

function sanitizeProjectId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function summarizeProject(p: ProjectState): SavedProjectSummary {
  return {
    id: p.metadata.id,
    name: p.metadata.name || 'Untitled Project',
    category: p.metadata.category || 'Web Application',
    updatedAt: p.metadata.updatedAt || new Date().toISOString(),
    pageCount: p.pages.length,
    approvalStatus: p.approval.status,
  };
}

function openStudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this environment.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: 'metadata.id' });
      }
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB.'));
  });
}

async function idbGetAllProjects(): Promise<ProjectState[]> {
  try {
    const db = await openStudioDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readonly');
      const req = tx.objectStore(STORE_PROJECTS).getAll();
      req.onsuccess = () => resolve((req.result as ProjectState[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function idbGetProject(id: string): Promise<ProjectState | null> {
  try {
    const db = await openStudioDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readonly');
      const req = tx.objectStore(STORE_PROJECTS).get(id);
      req.onsuccess = () => resolve((req.result as ProjectState) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function idbPutProject(project: ProjectState): Promise<boolean> {
  try {
    const db = await openStudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readwrite');
      tx.objectStore(STORE_PROJECTS).put(project);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Project storage transaction aborted.'));
    });
    return true;
  } catch {
    // Let the caller fall back to another durable store.
    return false;
  }
}

async function idbDeleteProject(id: string): Promise<void> {
  try {
    const db = await openStudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readwrite');
      tx.objectStore(STORE_PROJECTS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export function getDefaultAppSettings(): AppSettingsConfig {
  return {
    githubOwner: RELEASE_CONFIG.githubOwner,
    githubRepo: RELEASE_CONFIG.githubRepo,
    autoCheckUpdates: true,
    autoBackupBeforeImport: true,
    maxBackupSnapshots: 15,
  };
}

function migrateLegacyReleaseRepository(settings: AppSettingsConfig): AppSettingsConfig {
  // Migrate only the former template defaults; preserve any user-selected custom repository.
  if (settings.githubOwner === 'forma-studio' && settings.githubRepo === 'forma-design-studio') {
    return {
      ...settings,
      githubOwner: RELEASE_CONFIG.githubOwner,
      githubRepo: RELEASE_CONFIG.githubRepo,
    };
  }
  return settings;
}

export async function loadAppSettings(): Promise<AppSettingsConfig> {
  const defaults = getDefaultAppSettings();
  try {
    const db = await openStudioDb();
    const stored = await new Promise<Partial<AppSettingsConfig> | null>((resolve) => {
      const tx = db.transaction(STORE_SETTINGS, 'readonly');
      const req = tx.objectStore(STORE_SETTINGS).get(SETTINGS_KEY);
      req.onsuccess = () => resolve((req.result as Partial<AppSettingsConfig>) || null);
      req.onerror = () => resolve(null);
    });
    if (stored) return migrateLegacyReleaseRepository({ ...defaults, ...stored });
  } catch {
    // fallback to localStorage
  }
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return migrateLegacyReleaseRepository({ ...defaults, ...JSON.parse(raw) });
  } catch {
    // ignore
  }
  return defaults;
}

export async function saveAppSettings(next: AppSettingsConfig): Promise<void> {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  try {
    const db = await openStudioDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_SETTINGS, 'readwrite');
      tx.objectStore(STORE_SETTINGS).put(next, SETTINGS_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

export async function getStorageLocationLabel(): Promise<string> {
  if (typeof window !== 'undefined' && window.formaDesktop) {
    return window.formaDesktop.storageGetPath();
  }
  if (Capacitor.isNativePlatform()) {
    return 'Android App Data / Filesystem (FormaStudio/projects) + IndexedDB';
  }
  return 'Browser IndexedDB (forma_design_studio_db) + Local Cache';
}

/**
 * Migrate any legacy localStorage-only projects into IndexedDB/native storage on first run.
 */
async function syncLegacyLocalProjectsToDb(): Promise<void> {
  const legacyList = listLocalStorageProjects();
  if (legacyList.length === 0) return;
  for (const item of legacyList) {
    const loaded = loadLocalStorageProject(item.id);
    if (!loaded) continue;
    const existing = await idbGetProject(item.id);
    const newest = selectNewestProject([existing, loaded].filter((p): p is ProjectState => Boolean(p)));
    if (newest && newest !== existing) {
      await idbPutProject(newest);
    }
  }
}

export function saveProjectPersistent(project: ProjectState): Promise<void> {
  return serializeProjectSave(project.metadata.id, async () => {
    const stamped: ProjectState = {
      ...project,
      metadata: {
        ...project.metadata,
        updatedAt: new Date().toISOString(),
      },
    };

    // Keep the synchronous cache, then confirm at least one durable backend.
    const cacheSaved = saveLocalStorageProject(stamped);
    const indexedDbSaved = await idbPutProject(stamped);
    let platformSaved = false;

    // Desktop Windows: persist safely outside installation files in %APPDATA%.
    if (typeof window !== 'undefined' && window.formaDesktop) {
      try {
        await window.formaDesktop.storageSaveProject(stamped);
        platformSaved = true;
      } catch {
        // IndexedDB/localStorage remain available as fallbacks.
      }
    } else if (Capacitor.isNativePlatform()) {
      // Android: write the complete project JSON into Directory.Data.
      try {
        await Filesystem.mkdir({
          path: ANDROID_PROJECTS_DIR,
          directory: Directory.Data,
          recursive: true,
        }).catch(() => undefined);
        await Filesystem.writeFile({
          path: `${ANDROID_PROJECTS_DIR}/${sanitizeProjectId(stamped.metadata.id)}.forma.json`,
          data: JSON.stringify(stamped),
          directory: Directory.Data,
          encoding: Encoding.UTF8,
        });
        platformSaved = true;
      } catch {
        // IndexedDB/localStorage remain available as fallbacks.
      }
    }

    if (!cacheSaved && !indexedDbSaved && !platformSaved) {
      throw new Error('Project could not be saved to any available storage location.');
    }
  });
}
export async function listProjectsPersistent(): Promise<SavedProjectSummary[]> {
  const catalogs: SavedProjectSummary[][] = [];

  if (typeof window !== 'undefined' && window.formaDesktop) {
    try {
      catalogs.push(await window.formaDesktop.storageListProjects());
    } catch {
      // Other storage backends may still contain projects.
    }
  }

  if (Capacitor.isNativePlatform()) {
    const nativeSummaries: SavedProjectSummary[] = [];
    try {
      const dir = await Filesystem.readdir({
        path: ANDROID_PROJECTS_DIR,
        directory: Directory.Data,
      });
      for (const entry of dir.files) {
        const name = typeof entry === 'string' ? entry : entry.name;
        if (!name.endsWith('.forma.json')) continue;
        try {
          const file = await Filesystem.readFile({
            path: `${ANDROID_PROJECTS_DIR}/${name}`,
            directory: Directory.Data,
            encoding: Encoding.UTF8,
          });
          if (typeof file.data !== 'string') continue;
          const parsed = JSON.parse(file.data) as ProjectState;
          if (parsed?.metadata?.id) {
            nativeSummaries.push(summarizeProject(parsed));
            const existing = await idbGetProject(parsed.metadata.id);
            const newest = selectNewestProject(
              [existing, parsed].filter((project): project is ProjectState => Boolean(project)),
              parsed.metadata.id
            );
            if (newest && newest !== existing) {
              await idbPutProject(newest);
            }
          }
        } catch {
          // Skip a corrupt/unreadable file without hiding other saved projects.
        }
      }
    } catch {
      // A missing native directory is normal on a fresh install.
    }
    catalogs.push(nativeSummaries);
  }

  await syncLegacyLocalProjectsToDb();
  const dbProjects = await idbGetAllProjects();
  catalogs.push(dbProjects.map(summarizeProject));
  catalogs.push(listLocalStorageProjects());

  return mergeProjectSummaries(catalogs);
}

export async function loadProjectPersistent(id: string): Promise<ProjectState | null> {
  const candidates: ProjectState[] = [];

  if (typeof window !== 'undefined' && window.formaDesktop) {
    try {
      const loaded = await window.formaDesktop.storageLoadProject(id);
      if (loaded?.metadata?.id === id) candidates.push(loaded);
    } catch {
      // Continue to the other storage backends.
    }
  }

  if (Capacitor.isNativePlatform()) {
    try {
      const file = await Filesystem.readFile({
        path: `${ANDROID_PROJECTS_DIR}/${sanitizeProjectId(id)}.forma.json`,
        directory: Directory.Data,
        encoding: Encoding.UTF8,
      });
      if (typeof file.data === 'string') {
        const parsed = JSON.parse(file.data) as ProjectState;
        if (parsed?.metadata?.id === id) candidates.push(parsed);
      }
    } catch {
      // Continue to IndexedDB and the legacy local cache.
    }
  }

  const fromIdb = await idbGetProject(id);
  if (fromIdb?.metadata?.id === id) candidates.push(fromIdb);

  const fromLocalStorage = loadLocalStorageProject(id);
  if (fromLocalStorage?.metadata?.id === id) candidates.push(fromLocalStorage);

  return selectNewestProject(candidates, id);
}

export async function deleteProjectPersistent(id: string): Promise<void> {
  deleteLocalStorageProject(id);
  await idbDeleteProject(id);

  if (typeof window !== 'undefined' && window.formaDesktop) {
    await window.formaDesktop.storageDeleteProject(id).catch(() => undefined);
  } else if (Capacitor.isNativePlatform()) {
    await Filesystem.deleteFile({
      path: `${ANDROID_PROJECTS_DIR}/${sanitizeProjectId(id)}.forma.json`,
      directory: Directory.Data,
    }).catch(() => undefined);
  }
}

export async function renameProjectPersistent(
  id: string,
  nextName: string
): Promise<ProjectState | null> {
  const existing = await loadProjectPersistent(id);
  if (!existing || !nextName.trim()) return null;
  const updated: ProjectState = {
    ...existing,
    metadata: {
      ...existing.metadata,
      name: nextName.trim(),
      updatedAt: new Date().toISOString(),
    },
  };
  await saveProjectPersistent(updated);
  return updated;
}

export async function duplicateProjectPersistent(id: string): Promise<ProjectState | null> {
  const existing = await loadProjectPersistent(id);
  if (!existing) return null;
  const clone = JSON.parse(JSON.stringify(existing)) as ProjectState;
  const suffix = Math.random().toString(36).slice(2, 7);
  clone.metadata.id = `proj_${Date.now()}_${suffix}`;
  clone.metadata.name = `${existing.metadata.name} (Copy)`;
  clone.metadata.updatedAt = new Date().toISOString();
  await saveProjectPersistent(clone);
  return clone;
}

/**
 * Exports a single cross-platform ZIP package containing:
 * - forma-project.json (compatible across Windows & Android)
 * - source/ (original directory structure & binary assets if imported code project)
 */
export async function exportCrossPlatformProjectZip(project: ProjectState): Promise<{
  filename: string;
  blob: Blob;
  base64: string;
}> {
  const zip = new JSZip();
  zip.file('forma-project.json', JSON.stringify(project, null, 2));

  if (project.codeProject) {
    for (const [filePath, entry] of Object.entries(project.codeProject.files)) {
      if (entry.isBinary && entry.content.includes(',')) {
        const b64 = entry.content.split(',')[1] || '';
        zip.file(`source/${filePath}`, b64, { base64: true });
      } else {
        zip.file(`source/${filePath}`, entry.content);
      }
    }
  }

  const base64 = await zip.generateAsync({ type: 'base64' });
  const blob = await zip.generateAsync({ type: 'blob' });
  const safeSlug = project.metadata.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
  return {
    filename: `${safeSlug}-forma-bundle.zip`,
    blob,
    base64,
  };
}

export async function exportAllProjectsBackupZip(): Promise<{
  filename: string;
  blob: Blob;
  base64: string;
  count: number;
}> {
  const summaries = await listProjectsPersistent();
  const zip = new JSZip();
  let count = 0;

  for (const s of summaries) {
    const full = await loadProjectPersistent(s.id);
    if (!full) continue;
    zip.file(`${sanitizeProjectId(full.metadata.id)}.forma.json`, JSON.stringify(full, null, 2));
    count++;
  }

  const base64 = await zip.generateAsync({ type: 'base64' });
  const blob = await zip.generateAsync({ type: 'blob' });
  return {
    filename: `forma-studio-backup-${new Date().toISOString().slice(0, 10)}.zip`,
    blob,
    base64,
    count,
  };
}

/**
 * Imports a cross-platform .forma.json or .zip project bundle created on either Windows or Android.
 */
export async function importCrossPlatformProjectFile(file: File): Promise<ProjectState> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.json')) {
    const text = await file.text();
    const parsed = JSON.parse(text) as ProjectState;
    if (!parsed?.metadata?.id || !Array.isArray(parsed.pages)) {
      throw new Error('Invalid .forma.json project file.');
    }
    return parsed;
  }

  if (lower.endsWith('.zip')) {
    const buf = await file.arrayBuffer();
    const zip = await JSZip.loadAsync(buf);
    const projectJsonFile = zip.file('forma-project.json');
    if (projectJsonFile) {
      const jsonStr = await projectJsonFile.async('string');
      const parsed = JSON.parse(jsonStr) as ProjectState;
      if (!parsed?.metadata?.id || !Array.isArray(parsed.pages)) {
        throw new Error('Corrupt forma-project.json inside archive.');
      }
      return parsed;
    }

    // Standard ZIP code project fallback -> construct a CodeProjectConfig wrapped in ProjectState
    const files: Record<string, CodeFileEntry> = {};
    for (const [rawPath, obj] of Object.entries(zip.files)) {
      if (obj.dir) continue;
      const norm = normalizeRepoPath(rawPath);
      if (!norm || norm.startsWith('node_modules/') || norm.startsWith('.git/')) continue;
      const ext = norm.split('.').pop()?.toLowerCase() || '';
      const isBin = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'ico', 'woff', 'woff2', 'ttf'].includes(ext);
      if (isBin) {
        const b64 = await obj.async('base64');
        const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`;
        files[norm] = {
          path: norm,
          content: `data:${mime};base64,${b64}`,
          isBinary: true,
          mimeType: mime,
          size: b64.length,
          language: 'asset',
        };
      } else {
        const text = await obj.async('string');
        files[norm] = {
          path: norm,
          content: text,
          isBinary: false,
          size: text.length,
          language: detectFileLanguage(norm, false),
        };
      }
    }
    const cfg = buildCodeProjectConfig(files, 'zip', file.name);
    const title = file.name.replace(/\.zip$/i, '');
    return {
      version: 2,
      metadata: {
        id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: title,
        description: `${cfg.analysis.frameworkLabel} imported cross-platform bundle`,
        category: 'Imported Code Application',
        applicationType: 'code',
        targetAudience: 'End Users',
        userRoles: ['User'],
        objectives: ['Run and inspect imported codebase'],
        requiredFeatures: ['Live Runtime Canvas'],
        requiredPages: ['Live App'],
        strategy: 'responsive',
        targetPlatform: 'web',
        orientation: 'landscape',
        updatedAt: new Date().toISOString(),
      },
      designSystem: {
        baseSystem: 'material3',
        visualStyles: ['minimalism'],
        themeMode: 'light',
        primaryColor: '#2563EB',
        secondaryColor: '#0F172A',
        accentColor: '#0D9488',
        fontFamily: 'Plus Jakarta Sans',
        fontScale: 'default',
        radius: 10,
        shadow: 'subtle',
        spacingUnit: 8,
      },
      pages: [
        {
          id: 'page_code_root',
          name: 'Live App',
          slug: '/',
          parentId: null,
          order: 0,
          showInNav: true,
          description: 'Live executed code entry',
          wireframeTemplate: 'blank',
          linksTo: [],
          sitemapPos: { x: 120, y: 80 },
          responsiveSettings: {
            mobile: { stackVertical: true, padding: 12 },
            tablet: { stackVertical: false, padding: 20 },
            desktop: { maxWidth: 1280, padding: 24 },
          },
          elements: [],
        },
      ],
      activePageId: 'page_code_root',
      reusableComponents: [],
      approval: {
        status: 'draft',
        approvedBy: '',
        approvedAt: null,
        notes: '',
        checklist: {
          planReviewed: true,
          sitemapVerified: true,
          responsiveChecked: false,
          prototypeTested: false,
        },
      },
      codeProject: cfg,
    };
  }

  throw new Error('Select a .forma.json or .zip project archive.');
}

export function triggerFileDownload(blob: Blob, filename: string, base64?: string): void {
  if (typeof window !== 'undefined' && window.formaDesktop && base64) {
    void window.formaDesktop.dialogSaveFile({ defaultName: filename, base64 });
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
