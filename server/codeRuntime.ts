import { execFile } from 'node:child_process';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import * as esbuild from 'esbuild';

const execFileAsync = promisify(execFile);

export interface VirtualCodeFile {
  path: string;
  content: string;
  isBinary?: boolean;
  mimeType?: string;
  size: number;
  language: string;
}

export interface BundleDiagnostic {
  severity: 'error' | 'warning';
  category: 'syntax' | 'build' | 'dependency' | 'asset' | 'backend';
  message: string;
  file?: string;
  line?: number;
  column?: number;
}

export interface BundleResult {
  ok: boolean;
  framework: string;
  html: string;
  jsCode: string;
  cssCode: string;
  hasSourceMap: boolean;
  buildTimeMs: number;
  diagnostics: BundleDiagnostic[];
  logs: string[];
  resolvedPackages: string[];
}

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

const SKIP_DIRS = new Set(['.git', 'node_modules', 'dist', '.next', 'build', '.turbo', 'coverage']);

function hasOwn(obj: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function isPrivateOrBlockedIp(ip: string): boolean {
  if (!ip) return true;
  const clean = ip.trim().replace(/^\[|\]$/g, '').split('%')[0];
  if (!clean) return true;
  if (net.isIPv4(clean)) {
    const parts = clean.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 0) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] >= 224) return true;
    return false;
  }
  if (net.isIPv6(clean)) {
    const lower = clean.toLowerCase();
    if (
      lower === '::1' ||
      lower === '::' ||
      /^f[cd]/.test(lower) ||
      /^fe[89ab]/.test(lower)
    ) {
      return true;
    }
    if (lower.startsWith('::ffff:')) {
      const mapped = lower.slice(7);
      if (net.isIPv4(mapped)) return isPrivateOrBlockedIp(mapped);
      if (/^[0-9a-f]{1,4}:[0-9a-f]{1,4}$/.test(mapped)) {
        const [hi, lo] = mapped.split(':').map((h) => parseInt(h, 16));
        return isPrivateOrBlockedIp(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
      }
      return true;
    }
    if (/^(?:0{1,4}:){5}ffff:/.test(lower)) {
      const mapped = lower.replace(/^(?:0{1,4}:){5}ffff:/, '');
      if (net.isIPv4(mapped)) return isPrivateOrBlockedIp(mapped);
      if (/^[0-9a-f]{1,4}:[0-9a-f]{1,4}$/.test(mapped)) {
        const [hi, lo] = mapped.split(':').map((h) => parseInt(h, 16));
        return isPrivateOrBlockedIp(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
      }
      return true;
    }
    if (lower.includes('.')) {
      const tail = lower.slice(lower.lastIndexOf(':') + 1);
      return isPrivateOrBlockedIp(tail);
    }
    return false;
  }
  return true;
}

async function assertSafePublicHttpsUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid Git repository URL.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('Only public https:// Git repository URLs are permitted.');
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    net.isIP(host)
  ) {
    if (net.isIP(host) && isPrivateOrBlockedIp(host)) {
      throw new Error('Private or loopback repository hosts are blocked.');
    }
    if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
      throw new Error('Local or internal repository hosts are blocked.');
    }
  }
  try {
    const lookup = await dns.lookup(host, { all: true });
    for (const addr of lookup) {
      if (isPrivateOrBlockedIp(addr.address)) {
        throw new Error('Repository hostname resolved to a restricted internal network address.');
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('restricted')) throw err;
    throw new Error(`Unable to resolve repository host "${host}".`);
  }
  return parsed;
}

function getMime(filePath: string): string {
  const ext = path.extname(filePath).slice(1).toLowerCase();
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
  };
  return map[ext] || 'application/octet-stream';
}

function detectLang(filePath: string, isBinary: boolean): string {
  if (isBinary) return 'asset';
  const l = filePath.toLowerCase();
  if (l.endsWith('.html') || l.endsWith('.htm')) return 'html';
  if (l.endsWith('.css')) return 'css';
  if (l.endsWith('.scss')) return 'scss';
  if (l.endsWith('.tsx')) return 'tsx';
  if (l.endsWith('.jsx')) return 'jsx';
  if (l.endsWith('.ts')) return 'typescript';
  if (l.endsWith('.js') || l.endsWith('.mjs')) return 'javascript';
  if (l.endsWith('.vue')) return 'vue';
  if (l.endsWith('.json')) return 'json';
  if (l.endsWith('.md')) return 'markdown';
  if (l.endsWith('.svg')) return 'svg';
  return 'text';
}

