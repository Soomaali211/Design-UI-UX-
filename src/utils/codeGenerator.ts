import { ProjectState, SitemapPage, CanvasElement } from '../types/studio';

export function generateCssTokens(project: ProjectState): string {
  const ds = project.designSystem;
  const isDark = ds.themeMode === 'dark' || ds.visualStyles.includes('dark_ui');
  const bg = isDark ? '#0B1120' : '#F8FAFC';
  const surface = isDark ? '#131C31' : '#FFFFFF';
  const border = isDark ? '#24314D' : '#E2E8F0';
  const text = isDark ? '#F1F5F9' : '#0F172A';
  const muted = isDark ? '#94A3B8' : '#64748B';

  return `/* ${project.metadata.name} — Design System Tokens */
:root {
  --color-primary: ${ds.primaryColor};
  --color-secondary: ${ds.secondaryColor};
  --color-accent: ${ds.accentColor};
  --color-bg: ${bg};
  --color-surface: ${surface};
  --color-border: ${border};
  --color-text: ${text};
  --color-text-muted: ${muted};
  --font-family: "${ds.fontFamily}", system-ui, sans-serif;
  --font-size-base: ${ds.fontScale === 'compact' ? '14px' : ds.fontScale === 'spacious' ? '18px' : '16px'};
  --radius-base: ${ds.radius}px;
  --spacing-unit: ${ds.spacingUnit}px;
}`;
}

export function generateSitemapSpec(project: ProjectState): string {
  const lines = [
    `# Sitemap & Information Architecture — ${project.metadata.name}`,
    ``,
    `Strategy: ${project.metadata.strategy}`,
    `Total Pages: ${project.pages.length}`,
    ``,
    `## Hierarchy & Navigation`,
    ...project.pages
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((p) => {
        const parent = p.parentId ? project.pages.find((x) => x.id === p.parentId)?.name || 'Root' : 'Root';
        const links = p.linksTo.map((id) => project.pages.find((x) => x.id === id)?.name).filter(Boolean);
        return `- **${p.name}** (\`${p.slug}\`) · Parent: ${parent} · Top Nav: ${p.showInNav ? 'Yes' : 'No'} · Links to: ${links.length ? links.join(', ') : 'None'}`;
      }),
  ];
  return lines.join('\n');
}

export function generatePageSpecs(project: ProjectState): string {
  return project.pages
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((page) => {
      const compLines = page.elements
        .slice()
        .sort((a, b) => a.zIndex - b.zIndex)
        .map(
          (el) =>
            `  - **${el.name}** (\`${el.type}\`): ${el.frame.width}x${el.frame.height}px @ (${el.frame.x}, ${el.frame.y}) · Display: ${el.layout.display} · Padding: ${el.layout.padding}px · Interaction: ${el.advanced.interactionAction}`
        );
      return [
        `## Page: ${page.name} (${page.slug})`,
        `${page.description}`,
        `Responsive Strategy: Mobile stack=${page.responsiveSettings.mobile.stackVertical}, Desktop maxWidth=${page.responsiveSettings.desktop.maxWidth}px`,
        `Elements (${page.elements.length}):`,
        ...(compLines.length ? compLines : ['  - (Empty canvas)']),
      ].join('\n');
    })
    .join('\n\n');
}

export function generateComponentInventory(project: ProjectState): string {
  const counts = new Map<string, number>();
  project.pages.forEach((p) => {
    p.elements.forEach((el) => {
      counts.set(el.type, (counts.get(el.type) || 0) + 1);
    });
  });

  const rows = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([type, count]) => `- \`${type}\`: ${count} instance(s)`);

  return [
    `# Component Inventory`,
    ``,
    `## Reusable Library Components (${project.reusableComponents.length})`,
    ...project.reusableComponents.map((rc) => `- **${rc.name}** (${rc.category}) — Type: \`${rc.template.type}\``),
    ``,
    `## Canvas Element Distribution`,
    ...rows,
  ].join('\n');
}

