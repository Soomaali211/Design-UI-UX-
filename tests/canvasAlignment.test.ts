import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultProject } from '../src/utils/defaults';
import { studioReducer, type HistoryState } from '../src/utils/studioReducer';

function createHistoryState(orientation: 'portrait' | 'landscape' = 'landscape'): HistoryState {
  const project = createDefaultProject();
  project.metadata.orientation = orientation;
  return { past: [], present: project, future: [], selectedIds: [], clipboard: [] };
}

test('single-element horizontal alignment uses the portrait artboard width', () => {
  const state = createHistoryState('portrait');
  const page = state.present.pages.find((item) => item.id === state.present.activePageId)!;
  const element = page.elements.find((item) => !item.locked)!;
  state.selectedIds = [element.id];

  const next = studioReducer(state, { type: 'ALIGN_SELECTED', alignment: 'right' });
  const aligned = next.present.pages.find((item) => item.id === page.id)!.elements.find((item) => item.id === element.id)!;

  assert.equal(aligned.frame.x, 480 - 24 - element.frame.width);
});

test('single-element bottom alignment stays inside the computed artboard height', () => {
  const state = createHistoryState('portrait');
  const page = state.present.pages.find((item) => item.id === state.present.activePageId)!;
  const element = page.elements.find((item) => !item.locked)!;
  const artboardHeight = Math.max(
    860,
    page.elements.reduce((max, item) => Math.max(max, item.frame.y + item.frame.height + 120), 820)
  );
  state.selectedIds = [element.id];

  const next = studioReducer(state, { type: 'ALIGN_SELECTED', alignment: 'bottom' });
  const aligned = next.present.pages.find((item) => item.id === page.id)!.elements.find((item) => item.id === element.id)!;

  assert.equal(aligned.frame.y + aligned.frame.height, artboardHeight - 20);
});

test('multi-selection alignment remains relative to the selection bounds', () => {
  const state = createHistoryState('landscape');
  const page = state.present.pages.find((item) => item.id === state.present.activePageId)!;
  const selected = page.elements.filter((item) => !item.locked).slice(0, 2);
  assert.equal(selected.length, 2);
  const left = Math.min(...selected.map((item) => item.frame.x));
  state.selectedIds = selected.map((item) => item.id);

  const next = studioReducer(state, { type: 'ALIGN_SELECTED', alignment: 'left' });
  const aligned = next.present.pages.find((item) => item.id === page.id)!.elements.filter((item) => state.selectedIds.includes(item.id));

  assert.ok(aligned.every((item) => item.frame.x === left));
});
