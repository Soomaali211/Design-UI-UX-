import assert from 'node:assert/strict';
import test from 'node:test';
import JSZip from 'jszip';
import type { CanvasElement, ElementConstraints, ElementType } from '../src/types/studio';
import {
  applyChildConstraints,
  computeConstrainedDescendantFrames,
  computeRotationAngle,
  computeSmartGuidesAndDistances,
  getMultiSelectionBounds,
  normalizeAngle,
  normalizeVectorDraft,
  pointsToSvgPath,
  snapAngle,
} from '../src/utils/canvasTransforms';
import { createDefaultDesignTokens, createDefaultProject, createElementFromType } from '../src/utils/defaults';
import {
  buildPdfFromJpegPages,
  cssHexToAndroidHex,
  exportElementHtml,
  exportMultipleFramesZip,
  exportProjectAssetsZip,
  exportToAndroidXml,
  renderElementsToSvgString,
} from '../src/utils/exportEngine';
import {
  clearRecoveryCheckpoint,
  computeCheckpointChecksum,
  getPendingRecoveryCheckpoint,
  RECOVERY_CHECKPOINT_KEY,
  saveRecoveryCheckpoint,
  validateProjectIntegrity,
  type StorageLike,
} from '../src/utils/recoveryStore';
import { normalizeVisualProject, studioReducer, type HistoryState } from '../src/utils/studioReducer';

function makeMemoryStorage(): StorageLike & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    getItem: (key) => (store.has(key) ? store.get(key)! : null),
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

function createEmptyHistory(): HistoryState {
  const project = createDefaultProject();
  project.pages[0].elements = [];
  return { past: [], present: project, future: [], selectedIds: [], clipboard: [] };
}

function activeElements(state: HistoryState): CanvasElement[] {
  return state.present.pages.find((p) => p.id === state.present.activePageId)!.elements;
}

// ---------------------------------------------------------------------------
// canvasTransforms
// ---------------------------------------------------------------------------

test('normalizeAngle, snapAngle, and computeRotationAngle behave deterministically', () => {
  assert.equal(normalizeAngle(0), 0);
  assert.equal(normalizeAngle(360), 0);
  assert.equal(normalizeAngle(-180), 180);
  assert.equal(normalizeAngle(270), -90);
  assert.equal(normalizeAngle(Number.NaN), 0);

  assert.equal(snapAngle(7, 15), 0);
  assert.equal(snapAngle(8, 15), 15);
  assert.equal(snapAngle(-44, 15), -45);

  // Directly above center => 0 deg; right => 90 deg; below => 180 deg; left => -90 deg
  assert.equal(computeRotationAngle(100, 100, 100, 50), 0);
  assert.equal(computeRotationAngle(100, 100, 150, 100), 90);
  assert.equal(computeRotationAngle(100, 100, 100, 150), 180);
  assert.equal(computeRotationAngle(100, 100, 50, 100), -90);
  // Shift snaps to 15-degree increments
  assert.equal(computeRotationAngle(100, 100, 150, 52, true), 45);
});

test('applyChildConstraints handles all horizontal and vertical constraint modes', () => {
  const child = { x: 20, y: 10, width: 60, height: 30 };

  const hExpected: Record<ElementConstraints['horizontal'], { x: number; width: number }> = {
    left: { x: 20, width: 60 },
    right: { x: 220, width: 60 },
    center: { x: 120, width: 60 },
    left_right: { x: 20, width: 260 },
    scale: { x: 40, width: 120 },
  };
  const vExpected: Record<ElementConstraints['vertical'], { y: number; height: number }> = {
    top: { y: 10, height: 30 },
    bottom: { y: 110, height: 30 },
    center: { y: 60, height: 30 },
    top_bottom: { y: 10, height: 130 },
    scale: { y: 20, height: 60 },
  };

  for (const h of Object.keys(hExpected) as ElementConstraints['horizontal'][]) {
    for (const v of Object.keys(vExpected) as ElementConstraints['vertical'][]) {
      const next = applyChildConstraints(child, { horizontal: h, vertical: v }, 200, 100, 400, 200);
      assert.equal(next.x, hExpected[h].x, `h=${h} v=${v} x`);
      assert.equal(next.width, hExpected[h].width, `h=${h} v=${v} width`);
      assert.equal(next.y, vExpected[v].y, `h=${h} v=${v} y`);
      assert.equal(next.height, vExpected[v].height, `h=${h} v=${v} height`);
    }
  }
});