export function generateResponsiveAndInteractionSpec(project: ProjectState): string {
  const hiddenMobile: string[] = [];
  const interactions: string[] = [];

  project.pages.forEach((p) => {
    p.elements.forEach((el) => {
      if (el.advanced.hideOnMobile) hiddenMobile.push(`${p.name} -> ${el.name}`);
      if (el.advanced.interactionAction !== 'none') {
        interactions.push(`${p.name} -> ${el.name}: ${el.advanced.interactionAction}${el.advanced.targetPageId ? ` (to ${project.pages.find((x) => x.id === el.advanced.targetPageId)?.name || el.advanced.targetPageId})` : ''}`);
      }
    });
  });

  return [
    `# Responsive & Interaction Specifications`,
    ``,
    `## Breakpoints`,
    `- Desktop: >= 1024px (Artboard 1120px)`,
    `- Tablet: 768px – 1023px`,
    `- Mobile: <= 767px (375px reference)`,
    ``,
    `## Mobile Visibility Exclusions`,
    ...(hiddenMobile.length ? hiddenMobile.map((x) => `- Hidden on Mobile: ${x}`) : ['- All components remain visible on mobile breakpoints.']),
    ``,
    `## Configured Interactions`,
    ...(interactions.length ? interactions.map((x) => `- ${x}`) : ['- Standard default hover/active states applied.']),
  ].join('\n');
}

function renderElementToHtml(el: CanvasElement, pages: SitemapPage[]): string {
  const title = escapeHtml(el.content.title || el.name);
  const sub = escapeHtml(el.content.subtitle || '');
  const body = escapeHtml(el.content.body || '');
  const btn = escapeHtml(el.content.buttonText || 'Action');
  const style = `background:${el.appearance.background};color:${el.appearance.textColor};border:${el.appearance.borderWidth}px solid ${el.appearance.borderColor};border-radius:${el.appearance.borderRadius}px;padding:${el.layout.padding}px;opacity:${el.appearance.opacity};text-align:${el.appearance.textAlign};`;

  if (el.type === 'header' || el.type === 'navbar') {
    const links = pages
      .filter((p) => p.showInNav)
      .map((p) => `<a href="#${p.id}" onclick="showPage('${p.id}');return false;" class="nav-link">${escapeHtml(p.name)}</a>`)
      .join('');
    return `<header class="el-block el-header" style="${style}"><strong>${title}</strong><nav class="nav-row">${links}</nav><button class="btn-primary" onclick="toast('${btn}')">${btn}</button></header>`;
  }
  if (el.type === 'hero') {
    return `<section class="el-block" style="${style}"><h1>${title}</h1><p class="muted">${sub}</p><button class="btn-primary" onclick="toast('${btn}')">${btn}</button></section>`;
  }
  if (el.type === 'grid' || el.type === 'pricing') {
    const cols = Math.max(1, Math.min(4, el.layout.gridCols || 3));
    const cards = (el.content.items || ['Item 1', 'Item 2', 'Item 3'])
      .map((item) => `<div class="sub-card"><strong>${escapeHtml(item)}</strong><p class="muted">Synchronized with global design tokens.</p></div>`)
      .join('');
    return `<section class="el-block" style="${style}"><h3>${title}</h3><div class="sub-grid" style="grid-template-columns:repeat(${cols},minmax(0,1fr));gap:${el.layout.gap}px">${cards}</div></section>`;
  }
  if (el.type === 'form') {
    return `<section class="el-block" style="${style}"><h3>${title}</h3><form onsubmit="event.preventDefault();toast('Form submitted')"><input type="email" required placeholder="${escapeHtml(el.content.placeholder || 'email@domain.com')}" /><button type="submit" class="btn-primary">${btn}</button></form></section>`;
  }
  return `<section class="el-block" style="${style}"><h3>${title}</h3>${sub ? `<div class="metric">${sub}</div>` : ''}${body ? `<p class="muted">${body}</p>` : ''}</section>`;
}

export function generateProductionHtml(project: ProjectState): string {
  const cssTokens = generateCssTokens(project);
  const pagesHtml = project.pages
    .map(
      (page, idx) => `    <div id="view-${page.id}" class="page-view" style="display:${idx === 0 ? 'grid' : 'none'}">
      ${page.elements
        .slice()
        .sort((a, b) => a.frame.y - b.frame.y || a.frame.x - b.frame.x)
        .map((el) => renderElementToHtml(el, project.pages))
        .join('\n      ')}
    </div>`
    )
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(project.metadata.name)}</title>
  <style>