export async function clonePublicGitRepository(repoUrl: string): Promise<VirtualCodeFile[]> {
  const safeUrl = await assertSafePublicHttpsUrl(repoUrl);
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-git-'));
  const targetDir = path.join(tempRoot, 'repo');

  try {
    await execFileAsync(
      'git',
      [
        'clone',
        '--depth=1',
        '--single-branch',
        '-c',
        'protocol.file.allow=never',
        '-c',
        'core.symlinks=false',
        '--no-recurse-submodules',
        '--',
        safeUrl.toString(),
        targetDir,
      ],
      {
        timeout: 20000,
        maxBuffer: 4 * 1024 * 1024,
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
      }
    );

    const realBase = fs.realpathSync(targetDir);
    const collected: VirtualCodeFile[] = [];
    let totalBytes = 0;
    const MAX_BYTES = 12 * 1024 * 1024;
    const MAX_FILES = 250;

    const walk = (dir: string) => {
      if (collected.length >= MAX_FILES || totalBytes >= MAX_BYTES) return;
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const ent of entries) {
        if (collected.length >= MAX_FILES || totalBytes >= MAX_BYTES) break;
        if (SKIP_DIRS.has(ent.name)) continue;

        const full = path.resolve(dir, ent.name);
        if (!full.startsWith(realBase + path.sep) && full !== realBase) continue;

        if (ent.isSymbolicLink()) continue;
        if (ent.isDirectory()) {
          walk(full);
          continue;
        }
        if (!ent.isFile()) continue;

        const stat = fs.statSync(full);
        if (stat.size > 2 * 1024 * 1024) continue;
        if (totalBytes + stat.size > MAX_BYTES) continue;

        const rel = path.relative(realBase, full).replace(/\\/g, '/');
        const ext = path.extname(rel).slice(1).toLowerCase();
        const isBinary = BINARY_EXTS.has(ext);
        totalBytes += stat.size;

        if (isBinary) {
          const buf = fs.readFileSync(full);
          const mimeType = getMime(rel);
          collected.push({
            path: rel,
            content: `data:${mimeType};base64,${buf.toString('base64')}`,
            isBinary: true,
            mimeType,
            size: stat.size,
            language: 'asset',
          });
        } else {
          const content = fs.readFileSync(full, 'utf8');
          collected.push({
            path: rel,
            content,
            isBinary: false,
            size: stat.size,
            language: detectLang(rel, false),
          });
        }
      }
    };

    walk(realBase);
    if (collected.length === 0) {
      throw new Error('Cloned repository did not contain readable source files.');
    }
    return collected;
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}

function normPath(p: string): string {
  return p.replace(/\\/g, '/').replace(/^\.\/+/, '').replace(/^\/+/, '');
}

function resolveFilePath(
  files: Record<string, VirtualCodeFile>,
  fromFile: string,
  spec: string
): string | null {
  const clean = spec.split('?')[0].split('#')[0].trim();
  let joined: string;
  if (clean.startsWith('/')) {
    joined = normPath(clean);
  } else if (clean.startsWith('@/')) {
    joined = normPath(clean.slice(2));
  } else {
    const baseParts = normPath(fromFile).split('/').slice(0, -1);
    for (const part of clean.split('/')) {
      if (!part || part === '.') continue;
      if (part === '..') baseParts.pop();
      else baseParts.push(part);
    }
    joined = baseParts.join('/');
  }

  const candidates = [
    joined,
    `${joined}.tsx`,
    `${joined}.ts`,
    `${joined}.jsx`,
    `${joined}.js`,
    `${joined}.mjs`,
    `${joined}.vue`,
    `${joined}.css`,
    `${joined}.json`,
    `${joined}/index.tsx`,
    `${joined}/index.ts`,
    `${joined}/index.jsx`,
    `${joined}/index.js`,
    `src/${joined}`,
    `src/${joined}.tsx`,
    `src/${joined}.ts`,
    `public/${joined}`,
  ];
  for (const c of candidates) {
    if (hasOwn(files, c) && files[c]) return c;
  }
  return null;
}

/**
 * Line-preserving opening tag annotator for JSX/TSX and HTML/Vue templates.
 * Adds data-studio-loc="file:line:col" ONLY for preview bundling (never modifies stored files).
 */
function annotateOpeningTags(code: string, filePath: string, mode: 'jsx' | 'html'): string {
  const lines = code.split('\n');
  const skipTags = new Set([
    'html',
    'head',
    'meta',
    'title',
    'link',
    'script',
    'style',
    'base',
    'br',
    'hr',
    'template',
    'Fragment',
    'React.Fragment',
  ]);

  return lines
    .map((line, idx) => {
      const lineNum = idx + 1;
      if (mode === 'jsx') {
        // Annotate native HTML/JSX tags starting on this line (<div ..., <button>, etc.) that aren't closing or fragment
        return line.replace(/<([a-z][a-zA-Z0-9-]*)(?=[\s>/])/g, (match, tag, offset) => {
          if (skipTags.has(tag)) return match;
          // Avoid matching inside strings or TypeScript generics like Promise<string>
          const before = line.slice(0, offset);
          if (/[A-Za-z0-9_$\])]$/.test(before)) return match;
          return `<${tag} data-studio-loc="${filePath}:${lineNum}:${offset + 1}"`;
        });
      }
      return line.replace(/<([a-z][a-zA-Z0-9-]*)(?=[\s>/])/gi, (match, tag, offset) => {
        if (skipTags.has(tag.toLowerCase())) return match;
        const before = line.slice(0, offset);
        if (before.includes('<!')) return match;
        return `<${tag} data-studio-loc="${filePath}:${lineNum}:${offset + 1}"`;
      });
    })
    .join('\n');
}