test('computeConstrainedDescendantFrames propagates resize recursively across nested children', () => {
  const ds = createDefaultDesignTokens();
  const root = createElementFromType('frame', { id: 'f_root', frame: { x: 0, y: 0, width: 200, height: 200 } }, ds);
  const mid = createElementFromType(
    'frame',
    {
      id: 'f_mid',
      parentId: 'f_root',
      frame: { x: 10, y: 10, width: 180, height: 180 },
      constraints: { horizontal: 'left_right', vertical: 'top_bottom' },
    },
    ds
  );
  const leaf = createElementFromType(
    'rectangle',
    {
      id: 'r_leaf',
      parentId: 'f_mid',
      frame: { x: 130, y: 10, width: 40, height: 40 },
      constraints: { horizontal: 'right', vertical: 'top' },
    },
    ds
  );

  const updates = computeConstrainedDescendantFrames([root, mid, leaf], 'f_root', 200, 200, 300, 250);

  assert.equal(updates.get('f_mid')?.width, 280);
  assert.equal(updates.get('f_mid')?.height, 230);
  assert.equal(updates.get('r_leaf')?.x, 230);
});

test('computeSmartGuidesAndDistances snaps edges and computes distance indicators', () => {
  const moving = { x: 103, y: 100, width: 80, height: 40 };
  const sibling = { x: 100, y: 20, width: 80, height: 40 };
  const container = { x: 0, y: 0, width: 400, height: 400 };
  const res = computeSmartGuidesAndDistances(moving, [sibling], container, { x: 0, y: 0 }, 5);

  assert.equal(res.snapDx, -3);
  assert.ok(res.vertical.includes(100));
  assert.ok(res.distances.some((d) => d.axis === 'vertical' && d.distance === 40));
});

test('getMultiSelectionBounds, pointsToSvgPath, and normalizeVectorDraft work cleanly', () => {
  assert.equal(getMultiSelectionBounds([]), null);
  assert.deepEqual(
    getMultiSelectionBounds([
      { x: 10, y: 20, width: 50, height: 30 },
      { x: 40, y: 5, width: 100, height: 80 },
    ]),
    { x: 10, y: 5, width: 130, height: 80 }
  );

  const norm = normalizeVectorDraft([
    { x: 50, y: 100 },
    { x: 150, y: 100 },
    { x: 100, y: 200 },
  ]);
  // normalizeVectorDraft includes an 8px stroke-safe margin around raw points
  assert.equal(norm.x, 42);
  assert.equal(norm.y, 92);
  assert.equal(norm.width, 116);
  assert.equal(norm.height, 116);
  assert.equal(norm.points.length, 3);
  assert.equal(
    pointsToSvgPath(
      [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 0.5, y: 1 },
      ],
      100,
      100,
      true
    ),
    'M 0 0 L 100 0 L 50 100 Z'
  );
});

// ---------------------------------------------------------------------------
// exportEngine
// ---------------------------------------------------------------------------

test('renderElementsToSvgString renders all vector/shape primitives, escapes XML, and blocks javascript: URLs', () => {
  const ds = createDefaultDesignTokens();
  const frame = createElementFromType('frame', { id: 'frame_1', frame: { x: 0, y: 0, width: 320, height: 240, rotation: 15 } }, ds);
  frame.layout.clipContent = true;

  const rect = createElementFromType('rectangle', { parentId: frame.id, frame: { x: 10, y: 10, width: 50, height: 50 } }, ds);
  const ellipse = createElementFromType('ellipse', { parentId: frame.id, frame: { x: 80, y: 10, width: 50, height: 50 } }, ds);
  const line = createElementFromType('line', { parentId: frame.id, frame: { x: 10, y: 90, width: 100, height: 4 } }, ds);
  const arrow = createElementFromType('arrow', { parentId: frame.id, frame: { x: 10, y: 120, width: 100, height: 20 } }, ds);
  const vector = createElementFromType('vector', { parentId: frame.id, frame: { x: 120, y: 120, width: 80, height: 80 } }, ds);
  vector.content.vectorPoints = [
    { x: 0, y: 0 },
    { x: 1, y: 0.5 },
    { x: 0, y: 1 },
  ];
  vector.content.vectorClosed = true;

  const label = createElementFromType('heading', { parentId: frame.id, frame: { x: 10, y: 160, width: 150, height: 32 } }, ds);
  label.content.title = '<script>alert("x&y")</script>';

  const badImg = createElementFromType('image', { parentId: frame.id, frame: { x: 180, y: 160, width: 100, height: 60 } }, ds);
  badImg.content.imageUrl = 'javascript:alert(1)';

  const all = [frame, rect, ellipse, line, arrow, vector, label, badImg];
  const svg = renderElementsToSvgString([frame], all, { width: 320, height: 240, title: 'A & B <1>' }, ds);

  assert.ok(svg.startsWith('<?xml version="1.0"'));
  assert.ok(svg.includes('<clipPath'));
  assert.ok(svg.includes('rotate(15'));
  assert.ok(svg.includes('<ellipse'));
  assert.ok(svg.includes('<line'));
  assert.ok(svg.includes('<path'));
  assert.ok(svg.includes('&lt;script&gt;alert(&quot;x&amp;y&quot;)&lt;/script&gt;'));
  assert.ok(!svg.includes('<script>'));
  assert.ok(!svg.toLowerCase().includes('javascript:'));

  const html = exportElementHtml(label);
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(!html.includes('<script>'));
});

