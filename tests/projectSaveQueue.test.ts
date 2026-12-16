import test from 'node:test';
import assert from 'node:assert/strict';
import { serializeProjectSave } from '../src/utils/projectSaveQueue';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => { resolve = done; });
  return { promise, resolve };
}

test('saves for the same project run in request order', async () => {
  const firstGate = deferred();
  const firstStarted = deferred();
  const started: string[] = [];

  const first = serializeProjectSave('project-a', async () => {
    started.push('first-start');
    firstStarted.resolve();
    await firstGate.promise;
    started.push('first-end');
  });
  const second = serializeProjectSave('project-a', async () => {
    started.push('second-start');
  });

  await firstStarted.promise;
  assert.deepEqual(started, ['first-start']);
  firstGate.resolve();
  await Promise.all([first, second]);

  assert.deepEqual(started, ['first-start', 'first-end', 'second-start']);
});

test('different projects can save independently', async () => {
  const gate = deferred();
  const firstStarted = deferred();
  const started: string[] = [];

  const blocked = serializeProjectSave('project-a', async () => {
    started.push('a-start');
    firstStarted.resolve();
    await gate.promise;
  });
  await firstStarted.promise;

  const independent = serializeProjectSave('project-b', async () => {
    started.push('b-start');
  });

  await independent;
  assert.deepEqual(started, ['a-start', 'b-start']);
  gate.resolve();
  await blocked;
});

test('a failed save does not prevent the next save for that project', async () => {
  const order: string[] = [];
  const failed = serializeProjectSave('project-c', async () => {
    order.push('failed');
    throw new Error('simulated storage failure');
  });
  const next = serializeProjectSave('project-c', async () => {
    order.push('next');
  });

  await assert.rejects(failed, /simulated storage failure/);
  await next;
  assert.deepEqual(order, ['failed', 'next']);
});
