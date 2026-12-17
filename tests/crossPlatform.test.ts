import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  compareSemver,
  isNewerVersion,
  isTrustedGitHubReleaseUrl,
  parseSemver,
  parseSha256Sums,
} from '../src/utils/semver';
import { analyzeCodeProject } from '../src/utils/codeAnalyzer';
import { runClientBrowserBundler } from '../src/utils/clientCodeBundler';
import { bundleCodeProject } from '../server/codeRuntime';
import { CodeFileEntry } from '../src/types/studio';
import { validateProjectDesign } from '../src/utils/designValidator';
import { createDefaultProject, createStarterProject } from '../src/utils/defaults';
import {
  generateAppJs,
  generateProductionHtml,
  generateProductionReact,
  generateProductionReactJsx,
  generateRunnableCodeProjectFiles,
  generateStylesheetCss,
} from '../src/utils/codeGenerator';
import { HistoryState, studioReducer } from '../src/utils/studioReducer';

const ROOT = process.cwd();

test('Semver parser and strict upgrade/anti-downgrade comparisons', () => {
  assert.deepEqual(parseSemver('v1.2.3'), {
    major: 1,
    minor: 2,
    patch: 3,
    prerelease: null,
  });
  assert.equal(compareSemver('1.0.1', '1.0.0'), 1);
  assert.equal(compareSemver('1.0.0', '1.0.0'), 0);
  assert.equal(compareSemver('1.0.0', '2.0.0'), -1);
  assert.equal(compareSemver('1.2.0-beta.1', '1.2.0'), -1);
  assert.equal(isNewerVersion('1.1.0', '1.0.0'), true);
  assert.equal(isNewerVersion('1.0.0', '1.0.0'), false);
  assert.equal(isNewerVersion('0.9.9', '1.0.0'), false);
});

test('GitHub Release asset URL allowlist and SHA-256 manifest parser', () => {
  assert.equal(
    isTrustedGitHubReleaseUrl(
      'https://github.com/forma-studio/forma-design-studio/releases/download/v1.0.0/FormaDesignStudio-Setup-1.0.0.exe'
    ),
    true
  );
  assert.equal(
    isTrustedGitHubReleaseUrl('https://objects.githubusercontent.com/github-production-release-asset/123'),
    true
  );
  assert.equal(isTrustedGitHubReleaseUrl('http://github.com/evil/file.apk'), false);
  assert.equal(isTrustedGitHubReleaseUrl('https://evil.example.com/file.exe'), false);

  const hashA = 'a'.repeat(64);
  const hashB = 'B'.repeat(64);
  const parsed = parseSha256Sums(
    `${hashA}  FormaDesignStudio-Setup-1.0.0.exe\n${hashB} *FormaDesignStudio-v1.0.0.apk\n`
  );
  assert.equal(parsed['FormaDesignStudio-Setup-1.0.0.exe'], hashA);
  assert.equal(parsed['FormaDesignStudio-v1.0.0.apk'], hashB.toLowerCase());
});

test('Centralized version.json stays synchronized across package, releaseConfig, Electron, and Android Gradle', () => {
  const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8'));
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const gradle = fs.readFileSync(path.join(ROOT, 'android', 'app', 'build.gradle'), 'utf8');
  const yml = fs.readFileSync(path.join(ROOT, 'electron-builder.yml'), 'utf8');
  const releaseCfg = fs.readFileSync(path.join(ROOT, 'src', 'config', 'releaseConfig.ts'), 'utf8');

  assert.equal(pkg.version, meta.version);
  assert.match(gradle, new RegExp(`applicationId "${meta.appId}"`));
  assert.match(gradle, new RegExp(`versionCode ${meta.androidVersionCode}\\b`));
  assert.match(gradle, new RegExp(`versionName "${meta.version}"`));
  assert.match(yml, new RegExp(`appId: ${meta.appId}`));
  assert.match(releaseCfg, new RegExp(`version: "${meta.version}"`));
});

test('Electron BrowserWindow security configuration enforces contextIsolation, sandbox, and no nodeIntegration', () => {
  const electronMain = fs.readFileSync(path.join(ROOT, 'electron', 'main.ts'), 'utf8');
  assert.match(electronMain, /nodeIntegration:\s*false/);
  assert.match(electronMain, /contextIsolation:\s*true/);
  assert.match(electronMain, /sandbox:\s*true/);
  assert.match(electronMain, /webSecurity:\s*true/);
});