test('exportToAndroidXml emits valid nested ConstraintLayout XML with unique IDs and escaped text', () => {
  const ds = createDefaultDesignTokens();
  const f = createElementFromType('frame', { id: 'f1', name: 'Card', frame: { x: 0, y: 0, width: 300, height: 180, rotation: 30 } }, ds);
  f.appearance.opacity = 0.85;

  const t1 = createElementFromType('text', { id: 't1', parentId: 'f1', name: 'Title', frame: { x: 16, y: 16, width: 200, height: 32 } }, ds);
  t1.content.body = 'Price < $50 & "fresh"';

  const t2 = createElementFromType('text', { id: 't2', parentId: 'f1', name: 'Title', frame: { x: 16, y: 60, width: 200, height: 32 } }, ds);
  t2.content.body = 'Second';

  const xml = exportToAndroidXml([f], [f, t1, t2], { background: '#ffffff' });
  assert.ok(xml.includes('androidx.constraintlayout.widget.ConstraintLayout'));
  assert.ok(xml.includes('android:rotation="30"'));
  assert.ok(xml.includes('android:alpha="0.85"'));
  assert.ok(xml.includes('Price &lt; $50 &amp; &quot;fresh&quot;'));
  const ids = Array.from(xml.matchAll(/android:id="@\+id\/([^"]+)"/g)).map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'Android view IDs must be unique');
});

test('buildPdfFromJpegPages constructs a valid multi-page PDF 1.4 container', () => {
  const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
  const bytes = buildPdfFromJpegPages([
    { jpegBytes: fakeJpeg, pixelWidth: 200, pixelHeight: 100, widthPt: 200, heightPt: 100 },
    { jpegBytes: fakeJpeg, pixelWidth: 300, pixelHeight: 400, widthPt: 300, heightPt: 400 },
  ]);
  const text = new TextDecoder('latin1').decode(bytes);
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.includes('/Count 2'));
  assert.ok(text.includes('xref'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));
});

test('exportMultipleFramesZip bundles deduplicated frame files for svg, android_xml, and json', async () => {
  const ds = createDefaultDesignTokens();
  const f1 = createElementFromType('frame', { name: 'Home Screen', frame: { x: 0, y: 0, width: 360, height: 640 } }, ds);
  const f2 = createElementFromType('frame', { name: 'Home Screen', frame: { x: 400, y: 0, width: 360, height: 640 } }, ds);

  for (const fmt of ['svg', 'android_xml', 'json'] as const) {
    const { blob } = await exportMultipleFramesZip([f1, f2], [f1, f2], ds, fmt, 1);
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    const names = Object.keys(zip.files).sort();
    assert.equal(names.length, 2, `format ${fmt} should contain 2 files`);
    const ext = fmt === 'android_xml' ? '.xml' : `.${fmt}`;
    assert.ok(names[0].endsWith(ext) && names[1].endsWith(ext));
    assert.notEqual(names[0], names[1]);
  }
});

// ---------------------------------------------------------------------------
// recoveryStore
// ---------------------------------------------------------------------------

test('recoveryStore saves, verifies checksum, ignores identical content, detects tamper, and clears', () => {
  const storage = makeMemoryStorage();
  const base = createDefaultProject();
  const edited = JSON.parse(JSON.stringify(base));
  edited.metadata.name = 'Unsaved Redesign';

  saveRecoveryCheckpoint(edited, storage);
  const pending = getPendingRecoveryCheckpoint(base, storage);
  assert.ok(pending);
  assert.equal(pending!.project.metadata.name, 'Unsaved Redesign');

  // Same content with newer updatedAt should not prompt recovery
  const sameContent = JSON.parse(JSON.stringify(edited));
  sameContent.metadata.updatedAt = '2099-01-01T00:00:00.000Z';
  assert.equal(getPendingRecoveryCheckpoint(sameContent, storage), null);

  // Tampered payload rejected by checksum
  const rec = JSON.parse(storage.getItem(RECOVERY_CHECKPOINT_KEY)!);
  rec.payload = String(rec.payload).replace('Unsaved Redesign', 'Tampered Project');
  storage.setItem(RECOVERY_CHECKPOINT_KEY, JSON.stringify(rec));
  assert.equal(getPendingRecoveryCheckpoint(base, storage), null);

  // Clear removes stored key
  saveRecoveryCheckpoint(edited, storage);
  clearRecoveryCheckpoint(storage);
  assert.equal(storage.getItem(RECOVERY_CHECKPOINT_KEY), null);
});

// ---------------------------------------------------------------------------
// studioReducer v2
// ---------------------------------------------------------------------------

test('studioReducer creates all 7 new shape/vector/frame/group element types', () => {
  let state = createEmptyHistory();
  const types: ElementType[] = ['frame', 'group', 'rectangle', 'ellipse', 'line', 'arrow', 'vector'];
  for (const t of types) {
    state = studioReducer(state, { type: 'ADD_ELEMENT', elementType: t, x: 20, y: 20 });
  }
  const els = activeElements(state);
  assert.deepEqual(
    els.map((e) => e.type),
    types
  );
  for (const e of els) {
    assert.equal(e.frame.rotation, 0);
  }
});

