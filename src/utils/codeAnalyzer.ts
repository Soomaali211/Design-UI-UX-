import {
  CodeAssetRef,
  CodeComponentNode,
  CodeDiagnostic,
  CodeFileEntry,
  CodeFileLanguage,
  CodeFramework,
  CodeProjectAnalysis,
} from '../types/studio';

const SERVER_ONLY_PACKAGES = new Set([
  'fs',
  'node:fs',
  'path',
  'node:path',
  'child_process',
  'node:child_process',
  'express',
  'fastify',
  'koa',
  'pg',
  'mysql',
  'mysql2',
  'sqlite3',
  'better-sqlite3',
  'prisma',
  '@prisma/client',
  'mongoose',
  'mongodb',
  'redis',
  'ioredis',
  'nodemailer',
]);

export function detectFileLanguage(filePath: string, isBinary = false): CodeFileLanguage {
  if (isBinary) return 'asset';
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'html';
  if (lower.endsWith('.css')) return 'css';
  if (lower.endsWith('.scss') || lower.endsWith('.sass')) return 'scss';
  if (lower.endsWith('.tsx')) return 'tsx';
  if (lower.endsWith('.jsx')) return 'jsx';
  if (lower.endsWith('.ts')) return 'typescript';
  if (lower.endsWith('.js') || lower.endsWith('.mjs') || lower.endsWith('.cjs')) return 'javascript';
  if (lower.endsWith('.vue')) return 'vue';
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.md') || lower.endsWith('.mdx')) return 'markdown';
  if (lower.endsWith('.svg')) return 'svg';
  return 'text';
}

export function normalizeRepoPath(rawPath: string): string {
  return rawPath
    .replace(/\\/g, '/')
    .replace(/^\.\/+/, '')
    .replace(/^\/+/, '');
}

export function resolveRelativeFilePath(fromFile: string, refPath: string): string {
  const cleanRef = refPath.split('?')[0].split('#')[0].trim();
  if (cleanRef.startsWith('/')) {
    return normalizeRepoPath(cleanRef);
  }
  const dirParts = normalizeRepoPath(fromFile).split('/').slice(0, -1);
  for (const part of cleanRef.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') {
      dirParts.pop();
    } else {
      dirParts.push(part);
    }
  }
  return dirParts.join('/');
}

function tryResolveInMap(files: Record<string, CodeFileEntry>, candidate: string): string | null {
  const norm = normalizeRepoPath(candidate);
  const candidates = [
    norm,
    `${norm}.tsx`,
    `${norm}.ts`,
    `${norm}.jsx`,
    `${norm}.js`,
    `${norm}.vue`,
    `${norm}.css`,
    `${norm}.json`,
    `${norm}/index.tsx`,
    `${norm}/index.ts`,
    `${norm}/index.jsx`,
    `${norm}/index.js`,
    `public/${norm}`,
    `src/${norm}`,
  ];
  for (const c of candidates) {
    if (files[c]) return c;
  }
  return null;
}

