import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyProjectRecord, isPureUiDesignProject } from '../src/utils/projectClassification';

function uiProject(overrides: Record<string, unknown> = {}) {
  return {
    version: 1,
    metadata: { id: 'ui-1', name: 'UI project', applicationType: 'standard' },
    designSystem: { baseSystem: 'material3' },
    pages: [{ id: 'page-1', name: 'Home', elements: [] }],
    activePageId: 'page-1',
    reusableComponents: [],
    approval: { status: 'draft' },
    ...overrides,
  };
}

test('classifies a valid standard UI design project for preservation', () => {
  const result = classifyProjectRecord(uiProject());
  assert.equal(result.kind, 'ui');
  assert.equal(result.isUiDesignProject, true);
  assert.equal(isPureUiDesignProject(uiProject()), true);
});

test('preserves a blank UI project with an empty pages array', () => {
  const result = classifyProjectRecord(uiProject({ pages: [] }));
  assert.equal(result.kind, 'ui');
  assert.equal(result.isUiDesignProject, true);
});

test('classifies explicit GIS-only records without treating them as UI projects', () => {
  const result = classifyProjectRecord({
    metadata: { id: 'gis-1', applicationType: 'gis' },
    gis: { applicationType: 'gis', layers: [] },
  });
  assert.equal(result.kind, 'gis');
  assert.equal(result.isUiDesignProject, false);
});

test('classifies explicit code-only records without treating them as UI projects', () => {
  const result = classifyProjectRecord({
    metadata: { id: 'code-1', applicationType: 'code' },
    codeProject: { files: {} },
  });
  assert.equal(result.kind, 'code');
  assert.equal(result.isUiDesignProject, false);
});

test('flags UI projects with GIS or code payloads as mixed for manual migration review', () => {
  const gisMixed = classifyProjectRecord(uiProject({ gis: { layers: [] } }));
  const codeMixed = classifyProjectRecord(uiProject({ codeProject: { files: {} } }));

  assert.equal(gisMixed.kind, 'mixed');
  assert.equal(gisMixed.isUiDesignProject, false);
  assert.equal(gisMixed.containsUiDesignData, true);
  assert.equal(codeMixed.kind, 'mixed');
  assert.equal(codeMixed.isUiDesignProject, false);
  assert.equal(codeMixed.containsUiDesignData, true);

  const normalizedMixed = uiProject({
    legacyPayload: { gis: { layers: [] }, codeProject: { files: {} } },
  });
  const preserved = classifyProjectRecord(normalizedMixed);
  assert.equal(preserved.kind, 'mixed');
  assert.equal(preserved.hasGisPayload, true);
  assert.equal(preserved.hasCodePayload, true);
  assert.equal(preserved.containsUiDesignData, true);
});

test('does not guess when the record is malformed or lacks UI document structure', () => {
  assert.equal(classifyProjectRecord(null).kind, 'unclassified');
  assert.equal(classifyProjectRecord({ metadata: { id: 'x' }, pages: [] }).kind, 'unclassified');
  assert.equal(
    classifyProjectRecord({
      metadata: { id: 'bad-page' },
      designSystem: {},
      pages: [{ id: 'page-1', name: 'Home' }],
    }).kind,
    'unclassified'
  );
});

test('classifies GIS and code records without UI document data as mixed, not discardable', () => {
  const result = classifyProjectRecord({
    metadata: { id: 'mixed-1', applicationType: 'gis' },
    gis: { layers: [] },
    codeProject: { files: {} },
  });
  assert.equal(result.kind, 'mixed');
  assert.equal(result.isUiDesignProject, false);
});