test('studioReducer commits rotation as a single undoable/redoable history entry', () => {
  let state = createEmptyHistory();
  state = studioReducer(state, { type: 'ADD_ELEMENT', elementType: 'rectangle', x: 10, y: 10 });
  const el = activeElements(state)[0];
  const orig = { ...el.frame };
  const pastBefore = state.past.length;

  state = studioReducer(state, { type: 'UPDATE_ELEMENT_FRAME', id: el.id, frame: { rotation: 45 }, skipHistory: true });
  state = studioReducer(state, { type: 'UPDATE_ELEMENT_FRAME', id: el.id, frame: { rotation: 90 }, skipHistory: true });
  assert.equal(state.past.length, pastBefore);

  state = studioReducer(state, { type: 'COMMIT_ELEMENT_FRAME_EDIT', beforeFrames: [{ id: el.id, frame: orig }] });
  assert.equal(state.past.length, pastBefore + 1);
  assert.equal(activeElements(state)[0].frame.rotation, 90);

  state = studioReducer(state, { type: 'UNDO' });
  assert.equal(activeElements(state)[0].frame.rotation, 0);

  state = studioReducer(state, { type: 'REDO' });
  assert.equal(activeElements(state)[0].frame.rotation, 90);
});

test('RESIZE_WITH_CONSTRAINTS avoids drift when dragging back to original size using baseElements', () => {
  let state = createEmptyHistory();
  state = studioReducer(state, {
    type: 'ADD_ELEMENT',
    elementType: 'frame',
    x: 0,
    y: 0,
    overrides: { frame: { x: 0, y: 0, width: 200, height: 100, rotation: 0 } },
  });
  const frameId = activeElements(state)[0].id;
  state = studioReducer(state, {
    type: 'ADD_ELEMENT',
    elementType: 'rectangle',
    parentId: frameId,
    x: 150,
    y: 10,
    overrides: {
      frame: { x: 150, y: 10, width: 30, height: 30, rotation: 0 },
      constraints: { horizontal: 'right', vertical: 'top' },
    },
  });
  const childId = activeElements(state).find((e) => e.id !== frameId)!.id;
  const baseElements = activeElements(state);

  state = studioReducer(state, {
    type: 'RESIZE_WITH_CONSTRAINTS',
    id: frameId,
    frame: { width: 350 },
    baseElements,
    skipHistory: true,
  });
  assert.equal(activeElements(state).find((e) => e.id === childId)!.frame.x, 300);

  state = studioReducer(state, {
    type: 'RESIZE_WITH_CONSTRAINTS',
    id: frameId,
    frame: { width: 200 },
    baseElements,
    skipHistory: true,
  });
  assert.equal(activeElements(state).find((e) => e.id === childId)!.frame.x, 150);
});

test('MOVE_LAYER_IN_TREE reorders, reparents, and rejects cycles; UNGROUP_SELECTED unwraps group elements', () => {
  let state = createEmptyHistory();
  state = studioReducer(state, { type: 'ADD_ELEMENT', elementType: 'frame', x: 50, y: 50 });
  const frameId = activeElements(state)[0].id;
  state = studioReducer(state, { type: 'ADD_ELEMENT', elementType: 'rectangle', x: 10, y: 10 });
  const rectA = activeElements(state)[1].id;
  state = studioReducer(state, { type: 'ADD_ELEMENT', elementType: 'ellipse', x: 20, y: 20 });
  const rectB = activeElements(state)[2].id;

  // Move rectA before rectB (higher zIndex in descending layer list)
  state = studioReducer(state, { type: 'MOVE_LAYER_IN_TREE', elementId: rectA, targetId: rectB, position: 'before' });
  const aAfter = activeElements(state).find((e) => e.id === rectA)!;
  const bAfter = activeElements(state).find((e) => e.id === rectB)!;
  assert.ok(aAfter.zIndex > bAfter.zIndex);

  // Reparent rectA inside frameId
  state = studioReducer(state, { type: 'MOVE_LAYER_IN_TREE', elementId: rectA, targetId: frameId, position: 'inside' });
  assert.equal(activeElements(state).find((e) => e.id === rectA)!.parentId, frameId);

  // Reject moving parent inside its own child
  const beforeCycle = state;
  state = studioReducer(state, { type: 'MOVE_LAYER_IN_TREE', elementId: frameId, targetId: rectA, position: 'inside' });
  assert.equal(state, beforeCycle);

  // Ungroup a `group` element unwraps its child with parent offset
  state = studioReducer(state, {
    type: 'ADD_ELEMENT',
    elementType: 'group',
    x: 100,
    y: 40,
    overrides: { frame: { x: 100, y: 40, width: 200, height: 120, rotation: 0 } },
  });
  const groupId = state.selectedIds[0];
  state = studioReducer(state, {
    type: 'ADD_ELEMENT',
    elementType: 'rectangle',
    parentId: groupId,
    x: 12,
    y: 8,
    overrides: { frame: { x: 12, y: 8, width: 40, height: 40, rotation: 0 } },
  });
  const innerId = state.selectedIds[0];
  state = studioReducer(state, { type: 'SELECT_ELEMENTS', ids: [groupId] });
  state = studioReducer(state, { type: 'UNGROUP_SELECTED' });
  assert.equal(activeElements(state).find((e) => e.id === groupId), undefined);
  const unwrapped = activeElements(state).find((e) => e.id === innerId)!;
  assert.equal(unwrapped.parentId, null);
  assert.equal(unwrapped.frame.x, 112);
  assert.equal(unwrapped.frame.y, 48);
});