${cssTokens}
    * { box-sizing: border-box; }
    body { margin: 0; font-family: var(--font-family); font-size: var(--font-size-base); background: var(--color-bg); color: var(--color-text); }
    .container { max-width: 1120px; margin: 0 auto; padding: 24px; }
    .page-view { gap: 20px; }
    .el-header { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
    .nav-row { display: flex; gap: 16px; flex-wrap: wrap; }
    .nav-link { color: inherit; text-decoration: none; font-size: 0.9em; font-weight: 500; }
    .sub-grid { display: grid; margin-top: 14px; }
    .sub-card { padding: 16px; border: 1px solid var(--color-border); border-radius: calc(var(--radius-base) * 0.8); }
    .btn-primary { background: var(--color-primary); color: #fff; border: none; padding: 10px 18px; border-radius: var(--radius-base); font-weight: 600; cursor: pointer; }
    .muted { color: var(--color-text-muted); }
    .metric { font-size: 1.75em; font-weight: 700; margin: 6px 0; }
    form { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 12px; }
    input { padding: 10px 12px; border: 1px solid var(--color-border); border-radius: var(--radius-base); min-width: 240px; }
    @media (max-width: 767px) { .sub-grid { grid-template-columns: 1fr !important; } }
  </style>
</head>
<body>
  <main class="container">
${pagesHtml}
  </main>
  <script>
    function showPage(id) {
      document.querySelectorAll('.page-view').forEach(el => el.style.display = 'none');
      const target = document.getElementById('view-' + id);
      if (target) target.style.display = 'grid';
    }
    function toast(msg) { console.log('[Prototype Event]', msg); }
  </script>
</body>
</html>`;
}

export function generateProductionReact(project: ProjectState): string {
  const ds = project.designSystem;
  const pageNames = project.pages.map((p) => ({ id: p.id, name: p.name }));
  return `import React, { useState } from 'react';

const DESIGN_TOKENS = ${JSON.stringify(
    {
      primaryColor: ds.primaryColor,
      secondaryColor: ds.secondaryColor,
      accentColor: ds.accentColor,
      radius: ds.radius,
      fontFamily: ds.fontFamily,
      themeMode: ds.themeMode,
    },
    null,
    2
  )};

const PAGES = ${JSON.stringify(
    project.pages.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      elements: p.elements.map((e) => ({
        id: e.id,
        type: e.type,
        title: e.content.title,
        subtitle: e.content.subtitle,
        body: e.content.body,
        items: e.content.items,
      })),
    })),
    null,
    2
  )};

export default function ApprovedWebApp() {
  const [activePageId, setActivePageId] = useState('${pageNames[0]?.id || 'page_home'}');
  const activePage = PAGES.find((p) => p.id === activePageId) || PAGES[0];

  return (
    <div
      className="min-h-screen p-6"
      style={{
        fontFamily: DESIGN_TOKENS.fontFamily,
        backgroundColor: DESIGN_TOKENS.themeMode === 'dark' ? '#0B1120' : '#F8FAFC',
        color: DESIGN_TOKENS.themeMode === 'dark' ? '#F1F5F9' : '#0F172A',
      }}
    >
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex items-center justify-between p-4 rounded-xl border border-slate-200 bg-white text-slate-900">
          <span className="font-bold">${escapeHtml(project.metadata.name)}</span>
          <nav className="flex items-center gap-3">
            {PAGES.map((p) => (
              <button
                key={p.id}
                onClick={() => setActivePageId(p.id)}
                className="px-3 py-1.5 text-sm font-medium rounded-lg"
                style={{
                  backgroundColor: activePage.id === p.id ? DESIGN_TOKENS.primaryColor : 'transparent',
                  color: activePage.id === p.id ? '#FFFFFF' : '#475569',
                }}
              >
                {p.name}
              </button>
            ))}
          </nav>
        </header>

        <div className="space-y-4">
          {activePage.elements.map((el) => (
            <section
              key={el.id}
              className="p-6 border border-slate-200 bg-white text-slate-900"
              style={{ borderRadius: DESIGN_TOKENS.radius }}
            >
              <h2 className="font-bold text-lg">{el.title}</h2>
              {el.subtitle && <p className="text-slate-600 mt-1">{el.subtitle}</p>}
              {el.body && <p className="text-sm text-slate-500 mt-2">{el.body}</p>}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}`;
}

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