function buildRuntimeBridgeScript(initialRoute: string): string {
  return `
<script>
(function() {
  var inspectActive = false;
  var hoverOverlay = null;
  var selectOverlay = null;
  var currentRoute = ${JSON.stringify(initialRoute || '/').replace(/</g, '\\u003c')};

  function post(type, payload) {
    try {
      window.parent.postMessage({ source: 'forma-code-runtime', type: type, payload: payload }, '*');
    } catch (e) {}
  }

  // Console forwarding
  ['log', 'info', 'warn', 'error'].forEach(function(level) {
    var orig = console[level];
    console[level] = function() {
      var args = Array.prototype.slice.call(arguments).map(function(a) {
        if (typeof a === 'string') return a;
        try { return JSON.stringify(a); } catch(e) { return String(a); }
      });
      post('STUDIO_CONSOLE', { level: level, text: args.join(' '), ts: new Date().toLocaleTimeString() });
      if (orig) orig.apply(console, arguments);
    };
  });

  window.addEventListener('error', function(ev) {
    post('STUDIO_RUNTIME_ERROR', {
      message: ev.message || 'Uncaught Runtime Error',
      file: ev.filename || '',
      line: ev.lineno || 0,
      column: ev.colno || 0
    });
  });

  window.addEventListener('unhandledrejection', function(ev) {
    var reason = ev.reason;
    post('STUDIO_RUNTIME_ERROR', {
      message: (reason && reason.message) ? reason.message : String(reason || 'Unhandled Promise Rejection'),
      file: '',
      line: 0,
      column: 0
    });
  });

  function ensureOverlays() {
    if (!hoverOverlay) {
      hoverOverlay = document.createElement('div');
      hoverOverlay.setAttribute('data-studio-internal', '1');
      hoverOverlay.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483646;border:1.5px dashed #2563eb;background:rgba(37,99,235,0.08);display:none;transition:all 60ms ease;';
      document.documentElement.appendChild(hoverOverlay);
    }
    if (!selectOverlay) {
      selectOverlay = document.createElement('div');
      selectOverlay.setAttribute('data-studio-internal', '1');
      selectOverlay.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483647;border:2px solid #2563eb;background:rgba(37,99,235,0.05);display:none;';
      document.documentElement.appendChild(selectOverlay);
    }
  }

  function locateWithSource(el) {
    var cur = el;
    while (cur && cur !== document.documentElement) {
      if (cur.getAttribute && cur.getAttribute('data-studio-loc')) return cur;
      cur = cur.parentElement;
    }
    return el;
  }

  function extractElementInfo(el) {
    var rect = el.getBoundingClientRect();
    var cs = window.getComputedStyle(el);
    var loc = el.getAttribute('data-studio-loc') || '';
    var parts = loc.split(':');
    var sourceFile = parts.length >= 2 ? parts[0] : null;
    var sourceLine = parts.length >= 2 ? parseInt(parts[1], 10) || null : null;
    var sourceColumn = parts.length >= 3 ? parseInt(parts[2], 10) || null : null;

    var inlineStyle = {};
    for (var i = 0; i < el.style.length; i++) {
      var prop = el.style[i];
      inlineStyle[prop] = el.style.getPropertyValue(prop);
    }

    var directText = '';
    for (var c = 0; c < el.childNodes.length; c++) {
      if (el.childNodes[c].nodeType === 3) {
        directText += el.childNodes[c].textContent;
      }
    }

    var children = [];
    for (var k = 0; k < Math.min(el.children.length, 8); k++) {
      var ch = el.children[k];
      children.push(ch.tagName.toLowerCase() + (ch.className && typeof ch.className === 'string' && ch.className.trim() ? '.' + ch.className.trim().split(/\\s+/)[0] : ''));
    }

    var parent = el.parentElement;
    var parentSummary = parent && parent !== document.documentElement
      ? parent.tagName.toLowerCase() + (parent.className && typeof parent.className === 'string' && parent.className.trim() ? '.' + parent.className.trim().split(/\\s+/)[0] : '')
      : null;

    return {
      inspectId: loc || (el.tagName + '_' + Math.round(rect.left) + '_' + Math.round(rect.top)),
      tagName: el.tagName.toLowerCase(),
      componentName: sourceFile ? sourceFile.split('/').pop().replace(/\\.(tsx|jsx|vue|html)$/, '') : el.tagName.toLowerCase(),
      idAttr: el.id || undefined,
      className: typeof el.className === 'string' ? el.className : '',
      textContent: directText.trim(),
      sourceFile: sourceFile,
      sourceLine: sourceLine,
      sourceColumn: sourceColumn,
      rect: { width: Math.round(rect.width), height: Math.round(rect.height), x: Math.round(rect.left), y: Math.round(rect.top) },
      computedStyles: {
        color: cs.color,
        backgroundColor: cs.backgroundColor,
        fontSize: cs.fontSize,
        fontWeight: cs.fontWeight,
        fontFamily: cs.fontFamily,
        padding: cs.padding,
        margin: cs.margin,
        borderRadius: cs.borderRadius,
        borderWidth: cs.borderWidth,
        borderColor: cs.borderColor,
        display: cs.display,
        gap: cs.gap
      },
      inlineStyle: inlineStyle,
      parentSummary: parentSummary,
      childrenSummary: children,
      matchedCssRules: []
    };
  }

  document.addEventListener('mousemove', function(ev) {
    if (!inspectActive) return;
    var target = ev.target;
    if (!target || target === document.documentElement || target === document.body || (target.getAttribute && target.getAttribute('data-studio-internal'))) return;
    ensureOverlays();
    var r = target.getBoundingClientRect();
    hoverOverlay.style.display = 'block';
    hoverOverlay.style.top = r.top + 'px';
    hoverOverlay.style.left = r.left + 'px';
    hoverOverlay.style.width = r.width + 'px';
    hoverOverlay.style.height = r.height + 'px';
  }, true);

  document.addEventListener('click', function(ev) {
    var link = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!inspectActive && link) {
      var href = link.getAttribute('href') || '';
      if (href && !href.startsWith('http') && !href.startsWith('#') && !href.startsWith('mailto:')) {
        ev.preventDefault();
        currentRoute = href.replace(/^\\./, '').replace(/\\.html$/, '') || '/';
        if (!currentRoute.startsWith('/')) currentRoute = '/' + currentRoute;
        post('STUDIO_ROUTE_CHANGE', { route: currentRoute });
        return;
      }
    }
    if (!inspectActive) return;
    var target = ev.target;
    if (!target || target === document.documentElement || (target.getAttribute && target.getAttribute('data-studio-internal'))) return;
    ev.preventDefault();
    ev.stopPropagation();
    var resolvedEl = locateWithSource(target);
    ensureOverlays();
    var r = resolvedEl.getBoundingClientRect();
    selectOverlay.style.display = 'block';
    selectOverlay.style.top = r.top + 'px';
    selectOverlay.style.left = r.left + 'px';
    selectOverlay.style.width = r.width + 'px';
    selectOverlay.style.height = r.height + 'px';
    post('STUDIO_ELEMENT_SELECTED', extractElementInfo(resolvedEl));
  }, true);

  window.addEventListener('message', function(ev) {
    if (!ev.data || ev.data.target !== 'forma-code-runtime') return;
    if (ev.data.type === 'STUDIO_SET_INSPECT_MODE') {
      inspectActive = Boolean(ev.data.enabled);
      if (!inspectActive && hoverOverlay) hoverOverlay.style.display = 'none';
      if (!inspectActive && selectOverlay) selectOverlay.style.display = 'none';
    }
    if (ev.data.type === 'STUDIO_REQUEST_SNAPSHOT') {
      var nodes = document.querySelectorAll('body *').length;
      var root = document.body ? document.body.getBoundingClientRect() : { width: 0, height: 0 };
      var textSample = (document.body && document.body.innerText ? document.body.innerText.trim().slice(0, 280) : '');
      post('STUDIO_SNAPSHOT_RESULT', {
        nodeCount: nodes,
        scrollWidth: document.documentElement.scrollWidth,
        scrollHeight: document.documentElement.scrollHeight,
        viewportWidth: Math.round(root.width),
        textDigest: textSample,
        capturedAt: new Date().toLocaleTimeString()
      });
    }
  });

  window.addEventListener('load', function() {
    post('STUDIO_RUNTIME_READY', { route: currentRoute, title: document.title || '' });
  });
})();
</script>`;
}

