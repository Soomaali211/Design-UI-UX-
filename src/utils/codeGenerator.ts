import { CanvasElement, CodeFileEntry, ProjectState, SitemapPage } from '../types/studio';

function resolveShadowCss(level: CanvasElement['appearance']['shadow']): string {
  switch (level) {
    case 'subtle':
      return '0 1px 3px rgba(15, 23, 42, 0.08)';
    case 'medium':
      return '0 8px 20px -4px rgba(15, 23, 42, 0.12)';
    case 'elevated':
      return '0 18px 36px -8px rgba(15, 23, 42, 0.16)';
    case 'brutalist':
      return '4px 4px 0px #0f172a';
    default:
      return 'none';
  }
}

function sanitizeSafeHttpUrl(raw?: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function sanitizeSafeImageUrl(raw?: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (
    /^data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed) ||
    /^data:image\/svg\+xml;(?:utf8|charset=utf-8),/i.test(trimmed)
  ) {
    return trimmed;
  }
  return sanitizeSafeHttpUrl(trimmed);
}

function sanitizeCommentText(str: string): string {
  return String(str ?? '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\*\//g, '* /')
    .replace(/<\/(script|style)/gi, '<\\/$1');
}

function sanitizeCssValue(str: string): string {
  return String(str ?? '').replace(/[;{}<>]/g, '');
}

export function generateCssTokens(project: ProjectState): string {
  const ds = project.designSystem;
  const isDark = ds.themeMode === 'dark' || ds.visualStyles.includes('dark_ui');
  const bg = sanitizeCssValue(ds.backgroundColor || (isDark ? '#0B1120' : '#F8FAFC'));
  const surface = sanitizeCssValue(ds.surfaceColor || (isDark ? '#131C31' : '#FFFFFF'));
  const border = sanitizeCssValue(ds.borderColor || (isDark ? '#24314D' : '#E2E8F0'));
  const text = sanitizeCssValue(ds.textColor || (isDark ? '#F1F5F9' : '#0F172A'));
  const muted = sanitizeCssValue(ds.mutedColor || (isDark ? '#94A3B8' : '#64748B'));

  return `/* ${sanitizeCommentText(project.metadata.name)} — Design System Tokens */
:root {
  --color-primary: ${sanitizeCssValue(ds.primaryColor)};
  --color-secondary: ${sanitizeCssValue(ds.secondaryColor)};
  --color-accent: ${sanitizeCssValue(ds.accentColor)};
  --color-bg: ${bg};
  --color-surface: ${surface};
  --color-border: ${border};
  --color-text: ${text};
  --color-text-muted: ${muted};
  --font-family: ${JSON.stringify(sanitizeCssValue(ds.fontFamily))}, system-ui, -apple-system, sans-serif;
  --font-size-base: ${ds.fontScale === 'compact' ? '14px' : ds.fontScale === 'spacious' ? '18px' : '16px'};
  --radius-base: ${ds.radius}px;
  --spacing-unit: ${ds.spacingUnit}px;
  --shadow-base: ${resolveShadowCss(ds.shadow)};
}`;
}

export function generateStylesheetCss(project: ProjectState): string {
  const tokens = generateCssTokens(project);
  return `${tokens}

* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body {
  font-family: var(--font-family);
  font-size: var(--font-size-base);
  background: var(--color-bg);
  color: var(--color-text);
  line-height: 1.5;
}
.app-shell { max-width: 1160px; margin: 0 auto; padding: calc(var(--spacing-unit) * 3); }
.page-view { display: none; flex-direction: column; gap: calc(var(--spacing-unit) * 2.5); }
.page-view.is-active { display: flex; }
.el-block { transition: transform 150ms ease, box-shadow 180ms ease; }
.el-hover-lift:hover { transform: translateY(-2px); }
.el-hover-glow:hover { box-shadow: 0 0 0 2px color-mix(in srgb, var(--color-primary) 30%, transparent), var(--shadow-base); }
.el-hover-tint:hover { border-color: var(--color-primary) !important; }
.el-header { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.nav-row { display: flex; gap: 14px; flex-wrap: wrap; align-items: center; }
.nav-link { color: inherit; text-decoration: none; font-size: 0.9em; font-weight: 500; opacity: 0.88; cursor: pointer; }
.nav-link:hover, .nav-link.is-active { opacity: 1; color: var(--color-primary); font-weight: 600; }
.sub-grid { display: grid; margin-top: 14px; }
.sub-card { padding: 16px; border: 1px solid var(--color-border); border-radius: calc(var(--radius-base) * 0.8); background: var(--color-surface); }
.btn-primary {
  background: var(--color-primary);
  color: #fff;
  border: none;
  padding: 10px 18px;
  border-radius: var(--radius-base);
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
}
.btn-primary:hover { filter: brightness(1.06); }
.muted { color: var(--color-text-muted); margin: 4px 0 0; }
.metric { font-size: 1.75em; font-weight: 700; margin: 6px 0; font-variant-numeric: tabular-nums; }
form { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 12px; align-items: center; }
input, select {
  padding: 10px 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-base);
  min-width: 220px;
  background: var(--color-surface);
  color: var(--color-text);
  font-family: inherit;
}
table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 0.9em; }
th, td { padding: 10px 8px; border-bottom: 1px solid var(--color-border); text-align: left; }
.tab-strip { display: flex; gap: 8px; border-bottom: 1px solid var(--color-border); padding-bottom: 8px; margin-bottom: 10px; }
.tab-btn { padding: 6px 12px; border-radius: calc(var(--radius-base) * 0.65); border: none; background: transparent; color: inherit; font-weight: 600; cursor: pointer; }
.tab-btn.is-active { background: var(--color-primary); color: #fff; }
.chart-bars { display: flex; align-items: flex-end; gap: 10px; height: 150px; margin-top: 14px; }
.chart-col { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 6px; height: 100%; justify-content: flex-end; }
.chart-fill { width: 100%; border-radius: 6px 6px 2px 2px; background: linear-gradient(180deg, var(--color-primary), var(--color-accent)); }
.studio-toast {
  position: fixed; bottom: 20px; right: 20px; z-index: 90;
  background: #0F172A; color: #F8FAFC; padding: 10px 16px;
  border-radius: 10px; font-size: 13px; font-weight: 600;
  box-shadow: 0 12px 28px rgba(15,23,42,0.28); display: none;
}
.studio-modal-backdrop {
  position: fixed; inset: 0; background: rgba(15,23,42,0.55); z-index: 80;
  display: none; align-items: center; justify-content: center; padding: 16px;
}
.studio-modal-card {
  max-width: 420px; width: 100%; background: var(--color-surface); color: var(--color-text);
  border: 1px solid var(--color-border); border-radius: var(--radius-base); padding: 20px;
}
@media (max-width: 1023px) and (min-width: 768px) {
  .hide-tablet { display: none !important; }
}
@media (min-width: 1024px) {
  .hide-desktop { display: none !important; }
}
@media (max-width: 767px) {
  .app-shell { padding: 14px; }
  .sub-grid { grid-template-columns: 1fr !important; }
  .el-header { flex-direction: column; align-items: flex-start; }
  .hide-mobile { display: none !important; }
}`;
}

export function generateAppJs(project: ProjectState): string {
  const firstPageId = project.pages.find((p) => p.isHome)?.id || project.pages[0]?.id || 'page_home';
  return `// ${sanitizeCommentText(project.metadata.name)} — Interactive Application Runtime Script
(function () {
  var currentPageId = ${JSON.stringify(firstPageId).replace(/</g, '\\u003c')};

  function showPage(id) {
    currentPageId = id;
    document.querySelectorAll('.page-view').forEach(function (el) {
      el.classList.toggle('is-active', el.id === 'view-' + id);
    });
    document.querySelectorAll('[data-nav-page]').forEach(function (link) {
      link.classList.toggle('is-active', link.getAttribute('data-nav-page') === id);
    });
    console.info('[App Navigation] Switched to screen:', id);
  }

  function showToast(msg) {
    var toastEl = document.getElementById('app-toast');
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.style.display = 'block';
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(function () {
      toastEl.style.display = 'none';
    }, 2400);
  }

  function openModal(title, body) {
    var backdrop = document.getElementById('app-modal');
    var titleEl = document.getElementById('app-modal-title');
    var bodyEl = document.getElementById('app-modal-body');
    if (!backdrop || !titleEl || !bodyEl) return;
    titleEl.textContent = title || 'Dialog';
    bodyEl.textContent = body || '';
    backdrop.style.display = 'flex';
  }

  function closeModal() {
    var backdrop = document.getElementById('app-modal');
    if (backdrop) backdrop.style.display = 'none';
  }

  function toggleElement(targetId) {
    var node = document.getElementById('el-' + targetId);
    if (node) {
      node.style.display = node.style.display === 'none' ? '' : 'none';
    }
  }

  function filterTables(query) {
    var q = (query || '').trim().toLowerCase();
    document.querySelectorAll('table[data-filterable="true"] tbody tr').forEach(function (row) {
      var text = (row.textContent || '').toLowerCase();
      row.style.display = !q || text.indexOf(q) !== -1 ? '' : 'none';
    });
  }

  function switchTab(btn) {
    var group = btn.closest('[data-tab-group]');
    if (!group) return;
    var idx = btn.getAttribute('data-tab-idx');
    group.querySelectorAll('.tab-btn').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-tab-idx') === idx);
    });
    var panel = group.querySelector('[data-tab-panel]');
    if (panel) {
      panel.textContent = 'Active Panel: ' + btn.textContent;
    }
  }

  window.showPage = showPage;
  window.toast = showToast;
  window.openAppModal = openModal;
  window.closeAppModal = closeModal;
  window.toggleAppElement = toggleElement;
  window.filterAppTables = filterTables;
  window.switchAppTab = switchTab;

  document.addEventListener('DOMContentLoaded', function () {
    showPage(currentPageId);
  });
})();`;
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
        interactions.push(
          `${p.name} -> ${el.name}: ${el.advanced.interactionAction}${
            el.advanced.targetPageId
              ? ` (to ${project.pages.find((x) => x.id === el.advanced.targetPageId)?.name || el.advanced.targetPageId})`
              : ''
          }`
        );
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
    ...(hiddenMobile.length
      ? hiddenMobile.map((x) => `- Hidden on Mobile: ${x}`)
      : ['- All components remain visible on mobile breakpoints.']),
    ``,
    `## Configured Interactions`,
    ...(interactions.length ? interactions.map((x) => `- ${x}`) : ['- Standard default hover/active states applied.']),
  ].join('\n');
}

