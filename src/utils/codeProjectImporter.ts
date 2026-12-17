import JSZip from 'jszip';
import { CodeFileEntry, CodeProjectConfig } from '../types/studio';
import { analyzeCodeProject, detectFileLanguage, normalizeRepoPath } from './codeAnalyzer';

const IGNORED_PREFIXES = ['node_modules/', '.git/', 'dist/', '.next/', 'build/', '.DS_Store'];
const MAX_CODE_ZIP_BYTES = 20 * 1024 * 1024;
const MAX_CODE_ZIP_FILES = 500;
const MAX_CODE_ZIP_TOTAL_BYTES = 15 * 1024 * 1024;
const MAX_CODE_ZIP_FILE_BYTES = 5 * 1024 * 1024;

const BINARY_EXTS = new Set([
  'png',
  'jpg',
  'jpeg',
  'webp',
  'gif',
  'ico',
  'bmp',
  'woff',
  'woff2',
  'ttf',
  'otf',
  'eot',
  'mp3',
  'mp4',
  'pdf',
]);

function getMimeType(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() || '';
  const map: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    gif: 'image/gif',
    ico: 'image/x-icon',
    svg: 'image/svg+xml',
    woff: 'font/woff',
    woff2: 'font/woff2',
    ttf: 'font/ttf',
    otf: 'font/otf',
    eot: 'application/vnd.ms-fontobject',
    mp4: 'video/mp4',
    mp3: 'audio/mpeg',
    pdf: 'application/pdf',
  };
  return map[ext] || 'application/octet-stream';
}

function isIgnoredPath(path: string): boolean {
  const norm = normalizeRepoPath(path);
  return IGNORED_PREFIXES.some(
    (prefix) => norm === prefix.replace(/\/$/, '') || norm.startsWith(prefix) || norm.includes(`/${prefix}`)
  );
}

function stripCommonRootFolder(entries: Record<string, CodeFileEntry>): Record<string, CodeFileEntry> {
  const keys = Object.keys(entries);
  if (keys.length === 0) return entries;
  const firstSegs = new Set(keys.map((k) => k.split('/')[0]));
  const allHaveSlash = keys.every((k) => k.includes('/'));
  if (allHaveSlash && firstSegs.size === 1) {
    const rootPrefix = `${Array.from(firstSegs)[0]}/`;
    const stripped: Record<string, CodeFileEntry> = {};
    for (const k of keys) {
      const nextPath = k.slice(rootPrefix.length);
      if (nextPath) stripped[nextPath] = { ...entries[k], path: nextPath };
    }
    return stripped;
  }
  return entries;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function buildCodeProjectConfig(
  filesMap: Record<string, CodeFileEntry>,
  sourceType: CodeProjectConfig['sourceType'],
  sourceOrigin?: string
): CodeProjectConfig {
  const normalized = stripCommonRootFolder(filesMap);
  const analysis = analyzeCodeProject(normalized);
  const originalCopy = JSON.parse(JSON.stringify(normalized)) as Record<string, CodeFileEntry>;

  // Extract .env defaults without keeping secrets hardcoded
  const envVars: Record<string, string> = {};
  const envFile = normalized['.env.example'] || normalized['.env'];
  if (envFile && !envFile.isBinary) {
    envFile.content.split('\n').forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) return;
      const eq = trimmed.indexOf('=');
      if (eq > 0) {
        const k = trimmed.slice(0, eq).trim();
        const v = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
        envVars[k] = v;
      }
    });
  }

  return {
    sourceType,
    sourceOrigin,
    importedAt: new Date().toISOString(),
    files: normalized,
    originalFiles: originalCopy,
    backups: [],
    analysis,
    envVars,
  };
}

