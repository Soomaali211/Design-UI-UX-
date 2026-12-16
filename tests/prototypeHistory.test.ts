import test from 'node:test';
import assert from 'node:assert/strict';
import { appendPrototypeHistory, prunePrototypeHistory } from '../src/utils/prototypeHistory';

test('navigating to a page already in the trail truncates forward history', () => {
  assert.deepEqual(
    appendPrototypeHistory(['home', 'about', 'settings'], 'about'),
    ['home', 'about']
  );
});

test('navigating to the current page does not create duplicate history', () => {
  assert.deepEqual(
    appendPrototypeHistory(['home', 'about'], 'about'),
    ['home', 'about']
  );
});

test('new navigation appends and keeps the trail bounded', () => {
  assert.deepEqual(
    appendPrototypeHistory(['a', 'b', 'c', 'd', 'e', 'f'], 'g'),
    ['b', 'c', 'd', 'e', 'f', 'g']
  );
});

test('page deletion prunes invalid entries and retains the current valid page', () => {
  assert.deepEqual(
    prunePrototypeHistory(['home', 'removed', 'profile'], new Set(['home', 'profile']), 'profile'),
    ['home', 'profile']
  );
});

test('history pruning can recover a valid current page missing from the trail', () => {
  assert.deepEqual(
    prunePrototypeHistory(['home', 'removed'], new Set(['home', 'profile']), 'profile'),
    ['home', 'profile']
  );
});

test('history helpers handle empty and invalid targets safely', () => {
  assert.deepEqual(appendPrototypeHistory([], ''), []);
  assert.deepEqual(prunePrototypeHistory(['gone'], new Set(), 'gone'), []);
});

test('history pruning collapses adjacent duplicate visits', () => {
  assert.deepEqual(
    prunePrototypeHistory(['home', 'about', 'about', 'removed', 'profile'], new Set(['home', 'about', 'profile']), 'profile'),
    ['home', 'about', 'profile']
  );
});
