import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultProject } from '../src/utils/defaults';
import { studioReducer, type HistoryState } from '../src/utils/studioReducer';

function createState(): HistoryState {
  return { past: [], present: createDefaultProject(), future: [], selectedIds: [], clipboard: [] };
}

test('adding a page preserves existing screens and opens the new page', () => {
  const state = createState();
  const originalPages = state.present.pages;
  const next = studioReducer(state, { type: 'ADD_PAGE', name: 'Profile' });

  assert.equal(next.present.pages.length, originalPages.length + 1);
  assert.equal(next.present.pages[next.present.pages.length - 1].name, 'Profile');
  assert.equal(next.present.activePageId, next.present.pages[next.present.pages.length - 1].id);
  for (const page of originalPages) {
    const preserved = next.present.pages.find((item) => item.id === page.id)!;
    assert.equal(preserved.name, page.name);
    assert.deepEqual(preserved.elements.map((element) => element.id), page.elements.map((element) => element.id));
  }
  assert.equal(next.past.length, 1);
});

test('duplicating a page creates independent element ids and preserves its content', () => {
  const state = createState();
  const source = state.present.pages[0];
  const next = studioReducer(state, { type: 'DUPLICATE_PAGE', pageId: source.id });
  const duplicate = next.present.pages.find((page) => page.id === next.present.activePageId)!;

  assert.notEqual(duplicate.id, source.id);
  assert.equal(duplicate.name, source.name + ' Copy');
  assert.deepEqual(
    duplicate.elements.map((element) => ({
      type: element.type,
      title: element.content.title,
      subtitle: element.content.subtitle,
      body: element.content.body,
      buttonText: element.content.buttonText,
    })),
    source.elements.map((element) => ({
      type: element.type,
      title: element.content.title,
      subtitle: element.content.subtitle,
      body: element.content.body,
      buttonText: element.content.buttonText,
    }))
  );
  assert.equal(new Set(duplicate.elements.map((element) => element.id)).size, duplicate.elements.length);
  assert.ok(duplicate.elements.every((element) => !source.elements.some((original) => original.id === element.id)));
});

test('deleting the active page removes dangling links and selects a remaining page', () => {
  const state = createState();
  const first = state.present.pages[0];
  const second = state.present.pages[1];
  first.linksTo = [second.id];
  second.parentId = first.id;
  const active = { ...state, present: { ...state.present, activePageId: first.id } };
  const next = studioReducer(active, { type: 'DELETE_PAGE', pageId: first.id });

  assert.ok(!next.present.pages.some((page) => page.id === first.id));
  assert.equal(next.present.activePageId, next.present.pages[0].id);
  assert.ok(next.present.pages.every((page) => !page.linksTo.includes(first.id)));
  assert.ok(next.present.pages.every((page) => page.parentId !== first.id));
});

test('page reorder updates order and synchronizes navigation labels', () => {
  const state = createState();
  const ordered = [...state.present.pages].sort((a, b) => a.order - b.order);
  const next = studioReducer(state, { type: 'REORDER_PAGE_LIST', fromIndex: 0, toIndex: 1 });
  const nextOrdered = [...next.present.pages].sort((a, b) => a.order - b.order);

  assert.equal(nextOrdered[0].id, ordered[1].id);
  assert.equal(nextOrdered[1].id, ordered[0].id);
  assert.deepEqual(nextOrdered.map((page) => page.order), nextOrdered.map((_, index) => index));
  for (const page of next.present.pages) {
    for (const element of page.elements.filter((item) => item.type === 'header' || item.type === 'navbar' || item.type === 'sidebar')) {
      assert.deepEqual(element.content.items, nextOrdered.filter((item) => item.showInNav).map((item) => item.name));
    }
  }
});

