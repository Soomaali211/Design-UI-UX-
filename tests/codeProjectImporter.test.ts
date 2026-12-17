import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { importZipArchive } from '../src/utils/codeProjectImporter';

function asArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

test('Code ZIP import extracts supported source files and strips a common root folder', async () => {
  const zip = new JSZip();
  zip.file('sample-project/index.html', '<h1>Forma</h1>');
  zip.file('sample-project/styles.css', 'h1 { color: blue; }');
  const bytes = await zip.generateAsync({ type: 'uint8array' });
  const file = new File([asArrayBuffer(bytes)], 'sample-project.zip', { type: 'application/zip' });

  const project = await importZipArchive(file);
  assert.equal(project.sourceType, 'zip');
  assert.ok(project.files['index.html']);
  assert.equal(project.files['index.html'].content, '<h1>Forma</h1>');
  assert.ok(project.files['styles.css']);
});

test('Code ZIP import rejects oversized archives and excessive file counts', async () => {
  const oversized = new File(
    [new Uint8Array(20 * 1024 * 1024 + 1)],
    'oversized.zip',
    { type: 'application/zip' }
  );
  await assert.rejects(() => importZipArchive(oversized), /20 MB upload limit/);

  const zip = new JSZip();
  for (let index = 0; index < 501; index += 1) {
    zip.file(`source/file-${index}.js`, 'export {};');
  }
  const bytes = await zip.generateAsync({ type: 'uint8array' });
  const tooManyFiles = new File([asArrayBuffer(bytes)], 'too-many-files.zip', { type: 'application/zip' });
  await assert.rejects(() => importZipArchive(tooManyFiles), /more than 500 files/);
});
