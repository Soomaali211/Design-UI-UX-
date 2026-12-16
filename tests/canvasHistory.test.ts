import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultProject } from '../src/utils/defaults';
import { studioReducer, type HistoryState } from '../src/utils/studioReducer';

function createState(): HistoryState {
  return { past: [], present: createDefaultProject(), future: [], selectedIds: [], clipboard: [] };
}

test('a completed canvas move is one undoable and redoable history step', () => {
  const state = createState();
  const page = state.present.pages.find((item) => item.id === state.present.activePageId)!;
  const element = page.elements[0];
  const before = { ...element.frame };
  const movedX = before.x + 48;

  const live = studioReducer(state, {
    type: 'UPDATE_ELEMENT_FRAME',
    id: element.id,
    frame: { x: movedX },
    skipHistory: true,
  });
  assert.equal(live.past.length, 0);

  const committed = studioReducer(live, {
    type: 'COMMIT_ELEMENT_FRAME_EDIT',
    beforeFrames: [{ id: element.id, frame: before }],
  });
  assert.equal(committed.past.length, 1);
  assert.equal(committed.present.pages.find((item) => item.id === page.id)!.elements[0].frame.x, movedX);

  const undone = studioReducer(committed, { type: 'UNDO' });
  assert.equal(undone.present.pages.find((item) => item.id === page.id)!.elements[0].frame.x, before.x);

  const redone = studioReducer(undone, { type: 'REDO' });
  assert.equal(redone.present.pages.find((item) => item.id === page.id)!.elements[0].frame.x, movedX);
});

test('a no-op canvas gesture does not create an undo history entry', () => {
  const state = createState();
  const page = state.present.pages.find((item) => item.id === state.present.activePageId)!;
  const element = page.elements[0];
  const result = studioReducer(state, {
    type: 'COMMIT_ELEMENT_FRAME_EDIT',
    beforeFrames: [{ id: element.id, frame: { ...element.frame } }],
  });

  assert.equal(result.past.length, 0);
  assert.equal(result.present, state.present);
});

test('a grouped move is committed as one history entry for every moved element', () => {
  const state = createState();
  const page = state.present.pages.find((item) => item.id === state.present.activePageId)!;
  const elements = page.elements.slice(0, 2);
  const beforeFrames = elements.map((element) => ({ id: element.id, frame: { ...element.frame } }));
  let live = state;
  for (const element of elements) {
    live = studioReducer(live, {
      type: 'UPDATE_ELEMENT_FRAME',
      id: element.id,
      frame: { x: element.frame.x + 32 },
      skipHistory: true,
    });
  }

  const committed = studioReducer(live, { type: 'COMMIT_ELEMENT_FRAME_EDIT', beforeFrames });
  assert.equal(committed.past.length, 1);
  const undone = studioReducer(committed, { type: 'UNDO' });
  const restored = undone.present.pages.find((item) => item.id === page.id)!.elements;
  for (const original of beforeFrames) {
    assert.equal(restored.find((item) => item.id === original.id)!.frame.x, original.frame.x);
  }
});
