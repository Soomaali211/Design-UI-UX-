import JSZip from 'jszip';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { RELEASE_CONFIG } from '../config/releaseConfig';
import {
  AppSettingsConfig,
  ProjectState,
  SavedProjectSummary,
} from '../types/studio';
import { classifyProjectRecord } from './projectClassification';
import {
  auditStoredProjects,
  createMigrationBackupBundle,
  migrateRecordNonDestructive,
  MigrationAuditReport,
  MigrationBackupBundle,
  RawStoredRecord,
  verifyMigrationBackupBundle,
} from './projectMigration';
import { mergeProjectSummaries, selectNewestProject } from './projectReconciliation';
import { serializeProjectSave } from './projectSaveQueue';
import {
  deleteSavedProject as deleteLocalStorageProject,
  listSavedProjects as listLocalStorageProjects,
  loadProjectById as loadLocalStorageProject,
  normalizeVisualProject,
  PROJECT_DATA_PREFIX,
  PROJECTS_INDEX_KEY,
  saveProjectToStorage as saveLocalStorageProject,
} from './studioReducer';

const DB_NAME = 'forma_design_studio_db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const STORE_SETTINGS = 'settings';
const SETTINGS_KEY = 'app_settings_v1';
const MIGRATION_BACKUP_KEY = 'forma_migration_backup_v1';
const QUARANTINED_RECORDS_KEY = 'forma_quarantined_records_v1';
const ANDROID_PROJECTS_DIR = 'FormaStudio/projects';

