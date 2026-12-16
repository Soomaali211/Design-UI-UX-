import test from 'node:test';
import assert from 'node:assert/strict';
import { clientPointToCanvas } from '../src/utils/canvasCoordinates';

test('converts client coordinates at 100 percent zoom', () => {
  assert.deepEqual(clientPointToCanvas(160, 250, { left: 100, top: 200 }, 1), { x: 60, y: 50 });
});

test('converts client coordinates at scaled zoom', () => {
  assert.deepEqual(clientPointToCanvas(220, 320, { left: 100, top: 200 }, 2), { x: 60, y: 60 });
});

test('uses a safe scale for invalid zoom values', () => {
  assert.deepEqual(clientPointToCanvas(160, 250, { left: 100, top: 200 }, 0), { x: 60, y: 50 });
  assert.deepEqual(clientPointToCanvas(160, 250, { left: 100, top: 200 }, Number.NaN), { x: 60, y: 50 });
});
