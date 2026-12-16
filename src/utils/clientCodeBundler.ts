import { CodeDiagnostic, CodeFileEntry, CodeProjectAnalysis } from '../types/studio';
import { resolveRelativeFilePath } from './codeAnalyzer';

export interface ClientBundleOutput {
  ok: boolean;
  framework: string;
  html: string;
  jsCode: string;
  cssCode: string;
  hasSourceMap: boolean;
  buildTimeMs: number;
  diagnostics: Omit<CodeDiagnostic, 'id'>[];
  logs: string[];
  resolvedPackages: string[];
}

function hasOwn(obj: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function buildInlineBridgeScript(activeRoute: string): string {
  const safeRoute = JSON.stringify(activeRoute || '/').replace(/</g, '\\u003c');
  return `<script>
(function(){
  var TARGET = window.parent;
  function send(type, payload){
    try { TARGET.postMessage({ source: 'forma-code-runtime', type: type, payload: payload }, '*'); } catch(e){}
  }
  ['log','info','warn','error'].forEach(function(lvl){
    var orig = console[lvl];
    console[lvl] = function(){
      var txt = Array.prototype.slice.call(arguments).map(function(a){
        try { return typeof a === 'object' ? JSON.stringify(a) : String(a); } catch(e){ return String(a); }
      }).join(' ');
      send('STUDIO_CONSOLE', { level: lvl, text: txt, ts: new Date().toLocaleTimeString() });
      return orig.apply(console, arguments);
    };
  });
  window.addEventListener('error', function(ev){
    send('STUDIO_RUNTIME_ERROR', { message: ev.message || 'Runtime Error', file: ev.filename || '', line: ev.lineno || 1, column: ev.colno || 1 });
  });
  window.addEventListener('unhandledrejection', function(ev){
    var reason = ev.reason;
    send('STUDIO_RUNTIME_ERROR', { message: (reason && reason.message) ? reason.message : String(reason || 'Unhandled Rejection'), file: '', line: 0, column: 0 });
  });
  var inspectActive = false;
  window.addEventListener('message', function(ev){
    var d = ev.data;
    if (!d || d.target !== 'forma-code-runtime') return;
    if (d.type === 'STUDIO_SET_INSPECT_MODE') inspectActive = Boolean(d.enabled);
    if (d.type === 'STUDIO_REQUEST_SNAPSHOT') {
      var nodes = document.querySelectorAll('body *').length;
      var root = document.body ? document.body.getBoundingClientRect() : { width: 0, height: 0 };
      var textSample = (document.body && document.body.innerText ? document.body.innerText.trim().slice(0, 280) : '');
      send('STUDIO_SNAPSHOT_RESULT', {
        nodeCount: nodes,
        scrollWidth: document.documentElement.scrollWidth,
        scrollHeight: document.documentElement.scrollHeight,
        viewportWidth: Math.round(root.width || window.innerWidth),
        textDigest: textSample,
        capturedAt: new Date().toLocaleTimeString()
      });
    }
  });
  document.addEventListener('click', function(ev){
    if (!inspectActive) return;
    var el = ev.target;
    if (!el || !el.tagName || el.tagName === 'HTML' || el.tagName === 'BODY') return;
    ev.preventDefault();
    ev.stopPropagation();
    var rect = el.getBoundingClientRect();
    var cs = window.getComputedStyle(el);
    var loc = (el.getAttribute('data-studio-loc') || '').split(':');
    send('STUDIO_ELEMENT_SELECTED', {
      inspectId: 'el_' + Date.now(),
      tagName: el.tagName.toLowerCase(),
      componentName: '<' + el.tagName.toLowerCase() + '>',
      idAttr: el.id || undefined,
      className: typeof el.className === 'string' ? el.className : '',
      textContent: (el.innerText || el.textContent || '').trim().slice(0, 140),
      sourceFile: loc[0] || null,
      sourceLine: loc[1] ? Number(loc[1]) : null,
      sourceColumn: loc[2] ? Number(loc[2]) : null,
      rect: { width: Math.round(rect.width), height: Math.round(rect.height), x: Math.round(rect.x), y: Math.round(rect.y) },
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
        gap: cs.gap || '0px'
      },
      inlineStyle: {},
      parentSummary: el.parentElement ? el.parentElement.tagName.toLowerCase() : null,
      childrenSummary: [],
      matchedCssRules: []
    });
  }, true);
  window.addEventListener('load', function(){
    send('STUDIO_RUNTIME_READY', { route: ${safeRoute}, title: document.title || '' });
  });
  send('STUDIO_ROUTE_CHANGE', { route: ${safeRoute} });
})();
</script>`;
}

/**
 * Browser-safe offline bundler primarily used on Android Capacitor (where no local Node process runs)
 * and as a fallback when server runtime API is unreachable.
 * Honest capability boundary: executes HTML, CSS, SVG/assets, and standard browser ES modules locally,
 * while clearly diagnosing projects requiring external Node/esbuild build infrastructure (TSX/Vue SFC/Next.js).
 */
export function runClientBrowserBundler(
  files: Record<string, CodeFileEntry>,
  analysis: CodeProjectAnalysis,
  activeRoute: string,
  runtimeKind: 'android' | 'web'
): ClientBundleOutput {
  const start = performance.now();
  const diagnostics: Omit<CodeDiagnostic, 'id'>[] = [];
  const logs: string[] = [];

  if (analysis.unsupportedServerDeps.length > 0) {
    diagnostics.push({
      severity: 'warning',
      category: 'backend',
      message: `Server/native dependencies (${analysis.unsupportedServerDeps.join(', ')}) cannot execute inside mobile or browser sandboxes.`,
    });
  }

  const requiresExternalCompiler =
    analysis.framework === 'nextjs' ||
    analysis.framework === 'vue' ||
    Object.keys(files).some((p) => p.endsWith('.tsx') || p.endsWith('.ts') || p.endsWith('.vue') || p.endsWith('.jsx'));

  const htmlEntry =
    (hasOwn(files, 'index.html') ? files['index.html'] : null) ||
    Object.values(files).find((f) => f && f.path.toLowerCase().endsWith('.html')) ||
    null;

  if (requiresExternalCompiler && !htmlEntry) {
    const reason =
      runtimeKind === 'android'
        ? `This ${analysis.frameworkLabel} project uses compiled modules (.tsx/.ts/.jsx/.vue) that require external Node/esbuild build tooling or the Windows Desktop edition to compile.`
        : `Local compilation server is unreachable for ${analysis.frameworkLabel} project compilation.`;

    diagnostics.push({
      severity: 'error',
      category: 'build',
      message: reason,
    });
    return {
      ok: false,
      framework: analysis.framework,
      html: '',
      jsCode: '',
      cssCode: '',
      hasSourceMap: false,
      buildTimeMs: Math.round(performance.now() - start),
      diagnostics,
      logs: [reason],
      resolvedPackages: [],
    };
  }

  if (requiresExternalCompiler && htmlEntry) {
    // Check if HTML references .tsx / .jsx scripts that browsers cannot run raw without compilation
    const rawModuleScripts = htmlEntry.content.match(/<script[^>]+src=["'][^"']+\.(tsx|ts|jsx)["']/i);
    if (rawModuleScripts) {
      const msg =
        runtimeKind === 'android'
          ? `Entry "${htmlEntry.path}" imports uncompiled source modules (${rawModuleScripts[0]}). Android offline mode executes browser-compatible HTML/CSS/JS directly; open this project on Windows Desktop or connect a build host for TSX/JSX compilation.`
          : `Uncompiled module reference (${rawModuleScripts[0]}) requires the build runtime server.`;
      diagnostics.push({
        severity: 'error',
        category: 'build',
        file: htmlEntry.path,
        message: msg,
      });
      return {
        ok: false,
        framework: analysis.framework,
        html: '',
        jsCode: '',
        cssCode: '',
        hasSourceMap: false,
        buildTimeMs: Math.round(performance.now() - start),
        diagnostics,
        logs: [msg],
        resolvedPackages: [],
      };
    }
  }

  if (!htmlEntry) {
    diagnostics.push({
      severity: 'error',
      category: 'build',
      message: 'No HTML entry file (e.g. index.html) found for browser-compatible execution.',
    });
    return {
      ok: false,
      framework: analysis.framework,
      html: '',
      jsCode: '',
      cssCode: '',
      hasSourceMap: false,
      buildTimeMs: Math.round(performance.now() - start),
      diagnostics,
      logs: ['No index.html entry file located.'],
      resolvedPackages: [],
    };
  }

  // Inline local stylesheets, scripts, and binary/SVG assets directly into srcDoc
  let html = htmlEntry.content;
  const collectedCss: string[] = [];
  const collectedJs: string[] = [];

  html = html.replace(
    /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/gi,
    (full, href: string) => {
      if (href.startsWith('http://') || href.startsWith('https://')) return full;
      const resolved = resolveRelativeFilePath(htmlEntry.path, href);
      if (!resolved || !hasOwn(files, resolved) || !files[resolved]) {
        diagnostics.push({
          severity: 'warning',
          category: 'asset',
          file: htmlEntry.path,
          message: `Missing stylesheet "${href}"`,
        });
        return full;
      }
      const css = files[resolved].content;
      collectedCss.push(css);
      const safeAttr = resolved.replace(/"/g, '&quot;');
      return `<style data-studio-file="${safeAttr}">\n${css.replace(/<\/style/gi, '<\\/style')}\n</style>`;
    }
  );

  html = html.replace(/\b(src|href)=["']([^"']+)["']/gi, (full, attr: string, ref: string) => {
    if (
      ref.startsWith('http://') ||
      ref.startsWith('https://') ||
      ref.startsWith('data:') ||
      ref.startsWith('#') ||
      ref.startsWith('mailto:')
    ) {
      return full;
    }
    const resolved = resolveRelativeFilePath(htmlEntry.path, ref);
    if (resolved && hasOwn(files, resolved) && files[resolved]) {
      const entry = files[resolved];
      if (entry.isBinary) return `${attr}="${entry.content}"`;
      if (resolved.endsWith('.svg')) {
        return `${attr}="data:image/svg+xml;utf8,${encodeURIComponent(entry.content)}"`;
      }
    }
    return full;
  });

  html = html.replace(
    /<script\b([^>]*)src=["']([^"']+)["']([^>]*)><\/script>/gi,
    (full, pre: string, srcRef: string, post: string) => {
      if (srcRef.startsWith('http://') || srcRef.startsWith('https://')) return full;
      const resolved = resolveRelativeFilePath(htmlEntry.path, srcRef);
      if (!resolved || !hasOwn(files, resolved) || !files[resolved]) {
        diagnostics.push({
          severity: 'warning',
          category: 'asset',
          file: htmlEntry.path,
          message: `Missing script "${srcRef}"`,
        });
        return full;
      }
      const js = files[resolved].content;
      collectedJs.push(js);
      const isMod = `${pre} ${post}`.includes('module');
      const safeAttr = resolved.replace(/"/g, '&quot;');
      return `<script${isMod ? ' type="module"' : ''} data-studio-file="${safeAttr}">\n${js.replace(/<\/script/gi, '<\\/script')}\n</script>`;
    }
  );

  const bridge = buildInlineBridgeScript(activeRoute);
  const finalHtml = html.includes('</body>') ? html.replace('</body>', () => `${bridge}</body>`) : `${html}${bridge}`;
  const elapsed = Math.round(performance.now() - start);
  logs.push(`Executed browser-compatible entry ${htmlEntry.path} locally (${elapsed}ms).`);

  return {
    ok: true,
    framework: analysis.framework,
    html: finalHtml,
    jsCode: collectedJs.join('\n'),
    cssCode: collectedCss.join('\n'),
    hasSourceMap: false,
    buildTimeMs: elapsed,
    diagnostics,
    logs,
    resolvedPackages: [],
  };
}
