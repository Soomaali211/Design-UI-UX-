import {
  AiOperation,
  BreakpointMode,
  CanvasElement,
  DesignColorTokenKey,
  DesignSystemConfig,
  ElementType,
  ProjectState,
  ReusableComponent,
  SavedProjectSummary,
  SitemapPage,
} from '../types/studio';
import {
  buildSectionBlockElements,
  buildWireframeTemplateElements,
  createDefaultDesignTokens,
  createDefaultProject,
  createElementFromType,
  DESIGN_SYSTEM_PRESETS,
  uid,
} from './defaults';
import {
  canNestElement,
  getChildElements,
  getSubtreeIds,
  resolveDesignColorToken,
} from './layoutRules';

export const PROJECTS_INDEX_KEY = 'forma_studio_projects_index_v2';
export const PROJECT_DATA_PREFIX = 'forma_studio_project_v2_';
export const ACTIVE_PROJECT_KEY = 'forma_studio_active_project_v2';

const COLOR_TOKEN_KEYS: DesignColorTokenKey[] = [
  'primaryColor',
  'secondaryColor',
  'accentColor',
  'backgroundColor',
  'surfaceColor',
  'textColor',
  'mutedColor',
  'borderColor',
  'successColor',
  'warningColor',
  'errorColor',
];

