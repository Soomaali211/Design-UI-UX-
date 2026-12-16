import JSZip from 'jszip';
import { ProjectState } from '../types/studio';
import { classifyProjectRecord, ProjectKind } from './projectClassification';
import { normalizeVisualProject } from './studioReducer';

export type RawRecordSource = 'android_fs' | 'indexeddb' | 'localstorage';

export interface RawStoredRecord {
  id: string;
  source: RawRecordSource;
  raw: unknown;
}

export interface MigrationAuditEntry {
  id: string;
  name: string;
  source: RawRecordSource;
  kind: ProjectKind;
  containsUiDesignData: boolean;
  hasGisPayload: boolean;
  hasCodePayload: boolean;
  updatedAt: string | null;
  pageCount: number;
  referencedAssetCount: number;
  reasons: string[];
}

export interface MigrationAuditReport {
  totalRawRecords: number;
  uniqueProjectCount: number;
  counts: Record<ProjectKind, number>;
  migratableUiCount: number;
  needsReviewCount: number;
  referencedAssetCount: number;
  entries: MigrationAuditEntry[];
}

export interface MigrationBackupBundle {
  schemaVersion: 1;
  createdAt: string;
  appVersion: string;
  recordCount: number;
  audit: MigrationAuditReport;
  records: RawStoredRecord[];
  checksumSha256: string;
}

