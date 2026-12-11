import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const outDir = path.join(ROOT, 'dist-electron');
fs.mkdirSync(outDir, { recursive: true });

async function buildElectron() {
  await esbuild.build({
    entryPoints: [path.join(ROOT, 'electron', 'main.ts')],
    outfile: path.join(outDir, 'main.cjs'),
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'cjs',
    external: ['electron', 'electron-updater', 'esbuild'],
    sourcemap: true,
  });

  await esbuild.build({
    entryPoints: [path.join(ROOT, 'electron', 'preload.ts')],
    outfile: path.join(outDir, 'preload.cjs'),
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'cjs',
    external: ['electron'],
    sourcemap: true,
  });

  console.log('Built dist-electron/main.cjs and dist-electron/preload.cjs');
}

buildElectron().catch((err) => {
  console.error(err);
  process.exit(1);
});
