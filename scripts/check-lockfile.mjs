import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const pkgPath = path.join(ROOT, 'package.json');
const lockPath = path.join(ROOT, 'package-lock.json');
const npmrcPath = path.join(ROOT, '.npmrc');

const errors = [];

function fail(msg) {
  errors.push(msg);
}

if (!fs.existsSync(pkgPath)) {
  console.error('Missing package.json.');
  process.exit(1);
}
if (!fs.existsSync(lockPath)) {
  console.error('Missing package-lock.json. Commit a synchronized lockfile for reproducible npm ci installs.');
  process.exit(1);
}

// 1. Ensure .npmrc does not disable lockfile generation or optional platform dependencies
if (fs.existsSync(npmrcPath)) {
  const npmrc = fs.readFileSync(npmrcPath, 'utf8');
  for (const rawLine of npmrc.split(/\r?\n/)) {
    const line = rawLine.replace(/[#;].*$/, '').trim();
    if (!line) continue;
    if (/^package-lock\s*=\s*false$/i.test(line)) {
      fail('.npmrc sets package-lock=false, which disables reproducible lockfile installation.');
    }
    if (/^optional\s*=\s*false$/i.test(line)) {
      fail('.npmrc sets optional=false, which excludes required platform-specific optional dependencies.');
    }
    if (/^omit\s*=\s*.*\boptional\b/i.test(line)) {
      fail('.npmrc omits optional dependencies, which breaks cross-platform native binaries.');
    }
  }
}

const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));

if (lock.lockfileVersion !== 3) {
  fail(`Expected package-lock.json lockfileVersion 3, found ${String(lock.lockfileVersion)}.`);
}

if (lock.name !== pkg.name) {
  fail(`package-lock.json name "${lock.name}" !== package.json name "${pkg.name}".`);
}
if (lock.version !== pkg.version) {
  fail(`package-lock.json version "${lock.version}" !== package.json version "${pkg.version}".`);
}

const packages = lock.packages && typeof lock.packages === 'object' ? lock.packages : null;
if (!packages || !packages[''] || typeof packages[''] !== 'object') {
  fail('package-lock.json is missing the root packages[""] entry.');
} else {
  const root = packages[''];
  if (root.name !== pkg.name) {
    fail(`packages[""].name "${root.name}" !== package.json name "${pkg.name}".`);
  }
  if (root.version !== pkg.version) {
    fail(`packages[""].version "${root.version}" !== package.json version "${pkg.version}".`);
  }

  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies']) {
    const expected = pkg[field] || {};
    const actual = root[field] || {};
    for (const [dep, range] of Object.entries(expected)) {
      if (!Object.prototype.hasOwnProperty.call(actual, dep)) {
        fail(`Missing ${field}.${dep} (${range}) in package-lock.json root entry.`);
      } else if (actual[dep] !== range) {
        fail(`Mismatched ${field}.${dep}: package.json has "${range}", lockfile has "${actual[dep]}".`);
      }
    }
    for (const dep of Object.keys(actual)) {
      if (!Object.prototype.hasOwnProperty.call(expected, dep)) {
        fail(`Extraneous ${field}.${dep} (${actual[dep]}) in package-lock.json root entry.`);
      }
    }
  }

  const resolveEntry = (fromKey, depName) => {
    let current = fromKey;
    while (true) {
      const candidate = current ? `${current}/node_modules/${depName}` : `node_modules/${depName}`;
      if (Object.prototype.hasOwnProperty.call(packages, candidate)) {
        return candidate;
      }
      if (!current) return null;
      const idx = current.lastIndexOf('/node_modules/');
      current = idx >= 0 ? current.slice(0, idx) : '';
    }
  };

  let missingResolved = 0;
  let missingIntegrity = 0;
  let missingRequiredEdges = 0;
  let missingOptionalEdges = 0;
  const sampleMissingOptional = [];
  const sampleMissingRequired = [];
  const sampleMissingMeta = [];

  for (const [entryKey, entry] of Object.entries(packages)) {
    if (!entry || typeof entry !== 'object') continue;
    if (entryKey !== '') {
      const isBundledOrLinked = Boolean(entry.inBundle || entry.bundled || entry.link);
      if (!isBundledOrLinked) {
        if (typeof entry.resolved !== 'string' || !/^https:\/\/.+/.test(entry.resolved)) {
          missingResolved++;
          if (sampleMissingMeta.length < 10) sampleMissingMeta.push(`${entryKey} (missing resolved URL)`);
        }
        if (typeof entry.integrity !== 'string' || !/^sha(256|384|512)-[A-Za-z0-9+/=]+/.test(entry.integrity)) {
          missingIntegrity++;
          if (sampleMissingMeta.length < 10) sampleMissingMeta.push(`${entryKey} (missing integrity hash)`);
        }
      }
    }

    for (const [dep, range] of Object.entries(entry.dependencies || {})) {
      if (!resolveEntry(entryKey, dep)) {
        missingRequiredEdges++;
        if (sampleMissingRequired.length < 15) {
          sampleMissingRequired.push(`${entryKey || '<root>'} -> ${dep}@${range}`);
        }
      }
    }
    if (entryKey === '') {
      for (const [dep, range] of Object.entries(entry.devDependencies || {})) {
        if (!resolveEntry(entryKey, dep)) {
          missingRequiredEdges++;
          if (sampleMissingRequired.length < 15) {
            sampleMissingRequired.push(`<root> -> ${dep}@${range} (dev)`);
          }
        }
      }
    }
    for (const [dep, range] of Object.entries(entry.optionalDependencies || {})) {
      if (!resolveEntry(entryKey, dep)) {
        missingOptionalEdges++;
        if (sampleMissingOptional.length < 15) {
          sampleMissingOptional.push(`${entryKey || '<root>'} -> ${dep}@${range}`);
        }
      }
    }
  }

  if (missingResolved > 0 || missingIntegrity > 0) {
    fail(
      `Lockfile metadata incomplete: ${missingResolved} package(s) missing resolved URL, ` +
        `${missingIntegrity} missing integrity hash (e.g. ${sampleMissingMeta.join(', ')}).`
    );
  }
  if (missingRequiredEdges > 0) {
    fail(
      `Lockfile missing ${missingRequiredEdges} required dependency entry/entries ` +
        `(e.g. ${sampleMissingRequired.join(', ')}).`
    );
  }
  if (missingOptionalEdges > 0) {
    fail(
      `Lockfile missing ${missingOptionalEdges} optional platform dependency edge(s) ` +
        `(e.g. ${sampleMissingOptional.join(', ')}).`
    );
  }
}

if (errors.length > 0) {
  console.error('Dependency lockfile verification failed:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  console.error(
    'Regenerate package-lock.json from package.json in a clean directory (without a stale node_modules) using:\n' +
      '  npm install --package-lock-only --ignore-scripts --no-audit --no-fund\n' +
      'Then validate with:\n' +
      '  npm ci --no-audit --no-fund'
  );
  process.exit(1);
}

const totalEntries = Object.keys(packages).length - 1;
console.log(
  `Lockfile check passed: v${pkg.version}, lockfileVersion 3, ${totalEntries} locked package entries with complete metadata and optional platform dependencies.`
);