export function analyzeCodeProject(files: Record<string, CodeFileEntry>): CodeProjectAnalysis {
  const paths = Object.keys(files).sort();
  const diagnostics: CodeDiagnostic[] = [];
  let diagSeq = 1;
  const pushDiag = (d: Omit<CodeDiagnostic, 'id'>) => {
    diagnostics.push({ id: `diag_${diagSeq++}`, ...d });
  };

  const totalSizeBytes = paths.reduce((sum, p) => sum + (files[p]?.size || 0), 0);

  // 1. Package.json & lockfiles
  const pkgEntry = files['package.json'];
  let packageName: string | undefined;
  let packageVersion: string | undefined;
  let scripts: Record<string, string> = {};
  let dependencies: Record<string, string> = {};
  let devDependencies: Record<string, string> = {};

  if (pkgEntry && !pkgEntry.isBinary) {
    try {
      const parsed = JSON.parse(pkgEntry.content);
      packageName = typeof parsed.name === 'string' ? parsed.name : undefined;
      packageVersion = typeof parsed.version === 'string' ? parsed.version : undefined;
      if (parsed.scripts && typeof parsed.scripts === 'object') scripts = parsed.scripts;
      if (parsed.dependencies && typeof parsed.dependencies === 'object') dependencies = parsed.dependencies;
      if (parsed.devDependencies && typeof parsed.devDependencies === 'object') devDependencies = parsed.devDependencies;
    } catch (err) {
      pushDiag({
        severity: 'error',
        category: 'syntax',
        file: 'package.json',
        line: 1,
        message: `Invalid package.json JSON: ${err instanceof Error ? err.message : 'Parse error'}`,
      });
    }
  }

  const allDeps = { ...dependencies, ...devDependencies };
  const lockfile =
    paths.find((p) =>
      ['package-lock.json', 'bun.lock', 'bun.lockb', 'yarn.lock', 'pnpm-lock.yaml'].includes(p)
    ) || null;

  // 2. Detect framework
  const hasNext = Boolean(allDeps.next) || paths.some((p) => /^next\.config\.(js|mjs|ts|cjs)$/.test(p));
  const hasVue = Boolean(allDeps.vue) || paths.some((p) => p.endsWith('.vue'));
  const hasReact =
    Boolean(allDeps.react) || paths.some((p) => p.endsWith('.tsx') || p.endsWith('.jsx'));
  const hasHtml = paths.some((p) => p.endsWith('.html'));

  let framework: CodeFramework = 'unknown';
  let frameworkLabel = 'Web Application';
  if (hasNext) {
    framework = 'nextjs';
    frameworkLabel = 'Next.js (React)';
  } else if (hasVue) {
    framework = 'vue';
    frameworkLabel = 'Vue 3';
  } else if (hasReact) {
    framework = 'react';
    frameworkLabel = 'React';
  } else if (hasHtml) {
    framework = 'html_css_js';
    frameworkLabel = 'HTML / CSS / JavaScript';
  }

  // 3. Detect build tool
  let buildTool = 'Static Browser Runtime';
  if (hasNext) buildTool = 'Next.js / SWC';
  else if (allDeps.vite || paths.some((p) => /^vite\.config\.(ts|js|mjs)$/.test(p))) buildTool = 'Vite';
  else if (allDeps['react-scripts']) buildTool = 'Create React App';
  else if (allDeps.webpack || paths.some((p) => p.includes('webpack.config'))) buildTool = 'Webpack';
  else if (allDeps.parcel) buildTool = 'Parcel';
  else if (framework === 'react' || framework === 'vue') buildTool = 'esbuild Virtual Bundler';

  // 4. Detect language
  const hasTs =
    Boolean(allDeps.typescript) ||
    Boolean(files['tsconfig.json']) ||
    paths.some((p) => p.endsWith('.ts') || p.endsWith('.tsx'));
  const language: CodeProjectAnalysis['language'] = hasTs
    ? 'TypeScript'
    : framework === 'html_css_js'
    ? 'HTML/CSS/JS'
    : 'JavaScript';

  // 5. Detect CSS frameworks
  const cssFrameworks: string[] = [];
  const allCodeText = paths
    .filter((p) => !files[p].isBinary && files[p].size < 250_000)
    .map((p) => files[p].content)
    .join('\n');

  if (
    allDeps.tailwindcss ||
    allDeps['@tailwindcss/vite'] ||
    paths.some((p) => p.startsWith('tailwind.config')) ||
    allCodeText.includes('@import "tailwindcss"') ||
    allCodeText.includes("@import 'tailwindcss'") ||
    allCodeText.includes('@tailwind ') ||
    allCodeText.includes('cdn.tailwindcss.com')
  ) {
    cssFrameworks.push('Tailwind CSS');
  }
  if (allDeps.bootstrap || allCodeText.includes('bootstrap.min.css')) {
    cssFrameworks.push('Bootstrap');
  }
  if (paths.some((p) => p.endsWith('.module.css'))) {
    cssFrameworks.push('CSS Modules');
  }
  if (paths.some((p) => p.endsWith('.scss') || p.endsWith('.sass'))) {
    cssFrameworks.push('SCSS / Sass');
  }
  if (cssFrameworks.length === 0 && paths.some((p) => p.endsWith('.css') || p.includes('<style'))) {
    cssFrameworks.push('Standard CSS');
  }

  // 6. Entry file
  const entryPriority = [
    'src/main.tsx',
    'src/main.jsx',
    'src/main.ts',
    'src/main.js',
    'src/index.tsx',
    'src/index.jsx',
    'src/index.ts',
    'src/index.js',
    'src/App.tsx',
    'src/App.jsx',
    'src/App.vue',
    'app/page.tsx',
    'app/page.jsx',
    'pages/index.tsx',
    'pages/index.jsx',
    'index.html',
  ];
  const entryFile =
    entryPriority.find((p) => Boolean(files[p])) ||
    paths.find((p) => p.endsWith('.html')) ||
    paths.find((p) => /\.(tsx|jsx|vue|ts|js)$/.test(p)) ||
    null;

  if (!entryFile) {
    pushDiag({
      severity: 'error',
      category: 'build',
      message: 'No runnable entry file (index.html, main.tsx, App.tsx, or App.vue) was found.',
    });
  }

  // 7. Scan imports, dependencies, components, routes, and asset refs
  const importedPackages = new Set<string>();
  const unsupportedSet = new Set<string>();
  const components: CodeComponentNode[] = [];
  const routes: { path: string; file: string; label: string }[] = [];
  const routeSeen = new Set<string>();
  const assets: CodeAssetRef[] = [];

  const addRoute = (routePath: string, file: string, label: string) => {
    const clean = routePath.startsWith('/') ? routePath : `/${routePath}`;
    if (!routeSeen.has(clean)) {
      routeSeen.add(clean);
      routes.push({ path: clean, file, label });
    }
  };

  for (const filePath of paths) {
    const entry = files[filePath];
    if (!entry || entry.isBinary) continue;
    const lines = entry.content.split('\n');

    // Multi-page HTML routes
    if (filePath.endsWith('.html')) {
      if (filePath === 'index.html') addRoute('/', filePath, 'Home (index.html)');
      else if (!filePath.startsWith('public/')) {
        const slug = `/${filePath.replace(/\.html$/, '')}`;
        addRoute(slug, filePath, filePath);
      }

      // Check <script src> / <link href> / <img src>
      lines.forEach((lineText, idx) => {
        const attrRegex = /\b(?:src|href)=["']([^"']+)["']/gi;
        let m: RegExpExecArray | null;
        while ((m = attrRegex.exec(lineText)) !== null) {
          const ref = m[1].trim();
          if (
            !ref ||
            ref.startsWith('http://') ||
            ref.startsWith('https://') ||
            ref.startsWith('data:') ||
            ref.startsWith('#') ||
            ref.startsWith('mailto:') ||
            ref.startsWith('tel:')
          ) {
            continue;
          }
          // Skip route links inside href if pointing to SPA routes
          if (lineText.includes('<a ') && !/\.[a-z0-9]+$/i.test(ref)) continue;

          const resolved = tryResolveInMap(files, resolveRelativeFilePath(filePath, ref));
          const exists = Boolean(resolved);
          assets.push({
            referencedFrom: filePath,
            line: idx + 1,
            assetPath: ref,
            resolvedPath: resolved,
            exists,
          });
          if (!exists && !ref.startsWith('/@')) {
            pushDiag({
              severity: 'warning',
              category: 'asset',
              file: filePath,
              line: idx + 1,
              message: `Referenced asset "${ref}" could not be resolved in project files.`,
            });
          }
        }
      });
    }

    // Next.js file-system routes
    if (framework === 'nextjs') {
      const appMatch = filePath.match(/^(?:src\/)?app(.*)\/page\.(tsx|jsx|ts|js)$/);
      if (appMatch) {
        const routeSlug = appMatch[1] || '/';
        addRoute(routeSlug, filePath, routeSlug === '/' ? 'Home' : routeSlug);
      }
      const pagesMatch = filePath.match(/^(?:src\/)?pages\/(.+)\.(tsx|jsx|ts|js)$/);
      if (pagesMatch && !pagesMatch[1].startsWith('_') && !pagesMatch[1].startsWith('api/')) {
        const raw = pagesMatch[1] === 'index' ? '/' : `/${pagesMatch[1].replace(/\/index$/, '')}`;
        addRoute(raw, filePath, raw === '/' ? 'Home' : raw);
      }
    }

    // JS/TS/JSX/TSX/Vue analysis
    if (/\.(tsx|jsx|ts|js|mjs|vue)$/.test(filePath)) {
      const childImports: string[] = [];

      lines.forEach((lineText, idx) => {
        // ES import statements
        const importMatch = lineText.match(/import\s+(?:.+?\s+from\s+)?["']([^"']+)["']/);
        if (importMatch) {
          const spec = importMatch[1].trim();
          if (spec.startsWith('.')) {
            const rel = resolveRelativeFilePath(filePath, spec);
            const resolved = tryResolveInMap(files, rel);
            if (!resolved) {
              pushDiag({
                severity: 'error',
                category: 'build',
                file: filePath,
                line: idx + 1,
                message: `Missing local module "${spec}" imported from ${filePath}.`,
              });
            } else {
              childImports.push(resolved);
              if (/\.(png|jpg|jpeg|webp|gif|svg|woff2?|ttf|otf|mp4)$/i.test(resolved)) {
                assets.push({
                  referencedFrom: filePath,
                  line: idx + 1,
                  assetPath: spec,
                  resolvedPath: resolved,
                  exists: true,
                });
              }
            }
          } else if (!spec.startsWith('http://') && !spec.startsWith('https://')) {
            const pkgName = spec.startsWith('@')
              ? spec.split('/').slice(0, 2).join('/')
              : spec.split('/')[0];
            importedPackages.add(pkgName);
            if (SERVER_ONLY_PACKAGES.has(pkgName) || SERVER_ONLY_PACKAGES.has(spec)) {
              unsupportedSet.add(pkgName);
            }
          }
        }

        // React Router <Route path="/..." />
        const routeAttr = lineText.match(/<Route[^>]+path=["']([^"']+)["']/);
        if (routeAttr) {
          addRoute(routeAttr[1], filePath, routeAttr[1]);
        }

        // Component declarations
        const compMatch =
          lineText.match(/export\s+(?:default\s+)?function\s+([A-Z][A-Za-z0-9_]*)/) ||
          lineText.match(/export\s+const\s+([A-Z][A-Za-z0-9_]*)\s*=/) ||
          lineText.match(/function\s+([A-Z][A-Za-z0-9_]*)\s*\(/);
        if (compMatch) {
          components.push({
            name: compMatch[1],
            file: filePath,
            line: idx + 1,
            kind:
              filePath.includes('/pages/') || filePath.includes('/app/')
                ? 'page'
                : 'component',
            children: childImports,
          });
        }
      });

      if (filePath.endsWith('.vue')) {
        const baseName = filePath.split('/').pop()?.replace('.vue', '') || filePath;
        components.push({
          name: baseName,
          file: filePath,
          line: 1,
          kind: 'component',
          children: childImports,
        });
      }
    }

    // CSS url(...) asset checks
    if (filePath.endsWith('.css') || filePath.endsWith('.scss')) {
      lines.forEach((lineText, idx) => {
        const urlRegex = /url\(\s*["']?([^"')]+)["']?\s*\)/gi;
        let m: RegExpExecArray | null;
        while ((m = urlRegex.exec(lineText)) !== null) {
          const ref = m[1].trim();
          if (!ref || ref.startsWith('http') || ref.startsWith('data:')) continue;
          const resolved = tryResolveInMap(files, resolveRelativeFilePath(filePath, ref));
          assets.push({
            referencedFrom: filePath,
            line: idx + 1,
            assetPath: ref,
            resolvedPath: resolved,
            exists: Boolean(resolved),
          });
          if (!resolved) {
            pushDiag({
              severity: 'warning',
              category: 'asset',
              file: filePath,
              line: idx + 1,
              message: `CSS asset url("${ref}") was not found in imported files.`,
            });
          }
        }
      });
    }
  }

  // Check missing dependencies vs package.json (skip implicit framework virtual imports like next/*)
  const missingDependencies: string[] = [];
  const implicitOk = new Set(['react', 'react-dom', 'vue', 'next']);
  for (const pkg of importedPackages) {
    if (SERVER_ONLY_PACKAGES.has(pkg)) continue;
    if (pkgEntry && !allDeps[pkg] && !implicitOk.has(pkg)) {
      missingDependencies.push(pkg);
      pushDiag({
        severity: 'warning',
        category: 'dependency',
        file: 'package.json',
        line: 1,
        message: `Package "${pkg}" is imported in source code but not listed in package.json (will attempt isolated CDN resolution).`,
      });
    }
  }

  const unsupportedServerDeps = Array.from(unsupportedSet);
  for (const srvPkg of unsupportedServerDeps) {
    pushDiag({
      severity: 'error',
      category: 'backend',
      message: `Server/Node-only dependency "${srvPkg}" cannot execute natively inside an isolated browser sandbox.`,
    });
  }

  if (routes.length === 0) {
    routes.push({ path: '/', file: entryFile || 'index.html', label: 'App Root (/)' });
  }

  return {
    framework,
    frameworkLabel,
    buildTool,
    cssFrameworks,
    language,
    lockfile,
    entryFile,
    packageName,
    packageVersion,
    scripts,
    dependencies,
    devDependencies,
    missingDependencies,
    unsupportedServerDeps,
    routes,
    components,
    assets,
    diagnostics,
    fileCount: paths.length,
    totalSizeBytes,
    analyzedAt: new Date().toISOString(),
  };
}
