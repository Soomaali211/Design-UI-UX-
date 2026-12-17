import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultProject } from '../src/utils/defaults';
import { buildCodeProjectConfig } from '../src/utils/codeProjectImporter';
import { createStarterGisConfig } from '../src/utils/gisDefaults';
import { HistoryState, studioReducer } from '../src/utils/studioReducer';
import { GISLayer } from '../src/types/studio';

function makeHistory(present: HistoryState['present']): HistoryState {
  return { past: [], present, future: [], selectedIds: [], clipboard: [] };
}

test('GIS reducer actions preserve layer, feature, config, and viewport updates', () => {
  const project = { ...createDefaultProject(), gis: createStarterGisConfig() };
  const state = makeHistory(project);
  const layer: GISLayer = {
    id: 'layer-test',
    name: 'Test points',
    geometryType: 'Point',
    visible: true,
    opacity: 1,
    zIndex: 1,
    style: {
      fillColor: '#2563EB',
      strokeColor: '#1D4ED8',
      strokeWidth: 2,
      radius: 6,
    },
    features: [],
  };

  const withLayer = studioReducer(state, { type: 'ADD_GIS_LAYER', layer });
  assert.equal(withLayer.present.gis?.layers.some((item) => item.id === layer.id), true);

  const feature = {
    id: 'feature-test',
    geometryType: 'Point' as const,
    coordinates: [44.0, 9.5],
    properties: { name: 'Test location' },
  };
  const withFeature = studioReducer(withLayer, {
    type: 'ADD_GIS_FEATURE',
    layerId: layer.id,
    feature,
  });
  assert.deepEqual(
    withFeature.present.gis?.layers.find((item) => item.id === layer.id)?.features,
    [feature]
  );

  const withConfig = studioReducer(withFeature, {
    type: 'UPDATE_GIS_CONFIG',
    patch: { mapProvider: 'custom', customTileUrl: 'https://tiles.example/{z}/{x}/{y}.png' },
  });
  assert.equal(withConfig.present.gis?.mapProvider, 'custom');

  const withViewport = studioReducer(withConfig, {
    type: 'SET_GIS_VIEWPORT',
    center: [9.5, 44.0],
    zoom: 12,
  });
  assert.deepEqual(withViewport.present.gis?.center, [9.5, 44.0]);
  assert.equal(withViewport.present.gis?.zoom, 12);
});

test('Code reducer actions update files, create snapshots, and restore snapshots', () => {
  const codeProject = buildCodeProjectConfig(
    {
      'index.html': {
        path: 'index.html',
        content: '<h1>Original</h1>',
        size: 17,
        language: 'html',
      },
    },
    'zip',
    'fixture.zip'
  );
  const project = { ...createDefaultProject(), codeProject };
  const state = makeHistory(project);

  const edited = studioReducer(state, {
    type: 'UPDATE_CODE_FILE',
    path: 'index.html',
    content: '<h1>Edited</h1>',
  });
  assert.equal(edited.present.codeProject?.files['index.html'].content, '<h1>Edited</h1>');

  const backedUp = studioReducer(edited, { type: 'CREATE_CODE_BACKUP', label: 'Before change' });
  const backupId = backedUp.present.codeProject?.backups[0]?.id;
  assert.ok(backupId);

  const changedAgain = studioReducer(backedUp, {
    type: 'UPDATE_CODE_FILE',
    path: 'index.html',
    content: '<h1>Changed again</h1>',
  });
  const restored = studioReducer(changedAgain, {
    type: 'RESTORE_CODE_SNAPSHOT',
    backupId: backupId as string,
  });

  assert.equal(restored.present.codeProject?.files['index.html'].content, '<h1>Edited</h1>');
  assert.equal(restored.present.codeProject?.backups.length, 2);
});
