import test from 'node:test';
import assert from 'node:assert/strict';
import { createStarterProject } from '../src/utils/defaults';
import { validateProjectDesign } from '../src/utils/designValidator';
import { isPureUiDesignProject } from '../src/utils/projectClassification';
import { normalizeVisualProject } from '../src/utils/studioReducer';
import {
  auditStoredProjects,
  createMigrationBackupBundle,
  migrateRecordNonDestructive,
  RawStoredRecord,
  verifyMigrationBackupBundle,
} from '../src/utils/projectMigration';

function makeRawUi(id: string, updatedAt: string, imageUrl?: string) {
  return {
    version: 1,
    metadata: {
      id,
      name: `UI ${id}`,
      applicationType: 'standard',
      updatedAt,
    },
    designSystem: { baseSystem: 'material3' },
    pages: [
      {
        id: 'page-1',
        name: 'Home',
        elements: imageUrl
          ? [{ id: 'el-1', type: 'image', content: { imageUrl } }]
          : [],
      },
    ],
    activePageId: 'page-1',
    reusableComponents: [],
    approval: { status: 'draft' },
  };
}

test('auditStoredProjects classifies kinds, deduplicates newest updatedAt, and counts image assets', () => {
  const records: RawStoredRecord[] = [
    { id: 'ui-1', source: 'localstorage', raw: makeRawUi('ui-1', '2026-01-01T00:00:00.000Z') },
    {
      id: 'ui-1',
      source: 'indexeddb',
      raw: makeRawUi('ui-1', '2026-02-01T00:00:00.000Z', 'data:image/svg+xml;utf8,<svg/>'),
    },
    {
      id: 'mix-gis',
      source: 'indexeddb',
      raw: {
        ...makeRawUi('mix-gis', '2026-01-10T00:00:00.000Z', 'data:image/png;base64,abc'),
        gis: { layers: [] },
      },
    },
    {
      id: 'mix-code',
      source: 'android_fs',
      raw: {
        ...makeRawUi('mix-code', '2026-01-12T00:00:00.000Z'),
        codeProject: { files: {} },
      },
    },
    {
      id: 'gis-only',
      source: 'indexeddb',
      raw: { metadata: { id: 'gis-only', applicationType: 'gis' }, gis: { layers: [] } },
    },
    {
      id: 'code-only',
      source: 'indexeddb',
      raw: { metadata: { id: 'code-only', applicationType: 'code' }, codeProject: { files: {} } },
    },
    {
      id: 'unknown-1',
      source: 'localstorage',
      raw: { random: true },
    },
  ];

  const report = auditStoredProjects(records);
  assert.equal(report.totalRawRecords, 7);
  assert.equal(report.uniqueProjectCount, 6);
  assert.equal(report.counts.ui, 1);
  assert.equal(report.counts.mixed, 2);
  assert.equal(report.counts.gis, 1);
  assert.equal(report.counts.code, 1);
  assert.equal(report.counts.unclassified, 1);
  assert.equal(report.migratableUiCount, 3);
  assert.equal(report.needsReviewCount, 5);
  assert.equal(report.referencedAssetCount, 2);

  const uiEntry = report.entries.find((e) => e.id === 'ui-1');
  assert.equal(uiEntry?.source, 'indexeddb');
  assert.equal(uiEntry?.updatedAt, '2026-02-01T00:00:00.000Z');
});

test('createMigrationBackupBundle verifies cleanly and detects tampering', async () => {
  const records: RawStoredRecord[] = [
    { id: 'ui-1', source: 'indexeddb', raw: makeRawUi('ui-1', '2026-01-01T00:00:00.000Z') },
    { id: 'gis-1', source: 'android_fs', raw: { metadata: { id: 'gis-1', applicationType: 'gis' } } },
  ];

  const bundle = await createMigrationBackupBundle(records, '1.0.1');
  assert.equal(bundle.recordCount, 2);
  assert.equal(await verifyMigrationBackupBundle(bundle), true);

  const tampered = structuredClone(bundle);
  (tampered.records[0].raw as { metadata: { name: string } }).metadata.name = 'Tampered';
  assert.equal(await verifyMigrationBackupBundle(tampered), false);
});

