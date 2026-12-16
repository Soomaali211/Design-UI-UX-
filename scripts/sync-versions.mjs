import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const checkOnly = process.argv.includes('--check');

const versionPath = path.join(ROOT, 'version.json');
const meta = JSON.parse(fs.readFileSync(versionPath, 'utf8'));

if (!/^\d+\.\d+\.\d+(-[a-zA-Z0-9.]+)?$/.test(meta.version)) {
  console.error(`Invalid semantic version in version.json: "${meta.version}"`);
  process.exit(1);
}
if (!Number.isInteger(meta.androidVersionCode) || meta.androidVersionCode < 1) {
  console.error(`Invalid androidVersionCode in version.json: "${meta.androidVersionCode}"`);
  process.exit(1);
}

let mismatchCount = 0;

// 1. Sync package.json
const pkgPath = path.join(ROOT, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
if (pkg.version !== meta.version) {
  if (checkOnly) {
    console.error(`package.json version "${pkg.version}" !== version.json "${meta.version}"`);
    mismatchCount++;
  } else {
    pkg.version = meta.version;
    fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
  }
}

// 1b. Sync package-lock.json root version if present
const lockPath = path.join(ROOT, 'package-lock.json');
if (fs.existsSync(lockPath)) {
  const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
  const rootEntry = lock.packages && typeof lock.packages === 'object' ? lock.packages[''] : null;
  const topMismatch = lock.version !== meta.version;
  const rootMismatch = rootEntry && typeof rootEntry === 'object' && rootEntry.version !== meta.version;
  if (topMismatch || rootMismatch) {
    if (checkOnly) {
      console.error(`package-lock.json version is out of sync with version.json "${meta.version}"`);
      mismatchCount++;
    } else {
      lock.version = meta.version;
      if (rootEntry && typeof rootEntry === 'object') {
        rootEntry.version = meta.version;
      }
      fs.writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n', 'utf8');
    }
  }
}

// 2. Sync src/config/releaseConfig.ts
const releaseConfigPath = path.join(ROOT, 'src', 'config', 'releaseConfig.ts');
fs.mkdirSync(path.dirname(releaseConfigPath), { recursive: true });
const expectedReleaseConfig = `// Auto-generated from version.json via scripts/sync-versions.mjs — do not edit manually.
export const RELEASE_CONFIG = {
  version: ${JSON.stringify(meta.version)},
  androidVersionCode: ${meta.androidVersionCode},
  appId: ${JSON.stringify(meta.appId)},
  productName: ${JSON.stringify(meta.productName)},
  githubOwner: ${JSON.stringify(meta.githubOwner)},
  githubRepo: ${JSON.stringify(meta.githubRepo)},
  publisher: ${JSON.stringify(meta.publisher)},
  description: ${JSON.stringify(meta.description)},
} as const;
`;
const currentReleaseConfig = fs.existsSync(releaseConfigPath)
  ? fs.readFileSync(releaseConfigPath, 'utf8')
  : '';
if (currentReleaseConfig !== expectedReleaseConfig) {
  if (checkOnly) {
    console.error('src/config/releaseConfig.ts is out of sync with version.json');
    mismatchCount++;
  } else {
    fs.writeFileSync(releaseConfigPath, expectedReleaseConfig, 'utf8');
  }
}

// 3. Sync electron-builder.yml if present
const builderYmlPath = path.join(ROOT, 'electron-builder.yml');
if (fs.existsSync(builderYmlPath)) {
  const rawYml = fs.readFileSync(builderYmlPath, 'utf8');
  const nextYml = rawYml
    .replace(/^appId:\s*.+$/m, `appId: ${meta.appId}`)
    .replace(/^productName:\s*.+$/m, `productName: ${meta.productName}`)
    .replace(/owner:\s*.+$/m, `owner: ${meta.githubOwner}`)
    .replace(/repo:\s*.+$/m, `repo: ${meta.githubRepo}`);
  if (rawYml !== nextYml) {
    if (checkOnly) {
      console.error('electron-builder.yml is out of sync with version.json');
      mismatchCount++;
    } else {
      fs.writeFileSync(builderYmlPath, nextYml, 'utf8');
    }
  }
}

// 4. Sync android/app/build.gradle if present
const gradlePath = path.join(ROOT, 'android', 'app', 'build.gradle');
if (fs.existsSync(gradlePath)) {
  const rawGradle = fs.readFileSync(gradlePath, 'utf8');
  const nextGradle = rawGradle
    .replace(/applicationId\s+"[^"]+"/g, `applicationId "${meta.appId}"`)
    .replace(/versionCode\s+\d+/g, `versionCode ${meta.androidVersionCode}`)
    .replace(/versionName\s+"[^"]+"/g, `versionName "${meta.version}"`);
  if (rawGradle !== nextGradle) {
    if (checkOnly) {
      console.error('android/app/build.gradle is out of sync with version.json');
      mismatchCount++;
    } else {
      fs.writeFileSync(gradlePath, nextGradle, 'utf8');
    }
  }
}

// 5. Sync capacitor.config.ts if present
const capPath = path.join(ROOT, 'capacitor.config.ts');
if (fs.existsSync(capPath)) {
  const rawCap = fs.readFileSync(capPath, 'utf8');
  const nextCap = rawCap
    .replace(/appId:\s*['"][^'"]+['"]/, `appId: '${meta.appId}'`)
    .replace(/appName:\s*['"][^'"]+['"]/, `appName: '${meta.productName}'`);
  if (rawCap !== nextCap) {
    if (checkOnly) {
      console.error('capacitor.config.ts is out of sync with version.json');
      mismatchCount++;
    } else {
      fs.writeFileSync(capPath, nextCap, 'utf8');
    }
  }
}

if (checkOnly && mismatchCount > 0) {
  console.error(`Version check failed with ${mismatchCount} mismatch(es). Run "npm run version:sync".`);
  process.exit(1);
}

console.log(
  checkOnly
    ? `Version check passed: v${meta.version} (Android versionCode ${meta.androidVersionCode})`
    : `Synchronized v${meta.version} (Android versionCode ${meta.androidVersionCode}) across all targets.`
);
