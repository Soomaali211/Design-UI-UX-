import test from 'node:test';
import assert from 'node:assert/strict';
import { bindCancelablePointerSession } from '../src/utils/pointerSession';

test('pointer cancellation ends the session and invokes rollback once', () => {
  const target = new EventTarget();
  let moves = 0;
  let cancellations = 0;

  bindCancelablePointerSession(target, () => { moves += 1; }, () => { cancellations += 1; });
  target.dispatchEvent(new Event('pointermove'));
  target.dispatchEvent(new Event('pointercancel'));
  target.dispatchEvent(new Event('pointermove'));
  target.dispatchEvent(new Event('pointercancel'));

  assert.equal(moves, 1);
  assert.equal(cancellations, 1);
});

test('pointer up completes the session without rollback', () => {
  const target = new EventTarget();
  let moves = 0;
  let cancellations = 0;

  bindCancelablePointerSession(target, () => { moves += 1; }, () => { cancellations += 1; });
  target.dispatchEvent(new Event('pointerup'));
  target.dispatchEvent(new Event('pointermove'));

  assert.equal(moves, 0);
  assert.equal(cancellations, 0);
});

test('window blur cancels an active pointer session', () => {
  const target = new EventTarget();
  let cancellations = 0;

  bindCancelablePointerSession(target, () => undefined, () => { cancellations += 1; });
  target.dispatchEvent(new Event('blur'));

  assert.equal(cancellations, 1);
});