test('ADD_COMPONENT_VARIANT and SWITCH_ELEMENT_VARIANT persist and switch overrides cleanly', () => {
  let state = createEmptyHistory();
  state = studioReducer(state, { type: 'ADD_ELEMENT', elementType: 'button', x: 10, y: 10 });
  const btnId = state.selectedIds[0];
  state = studioReducer(state, { type: 'SAVE_REUSABLE_COMPONENT', elementId: btnId, name: 'Primary Btn', category: 'Buttons' });
  const compId = state.present.reusableComponents[0].id;

  state = studioReducer(state, {
    type: 'ADD_COMPONENT_VARIANT',
    componentId: compId,
    variant: { name: 'Danger', appearance: { background: '#DC2626' }, content: { buttonText: 'Delete' } },
  });
  state = studioReducer(state, { type: 'SWITCH_ELEMENT_VARIANT', elementId: btnId, variantName: 'Danger' });
  let btn = activeElements(state)[0];
  assert.equal(btn.componentVariant, 'Danger');
  assert.equal(btn.appearance.background, '#DC2626');
  assert.equal(btn.content.buttonText, 'Delete');

  state = studioReducer(state, { type: 'SWITCH_ELEMENT_VARIANT', elementId: btnId, variantName: '' });
  btn = activeElements(state)[0];
  assert.equal(btn.componentVariant, undefined);
  assert.notEqual(btn.appearance.background, '#DC2626');
});

test('normalizeVisualProject preserves legacy projects lacking all v2 optional fields', () => {
  const legacy = {
    metadata: { id: 'legacy_1', name: 'Old Mobile App', updatedAt: '2025-01-01T00:00:00.000Z' },
    designSystem: { baseSystem: 'material3', themeMode: 'light', primaryColor: '#1D4ED8' },
    pages: [
      {
        id: 'p1',
        name: 'Home',
        slug: 'home',
        order: 0,
        isHome: true,
        showInNav: true,
        elements: [
          {
            id: 'e1',
            type: 'button',
            name: 'CTA',
            zIndex: 1,
            locked: false,
            visible: true,
            frame: { x: 16, y: 16, width: 120, height: 40 },
            content: { buttonText: 'Go' },
            layout: { positionMode: 'free', display: 'flex', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, padding: 8, gridCols: 1 },
            appearance: { background: '#1D4ED8', textColor: '#FFFFFF', borderColor: 'transparent', borderWidth: 0, borderRadius: 8, shadow: 'none', opacity: 1, fontSize: 14, fontWeight: '600', textAlign: 'center', objectFit: 'cover' },
            advanced: { interactionAction: 'none', hoverEffect: 'none', activeScale: false, hideOnMobile: false, hideOnTablet: false, hideOnDesktop: false },
            responsiveOverrides: {},
          },
        ],
      },
    ],
    activePageId: 'p1',
  };
  const normalized = normalizeVisualProject(legacy);
  assert.equal(normalized.metadata.id, 'legacy_1');
  assert.equal(normalized.metadata.name, 'Old Mobile App');
  assert.deepEqual(normalized.designSystem.tokens, []);
  assert.deepEqual(normalized.designSystem.textStyles, []);
  assert.equal(normalized.pages[0].elements[0].content.buttonText, 'Go');
});

