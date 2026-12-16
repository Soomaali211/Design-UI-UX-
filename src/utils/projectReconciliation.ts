export interface ProjectIdentity {
  metadata: {
    id: string;
    updatedAt?: string;
  };
}

export interface ProjectSummaryIdentity {
  id: string;
  updatedAt?: string;
}

function timestamp(value?: string): number {
  if (!value) return Number.NEGATIVE_INFINITY;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : Number.NEGATIVE_INFINITY;
}

/**
 * Select the newest stored copy of one project.
 * Input order is the deterministic tie-breaker when timestamps are equal/invalid.
 */
export function selectNewestProject<T extends ProjectIdentity>(
  projects: readonly T[],
  expectedId?: string
): T | null {
  let newest: T | null = null;
  let newestTime = Number.NEGATIVE_INFINITY;

  for (const project of projects) {
    const id = project?.metadata?.id;
    if (!id || (expectedId && id !== expectedId)) continue;
    const updatedAt = timestamp(project.metadata.updatedAt);
    if (!newest || updatedAt > newestTime) {
      newest = project;
      newestTime = updatedAt;
    }
  }

  return newest;
}

/**
 * Merge project catalogs from all storage backends without hiding projects
 * that exist only in a secondary or legacy backend.
 */
export function mergeProjectSummaries<T extends ProjectSummaryIdentity>(
  groups: readonly (readonly T[])[]
): T[] {
  const byId = new Map<string, T>();

  for (const group of groups) {
    for (const summary of group) {
      if (!summary?.id) continue;
      const existing = byId.get(summary.id);
      if (!existing || timestamp(summary.updatedAt) > timestamp(existing.updatedAt)) {
        byId.set(summary.id, summary);
      }
    }
  }

  return [...byId.values()].sort((a, b) => timestamp(b.updatedAt) - timestamp(a.updatedAt));
}