export async function importZipArchive(file: File): Promise<CodeProjectConfig> {
  if (file.size > MAX_CODE_ZIP_BYTES) {
    throw new Error('Code ZIP exceeds the 20 MB upload limit.');
  }

  const buffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);
  const entries = Object.entries(zip.files).filter(([, entry]) => !entry.dir);
  if (entries.length > MAX_CODE_ZIP_FILES) {
    throw new Error(`Code ZIP contains more than ${MAX_CODE_ZIP_FILES} files.`);
  }

  const files: Record<string, CodeFileEntry> = {};
  let totalBytes = 0;

  for (const [rawPath, zipObj] of entries) {
    const norm = normalizeRepoPath(rawPath);
    if (!norm || isIgnoredPath(norm)) continue;

    // Check JSZip's declared uncompressed size before inflating when available.
    const declaredSize = (
      zipObj as unknown as { _data?: { uncompressedSize?: number } }
    )._data?.uncompressedSize;
    if (typeof declaredSize === 'number' && Number.isFinite(declaredSize)) {
      if (declaredSize > MAX_CODE_ZIP_FILE_BYTES) {
        throw new Error(`File "${norm}" exceeds the 5 MB per-file limit.`);
      }
      if (totalBytes + declaredSize > MAX_CODE_ZIP_TOTAL_BYTES) {
        throw new Error('Code ZIP expands beyond the 15 MB total import limit.');
      }
    }

    const ext = norm.split('.').pop()?.toLowerCase() || '';
    const isBinary = BINARY_EXTS.has(ext);
    if (isBinary) {
      const bytes = await zipObj.async('uint8array');
      if (bytes.byteLength > MAX_CODE_ZIP_FILE_BYTES) {
        throw new Error(`File "${norm}" exceeds the 5 MB per-file limit.`);
      }
      totalBytes += bytes.byteLength;
      if (totalBytes > MAX_CODE_ZIP_TOTAL_BYTES) {
        throw new Error('Code ZIP expands beyond the 15 MB total import limit.');
      }
      const mimeType = getMimeType(norm);
      const dataUrl = `data:${mimeType};base64,${uint8ToBase64(bytes)}`;
      files[norm] = {
        path: norm,
        content: dataUrl,
        isBinary: true,
        mimeType,
        size: bytes.byteLength,
        language: 'asset',
      };
    } else {
      const content = await zipObj.async('string');
      const size = new TextEncoder().encode(content).byteLength;
      if (size > MAX_CODE_ZIP_FILE_BYTES) {
        throw new Error(`File "${norm}" exceeds the 5 MB per-file limit.`);
      }
      totalBytes += size;
      if (totalBytes > MAX_CODE_ZIP_TOTAL_BYTES) {
        throw new Error('Code ZIP expands beyond the 15 MB total import limit.');
      }
      files[norm] = {
        path: norm,
        content,
        isBinary: false,
        size,
        language: detectFileLanguage(norm, false),
      };
    }
  }

  if (Object.keys(files).length === 0) {
    throw new Error('The ZIP archive did not contain any supported source files.');
  }
  return buildCodeProjectConfig(files, 'zip', file.name);
}

export async function importFileList(
  fileList: FileList | File[],
  sourceType: 'folder' | 'files'
): Promise<CodeProjectConfig> {
  const arr = Array.from(fileList);
  const files: Record<string, CodeFileEntry> = {};

  for (const file of arr) {
    const rel = normalizeRepoPath(
      (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name
    );
    if (!rel || isIgnoredPath(rel)) continue;

    const ext = rel.split('.').pop()?.toLowerCase() || '';
    const isBinary = BINARY_EXTS.has(ext);
    if (isBinary) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const mimeType = getMimeType(rel);
      files[rel] = {
        path: rel,
        content: `data:${mimeType};base64,${uint8ToBase64(bytes)}`,
        isBinary: true,
        mimeType,
        size: bytes.byteLength,
        language: 'asset',
      };
    } else {
      const content = await file.text();
      files[rel] = {
        path: rel,
        content,
        isBinary: false,
        size: content.length,
        language: detectFileLanguage(rel, false),
      };
    }
  }

  if (Object.keys(files).length === 0) {
    throw new Error('No readable project files were selected.');
  }
  return buildCodeProjectConfig(files, sourceType, arr[0]?.name || 'Uploaded Project');
}