function buildActionOnClick(el: CanvasElement): string {
  switch (el.advanced.interactionAction) {
    case 'navigate':
      if (el.advanced.targetPageId) return `showPage(${JSON.stringify(el.advanced.targetPageId)})`;
      break;
    case 'open_modal':
      return `openAppModal(${JSON.stringify(el.content.title || el.name)}, ${JSON.stringify(
        el.content.body || 'Interactive modal triggered.'
      )})`;
    case 'close_modal':
      return `closeAppModal()`;
    case 'toggle_visibility':
      if (el.advanced.targetElementId) return `toggleAppElement(${JSON.stringify(el.advanced.targetElementId)})`;
      break;
    case 'external_url': {
      const safeExternal = sanitizeSafeHttpUrl(el.advanced.externalUrl);
      if (safeExternal) return `window.location.href=${JSON.stringify(safeExternal)}`;
      break;
    }
    default:
      break;
  }
  const msg = el.advanced.toastMessage || `${el.name} activated`;
  return `toast(${JSON.stringify(msg)})`;
}

function getRootPageElements(page: SitemapPage): CanvasElement[] {
  const idSet = new Set(page.elements.map((e) => e.id));
  return page.elements
    .filter((el) => el.visible && (!el.parentId || !idSet.has(el.parentId)))
    .sort((a, b) => a.frame.y - b.frame.y || a.frame.x - b.frame.x || a.zIndex - b.zIndex);
}

