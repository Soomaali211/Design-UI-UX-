import { ProjectState, SavedProjectSummary } from '../types/studio';
import {
  deleteProjectPersistent,
  listProjectsPersistent,
  loadProjectPersistent,
  saveProjectPersistent,
} from '../utils/projectStorage';
import {
  clearRecoveryCheckpoint,
  getPendingRecoveryCheckpoint,
  PendingRecovery,
  ProjectIntegrityResult,
  saveRecoveryCheckpoint,
  StorageLike,
  validateProjectIntegrity,
} from '../utils/recoveryStore';
import { normalizeVisualProject } from '../utils/studioReducer';
import { migrateLegacyDesignTokens } from './DesignTokenManager';
import { migrateLegacyInteractions, pruneDanglingConnections } from './PrototypeGraph';
import { createDefaultVariableCollections } from './VariableRegistry';

export const CURRENT_DOCUMENT_VERSION = 3;

export interface MigrationResult {
  project: ProjectState;
  fromVersion: number;
  toVersion: number;
  migrated: boolean;
}

/**
 * Migrate any v1, v2, or partial v3 document payload cleanly and non-destructively
 * to `CURRENT_DOCUMENT_VERSION` (v3). Never mutates its input.
 */
export function migrateProjectDocument(raw: unknown): MigrationResult {
  const fromVersion =
    raw && typeof raw === 'object' && typeof (raw as { version?: unknown }).version === 'number'
      ? (raw as { version: number }).version
      : 1;
  const normalized = normalizeVisualProject(raw);
  const ensured = ensureV3Subsystems(normalized, raw);
  return {
    project: ensured,
    fromVersion,
    toVersion: ensured.version,
    migrated: fromVersion < CURRENT_DOCUMENT_VERSION,
  };
}

/** Ensure v3 design-system collections, variable bindings, component sets, and prototype graph exist on a project. */
export function ensureV3Subsystems(project: ProjectState, rawSource?: unknown): ProjectState {
  const rawObj = rawSource && typeof rawSource === 'object' ? (rawSource as Record<string, unknown>) : null;
  const hadExplicitCollections =
    rawObj ? rawObj.variableCollections !== undefined : project.variableCollections !== undefined;
  const hadExplicitConnections =
    rawObj ? rawObj.prototypeConnections !== undefined : project.prototypeConnections !== undefined;

  let variableCollections = project.variableCollections;
  let variables = project.variables;
  let activeVariableModes = project.activeVariableModes;

  if (!hadExplicitCollections || !Array.isArray(variableCollections)) {
    const seeded = createDefaultVariableCollections(project.designSystem);
    variableCollections = seeded.collections;
    variables = Array.isArray(variables) && variables.length > 0 ? variables : seeded.variables;
    activeVariableModes = { ...seeded.activeModes, ...(activeVariableModes || {}) };
  } else {
    variables = Array.isArray(variables) ? variables : [];
    const defaults: Record<string, string> = {};
    for (const col of variableCollections) {
      defaults[col.id] = col.defaultModeId;
    }
    activeVariableModes = { ...defaults, ...(activeVariableModes || {}) };
  }

  // Migrate legacy designSystem.tokens once into typed variables without deleting the legacy array.
  if (project.designSystem.tokens && project.designSystem.tokens.length > 0 && variableCollections.length > 0) {
    variables = migrateLegacyDesignTokens(project.designSystem, variableCollections, variables);
  }

  const baseWithVars: ProjectState = {
    ...project,
    version: Math.max(project.version || 1, CURRENT_DOCUMENT_VERSION),
    componentSets: Array.isArray(project.componentSets) ? project.componentSets : [],
    variableCollections,
    variables,
    activeVariableModes,
    enabledLibraryIds: Array.isArray(project.enabledLibraryIds) ? project.enabledLibraryIds : [],
    libraryLinks: project.libraryLinks && typeof project.libraryLinks === 'object' ? project.libraryLinks : {},
  };

  const prototypeConnections =
    hadExplicitConnections && Array.isArray(project.prototypeConnections)
      ? project.prototypeConnections
      : migrateLegacyInteractions({ ...baseWithVars, prototypeConnections: [] });

  return pruneDanglingConnections({
    ...baseWithVars,
    prototypeConnections,
  });
}

export function serializeDocument(project: ProjectState): string {
  return JSON.stringify(project);
}

export function deserializeDocument(rawJson: string): {
  ok: boolean;
  project?: ProjectState;
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    const { project } = migrateProjectDocument(parsed);
    const integrity = validateProjectIntegrity(project);
    if (!integrity.valid) {
      return { ok: false, error: integrity.issues[0] || 'Invalid project document.' };
    }
    return { ok: true, project };
  } catch {
    return { ok: false, error: 'Could not parse document JSON.' };
  }
}

export function validateDocumentIntegrity(project: ProjectState): ProjectIntegrityResult {
  return validateProjectIntegrity(project);
}

export async function saveDocument(project: ProjectState): Promise<void> {
  await saveProjectPersistent({
    ...project,
    version: Math.max(project.version || 1, CURRENT_DOCUMENT_VERSION),
  });
}

export async function loadDocument(id: string): Promise<ProjectState | null> {
  const loaded = await loadProjectPersistent(id);
  if (!loaded) return null;
  return ensureV3Subsystems(loaded);
}

export async function listDocuments(): Promise<SavedProjectSummary[]> {
  return listProjectsPersistent();
}

export async function deleteDocument(id: string): Promise<void> {
  await deleteProjectPersistent(id);
}

export function saveDocumentCheckpoint(project: ProjectState, storage?: StorageLike | null): boolean {
  return saveRecoveryCheckpoint(project, storage);
}

export function loadPendingDocumentRecovery(
  currentProject: ProjectState | null,
  storage?: StorageLike | null
): PendingRecovery | null {
  const pending = getPendingRecoveryCheckpoint(currentProject, storage);
  if (!pending) return null;
  return {
    ...pending,
    project: ensureV3Subsystems(normalizeVisualProject(pending.project), pending.project),
  };
}

export function clearDocumentCheckpoint(storage?: StorageLike | null): void {
  clearRecoveryCheckpoint(storage);
}
