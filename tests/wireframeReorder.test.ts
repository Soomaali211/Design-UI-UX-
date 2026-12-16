import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultProject } from '../src/utils/defaults';
import { studioReducer, type HistoryState } from '../src/utils/studioReducer';

function createState(): HistoryState {
  const project = createDefaultProject();
  const page = project.pages.find((item) => item.id === project.activePageId)!;
  const elements = page.elements.slice(0, 3);
  elements[0].zIndex = 30;
  elements[1].zIndex = 10;
  elements[2].zIndex = 20;
  // Deliberately make array order differ from visual stacking order.
  page.elements = [elements[0], elements[1], elements[2], ...page.elements.slice(3)];
  return { past: [], present: project, future: [], selectedIds: [], clipboard: [] };
}

test('wireframe reorder uses z-index order even when persisted array order differs', () => {
  const state = createState();
  const page = state.present.pages.find((item) => item.id === state.present.activePageId)!;
  const ordered = [...page.elements].sort((a, b) => a.zIndex - b.zIndex);
  const firstId = ordered[0].id;
  const secondId = ordered[1].id;
  const next = studioReducer(state, {
    type: 'REORDER_PAGE_ELEMENTS',
    pageId: page.id,
    fromIndex: 0,
    toIndex: 1,
  });
  const nextPage = next.present.pages.find((item) => item.id === page.id)!;
  const nextOrdered = [...nextPage.elements].sort((a, b) => a.zIndex - b.zIndex);

  assert.equal(nextOrdered[0].id, secondId);
  assert.equal(nextOrdered[1].id, firstId);
});

test('wireframe reorder preserves every canvas frame and element geometry', () => {
  const state = createState();
  const page = state.present.pages.find((item) => item.id === state.present.activePageId)!;
  const before = new Map(page.elements.map((el) => [el.id, { ...el.frame }]));
  const next = studioReducer(state, {
    type: 'REORDER_PAGE_ELEMENTS',
    pageId: page.id,
    fromIndex: 0,
    toIndex: 2,
  });
  const nextPage = next.present.pages.find((item) => item.id === page.id)!;

  for (const element of nextPage.elements) {
    assert.deepEqual(element.frame, before.get(element.id));
  }
});

test('wireframe reorder creates one undoable history step', () => {
  const state = createState();
  const page = state.present.pages.find((item) => item.id === state.present.activePageId)!;
  const next = studioReducer(state, {
    type: 'REORDER_PAGE_ELEMENTS',
    pageId: page.id,
    fromIndex: 0,
    toIndex: 1,
  });
  assert.equal(next.past.length, 1);
  const undone = studioReducer(next, { type: 'UNDO' });
  assert.deepEqual(
    undone.present.pages.find((item) => item.id === page.id)!.elements.map((el) => [el.id, el.zIndex]),
    page.elements.map((el) => [el.id, el.zIndex])
  );
});

test('invalid or unchanged wireframe reorder is a no-op', () => {
  const state = createState();
  const page = state.present.pages.find((item) => item.id === state.present.activePageId)!;
  const unchanged = studioReducer(state, {
    type: 'REORDER_PAGE_ELEMENTS',
    pageId: page.id,
    fromIndex: 1,
    toIndex: 1,
  });
  const invalid = studioReducer(state, {
    type: 'REORDER_PAGE_ELEMENTS',
    pageId: page.id,
    fromIndex: -1,
    toIndex: 1,
  });
  assert.equal(unchanged, state);
  assert.equal(invalid, state);
});