function getChildPageElements(parentId: string, allElements: CanvasElement[]): CanvasElement[] {
  return allElements
    .filter((el) => el.visible && el.parentId === parentId)
    .sort((a, b) => a.zIndex - b.zIndex || a.frame.y - b.frame.y || a.frame.x - b.frame.x);
}

function renderElementToHtml(el: CanvasElement, allElements: CanvasElement[], pages: SitemapPage[]): string {
  if (!el.visible) return '';
  const children = getChildPageElements(el.id, allElements);
  const childrenHtml = children.map((c) => renderElementToHtml(c, allElements, pages)).filter(Boolean).join('');
  const title = escapeHtml(el.content.title || el.name);
  const sub = escapeHtml(el.content.subtitle || '');
  const body = escapeHtml(el.content.body || '');
  const btn = escapeHtml(el.content.buttonText || 'Continue');
  const shadow = resolveShadowCss(el.appearance.shadow);
  const hoverCls =
    el.advanced.hoverEffect === 'lift'
      ? 'el-hover-lift'
      : el.advanced.hoverEffect === 'glow'
      ? 'el-hover-glow'
      : el.advanced.hoverEffect === 'tint'
      ? 'el-hover-tint'
      : '';
  const visClasses = [
    el.advanced.hideOnMobile ? 'hide-mobile' : '',
    el.advanced.hideOnTablet ? 'hide-tablet' : '',
    el.advanced.hideOnDesktop ? 'hide-desktop' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const displayCss =
    el.layout.stackMode === 'grid' || el.layout.display === 'grid'
      ? `display:grid;grid-template-columns:repeat(${Math.max(1, el.layout.gridCols)},minmax(0,1fr));gap:${el.layout.gap}px;`
      : el.layout.stackMode === 'v_stack' || el.layout.stackMode === 'h_stack' || el.layout.display === 'flex'
      ? `display:flex;flex-direction:${
          el.layout.stackMode === 'h_stack' ? 'row' : el.layout.stackMode === 'v_stack' ? 'column' : el.layout.flexDirection
        };justify-content:${el.layout.justifyContent};align-items:${el.layout.alignItems};gap:${el.layout.gap}px;`
      : '';

  const typoCss = `${el.appearance.textTransform && el.appearance.textTransform !== 'none' ? `text-transform:${el.appearance.textTransform};` : ''}${
    el.appearance.textDecoration && el.appearance.textDecoration !== 'none'
      ? `text-decoration:${el.appearance.textDecoration};`
      : ''
  }`;

  const safeId = escapeHtml(el.id);
  const rawStyle = `background:${sanitizeCssValue(el.appearance.background)};color:${sanitizeCssValue(el.appearance.textColor)};border:${el.appearance.borderWidth}px solid ${sanitizeCssValue(el.appearance.borderColor)};border-radius:${el.appearance.borderRadius}px;padding:${el.layout.padding}px;margin:${el.layout.margin}px;opacity:${el.appearance.opacity};text-align:${sanitizeCssValue(el.appearance.textAlign)};box-shadow:${shadow};font-size:${el.appearance.fontSize}px;font-weight:${sanitizeCssValue(String(el.appearance.fontWeight))};${typoCss}`;
  const style = escapeHtml(rawStyle);
  const safeDisplayCss = escapeHtml(displayCss);
  const safeBorderColor = escapeHtml(sanitizeCssValue(el.appearance.borderColor));
  const clickCode = escapeHtml(buildActionOnClick(el));

  if (el.type === 'divider') {
    return `<hr id="el-${safeId}" class="${visClasses}" style="border:none;border-top:2px solid ${safeBorderColor};margin:8px 0" />`;
  }
  if (el.type === 'spacer') {
    return `<div id="el-${safeId}" class="${visClasses}" style="height:${el.frame.height}px"></div>`;
  }
  if (el.type === 'heading') {
    return `<h2 id="el-${safeId}" class="el-block ${visClasses}" style="${style}">${title}${childrenHtml}</h2>`;
  }
  if (el.type === 'badge') {
    return `<span id="el-${safeId}" class="el-block ${visClasses}" style="${style};display:inline-block;padding:4px 10px">${title}</span>`;
  }
  if (el.type === 'input' || el.type === 'textarea') {
    const field =
      el.type === 'textarea'
        ? `<textarea rows="3" placeholder="${escapeHtml(el.content.placeholder || title)}" style="width:100%"></textarea>`
        : `<input type="text" placeholder="${escapeHtml(el.content.placeholder || title)}" style="width:100%" />`;
    return `<div id="el-${safeId}" class="el-block ${visClasses}" style="${style}"><label style="display:block;font-weight:600;margin-bottom:6px">${title}</label>${field}</div>`;
  }
  if (el.type === 'checkbox' || el.type === 'radio' || el.type === 'toggle') {
    const typeAttr = el.type === 'radio' ? 'radio' : 'checkbox';
    return `<label id="el-${safeId}" class="el-block ${visClasses}" style="${style};display:flex;align-items:center;gap:8px;cursor:pointer"><input type="${typeAttr}" ${
      el.content.checked ? 'checked' : ''
    } /><span>${title}</span></label>`;
  }
  if (el.type === 'header' || el.type === 'navbar') {
    const links = pages
      .filter((p) => p.showInNav)
      .sort((a, b) => a.order - b.order)
      .map((p) => {
        const safePageId = escapeHtml(p.id);
        const navClick = escapeHtml(`showPage(${JSON.stringify(p.id)});return false;`);
        return `<a href="#${safePageId}" data-nav-page="${safePageId}" onclick="${navClick}" class="nav-link">${escapeHtml(
          p.name
        )}</a>`;
      })
      .join('');
    return `<header id="el-${safeId}" class="el-block el-header ${hoverCls} ${visClasses}" style="${style}"><strong>${title}</strong><nav class="nav-row">${links}</nav><button type="button" class="btn-primary" onclick="${clickCode}">${btn}</button>${childrenHtml}</header>`;
  }
  if (el.type === 'hero') {
    return `<section id="el-${safeId}" class="el-block ${hoverCls} ${visClasses}" style="${style}"><h1 style="margin:0 0 8px">${title}</h1><p class="muted">${sub}</p><div style="margin-top:14px"><button type="button" class="btn-primary" onclick="${clickCode}">${btn}</button></div>${childrenHtml}</section>`;
  }
  if (el.type === 'button' || el.type === 'modal_trigger') {
    return `<div id="el-${safeId}" class="${visClasses}"><button type="button" class="el-block btn-primary ${hoverCls}" style="${style}" onclick="${clickCode}">${btn}</button></div>`;
  }
  if (el.type === 'grid' || el.type === 'pricing') {
    if (childrenHtml) {
      return `<section id="el-${safeId}" class="el-block ${hoverCls} ${visClasses}" style="${style}${safeDisplayCss}">${childrenHtml}</section>`;
    }
    const cols = Math.max(1, Math.min(4, el.layout.gridCols || 3));
    const cards = (el.content.items || ['Item 1', 'Item 2', 'Item 3'])
      .map((item) => {
        const itemClick = escapeHtml(`toast(${JSON.stringify(`Selected ${item}`)})`);
        return `<div class="sub-card"><strong>${escapeHtml(item)}</strong><p class="muted">Synchronized with global design tokens.</p>${
          el.type === 'pricing'
            ? `<button type="button" class="btn-primary" style="margin-top:10px;width:100%" onclick="${itemClick}">${btn}</button>`
            : ''
        }</div>`;
      })
      .join('');
    return `<section id="el-${safeId}" class="el-block ${hoverCls} ${visClasses}" style="${style}"><h3 style="margin:0">${title}</h3><div class="sub-grid" style="grid-template-columns:repeat(${cols},minmax(0,1fr));gap:${el.layout.gap}px">${cards}</div></section>`;
  }
  if (el.type === 'form') {
    return `<section id="el-${safeId}" class="el-block ${hoverCls} ${visClasses}" style="${style}"><h3 style="margin:0">${title}</h3>${
      sub ? `<p class="muted">${sub}</p>` : ''
    }<form onsubmit="event.preventDefault();toast('Form submitted')">${
      childrenHtml || `<input type="email" required placeholder="${escapeHtml(el.content.placeholder || 'name@company.com')}" />`
    }<button type="submit" class="btn-primary">${btn}</button></form></section>`;
  }
  if (el.type === 'search_bar') {
    return `<section id="el-${safeId}" class="el-block ${visClasses}" style="${style}"><input type="search" oninput="filterAppTables(this.value)" placeholder="${escapeHtml(
      el.content.placeholder || 'Search records...'
    )}" style="width:100%" /></section>`;
  }
  if (el.type === 'table') {
    const rows = (el.content.items || [])
      .map((line) => line.split('|').map((s) => s.trim()))
      .map(
        (cols) =>
          `<tr><td>${escapeHtml(cols[0] || '')}</td><td>${escapeHtml(cols[1] || '')}</td><td>${escapeHtml(
            cols[2] || ''
          )}</td><td style="text-align:right;font-variant-numeric:tabular-nums">${escapeHtml(cols[3] || '')}</td></tr>`
      )
      .join('');
    return `<section id="el-${safeId}" class="el-block ${hoverCls} ${visClasses}" style="${style}"><h3 style="margin:0">${title}</h3><table data-filterable="true"><thead><tr><th>Item</th><th>Owner</th><th>Status</th><th style="text-align:right">Value</th></tr></thead><tbody>${rows}</tbody></table></section>`;
  }
  if (el.type === 'chart') {
    const bars = (el.content.items || ['Mon:48', 'Tue:72', 'Wed:61', 'Thu:88', 'Fri:94'])
      .map((raw) => {
        const [lbl, val] = raw.split(':');
        const pct = Math.min(100, Math.max(12, Number(val) || 50));
        return `<div class="chart-col"><div class="chart-fill" style="height:${pct}%"></div><small class="muted">${escapeHtml(
          lbl
        )}</small></div>`;
      })
      .join('');
    return `<section id="el-${safeId}" class="el-block ${hoverCls} ${visClasses}" style="${style}"><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">${title}</h3><span style="color:var(--color-accent);font-weight:700">${sub}</span></div><div class="chart-bars">${bars}</div></section>`;
  }
  if (el.type === 'tabs') {
    const tabs = (el.content.items || ['Overview', 'Metrics', 'Activity'])
      .map(
        (t, idx) =>
          `<button type="button" class="tab-btn ${idx === 0 ? 'is-active' : ''}" data-tab-idx="${idx}" onclick="switchAppTab(this)">${escapeHtml(
            t
          )}</button>`
      )
      .join('');
    return `<section id="el-${safeId}" class="el-block ${visClasses}" data-tab-group="true" style="${style}"><div class="tab-strip">${tabs}</div><p class="muted" data-tab-panel="true">${
      body || 'Select a tab to inspect content.'
    }</p></section>`;
  }
  if (el.type === 'dropdown' || el.type === 'select_input') {
    const opts = (el.content.items || ['Option A', 'Option B'])
      .map((o) => `<option value="${escapeHtml(o)}">${escapeHtml(o)}</option>`)
      .join('');
    return `<section id="el-${safeId}" class="el-block ${visClasses}" style="${style}"><label style="display:block;font-weight:600;margin-bottom:6px">${title}</label><select onchange="toast('Selected ' + this.value)">${opts}</select></section>`;
  }
  if (el.type === 'image') {
    const safeImgUrl = sanitizeSafeImageUrl(el.content.imageUrl);
    return safeImgUrl
      ? `<figure id="el-${safeId}" class="el-block ${visClasses}" style="${style};margin:0"><img src="${escapeHtml(
          safeImgUrl
        )}" alt="${title}" style="width:100%;max-height:320px;object-fit:${escapeHtml(sanitizeCssValue(el.appearance.objectFit))};border-radius:calc(${
          el.appearance.borderRadius
        }px * 0.7)" /></figure>`
      : `<section id="el-${safeId}" class="el-block ${visClasses}" style="${style}"><strong>${title}</strong><p class="muted">${sub}</p></section>`;
  }
  return `<section id="el-${safeId}" class="el-block ${hoverCls} ${visClasses}" style="${style}${safeDisplayCss}"><h3 style="margin:0">${title}</h3>${
    sub ? `<div class="metric">${sub}</div>` : ''
  }${body ? `<p class="muted">${body}</p>` : ''}${childrenHtml}</section>`;
}

export function generateProductionHtml(project: ProjectState): string {
  const stylesCss = generateStylesheetCss(project);
  const appJs = generateAppJs(project);
  const homePageId = project.pages.find((p) => p.isHome)?.id || project.pages[0]?.id;
  const pagesHtml = project.pages
    .slice()
    .sort((a, b) => a.order - b.order)
    .map(
      (page) => `    <div id="view-${escapeHtml(page.id)}" class="page-view${page.id === homePageId ? ' is-active' : ''}">
      ${getRootPageElements(page)
        .map((el) => renderElementToHtml(el, page.elements, project.pages))
        .filter(Boolean)
        .join('\n      ')}
    </div>`
    )
    .join('\n');

  const safeStylesCss = stylesCss.replace(/<\/style/gi, '<\\/style');
  const safeAppJs = appJs.replace(/<\/script/gi, '<\\/script');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(project.metadata.name)}</title>
  <style>
${safeStylesCss}
  </style>
</head>
<body>
  <main class="app-shell">
${pagesHtml}
  </main>
  <div id="app-toast" class="studio-toast"></div>
  <div id="app-modal" class="studio-modal-backdrop" onclick="if(event.target===this)closeAppModal()">
    <div class="studio-modal-card">
      <h3 id="app-modal-title" style="margin:0 0 8px"></h3>
      <p id="app-modal-body" class="muted"></p>
      <div style="margin-top:16px;text-align:right">
        <button type="button" class="btn-primary" onclick="closeAppModal()">Close</button>
      </div>
    </div>
  </div>
  <script>
${safeAppJs}
  </script>
</body>
</html>`;
}

function serializeReactTreeElements(elements: CanvasElement[]): unknown[] {
  const idSet = new Set(elements.map((e) => e.id));
  const mapNode = (e: CanvasElement): Record<string, unknown> => ({
    id: e.id,
    type: e.type,
    name: e.name,
    title: e.content.title,
    subtitle: e.content.subtitle,
    body: e.content.body,
    buttonText: e.content.buttonText,
    placeholder: e.content.placeholder,
    items: e.content.items,
    imageUrl: sanitizeSafeImageUrl(e.content.imageUrl) || undefined,
    display: e.layout.display,
    flexDirection: e.layout.flexDirection,
    stackMode: e.layout.stackMode,
    gridCols: e.layout.gridCols,
    gap: e.layout.gap,
    padding: e.layout.padding,
    background: e.appearance.background,
    textColor: e.appearance.textColor,
    borderColor: e.appearance.borderColor,
    borderWidth: e.appearance.borderWidth,
    borderRadius: e.appearance.borderRadius,
    fontSize: e.appearance.fontSize,
    fontWeight: e.appearance.fontWeight,
    interactionAction: e.advanced.interactionAction,
    targetPageId: e.advanced.targetPageId,
    targetElementId: e.advanced.targetElementId,
    externalUrl: sanitizeSafeHttpUrl(e.advanced.externalUrl) || undefined,
    toastMessage: e.advanced.toastMessage,
    children: elements
      .filter((c) => c.visible && c.parentId === e.id)
      .sort((a, b) => a.zIndex - b.zIndex || a.frame.y - b.frame.y || a.frame.x - b.frame.x)
      .map(mapNode),
  });

  return elements
    .filter((e) => e.visible && (!e.parentId || !idSet.has(e.parentId)))
    .sort((a, b) => a.frame.y - b.frame.y || a.frame.x - b.frame.x || a.zIndex - b.zIndex)
    .map(mapNode);
}

export function generateProductionReactJsx(project: ProjectState): string {
  const ds = project.designSystem;
  const firstPageId = project.pages.find((p) => p.isHome)?.id || project.pages[0]?.id || 'page_home';
  const serializedPages = project.pages
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      showInNav: p.showInNav,
      elements: serializeReactTreeElements(p.elements),
    }));

  return `import React, { useState } from 'react';

const DESIGN_TOKENS = ${JSON.stringify(
    {
      primaryColor: ds.primaryColor,
      secondaryColor: ds.secondaryColor,
      accentColor: ds.accentColor,
      backgroundColor: ds.backgroundColor,
      surfaceColor: ds.surfaceColor,
      textColor: ds.textColor,
      radius: ds.radius,
      fontFamily: ds.fontFamily,
      themeMode: ds.themeMode,
      spacingUnit: ds.spacingUnit,
    },
    null,
    2
  )};

const PAGES = ${JSON.stringify(serializedPages, null, 2)};

export default function App() {
  const [activePageId, setActivePageId] = useState(${JSON.stringify(firstPageId)});
  const [searchQuery, setSearchQuery] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [modalData, setModalData] = useState(null);
  const [hiddenIds, setHiddenIds] = useState({});

  const activePage = PAGES.find((p) => p.id === activePageId) || PAGES[0];
  const isDark = DESIGN_TOKENS.themeMode === 'dark';

  const triggerAction = (el) => {
    if (el.interactionAction === 'navigate' && el.targetPageId) {
      setActivePageId(el.targetPageId);
      return;
    }
    if (el.interactionAction === 'open_modal') {
      setModalData({ title: el.title || el.name, body: el.body || 'Interactive modal state.' });
      return;
    }
    if (el.interactionAction === 'close_modal') {
      setModalData(null);
      return;
    }
    if (el.interactionAction === 'toggle_visibility' && el.targetElementId) {
      setHiddenIds((prev) => ({ ...prev, [el.targetElementId]: !prev[el.targetElementId] }));
      return;
    }
    if (el.interactionAction === 'external_url' && el.externalUrl) {
      try {
        const u = new URL(el.externalUrl);
        if (u.protocol === 'https:' || u.protocol === 'http:') {
          window.location.href = u.toString();
        }
      } catch {
        // Ignore invalid URL
      }
      return;
    }
    const msg = el.toastMessage || (el.name + ' triggered');
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2200);
  };

  const renderNode = (el) => {
    if (hiddenIds[el.id]) return null;
    const childNodes = Array.isArray(el.children) && el.children.length > 0 ? el.children.map(renderNode) : null;
    const layoutStyle =
      el.stackMode === 'grid' || el.display === 'grid'
        ? { display: 'grid', gridTemplateColumns: \`repeat(\${Math.max(1, el.gridCols || 2)}, minmax(0, 1fr))\`, gap: el.gap || 12 }
        : el.stackMode === 'h_stack'
        ? { display: 'flex', flexDirection: 'row', flexWrap: 'wrap', gap: el.gap || 12 }
        : el.stackMode === 'v_stack'
        ? { display: 'flex', flexDirection: 'column', gap: el.gap || 12 }
        : {};
    const boxStyle = {
      background: el.background,
      color: el.textColor,
      border: el.borderWidth + 'px solid ' + el.borderColor,
      borderRadius: el.borderRadius,
      padding: el.padding,
      ...layoutStyle,
    };

    if (el.type === 'header' || el.type === 'navbar') {
      return (
        <header key={el.id} style={{ ...boxStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <strong>{el.title}</strong>
          <nav style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            {PAGES.filter((p) => p.showInNav).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setActivePageId(p.id)}
                style={{
                  border: 'none',
                  padding: '6px 12px',
                  borderRadius: DESIGN_TOKENS.radius * 0.7,
                  cursor: 'pointer',
                  backgroundColor: activePage.id === p.id ? DESIGN_TOKENS.primaryColor : 'transparent',
                  color: activePage.id === p.id ? '#FFFFFF' : el.textColor,
                  fontWeight: 600,
                }}
              >
                {p.name}
              </button>
            ))}
          </nav>
          <button
            type="button"
            onClick={() => triggerAction(el)}
            style={{ border: 'none', padding: '8px 16px', borderRadius: DESIGN_TOKENS.radius, background: DESIGN_TOKENS.primaryColor, color: '#fff', fontWeight: 600, cursor: 'pointer' }}
          >
            {el.buttonText || 'Continue'}
          </button>
          {childNodes}
        </header>
      );
    }

    if (el.type === 'search_bar') {
      return (
        <section key={el.id} style={boxStyle}>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={el.placeholder || 'Search...'}
            style={{ width: '100%', padding: '8px 12px', borderRadius: DESIGN_TOKENS.radius * 0.7, border: '1px solid #CBD5E1' }}
          />
        </section>
      );
    }

    if ((el.type === 'grid' || el.type === 'pricing') && !childNodes) {
      return (
        <section key={el.id} style={boxStyle}>
          <h3 style={{ margin: '0 0 12px' }}>{el.title}</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: el.gap || 14 }}>
            {(el.items || []).map((item, idx) => (
              <div key={idx} style={{ padding: 14, borderRadius: DESIGN_TOKENS.radius * 0.8, border: '1px solid ' + el.borderColor }}>
                <strong>{item}</strong>
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (el.type === 'table') {
      const q = searchQuery.trim().toLowerCase();
      const rows = (el.items || []).filter((line) => !q || line.toLowerCase().includes(q));
      return (
        <section key={el.id} style={boxStyle}>
          <h3 style={{ margin: '0 0 10px' }}>{el.title}</h3>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <tbody>
              {rows.map((line, i) => (
                <tr key={i}>
                  {line.split('|').map((col, c) => (
                    <td key={c} style={{ padding: '8px 6px', borderBottom: '1px solid ' + el.borderColor }}>{col.trim()}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      );
    }

    if (el.type === 'button' || el.type === 'modal_trigger') {
      return (
        <div key={el.id}>
          <button
            type="button"
            onClick={() => triggerAction(el)}
            style={{ ...boxStyle, cursor: 'pointer', fontWeight: 600 }}
          >
            {el.buttonText || el.title}
          </button>
        </div>
      );
    }

    return (
      <section key={el.id} style={boxStyle}>
        <h3 style={{ margin: 0 }}>{el.title}</h3>
        {el.subtitle && <div style={{ fontSize: 22, fontWeight: 700, marginTop: 6 }}>{el.subtitle}</div>}
        {el.body && <p style={{ opacity: 0.78, marginTop: 8 }}>{el.body}</p>}
        {el.buttonText && el.type === 'hero' && (
          <button
            type="button"
            onClick={() => triggerAction(el)}
            style={{ marginTop: 12, border: 'none', padding: '10px 18px', borderRadius: DESIGN_TOKENS.radius, background: DESIGN_TOKENS.primaryColor, color: '#fff', fontWeight: 600, cursor: 'pointer' }}
          >
            {el.buttonText}
          </button>
        )}
        {childNodes}
      </section>
    );
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        padding: 24,
        fontFamily: DESIGN_TOKENS.fontFamily + ', system-ui, sans-serif',
        backgroundColor: DESIGN_TOKENS.backgroundColor || (isDark ? '#0B1120' : '#F8FAFC'),
        color: DESIGN_TOKENS.textColor || (isDark ? '#F1F5F9' : '#0F172A'),
      }}
    >
      <div style={{ maxWidth: 1120, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
        {activePage.elements.map(renderNode)}
      </div>

      {toastMsg && (
        <div style={{ position: 'fixed', bottom: 20, right: 20, background: '#0F172A', color: '#fff', padding: '10px 16px', borderRadius: 10, fontSize: 13 }}>
          {toastMsg}
        </div>
      )}

      {modalData && (
        <div onClick={() => setModalData(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420, width: '100%', background: '#fff', color: '#0F172A', padding: 20, borderRadius: DESIGN_TOKENS.radius }}>
            <h3 style={{ margin: '0 0 8px' }}>{modalData.title}</h3>
            <p style={{ margin: 0, opacity: 0.8 }}>{modalData.body}</p>
            <button type="button" onClick={() => setModalData(null)} style={{ marginTop: 16, padding: '8px 16px', borderRadius: 8, background: DESIGN_TOKENS.primaryColor, color: '#fff', border: 'none', cursor: 'pointer' }}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}`;
}

export function generateProductionReact(project: ProjectState): string {
  const ds = project.designSystem;
  const pageNames = project.pages.map((p) => ({ id: p.id, name: p.name }));
  const firstPageId = project.pages.find((p) => p.isHome)?.id || pageNames[0]?.id || 'page_home';
  const serializedPages = project.pages
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      showInNav: p.showInNav,
      elements: serializeReactTreeElements(p.elements),
    }));

  return `import React, { useState } from 'react';

interface GeneratedElement {
  id: string;
  type: string;
  name: string;
  title: string;
  subtitle?: string;
  body?: string;
  buttonText?: string;
  items?: string[];
  stackMode?: string;
  display?: string;
  gridCols?: number;
  background: string;
  textColor: string;
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
  padding: number;
  gap: number;
  interactionAction: string;
  targetPageId?: string;
  targetElementId?: string;
  externalUrl?: string;
  toastMessage?: string;
  children?: GeneratedElement[];
}

interface GeneratedPage {
  id: string;
  name: string;
  slug: string;
  showInNav: boolean;
  elements: GeneratedElement[];
}

const DESIGN_TOKENS = ${JSON.stringify(
    {
      primaryColor: ds.primaryColor,
      secondaryColor: ds.secondaryColor,
      accentColor: ds.accentColor,
      backgroundColor: ds.backgroundColor,
      surfaceColor: ds.surfaceColor,
      textColor: ds.textColor,
      radius: ds.radius,
      fontFamily: ds.fontFamily,
      themeMode: ds.themeMode,
    },
    null,
    2
  )};

const PAGES: GeneratedPage[] = ${JSON.stringify(serializedPages, null, 2)};

export default function ApprovedWebApp() {
  const [activePageId, setActivePageId] = useState<string>(${JSON.stringify(firstPageId)});
  const [toastMsg, setToastMsg] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [hiddenIds, setHiddenIds] = useState<Record<string, boolean>>({});
  const activePage = PAGES.find((p) => p.id === activePageId) || PAGES[0];
  const isDark = DESIGN_TOKENS.themeMode === 'dark';

  const handleAction = (el: GeneratedElement) => {
    if (el.interactionAction === 'navigate' && el.targetPageId) {
      setActivePageId(el.targetPageId);
      return;
    }
    if (el.interactionAction === 'toggle_visibility' && el.targetElementId) {
      setHiddenIds((prev) => ({ ...prev, [el.targetElementId!]: !prev[el.targetElementId!] }));
      return;
    }
    if (el.interactionAction === 'external_url' && el.externalUrl) {
      try {
        const u = new URL(el.externalUrl);
        if (u.protocol === 'https:' || u.protocol === 'http:') {
          window.location.href = u.toString();
        }
      } catch {
        // Ignore invalid URL
      }
      return;
    }
    const msg = el.toastMessage || \`\${el.name} activated\`;
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2000);
  };

  const renderElement = (el: GeneratedElement): React.ReactNode => {
    if (hiddenIds[el.id]) return null;
    const childNodes = el.children && el.children.length > 0 ? el.children.map(renderElement) : null;
    if (el.type === 'search_bar') {
      return (
        <div
          key={el.id}
          style={{
            padding: 12,
            borderRadius: el.borderRadius,
            border: \`\${el.borderWidth}px solid \${el.borderColor}\`,
            background: el.background,
          }}
        >
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter items or records..."
            style={{ width: '100%', border: 'none', outline: 'none', background: 'transparent', color: el.textColor }}
          />
        </div>
      );
    }
    const layoutStyle: React.CSSProperties =
      el.stackMode === 'grid' || el.display === 'grid'
        ? { display: 'grid', gridTemplateColumns: \`repeat(\${Math.max(1, el.gridCols || 2)}, minmax(0, 1fr))\`, gap: el.gap || 12 }
        : el.stackMode === 'h_stack'
        ? { display: 'flex', flexDirection: 'row', flexWrap: 'wrap', gap: el.gap || 12 }
        : el.stackMode === 'v_stack'
        ? { display: 'flex', flexDirection: 'column', gap: el.gap || 12 }
        : {};
    return (
      <section
        key={el.id}
        style={{
          padding: el.padding,
          borderRadius: el.borderRadius,
          border: \`\${el.borderWidth}px solid \${el.borderColor}\`,
          background: el.background,
          color: el.textColor,
          ...layoutStyle,
        }}
      >
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{el.title}</h2>
        {el.subtitle && <p style={{ margin: '6px 0 0', fontSize: 15, opacity: 0.85 }}>{el.subtitle}</p>}
        {el.body && <p style={{ margin: '8px 0 0', fontSize: 13, opacity: 0.75 }}>{el.body}</p>}
        {el.items && el.items.length > 0 && !childNodes && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: el.gap || 12,
              marginTop: 12,
            }}
          >
            {el.items
              .filter((it) => !searchQuery.trim() || it.toLowerCase().includes(searchQuery.toLowerCase()))
              .map((item, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: 12,
                    borderRadius: Math.max(4, el.borderRadius * 0.7),
                    border: \`1px solid \${el.borderColor}\`,
                  }}
                >
                  {item}
                </div>
              ))}
          </div>
        )}
        {el.buttonText && (
          <button
            type="button"
            onClick={() => handleAction(el)}
            style={{
              marginTop: 12,
              padding: '8px 16px',
              borderRadius: DESIGN_TOKENS.radius,
              border: 'none',
              backgroundColor: DESIGN_TOKENS.primaryColor,
              color: '#FFFFFF',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {el.buttonText}
          </button>
        )}
        {childNodes}
      </section>
    );
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        padding: 24,
        fontFamily: \`"\${DESIGN_TOKENS.fontFamily}", system-ui, sans-serif\`,
        backgroundColor: DESIGN_TOKENS.backgroundColor || (isDark ? '#0B1120' : '#F8FAFC'),
        color: DESIGN_TOKENS.textColor || (isDark ? '#F1F5F9' : '#0F172A'),
      }}
    >
      <div style={{ maxWidth: 1120, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            padding: 16,
            borderRadius: DESIGN_TOKENS.radius,
            border: isDark ? '1px solid #24314D' : '1px solid #E2E8F0',
            backgroundColor: isDark ? '#131C31' : '#FFFFFF',
          }}
        >
          <strong style={{ fontSize: 16 }}>{${JSON.stringify(project.metadata.name)}}</strong>
          <nav style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {PAGES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setActivePageId(p.id)}
                style={{
                  padding: '6px 12px',
                  fontSize: 13,
                  fontWeight: 600,
                  borderRadius: Math.max(6, DESIGN_TOKENS.radius * 0.7),
                  border: 'none',
                  cursor: 'pointer',
                  backgroundColor: activePage.id === p.id ? DESIGN_TOKENS.primaryColor : 'transparent',
                  color: activePage.id === p.id ? '#FFFFFF' : isDark ? '#CBD5E1' : '#475569',
                }}
              >
                {p.name}
              </button>
            ))}
          </nav>
        </header>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {activePage.elements
            .filter((el) => el.type !== 'header' && el.type !== 'navbar')
            .map(renderElement)}
        </div>
      </div>

      {toastMsg && (
        <div
          style={{
            position: 'fixed',
            bottom: 20,
            right: 20,
            background: '#0F172A',
            color: '#FFFFFF',
            padding: '10px 16px',
            borderRadius: 10,
            fontSize: 13,
          }}
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}`;
}

