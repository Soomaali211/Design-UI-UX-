import { ProjectState } from '../types/studio';

export const RECOVERY_CHECKPOINT_KEY = 'forma_recovery_checkpoint_v1';

export interface RecoveryCheckpoint {
  version: 1;
  projectId: string;
  projectName: string;
  savedAt: string;
  checksum: string;
  payload: string;
}

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/** Deterministic fast FNV-1a 32-bit hex digest for checkpoint integrity verification. */
export function computeCheckpointChecksum(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/** Build a signature comparing project content ignoring `metadata.updatedAt` churn. */
export function projectContentFingerprint(project: ProjectState): string {
  const normalized = {
    ...project,
    metadata: { ...project.metadata, updatedAt: '' },
  };
  return computeCheckpointChecksum(JSON.stringify(normalized));
}

export function saveRecoveryCheckpoint(
  project: ProjectState,
  storage: StorageLike | null = defaultStorage()
): boolean {
  if (!storage) return false;
  try {
    const payload = JSON.stringify(project);
    // Avoid exceeding typical localStorage budgets with huge embedded media.
    if (payload.length > 2_500_000) return false;
    const record: RecoveryCheckpoint = {
      version: 1,
      projectId: project.metadata.id,
      projectName: project.metadata.name || 'Untitled Project',
      savedAt: new Date().toISOString(),
      checksum: computeCheckpointChecksum(payload),
      payload,
    };
    storage.setItem(RECOVERY_CHECKPOINT_KEY, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

export function clearRecoveryCheckpoint(storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(RECOVERY_CHECKPOINT_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export interface PendingRecovery {
  projectId: string;
  projectName: string;
  savedAt: string;
  project: ProjectState;
}

/**
 * Returns a verified recovery checkpoint if one exists, passes checksum integrity,
 * and actually differs from the currently loaded persisted project.
 */
export function getPendingRecoveryCheckpoint(
  currentProject: ProjectState | null,
  storage: StorageLike | null = defaultStorage()
): PendingRecovery | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(RECOVERY_CHECKPOINT_KEY);
    if (!raw) return null;
    const record = JSON.parse(raw) as Partial<RecoveryCheckpoint>;
    if (
      record.version !== 1 ||
      typeof record.payload !== 'string' ||
      typeof record.checksum !== 'string' ||
      typeof record.projectId !== 'string' ||
      typeof record.savedAt !== 'string'
    ) {
      return null;
    }
    if (computeCheckpointChecksum(record.payload) !== record.checksum) {
      return null;
    }
    const parsed = JSON.parse(record.payload) as ProjectState;
    if (!parsed || typeof parsed !== 'object' || !validateProjectIntegrity(parsed).valid) {
      return null;
    }
    if (
      currentProject &&
      currentProject.metadata.id === parsed.metadata.id &&
      projectContentFingerprint(currentProject) === projectContentFingerprint(parsed)
    ) {
      return null;
    }
    return {
      projectId: record.projectId,
      projectName: record.projectName || parsed.metadata.name || 'Untitled Project',
      savedAt: record.savedAt,
      project: parsed,
    };
  } catch {
    return null;
  }
}

export interface ProjectIntegrityResult {
  valid: boolean;
  issues: string[];
}

/**
 * Verify structural document integrity before persisting or restoring a project.
 * Checks schema version, metadata identity, unique page/element IDs, non-cyclic
 * parent references, and finite element frame coordinates/dimensions.
 */
export function validateProjectIntegrity(project: ProjectState): ProjectIntegrityResult {
  const issues: string[] = [];
  if (!project || typeof project !== 'object') {
    return { valid: false, issues: ['Project payload is not an object.'] };
  }
  if (typeof project.version !== 'number' || !Number.isFinite(project.version) || project.version < 1) {
    issues.push('Invalid document schema version.');
  }
  if (!project.metadata || typeof project.metadata.id !== 'string' || !project.metadata.id.trim()) {
    issues.push('Missing project metadata.id.');
  }
  if (!Array.isArray(project.pages) || project.pages.length === 0) {
    issues.push('Project must contain at least one page.');
    return { valid: false, issues };
  }

  const pageIds = new Set<string>();
  for (const page of project.pages) {
    if (!page || typeof page.id !== 'string' || !page.id.trim()) {
      issues.push('Page missing valid id.');
      continue;
    }
    if (pageIds.has(page.id)) {
      issues.push(`Duplicate page id: ${page.id}`);
    }
    pageIds.add(page.id);

    if (!Array.isArray(page.elements)) {
      issues.push(`Page ${page.id} elements must be an array.`);
      continue;
    }
    const byId = new Map<string, (typeof page.elements)[number]>();
    for (const el of page.elements) {
      if (!el || typeof el.id !== 'string' || !el.id.trim()) {
        issues.push(`Page ${page.id} contains an element without an id.`);
        continue;
      }
      if (byId.has(el.id)) {
        issues.push(`Duplicate element id ${el.id} on page ${page.id}.`);
      }
      byId.set(el.id, el);
      const f = el.frame;
      if (
        !f ||
        !Number.isFinite(f.x) ||
        !Number.isFinite(f.y) ||
        !Number.isFinite(f.width) ||
        !Number.isFinite(f.height) ||
        f.width <= 0 ||
        f.height <= 0
      ) {
        issues.push(`Element ${el.id} has invalid frame geometry.`);
      }
    }

    for (const el of byId.values()) {
      if (!el.parentId) continue;
      if (!byId.has(el.parentId)) {
        issues.push(`Element ${el.id} references missing parent ${el.parentId}.`);
        continue;
      }
      const seen = new Set<string>([el.id]);
      let cur = byId.get(el.parentId);
      while (cur) {
        if (seen.has(cur.id)) {
          issues.push(`Cyclic parent hierarchy detected involving ${el.id}.`);
          break;
        }
        seen.add(cur.id);
        cur = cur.parentId ? byId.get(cur.parentId) : undefined;
      }
    }
  }

  if (typeof project.activePageId !== 'string' || !pageIds.has(project.activePageId)) {
    issues.push('activePageId does not match any page in the project.');
  }

  return { valid: issues.length === 0, issues };
}
