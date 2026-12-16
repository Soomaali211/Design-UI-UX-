import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveWorkspaceLayout } from '../src/utils/workspaceLayout';

test('wide workspace keeps both inspectors and bottom docked', () => {
  const layout = resolveWorkspaceLayout(1440);
  assert.equal(layout.mode, 'wide');
  assert.equal(layout.leftPanel, 'docked');
  assert.equal(layout.rightPanel, 'docked');
  assert.equal(layout.bottomPanel, 'docked');
  assert.equal(layout.showPersistentToolRail, false);
});

test('medium workspace uses overlay side panels while retaining a docked bottom panel', () => {
  const layout = resolveWorkspaceLayout(900);
  assert.equal(layout.mode, 'medium');
  assert.equal(layout.leftPanel, 'overlay');
  assert.equal(layout.rightPanel, 'overlay');
  assert.equal(layout.bottomPanel, 'docked');
  assert.equal(layout.showPersistentToolRail, true);
});

test('compact Android workspace presents all panels as sheets and prioritizes canvas', () => {
  const layout = resolveWorkspaceLayout(390);
  assert.equal(layout.mode, 'compact');
  assert.equal(layout.leftPanel, 'sheet');
  assert.equal(layout.rightPanel, 'sheet');
  assert.equal(layout.bottomPanel, 'sheet');
  assert.equal(layout.canvasPriority, 'maximum');
  assert.equal(layout.minTouchTargetPx, 44);
});

test('breakpoint edges are deterministic', () => {
  assert.equal(resolveWorkspaceLayout(1199).mode, 'medium');
  assert.equal(resolveWorkspaceLayout(1200).mode, 'wide');
  assert.equal(resolveWorkspaceLayout(768).mode, 'medium');
  assert.equal(resolveWorkspaceLayout(767).mode, 'compact');
});

test('invalid and negative viewport widths safely resolve to compact mode', () => {
  assert.equal(resolveWorkspaceLayout(Number.NaN).mode, 'compact');
  assert.equal(resolveWorkspaceLayout(-100).mode, 'compact');
});