export interface QuarantinedRecordEntry {
  id: string;
  quarantinedAt: string;
  raw: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeProjectId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function summarizeIfUiProject(raw: unknown): SavedProjectSummary | null {
  const classification = classifyProjectRecord(raw);
  if (!classification.containsUiDesignData || !isRecord(raw) || !isRecord(raw.metadata)) {
    return null;
  }
  const id = typeof raw.metadata.id === 'string' ? raw.metadata.id : '';
  if (!id) return null;
  const pages = Array.isArray(raw.pages) ? raw.pages : [];
  const approval = isRecord(raw.approval) ? raw.approval : {};
  return {
    id,
    name: typeof raw.metadata.name === 'string' && raw.metadata.name.trim() ? raw.metadata.name : 'Untitled Project',
    category:
      typeof raw.metadata.category === 'string' && raw.metadata.category.trim()
        ? raw.metadata.category
        : classification.kind === 'mixed'
        ? 'Legacy UI (Review)'
        : 'UI Design Project',
    updatedAt: typeof raw.metadata.updatedAt === 'string' ? raw.metadata.updatedAt : new Date().toISOString(),
    pageCount: pages.length,
    approvalStatus: approval.status === 'approved' ? 'approved' : 'draft',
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

async function idbGetAllRawProjects(): Promise<unknown[]> {
  try {
    const db = await openStudioDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readonly');
      const req = tx.objectStore(STORE_PROJECTS).getAll();
      req.onsuccess = () => resolve((req.result as unknown[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function idbGetRawProject(id: string): Promise<unknown | null> {
  try {
    const db = await openStudioDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readonly');
      const req = tx.objectStore(STORE_PROJECTS).get(id);
      req.onsuccess = () => resolve((req.result as unknown) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function idbPutRawProject(project: unknown): Promise<boolean> {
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

async function idbGetSetting<T>(key: string): Promise<T | null> {
  try {
    const db = await openStudioDb();
    return await new Promise<T | null>((resolve) => {
      const tx = db.transaction(STORE_SETTINGS, 'readonly');
      const req = tx.objectStore(STORE_SETTINGS).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function idbPutSetting<T>(key: string, value: T): Promise<void> {
  try {
    const db = await openStudioDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_SETTINGS, 'readwrite');
      tx.objectStore(STORE_SETTINGS).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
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
    maxBackupSnapshots: 15,
  };
}

function migrateLegacyReleaseRepository(settings: AppSettingsConfig): AppSettingsConfig {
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
  const stored = await idbGetSetting<Partial<AppSettingsConfig>>(SETTINGS_KEY);
  if (stored) {
    return migrateLegacyReleaseRepository({
      githubOwner: stored.githubOwner || defaults.githubOwner,
      githubRepo: stored.githubRepo || defaults.githubRepo,
      autoCheckUpdates: typeof stored.autoCheckUpdates === 'boolean' ? stored.autoCheckUpdates : defaults.autoCheckUpdates,
      maxBackupSnapshots: typeof stored.maxBackupSnapshots === 'number' ? stored.maxBackupSnapshots : defaults.maxBackupSnapshots,
    });
  }
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppSettingsConfig>;
      return migrateLegacyReleaseRepository({
        githubOwner: parsed.githubOwner || defaults.githubOwner,
        githubRepo: parsed.githubRepo || defaults.githubRepo,
        autoCheckUpdates: typeof parsed.autoCheckUpdates === 'boolean' ? parsed.autoCheckUpdates : defaults.autoCheckUpdates,
        maxBackupSnapshots: typeof parsed.maxBackupSnapshots === 'number' ? parsed.maxBackupSnapshots : defaults.maxBackupSnapshots,
      });
    }
  } catch {
    // ignore
  }
  return defaults;
}

export async function saveAppSettings(next: AppSettingsConfig): Promise<void> {
  const clean: AppSettingsConfig = {
    githubOwner: next.githubOwner,
    githubRepo: next.githubRepo,
    autoCheckUpdates: next.autoCheckUpdates,
    maxBackupSnapshots: next.maxBackupSnapshots,
  };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(clean));
  } catch {
    // ignore
  }
  await idbPutSetting(SETTINGS_KEY, clean);
}

export async function getStorageLocationLabel(): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    return 'Android App Data / Filesystem (FormaStudio/projects) + IndexedDB';
  }
  return 'IndexedDB (forma_design_studio_db) + Local Cache';
}

async function syncLegacyLocalProjectsToDb(): Promise<void> {
  const legacyList = listLocalStorageProjects();
  if (legacyList.length === 0) return;
  for (const item of legacyList) {
    const loaded = loadLocalStorageProject(item.id);
    if (!loaded || !classifyProjectRecord(loaded).containsUiDesignData) continue;
    const existing = (await idbGetRawProject(item.id)) as ProjectState | null;
    const newest = selectNewestProject(
      [existing, loaded].filter((p): p is ProjectState => Boolean(p && isRecord(p) && isRecord(p.metadata)))
    );
    if (newest && newest !== existing) {
      await idbPutRawProject(newest);
    }
  }
}

async function writeAndroidProjectFile(id: string, data: unknown): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    await Filesystem.mkdir({
      path: ANDROID_PROJECTS_DIR,
      directory: Directory.Data,
      recursive: true,
    }).catch(() => undefined);
    await Filesystem.writeFile({
      path: `${ANDROID_PROJECTS_DIR}/${sanitizeProjectId(id)}.forma.json`,
      data: JSON.stringify(data),
      directory: Directory.Data,
      encoding: Encoding.UTF8,
    });
    return true;
  } catch {
    return false;
  }
}

export function saveProjectPersistent(project: ProjectState): Promise<void> {
  return serializeProjectSave(project.metadata.id, async () => {
    const stamped: ProjectState = {
      ...project,
      metadata: {
        ...project.metadata,
        applicationType: 'standard',
        updatedAt: new Date().toISOString(),
      },
    };

    const cacheSaved = saveLocalStorageProject(stamped);
    const indexedDbSaved = await idbPutRawProject(stamped);
    const platformSaved = await writeAndroidProjectFile(stamped.metadata.id, stamped);

    if (!cacheSaved && !indexedDbSaved && !platformSaved) {
      throw new Error('Project could not be saved to any available storage location.');
    }
  });
}

export async function listProjectsPersistent(): Promise<SavedProjectSummary[]> {
  const catalogs: SavedProjectSummary[][] = [];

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
          const parsed = JSON.parse(file.data) as unknown;
          const summary = summarizeIfUiProject(parsed);
          if (summary) {
            nativeSummaries.push(summary);
            const existing = await idbGetRawProject(summary.id);
            const newest = selectNewestProject(
              [existing, parsed].filter(
                (item): item is ProjectState => Boolean(item && isRecord(item) && isRecord(item.metadata))
              ),
              summary.id
            );
            if (newest && newest !== existing) {
              await idbPutRawProject(newest);
            }
          }
        } catch {
          // Skip unreadable file without hiding other saved projects.
        }
      }
    } catch {
      // Missing native directory is normal on a fresh install.
    }
    catalogs.push(nativeSummaries);
  }

  await syncLegacyLocalProjectsToDb();
  const dbProjects = await idbGetAllRawProjects();
  catalogs.push(
    dbProjects.map(summarizeIfUiProject).filter((s): s is SavedProjectSummary => s !== null)
  );

  // Guard localStorage summaries against raw GIS-only/code-only records
  const lsSummaries: SavedProjectSummary[] = [];
  for (const item of listLocalStorageProjects()) {
    try {
      const rawStr = localStorage.getItem(PROJECT_DATA_PREFIX + item.id);
      if (!rawStr) {
        lsSummaries.push(item);
        continue;
      }
      const parsed = JSON.parse(rawStr) as unknown;
      const summary = summarizeIfUiProject(parsed);
      if (summary) lsSummaries.push(summary);
    } catch {
      // Ignore corrupt entry
    }
  }
  catalogs.push(lsSummaries);

  return mergeProjectSummaries(catalogs);
}

export async function loadProjectPersistent(id: string): Promise<ProjectState | null> {
  const candidates: ProjectState[] = [];

  const pushIfUi = (raw: unknown) => {
    const cls = classifyProjectRecord(raw);
    if (!cls.containsUiDesignData || !isRecord(raw) || !isRecord(raw.metadata)) return;
    if (raw.metadata.id === id) {
      candidates.push(raw as unknown as ProjectState);
    }
  };

  if (Capacitor.isNativePlatform()) {
    try {
      const file = await Filesystem.readFile({
        path: `${ANDROID_PROJECTS_DIR}/${sanitizeProjectId(id)}.forma.json`,
        directory: Directory.Data,
        encoding: Encoding.UTF8,
      });
      if (typeof file.data === 'string') {
        pushIfUi(JSON.parse(file.data));
      }
    } catch {
      // Continue to IndexedDB and localStorage.
    }
  }

  pushIfUi(await idbGetRawProject(id));

  try {
    const rawLs = localStorage.getItem(PROJECT_DATA_PREFIX + id);
    if (rawLs) pushIfUi(JSON.parse(rawLs));
  } catch {
    // Ignore
  }

  const newest = selectNewestProject(candidates, id);
  if (!newest) return null;
  // Normalize in memory without overwriting the raw record on disk until user explicitly saves/migrates.
  return normalizeVisualProject(newest);
}

export async function deleteProjectPersistent(id: string): Promise<void> {
  deleteLocalStorageProject(id);
  await idbDeleteProject(id);

  if (Capacitor.isNativePlatform()) {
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

export async function listRawStoredRecords(): Promise<RawStoredRecord[]> {
  const records: RawStoredRecord[] = [];

  if (Capacitor.isNativePlatform()) {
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
          const parsed = JSON.parse(file.data) as unknown;
          const id =
            isRecord(parsed) && isRecord(parsed.metadata) && typeof parsed.metadata.id === 'string'
              ? parsed.metadata.id
              : name.replace(/\.forma\.json$/, '');
          records.push({ id, source: 'android_fs', raw: parsed });
        } catch {
          records.push({ id: name, source: 'android_fs', raw: null });
        }
      }
    } catch {
      // Fresh install
    }
  }

  const dbItems = await idbGetAllRawProjects();
  for (let i = 0; i < dbItems.length; i++) {
    const raw = dbItems[i];
    const id =
      isRecord(raw) && isRecord(raw.metadata) && typeof raw.metadata.id === 'string'
        ? raw.metadata.id
        : `idb_unknown_${i}`;
    records.push({ id, source: 'indexeddb', raw });
  }

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(PROJECT_DATA_PREFIX)) continue;
      const fallbackId = key.slice(PROJECT_DATA_PREFIX.length);
      const rawStr = localStorage.getItem(key);
      if (!rawStr) continue;
      try {
        const parsed = JSON.parse(rawStr) as unknown;
        const id =
          isRecord(parsed) && isRecord(parsed.metadata) && typeof parsed.metadata.id === 'string'
            ? parsed.metadata.id
            : fallbackId;
        records.push({ id, source: 'localstorage', raw: parsed });
      } catch {
        records.push({ id: fallbackId, source: 'localstorage', raw: null });
      }
    }
  } catch {
    // Ignore storage access errors
  }

  return records;
}