function compileVueSfc(source: string, filePath: string): { js: string; css: string } {
  const templateMatch = source.match(/<template>([\s\S]*?)<\/template>/i);
  const scriptSetupMatch = source.match(/<script\s+setup[^>]*>([\s\S]*?)<\/script>/i);
  const scriptMatch = source.match(/<script(?:\s+[^>]*)?>([\s\S]*?)<\/script>/i);
  const styleMatches = Array.from(source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi));

  const templateHtml = annotateOpeningTags(
    templateMatch ? templateMatch[1].trim() : '<div></div>',
    filePath,
    'html'
  );
  const css = styleMatches.map((m) => m[1]).join('\n');

  if (scriptSetupMatch) {
    const rawScript = scriptSetupMatch[1];
    const importLines: string[] = [];
    const bodyLines: string[] = [];
    const exposedNames = new Set<string>();

    for (const line of rawScript.split('\n')) {
      const trimmed = line.trim();
      if (trimmed.startsWith('import ')) {
        importLines.push(line);
        const defaultImp = trimmed.match(/^import\s+([A-Za-z0-9_$]+)\s+from/);
        if (defaultImp) exposedNames.add(defaultImp[1]);
        continue;
      }
      bodyLines.push(line);
      const declMatch = trimmed.match(/^(?:const|let|var|function)\s+([A-Za-z0-9_$]+)/);
      if (declMatch) exposedNames.add(declMatch[1]);
    }

    const js = `
import { defineComponent } from 'vue';
${importLines.join('\n')}
export default defineComponent({
  template: ${JSON.stringify(templateHtml)},
  setup() {
${bodyLines.join('\n')}
    return { ${Array.from(exposedNames).join(', ')} };
  }
});`;
    return { js, css };
  }

  if (scriptMatch) {
    const raw = scriptMatch[1].replace(
      /export\s+default\s+\{/,
      () => `export default { template: ${JSON.stringify(templateHtml)},`
    );
    return { js: raw, css };
  }

  return {
    js: `import { defineComponent } from 'vue'; export default defineComponent({ template: ${JSON.stringify(templateHtml)} });`,
    css,
  };
}