export interface MigrationResult {
  status: 'migrated' | 'migrated_quarantined' | 'quarantined_no_ui';
  kind: ProjectKind;
  project?: ProjectState;
  originalPreserved: true;
  message: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseTimestamp(value: string | null): number {
  if (!value) return Number.NEGATIVE_INFINITY;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : Number.NEGATIVE_INFINITY;
}

function countReferencedAssets(raw: unknown): number {
  if (!isRecord(raw) || !Array.isArray(raw.pages)) return 0;
  let count = 0;
  for (const page of raw.pages) {
    if (!isRecord(page) || !Array.isArray(page.elements)) continue;
    for (const el of page.elements) {
      if (!isRecord(el) || !isRecord(el.content)) continue;
      const url = el.content.imageUrl;
      if (typeof url === 'string' && url.trim().length > 0) {
        count += 1;
      }
    }
  }
  return count;
}

function extractRecordMeta(record: RawStoredRecord): {
  name: string;
  updatedAt: string | null;
  pageCount: number;
} {
  if (!isRecord(record.raw)) {
    return { name: record.id || 'Unreadable record', updatedAt: null, pageCount: 0 };
  }
  const meta = isRecord(record.raw.metadata) ? record.raw.metadata : {};
  const name = typeof meta.name === 'string' && meta.name.trim() ? meta.name.trim() : record.id;
  const updatedAt = typeof meta.updatedAt === 'string' ? meta.updatedAt : null;
  const pageCount = Array.isArray(record.raw.pages) ? record.raw.pages.length : 0;
  return { name, updatedAt, pageCount };
}

export async function computeSha256Hex(text: string): Promise<string> {
  try {
    if (typeof globalThis.crypto?.subtle?.digest === 'function') {
      const encoded = new TextEncoder().encode(text);
      const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback below when subtle crypto is unavailable in an insecure context
  }

  // Deterministic 64-bit-style dual FNV-1a fallback when WebCrypto subtle is unavailable.
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `fnv1a:${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Classifies stored raw project records without modifying them.
 * Deduplicates by record id, retaining the newest updatedAt copy per project.
 */
export function auditStoredProjects(records: readonly RawStoredRecord[]): MigrationAuditReport {
  const counts: Record<ProjectKind, number> = {
    ui: 0,
    mixed: 0,
    gis: 0,
    code: 0,
    unclassified: 0,
  };

  const deduped = new Map<string, { record: RawStoredRecord; updatedAt: string | null }>();
  for (const record of records) {
    if (!record?.id) continue;
    const { updatedAt } = extractRecordMeta(record);
    const existing = deduped.get(record.id);
    if (!existing || parseTimestamp(updatedAt) > parseTimestamp(existing.updatedAt)) {
      deduped.set(record.id, { record, updatedAt });
    }
  }

  const entries: MigrationAuditEntry[] = [];
  let migratableUiCount = 0;
  let referencedAssetCount = 0;

  for (const { record, updatedAt } of deduped.values()) {
    const classification = classifyProjectRecord(record.raw);
    const meta = extractRecordMeta(record);
    const assets = countReferencedAssets(record.raw);

    counts[classification.kind] += 1;
    if (classification.containsUiDesignData) migratableUiCount += 1;
    referencedAssetCount += assets;

    entries.push({
      id: record.id,
      name: meta.name,
      source: record.source,
      kind: classification.kind,
      containsUiDesignData: classification.containsUiDesignData,
      hasGisPayload: classification.hasGisPayload,
      hasCodePayload: classification.hasCodePayload,
      updatedAt,
      pageCount: meta.pageCount,
      referencedAssetCount: assets,
      reasons: classification.reasons,
    });
  }

  entries.sort((a, b) => parseTimestamp(b.updatedAt) - parseTimestamp(a.updatedAt));

  return {
    totalRawRecords: records.length,
    uniqueProjectCount: entries.length,
    counts,
    migratableUiCount,
    needsReviewCount: counts.mixed + counts.gis + counts.code + counts.unclassified,
    referencedAssetCount,
    entries,
  };
}

function serializeBackupPayload(
  payload: Omit<MigrationBackupBundle, 'checksumSha256'>
): string {
  return JSON.stringify(payload);
}

export async function createMigrationBackupBundle(
  records: readonly RawStoredRecord[],
  appVersion: string
): Promise<MigrationBackupBundle> {
  const clonedRecords = records.map((r) => ({
    id: r.id,
    source: r.source,
    raw: JSON.parse(JSON.stringify(r.raw ?? null)) as unknown,
  }));
  const audit = auditStoredProjects(clonedRecords);
  const payload: Omit<MigrationBackupBundle, 'checksumSha256'> = {
    schemaVersion: 1,
    createdAt: new Date().toISOString(),
    appVersion,
    recordCount: clonedRecords.length,
    audit,
    records: clonedRecords,
  };
  const checksumSha256 = await computeSha256Hex(serializeBackupPayload(payload));
  return {
    ...payload,
    checksumSha256,
  };
}

export async function verifyMigrationBackupBundle(bundle: MigrationBackupBundle): Promise<boolean> {
  if (!bundle || bundle.schemaVersion !== 1 || !Array.isArray(bundle.records)) return false;
  if (bundle.recordCount !== bundle.records.length) return false;
  if (typeof bundle.checksumSha256 !== 'string' || !bundle.checksumSha256) return false;
  const { checksumSha256, ...payload } = bundle;
  const expected = await computeSha256Hex(serializeBackupPayload(payload));
  return expected === checksumSha256;
}

export async function exportMigrationBackupZip(bundle: MigrationBackupBundle): Promise<{
  filename: string;
  blob: Blob;
  base64: string;
}> {
  const zip = new JSZip();
  const manifestJson = JSON.stringify(bundle, null, 2);
  zip.file('backup-manifest.json', manifestJson);

  const checksumLines: string[] = [
    `${bundle.checksumSha256}  payload`,
    `${await computeSha256Hex(manifestJson)}  backup-manifest.json`,
  ];

  for (let i = 0; i < bundle.records.length; i++) {
    const rec = bundle.records[i];
    const safeId = rec.id.replace(/[^a-zA-Z0-9_-]/g, '_') || `record_${i}`;
    const relPath = `records/${safeId}.${rec.source}.raw.json`;
    const body = JSON.stringify(rec.raw ?? null, null, 2);
    zip.file(relPath, body);
    checksumLines.push(`${await computeSha256Hex(body)}  ${relPath}`);
  }

  zip.file('SHA256SUMS.txt', checksumLines.join('\n') + '\n');

  const [base64, blob] = await Promise.all([
    zip.generateAsync({ type: 'base64' }),
    zip.generateAsync({ type: 'blob' }),
  ]);

  const stamp = bundle.createdAt.slice(0, 10);
  return {
    filename: `forma-baseline-backup-${stamp}.zip`,
    blob,
    base64,
  };
}

/**
 * Non-destructively classifies and converts a single stored record.
 * Never mutates the raw input and never signals deletion of legacy data.
 */
export function migrateRecordNonDestructive(raw: unknown): MigrationResult {
  const classification = classifyProjectRecord(raw);

  if (classification.kind === 'ui') {
    return {
      status: 'migrated',
      kind: 'ui',
      project: normalizeVisualProject(raw),
      originalPreserved: true,
      message: 'Verified UI design project preserved.',
    };
  }

  if (classification.kind === 'mixed' && classification.containsUiDesignData) {
    return {
      status: 'migrated_quarantined',
      kind: 'mixed',
      project: normalizeVisualProject(raw),
      originalPreserved: true,
      message: 'UI design data migrated; original mixed record preserved in backup quarantine.',
    };
  }

  const label =
    classification.kind === 'gis'
      ? 'GIS-only record'
      : classification.kind === 'code'
      ? 'code-only record'
      : classification.kind === 'mixed'
      ? 'mixed legacy record without UI document'
      : 'unclassified record';

  return {
    status: 'quarantined_no_ui',
    kind: classification.kind,
    originalPreserved: true,
    message: `Retained untouched in backup quarantine (${label}); manual review required before removal.`,
  };
}