export async function importGitRepository(repoUrl: string): Promise<CodeProjectConfig> {
  const res = await fetch('/api/code/import-git', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ repoUrl }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to clone Git repository.');
  }
  const rawFiles: Record<string, CodeFileEntry> = {};
  for (const f of data.files as CodeFileEntry[]) {
    rawFiles[f.path] = f;
  }
  return buildCodeProjectConfig(rawFiles, 'git', repoUrl);
}

function makeTextFile(path: string, content: string): CodeFileEntry {
  return {
    path,
    content,
    isBinary: false,
    size: content.length,
    language: detectFileLanguage(path, false),
  };
}

export const SAMPLE_CODE_PROJECTS: {
  id: 'html_portfolio' | 'react_saas' | 'vue_dashboard';
  name: string;
  subtitle: string;
  build: () => CodeProjectConfig;
}[] = [
  {
    id: 'html_portfolio',
    name: 'Meridian Architecture Studio (HTML/CSS/JS)',
    subtitle: 'Multi-page HTML5 + custom CSS + interactive vanilla JS filter & modal',
    build: () => {
      const logoSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><rect width="64" height="64" rx="14" fill="#0f172a"/><path d="M18 46V18l14 14 14-14v28" stroke="#38bdf8" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      const files: Record<string, CodeFileEntry> = {
        'index.html': makeTextFile(
          'index.html',
          `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Meridian Architecture</title>
  <link rel="stylesheet" href="./styles/main.css" />
</head>
<body>
  <header class="site-header">
    <div class="brand-lockup">
      <img src="./assets/mark.svg" alt="Meridian Mark" class="brand-logo" />
      <span class="brand-name">Meridian Studio</span>
    </div>
    <nav class="nav-links">
      <a href="#work">Selected Work</a>
      <a href="./about.html">Practice</a>
      <button id="contactBtn" class="cta-btn">Start Inquiry</button>
    </nav>
  </header>

  <main class="container">
    <section class="hero-panel">
      <p class="kicker">CIVIC &amp; COASTAL ARCHITECTURE</p>
      <h1 class="hero-title">Timber, limestone, and daylight calibrated for coastal cities.</h1>
      <p class="hero-copy">We design climate-resilient cultural buildings, marine terminals, and modular urban housing across East Africa and the Mediterranean.</p>
      <div class="filter-bar" role="group" aria-label="Filter projects">
        <button class="filter-btn active" data-cat="all">All Projects</button>
        <button class="filter-btn" data-cat="civic">Civic</button>
        <button class="filter-btn" data-cat="housing">Housing</button>
      </div>
    </section>

    <section id="work" class="project-grid">
      <article class="project-card" data-category="civic">
        <div class="card-meta">01 · CIVIC PAVILION</div>
        <h2 class="card-title">Lamu Maritime Forum</h2>
        <p class="card-desc">Cross-laminated timber canopy with passive sea-breeze ventilation galleries.</p>
      </article>
      <article class="project-card" data-category="housing">
        <div class="card-meta">02 · MODULAR HOUSING</div>
        <h2 class="card-title">Banaadir Courtyard Block</h2>
        <p class="card-desc">Shaded coral-stone residential cluster built around rainwater courtyards.</p>
      </article>
      <article class="project-card" data-category="civic">
        <div class="card-meta">03 · CULTURAL ARCHIVE</div>
        <h2 class="card-title">Harbor Observatory Hall</h2>
        <p class="card-desc">Public reading terrace overlooking the commercial shipping channel.</p>
      </article>
    </section>
  </main>

  <dialog id="inquiryModal" class="modal-box">
    <h3>Request Studio Dossier</h3>
    <p>Enter your project brief or email to receive our structural portfolio.</p>
    <button id="closeModalBtn" class="cta-btn">Close Dialog</button>
  </dialog>

  <script src="./scripts/app.js"></script>
</body>
</html>`
        ),
        'about.html': makeTextFile(
          'about.html',
          `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Practice — Meridian Architecture</title>
  <link rel="stylesheet" href="./styles/main.css" />
</head>
<body>
  <header class="site-header">
    <div class="brand-lockup">
      <img src="./assets/mark.svg" alt="Meridian Mark" class="brand-logo" />
      <span class="brand-name">Meridian Studio</span>
    </div>
    <nav class="nav-links">
      <a href="./index.html">Back to Work</a>
    </nav>
  </header>
  <main class="container">
    <section class="hero-panel">
      <p class="kicker">OUR PRACTICE</p>
      <h1 class="hero-title">Founded in 2018 for durable coastal infrastructure.</h1>
      <p class="hero-copy">24 architects, structural engineers, and passive-cooling researchers.</p>
    </section>
  </main>
</body>
</html>`
        ),
        'styles/main.css': makeTextFile(
          'styles/main.css',
          `:root {
  --bg: #f8fafc;
  --surface: #ffffff;
  --ink: #0f172a;
  --muted: #475569;
  --accent: #0284c7;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: system-ui, -apple-system, sans-serif;
  background: var(--bg);
  color: var(--ink);
  line-height: 1.5;
}
.site-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 32px;
  background: var(--surface);
  border-bottom: 1px solid #e2e8f0;
}
.brand-lockup { display: flex; align-items: center; gap: 12px; }
.brand-logo { width: 32px; height: 32px; }
.brand-name { font-weight: 700; font-size: 16px; }
.nav-links { display: flex; align-items: center; gap: 24px; }
.nav-links a { color: var(--muted); text-decoration: none; font-weight: 500; font-size: 14px; }
.cta-btn {
  background: #0f172a;
  color: #ffffff;
  border: none;
  border-radius: 8px;
  padding: 10px 18px;
  font-weight: 600;
  cursor: pointer;
}
.container { max-width: 1080px; margin: 0 auto; padding: 40px 24px; }
.hero-panel { margin-bottom: 36px; }
.kicker { font-size: 12px; font-weight: 700; letter-spacing: 0.08em; color: var(--accent); margin: 0 0 10px; }
.hero-title { font-size: 38px; line-height: 1.15; margin: 0 0 14px; max-width: 720px; }
.hero-copy { color: var(--muted); max-width: 620px; margin: 0 0 24px; }
.filter-bar { display: flex; gap: 8px; }
.filter-btn {
  padding: 8px 16px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: var(--surface);
  cursor: pointer;
  font-weight: 600;
}
.filter-btn.active { background: var(--accent); color: #ffffff; border-color: var(--accent); }
.project-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 20px; }
.project-card {
  background: var(--surface);
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 22px;
}
.card-meta { font-size: 11px; font-weight: 700; color: var(--muted); margin-bottom: 8px; }
.card-title { font-size: 18px; margin: 0 0 8px; }
.card-desc { font-size: 14px; color: var(--muted); margin: 0; }
.modal-box { border: 1px solid #cbd5e1; border-radius: 14px; padding: 24px; max-width: 400px; }
`
        ),
        'scripts/app.js': makeTextFile(
          'scripts/app.js',
          `const filterButtons = document.querySelectorAll('.filter-btn');
const cards = document.querySelectorAll('.project-card');

filterButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    filterButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const cat = btn.dataset.cat;
    cards.forEach((card) => {
      card.style.display = cat === 'all' || card.dataset.category === cat ? 'block' : 'none';
    });
    console.log('Filtered portfolio projects:', cat);
  });
});

const modal = document.getElementById('inquiryModal');
document.getElementById('contactBtn')?.addEventListener('click', () => modal?.showModal());
document.getElementById('closeModalBtn')?.addEventListener('click', () => modal?.close());
`
        ),
        'assets/mark.svg': makeTextFile('assets/mark.svg', logoSvg),
      };
      return buildCodeProjectConfig(files, 'sample', 'Meridian HTML/CSS/JS Sample');
    },
  },
  {
    id: 'react_saas',
    name: 'PulseLedger Billing Console (React + TSX)',
    subtitle: 'React 19 + TypeScript + modular components + multi-view state routing',
    build: () => {
      const files: Record<string, CodeFileEntry> = {
        'package.json': makeTextFile(
          'package.json',
          JSON.stringify(
            {
              name: 'pulse-ledger-console',
              version: '1.4.0',
              private: true,
              scripts: { dev: 'vite', build: 'vite build' },
              dependencies: { react: '^19.0.0', 'react-dom': '^19.0.0' },
              devDependencies: { typescript: '^5.6.0', vite: '^6.0.0' },
            },
            null,
            2
          )
        ),
        'index.html': makeTextFile(
          'index.html',
          `<!doctype html>
<html lang="en">
<head><meta charset="UTF-8" /><title>PulseLedger Console</title></head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>`
        ),
        'src/main.tsx': makeTextFile(
          'src/main.tsx',
          `import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/console.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(<App />);
}`
        ),
        'src/styles/console.css': makeTextFile(
          'src/styles/console.css',
          `body {
  margin: 0;
  font-family: system-ui, -apple-system, sans-serif;
  background: #f1f5f9;
  color: #0f172a;
}
.shell { min-height: 100vh; display: flex; flex-direction: column; }
.topbar {
  background: #0f172a;
  color: #ffffff;
  padding: 14px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.topbar-nav { display: flex; gap: 8px; }
.nav-tab {
  background: transparent;
  color: #cbd5e1;
  border: 1px solid transparent;
  border-radius: 6px;
  padding: 6px 12px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
}
.nav-tab.active { background: #2563eb; color: #ffffff; }
.workspace { max-width: 1040px; width: 100%; margin: 28px auto; padding: 0 20px; }
.kpi-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 16px; margin-bottom: 24px; }
.kpi-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 18px;
}
.kpi-label { font-size: 12px; color: #64748b; font-weight: 600; }
.kpi-value { font-size: 26px; font-weight: 700; margin-top: 6px; font-variant-numeric: tabular-nums; }
.panel-box {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 20px;
}
.invoice-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 0;
  border-bottom: 1px solid #f1f5f9;
}
.primary-action {
  background: #2563eb;
  color: #ffffff;
  border: none;
  border-radius: 8px;
  padding: 8px 14px;
  font-weight: 600;
  cursor: pointer;
}`
        ),
        'src/components/MetricCard.tsx': makeTextFile(
          'src/components/MetricCard.tsx',
          `interface MetricCardProps {
  label: string;
  value: string;
  caption: string;
}

export function MetricCard({ label, value, caption }: MetricCardProps) {
  return (
    <div className="kpi-card">
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}</div>
      <div style={{ fontSize: 12, color: '#0f766e', marginTop: 4 }}>{caption}</div>
    </div>
  );
}`
        ),
        'src/App.tsx': makeTextFile(
          'src/App.tsx',
          `import { useState } from 'react';
import { MetricCard } from './components/MetricCard';

interface Invoice {
  id: string;
  customer: string;
  amount: number;
  paid: boolean;
}

const INITIAL_INVOICES: Invoice[] = [
  { id: 'INV-401', customer: 'Northwind Freight', amount: 4200, paid: true },
  { id: 'INV-402', customer: 'Solstice Health', amount: 1850, paid: false },
  { id: 'INV-403', customer: 'Kestrel Robotics', amount: 6400, paid: true },
];

export default function App() {
  const [tab, setTab] = useState<'overview' | 'invoices'>('overview');
  const [invoices, setInvoices] = useState<Invoice[]>(INITIAL_INVOICES);

  const togglePaid = (id: string) => {
    setInvoices((prev) =>
      prev.map((inv) => (inv.id === id ? { ...inv, paid: !inv.paid } : inv))
    );
  };

  const totalCollected = invoices
    .filter((i) => i.paid)
    .reduce((sum, i) => sum + i.amount, 0);

  return (
    <div className="shell">
      <header className="topbar">
        <strong style={{ fontSize: 15 }}>PulseLedger Console</strong>
        <div className="topbar-nav">
          <button
            className={\`nav-tab \${tab === 'overview' ? 'active' : ''}\`}
            onClick={() => setTab('overview')}
          >
            Overview
          </button>
          <button
            className={\`nav-tab \${tab === 'invoices' ? 'active' : ''}\`}
            onClick={() => setTab('invoices')}
          >
            Invoices ({invoices.length})
          </button>
        </div>
      </header>

      <main className="workspace">
        <div className="kpi-row">
          <MetricCard
            label="Collected Revenue"
            value={\`$\${totalCollected.toLocaleString()}\`}
            caption="Updated live from invoice state"
          />
          <MetricCard
            label="Open Invoices"
            value={String(invoices.filter((i) => !i.paid).length)}
            caption="Click Toggle Paid below"
          />
          <MetricCard
            label="Settlement Rate"
            value={\`\${Math.round((invoices.filter((i) => i.paid).length / invoices.length) * 100)}%\`}
            caption="Real React state calculation"
          />
        </div>

        <section className="panel-box">
          <h2 style={{ marginTop: 0, fontSize: 18 }}>
            {tab === 'overview' ? 'Recent Ledger Activity' : 'All Account Invoices'}
          </h2>
          {invoices.map((inv) => (
            <div key={inv.id} className="invoice-row">
              <div>
                <strong>{inv.customer}</strong>
                <div style={{ fontSize: 12, color: '#64748b' }}>{inv.id}</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <span style={{ fontWeight: 700 }}>\${inv.amount.toLocaleString()}</span>
                <button className="primary-action" onClick={() => togglePaid(inv.id)}>
                  {inv.paid ? 'Paid ✓' : 'Mark Paid'}
                </button>
              </div>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}`
        ),
      };
      return buildCodeProjectConfig(files, 'sample', 'PulseLedger React + TSX Sample');
    },
  },
  {
    id: 'vue_dashboard',
    name: 'AeroTrack Fleet Monitor (Vue 3 SFC)',
    subtitle: 'Vue 3 Single-File Components (.vue) with reactive Composition API',
    build: () => {
      const files: Record<string, CodeFileEntry> = {
        'package.json': makeTextFile(
          'package.json',
          JSON.stringify(
            {
              name: 'aerotrack-vue-fleet',
              version: '1.0.0',
              dependencies: { vue: '^3.5.0' },
              devDependencies: { vite: '^6.0.0' },
            },
            null,
            2
          )
        ),
        'src/main.js': makeTextFile(
          'src/main.js',
          `import { createApp } from 'vue';
import App from './App.vue';

createApp(App).mount('#app');`
        ),
        'src/App.vue': makeTextFile(
          'src/App.vue',
          `<template>
  <div class="vue-app">
    <header class="vue-header">
      <h1>AeroTrack Fleet Monitor</h1>
      <button class="dispatch-btn" @click="addUnit">+ Dispatch Vehicle</button>
    </header>
    <div class="unit-grid">
      <div v-for="unit in units" :key="unit.id" class="unit-card">
        <div class="unit-code">{{ unit.id }}</div>
        <h3>{{ unit.route }}</h3>
        <p>Load: {{ unit.load }}% · {{ unit.active ? 'En Route' : 'Docked' }}</p>
        <button class="toggle-btn" @click="unit.active = !unit.active">
          {{ unit.active ? 'Dock Unit' : 'Activate' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';

const units = ref([
  { id: 'FLT-101', route: 'Port Terminal -> Central Hub', load: 82, active: true },
  { id: 'FLT-104', route: 'North Depot -> Regional Rail', load: 45, active: false },
]);

function addUnit() {
  const num = 105 + units.value.length;
  units.value.push({
    id: 'FLT-' + num,
    route: 'Express Corridor ' + num,
    load: 64,
    active: true,
  });
}
</script>

<style>
.vue-app { font-family: system-ui, sans-serif; padding: 28px; background: #f8fafc; min-height: 100vh; color: #0f172a; }
.vue-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
.dispatch-btn { background: #0f766e; color: white; border: none; border-radius: 8px; padding: 10px 16px; font-weight: 600; cursor: pointer; }
.unit-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; }
.unit-card { background: white; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; }
.unit-code { font-size: 11px; font-weight: 700; color: #0f766e; }
.toggle-btn { margin-top: 8px; padding: 6px 12px; border-radius: 6px; border: 1px solid #cbd5e1; background: #f1f5f9; cursor: pointer; }
</style>`
        ),
      };
      return buildCodeProjectConfig(files, 'sample', 'AeroTrack Vue 3 SFC Sample');
    },
  },
];
