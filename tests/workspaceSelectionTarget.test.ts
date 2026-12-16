import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSelectionTarget } from '../src/utils/workspaceState';

test('clears stale element inspector target when selection is empty', () => {
  assert.equal(normalizeSelectionTarget('element', 0), 'canvas');
});

test('keeps element inspector target while elements remain selected', () => {
  assert.equal(normalizeSelectionTarget('element', 1), 'element');
  assert.equal(normalizeSelectionTarget('element', 3), 'element');
});

test('preserves explicit screen and canvas targets with no selection', () => {
  assert.equal(normalizeSelectionTarget('screen', 0), 'screen');
  assert.equal(normalizeSelectionTarget('canvas', 0), 'canvas');
});
