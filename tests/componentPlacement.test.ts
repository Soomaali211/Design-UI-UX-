import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultProject } from '../src/utils/defaults';
import { studioReducer, type HistoryState } from '../src/utils/studioReducer';

function createState(): HistoryState {
  const project = createDefaultProject();
  return { past: [], present: project, future: [], selectedIds: [], clipboard: [] };
}

test('new canvas elements are appended below tall existing content without a 1200px cap', () => {
  const state = createState();
  const page = state.present.pages.find((item) => item.id === state.present.activePageId)!;
  const last = page.elements[page.elements.length - 1];
  last.frame = { ...last.frame, y: 1300, height: 500 };

  const next = studioReducer(state, { type: 'ADD_ELEMENT', elementType: 'button' });
  const nextPage = next.present.pages.find((item) => item.id === page.id)!;
  const added = nextPage.elements.find((item) => !page.elements.some((old) => old.id === item.id))!;

  assert.equal(added.frame.y, 1816);
});

test('reusable component instances are inserted below existing content, not overlaid at the 1200px cap', () => {
  const state = createState();
  const page = state.present.pages.find((item) => item.id === state.present.activePageId)!;
  const source = page.elements[page.elements.length - 1];
  source.frame = { ...source.frame, y: 1300, height: 500 };

  const saved = studioReducer(state, {
    type: 'SAVE_REUSABLE_COMPONENT',
    elementId: source.id,
    name: 'Tall reusable block',
    category: 'Custom',
  });
  const componentId = saved.present.reusableComponents[0].id;
  const templateBefore = JSON.parse(JSON.stringify(saved.present.reusableComponents[0].template));

  const inserted = studioReducer(saved, {
    type: 'INSERT_REUSABLE_COMPONENT',
    componentId,
  });
  const insertedPage = inserted.present.pages.find((item) => item.id === page.id)!;
  const instance = insertedPage.elements.find((item) => !page.elements.some((old) => old.id === item.id))!;

  assert.equal(instance.frame.y, 1816);
  assert.notEqual(instance.id, source.id);
  assert.deepEqual(inserted.present.reusableComponents[0].template, templateBefore);
});

test('inserting a missing reusable component is a no-op', () => {
  const state = createState();
  const next = studioReducer(state, {
    type: 'INSERT_REUSABLE_COMPONENT',
    componentId: 'missing-component',
  });
  assert.equal(next, state);
});