export function generateRunnableCodeProjectFiles(
  project: ProjectState,
  target: 'html' | 'react'
): Record<string, CodeFileEntry> {
  if (target === 'html') {
    const tokensCss = generateCssTokens(project);
    const stylesCss = generateStylesheetCss(project);
    const appJs = generateAppJs(project);
    const homePageId = project.pages.find((p) => p.isHome)?.id || project.pages[0]?.id;
    const bodyPages = project.pages
      .slice()
      .sort((a, b) => a.order - b.order)
      .map(
        (page) => `    <div id="view-${escapeHtml(page.id)}" class="page-view${page.id === homePageId ? ' is-active' : ''}">
      ${getRootPageElements(page)
        .map((el) => renderElementToHtml(el, page.elements, project.pages))
        .filter(Boolean)
        .join('\n      ')}
    </div>`
      )
      .join('\n');

    const indexHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(project.metadata.name)}</title>
  <link rel="stylesheet" href="tokens.css" />
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <main class="app-shell">
${bodyPages}
  </main>
  <div id="app-toast" class="studio-toast"></div>
  <div id="app-modal" class="studio-modal-backdrop" onclick="if(event.target===this)closeAppModal()">
    <div class="studio-modal-card">
      <h3 id="app-modal-title" style="margin:0 0 8px"></h3>
      <p id="app-modal-body" class="muted"></p>
      <div style="margin-top:16px;text-align:right">
        <button type="button" class="btn-primary" onclick="closeAppModal()">Close</button>
      </div>
    </div>
  </div>
  <script src="app.js"></script>
</body>
</html>`;

    return {
      'index.html': { path: 'index.html', content: indexHtml, size: indexHtml.length, language: 'html' },
      'tokens.css': { path: 'tokens.css', content: tokensCss, size: tokensCss.length, language: 'css' },
      'styles.css': { path: 'styles.css', content: stylesCss, size: stylesCss.length, language: 'css' },
      'app.js': { path: 'app.js', content: appJs, size: appJs.length, language: 'javascript' },
    };
  }

  const pkgJson = JSON.stringify(
    {
      name: project.metadata.name.toLowerCase().replace(/[^a-z0-9-]+/g, '-') || 'generated-web-app',
      version: '1.0.0',
      private: true,
      type: 'module',
      dependencies: {
        react: '^19.0.1',
        'react-dom': '^19.0.1',
      },
    },
    null,
    2
  );
  const tokensCss = generateCssTokens(project);
  const appTsx = generateProductionReact(project);
  const mainTsx = `import React from 'react';
import { createRoot } from 'react-dom/client';
import ApprovedWebApp from './App';
import './tokens.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(<ApprovedWebApp />);
}`;
  const indexHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(project.metadata.name)}</title>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/src/main.tsx"></script>
</body>
</html>`;

  return {
    'package.json': { path: 'package.json', content: pkgJson, size: pkgJson.length, language: 'json' },
    'index.html': { path: 'index.html', content: indexHtml, size: indexHtml.length, language: 'html' },
    'src/tokens.css': { path: 'src/tokens.css', content: tokensCss, size: tokensCss.length, language: 'css' },
    'src/App.tsx': { path: 'src/App.tsx', content: appTsx, size: appTsx.length, language: 'tsx' },
    'src/main.tsx': { path: 'src/main.tsx', content: mainTsx, size: mainTsx.length, language: 'tsx' },
  };
}

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