export async function saveLocalMigrationBackup(bundle: MigrationBackupBundle): Promise<void> {
  await idbPutSetting(MIGRATION_BACKUP_KEY, bundle);
  try {
    localStorage.setItem(MIGRATION_BACKUP_KEY, JSON.stringify(bundle));
  } catch {
    // IndexedDB retains large backups when localStorage quota is exceeded.
  }
}

export async function loadLocalMigrationBackup(): Promise<MigrationBackupBundle | null> {
  const fromIdb = await idbGetSetting<MigrationBackupBundle>(MIGRATION_BACKUP_KEY);
  if (fromIdb) return fromIdb;
  try {
    const raw = localStorage.getItem(MIGRATION_BACKUP_KEY);
    if (raw) return JSON.parse(raw) as MigrationBackupBundle;
  } catch {
    // Ignore
  }
  return null;
}

export async function listQuarantinedRecords(): Promise<QuarantinedRecordEntry[]> {
  const fromIdb = await idbGetSetting<QuarantinedRecordEntry[]>(QUARANTINED_RECORDS_KEY);
  if (Array.isArray(fromIdb)) return fromIdb;
  try {
    const raw = localStorage.getItem(QUARANTINED_RECORDS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as QuarantinedRecordEntry[]) : [];
    }
  } catch {
    // Ignore
  }
  return [];
}

