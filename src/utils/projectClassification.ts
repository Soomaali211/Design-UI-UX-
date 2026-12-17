export type ProjectKind = 'ui' | 'gis' | 'code' | 'mixed' | 'unclassified';

export interface ProjectClassification {
  kind: ProjectKind;
  isUiDesignProject: boolean;
  containsUiDesignData: boolean;
  hasUiDocument: boolean;
  hasGisPayload: boolean;
  hasCodePayload: boolean;
  reasons: string[];
}

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasUiDocumentShape(value: UnknownRecord): boolean {
  const metadata = value.metadata;
  const designSystem = value.designSystem;
  const pages = value.pages;

  if (!isRecord(metadata) || typeof metadata.id !== 'string' || metadata.id.length === 0) {
    return false;
  }

  if (!isRecord(designSystem) || !Array.isArray(pages)) {
    return false;
  }

  // An empty pages array is valid for a newly-created blank UI design project.
  return pages.every((page) => {
    if (!isRecord(page)) return false;
    if (typeof page.id !== 'string' || typeof page.name !== 'string') return false;
    return Array.isArray(page.elements);
  });
}

/**
 * Classifies a saved Forma project without modifying it.
 *
 * This is intentionally conservative: callers must retain mixed and
 * unclassified records for manual review rather than silently discarding them.
 */
export function classifyProjectRecord(value: unknown): ProjectClassification {
  if (!isRecord(value)) {
    return {
      kind: 'unclassified',
      isUiDesignProject: false,
      containsUiDesignData: false,
      hasUiDocument: false,
      hasGisPayload: false,
      hasCodePayload: false,
      reasons: ['Project record is not a JSON object.'],
    };
  }

  const metadata = isRecord(value.metadata) ? value.metadata : {};
  const applicationType = metadata.applicationType;
  const hasUiDocument = hasUiDocumentShape(value);
  const legacyPayload = isRecord(value.legacyPayload) ? value.legacyPayload : {};
  const hasGisPayload =
    applicationType === 'gis' || isRecord(value.gis) || isRecord(legacyPayload.gis);
  const hasCodePayload =
    applicationType === 'code' || isRecord(value.codeProject) || isRecord(legacyPayload.codeProject);
  const reasons: string[] = [];

  if (hasUiDocument) reasons.push('Contains a valid UI design document structure.');
  if (hasGisPayload) reasons.push('Contains an explicit GIS project marker or GIS payload.');
  if (hasCodePayload) reasons.push('Contains an explicit code project marker or code payload.');

  if (hasUiDocument && (hasGisPayload || hasCodePayload)) {
    return {
      kind: 'mixed',
      isUiDesignProject: false,
      containsUiDesignData: true,
      hasUiDocument,
      hasGisPayload,
      hasCodePayload,
      reasons: [...reasons, 'Contains UI design data alongside non-UI project data; preserve UI data and quarantine the original record for review.'],
    };
  }

  if (hasUiDocument) {
    return {
      kind: 'ui',
      isUiDesignProject: true,
      containsUiDesignData: true,
      hasUiDocument,
      hasGisPayload,
      hasCodePayload,
      reasons,
    };
  }

  if (hasGisPayload && hasCodePayload) {
    return {
      kind: 'mixed',
      isUiDesignProject: false,
      containsUiDesignData: false,
      hasUiDocument,
      hasGisPayload,
      hasCodePayload,
      reasons: [...reasons, 'Contains both GIS and code data but no validated UI design document.'],
    };
  }

  if (hasGisPayload) {
    return {
      kind: 'gis',
      isUiDesignProject: false,
      containsUiDesignData: false,
      hasUiDocument,
      hasGisPayload,
      hasCodePayload,
      reasons,
    };
  }

  if (hasCodePayload) {
    return {
      kind: 'code',
      isUiDesignProject: false,
      containsUiDesignData: false,
      hasUiDocument,
      hasGisPayload,
      hasCodePayload,
      reasons,
    };
  }

  return {
    kind: 'unclassified',
    isUiDesignProject: false,
    containsUiDesignData: false,
    hasUiDocument,
    hasGisPayload,
    hasCodePayload,
    reasons: [...reasons, 'Insufficient metadata or document structure to safely classify this record.'],
  };
}

/** Returns true only for pure UI projects; mixed records need migration review. */
export function isPureUiDesignProject(value: unknown): boolean {
  return classifyProjectRecord(value).isUiDesignProject;
}