test('GROUP_SELECTED wraps top-level unlocked elements into a real nested group container with single-step undo and clean ungroup', () => {
  let state = createEmptyHistory();
  state = studioReducer(state, {
    type: 'ADD_ELEMENT',
    elementType: 'frame',
    x: 40,
    y: 60,
    overrides: { frame: { x: 40, y: 60, width: 400, height: 300, rotation: 0 } },
  });
  const frameId = state.selectedIds[0];
  state = studioReducer(state, {
    type: 'ADD_ELEMENT',
    elementType: 'rectangle',
    parentId: frameId,
    x: 20,
    y: 30,
    overrides: { frame: { x: 20, y: 30, width: 80, height: 50, rotation: 0 } },
  });
  const rectA = state.selectedIds[0];
  state = studioReducer(state, {
    type: 'ADD_ELEMENT',
    elementType: 'ellipse',
    parentId: frameId,
    x: 140,
    y: 70,
    overrides: { frame: { x: 140, y: 70, width: 60, height: 40, rotation: 0 } },
  });
  const rectB = state.selectedIds[0];

  const pastBefore = state.past.length;
  state = studioReducer(state, { type: 'SELECT_ELEMENTS', ids: [rectA, rectB] });
  state = studioReducer(state, { type: 'GROUP_SELECTED' });

  assert.equal(state.past.length, pastBefore + 1);
  assert.equal(state.selectedIds.length, 1);
  const group = activeElements(state).find((e) => e.id === state.selectedIds[0])!;
  assert.equal(group.type, 'group');
  assert.equal(group.parentId, frameId);
  assert.deepEqual(
    {
      x: group.frame.x,
      y: group.frame.y,
      width: group.frame.width,
      height: group.frame.height,
      rotation: group.frame.rotation,
    },
    { x: 20, y: 30, width: 180, height: 80, rotation: 0 }
  );

  const childA = activeElements(state).find((e) => e.id === rectA)!;
  const childB = activeElements(state).find((e) => e.id === rectB)!;
  assert.equal(childA.parentId, group.id);
  assert.equal(childB.parentId, group.id);
  assert.equal(childA.frame.x, 0);
  assert.equal(childA.frame.y, 0);
  assert.equal(childB.frame.x, 120);
  assert.equal(childB.frame.y, 40);

  // Single-step UNDO removes the group and restores original parents & coords
  state = studioReducer(state, { type: 'UNDO' });
  assert.equal(activeElements(state).some((e) => e.type === 'group'), false);
  assert.equal(activeElements(state).find((e) => e.id === rectB)!.parentId, frameId);
  assert.equal(activeElements(state).find((e) => e.id === rectB)!.frame.x, 140);

  // REDO, re-select the group (UNDO/REDO clears selection), then UNGROUP restores coords and selects both children
  state = studioReducer(state, { type: 'REDO' });
  state = studioReducer(state, { type: 'SELECT_ELEMENTS', ids: [group.id] });
  state = studioReducer(state, { type: 'UNGROUP_SELECTED' });
  assert.equal(activeElements(state).some((e) => e.type === 'group'), false);
  assert.deepEqual(new Set(state.selectedIds), new Set([rectA, rectB]));
  assert.equal(activeElements(state).find((e) => e.id === rectA)!.frame.x, 20);
  assert.equal(activeElements(state).find((e) => e.id === rectB)!.frame.y, 70);

  // Selecting a parent + its own child only leaves 1 top-level element -> no-op
  const frameOnlyBefore = state;
  state = studioReducer(state, { type: 'SELECT_ELEMENTS', ids: [frameId, rectA] });
  const afterGroupAttempt = studioReducer(state, { type: 'GROUP_SELECTED' });
  assert.equal(afterGroupAttempt.past.length, frameOnlyBefore.past.length);

  // Legacy groupId ungrouping remains supported
  state = studioReducer(state, {
    type: 'UPDATE_ELEMENTS',
    ids: [rectA, rectB],
    updater: (el) => ({ ...el, groupId: 'legacy_grp_1' }),
  });
  state = studioReducer(state, { type: 'SELECT_ELEMENTS', ids: [rectA] });
  state = studioReducer(state, { type: 'UNGROUP_SELECTED' });
  assert.equal(activeElements(state).find((e) => e.id === rectA)!.groupId, undefined);
  assert.equal(activeElements(state).find((e) => e.id === rectB)!.groupId, undefined);
});