export async function saveQuarantinedRecord(id: string, raw: unknown): Promise<void> {
  const existing = await listQuarantinedRecords();
  if (existing.some((entry) => entry.id === id)) return;
  const next: QuarantinedRecordEntry[] = [
    ...existing,
    {
      id,
      quarantinedAt: new Date().toISOString(),
      raw: JSON.parse(JSON.stringify(raw ?? null)) as unknown,
    },
  ];
  await idbPutSetting(QUARANTINED_RECORDS_KEY, next);
  try {
    localStorage.setItem(QUARANTINED_RECORDS_KEY, JSON.stringify(next));
  } catch {
    // IndexedDB retains quarantine if localStorage is full.
  }
}

export async function runStorageMigrationAudit(): Promise<{
  records: RawStoredRecord[];
  audit: MigrationAuditReport;
  hasBackup: boolean;
  lastBackupAt: string | null;
}> {
  const [records, backup] = await Promise.all([
    listRawStoredRecords(),
    loadLocalMigrationBackup(),
  ]);
  const audit = auditStoredProjects(records);
  return {
    records,
    audit,
    hasBackup: Boolean(backup),
    lastBackupAt: backup?.createdAt || null,
  };
}

/**
 * Creates and verifies a full baseline backup FIRST, then safely migrates UI data
 * from mixed legacy records while quarantining originals. Never deletes GIS-only,
 * code-only, or unclassified records.
 */
