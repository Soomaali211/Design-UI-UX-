import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import {
  ComponentSetDef,
  DesignLibrary,
  DesignVariable,
  LibraryComponentDiff,
  LibraryConflictResolution,
  LibraryDiffSummary,
  LibraryStorageAdapter,
  ProjectState,
  ReusableComponent,
  VariableCollection,
} from '../types/studio';
import { uid } from '../utils/defaults';
import { computeCheckpointChecksum, StorageLike } from '../utils/recoveryStore';
import { getComponentDependencies, searchComponents } from './ComponentRegistry';
import { createInstanceElements, syncMainComponentToInstances } from './ComponentResolver';
import { isVariableAlias } from './VariableRegistry';
import { getVariableAliasDependencies } from './VariableResolver';

export const LIBRARIES_STORAGE_KEY = 'forma_design_libraries_v1';
const LIBRARIES_IDB_KEY = 'design_libraries_v1';
const IDB_NAME = 'forma_design_studio_db';
const IDB_SETTINGS_STORE = 'settings';
const ANDROID_LIBRARIES_DIR = 'FormaStudio/libraries';
const ANDROID_LIBRARIES_FILE = `${ANDROID_LIBRARIES_DIR}/libraries.json`;

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** Deterministic content hash for detecting whether an imported component changed locally or upstream. */
export function computeComponentSnapshotHash(comp: ReusableComponent): string {
  const canonical = {
    name: comp.name,
    category: comp.category,
    description: comp.description || '',
    template: comp.template,
    childTemplates: comp.childTemplates || [],
    variants: comp.variants || [],
    properties: comp.properties || [],
    interactions: comp.interactions || [],
  };
  return computeCheckpointChecksum(JSON.stringify(canonical));
}

function getDefaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

