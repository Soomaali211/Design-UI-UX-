import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeProjectSummaries, selectNewestProject } from '../src/utils/projectReconciliation';

function project(id: string, updatedAt?: string, label = id) {
  return { metadata: { id, updatedAt }, label };
}

test('selects the newest copy when storage backends disagree', () => {
  const older = project('project-a', '2026-12-01T10:00:00.000Z', 'IndexedDB');
  const newer = project('project-a', '2026-12-02T10:00:00.000Z', 'Android');
  assert.equal(selectNewestProject([older, newer])?.label, 'Android');
});

test('does not return a different project when an id is requested', () => {
  assert.equal(selectNewestProject([project('project-a')], 'project-b'), null);
});

test('keeps deterministic backend priority for equal or invalid timestamps', () => {
  const first = project('project-a', 'not-a-date', 'native');
  const second = project('project-a', undefined, 'cache');
  assert.equal(selectNewestProject([first, second])?.label, 'native');
});

test('merges catalogs so projects in secondary stores remain visible', () => {
  const merged = mergeProjectSummaries([
    [{ id: 'native-a', updatedAt: '2026-12-03T00:00:00.000Z' }],
    [
      { id: 'idb-a', updatedAt: '2026-12-02T00:00:00.000Z' },
      { id: 'native-a', updatedAt: '2026-12-01T00:00:00.000Z' },
    ],
    [{ id: 'legacy-a', updatedAt: '2026-11-30T00:00:00.000Z' }],
  ]);

  assert.deepEqual(merged.map((item) => item.id), ['native-a', 'idb-a', 'legacy-a']);
  assert.equal(merged[0].updatedAt, '2026-12-03T00:00:00.000Z');
});

test('uses the newest summary for duplicate ids and ignores empty ids', () => {
  const merged = mergeProjectSummaries([
    [{ id: 'same', updatedAt: '2026-12-01T00:00:00.000Z', name: 'old' }],
    [
      { id: '', updatedAt: '2026-12-05T00:00:00.000Z', name: 'invalid' },
      { id: 'same', updatedAt: '2026-12-04T00:00:00.000Z', name: 'new' },
    ],
  ]);

  assert.equal(merged.length, 1);
  assert.equal(merged[0].name, 'new');
});