test('migrateRecordNonDestructive migrates UI/mixed without mutating input and quarantines non-UI', () => {
  const pureRaw = makeRawUi('ui-2', '2026-01-01T00:00:00.000Z');
  const pureResult = migrateRecordNonDestructive(pureRaw);
  assert.equal(pureResult.status, 'migrated');
  assert.equal(pureResult.originalPreserved, true);
  assert.equal(isPureUiDesignProject(pureResult.project), true);

  const mixedRaw = {
    ...makeRawUi('mix-1', '2026-01-01T00:00:00.000Z'),
    gis: { provider: 'osm' },
    codeProject: { files: { 'index.html': '<h1>Hi</h1>' } },
  };
  const mixedSnapshot = JSON.stringify(mixedRaw);
  const mixedResult = migrateRecordNonDestructive(mixedRaw);

  assert.equal(mixedResult.status, 'migrated_quarantined');
  assert.equal(mixedResult.originalPreserved, true);
  assert.ok(mixedResult.project);
  assert.equal('gis' in (mixedResult.project as unknown as Record<string, unknown>), false);
  assert.equal('codeProject' in (mixedResult.project as unknown as Record<string, unknown>), false);
  assert.deepEqual(mixedResult.project?.legacyPayload, {
    gis: { provider: 'osm' },
    codeProject: { files: { 'index.html': '<h1>Hi</h1>' } },
  });
  assert.equal(isPureUiDesignProject(mixedResult.project), false);
  assert.equal(JSON.stringify(mixedRaw), mixedSnapshot);

  const gisResult = migrateRecordNonDestructive({ metadata: { id: 'g1', applicationType: 'gis' } });
  assert.equal(gisResult.status, 'quarantined_no_ui');
  assert.equal(gisResult.project, undefined);

  const codeResult = migrateRecordNonDestructive({ metadata: { id: 'c1', applicationType: 'code' } });
  assert.equal(codeResult.status, 'quarantined_no_ui');

  const unknownResult = migrateRecordNonDestructive({ foo: 'bar' });
  assert.equal(unknownResult.status, 'quarantined_no_ui');
});

test('normalization preserves single GIS and Code workspace payloads for their original workspace', () => {
  const gisPayload = { applicationType: 'gis', mapProvider: 'osm', layers: [{ id: 'layer-1' }] };
  const codePayload = {
    sourceType: 'zip',
    files: { 'index.html': { path: 'index.html', content: '<h1>Code</h1>' } },
    originalFiles: {},
    backups: [],
    analysis: { framework: 'html_css_js' },
    envVars: {},
  };

  const gisProject = normalizeVisualProject({
    ...makeRawUi('gis-workspace', '2026-01-01T00:00:00.000Z'),
    gis: gisPayload,
  });
  assert.deepEqual(gisProject.gis, gisPayload);
  assert.equal(gisProject.codeProject, undefined);
  assert.deepEqual(normalizeVisualProject(gisProject).gis, gisPayload);

  const codeProject = normalizeVisualProject({
    ...makeRawUi('code-workspace', '2026-01-01T00:00:00.000Z'),
    metadata: {
      ...makeRawUi('code-workspace', '2026-01-01T00:00:00.000Z').metadata,
      applicationType: 'code',
    },
    codeProject: codePayload,
  });
  assert.deepEqual(codeProject.codeProject, codePayload);
  assert.equal(codeProject.gis, undefined);
  assert.deepEqual(normalizeVisualProject(codeProject).codeProject, codePayload);

  const mixed = normalizeVisualProject({
    ...makeRawUi('mixed-workspace', '2026-01-01T00:00:00.000Z'),
    gis: gisPayload,
    codeProject: codePayload,
  });
  assert.equal(mixed.gis, undefined);
  assert.equal(mixed.codeProject, undefined);
  assert.deepEqual(mixed.legacyPayload, { gis: gisPayload, codeProject: codePayload });
  assert.deepEqual(normalizeVisualProject(mixed).legacyPayload, {
    gis: gisPayload,
    codeProject: codePayload,
  });
});

test('gis_map_ui starter project is a valid pure UI project with offline SVG map asset', () => {
  const project = createStarterProject('gis_map_ui');
  assert.equal(isPureUiDesignProject(project), true);
  assert.equal(project.metadata.applicationType, 'standard');
  assert.equal(project.pages.length, 2);

  const hasOfflineMapSvg = project.pages.some((page) =>
    page.elements.some(
      (el) => typeof el.content.imageUrl === 'string' && el.content.imageUrl.startsWith('data:image/svg+xml')
    )
  );
  assert.equal(hasOfflineMapSvg, true);

  const validation = validateProjectDesign(project);
  assert.equal(validation.errorCount, 0);
});
