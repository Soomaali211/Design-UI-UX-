import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveMarqueeSelection, restoreMarqueeSelection } from '../src/utils/canvasSelection';

test('marquee selection replaces the previous selection when Shift is not held', () => {
  assert.deepEqual(resolveMarqueeSelection(['old-a', 'old-b'], ['hit-a'], false), ['hit-a']);
});

test('Shift-marquee selection adds hits without duplicating existing ids', () => {
  assert.deepEqual(
    resolveMarqueeSelection(['base-a', 'shared'], ['shared', 'hit-b'], true),
    ['base-a', 'shared', 'hit-b']
  );
});

test('cancelled marquee selection restores the original ids and selection target', () => {
  const baseIds = ['element-a', 'element-b'];
  const restored = restoreMarqueeSelection(baseIds, 'element');

  assert.deepEqual(restored, {
    selectedIds: ['element-a', 'element-b'],
    selectionTarget: 'element',
  });
  assert.notEqual(restored.selectedIds, baseIds);
});

test('cancelled empty marquee selection restores the original canvas or screen target', () => {
  assert.deepEqual(restoreMarqueeSelection([], 'canvas'), {
    selectedIds: [],
    selectionTarget: 'canvas',
  });
  assert.deepEqual(restoreMarqueeSelection([], 'screen'), {
    selectedIds: [],
    selectionTarget: 'screen',
  });
});