test('cssHexToAndroidHex and exportToAndroidXml emit valid Android colors, LinearLayout spacing, gravity, and lineSpacingMultiplier', () => {
  assert.equal(cssHexToAndroidHex('#2563eb'), '#2563EB');
  assert.equal(cssHexToAndroidHex('#2563eb80'), '#802563EB');
  assert.equal(cssHexToAndroidHex('#0f8'), '#00FF88');
  assert.equal(cssHexToAndroidHex('#0f8a'), '#AA00FF88');
  assert.equal(cssHexToAndroidHex('rgb(1,2,3)'), '');

  const project = createDefaultProject();
  const ds = project.designSystem;
  const row = createElementFromType('frame', {
    id: 'row_1',
    name: 'Action Row',
    frame: { x: 16, y: 24, width: 320, height: 64, rotation: 0 },
    layout: {
      positionMode: 'flow',
      display: 'flex',
      flexDirection: 'row',
      justifyContent: 'flex-start',
      alignItems: 'center',
      gap: 12,
      padding: 8,
      margin: 0,
      gridCols: 1,
    },
    appearance: {
      ...createElementFromType('frame', {}, ds, 1).appearance,
      background: '#2563EB80',
    },
  }, ds, 1);
  const label = createElementFromType('text', {
    id: 'txt_1',
    parentId: 'row_1',
    name: 'Title',
    frame: { x: 50, y: 90, width: 140, height: 40, rotation: 0 },
    content: { title: 'Hello', body: 'Hello' },
    appearance: {
      ...createElementFromType('text', {}, ds, 2).appearance,
      textColor: '#0F172ACC',
      textAlign: 'center',
      lineHeight: 1.5,
    },
  }, ds, 2);
  const btn = createElementFromType('button', {
    id: 'btn_1',
    parentId: 'row_1',
    name: 'Save',
    frame: { x: 200, y: 90, width: 100, height: 40, rotation: 0 },
    content: { title: 'Save', buttonText: 'Save' },
  }, ds, 3);

  const xml = exportToAndroidXml([row], [row, label, btn], { background: '#FFFFFF' });
  assert.match(xml, /<LinearLayout/);
  assert.match(xml, /android:background="#802563EB"/);
  assert.match(xml, /android:textColor="#CC0F172A"/);
  assert.match(xml, /android:gravity="center"/);
  assert.match(xml, /android:lineSpacingMultiplier="1\.5"/);
  assert.match(xml, /android:layout_marginStart="12dp"/);

  // Extract the LinearLayout interior and confirm children do NOT receive ConstraintLayout attributes
  const innerMatch = xml.match(/<LinearLayout[\s\S]*?>([\s\S]*?)<\/LinearLayout>/);
  assert.ok(innerMatch);
  assert.equal(innerMatch[1].includes('app:layout_constraint'), false);
});