async function idbReadLibraries(): Promise<DesignLibrary[] | null> {
  try {
    if (typeof indexedDB === 'undefined') return null;
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains('projects')) {
          d.createObjectStore('projects', { keyPath: 'metadata.id' });
        }
        if (!d.objectStoreNames.contains(IDB_SETTINGS_STORE)) {
          d.createObjectStore(IDB_SETTINGS_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_SETTINGS_STORE, 'readonly');
      const req = tx.objectStore(IDB_SETTINGS_STORE).get(LIBRARIES_IDB_KEY);
      req.onsuccess = () => resolve(Array.isArray(req.result) ? (req.result as DesignLibrary[]) : null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function idbWriteLibraries(libraries: DesignLibrary[]): Promise<void> {
  try {
    if (typeof indexedDB === 'undefined') return;
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains('projects')) {
          d.createObjectStore('projects', { keyPath: 'metadata.id' });
        }
        if (!d.objectStoreNames.contains(IDB_SETTINGS_STORE)) {
          d.createObjectStore(IDB_SETTINGS_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_SETTINGS_STORE, 'readwrite');
      tx.objectStore(IDB_SETTINGS_STORE).put(libraries, LIBRARIES_IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore IDB failure in restricted contexts
  }
}

async function nativeReadLibraries(): Promise<DesignLibrary[] | null> {
  try {
    if (!Capacitor.isNativePlatform()) return null;
    const res = await Filesystem.readFile({
      path: ANDROID_LIBRARIES_FILE,
      directory: Directory.Data,
      encoding: Encoding.UTF8,
    });
    const parsed = JSON.parse(String(res.data));
    return Array.isArray(parsed) ? (parsed as DesignLibrary[]) : null;
  } catch {
    return null;
  }
}

async function nativeWriteLibraries(libraries: DesignLibrary[]): Promise<void> {
  try {
    if (!Capacitor.isNativePlatform()) return;
    await Filesystem.mkdir({ path: ANDROID_LIBRARIES_DIR, directory: Directory.Data, recursive: true }).catch(() => {});
    await Filesystem.writeFile({
      path: ANDROID_LIBRARIES_FILE,
      directory: Directory.Data,
      encoding: Encoding.UTF8,
      data: JSON.stringify(libraries),
    });
  } catch {
    // Ignore native write errors
  }
}

/** Local persistent library adapter backed by localStorage, IndexedDB, and Capacitor Android Filesystem. */
export class LocalLibraryStorageAdapter implements LibraryStorageAdapter {
  private readonly storage: StorageLike | null;
  private readonly useExtendedStores: boolean;

  constructor(storage?: StorageLike | null, useExtendedStores = true) {
    this.storage = storage === undefined ? getDefaultStorage() : storage;
    this.useExtendedStores = useExtendedStores && storage === undefined;
  }

  async listLibraries(): Promise<DesignLibrary[]> {
    let fromLs: DesignLibrary[] = [];
    if (this.storage) {
      try {
        const raw = this.storage.getItem(LIBRARIES_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) fromLs = parsed as DesignLibrary[];
        }
      } catch {
        fromLs = [];
      }
    }
    if (!this.useExtendedStores) return fromLs;

    const [fromIdb, fromNative] = await Promise.all([idbReadLibraries(), nativeReadLibraries()]);
    const merged = new Map<string, DesignLibrary>();
    for (const list of [fromLs, fromIdb || [], fromNative || []]) {
      for (const lib of list) {
        if (!lib || typeof lib.id !== 'string') continue;
        const prev = merged.get(lib.id);
        if (!prev || lib.version > prev.version || (lib.version === prev.version && lib.updatedAt > prev.updatedAt)) {
          merged.set(lib.id, lib);
        }
      }
    }
    return Array.from(merged.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  private async writeAll(libraries: DesignLibrary[]): Promise<void> {
    if (this.storage) {
      try {
        this.storage.setItem(LIBRARIES_STORAGE_KEY, JSON.stringify(libraries));
      } catch {
        // Ignore quota errors; IDB/native remain durable
      }
    }
    if (this.useExtendedStores) {
      await Promise.all([idbWriteLibraries(libraries), nativeWriteLibraries(libraries)]);
    }
  }

  async saveLibrary(library: DesignLibrary): Promise<void> {
    const all = await this.listLibraries();
    const exists = all.some((l) => l.id === library.id);
    const next = exists ? all.map((l) => (l.id === library.id ? library : l)) : [library, ...all];
    await this.writeAll(next);
  }

  async deleteLibrary(libraryId: string): Promise<void> {
    const all = await this.listLibraries();
    await this.writeAll(all.filter((l) => l.id !== libraryId));
  }
}

/** Deterministic in-memory adapter for tests and previews. */
export class InMemoryLibraryStorageAdapter implements LibraryStorageAdapter {
  private items: DesignLibrary[] = [];
  constructor(seed: DesignLibrary[] = []) {
    this.items = deepClone(seed);
  }
  async listLibraries(): Promise<DesignLibrary[]> {
    return deepClone(this.items);
  }
  async saveLibrary(library: DesignLibrary): Promise<void> {
    const copy = deepClone(library);
    const idx = this.items.findIndex((l) => l.id === copy.id);
    if (idx >= 0) this.items[idx] = copy;
    else this.items.unshift(copy);
  }
  async deleteLibrary(libraryId: string): Promise<void> {
    this.items = this.items.filter((l) => l.id !== libraryId);
  }
}

export const defaultLibraryStorage = new LocalLibraryStorageAdapter();

/** Publish a project's components, component sets, and variables as a versioned reusable local library. */
export function publishProjectAsLibrary(
  project: ProjectState,
  options: { name: string; description?: string; changelog?: string; includeVariables?: boolean },
  existingLibrary?: DesignLibrary
): DesignLibrary {
  const now = new Date().toISOString();
  const libId = existingLibrary?.id || uid('lib');
  const nextVersion = existingLibrary ? existingLibrary.version + 1 : 1;

  const components: ReusableComponent[] = project.reusableComponents.map((comp) => {
    const cloned = deepClone(comp);
    cloned.libraryId = libId;
    cloned.libraryComponentId = comp.libraryComponentId || comp.id;
    cloned.libraryVersion = nextVersion;
    cloned.version = comp.version || nextVersion;
    cloned.librarySnapshotHash = computeComponentSnapshotHash(cloned);
    delete cloned.mainElementId;
    delete cloned.mainPageId;
    return cloned;
  });

  const componentSets: ComponentSetDef[] = deepClone(project.componentSets || []);
  const includeVars = options.includeVariables !== false;
  const variableCollections: VariableCollection[] = includeVars
    ? deepClone(project.variableCollections || []).map((c) => ({ ...c, isShared: true, libraryId: libId }))
    : [];
  const variables: DesignVariable[] = includeVars
    ? deepClone(project.variables || [])
        .filter((v) => !v.hiddenFromPublishing)
        .map((v) => ({ ...v, isShared: true, libraryId: libId, libraryVariableId: v.libraryVariableId || v.id }))
    : [];

  return {
    id: libId,
    name: options.name.trim() || `${project.metadata.name} Library`,
    description: options.description?.trim() ?? existingLibrary?.description ?? '',
    version: nextVersion,
    sourceProjectId: project.metadata.id,
    publishedAt: existingLibrary?.publishedAt || now,
    updatedAt: now,
    changelog: options.changelog?.trim() || undefined,
    components,
    componentSets,
    variableCollections,
    variables,
  };
}

export function enableLibraryInProject(project: ProjectState, libraryId: string): ProjectState {
  const current = project.enabledLibraryIds || [];
  if (current.includes(libraryId)) return project;
  return { ...project, enabledLibraryIds: [...current, libraryId] };
}

export function disableLibraryInProject(project: ProjectState, libraryId: string): ProjectState {
  const current = project.enabledLibraryIds || [];
  if (!current.includes(libraryId)) return project;
  return { ...project, enabledLibraryIds: current.filter((id) => id !== libraryId) };
}

export interface LibraryComponentSearchHit {
  library: DesignLibrary;
  component: ReusableComponent;
}

export function searchEnabledLibraryComponents(
  libraries: readonly DesignLibrary[],
  enabledLibraryIds: readonly string[],
  query: string
): LibraryComponentSearchHit[] {
  const enabledSet = new Set(enabledLibraryIds);
  const hits: LibraryComponentSearchHit[] = [];
  for (const lib of libraries) {
    if (!enabledSet.has(lib.id)) continue;
    for (const comp of searchComponents(lib.components, query)) {
      hits.push({ library: lib, component: comp });
    }
  }
  return hits;
}

function collectReferencedVariableIds(comp: ReusableComponent): string[] {
  const ids = new Set<string>();
  const scan = (bindings?: Record<string, string | undefined>) => {
    if (!bindings) return;
    for (const vid of Object.values(bindings)) {
      if (vid) ids.add(vid);
    }
  };
  scan(comp.template.variableBindings);
  for (const child of comp.childTemplates || []) {
    scan(child.element.variableBindings);
  }
  return Array.from(ids);
}

/**
 * Import a component from a library (including its transitive component dependencies and referenced variables)
 * and optionally insert an instance onto the target/active page.
 */
export function insertLibraryComponentIntoProject(
  project: ProjectState,
  library: DesignLibrary,
  libraryComponentId: string,
  options: { insertInstance?: boolean; pageId?: string; x?: number; y?: number } = {}
): { project: ProjectState; localComponentId: string; insertedElementId?: string } | null {
  const targetLibComp = library.components.find(
    (c) => (c.libraryComponentId || c.id) === libraryComponentId || c.id === libraryComponentId
  );
  if (!targetLibComp) return null;

  const depIds = getComponentDependencies(library.components, targetLibComp.id);
  const neededLibIds = [...depIds, targetLibComp.id];
  const libCompById = new Map(library.components.map((c) => [c.id, c]));

  let nextComponents = [...project.reusableComponents];
  let nextCollections = [...(project.variableCollections || [])];
  let nextVariables = [...(project.variables || [])];
  const nextActiveModes = { ...(project.activeVariableModes || {}) };
  const libIdToLocalId = new Map<string, string>();
  const now = new Date().toISOString();

  // Map already-imported components from this library
  for (const local of nextComponents) {
    if (local.libraryId === library.id && local.libraryComponentId) {
      libIdToLocalId.set(local.libraryComponentId, local.id);
    }
  }

  // Import referenced library variables + aliases + their collections
  const refVarIds = new Set<string>();
  for (const lid of neededLibIds) {
    const lc = libCompById.get(lid);
    if (!lc) continue;
    for (const vid of collectReferencedVariableIds(lc)) {
      refVarIds.add(vid);
      for (const aliasDep of getVariableAliasDependencies(library.variables, vid)) {
        refVarIds.add(aliasDep);
      }
    }
  }

  const varIdMap = new Map<string, string>();
  for (const lv of nextVariables) {
    if (lv.libraryId === library.id && lv.libraryVariableId) {
      varIdMap.set(lv.libraryVariableId, lv.id);
    }
  }

  for (const vid of refVarIds) {
    const libVar = library.variables.find((v) => v.id === vid || v.libraryVariableId === vid);
    if (!libVar) continue;
    const libCol = library.variableCollections.find((c) => c.id === libVar.collectionId);
    let localColId = libVar.collectionId;
    if (libCol) {
      const existingCol = nextCollections.find(
        (c) => (c.libraryId === library.id && c.name === libCol.name) || c.id === libCol.id
      );
      if (existingCol) {
        localColId = existingCol.id;
      } else {
        const clonedCol = deepClone(libCol);
        clonedCol.id = uid('vc');
        clonedCol.libraryId = library.id;
        clonedCol.isShared = true;
        nextCollections = [...nextCollections, clonedCol];
        nextActiveModes[clonedCol.id] = clonedCol.defaultModeId;
        localColId = clonedCol.id;
      }
    }

    const existingVar = nextVariables.find(
      (v) => v.id === libVar.id || (v.libraryId === library.id && v.libraryVariableId === (libVar.libraryVariableId || libVar.id))
    );
    if (existingVar) {
      varIdMap.set(libVar.id, existingVar.id);
    } else {
      const clonedVar = deepClone(libVar);
      clonedVar.id = uid('var');
      clonedVar.collectionId = localColId;
      clonedVar.libraryId = library.id;
      clonedVar.libraryVariableId = libVar.libraryVariableId || libVar.id;
      clonedVar.isShared = true;
      nextVariables = [...nextVariables, clonedVar];
      varIdMap.set(libVar.id, clonedVar.id);
    }
  }

  // Remap alias references among newly imported variables
  if (varIdMap.size > 0) {
    nextVariables = nextVariables.map((v) => {
      if (v.libraryId !== library.id) return v;
      const nextVals = { ...v.valuesByMode };
      for (const [mId, val] of Object.entries(nextVals)) {
        if (isVariableAlias(val) && varIdMap.has(val.id)) {
          nextVals[mId] = { type: 'VARIABLE_ALIAS', id: varIdMap.get(val.id)! };
        }
      }
      return { ...v, valuesByMode: nextVals };
    });
  }

  const remapBindings = (bindings?: Record<string, string | undefined>) => {
    if (!bindings) return undefined;
    const out: Record<string, string> = {};
    for (const [k, vid] of Object.entries(bindings)) {
      if (!vid) continue;
      out[k] = varIdMap.get(vid) || vid;
    }
    return Object.keys(out).length > 0 ? out : undefined;
  };

  // Pre-assign IDs for components being imported
  for (const lid of neededLibIds) {
    const lc = libCompById.get(lid);
    if (!lc) continue;
    const canonicalLibCompId = lc.libraryComponentId || lc.id;
    if (!libIdToLocalId.has(canonicalLibCompId) && !libIdToLocalId.has(lc.id)) {
      const newLocalId = uid('rc');
      libIdToLocalId.set(canonicalLibCompId, newLocalId);
      libIdToLocalId.set(lc.id, newLocalId);
    }
  }

  for (const lid of neededLibIds) {
    const lc = libCompById.get(lid);
    if (!lc) continue;
    const canonicalLibCompId = lc.libraryComponentId || lc.id;
    const localId = libIdToLocalId.get(canonicalLibCompId) || libIdToLocalId.get(lc.id)!;
    if (nextComponents.some((c) => c.id === localId)) continue;

    const cloned = deepClone(lc);
    cloned.id = localId;
    cloned.libraryId = library.id;
    cloned.libraryComponentId = canonicalLibCompId;
    cloned.libraryVersion = library.version;
    cloned.template.variableBindings = remapBindings(cloned.template.variableBindings);
    if (cloned.childTemplates) {
      cloned.childTemplates = cloned.childTemplates.map((ct) => ({
        ...ct,
        element: {
          ...ct.element,
          sourceComponentId: ct.element.sourceComponentId
            ? libIdToLocalId.get(ct.element.sourceComponentId) || ct.element.sourceComponentId
            : undefined,
          variableBindings: remapBindings(ct.element.variableBindings),
        },
      }));
    }
    if (cloned.dependencies) {
      cloned.dependencies = cloned.dependencies.map((d) => libIdToLocalId.get(d) || d);
    }
    cloned.librarySnapshotHash = computeComponentSnapshotHash(cloned);
    cloned.updatedAt = now;
    nextComponents = [cloned, ...nextComponents];
  }

  const localComponentId =
    libIdToLocalId.get(targetLibComp.libraryComponentId || targetLibComp.id) ||
    libIdToLocalId.get(targetLibComp.id)!;

  let working: ProjectState = enableLibraryInProject(
    {
      ...project,
      reusableComponents: nextComponents,
      variableCollections: nextCollections,
      variables: nextVariables,
      activeVariableModes: nextActiveModes,
      libraryLinks: {
        ...(project.libraryLinks || {}),
        [library.id]: {
          libraryId: library.id,
          libraryName: library.name,
          libraryVersion: library.version,
          updatedAt: now,
        },
      },
    },
    library.id
  );

  let insertedElementId: string | undefined;
  if (options.insertInstance !== false) {
    const pageId = options.pageId || working.activePageId;
    const page = working.pages.find((p) => p.id === pageId) || working.pages[0];
    if (page) {
      const maxZ = page.elements.reduce((m, e) => Math.max(m, e.zIndex), 0);
      const bottomY = page.elements.reduce((m, e) => Math.max(m, e.frame.y + e.frame.height + 16), 24);
      const spawned = createInstanceElements(working, localComponentId, {
        x: options.x,
        y: options.y !== undefined ? options.y : bottomY,
        startZIndex: maxZ + 1,
      });
      if (spawned) {
        insertedElementId = spawned.root.id;
        working = {
          ...working,
          pages: working.pages.map((p) =>
            p.id === page.id ? { ...p, elements: [...p.elements, ...spawned.elements] } : p
          ),
        };
      }
    }
  }

  return { project: working, localComponentId, insertedElementId };
}

/** Detect broken or missing component dependencies inside a project against available libraries. */
export function detectMissingLibraryDependencies(
  project: ProjectState,
  libraries: readonly DesignLibrary[]
): Array<{ componentId: string; componentName: string; missingId: string; libraryId?: string }> {
  const localIds = new Set(project.reusableComponents.map((c) => c.id));
  const libById = new Map(libraries.map((l) => [l.id, l]));
  const missing: Array<{ componentId: string; componentName: string; missingId: string; libraryId?: string }> = [];

  for (const comp of project.reusableComponents) {
    for (const depId of comp.dependencies || []) {
      if (!localIds.has(depId)) {
        missing.push({
          componentId: comp.id,
          componentName: comp.name,
          missingId: depId,
          libraryId: comp.libraryId,
        });
      }
    }
    if (comp.libraryId && !libById.has(comp.libraryId)) {
      missing.push({
        componentId: comp.id,
        componentName: comp.name,
        missingId: comp.libraryId,
        libraryId: comp.libraryId,
      });
    }
  }
  return missing;
}

/** Compute a versioned diff between the active project and a published library, including conflict detection. */
export function computeLibraryDiff(project: ProjectState, library: DesignLibrary): LibraryDiffSummary {
  const currentVersion = project.libraryLinks?.[library.id]?.libraryVersion || 0;
  const localLinked = project.reusableComponents.filter((c) => c.libraryId === library.id);
  const localByLibCompId = new Map(localLinked.map((c) => [c.libraryComponentId || c.id, c]));
  const incomingByLibCompId = new Map(library.components.map((c) => [c.libraryComponentId || c.id, c]));

  const diffs: LibraryComponentDiff[] = [];
  const missingDependencies: LibraryDiffSummary['missingDependencies'] = [];

  for (const incoming of library.components) {
    const key = incoming.libraryComponentId || incoming.id;
    const incomingHash = incoming.librarySnapshotHash || computeComponentSnapshotHash(incoming);
    const local = localByLibCompId.get(key);

    for (const depId of incoming.dependencies || []) {
      if (!library.components.some((c) => c.id === depId || c.libraryComponentId === depId)) {
        missingDependencies.push({
          componentId: incoming.id,
          componentName: incoming.name,
          missingId: depId,
        });
      }
    }

    if (!local) {
      diffs.push({
        libraryComponentId: key,
        name: incoming.name,
        status: 'added',
        incomingVersion: library.version,
        summary: `New component in ${library.name} v${library.version}`,
      });
      continue;
    }

    const currentLocalHash = computeComponentSnapshotHash(local);
    const baseHash = local.librarySnapshotHash;
    const upstreamChanged = baseHash ? incomingHash !== baseHash : incomingHash !== currentLocalHash;
    const localChanged = Boolean(baseHash && currentLocalHash !== baseHash);

    if (upstreamChanged && localChanged && incomingHash !== currentLocalHash) {
      diffs.push({
        libraryComponentId: key,
        name: incoming.name,
        status: 'conflict',
        localComponentId: local.id,
        localModifiedSinceImport: true,
        incomingVersion: library.version,
        localVersion: local.libraryVersion,
        summary: `Edited both locally and in library v${library.version}`,
      });
    } else if (upstreamChanged || (local.libraryVersion || 0) < library.version && incomingHash !== currentLocalHash) {
      diffs.push({
        libraryComponentId: key,
        name: incoming.name,
        status: 'modified',
        localComponentId: local.id,
        incomingVersion: library.version,
        localVersion: local.libraryVersion,
        summary: `Updated from v${local.libraryVersion || 1} to v${library.version}`,
      });
    }
  }

  for (const local of localLinked) {
    const key = local.libraryComponentId || local.id;
    if (!incomingByLibCompId.has(key)) {
      diffs.push({
        libraryComponentId: key,
        name: local.name,
        status: 'removed',
        localComponentId: local.id,
        incomingVersion: library.version,
        localVersion: local.libraryVersion,
        summary: `Removed from ${library.name} v${library.version} (local copy stays usable)`,
      });
    }
  }

  let addedVariables = 0;
  let updatedVariables = 0;
  const localVars = (project.variables || []).filter((v) => v.libraryId === library.id);
  for (const lv of library.variables) {
    const key = lv.libraryVariableId || lv.id;
    const existing = localVars.find((v) => v.libraryVariableId === key || v.id === lv.id);
    if (!existing) addedVariables++;
    else if (JSON.stringify(existing.valuesByMode) !== JSON.stringify(lv.valuesByMode) || existing.name !== lv.name) {
      updatedVariables++;
    }
  }

  const conflictCount = diffs.filter((d) => d.status === 'conflict').length;
  const hasChanges = diffs.some((d) => d.status !== 'added') || updatedVariables > 0;

  return {
    libraryId: library.id,
    libraryName: library.name,
    currentVersion,
    incomingVersion: library.version,
    components: diffs,
    addedVariables,
    updatedVariables,
    missingDependencies,
    hasChanges,
    conflictCount,
  };
}

/** Apply reviewed library updates with per-component conflict resolution and propagate changes to all instances. */
export function applyLibraryUpdates(
  project: ProjectState,
  library: DesignLibrary,
  resolutions: Record<string, LibraryConflictResolution> = {}
): { project: ProjectState; updatedCount: number; skippedConflicts: number } {
  const diff = computeLibraryDiff(project, library);
  const incomingByKey = new Map(library.components.map((c) => [c.libraryComponentId || c.id, c]));
  const now = new Date().toISOString();

  let working = deepClone(project);
  let updatedCount = 0;
  let skippedConflicts = 0;
  const syncedLocalIds: string[] = [];

  for (const item of diff.components) {
    if (item.status === 'added' || item.status === 'removed') continue;
    if (!item.localComponentId) continue;

    if (item.status === 'conflict') {
      const choice = resolutions[item.libraryComponentId] || 'keep_local';
      if (choice === 'keep_local') {
        skippedConflicts++;
        continue;
      }
    }

    const incoming = incomingByKey.get(item.libraryComponentId);
    if (!incoming) continue;

    working.reusableComponents = working.reusableComponents.map((local) => {
      if (local.id !== item.localComponentId) return local;
      const merged: ReusableComponent = {
        ...local,
        name: incoming.name,
        category: incoming.category,
        description: incoming.description,
        template: deepClone(incoming.template),
        childTemplates: incoming.childTemplates ? deepClone(incoming.childTemplates) : undefined,
        variants: incoming.variants ? deepClone(incoming.variants) : undefined,
        properties: incoming.properties ? deepClone(incoming.properties) : undefined,
        interactions: incoming.interactions ? deepClone(incoming.interactions) : undefined,
        libraryVersion: library.version,
        librarySnapshotHash: incoming.librarySnapshotHash || computeComponentSnapshotHash(incoming),
        updatedAt: now,
        version: (local.version || 1) + 1,
      };
      return merged;
    });
    syncedLocalIds.push(item.localComponentId);
    updatedCount++;
  }

  // Sync updated library variables already imported into this project
  if (diff.updatedVariables > 0 && working.variables) {
    const incomingVarByKey = new Map(library.variables.map((v) => [v.libraryVariableId || v.id, v]));
    working.variables = working.variables.map((localVar) => {
      if (localVar.libraryId !== library.id) return localVar;
      const incoming = incomingVarByKey.get(localVar.libraryVariableId || localVar.id);
      if (!incoming) return localVar;
      return {
        ...localVar,
        name: incoming.name,
        description: incoming.description,
        scopes: [...incoming.scopes],
        valuesByMode: deepClone(incoming.valuesByMode),
        updatedAt: now,
      };
    });
  }

  for (const localId of syncedLocalIds) {
    working = syncMainComponentToInstances(working, localId, { syncFrameSize: true });
  }

  working.libraryLinks = {
    ...(working.libraryLinks || {}),
    [library.id]: {
      libraryId: library.id,
      libraryName: library.name,
      libraryVersion: library.version,
      updatedAt: now,
    },
  };

  return { project: working, updatedCount, skippedConflicts };
}