export async function bundleCodeProject(
  filesMap: Record<string, VirtualCodeFile>,
  activeRoute = '/',
  envVars: Record<string, string> = {}
): Promise<BundleResult> {
  const startMs = Date.now();
  const diagnostics: BundleDiagnostic[] = [];
  const logs: string[] = [];
  const resolvedPackages = new Set<string>();

  // Parse package.json
  let deps: Record<string, string> = {};
  let devDeps: Record<string, string> = {};
  if (
    hasOwn(filesMap, 'package.json') &&
    filesMap['package.json'] &&
    !filesMap['package.json'].isBinary &&
    typeof filesMap['package.json'].content === 'string'
  ) {
    try {
      const pkg: unknown = JSON.parse(filesMap['package.json'].content);
      if (isPlainObject(pkg)) {
        if (isPlainObject(pkg.dependencies)) {
          deps = Object.fromEntries(
            Object.entries(pkg.dependencies).filter(([, v]) => typeof v === 'string')
          ) as Record<string, string>;
        }
        if (isPlainObject(pkg.devDependencies)) {
          devDeps = Object.fromEntries(
            Object.entries(pkg.devDependencies).filter(([, v]) => typeof v === 'string')
          ) as Record<string, string>;
        }
      }
    } catch {
      // Handled by static analyzer
    }
  }
  const allDeps = { ...deps, ...devDeps };
  const hasVue = Boolean(allDeps.vue) || Object.keys(filesMap).some((p) => p.endsWith('.vue'));
  const hasNext = Boolean(allDeps.next) || Object.keys(filesMap).some((p) => /^next\.config\./.test(p));
  const hasReact =
    Boolean(allDeps.react) ||
    Object.keys(filesMap).some((p) => p.endsWith('.tsx') || p.endsWith('.jsx'));
  const usesTailwind =
    Boolean(allDeps.tailwindcss || allDeps['@tailwindcss/vite']) ||
    Object.values(filesMap).some(
      (f) =>
        f &&
        !f.isBinary &&
        typeof f.content === 'string' &&
        (f.content.includes('@import "tailwindcss"') ||
          f.content.includes("@import 'tailwindcss'") ||
          f.content.includes('@tailwind ') ||
          f.content.includes('cdn.tailwindcss.com'))
    );

  // Determine framework execution strategy
  const framework = hasNext ? 'nextjs' : hasVue ? 'vue' : hasReact ? 'react' : 'html_css_js';
  const bridgeScript = buildRuntimeBridgeScript(activeRoute);

  // 1. Vanilla HTML/CSS/JS Execution
  if (framework === 'html_css_js') {
    const routeClean = activeRoute.replace(/^\/+/, '').replace(/\/+$/, '');
    const htmlCandidate =
      (routeClean && hasOwn(filesMap, `${routeClean}.html`) && filesMap[`${routeClean}.html`]
        ? `${routeClean}.html`
        : null) ||
      (routeClean &&
      hasOwn(filesMap, `${routeClean}/index.html`) &&
      filesMap[`${routeClean}/index.html`]
        ? `${routeClean}/index.html`
        : null) ||
      (hasOwn(filesMap, 'index.html') && filesMap['index.html'] ? 'index.html' : null) ||
      Object.keys(filesMap).find((p) => p.endsWith('.html')) ||
      null;

    if (!htmlCandidate || typeof filesMap[htmlCandidate]?.content !== 'string') {
      diagnostics.push({
        severity: 'error',
        category: 'build',
        message: 'No HTML entry file found to render.',
      });
      return {
        ok: false,
        framework,
        html: '',
        jsCode: '',
        cssCode: '',
        hasSourceMap: false,
        buildTimeMs: Date.now() - startMs,
        diagnostics,
        logs: ['Build failed: no HTML entry file.'],
        resolvedPackages: [],
      };
    }

    let html = annotateOpeningTags(filesMap[htmlCandidate].content, htmlCandidate, 'html');
    const collectedCss: string[] = [];
    const collectedJs: string[] = [];

    // Inline local CSS links & resolve url(...) assets
    html = html.replace(
      /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/gi,
      (full, href: string) => {
        if (href.startsWith('http://') || href.startsWith('https://')) return full;
        const resolved = resolveFilePath(filesMap, htmlCandidate, href);
        if (!resolved || !hasOwn(filesMap, resolved) || typeof filesMap[resolved]?.content !== 'string') {
          diagnostics.push({
            severity: 'warning',
            category: 'asset',
            file: htmlCandidate,
            message: `Missing stylesheet "${href}"`,
          });
          return full;
        }
        let css = filesMap[resolved].content;
        css = css.replace(/url\(\s*["']?([^"')]+)["']?\s*\)/gi, (uFull, assetRef: string) => {
          if (assetRef.startsWith('http') || assetRef.startsWith('data:')) return uFull;
          const assetResolved = resolveFilePath(filesMap, resolved, assetRef);
          if (assetResolved && hasOwn(filesMap, assetResolved) && typeof filesMap[assetResolved]?.content === 'string') {
            const entry = filesMap[assetResolved];
            const dataUri = entry.isBinary
              ? entry.content
              : `data:image/svg+xml;utf8,${encodeURIComponent(entry.content)}`;
            return `url("${dataUri}")`;
          }
          return uFull;
        });
        collectedCss.push(css);
        const safeFileAttr = resolved.replace(/"/g, '&quot;');
        const safeCss = css.replace(/<\/style/gi, '<\\/style');
        return `<style data-studio-file="${safeFileAttr}">\n${safeCss}\n</style>`;
      }
    );

    // Inline local img/source/icon assets
    html = html.replace(
      /\b(src|href)=["']([^"']+)["']/gi,
      (full, attr: string, ref: string) => {
        if (
          ref.startsWith('http://') ||
          ref.startsWith('https://') ||
          ref.startsWith('data:') ||
          ref.startsWith('#') ||
          ref.startsWith('mailto:')
        ) {
          return full;
        }
        const resolved = resolveFilePath(filesMap, htmlCandidate, ref);
        if (resolved && hasOwn(filesMap, resolved) && typeof filesMap[resolved]?.content === 'string') {
          const entry = filesMap[resolved];
          if (entry.isBinary) {
            return `${attr}="${entry.content}"`;
          }
          if (resolved.endsWith('.svg')) {
            return `${attr}="data:image/svg+xml;utf8,${encodeURIComponent(entry.content)}"`;
          }
        }
        return full;
      }
    );

    // Bundle or inline local <script src="..."> tags via esbuild
    const scriptMatches = Array.from(
      html.matchAll(/<script\b([^>]*)src=["']([^"']+)["']([^>]*)>\s*<\/script>/gi)
    );
    for (const m of scriptMatches) {
      const fullTag = m[0];
      const attrs = `${m[1]} ${m[3]}`;
      const srcRef = m[2];
      if (srcRef.startsWith('http://') || srcRef.startsWith('https://')) continue;
      const resolved = resolveFilePath(filesMap, htmlCandidate, srcRef);
      if (!resolved || !hasOwn(filesMap, resolved) || typeof filesMap[resolved]?.content !== 'string') {
        diagnostics.push({
          severity: 'warning',
          category: 'asset',
          file: htmlCandidate,
          message: `Missing script "${srcRef}"`,
        });
        continue;
      }
      try {
        const res = await esbuild.transform(filesMap[resolved].content, {
          loader: resolved.endsWith('.ts') ? 'ts' : 'js',
          sourcemap: 'inline',
          sourcefile: resolved,
        });
        collectedJs.push(res.code);
        const typeAttr = attrs.includes('module') ? ' type="module"' : '';
        const safeFileAttr = resolved.replace(/"/g, '&quot;');
        const safeJs = res.code.replace(/<\/script/gi, '<\\/script');
        html = html.replace(
          fullTag,
          () => `<script${typeAttr} data-studio-file="${safeFileAttr}">\n${safeJs}\n</script>`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Script syntax error';
        diagnostics.push({ severity: 'error', category: 'syntax', file: resolved, message: msg });
      }
    }

    const tailwindTag = usesTailwind
      ? '<script src="https://cdn.tailwindcss.com"></script>'
      : '';

    let finalHtml = html;
    if (finalHtml.includes('</body>')) {
      if (tailwindTag) {
        finalHtml = finalHtml.includes('</head>')
          ? finalHtml.replace('</head>', () => `${tailwindTag}</head>`)
          : `${tailwindTag}${finalHtml}`;
      }
      finalHtml = finalHtml.replace('</body>', () => `${bridgeScript}</body>`);
    } else {
      finalHtml = `${tailwindTag}${finalHtml}${bridgeScript}`;
    }

    logs.push(`Rendered static entry ${htmlCandidate} in ${Date.now() - startMs}ms`);

    return {
      ok: diagnostics.every((d) => d.severity !== 'error'),
      framework,
      html: finalHtml,
      jsCode: collectedJs.join('\n'),
      cssCode: collectedCss.join('\n'),
      hasSourceMap: true,
      buildTimeMs: Date.now() - startMs,
      diagnostics,
      logs,
      resolvedPackages: [],
    };
  }

  // 2. React / Next.js / Vue 3 bundling via real esbuild virtual filesystem plugin
  const mainEntryCandidates = [
    'src/main.tsx',
    'src/main.jsx',
    'src/main.ts',
    'src/main.js',
    'src/index.tsx',
    'src/index.jsx',
    'src/index.ts',
    'src/index.js',
  ];
  let entryPath = mainEntryCandidates.find((p) => hasOwn(filesMap, p) && Boolean(filesMap[p])) || '';

  // For Next.js or App-only projects, synthesize a clean virtual bootstrap entry pointing to real App/Page component
  const virtualFiles: Record<string, VirtualCodeFile> = { ...filesMap };

  if (!entryPath) {
    let targetRootComp =
      (framework === 'nextjs' &&
        (Object.keys(filesMap).find((p) => /^(?:src\/)?app\/page\.(tsx|jsx|ts|js)$/.test(p)) ||
          Object.keys(filesMap).find((p) => /^(?:src\/)?pages\/index\.(tsx|jsx|ts|js)$/.test(p)))) ||
      ['src/App.tsx', 'src/App.jsx', 'src/App.vue', 'App.tsx', 'App.vue'].find(
        (p) => hasOwn(filesMap, p) && Boolean(filesMap[p])
      ) ||
      '';

    if (framework === 'nextjs' && activeRoute && activeRoute !== '/') {
      const cleanRoute = activeRoute.replace(/^\/+/, '').replace(/\/+$/, '');
      const routeSpecific = [
        `app/${cleanRoute}/page.tsx`,
        `app/${cleanRoute}/page.jsx`,
        `src/app/${cleanRoute}/page.tsx`,
        `pages/${cleanRoute}.tsx`,
        `pages/${cleanRoute}/index.tsx`,
        `src/pages/${cleanRoute}.tsx`,
      ].find((p) => hasOwn(filesMap, p) && Boolean(filesMap[p]));
      if (routeSpecific) targetRootComp = routeSpecific;
    }

    if (!targetRootComp) {
      diagnostics.push({
        severity: 'error',
        category: 'build',
        message: 'Could not locate an entry module (main.tsx, App.tsx, App.vue, or app/page.tsx).',
      });
      return {
        ok: false,
        framework,
        html: '',
        jsCode: '',
        cssCode: '',
        hasSourceMap: false,
        buildTimeMs: Date.now() - startMs,
        diagnostics,
        logs: ['Build failed: no entry module located.'],
        resolvedPackages: [],
      };
    }

    entryPath = '__studio_entry__.tsx';
    if (framework === 'vue' || targetRootComp.endsWith('.vue')) {
      virtualFiles[entryPath] = {
        path: entryPath,
        content: `import { createApp } from 'vue';\nimport RootComp from ${JSON.stringify(`./${targetRootComp}`)};\ncreateApp(RootComp).mount('#root');`,
        size: 120,
        language: 'javascript',
      };
    } else {
      const globalCss = [
        'src/index.css',
        'src/globals.css',
        'app/globals.css',
        'src/app/globals.css',
        'src/styles.css',
      ].find((p) => hasOwn(filesMap, p) && Boolean(filesMap[p]));
      virtualFiles[entryPath] = {
        path: entryPath,
        content: `import { createRoot } from 'react-dom/client';\n${
          globalCss ? `import ${JSON.stringify(`./${globalCss}`)};\n` : ''
        }import RootComp from ${JSON.stringify(`./${targetRootComp}`)};\nconst el = document.getElementById('root') || document.getElementById('app');\nif (el) createRoot(el).render(<RootComp />);`,
        size: 160,
        language: 'tsx',
      };
    }
  }

  // Next.js virtual shims so Next.js client apps run directly inside browser runtime
  const nextShims: Record<string, string> = {
    'next/link': `import React from 'react'; export default function Link({ href, children, ...props }) { return React.createElement('a', { href: typeof href === 'string' ? href : (href?.pathname || '/'), ...props }, children); }`,
    'next/image': `import React from 'react'; export default function Image({ src, alt, width, height, fill, ...props }) { const s = typeof src === 'string' ? src : (src?.src || ''); return React.createElement('img', { src: s, alt: alt || '', width, height, ...props }); }`,
    'next/navigation': `export function useRouter() { return { push: (p) => window.history.pushState({}, '', p), replace: (p) => window.history.replaceState({}, '', p), back: () => window.history.back() }; } export function usePathname() { return window.location.pathname || '/'; } export function useSearchParams() { return new URLSearchParams(window.location.search); }`,
    'next/head': `import React from 'react'; export default function Head({ children }) { return null; }`,
  };

  const extraCssChunks: string[] = [];

  try {
    const result = await esbuild.build({
      entryPoints: [entryPath],
      bundle: true,
      write: false,
      format: 'esm',
      platform: 'browser',
      target: ['es2020'],
      jsx: 'automatic',
      sourcemap: 'inline',
      outdir: 'out',
      define: {
        'process.env.NODE_ENV': '"development"',
        ...Object.fromEntries(
          Object.entries(envVars)
            .filter(([k]) => /^(VITE_|NEXT_PUBLIC_)[A-Za-z0-9_]+$/.test(k))
            .map(([k, v]) => [`import.meta.env.${k}`, JSON.stringify(v)])
        ),
      },
      plugins: [
        {
          name: 'studio-virtual-fs',
          setup(build) {
            build.onResolve({ filter: /.*/ }, (args) => {
              if (hasOwn(nextShims, args.path)) {
                return { path: args.path, namespace: 'next-shim' };
              }
              const cleanedEntry = args.path.replace(/^\.\//, '');
              if (args.kind === 'entry-point' && (args.path === entryPath || cleanedEntry === entryPath)) {
                return { path: entryPath, namespace: 'vfs' };
              }
              if (args.path.startsWith('.') || args.path.startsWith('/') || args.path.startsWith('@/')) {
                const from = args.importer || entryPath;
                const resolved = resolveFilePath(virtualFiles, from, args.path);
                if (!resolved) {
                  return {
                    errors: [
                      {
                        text: `Cannot resolve relative module "${args.path}" from "${from}"`,
                      },
                    ],
                  };
                }
                return { path: resolved, namespace: 'vfs' };
              }
              // External npm package -> map via importmap
              resolvedPackages.add(args.path);
              return { path: args.path, external: true };
            });

            build.onLoad({ filter: /.*/, namespace: 'next-shim' }, (args) => ({
              contents: hasOwn(nextShims, args.path) ? nextShims[args.path] : '',
              loader: 'js',
            }));

            build.onLoad({ filter: /.*/, namespace: 'vfs' }, (args) => {
              const file = hasOwn(virtualFiles, args.path) ? virtualFiles[args.path] : undefined;
              if (!file || typeof file.content !== 'string') {
                return { errors: [{ text: `File not found in virtual workspace: ${args.path}` }] };
              }

              if (file.isBinary) {
                return {
                  contents: `export default ${JSON.stringify(file.content)};`,
                  loader: 'js',
                };
              }

              if (args.path.endsWith('.svg')) {
                const uri = `data:image/svg+xml;utf8,${encodeURIComponent(file.content)}`;
                return { contents: `export default ${JSON.stringify(uri)};`, loader: 'js' };
              }

              if (args.path.endsWith('.vue')) {
                const compiled = compileVueSfc(file.content, args.path);
                if (compiled.css) extraCssChunks.push(compiled.css);
                return { contents: compiled.js, loader: 'ts' };
              }

              if (args.path.endsWith('.module.css')) {
                const classMap: Record<string, string> = {};
                const classMatches = file.content.matchAll(/\.([a-zA-Z_][a-zA-Z0-9_-]*)/g);
                for (const cm of classMatches) classMap[cm[1]] = cm[1];
                extraCssChunks.push(file.content);
                return { contents: `export default ${JSON.stringify(classMap)};`, loader: 'js' };
              }

              if (args.path.endsWith('.css') || args.path.endsWith('.scss')) {
                // Strip Tailwind v4 @import directive when Tailwind browser runtime handles it
                const cleanedCss = file.content
                  .replace(/@import\s+["']tailwindcss["'];?/g, '')
                  .replace(/@tailwind\s+(base|components|utilities);?/g, '');
                return { contents: cleanedCss, loader: 'css' };
              }

              if (args.path.endsWith('.json')) {
                return { contents: file.content, loader: 'json' };
              }

              if (args.path.endsWith('.tsx') || args.path.endsWith('.jsx')) {
                const loader = args.path.endsWith('.tsx') ? 'tsx' : 'jsx';
                const instrumented =
                  args.path === '__studio_entry__.tsx'
                    ? file.content
                    : annotateOpeningTags(file.content, args.path, 'jsx');
                return { contents: instrumented, loader };
              }

              if (args.path.endsWith('.ts')) {
                return { contents: file.content, loader: 'ts' };
              }

              return { contents: file.content, loader: 'js' };
            });
          },
        },
      ],
    });

    for (const w of result.warnings) {
      diagnostics.push({
        severity: 'warning',
        category: 'build',
        message: w.text,
        file: w.location?.file,
        line: w.location?.line,
        column: w.location?.column,
      });
    }

    const jsOut = result.outputFiles.find((f) => f.path.endsWith('.js'))?.text || '';
    const cssOut = [
      ...result.outputFiles.filter((f) => f.path.endsWith('.css')).map((f) => f.text),
      ...extraCssChunks,
    ].join('\n');

    // Build ESM ImportMap for external packages
    const reactRawVer = (allDeps.react || '19.0.0').replace(/^[\^~>=< ]+/, '');
    const reactVer = /^\d+\.\d+\.\d+/.test(reactRawVer) ? reactRawVer : '19.0.0';
    const importMap: Record<string, string> = {};

    for (const pkg of resolvedPackages) {
      if (pkg === 'react' || pkg.startsWith('react/')) {
        const sub = pkg === 'react' ? '' : pkg.slice('react'.length);
        importMap[pkg] = `https://esm.sh/react@${reactVer}${sub}`;
      } else if (pkg === 'react-dom' || pkg.startsWith('react-dom/')) {
        const sub = pkg === 'react-dom' ? '' : pkg.slice('react-dom'.length);
        importMap[pkg] = `https://esm.sh/react-dom@${reactVer}${sub}?deps=react@${reactVer}`;
      } else if (pkg === 'vue') {
        const vueVer = (allDeps.vue || '3.5.13').replace(/^[\^~>=< ]+/, '');
        importMap[pkg] = `https://esm.sh/vue@${vueVer}/dist/vue.esm-bundler.js`;
      } else {
        const rootName = pkg.startsWith('@') ? pkg.split('/').slice(0, 2).join('/') : pkg.split('/')[0];
        const rawDepVer = hasOwn(allDeps, rootName) ? allDeps[rootName] : 'latest';
        const ver = (rawDepVer || 'latest').replace(/^[\^~>=< ]+/, '');
        const verTag = ver === 'latest' ? '' : `@${ver}`;
        const subPath = pkg.slice(rootName.length);
        const depsQuery = framework === 'react' || framework === 'nextjs' ? `?deps=react@${reactVer},react-dom@${reactVer}` : '';
        importMap[pkg] = `https://esm.sh/${rootName}${verTag}${subPath}${depsQuery}`;
      }
    }

    // Read base index.html if present for font links/title
    const baseHtml =
      hasOwn(filesMap, 'index.html') && typeof filesMap['index.html']?.content === 'string'
        ? filesMap['index.html'].content
        : '';
    const titleMatch = baseHtml.match(/<title>([\s\S]*?)<\/title>/i);
    const pageTitle = titleMatch ? titleMatch[1] : 'Live Runtime Preview';
    const headExtras = Array.from(
      baseHtml.matchAll(/<link\b[^>]*rel=["'](?:stylesheet|preconnect)["'][^>]*href=["']https?:\/\/[^"']+["'][^>]*>/gi)
    )
      .map((m) => m[0])
      .join('\n');

    const tailwindTag = usesTailwind
      ? '<script src="https://cdn.tailwindcss.com"></script>'
      : '';

    const escapedJs = jsOut.replace(/<\/script/gi, '<\\/script');
    const escapedCss = cssOut.replace(/<\/style/gi, '<\\/style');
    const safeTitle = pageTitle.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const finalHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  ${headExtras}
  ${tailwindTag}
  <script type="importmap">${JSON.stringify({ imports: importMap }).replace(/</g, '\\u003c')}</script>
  <style id="studio-bundled-css">${escapedCss}</style>
</head>
<body>
  <div id="root"></div>
  <div id="app"></div>
  ${bridgeScript}
  <script type="module">
${escapedJs}
  </script>
</body>
</html>`;

    logs.push(
      `Bundled ${framework} project via esbuild in ${Date.now() - startMs}ms (${resolvedPackages.size} external module(s))`
    );

    return {
      ok: true,
      framework,
      html: finalHtml,
      jsCode: jsOut,
      cssCode: cssOut,
      hasSourceMap: true,
      buildTimeMs: Date.now() - startMs,
      diagnostics,
      logs,
      resolvedPackages: Array.from(resolvedPackages),
    };
  } catch (err) {
    const buildErr = err as esbuild.BuildFailure;
    if (Array.isArray(buildErr?.errors)) {
      for (const e of buildErr.errors) {
        diagnostics.push({
          severity: 'error',
          category: 'build',
          message: e.text,
          file: e.location?.file,
          line: e.location?.line,
          column: e.location?.column,
        });
      }
    } else {
      diagnostics.push({
        severity: 'error',
        category: 'build',
        message: err instanceof Error ? err.message : 'esbuild failed.',
      });
    }

    return {
      ok: false,
      framework,
      html: '',
      jsCode: '',
      cssCode: '',
      hasSourceMap: false,
      buildTimeMs: Date.now() - startMs,
      diagnostics,
      logs: diagnostics.map((d) => `${d.file ? `${d.file}:${d.line || 1} ` : ''}${d.message}`),
      resolvedPackages: Array.from(resolvedPackages),
    };
  }
}