export interface HistoryState {
  past: ProjectState[];
  present: ProjectState;
  future: ProjectState[];
  selectedIds: string[];
  clipboard: CanvasElement[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function defaultResponsiveSettings(): SitemapPage['responsiveSettings'] {
  return {
    mobile: { stackVertical: true, padding: 16 },
    tablet: { stackVertical: false, padding: 24 },
    desktop: { maxWidth: 1120, padding: 32 },
  };
}

/**
 * Pure, non-destructive normalization of a raw project record into a clean
 * visual UI design ProjectState. Never mutates its input and never deletes storage.
 */
export function normalizeVisualProject(raw: unknown): ProjectState {
  const fallback = createDefaultProject();
  if (!isRecord(raw)) return fallback;

  const cloned = deepClone(raw) as Record<string, unknown>;
  const rawMeta = isRecord(cloned.metadata) ? cloned.metadata : {};
  const rawAppType = rawMeta.applicationType;
  const wasGis = rawAppType === 'gis' || isRecord(cloned.gis);
  const wasCode = rawAppType === 'code' || isRecord(cloned.codeProject);

  // Strip retired non-UI top-level payloads from the normalized copy only.
  delete cloned.gis;
  delete cloned.codeProject;

  const rawDs = isRecord(cloned.designSystem) ? (cloned.designSystem as Partial<DesignSystemConfig>) : {};
  const themeMode: 'light' | 'dark' = rawDs.themeMode === 'dark' ? 'dark' : 'light';
  const designSystem = createDefaultDesignTokens(themeMode, {
    ...rawDs,
    themeMode,
    visualStyles: Array.isArray(rawDs.visualStyles) && rawDs.visualStyles.length > 0
      ? rawDs.visualStyles
      : themeMode === 'dark'
      ? ['minimalism', 'dark_ui']
      : ['minimalism'],
    savedColors: Array.isArray(rawDs.savedColors) ? rawDs.savedColors : createDefaultDesignTokens(themeMode).savedColors,
    recentColors: Array.isArray(rawDs.recentColors) ? rawDs.recentColors : [],
  });

  const metadata: ProjectState['metadata'] = {
    ...fallback.metadata,
    ...(rawMeta as Partial<ProjectState['metadata']>),
    id: typeof rawMeta.id === 'string' && rawMeta.id.trim() ? rawMeta.id : fallback.metadata.id,
    name: typeof rawMeta.name === 'string' && rawMeta.name.trim() ? rawMeta.name : 'Untitled Project',
    description: typeof rawMeta.description === 'string' ? rawMeta.description : '',
    category: typeof rawMeta.category === 'string' && rawMeta.category.trim()
      ? rawMeta.category
      : wasGis
      ? 'GIS & Map Interface UI'
      : 'UI Design Project',
    applicationType: 'standard',
    userRoles: Array.isArray(rawMeta.userRoles) ? (rawMeta.userRoles as string[]) : ['User'],
    objectives: Array.isArray(rawMeta.objectives) ? (rawMeta.objectives as string[]) : [],
    requiredFeatures: Array.isArray(rawMeta.requiredFeatures) ? (rawMeta.requiredFeatures as string[]) : [],
    requiredPages: Array.isArray(rawMeta.requiredPages) ? (rawMeta.requiredPages as string[]) : [],
    strategy:
      rawMeta.strategy === 'desktop-first' || rawMeta.strategy === 'mobile-first' || rawMeta.strategy === 'responsive'
        ? rawMeta.strategy
        : 'responsive',
    updatedAt: typeof rawMeta.updatedAt === 'string' ? rawMeta.updatedAt : new Date().toISOString(),
  };

  const rawPages = Array.isArray(cloned.pages) ? cloned.pages : [];
  let pages: SitemapPage[] = rawPages
    .filter((p): p is Record<string, unknown> => isRecord(p) && typeof p.id === 'string')
    .map((p, idx) => {
      const name = typeof p.name === 'string' && p.name.trim() ? p.name : `Page ${idx + 1}`;
      const rawEls = Array.isArray(p.elements) ? (p.elements as CanvasElement[]) : [];
      const rawPos = isRecord(p.sitemapPos) ? p.sitemapPos : {};
      const rawResp = isRecord(p.responsiveSettings)
        ? (p.responsiveSettings as Partial<SitemapPage['responsiveSettings']>)
        : {};
      return {
        id: p.id as string,
        name,
        slug: typeof p.slug === 'string' && p.slug.trim() ? p.slug : idx === 0 ? '/' : '/' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        parentId: typeof p.parentId === 'string' ? p.parentId : null,
        order: typeof p.order === 'number' && Number.isFinite(p.order) ? p.order : idx,
        isHome: typeof p.isHome === 'boolean' ? p.isHome : undefined,
        showInNav: typeof p.showInNav === 'boolean' ? p.showInNav : true,
        description: typeof p.description === 'string' ? p.description : '',
        wireframeTemplate: typeof p.wireframeTemplate === 'string' ? p.wireframeTemplate : 'blank',
        backgroundColor: typeof p.backgroundColor === 'string' ? p.backgroundColor : undefined,
        linksTo: Array.isArray(p.linksTo) ? (p.linksTo as string[]) : [],
        flowEdges: Array.isArray(p.flowEdges) ? (p.flowEdges as SitemapPage['flowEdges']) : [],
        sitemapPos: {
          x: typeof rawPos.x === 'number' ? rawPos.x : 80 + (idx % 3) * 240,
          y: typeof rawPos.y === 'number' ? rawPos.y : idx === 0 ? 48 : 240 + Math.floor(idx / 3) * 150,
        },
        responsiveSettings: {
          mobile: rawResp.mobile || defaultResponsiveSettings().mobile,
          tablet: rawResp.tablet || defaultResponsiveSettings().tablet,
          desktop: rawResp.desktop || defaultResponsiveSettings().desktop,
        },
        elements: rawEls,
        comments: Array.isArray(p.comments) ? (p.comments as SitemapPage['comments']) : [],
      };
    });

  if (pages.length === 0) {
    pages = [
      {
        id: uid('page'),
        name: 'Home',
        slug: '/',
        parentId: null,
        order: 0,
        isHome: true,
        showInNav: true,
        description: 'Primary screen',
        wireframeTemplate: wasGis ? 'gis_map_ui' : wasCode ? 'saas_landing' : 'blank',
        linksTo: [],
        flowEdges: [],
        sitemapPos: { x: 120, y: 60 },
        responsiveSettings: defaultResponsiveSettings(),
        elements: [],
        comments: [],
      },
    ];
  }

  // Only populate starter UI blocks for legacy GIS/code records that had an empty first screen;
  // intentional blank UI canvases remain untouched.
  if ((wasGis || wasCode) && pages[0].elements.length === 0) {
    const starterTpl = wasGis ? 'gis_map_ui' : 'saas_landing';
    pages[0] = {
      ...pages[0],
      wireframeTemplate: starterTpl,
      elements: buildWireframeTemplateElements(starterTpl, designSystem),
    };
  }

  if (!pages.some((p) => p.isHome)) {
    pages[0] = { ...pages[0], isHome: true };
  }

  const pageIds = new Set(pages.map((p) => p.id));
  pages = pages.map((p) => ({
    ...p,
    parentId: p.parentId && pageIds.has(p.parentId) && p.parentId !== p.id ? p.parentId : null,
    linksTo: p.linksTo.filter((id) => pageIds.has(id) && id !== p.id),
    flowEdges: (p.flowEdges || []).filter((edge) => pageIds.has(edge.toPageId) && edge.toPageId !== p.id),
  }));

  const rawActiveId = typeof cloned.activePageId === 'string' ? cloned.activePageId : '';
  const activePageId = pageIds.has(rawActiveId) ? rawActiveId : pages[0].id;

  const rawApproval = isRecord(cloned.approval) ? cloned.approval : {};
  const rawChecklist = isRecord(rawApproval.checklist) ? rawApproval.checklist : {};

  return {
    version: typeof cloned.version === 'number' ? cloned.version : 2,
    metadata,
    designSystem,
    pages,
    activePageId,
    reusableComponents: Array.isArray(cloned.reusableComponents)
      ? (cloned.reusableComponents as ReusableComponent[])
      : [],
    approval: {
      status: rawApproval.status === 'approved' ? 'approved' : 'draft',
      approvedBy: typeof rawApproval.approvedBy === 'string' ? rawApproval.approvedBy : '',
      approvedAt: typeof rawApproval.approvedAt === 'string' ? rawApproval.approvedAt : null,
      notes: typeof rawApproval.notes === 'string' ? rawApproval.notes : '',
      checklist: {
        planReviewed: Boolean(rawChecklist.planReviewed),
        sitemapVerified: Boolean(rawChecklist.sitemapVerified),
        responsiveChecked: Boolean(rawChecklist.responsiveChecked),
        prototypeTested: Boolean(rawChecklist.prototypeTested),
      },
    },
  };
}

export function loadInitialProject(): ProjectState {
  try {
    const activeId = localStorage.getItem(ACTIVE_PROJECT_KEY);
    if (activeId) {
      const raw = localStorage.getItem(PROJECT_DATA_PREFIX + activeId);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (
          isRecord(parsed) &&
          isRecord(parsed.metadata) &&
          isRecord(parsed.designSystem) &&
          Array.isArray(parsed.pages) &&
          parsed.pages.length > 0
        ) {
          return normalizeVisualProject(parsed);
        }
      }
    }
  } catch {
    // Fallback cleanly without modifying existing storage records
  }
  const def = createDefaultProject();
  saveProjectToStorage(def);
  return def;
}

export function saveProjectToStorage(project: ProjectState): boolean {
  try {
    const stamped: ProjectState = {
      ...project,
      metadata: {
        ...project.metadata,
        applicationType: 'standard',
        updatedAt: new Date().toISOString(),
      },
    };
    localStorage.setItem(PROJECT_DATA_PREFIX + stamped.metadata.id, JSON.stringify(stamped));
    localStorage.setItem(ACTIVE_PROJECT_KEY, stamped.metadata.id);

    const list = listSavedProjects().filter((p) => p.id !== stamped.metadata.id);
    const summary: SavedProjectSummary = {
      id: stamped.metadata.id,
      name: stamped.metadata.name || 'Untitled Project',
      category: stamped.metadata.category || 'UI Design Project',
      updatedAt: stamped.metadata.updatedAt,
      pageCount: stamped.pages.length,
      approvalStatus: stamped.approval.status,
    };
    localStorage.setItem(PROJECTS_INDEX_KEY, JSON.stringify([summary, ...list]));
    return true;
  } catch {
    // Report failure so another durable storage backend can be used.
    return false;
  }
}

export function listSavedProjects(): SavedProjectSummary[] {
  try {
    const raw = localStorage.getItem(PROJECTS_INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedProjectSummary[]) : [];
  } catch {
    return [];
  }
}

export function loadProjectById(id: string): ProjectState | null {
  try {
    const raw = localStorage.getItem(PROJECT_DATA_PREFIX + id);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (
      isRecord(parsed) &&
      isRecord(parsed.metadata) &&
      isRecord(parsed.designSystem) &&
      Array.isArray(parsed.pages) &&
      parsed.pages.length > 0
    ) {
      localStorage.setItem(ACTIVE_PROJECT_KEY, id);
      return normalizeVisualProject(parsed);
    }
    return null;
  } catch {
    return null;
  }
}

export function deleteSavedProject(id: string): void {
  try {
    localStorage.removeItem(PROJECT_DATA_PREFIX + id);
    const list = listSavedProjects().filter((p) => p.id !== id);
    localStorage.setItem(PROJECTS_INDEX_KEY, JSON.stringify(list));
  } catch {
    // Ignore
  }
}

export function syncNavAcrossPages(pages: SitemapPage[]): SitemapPage[] {
  const navItems = [...pages]
    .sort((a, b) => a.order - b.order)
    .filter((p) => p.showInNav)
    .map((p) => p.name);

  return pages.map((page) => ({
    ...page,
    elements: page.elements.map((el) =>
      el.type === 'header' || el.type === 'navbar' || el.type === 'sidebar'
        ? { ...el, content: { ...el.content, items: navItems } }
        : el
    ),
  }));
}

function syncProjectNav(project: ProjectState): ProjectState {
  return {
    ...project,
    pages: syncNavAcrossPages(project.pages),
  };
}

export type StudioAction =
  | { type: 'LOAD_PROJECT'; project: ProjectState }
  | { type: 'RESET_PROJECT' }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'SELECT_ELEMENTS'; ids: string[]; append?: boolean }
  | { type: 'CLEAR_SELECTION' }
  | { type: 'UPDATE_METADATA'; patch: Partial<ProjectState['metadata']> }
  | { type: 'APPLY_PLAN_TO_SITEMAP' }
  | { type: 'SET_DESIGN_SYSTEM'; baseSystem: DesignSystemConfig['baseSystem'] }
  | { type: 'UPDATE_DESIGN_SYSTEM'; patch: Partial<DesignSystemConfig> }
  | { type: 'RECORD_RECENT_COLOR'; color: string }
  | { type: 'TOGGLE_SAVED_COLOR'; color: string }
  | { type: 'SET_ACTIVE_PAGE'; pageId: string }
  | { type: 'SET_HOME_PAGE'; pageId: string }
  | { type: 'ADD_PAGE'; name?: string; template?: string; parentId?: string | null }
  | { type: 'UPDATE_PAGE'; pageId: string; patch: Partial<SitemapPage> }
  | { type: 'REORDER_PAGE_LIST'; fromIndex: number; toIndex: number }
  | { type: 'DUPLICATE_PAGE'; pageId: string }
  | { type: 'DELETE_PAGE'; pageId: string }
  | { type: 'TOGGLE_PAGE_LINK'; fromPageId: string; toPageId: string }
  | { type: 'UPDATE_PAGE_FLOW_EDGE'; fromPageId: string; toPageId: string; label?: string }
  | { type: 'APPLY_WIREFRAME_TEMPLATE'; pageId: string; templateId: string }
  | { type: 'REORDER_PAGE_ELEMENTS'; pageId: string; fromIndex: number; toIndex: number }
  | { type: 'ADD_ELEMENT'; elementType: ElementType; x?: number; y?: number; parentId?: string | null; overrides?: Partial<CanvasElement> }
  | { type: 'REPARENT_ELEMENT'; elementId: string; newParentId: string | null }
  | { type: 'INSERT_SECTION_BLOCK'; sectionId: string; y?: number }
  | { type: 'COPY_ELEMENTS_TO_PAGE'; targetPageId: string }
  | { type: 'UPDATE_ELEMENTS'; ids: string[]; updater: (el: CanvasElement) => CanvasElement; skipHistory?: boolean }
  | { type: 'UPDATE_ELEMENT_FRAME'; id: string; frame: Partial<CanvasElement['frame']>; skipHistory?: boolean }
  | { type: 'COMMIT_ELEMENT_FRAME_EDIT'; beforeFrames: Array<{ id: string; frame: CanvasElement['frame'] }> }
  | { type: 'COMMIT_PROJECT_SNAPSHOT'; previousProject: ProjectState }
  | { type: 'UPDATE_RESPONSIVE_OVERRIDE'; id: string; breakpoint: Exclude<BreakpointMode, 'desktop'>; patch: Partial<CanvasElement['frame'] & CanvasElement['layout'] & CanvasElement['appearance']> }
  | { type: 'DELETE_SELECTED' }
  | { type: 'DUPLICATE_SELECTED' }
  | { type: 'COPY_SELECTED' }
  | { type: 'PASTE_CLIPBOARD' }
  | { type: 'ALIGN_SELECTED'; alignment: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom' }
  | { type: 'DISTRIBUTE_SELECTED'; axis: 'horizontal' | 'vertical' }
  | { type: 'GROUP_SELECTED' }
  | { type: 'UNGROUP_SELECTED' }
  | { type: 'LAYER_ORDER'; id: string; direction: 'front' | 'back' | 'forward' | 'backward' }
  | { type: 'NUDGE_SELECTED'; dx: number; dy: number }
  | { type: 'ADD_COMMENT'; x: number; y: number; text: string }
  | { type: 'UPDATE_COMMENT'; commentId: string; patch: { text?: string; resolved?: boolean } }
  | { type: 'DELETE_COMMENT'; commentId: string }
  | { type: 'SAVE_REUSABLE_COMPONENT'; elementId: string; name: string; category: string }
  | {
      type: 'UPDATE_REUSABLE_COMPONENT';
      componentId: string;
      patch: {
        name?: string;
        category?: string;
        variant?: string;
        templatePatch?: Partial<Omit<CanvasElement, 'id' | 'zIndex' | 'groupId' | 'parentId'>>;
      };
    }
  | { type: 'DETACH_REUSABLE_INSTANCE'; elementId: string }
  | { type: 'INSERT_REUSABLE_COMPONENT'; componentId: string }
  | { type: 'DELETE_REUSABLE_COMPONENT'; componentId: string }
  | { type: 'UPDATE_APPROVAL'; patch: Partial<ProjectState['approval']> }
  | { type: 'APPLY_AI_OPERATIONS'; operations: AiOperation[] };

function pushHistory(state: HistoryState, nextPresent: ProjectState, selectedIds = state.selectedIds): HistoryState {
  const past = [...state.past.slice(-29), state.present];
  const designChangedAfterApproval =
    state.present.approval.status === 'approved' &&
    nextPresent.approval === state.present.approval;
  const finalPresent = designChangedAfterApproval
    ? {
        ...nextPresent,
        approval: {
          ...nextPresent.approval,
          status: 'draft' as const,
          approvedAt: null,
        },
      }
    : nextPresent;

  return {
    ...state,
    past,
    present: finalPresent,
    future: [],
    selectedIds,
  };
}

function getActivePage(project: ProjectState): SitemapPage {
  return project.pages.find((p) => p.id === project.activePageId) || project.pages[0];
}

function mutateActivePageElements(
  project: ProjectState,
  fn: (elements: CanvasElement[], page: SitemapPage) => CanvasElement[]
): ProjectState {
  return {
    ...project,
    pages: project.pages.map((p) =>
      p.id === project.activePageId ? { ...p, elements: fn(p.elements, p) } : p
    ),
  };
}

function applyDesignSystemTokensToElement(
  el: CanvasElement,
  nextDs: DesignSystemConfig,
  opts: { themeOrStyleChanged: boolean; primaryChanged: boolean; radiusChanged: boolean; shadowChanged: boolean }
): CanvasElement {
  const isDark = nextDs.themeMode === 'dark' || nextDs.visualStyles.includes('dark_ui');
  const resolvedBgToken = resolveDesignColorToken(nextDs, el.appearance.backgroundToken);
  const resolvedTextToken = resolveDesignColorToken(nextDs, el.appearance.textColorToken);
  const resolvedBorderToken = resolveDesignColorToken(nextDs, el.appearance.borderColorToken);

  const background = resolvedBgToken
    ? resolvedBgToken
    : (el.type === 'button' || el.type === 'modal_trigger') && (opts.primaryChanged || opts.themeOrStyleChanged)
    ? nextDs.primaryColor
    : opts.themeOrStyleChanged
    ? el.type === 'hero'
      ? isDark
        ? '#17233D'
        : '#F8FAFC'
      : isDark
      ? '#131C31'
      : '#FFFFFF'
    : el.appearance.background;

  const textColor = resolvedTextToken
    ? resolvedTextToken
    : (el.type === 'button' || el.type === 'modal_trigger') && (opts.primaryChanged || opts.themeOrStyleChanged)
    ? '#FFFFFF'
    : opts.themeOrStyleChanged
    ? isDark
      ? '#F1F5F9'
      : '#0F172A'
    : el.appearance.textColor;

  const borderColor = resolvedBorderToken
    ? resolvedBorderToken
    : opts.themeOrStyleChanged
    ? isDark
      ? '#24314D'
      : '#E2E8F0'
    : el.appearance.borderColor;

  return {
    ...el,
    appearance: {
      ...el.appearance,
      borderRadius: opts.radiusChanged
        ? el.type === 'button'
          ? Math.max(nextDs.radius, 8)
          : nextDs.radius
        : el.appearance.borderRadius,
      shadow: opts.shadowChanged ? nextDs.shadow : el.appearance.shadow,
      background,
      textColor,
      borderColor,
    },
  };
}

function mergeInstanceSection<T extends object>(
  current: T,
  patch: Partial<T> | undefined,
  sectionName: string,
  overridden: ReadonlySet<string>
): T {
  if (!patch) return current;
  const next = { ...current };
  for (const key of Object.keys(patch) as (keyof T)[]) {
    const val = patch[key];
    if (val === undefined) continue;
    const keyStr = String(key);
    if (overridden.has(`${sectionName}.${keyStr}`) || overridden.has(keyStr)) continue;
    next[key] = deepClone(val) as T[keyof T];
  }
  return next;
}

export function studioReducer(state: HistoryState, action: StudioAction): HistoryState {
  const present = state.present;

  switch (action.type) {
    case 'LOAD_PROJECT':
      return {
        past: [],
        present: action.project,
        future: [],
        selectedIds: [],
        clipboard: [],
      };

    case 'RESET_PROJECT': {
      const fresh = createDefaultProject();
      return {
        past: [],
        present: fresh,
        future: [],
        selectedIds: [],
        clipboard: [],
      };
    }

    case 'UNDO': {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      return {
        ...state,
        past: state.past.slice(0, -1),
        present: previous,
        future: [present, ...state.future],
        selectedIds: [],
      };
    }

    case 'REDO': {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      return {
        ...state,
        past: [...state.past, present],
        present: next,
        future: state.future.slice(1),
        selectedIds: [],
      };
    }

    case 'SELECT_ELEMENTS': {
      if (!action.append) {
        return { ...state, selectedIds: action.ids };
      }
      const nextSet = new Set(state.selectedIds);
      for (const id of action.ids) {
        if (nextSet.has(id)) nextSet.delete(id);
        else nextSet.add(id);
      }
      return { ...state, selectedIds: Array.from(nextSet) };
    }

    case 'CLEAR_SELECTION':
      return { ...state, selectedIds: [] };

    case 'UPDATE_METADATA': {
      const next: ProjectState = {
        ...present,
        metadata: { ...present.metadata, ...action.patch, applicationType: 'standard' },
      };
      return pushHistory(state, next);
    }

    case 'APPLY_PLAN_TO_SITEMAP': {
      const desired = present.metadata.requiredPages.filter((n) => n.trim().length > 0);
      if (desired.length === 0) return state;

      const existingByName = new Map(present.pages.map((p) => [p.name.toLowerCase(), p]));
      const nextPages: SitemapPage[] = desired.map((name, idx) => {
        const match = existingByName.get(name.toLowerCase());
        if (match) {
          return { ...match, order: idx };
        }
        const tpl = name.toLowerCase().includes('dash') || name.toLowerCase().includes('analytics')
          ? 'dashboard'
          : name.toLowerCase().includes('map') || name.toLowerCase().includes('gis')
          ? 'gis_map_ui'
          : 'saas_landing';
        const slug = idx === 0 ? '/' : '/' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        return {
          id: uid('page'),
          name,
          slug,
          parentId: idx === 0 ? null : present.pages[0]?.id || null,
          order: idx,
          isHome: idx === 0,
          showInNav: true,
          description: `${name} page`,
          wireframeTemplate: tpl,
          linksTo: [],
          flowEdges: [],
          sitemapPos: { x: 80 + (idx % 3) * 250, y: idx === 0 ? 48 : 230 + Math.floor(idx / 3) * 160 },
          responsiveSettings: defaultResponsiveSettings(),
          elements: buildWireframeTemplateElements(tpl, present.designSystem),
          comments: [],
        };
      });

      const synced = syncNavAcrossPages(nextPages);
      return pushHistory(state, {
        ...present,
        pages: synced,
        activePageId: synced[0]?.id || present.activePageId,
      });
    }

    case 'SET_DESIGN_SYSTEM': {
      const preset = DESIGN_SYSTEM_PRESETS[action.baseSystem];
      const nextDs: DesignSystemConfig = {
        ...present.designSystem,
        baseSystem: action.baseSystem,
        ...(preset?.defaults || {}),
      };
      const nextPages = present.pages.map((p) => ({
        ...p,
        elements: p.elements.map((el) =>
          applyDesignSystemTokensToElement(el, nextDs, {
            themeOrStyleChanged: true,
            primaryChanged: true,
            radiusChanged: true,
            shadowChanged: true,
          })
        ),
      }));
      return pushHistory(state, { ...present, designSystem: nextDs, pages: nextPages });
    }

    case 'UPDATE_DESIGN_SYSTEM': {
      const nextDs: DesignSystemConfig = { ...present.designSystem, ...action.patch };
      const themeOrStyleChanged =
        action.patch.themeMode !== undefined || action.patch.visualStyles !== undefined;
      const anyColorChanged = COLOR_TOKEN_KEYS.some((k) => action.patch[k] !== undefined);
      const radiusChanged = action.patch.radius !== undefined;
      const shadowChanged = action.patch.shadow !== undefined;

      // Keep semantic light/dark default surfaces in sync when toggling themeMode without explicit surface overrides.
      if (themeOrStyleChanged && action.patch.backgroundColor === undefined && action.patch.surfaceColor === undefined) {
        const isDark = nextDs.themeMode === 'dark' || nextDs.visualStyles.includes('dark_ui');
        nextDs.backgroundColor = isDark ? '#0B1120' : '#F8FAFC';
        nextDs.surfaceColor = isDark ? '#131C31' : '#FFFFFF';
        nextDs.textColor = isDark ? '#F1F5F9' : '#0F172A';
        nextDs.mutedColor = isDark ? '#94A3B8' : '#64748B';
        nextDs.borderColor = isDark ? '#24314D' : '#E2E8F0';
      }

      let nextPages = present.pages;
      if (themeOrStyleChanged || anyColorChanged || radiusChanged || shadowChanged) {
        nextPages = present.pages.map((p) => ({
          ...p,
          elements: p.elements.map((el) =>
            applyDesignSystemTokensToElement(el, nextDs, {
              themeOrStyleChanged,
              primaryChanged: action.patch.primaryColor !== undefined,
              radiusChanged,
              shadowChanged,
            })
          ),
        }));
      }
      return pushHistory(state, { ...present, designSystem: nextDs, pages: nextPages });
    }

    case 'RECORD_RECENT_COLOR': {
      const normalized = action.color.trim().toUpperCase();
      if (!/^#[0-9A-F]{6}$/.test(normalized)) return state;
      const prev = present.designSystem.recentColors || [];
      const nextRecent = [normalized, ...prev.filter((c) => c.toUpperCase() !== normalized)].slice(0, 12);
      return {
        ...state,
        present: {
          ...present,
          designSystem: {
            ...present.designSystem,
            recentColors: nextRecent,
          },
        },
      };
    }

    case 'TOGGLE_SAVED_COLOR': {
      const normalized = action.color.trim().toUpperCase();
      if (!/^#[0-9A-F]{6}$/.test(normalized)) return state;
      const prev = present.designSystem.savedColors || [];
      const exists = prev.some((c) => c.toUpperCase() === normalized);
      const nextSaved = exists
        ? prev.filter((c) => c.toUpperCase() !== normalized)
        : [normalized, ...prev];
      return {
        ...state,
        present: {
          ...present,
          designSystem: {
            ...present.designSystem,
            savedColors: nextSaved,
          },
        },
      };
    }

    case 'SET_ACTIVE_PAGE': {
      if (!present.pages.some((page) => page.id === action.pageId)) return state;
      if (present.activePageId === action.pageId && state.selectedIds.length === 0) return state;

      // Page selection is view state, not a document edit. Keep undo/redo snapshots
      // aligned with the selected page wherever that page exists in each snapshot.
      const alignSnapshotPage = (snapshot: ProjectState): ProjectState =>
        snapshot.pages.some((page) => page.id === action.pageId)
          ? { ...snapshot, activePageId: action.pageId }
          : snapshot;

      return {
        ...state,
        past: state.past.map(alignSnapshotPage),
        present: { ...present, activePageId: action.pageId },
        future: state.future.map(alignSnapshotPage),
        selectedIds: [],
      };
    }

    case 'SET_HOME_PAGE': {
      if (!present.pages.some((page) => page.id === action.pageId)) return state;
      const nextPages = present.pages.map((p) => ({
        ...p,
        isHome: p.id === action.pageId,
      }));
      return pushHistory(state, { ...present, pages: nextPages });
    }

    case 'ADD_PAGE': {
      const idx = present.pages.length;
      const name = action.name?.trim() || `Page ${idx + 1}`;
      const tpl = action.template || 'saas_landing';
      const requestedParent = action.parentId !== undefined ? action.parentId : present.pages[0]?.id || null;
      const parentId = requestedParent && present.pages.some((page) => page.id === requestedParent)
        ? requestedParent
        : null;
      const baseSlug = '/' + (name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `page-${idx + 1}`);
      let slug = baseSlug;
      let suffix = 2;
      while (present.pages.some((p) => p.slug.toLowerCase() === slug.toLowerCase())) {
        slug = `${baseSlug}-${suffix++}`;
      }
      const newPage: SitemapPage = {
        id: uid('page'),
        name,
        slug,
        parentId,
        order: idx,
        isHome: false,
        showInNav: true,
        description: `${name} page`,
        wireframeTemplate: tpl,
        linksTo: [],
        flowEdges: [],
        sitemapPos: { x: 80 + (idx % 3) * 240, y: 240 + Math.floor(idx / 3) * 150 },
        responsiveSettings: defaultResponsiveSettings(),
        elements: buildWireframeTemplateElements(tpl, present.designSystem),
        comments: [],
      };
      const synced = syncNavAcrossPages([...present.pages, newPage]);
      return pushHistory(state, { ...present, pages: synced, activePageId: newPage.id }, []);
    }

    case 'UPDATE_PAGE': {
      if (!present.pages.some((page) => page.id === action.pageId)) return state;
      const updated = present.pages.map((p) => (p.id === action.pageId ? { ...p, ...action.patch } : p));
      const needsNavSync = action.patch.name !== undefined || action.patch.showInNav !== undefined || action.patch.order !== undefined;
      const nextPages = needsNavSync ? syncNavAcrossPages(updated) : updated;
      return pushHistory(state, { ...present, pages: nextPages });
    }

    case 'REORDER_PAGE_LIST': {
      const ordered = [...present.pages].sort((a, b) => a.order - b.order);
      if (
        action.fromIndex < 0 ||
        action.toIndex < 0 ||
        action.fromIndex >= ordered.length ||
        action.toIndex >= ordered.length ||
        action.fromIndex === action.toIndex
      ) {
        return state;
      }
      const [moved] = ordered.splice(action.fromIndex, 1);
      ordered.splice(action.toIndex, 0, moved);
      const reindexed = ordered.map((p, idx) => ({ ...p, order: idx }));
      return pushHistory(state, { ...present, pages: syncNavAcrossPages(reindexed) });
    }

    case 'DUPLICATE_PAGE': {
      const source = present.pages.find((p) => p.id === action.pageId);
      if (!source) return state;
      const idMap = new Map<string, string>();
      for (const el of source.elements) {
        idMap.set(el.id, uid('el'));
      }
      const baseSlug = `${source.slug === '/' ? '/home' : source.slug}-copy`;
      let slug = baseSlug;
      let suffix = 2;
      while (present.pages.some((p) => p.slug.toLowerCase() === slug.toLowerCase())) {
        slug = `${baseSlug}-${suffix++}`;
      }
      const dup: SitemapPage = {
        ...deepClone(source),
        id: uid('page'),
        name: `${source.name} Copy`,
        slug,
        isHome: false,
        order: present.pages.length,
        sitemapPos: { x: source.sitemapPos.x + 40, y: source.sitemapPos.y + 40 },
        elements: source.elements.map((el) => {
          const cloned = deepClone(el);
          return {
            ...cloned,
            id: idMap.get(el.id)!,
            parentId: el.parentId && idMap.has(el.parentId) ? idMap.get(el.parentId)! : null,
          };
        }),
      };
      const synced = syncNavAcrossPages([...present.pages, dup]);
      return pushHistory(state, { ...present, pages: synced, activePageId: dup.id }, []);
    }

    case 'DELETE_PAGE': {
      if (present.pages.length <= 1 || !present.pages.some((page) => page.id === action.pageId)) return state;
      let remaining = present.pages
        .filter((p) => p.id !== action.pageId)
        .map((p) => ({
          ...p,
          parentId: p.parentId === action.pageId ? null : p.parentId,
          linksTo: p.linksTo.filter((id) => id !== action.pageId),
          flowEdges: (p.flowEdges || []).filter((edge) => edge.toPageId !== action.pageId),
          elements: p.elements.map((el) =>
            el.advanced.targetPageId === action.pageId
              ? { ...el, advanced: { ...el.advanced, targetPageId: undefined } }
              : el
          ),
        }));
      if (remaining.length > 0 && !remaining.some((p) => p.isHome)) {
        remaining = [{ ...remaining[0], isHome: true }, ...remaining.slice(1)];
      }
      const synced = syncNavAcrossPages(remaining);
      const nextActive = present.activePageId === action.pageId ? synced[0].id : present.activePageId;
      return pushHistory(state, { ...present, pages: synced, activePageId: nextActive }, []);
    }

    case 'TOGGLE_PAGE_LINK': {
      if (
        action.fromPageId === action.toPageId ||
        !present.pages.some((page) => page.id === action.fromPageId) ||
        !present.pages.some((page) => page.id === action.toPageId)
      ) {
        return state;
      }
      const nextPages = present.pages.map((p) => {
        if (p.id !== action.fromPageId) return p;
        const exists = p.linksTo.includes(action.toPageId);
        return {
          ...p,
          linksTo: exists ? p.linksTo.filter((id) => id !== action.toPageId) : [...p.linksTo, action.toPageId],
          flowEdges: exists
            ? (p.flowEdges || []).filter((e) => e.toPageId !== action.toPageId)
            : p.flowEdges || [],
        };
      });
      return pushHistory(state, { ...present, pages: nextPages });
    }

    case 'UPDATE_PAGE_FLOW_EDGE': {
      if (
        action.fromPageId === action.toPageId ||
        !present.pages.some((page) => page.id === action.fromPageId) ||
        !present.pages.some((page) => page.id === action.toPageId)
      ) {
        return state;
      }
      const label = action.label?.trim() || undefined;
      const nextPages = present.pages.map((p) => {
        if (p.id !== action.fromPageId) return p;
        const linksTo = p.linksTo.includes(action.toPageId) ? p.linksTo : [...p.linksTo, action.toPageId];
        const prevEdges = p.flowEdges || [];
        const existingIdx = prevEdges.findIndex((e) => e.toPageId === action.toPageId);
        const nextEdges =
          existingIdx >= 0
            ? prevEdges.map((e, i) => (i === existingIdx ? { ...e, label } : e))
            : [...prevEdges, { id: uid('edge'), toPageId: action.toPageId, label }];
        return { ...p, linksTo, flowEdges: nextEdges };
      });
      return pushHistory(state, { ...present, pages: nextPages });
    }

    case 'APPLY_WIREFRAME_TEMPLATE': {
      if (!present.pages.some((page) => page.id === action.pageId)) return state;
      const elems = buildWireframeTemplateElements(action.templateId, present.designSystem);
      const nextPages = present.pages.map((p) =>
        p.id === action.pageId ? { ...p, wireframeTemplate: action.templateId, elements: elems } : p
      );
      return pushHistory(state, { ...present, pages: syncNavAcrossPages(nextPages) }, []);
    }

    case 'REORDER_PAGE_ELEMENTS': {
      const page = present.pages.find((p) => p.id === action.pageId);
      if (!page) return state;

      // The Wireframes list is ordered by z-index, not the persisted array order.
      // Reordering must never move canvas frames: it changes stacking order only.
      const ordered = [...page.elements].sort((a, b) => a.zIndex - b.zIndex);
      if (
        action.fromIndex < 0 ||
        action.toIndex < 0 ||
        action.fromIndex >= ordered.length ||
        action.toIndex >= ordered.length ||
        action.fromIndex === action.toIndex
      ) {
        return state;
      }

      const [moved] = ordered.splice(action.fromIndex, 1);
      ordered.splice(action.toIndex, 0, moved);
      const reindexed = ordered.map((el, index) => ({ ...el, zIndex: index + 1 }));
      const nextPages = present.pages.map((p) =>
        p.id === action.pageId ? { ...p, elements: reindexed } : p
      );
      return pushHistory(state, { ...present, pages: nextPages });
    }

    case 'ADD_ELEMENT': {
      const page = getActivePage(present);
      const maxZ = page.elements.reduce((m, e) => Math.max(m, e.zIndex), 0);
      const defaultEl = createElementFromType(action.elementType, {}, present.designSystem);
      const orientation = present.metadata.orientation || 'landscape';

      let resolvedParentId: string | null = null;
      let defaultX = orientation === 'portrait' ? 20 : 24;
      let defaultY = page.elements.reduce((m, e) => Math.max(m, e.frame.y + e.frame.height + 16), 24);
      let defaultW = Math.min(defaultEl.frame.width, orientation === 'portrait' ? 440 : defaultEl.frame.width);

      if (action.parentId) {
        const parent = page.elements.find((e) => e.id === action.parentId);
        if (!parent) return state;
        const check = canNestElement(parent.type, action.elementType, parent.id, null, page.elements);
        if (!check.allowed) return state;
        resolvedParentId = parent.id;
        const siblings = getChildElements(page.elements, parent.id);
        defaultX = 16;
        defaultY = siblings.reduce((m, e) => Math.max(m, e.frame.y + e.frame.height + 12), 16);
        defaultW = Math.min(defaultEl.frame.width, Math.max(48, parent.frame.width - 32));
      }

      const newEl = createElementFromType(
        action.elementType,
        {
          ...action.overrides,
          parentId: resolvedParentId,
          frame: {
            x: action.x ?? action.overrides?.frame?.x ?? defaultX,
            y: action.y ?? action.overrides?.frame?.y ?? defaultY,
            width: action.overrides?.frame?.width ?? defaultW,
            height: action.overrides?.frame?.height ?? defaultEl.frame.height,
          },
        },
        present.designSystem,
        maxZ + 1
      );
      const nextProject = mutateActivePageElements(present, (els) => [...els, newEl]);
      return pushHistory(state, syncProjectNav(nextProject), [newEl.id]);
    }

    case 'REPARENT_ELEMENT': {
      const page = getActivePage(present);
      const target = page.elements.find((e) => e.id === action.elementId);
      if (!target || target.locked) return state;
      const currentParent = target.parentId || null;
      const nextParent = action.newParentId || null;
      if (currentParent === nextParent) return state;

      if (nextParent !== null) {
        const parent = page.elements.find((e) => e.id === nextParent);
        if (!parent) return state;
        const check = canNestElement(parent.type, target.type, parent.id, target.id, page.elements);
        if (!check.allowed) return state;
      }

      const nextProject = mutateActivePageElements(present, (els) =>
        els.map((el) => (el.id === target.id ? { ...el, parentId: nextParent } : el))
      );
      return pushHistory(state, nextProject);
    }

    case 'INSERT_SECTION_BLOCK': {
      const page = getActivePage(present);
      const maxZ = page.elements.reduce((m, e) => Math.max(m, e.zIndex), 0);
      const baseY =
        action.y ?? page.elements.reduce((m, e) => Math.max(m, e.frame.y + e.frame.height + 24), 24);
      const created = buildSectionBlockElements(action.sectionId, present.designSystem, maxZ + 1, baseY);
      if (created.length === 0) return state;

      const isPortrait = present.metadata.orientation === 'portrait';
      const fitted = isPortrait
        ? created.map((el) =>
            !el.parentId
              ? {
                  ...el,
                  frame: {
                    ...el.frame,
                    x: 20,
                    width: Math.min(el.frame.width, 440),
                  },
                }
              : el
          )
        : created;

      const rootIds = fitted.filter((el) => !el.parentId).map((el) => el.id);
      const nextProject = mutateActivePageElements(present, (els) => [...els, ...fitted]);
      return pushHistory(state, syncProjectNav(nextProject), rootIds.length > 0 ? rootIds : [fitted[0].id]);
    }

    case 'COPY_ELEMENTS_TO_PAGE': {
      if (state.selectedIds.length === 0) return state;
      const sourcePage = getActivePage(present);
      const targetPage = present.pages.find((p) => p.id === action.targetPageId);
      if (!targetPage) return state;

      const subtreeIds = getSubtreeIds(sourcePage.elements, state.selectedIds);
      const sourceItems = sourcePage.elements
        .filter((el) => subtreeIds.has(el.id))
        .sort((a, b) => a.zIndex - b.zIndex);
      if (sourceItems.length === 0) return state;

      const idMap = new Map<string, string>();
      for (const el of sourceItems) {
        idMap.set(el.id, uid('el'));
      }

      let maxZ = targetPage.elements.reduce((m, e) => Math.max(m, e.zIndex), 0);
      const samePageOffset = targetPage.id === sourcePage.id ? 24 : 0;

      const clones: CanvasElement[] = sourceItems.map((el) => {
        maxZ += 1;
        const cloned = deepClone(el);
        const isRootInClone = !el.parentId || !idMap.has(el.parentId);
        return {
          ...cloned,
          id: idMap.get(el.id)!,
          parentId: isRootInClone ? null : idMap.get(el.parentId!)!,
          groupId: undefined,
          zIndex: maxZ,
          frame: isRootInClone
            ? { ...cloned.frame, x: cloned.frame.x + samePageOffset, y: cloned.frame.y + samePageOffset }
            : cloned.frame,
        };
      });

      const nextPages = present.pages.map((p) =>
        p.id === targetPage.id ? { ...p, elements: [...p.elements, ...clones] } : p
      );
      return pushHistory(state, syncProjectNav({ ...present, pages: nextPages }));
    }

    case 'UPDATE_ELEMENTS': {
      const nextProject = mutateActivePageElements(present, (els) =>
        els.map((el) => (action.ids.includes(el.id) ? action.updater(el) : el))
      );
      if (action.skipHistory) {
        return { ...state, present: nextProject };
      }
      return pushHistory(state, nextProject);
    }

    case 'UPDATE_ELEMENT_FRAME': {
      const nextProject = mutateActivePageElements(present, (els) =>
        els.map((el) => (el.id === action.id ? { ...el, frame: { ...el.frame, ...action.frame } } : el))
      );
      if (action.skipHistory) {
        return { ...state, present: nextProject };
      }
      return pushHistory(state, nextProject);
    }

    case 'COMMIT_ELEMENT_FRAME_EDIT': {
      if (action.beforeFrames.length === 0) return state;
      const beforeById = new Map(action.beforeFrames.map(({ id, frame }) => [id, frame]));
      const page = getActivePage(present);
      const changed = page.elements.some((el) => {
        const before = beforeById.get(el.id);
        return before && (before.x !== el.frame.x || before.y !== el.frame.y || before.width !== el.frame.width || before.height !== el.frame.height);
      });
      if (!changed) return state;
      const previousPresent = mutateActivePageElements(present, (els) =>
        els.map((el) => {
          const before = beforeById.get(el.id);
          return before ? { ...el, frame: { ...before } } : el;
        })
      );
      return pushHistory({ ...state, present: previousPresent }, present);
    }

    case 'COMMIT_PROJECT_SNAPSHOT': {
      if (action.previousProject === present) return state;
      return pushHistory({ ...state, present: action.previousProject }, present);
    }

    case 'UPDATE_RESPONSIVE_OVERRIDE': {
      const nextProject = mutateActivePageElements(present, (els) =>
        els.map((el) =>
          el.id === action.id
            ? {
                ...el,
                responsiveOverrides: {
                  ...el.responsiveOverrides,
                  [action.breakpoint]: {
                    ...(el.responsiveOverrides[action.breakpoint] || {}),
                    ...action.patch,
                  },
                },
              }
            : el
        )
      );
      return pushHistory(state, nextProject);
    }

    case 'DELETE_SELECTED': {
      if (state.selectedIds.length === 0) return state;
      const page = getActivePage(present);
      const unlockedRoots = page.elements
        .filter((el) => state.selectedIds.includes(el.id) && !el.locked)
        .map((el) => el.id);
      if (unlockedRoots.length === 0) return state;

      const subtreeIds = getSubtreeIds(page.elements, unlockedRoots);
      const deletedIds = new Set(
        page.elements.filter((el) => subtreeIds.has(el.id) && !el.locked).map((el) => el.id)
      );
      const nextProject = mutateActivePageElements(present, (els) =>
        els
          .filter((el) => !deletedIds.has(el.id))
          .map((el) => (el.parentId && deletedIds.has(el.parentId) ? { ...el, parentId: null } : el))
      );
      return pushHistory(state, nextProject, []);
    }

    case 'DUPLICATE_SELECTED': {
      if (state.selectedIds.length === 0) return state;
      const page = getActivePage(present);
      const subtreeIds = getSubtreeIds(page.elements, state.selectedIds);
      const items = page.elements
        .filter((el) => subtreeIds.has(el.id))
        .sort((a, b) => a.zIndex - b.zIndex);
      if (items.length === 0) return state;

      const idMap = new Map<string, string>();
      for (const el of items) idMap.set(el.id, uid('el'));

      let maxZ = page.elements.reduce((m, e) => Math.max(m, e.zIndex), 0);
      const createdRootIds: string[] = [];
      const clones: CanvasElement[] = items.map((el) => {
        maxZ += 1;
        const newId = idMap.get(el.id)!;
        const isRootInClone = !el.parentId || !idMap.has(el.parentId);
        if (isRootInClone) createdRootIds.push(newId);
        const cloned = deepClone(el);
        return {
          ...cloned,
          id: newId,
          parentId: isRootInClone ? (el.parentId || null) : idMap.get(el.parentId!)!,
          name: isRootInClone ? `${el.name} Copy` : el.name,
          groupId: undefined,
          zIndex: maxZ,
          frame: isRootInClone
            ? { ...cloned.frame, x: cloned.frame.x + 24, y: cloned.frame.y + 24 }
            : cloned.frame,
        };
      });
      const nextProject = mutateActivePageElements(present, (els) => [...els, ...clones]);
      return pushHistory(state, nextProject, createdRootIds);
    }

    case 'COPY_SELECTED': {
      if (state.selectedIds.length === 0) return state;
      const page = getActivePage(present);
      const subtreeIds = getSubtreeIds(page.elements, state.selectedIds);
      const copied = page.elements
        .filter((el) => subtreeIds.has(el.id))
        .sort((a, b) => a.zIndex - b.zIndex)
        .map((el) => deepClone(el));
      return { ...state, clipboard: copied };
    }

    case 'PASTE_CLIPBOARD': {
      if (state.clipboard.length === 0) return state;
      const page = getActivePage(present);
      const idMap = new Map<string, string>();
      for (const el of state.clipboard) idMap.set(el.id, uid('el'));

      let maxZ = page.elements.reduce((m, e) => Math.max(m, e.zIndex), 0);
      const pastedRootIds: string[] = [];
      const pasted: CanvasElement[] = state.clipboard.map((el) => {
        maxZ += 1;
        const newId = idMap.get(el.id)!;
        const isRootInClone = !el.parentId || !idMap.has(el.parentId);
        if (isRootInClone) pastedRootIds.push(newId);
        const cloned = deepClone(el);
        return {
          ...cloned,
          id: newId,
          parentId: isRootInClone ? null : idMap.get(el.parentId!)!,
          groupId: undefined,
          zIndex: maxZ,
          frame: isRootInClone
            ? { ...cloned.frame, x: cloned.frame.x + 28, y: cloned.frame.y + 28 }
            : cloned.frame,
        };
      });
      const nextProject = mutateActivePageElements(present, (els) => [...els, ...pasted]);
      return pushHistory(state, nextProject, pastedRootIds);
    }

    case 'ALIGN_SELECTED': {
      if (state.selectedIds.length === 0) return state;
      const page = getActivePage(present);
      const selected = page.elements.filter((el) => state.selectedIds.includes(el.id) && !el.locked);
      if (selected.length === 0) return state;

      // A single selection aligns to the active artboard; multi-selection aligns to its own bounds.
      const artboardWidth = present.metadata.orientation === 'portrait' ? 480 : 1120;
      const artboardHeight = Math.max(
        present.metadata.orientation === 'portrait' ? 860 : 920,
        page.elements.reduce((max, el) => Math.max(max, el.frame.y + el.frame.height + 120), 820)
      );
      const bounds =
        selected.length === 1
          ? { minX: 24, maxX: artboardWidth - 24, minY: 20, maxY: artboardHeight - 20 }
          : {
              minX: Math.min(...selected.map((s) => s.frame.x)),
              maxX: Math.max(...selected.map((s) => s.frame.x + s.frame.width)),
              minY: Math.min(...selected.map((s) => s.frame.y)),
              maxY: Math.max(...selected.map((s) => s.frame.y + s.frame.height)),
            };

      const nextProject = mutateActivePageElements(present, (els) =>
        els.map((el) => {
          if (!state.selectedIds.includes(el.id) || el.locked) return el;
          const f = { ...el.frame };
          if (action.alignment === 'left') f.x = bounds.minX;
          if (action.alignment === 'center') f.x = Math.round((bounds.minX + bounds.maxX) / 2 - f.width / 2);
          if (action.alignment === 'right') f.x = bounds.maxX - f.width;
          if (action.alignment === 'top') f.y = bounds.minY;
          if (action.alignment === 'middle') f.y = Math.round((bounds.minY + bounds.maxY) / 2 - f.height / 2);
          if (action.alignment === 'bottom') f.y = bounds.maxY - f.height;
          return { ...el, frame: f };
        })
      );
      return pushHistory(state, nextProject);
    }

    case 'DISTRIBUTE_SELECTED': {
      if (state.selectedIds.length < 3) return state;
      const page = getActivePage(present);
      const selected = page.elements.filter((el) => state.selectedIds.includes(el.id) && !el.locked);
      if (selected.length < 3) return state;

      const sorted = [...selected].sort((a, b) =>
        action.axis === 'horizontal' ? a.frame.x - b.frame.x : a.frame.y - b.frame.y
      );
      const first = sorted[0];
      const last = sorted[sorted.length - 1];
      const posMap = new Map<string, number>();

      if (action.axis === 'horizontal') {
        const totalSpan = last.frame.x + last.frame.width - first.frame.x;
        const sumWidths = sorted.reduce((acc, el) => acc + el.frame.width, 0);
        const gap = Math.max(8, (totalSpan - sumWidths) / (sorted.length - 1));
        let cursor = first.frame.x;
        sorted.forEach((el) => {
          posMap.set(el.id, Math.round(cursor));
          cursor += el.frame.width + gap;
        });
      } else {
        const totalSpan = last.frame.y + last.frame.height - first.frame.y;
        const sumHeights = sorted.reduce((acc, el) => acc + el.frame.height, 0);
        const gap = Math.max(8, (totalSpan - sumHeights) / (sorted.length - 1));
        let cursor = first.frame.y;
        sorted.forEach((el) => {
          posMap.set(el.id, Math.round(cursor));
          cursor += el.frame.height + gap;
        });
      }

      const nextProject = mutateActivePageElements(present, (els) =>
        els.map((el) => {
          const val = posMap.get(el.id);
          if (val === undefined) return el;
          return {
            ...el,
            frame: action.axis === 'horizontal' ? { ...el.frame, x: val } : { ...el.frame, y: val },
          };
        })
      );
      return pushHistory(state, nextProject);
    }

    case 'GROUP_SELECTED': {
      if (state.selectedIds.length < 2) return state;
      const gid = uid('grp');
      const nextProject = mutateActivePageElements(present, (els) =>
        els.map((el) => (state.selectedIds.includes(el.id) ? { ...el, groupId: gid } : el))
      );
      return pushHistory(state, nextProject);
    }

    case 'UNGROUP_SELECTED': {
      if (state.selectedIds.length === 0) return state;
      const page = getActivePage(present);
      const targetGroups = new Set(
        page.elements.filter((el) => state.selectedIds.includes(el.id) && el.groupId).map((el) => el.groupId)
      );
      if (targetGroups.size === 0) return state;
      const nextProject = mutateActivePageElements(present, (els) =>
        els.map((el) => (el.groupId && targetGroups.has(el.groupId) ? { ...el, groupId: undefined } : el))
      );
      return pushHistory(state, nextProject);
    }

    case 'LAYER_ORDER': {
      const page = getActivePage(present);
      const sorted = [...page.elements].sort((a, b) => a.zIndex - b.zIndex);
      const idx = sorted.findIndex((el) => el.id === action.id);
      if (idx === -1) return state;
      const [item] = sorted.splice(idx, 1);
      if (action.direction === 'front') sorted.push(item);
      else if (action.direction === 'back') sorted.unshift(item);
      else if (action.direction === 'forward') sorted.splice(Math.min(sorted.length, idx + 1), 0, item);
      else sorted.splice(Math.max(0, idx - 1), 0, item);

      const reindexed = sorted.map((el, i) => ({ ...el, zIndex: i + 1 }));
      const nextProject = mutateActivePageElements(present, () => reindexed);
      return pushHistory(state, nextProject);
    }

    case 'NUDGE_SELECTED': {
      if (state.selectedIds.length === 0) return state;
      const nextProject = mutateActivePageElements(present, (els) =>
        els.map((el) =>
          state.selectedIds.includes(el.id) && !el.locked
            ? { ...el, frame: { ...el.frame, x: Math.max(0, el.frame.x + action.dx), y: Math.max(0, el.frame.y + action.dy) } }
            : el
        )
      );
      return pushHistory(state, nextProject);
    }

    case 'ADD_COMMENT': {
      const nextPages = present.pages.map((p) => {
        if (p.id !== present.activePageId) return p;
        const comments = p.comments || [];
        return {
          ...p,
          comments: [
            ...comments,
            {
              id: uid('cmt'),
              x: Math.max(12, action.x),
              y: Math.max(12, action.y),
              text: action.text.trim() || 'Design note',
              author: 'Designer',
              resolved: false,
              createdAt: new Date().toISOString(),
            },
          ],
        };
      });
      return pushHistory(state, { ...present, pages: nextPages });
    }

    case 'UPDATE_COMMENT': {
      const nextPages = present.pages.map((p) => {
        if (p.id !== present.activePageId) return p;
        return {
          ...p,
          comments: (p.comments || []).map((c) => (c.id === action.commentId ? { ...c, ...action.patch } : c)),
        };
      });
      return pushHistory(state, { ...present, pages: nextPages });
    }

    case 'DELETE_COMMENT': {
      const nextPages = present.pages.map((p) => {
        if (p.id !== present.activePageId) return p;
        return {
          ...p,
          comments: (p.comments || []).filter((c) => c.id !== action.commentId),
        };
      });
      return pushHistory(state, { ...present, pages: nextPages });
    }

    case 'SAVE_REUSABLE_COMPONENT': {
      const page = getActivePage(present);
      const source = page.elements.find((el) => el.id === action.elementId);
      if (!source) return state;
      const { id: _id, zIndex: _z, groupId: _g, parentId: _p, ...tpl } = deepClone(source);
      const newComp: ReusableComponent = {
        id: uid('rc'),
        name: action.name.trim() || source.name,
        category: action.category || 'Custom',
        createdAt: new Date().toISOString(),
        template: tpl,
      };
      const nextProject = mutateActivePageElements(present, (els) =>
        els.map((el) =>
          el.id === source.id ? { ...el, sourceComponentId: newComp.id, overriddenProps: [] } : el
        )
      );
      return pushHistory(state, {
        ...nextProject,
        reusableComponents: [newComp, ...present.reusableComponents],
      });
    }

    case 'UPDATE_REUSABLE_COMPONENT': {
      const existing = present.reusableComponents.find((c) => c.id === action.componentId);
      if (!existing) return state;
      const tp = action.patch.templatePatch;
      const nextTemplate: ReusableComponent['template'] = tp
        ? {
            ...existing.template,
            ...deepClone(tp),
            content: tp.content ? { ...existing.template.content, ...deepClone(tp.content) } : existing.template.content,
            appearance: tp.appearance
              ? { ...existing.template.appearance, ...deepClone(tp.appearance) }
              : existing.template.appearance,
            layout: tp.layout ? { ...existing.template.layout, ...deepClone(tp.layout) } : existing.template.layout,
            advanced: tp.advanced
              ? { ...existing.template.advanced, ...deepClone(tp.advanced) }
              : existing.template.advanced,
            frame: tp.frame ? { ...existing.template.frame, ...deepClone(tp.frame) } : existing.template.frame,
          }
        : existing.template;

      const updatedComp: ReusableComponent = {
        ...existing,
        name: action.patch.name !== undefined ? action.patch.name : existing.name,
        category: action.patch.category !== undefined ? action.patch.category : existing.category,
        variant: action.patch.variant !== undefined ? action.patch.variant : existing.variant,
        template: nextTemplate,
      };

      const nextPages = tp
        ? present.pages.map((p) => ({
            ...p,
            elements: p.elements.map((el) => {
              if (el.sourceComponentId !== action.componentId) return el;
              const overridden = new Set(el.overriddenProps || []);
              return {
                ...el,
                content: mergeInstanceSection(el.content, tp.content, 'content', overridden),
                appearance: mergeInstanceSection(el.appearance, tp.appearance, 'appearance', overridden),
                layout: mergeInstanceSection(el.layout, tp.layout, 'layout', overridden),
                advanced: mergeInstanceSection(el.advanced, tp.advanced, 'advanced', overridden),
              };
            }),
          }))
        : present.pages;

      return pushHistory(state, {
        ...present,
        pages: nextPages,
        reusableComponents: present.reusableComponents.map((c) =>
          c.id === action.componentId ? updatedComp : c
        ),
      });
    }

    case 'DETACH_REUSABLE_INSTANCE': {
      const nextProject = mutateActivePageElements(present, (els) =>
        els.map((el) =>
          el.id === action.elementId
            ? { ...el, sourceComponentId: undefined, overriddenProps: undefined }
            : el
        )
      );
      return pushHistory(state, nextProject);
    }

    case 'INSERT_REUSABLE_COMPONENT': {
      const comp = present.reusableComponents.find((c) => c.id === action.componentId);
      if (!comp) return state;
      const page = getActivePage(present);
      const maxZ = page.elements.reduce((m, e) => Math.max(m, e.zIndex), 0);
      const bottomY = page.elements.reduce((m, e) => Math.max(m, e.frame.y + e.frame.height + 16), 24);
      const instance: CanvasElement = {
        ...deepClone(comp.template),
        id: uid('el'),
        parentId: null,
        sourceComponentId: comp.id,
        overriddenProps: [],
        zIndex: maxZ + 1,
        frame: { ...deepClone(comp.template.frame), y: bottomY },
      };
      const nextProject = mutateActivePageElements(present, (els) => [...els, instance]);
      return pushHistory(state, nextProject, [instance.id]);
    }

    case 'DELETE_REUSABLE_COMPONENT':
      return pushHistory(state, {
        ...present,
        reusableComponents: present.reusableComponents.filter((c) => c.id !== action.componentId),
        pages: present.pages.map((page) => ({
          ...page,
          elements: page.elements.map((el) =>
            el.sourceComponentId === action.componentId
              ? { ...el, sourceComponentId: undefined, overriddenProps: undefined }
              : el
          ),
        })),
      });

    case 'UPDATE_APPROVAL':
      return pushHistory(state, {
        ...present,
        approval: { ...present.approval, ...action.patch },
      });

    case 'APPLY_AI_OPERATIONS': {
      let working = deepClone(present);

      for (const op of action.operations) {
        if (op.type === 'update_design_system') {
          const nextDs = { ...working.designSystem };
          if (
            op.baseSystem &&
            Object.prototype.hasOwnProperty.call(DESIGN_SYSTEM_PRESETS, op.baseSystem)
          ) {
            nextDs.baseSystem = op.baseSystem;
          }
          if (Array.isArray(op.visualStyles) && op.visualStyles.length > 0) {
            nextDs.visualStyles = op.visualStyles;
          }
          if (op.themeMode === 'light' || op.themeMode === 'dark') {
            nextDs.themeMode = op.themeMode;
          }
          if (op.primaryColor) nextDs.primaryColor = op.primaryColor;
          if (op.secondaryColor) nextDs.secondaryColor = op.secondaryColor;
          if (op.accentColor) nextDs.accentColor = op.accentColor;
          if (typeof op.radius === 'number' && Number.isFinite(op.radius)) {
            nextDs.radius = Math.max(0, Math.min(24, op.radius));
          }
          if (op.shadow) nextDs.shadow = op.shadow;
          if (typeof op.spacingUnit === 'number' && Number.isFinite(op.spacingUnit) && op.spacingUnit > 0) {
            nextDs.spacingUnit = Math.max(2, Math.min(24, Math.round(op.spacingUnit)));
          }
          if (op.fontFamily) nextDs.fontFamily = op.fontFamily;
          working.designSystem = nextDs;

          working.pages = working.pages.map((p) => ({
            ...p,
            elements: p.elements.map((el) =>
              applyDesignSystemTokensToElement(el, nextDs, {
                themeOrStyleChanged: true,
                primaryChanged: true,
                radiusChanged: true,
                shadowChanged: true,
              })
            ),
          }));
        }

        if (op.type === 'update_element') {
          working = mutateActivePageElements(working, (els) =>
            els.map((el) => {
              const matchesId = op.targetId && el.id === op.targetId;
              const matchesIds = Array.isArray(op.targetIds) && op.targetIds.includes(el.id);
              const matchesType = op.targetType && el.type === op.targetType;
              if (!matchesId && !matchesIds && !matchesType) return el;
              if (el.locked) return el;

              return {
                ...el,
                frame: {
                  ...el.frame,
                  width:
                    typeof op.width === 'number' && Number.isFinite(op.width) && op.width > 0
                      ? Math.max(40, Math.min(1080, Math.round(op.width)))
                      : el.frame.width,
                  height:
                    typeof op.height === 'number' && Number.isFinite(op.height) && op.height > 0
                      ? Math.max(32, Math.min(900, Math.round(op.height)))
                      : el.frame.height,
                  x:
                    typeof op.x === 'number' && Number.isFinite(op.x) && op.x >= 0
                      ? Math.max(0, Math.min(1040, Math.round(op.x)))
                      : el.frame.x,
                  y:
                    typeof op.y === 'number' && Number.isFinite(op.y) && op.y >= 0
                      ? Math.max(0, Math.round(op.y))
                      : el.frame.y,
                },
                layout: {
                  ...el.layout,
                  padding:
                    typeof op.padding === 'number' && Number.isFinite(op.padding) && op.padding >= 0
                      ? Math.max(0, Math.min(64, Math.round(op.padding)))
                      : el.layout.padding,
                  gap:
                    typeof op.gap === 'number' && Number.isFinite(op.gap) && op.gap >= 0
                      ? Math.max(0, Math.min(64, Math.round(op.gap)))
                      : el.layout.gap,
                  gridCols:
                    typeof op.gridCols === 'number' && Number.isFinite(op.gridCols) && op.gridCols > 0
                      ? Math.max(1, Math.min(6, Math.round(op.gridCols)))
                      : el.layout.gridCols,
                  flexDirection: op.flexDirection || el.layout.flexDirection,
                },
                appearance: {
                  ...el.appearance,
                  borderRadius:
                    typeof op.borderRadius === 'number' && Number.isFinite(op.borderRadius) && op.borderRadius >= 0
                      ? Math.max(0, Math.min(36, Math.round(op.borderRadius)))
                      : el.appearance.borderRadius,
                  background: op.background || el.appearance.background,
                  textColor: op.textColor || el.appearance.textColor,
                  borderColor: op.borderColor || el.appearance.borderColor,
                  borderWidth:
                    typeof op.borderWidth === 'number' && Number.isFinite(op.borderWidth) && op.borderWidth >= 0
                      ? Math.max(0, Math.min(8, Math.round(op.borderWidth)))
                      : el.appearance.borderWidth,
                  shadow: op.shadow || el.appearance.shadow,
                  fontSize:
                    typeof op.fontSize === 'number' && Number.isFinite(op.fontSize) && op.fontSize > 0
                      ? Math.max(10, Math.min(48, Math.round(op.fontSize)))
                      : el.appearance.fontSize,
                },
                content: {
                  ...el.content,
                  title: op.title || el.content.title,
                  subtitle: op.subtitle !== undefined ? op.subtitle : el.content.subtitle,
                },
                advanced: {
                  ...el.advanced,
                  hideOnMobile: typeof op.hideOnMobile === 'boolean' ? op.hideOnMobile : el.advanced.hideOnMobile,
                  hideOnTablet: typeof op.hideOnTablet === 'boolean' ? op.hideOnTablet : el.advanced.hideOnTablet,
                },
              };
            })
          );
        }

        if (op.type === 'add_element' && op.elementType) {
          const page = getActivePage(working);
          const maxZ = page.elements.reduce((m, e) => Math.max(m, e.zIndex), 0);
          const bottomY = page.elements.reduce((m, e) => Math.max(m, e.frame.y + e.frame.height + 20), 24);
          const created = createElementFromType(
            op.elementType,
            {
              name: op.name || undefined,
              frame: {
                x: typeof op.x === 'number' ? Math.max(0, op.x) : 24,
                y: typeof op.y === 'number' ? Math.max(0, op.y) : bottomY,
                width: typeof op.width === 'number' ? Math.max(60, Math.min(1080, op.width)) : 1072,
                height: typeof op.height === 'number' ? Math.max(36, Math.min(800, op.height)) : 240,
              },
              content: {
                title: op.title || createElementFromType(op.elementType, {}, working.designSystem).content.title,
                subtitle: op.subtitle,
                body: op.body,
                buttonText: op.buttonText,
              },
            },
            working.designSystem,
            maxZ + 1
          );
          working = mutateActivePageElements(working, (els) => [...els, created]);
        }

        if (op.type === 'rearrange_page') {
          const gap = typeof op.gap === 'number' ? Math.max(8, Math.min(48, op.gap)) : 20;
          const pad = typeof op.padding === 'number' ? Math.max(8, Math.min(48, op.padding)) : 24;
          working = mutateActivePageElements(working, (els) => {
            const roots = els.filter((e) => !e.parentId).sort((a, b) => a.frame.y - b.frame.y || a.frame.x - b.frame.x);
            const children = els.filter((e) => Boolean(e.parentId));
            let curY = 20;
            const laidOutRoots = roots.map((el) => {
              const updated = {
                ...el,
                frame: { ...el.frame, x: 24, y: curY },
                layout: { ...el.layout, padding: pad, gap },
              };
              curY += el.frame.height + gap;
              return updated;
            });
            return [...laidOutRoots, ...children];
          });
        }

        if (op.type === 'align_elements' && op.alignment) {
          working = mutateActivePageElements(working, (els) => {
            const targetIds = new Set(
              els
                .filter((el) => {
                  if (el.locked) return false;
                  if (op.targetId && el.id === op.targetId) return true;
                  if (Array.isArray(op.targetIds) && op.targetIds.includes(el.id)) return true;
                  if (op.targetType && el.type === op.targetType) return true;
                  return false;
                })
                .map((e) => e.id)
            );
            const fallbackTargets = targetIds.size > 0 ? targetIds : new Set(state.selectedIds);
            const matching = els.filter((el) => fallbackTargets.has(el.id) && !el.locked);
            if (matching.length === 0) return els;

            const bounds =
              matching.length === 1
                ? { minX: 24, maxX: 1096, minY: 20, maxY: 960 }
                : {
                    minX: Math.min(...matching.map((s) => s.frame.x)),
                    maxX: Math.max(...matching.map((s) => s.frame.x + s.frame.width)),
                    minY: Math.min(...matching.map((s) => s.frame.y)),
                    maxY: Math.max(...matching.map((s) => s.frame.y + s.frame.height)),
                  };

            return els.map((el) => {
              if (!fallbackTargets.has(el.id) || el.locked) return el;
              const f = { ...el.frame };
              if (op.alignment === 'left') f.x = bounds.minX;
              if (op.alignment === 'center') f.x = Math.round((bounds.minX + bounds.maxX) / 2 - f.width / 2);
              if (op.alignment === 'right') f.x = Math.max(24, bounds.maxX - f.width);
              if (op.alignment === 'top') f.y = bounds.minY;
              if (op.alignment === 'middle') f.y = Math.round((bounds.minY + bounds.maxY) / 2 - f.height / 2);
              if (op.alignment === 'bottom') f.y = Math.max(20, bounds.maxY - f.height);
              return { ...el, frame: f };
            });
          });
        }

        if (op.type === 'distribute_elements') {
          working = mutateActivePageElements(working, (els) => {
            const matching = els
              .filter((el) => {
                if (el.locked) return false;
                if (Array.isArray(op.targetIds) && op.targetIds.length > 0) return op.targetIds.includes(el.id);
                if (op.targetType) return el.type === op.targetType;
                return state.selectedIds.includes(el.id);
              })
              .sort((a, b) => (op.axis === 'horizontal' ? a.frame.x - b.frame.x : a.frame.y - b.frame.y));
            if (matching.length < 2) return els;

            const gap = typeof op.gap === 'number' ? Math.max(8, Math.min(64, op.gap)) : 24;
            const posMap = new Map<string, number>();
            let cursor = op.axis === 'horizontal' ? matching[0].frame.x : matching[0].frame.y;
            matching.forEach((el) => {
              posMap.set(el.id, Math.round(cursor));
              cursor += (op.axis === 'horizontal' ? el.frame.width : el.frame.height) + gap;
            });

            return els.map((el) => {
              const val = posMap.get(el.id);
              if (val === undefined) return el;
              return {
                ...el,
                frame: op.axis === 'horizontal' ? { ...el.frame, x: val } : { ...el.frame, y: val },
              };
            });
          });
        }

        if (op.type === 'sync_navigation') {
          working = syncProjectNav(working);
          working = mutateActivePageElements(working, (els) =>
            els.map((el) =>
              el.type === 'header' || el.type === 'navbar'
                ? {
                    ...el,
                    layout: { ...el.layout, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 },
                  }
                : el
            )
          );
        }

        if (op.type === 'improve_responsive') {
          working.pages = working.pages.map((p) =>
            p.id === working.activePageId
              ? {
                  ...p,
                  responsiveSettings: {
                    ...p.responsiveSettings,
                    mobile: { stackVertical: true, padding: 16 },
                    tablet: { stackVertical: false, padding: 20 },
                  },
                  elements: p.elements.map((el) => ({
                    ...el,
                    layout: {
                      ...el.layout,
                      gridCols: el.type === 'grid' || el.type === 'pricing' ? 3 : el.layout.gridCols,
                    },
                    responsiveOverrides: {
                      ...el.responsiveOverrides,
                      mobile: {
                        ...(el.responsiveOverrides.mobile || {}),
                        padding: 14,
                        gap: 12,
                        flexDirection: 'column',
                        gridCols: 1,
                      },
                    },
                  })),
                }
              : p
          );
        }
      }

      return pushHistory(state, syncProjectNav(working));
    }

    default:
      return state;
  }
}