export async function migrateStoredUiProjectsSafe(): Promise<{
  migrated: number;
  quarantined: number;
  skipped: number;
  unchangedUi: number;
  backupCreatedAt: string;
}> {
  const records = await listRawStoredRecords();
  const bundle = await createMigrationBackupBundle(records, RELEASE_CONFIG.version);
  const verified = await verifyMigrationBackupBundle(bundle);
  if (!verified) {
    throw new Error('Baseline backup verification failed. Migration aborted without changing stored data.');
  }
  await saveLocalMigrationBackup(bundle);

  // Deduplicate by project id, keeping newest timestamp
  const newestById = new Map<string, RawStoredRecord>();
  const tsOf = (rec: RawStoredRecord): number => {
    if (!isRecord(rec.raw) || !isRecord(rec.raw.metadata) || typeof rec.raw.metadata.updatedAt !== 'string') {
      return Number.NEGATIVE_INFINITY;
    }
    const parsed = Date.parse(rec.raw.metadata.updatedAt);
    return Number.isFinite(parsed) ? parsed : Number.NEGATIVE_INFINITY;
  };
  for (const rec of records) {
    const prev = newestById.get(rec.id);
    if (!prev || tsOf(rec) > tsOf(prev)) {
      newestById.set(rec.id, rec);
    }
  }

  let migrated = 0;
  let quarantined = 0;
  let skipped = 0;
  let unchangedUi = 0;

  for (const rec of newestById.values()) {
    const result = migrateRecordNonDestructive(rec.raw);
    if (result.status === 'migrated') {
      unchangedUi += 1;
      continue;
    }
    if (result.status === 'migrated_quarantined' && result.project) {
      await saveQuarantinedRecord(rec.id, rec.raw);
      await saveProjectPersistent(result.project);
      migrated += 1;
      quarantined += 1;
      continue;
    }
    await saveQuarantinedRecord(rec.id, rec.raw);
    quarantined += 1;
    skipped += 1;
  }

  return {
    migrated,
    quarantined,
    skipped,
    unchangedUi,
    backupCreatedAt: bundle.createdAt,
  };
}

export async function restoreFromLocalMigrationBackup(): Promise<{ restored: number }> {
  const bundle = await loadLocalMigrationBackup();
  if (!bundle) {
    throw new Error('No local baseline backup snapshot found.');
  }
  const verified = await verifyMigrationBackupBundle(bundle);
  if (!verified) {
    throw new Error('Local backup checksum verification failed. Restore aborted.');
  }

  let restored = 0;
  const restoredSummaries: SavedProjectSummary[] = [];
  const seen = new Set<string>();

  for (const rec of bundle.records) {
    if (!rec.id || seen.has(rec.id)) continue;
    seen.add(rec.id);

    if (isRecord(rec.raw) && isRecord(rec.raw.metadata) && typeof rec.raw.metadata.id === 'string') {
      await idbPutRawProject(rec.raw);
    }
    try {
      localStorage.setItem(PROJECT_DATA_PREFIX + rec.id, JSON.stringify(rec.raw));
    } catch {
      // Continue restoring remaining records
    }
    if (Capacitor.isNativePlatform() && rec.raw !== null) {
      await writeAndroidProjectFile(rec.id, rec.raw);
    }
    const summary = summarizeIfUiProject(rec.raw);
    if (summary) restoredSummaries.push(summary);
    restored += 1;
  }

  try {
    localStorage.setItem(PROJECTS_INDEX_KEY, JSON.stringify(restoredSummaries));
  } catch {
    // Ignore
  }

  return { restored };
}

/**
 * Exports a single UI design project bundle as a ZIP containing forma-project.json.
 */