test('renderElementsToSvgString supports asymmetric cornerRadii, drop shadows, cropped images, and wrapped styled text', () => {
  const ds = createDefaultProject().designSystem;
  const baseRect = createElementFromType('rectangle', { id: 'r1', frame: { x: 0, y: 0, width: 120, height: 80, rotation: 0 } }, ds, 1);
  baseRect.appearance.cornerRadii = { tl: 16, tr: 4, br: 12, bl: 0 };
  baseRect.appearance.shadow = 'medium';

  const img = createElementFromType('image', { id: 'i1', frame: { x: 0, y: 100, width: 100, height: 100, rotation: 0 } }, ds, 2);
  img.content.imageUrl = 'data:image/png;base64,iVBORw0KGgo=';
  img.appearance.crop = { x: 10, y: -5, zoom: 1.5 };

  const txt = createElementFromType('text', { id: 't1', frame: { x: 0, y: 220, width: 120, height: 120, rotation: 0 } }, ds, 3);
  txt.content.body = 'Design systems scale smoothly across responsive mobile screens';
  txt.appearance.fontSize = 14;
  txt.appearance.letterSpacing = 0.8;
  txt.appearance.textDecoration = 'underline';
  txt.appearance.textTransform = 'uppercase';

  const svg = renderElementsToSvgString([baseRect, img, txt], [baseRect, img, txt], { width: 200, height: 400 }, ds);
  assert.match(svg, /<path d="M 16 /);
  assert.match(svg, /<feDropShadow[^>]*dy="4"/);
  assert.match(svg, /<g clip-path="url\(#imgclip_i1\)"><image[^>]*transform="translate\(50 150\) scale\(1\.5\)/);
  assert.match(svg, /<tspan[^>]*dy="/);
  assert.match(svg, /letter-spacing="0\.8px"/);
  assert.match(svg, /text-decoration="underline"/);
  assert.match(svg, /text-transform:uppercase/);
  assert.match(svg, />DESIGN</);
  assert.match(svg, />SYSTEMS/);
});

test('buildPdfFromJpegPages writes raw PDF 1.4 binary comment bytes and valid EOF', () => {
  const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);
  const bytes = buildPdfFromJpegPages([{ jpegBytes: fakeJpeg, pixelWidth: 100, pixelHeight: 80 }]);
  const header = new TextDecoder('latin1').decode(bytes.subarray(0, 9));
  assert.equal(header, '%PDF-1.4\n');
  assert.deepEqual(Array.from(bytes.subarray(9, 15)), [0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]);
  const tail = new TextDecoder('latin1').decode(bytes.subarray(bytes.length - 8));
  assert.match(tail, /%%EOF\n$/);
});

test('exportProjectAssetsZip packs deduplicated embedded images, vector SVGs, and design-tokens.json', async () => {
  const project = createDefaultProject();
  project.metadata.name = 'Brand Kit';
  const ds = project.designSystem;
  const pngUrl = 'data:image/png;base64,iVBORw0KGgo=';
  const img1 = createElementFromType('image', { id: 'a1', name: 'Hero Banner', content: { title: 'Hero', imageUrl: pngUrl } }, ds, 1);
  const img2 = createElementFromType('image', { id: 'a2', name: 'Hero Dup', content: { title: 'Dup', imageUrl: pngUrl } }, ds, 2);
  const vec = createElementFromType('vector', {
    id: 'v1',
    name: 'Logo Mark',
    content: {
      title: 'Logo',
      vectorPoints: [{ x: 0, y: 1 }, { x: 0.5, y: 0 }, { x: 1, y: 1 }],
      vectorClosed: true,
    },
  }, ds, 3);
  project.pages[0].elements = [img1, img2, vec];

  const { blob, filename, imageCount, vectorCount } = await exportProjectAssetsZip(project);
  assert.equal(filename, 'brand-kit-assets.zip');
  assert.equal(imageCount, 1);
  assert.equal(vectorCount, 1);

  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  assert.ok(zip.file('images/hero-banner.png'));
  assert.ok(zip.file('vectors/logo-mark.svg'));
  const tokensRaw = await zip.file('design-tokens.json')!.async('string');
  const tokens = JSON.parse(tokensRaw) as { project: string; colors: { primary: string } };
  assert.equal(tokens.project, 'Brand Kit');
  assert.equal(tokens.colors.primary, ds.primaryColor);
});

test('validateProjectIntegrity catches malformed, duplicate, cyclic, and bad-geometry documents', () => {
  const valid = createDefaultProject();
  assert.equal(validateProjectIntegrity(valid).valid, true);

  const badVersion = { ...valid, version: 0 };
  assert.equal(validateProjectIntegrity(badVersion).valid, false);

  const badMeta = { ...valid, metadata: { ...valid.metadata, id: '   ' } };
  assert.equal(validateProjectIntegrity(badMeta).valid, false);

  const noPages = { ...valid, pages: [] };
  assert.equal(validateProjectIntegrity(noPages).valid, false);

  const badActive = { ...valid, activePageId: 'missing_page' };
  assert.equal(validateProjectIntegrity(badActive).valid, false);

  const ds = valid.designSystem;
  const e1 = createElementFromType('frame', { id: 'e1', parentId: 'e2' }, ds, 1);
  const e2 = createElementFromType('frame', { id: 'e2', parentId: 'e1' }, ds, 2);
  const cyclic = { ...valid, pages: [{ ...valid.pages[0], elements: [e1, e2] }] };
  assert.equal(validateProjectIntegrity(cyclic).valid, false);

  // Checksummed recovery checkpoint containing a cycle is rejected on restore
  const storage = makeMemoryStorage();
  const payload = JSON.stringify(cyclic);
  storage.setItem(
    RECOVERY_CHECKPOINT_KEY,
    JSON.stringify({
      version: 1,
      projectId: cyclic.metadata.id,
      projectName: cyclic.metadata.name,
      savedAt: new Date().toISOString(),
      checksum: computeCheckpointChecksum(payload),
      payload,
    })
  );
  assert.equal(getPendingRecoveryCheckpoint(valid, storage), null);

  const missingParent = {
    ...valid,
    pages: [{ ...valid.pages[0], elements: [createElementFromType('rectangle', { id: 'e3', parentId: 'ghost' }, ds, 1)] }],
  };
  assert.equal(validateProjectIntegrity(missingParent).valid, false);

  const dupEl = {
    ...valid,
    pages: [
      {
        ...valid.pages[0],
        elements: [
          createElementFromType('rectangle', { id: 'dup' }, ds, 1),
          createElementFromType('ellipse', { id: 'dup' }, ds, 2),
        ],
      },
    ],
  };
  assert.equal(validateProjectIntegrity(dupEl).valid, false);

  const badGeomEl = createElementFromType('rectangle', { id: 'g1' }, ds, 1);
  badGeomEl.frame.width = 0;
  const badGeom = { ...valid, pages: [{ ...valid.pages[0], elements: [badGeomEl] }] };
  assert.equal(validateProjectIntegrity(badGeom).valid, false);
});

test('COMMIT_PROJECT_SNAPSHOT records live vector edits as a single undo entry', () => {
  let state = createEmptyHistory();
  state = studioReducer(state, {
    type: 'ADD_ELEMENT',
    elementType: 'vector',
    x: 10,
    y: 10,
    overrides: {
      content: {
        title: 'Path',
        vectorPoints: [{ x: 0, y: 1 }, { x: 0.5, y: 0 }, { x: 1, y: 1 }],
        vectorClosed: true,
      },
    },
  });
  const vecId = state.selectedIds[0];
  const before = state.present;
  const pastBefore = state.past.length;

  state = studioReducer(state, {
    type: 'UPDATE_ELEMENTS',
    ids: [vecId],
    skipHistory: true,
    updater: (el) => ({
      ...el,
      content: { ...el.content, vectorPoints: [{ x: 0, y: 1 }, { x: 0.7, y: 0.2 }, { x: 1, y: 1 }] },
    }),
  });
  assert.equal(state.past.length, pastBefore);
  state = studioReducer(state, { type: 'COMMIT_PROJECT_SNAPSHOT', previousProject: before });
  assert.equal(state.past.length, pastBefore + 1);

  state = studioReducer(state, { type: 'UNDO' });
  assert.deepEqual(activeElements(state)[0].content.vectorPoints![1], { x: 0.5, y: 0 });
});