test('Android offline browser bundler runs browser HTML/CSS/JS cleanly and diagnoses TSX builds honestly', () => {
  const htmlFiles: Record<string, CodeFileEntry> = {
    'index.html': {
      path: 'index.html',
      content: '<html><head><link rel="stylesheet" href="app.css"></head><body><h1>Hello</h1></body></html>',
      size: 86,
      language: 'html',
    },
    'app.css': {
      path: 'app.css',
      content: 'h1 { color: #2563EB; }',
      size: 22,
      language: 'css',
    },
  };
  const htmlAnalysis = analyzeCodeProject(htmlFiles);
  const okOut = runClientBrowserBundler(htmlFiles, htmlAnalysis, '/', 'android');
  assert.equal(okOut.ok, true);
  assert.match(okOut.html, /color: #2563EB/);

  const tsxFiles: Record<string, CodeFileEntry> = {
    'index.html': {
      path: 'index.html',
      content: '<html><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>',
      size: 98,
      language: 'html',
    },
    'src/main.tsx': {
      path: 'src/main.tsx',
      content: 'export const app = 1;',
      size: 21,
      language: 'tsx',
    },
  };
  const tsxAnalysis = analyzeCodeProject(tsxFiles);
  const tsxOut = runClientBrowserBundler(tsxFiles, tsxAnalysis, '/', 'android');
  assert.equal(tsxOut.ok, false);
  assert.ok(tsxOut.diagnostics.some((d) => d.severity === 'error'));
});

test('Desktop/Server esbuild bundler compiles multi-file TypeScript/React projects cleanly', async () => {
  const reactFiles: Record<string, CodeFileEntry> = {
    'package.json': {
      path: 'package.json',
      content: JSON.stringify({ name: 'sample-react', dependencies: { react: '^19.0.0' } }),
      size: 62,
      language: 'json',
    },
    'src/App.tsx': {
      path: 'src/App.tsx',
      content: 'export default function App(){ return <main><h1>Compiled</h1></main>; }',
      size: 69,
      language: 'tsx',
    },
    'src/main.tsx': {
      path: 'src/main.tsx',
      content:
        'import App from "./App"; import { createRoot } from "react-dom/client"; createRoot(document.getElementById("root")!).render(<App />);',
      size: 132,
      language: 'tsx',
    },
    'index.html': {
      path: 'index.html',
      content: '<!doctype html><html><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>',
      size: 112,
      language: 'html',
    },
  };
  const out = await bundleCodeProject(reactFiles, '/', {});
  assert.equal(out.ok, true);
  assert.match(out.html, /Compiled/);
});

test('Design validation catches broken structure/links and clears valid starter projects', () => {
  const validProj = createDefaultProject();
  const validReport = validateProjectDesign(validProj);
  assert.equal(validReport.errorCount, 0);
  assert.equal(validReport.scoreReady, true);

  const brokenProj = createDefaultProject();
  brokenProj.metadata.name = '   ';
  brokenProj.pages.push({
    ...brokenProj.pages[0],
    id: 'page_dup',
    name: 'Duplicate',
    elements: [],
  });
  const brokenReport = validateProjectDesign(brokenProj);
  assert.ok(brokenReport.errorCount >= 2);
  assert.equal(brokenReport.scoreReady, false);
  assert.ok(brokenReport.issues.some((i) => i.title.includes('Missing project name')));
  assert.ok(brokenReport.issues.some((i) => i.title.includes('Duplicate route slug')));
  assert.ok(brokenReport.issues.some((i) => i.title.includes('Empty screen')));
});

test('Starter templates (business_ops & custom) and multi-target design-to-code generation bundle cleanly', async () => {
  const opsProj = createStarterProject({
    template: 'business_ops',
    selectedLayout: 'Compact Operations Console',
  });
  assert.equal(opsProj.pages.length, 2);
  assert.ok(opsProj.pages[0].elements.length >= 3);

  const customProj = createStarterProject({
    template: 'custom',
    selectedLayout: 'Single Focus Canvas',
    startingPoint: 'template',
  });
  assert.equal(customProj.pages.length, 1);
  assert.ok(customProj.pages[0].elements.length >= 3);

  const css = generateStylesheetCss(opsProj);
  const js = generateAppJs(opsProj);
  const jsx = generateProductionReactJsx(opsProj);
  assert.match(css, /\.app-shell/);
  assert.match(js, /window\.showPage/);
  assert.match(jsx, /export default function App/);

  const htmlBundleFiles = generateRunnableCodeProjectFiles(opsProj, 'html');
  const htmlAnalysis = analyzeCodeProject(htmlBundleFiles);
  const offlineHtmlRes = runClientBrowserBundler(htmlBundleFiles, htmlAnalysis, '/', 'web');
  assert.equal(offlineHtmlRes.ok, true);
  assert.match(offlineHtmlRes.html, /page-view/);

  const reactBundleFiles = generateRunnableCodeProjectFiles(opsProj, 'react');
  const serverReactRes = await bundleCodeProject(reactBundleFiles, '/', {});
  assert.equal(serverReactRes.ok, true);
  assert.match(serverReactRes.html, /<script type="module">/);
});

test('Regression: release URL allowlist rejects raw.githubusercontent.com and accepts release-assets host', () => {
  assert.equal(
    isTrustedGitHubReleaseUrl('https://raw.githubusercontent.com/Soomaali211/Design-UI-UX-/main/app.apk'),
    false
  );
  assert.equal(
    isTrustedGitHubReleaseUrl(
      'https://release-assets.githubusercontent.com/github-production-release-asset/999'
    ),
    true
  );
});

test('Regression: HTML and React code generation sanitize unsafe URLs, apostrophes, closing tags, and braces', () => {
  const proj = createDefaultProject();
  proj.metadata.name = 'Demo</style></script>{bad}';
  const target = proj.pages[0].elements[0];
  target.advanced.interactionAction = 'external_url';
  target.advanced.externalUrl = 'javascript:alert(1)';
  proj.pages[0].elements.push({
    ...structuredClone(target),
    id: 'el_pricing_reg',
    type: 'pricing',
    name: 'Pricing',
    advanced: { ...target.advanced, interactionAction: 'none', externalUrl: '' },
    content: {
      ...target.content,
      title: 'Plans',
      items: ["Pro's Plan|$19/mo|Unlimited"],
    },
  });

  const html = generateProductionHtml(proj);
  assert.equal(html.includes('javascript:alert(1)'), false);
  assert.equal(html.includes('Demo</style>'), false);
  assert.equal(html.includes("onclick=\"showToast('"), false);
  assert.ok(html.includes('Pro&#39;s Plan'));

  const reactCode = generateProductionReact(proj);
  assert.equal(reactCode.includes('javascript:alert(1)'), false);
  assert.ok(reactCode.includes(JSON.stringify(proj.metadata.name)));
});

test('Regression: server and client bundlers preserve $& tokens, escape closing script tags, and ignore prototype keys', async () => {
  const files: Record<string, CodeFileEntry> = {
    'index.html': {
      path: 'index.html',
      content:
        '<!doctype html><html><head><link rel="stylesheet" href="toString"><link rel="stylesheet" href="app.css"></head><body><p>$&</p><script src="app.js"></script></body></html>',
      size: 170,
      language: 'html',
    },
    'app.css': {
      path: 'app.css',
      content: '.tag::after { content: "$&"; }',
      size: 30,
      language: 'css',
    },
    'app.js': {
      path: 'app.js',
      content: 'window.__tok = "$&";',
      size: 20,
      language: 'javascript',
    },
  };
  const hostileRoute = '/</script><script>window.__xss=1</script>';

  const serverOut = await bundleCodeProject(files, hostileRoute, {});
  assert.equal(serverOut.ok, true);
  assert.equal(serverOut.html.includes('function toString()'), false);
  assert.equal(serverOut.html.includes('</script><script>window.__xss=1</script>'), false);
  assert.ok(serverOut.html.includes('"$&"'));

  const analysis = analyzeCodeProject(files);
  const clientOut = runClientBrowserBundler(files, analysis, hostileRoute, 'web');
  assert.equal(clientOut.ok, true);
  assert.equal(clientOut.html.includes('function toString()'), false);
  assert.equal(clientOut.html.includes('</script><script>window.__xss=1</script>'), false);
  assert.ok(clientOut.html.includes('<p>$&</p>'));
  assert.ok(clientOut.html.includes('"$&"'));
});

test('Regression: studioReducer allows x/y=0 in AI updates and detaches instances when deleting reusable component', () => {
  const proj = createDefaultProject();
  const el = proj.pages[0].elements[0];
  el.locked = false;
  el.frame.x = 120;
  el.frame.y = 80;
  el.sourceComponentId = 'comp_reg_1';
  el.overriddenProps = ['content.title'];
  const initialCompCount = proj.reusableComponents.length;
  proj.reusableComponents.push({
    id: 'comp_reg_1',
    name: 'Master Card',
    category: 'Custom',
    createdAt: new Date().toISOString(),
    template: structuredClone(el),
  });

  const initial: HistoryState = {
    past: [],
    present: proj,
    future: [],
    selectedIds: [el.id],
    clipboard: [],
  };

  const moved = studioReducer(initial, {
    type: 'APPLY_AI_OPERATIONS',
    operations: [{ type: 'update_element', targetId: el.id, x: 0, y: 0 }],
  });
  const movedEl = moved.present.pages[0].elements.find((item) => item.id === el.id)!;
  assert.equal(movedEl.frame.x, 0);
  assert.equal(movedEl.frame.y, 0);

  const detached = studioReducer(moved, {
    type: 'DELETE_REUSABLE_COMPONENT',
    componentId: 'comp_reg_1',
  });
  assert.equal(detached.present.reusableComponents.length, initialCompCount);
  assert.equal(detached.present.reusableComponents.some((c) => c.id === 'comp_reg_1'), false);
  const detachedEl = detached.present.pages[0].elements.find((item) => item.id === el.id)!;
  assert.equal(detachedEl.sourceComponentId, undefined);
  assert.equal(detachedEl.overriddenProps, undefined);
});

test('Regression: package-lock.json stays synchronized with package.json with full metadata and optional platform dependencies', () => {
  const output = execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'check-lockfile.mjs')], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.match(output, /Lockfile check passed/);
});