export async function exportCrossPlatformProjectZip(project: ProjectState): Promise<{
  filename: string;
  blob: Blob;
  base64: string;
}> {
  const zip = new JSZip();
  zip.file('forma-project.json', JSON.stringify(project, null, 2));

  const [base64, blob] = await Promise.all([
    zip.generateAsync({ type: 'base64' }),
    zip.generateAsync({ type: 'blob' }),
  ]);
  const safeSlug =
    project.metadata.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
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
  // Export raw records directly: normalizing here could omit GIS-only, code-only,
  // mixed, or malformed records from a safety backup.
  const [records, quarantined] = await Promise.all([
    listRawStoredRecords(),
    listQuarantinedRecords(),
  ]);
  const zip = new JSZip();
  const manifestRecords: Array<{ id: string; source: RawStoredRecord['source']; file: string }> = [];

  for (let index = 0; index < records.length; index += 1) {
    const record = records[index];
    const file = `records/${sanitizeProjectId(record.id)}.${record.source}.${index + 1}.json`;
    zip.file(file, JSON.stringify(record.raw ?? null, null, 2));
    manifestRecords.push({ id: record.id, source: record.source, file });
  }

  for (const record of quarantined) {
    const file = `quarantine/${sanitizeProjectId(record.id)}.json`;
    zip.file(file, JSON.stringify(record.raw ?? null, null, 2));
  }

  zip.file(
    'backup-manifest.json',
    JSON.stringify(
      {
        format: 'forma-studio-raw-storage-backup',
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        recordCount: records.length,
        quarantinedCount: quarantined.length,
        records: manifestRecords,
        quarantined: quarantined.map((record) => ({
          id: record.id,
          quarantinedAt: record.quarantinedAt,
          file: `quarantine/${sanitizeProjectId(record.id)}.json`,
        })),
      },
      null,
      2
    )
  );

  const [base64, blob] = await Promise.all([
    zip.generateAsync({ type: 'base64' }),
    zip.generateAsync({ type: 'blob' }),
  ]);
  return {
    filename: `forma-studio-backup-${new Date().toISOString().slice(0, 10)}.zip`,
    blob,
    base64,
    count: records.length + quarantined.length,
  };
}
function validateAndNormalizeImportedUi(raw: unknown): ProjectState {
  const cls = classifyProjectRecord(raw);
  if (!cls.containsUiDesignData) {
    throw new Error(
      `This file was classified as "${cls.kind}" and does not contain a Forma UI design project.`
    );
  }
  return normalizeVisualProject(raw);
}

/**
 * Imports a .forma.json or .zip project archive containing forma-project.json.
 */
export async function importCrossPlatformProjectFile(file: File): Promise<ProjectState> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.json')) {
    const text = await file.text();
    const parsed = JSON.parse(text) as unknown;
    return validateAndNormalizeImportedUi(parsed);
  }

  if (lower.endsWith('.zip')) {
    const buf = await file.arrayBuffer();
    const zip = await JSZip.loadAsync(buf);
    const projectJsonFile = zip.file('forma-project.json');
    if (!projectJsonFile) {
      throw new Error('Archive does not contain forma-project.json. Select a valid Forma UI project bundle.');
    }
    const jsonStr = await projectJsonFile.async('string');
    const parsed = JSON.parse(jsonStr) as unknown;
    return validateAndNormalizeImportedUi(parsed);
  }

  throw new Error('Select a .forma.json or .zip Forma project bundle.');
}

function sanitizeExportFilename(raw: string): string {
  const leaf = String(raw || 'export')
    .replace(/[\\/]+/g, '_')
    .replace(/[\u0000-\u001f\u007f<>:"|?*]+/g, '_')
    .replace(/^\.+/, '')
    .trim();
  return leaf || 'forma-export.bin';
}

async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function saveExportedFile(
  blob: Blob,
  filename: string,
  base64?: string
): Promise<{ savedPath: string; native: boolean }> {
  const safeName = sanitizeExportFilename(filename);

  if (Capacitor.isNativePlatform()) {
    const data = base64 || (await blobToBase64(blob));
    const relPath = `FormaStudio/exports/${safeName}`;
    try {
      await Filesystem.writeFile({
        path: relPath,
        data,
        directory: Directory.Documents,
        recursive: true,
      });
      return { savedPath: `Documents/${relPath}`, native: true };
    } catch {
      await Filesystem.writeFile({
        path: relPath,
        data,
        directory: Directory.Data,
        recursive: true,
      });
      return { savedPath: `AppData/${relPath}`, native: true };
    }
  }

  // Trigger synchronously before any await so browser user-gesture download rules remain satisfied.
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { savedPath: safeName, native: false };
}

export function triggerFileDownload(blob: Blob, filename: string, base64?: string): void {
  void saveExportedFile(blob, filename, base64).catch(() => {});
}