test('switching active pages clears selection without creating an undo entry', () => {
  const state = createState();
  const target = state.present.pages.find((page) => page.id !== state.present.activePageId)!;
  const selected = { ...state, selectedIds: ['element-1'] };
  const next = studioReducer(selected, { type: 'SET_ACTIVE_PAGE', pageId: target.id });

  assert.equal(next.present.activePageId, target.id);
  assert.deepEqual(next.selectedIds, []);
  assert.equal(next.past.length, state.past.length);
  assert.equal(next.present.pages, state.present.pages);
});

test('page links can be toggled on and off but cannot link to the same page', () => {
  const state = createState();
  const withTarget = studioReducer(state, { type: 'ADD_PAGE', name: 'New Link Target' });
  const from = withTarget.present.pages[0];
  const to = withTarget.present.pages[withTarget.present.pages.length - 1];
  const linked = studioReducer(withTarget, { type: 'TOGGLE_PAGE_LINK', fromPageId: from.id, toPageId: to.id });
  assert.ok(linked.present.pages.find((page) => page.id === from.id)!.linksTo.includes(to.id));

  const unlinked = studioReducer(linked, { type: 'TOGGLE_PAGE_LINK', fromPageId: from.id, toPageId: to.id });
  assert.ok(!unlinked.present.pages.find((page) => page.id === from.id)!.linksTo.includes(to.id));

  const selfLink = studioReducer(withTarget, { type: 'TOGGLE_PAGE_LINK', fromPageId: from.id, toPageId: from.id });
  assert.equal(selfLink, withTarget);
});


test('undo and redo retain the selected page when switching between existing pages', () => {
  const state = createState();
  const target = state.present.pages.find((page) => page.id !== state.present.activePageId)!;
  const edited = studioReducer(state, { type: 'UPDATE_METADATA', patch: { name: 'Edited Project' } });
  const switched = studioReducer(edited, { type: 'SET_ACTIVE_PAGE', pageId: target.id });

  const undone = studioReducer(switched, { type: 'UNDO' });
  assert.equal(undone.present.activePageId, target.id);
  assert.equal(undone.present.metadata.name, state.present.metadata.name);

  const redone = studioReducer(undone, { type: 'REDO' });
  assert.equal(redone.present.activePageId, target.id);
  assert.equal(redone.present.metadata.name, 'Edited Project');
});

test('switching to an unknown page is a no-op', () => {
  const state = createState();
  const next = studioReducer(state, { type: 'SET_ACTIVE_PAGE', pageId: 'missing-page' });
  assert.equal(next, state);
});

test('invalid page links and deletions are safe no-ops', () => {
  const state = createState();
  const missingLink = studioReducer(state, {
    type: 'TOGGLE_PAGE_LINK',
    fromPageId: state.present.pages[0].id,
    toPageId: 'missing-page',
  });
  const missingSource = studioReducer(state, {
    type: 'TOGGLE_PAGE_LINK',
    fromPageId: 'missing-page',
    toPageId: state.present.pages[0].id,
  });
  const missingDelete = studioReducer(state, { type: 'DELETE_PAGE', pageId: 'missing-page' });

  assert.equal(missingLink, state);
  assert.equal(missingSource, state);
  assert.equal(missingDelete, state);
});

test('adding a page with an unknown parent does not create a dangling hierarchy reference', () => {
  const state = createState();
  const next = studioReducer(state, {
    type: 'ADD_PAGE',
    name: 'Orphan-safe page',
    parentId: 'missing-parent',
  });
  const added = next.present.pages.find((page) => page.id === next.present.activePageId)!;

  assert.equal(added.parentId, null);
  assert.equal(next.present.pages.length, state.present.pages.length + 1);
});

test('updating or templating an unknown page does not create undo history', () => {
  const state = createState();
  assert.equal(studioReducer(state, {
    type: 'UPDATE_PAGE',
    pageId: 'missing-page',
    patch: { name: 'Ghost page' },
  }), state);
  assert.equal(studioReducer(state, {
    type: 'APPLY_WIREFRAME_TEMPLATE',
    pageId: 'missing-page',
    templateId: 'blank',
  }), state);
});
