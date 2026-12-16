import {
  AiOperation,
  BreakpointMode,
  CanvasElement,
  CodeFileEntry,
  CodeProjectAnalysis,
  DesignSystemConfig,
  ElementType,
  GISFeature,
  GISLayer,
  GISProjectConfig,
  ProjectState,
  ReusableComponent,
  SavedProjectSummary,
  SitemapPage,
} from '../types/studio';
import {
  buildWireframeTemplateElements,
  createDefaultProject,
  createElementFromType,
  DESIGN_SYSTEM_PRESETS,
  uid,
} from './defaults';

const PROJECTS_INDEX_KEY = 'forma_studio_projects_index_v2';
const PROJECT_DATA_PREFIX = 'forma_studio_project_v2_';
const ACTIVE_PROJECT_KEY = 'forma_studio_active_project_v2';

export interface HistoryState {
  past: ProjectState[];
  present: ProjectState;
  future: ProjectState[];
  selectedIds: string[];
  clipboard: CanvasElement[];
}

export function loadInitialProject(): ProjectState {
  try {
    const activeId = localStorage.getItem(ACTIVE_PROJECT_KEY);
    if (activeId) {
      const raw = localStorage.getItem(PROJECT_DATA_PREFIX + activeId);
      if (raw) {
        const parsed = JSON.parse(raw) as ProjectState;
        if (parsed && Array.isArray(parsed.pages) && parsed.pages.length > 0) {
          return parsed;
        }
      }
    }
  } catch {
    // Fallback cleanly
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
        updatedAt: new Date().toISOString(),
      },
    };
    localStorage.setItem(PROJECT_DATA_PREFIX + stamped.metadata.id, JSON.stringify(stamped));
    localStorage.setItem(ACTIVE_PROJECT_KEY, stamped.metadata.id);

    const list = listSavedProjects().filter((p) => p.id !== stamped.metadata.id);
    const summary: SavedProjectSummary = {
      id: stamped.metadata.id,
      name: stamped.metadata.name || 'Untitled Project',
      category: stamped.metadata.category || 'Web Application',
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
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function loadProjectById(id: string): ProjectState | null {
  try {
    const raw = localStorage.getItem(PROJECT_DATA_PREFIX + id);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ProjectState;
    if (parsed && Array.isArray(parsed.pages)) {
      localStorage.setItem(ACTIVE_PROJECT_KEY, id);
      return parsed;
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
  | { type: 'SET_ACTIVE_PAGE'; pageId: string }
  | { type: 'ADD_PAGE'; name?: string; template?: string; parentId?: string | null }
  | { type: 'UPDATE_PAGE'; pageId: string; patch: Partial<SitemapPage> }
  | { type: 'REORDER_PAGE_LIST'; fromIndex: number; toIndex: number }
  | { type: 'DUPLICATE_PAGE'; pageId: string }
  | { type: 'DELETE_PAGE'; pageId: string }
  | { type: 'TOGGLE_PAGE_LINK'; fromPageId: string; toPageId: string }
  | { type: 'APPLY_WIREFRAME_TEMPLATE'; pageId: string; templateId: string }
  | { type: 'REORDER_PAGE_ELEMENTS'; pageId: string; fromIndex: number; toIndex: number }
  | { type: 'ADD_ELEMENT'; elementType: ElementType; x?: number; y?: number; overrides?: Partial<CanvasElement> }
  | { type: 'UPDATE_ELEMENTS'; ids: string[]; updater: (el: CanvasElement) => CanvasElement; skipHistory?: boolean }
  | { type: 'UPDATE_ELEMENT_FRAME'; id: string; frame: Partial<CanvasElement['frame']>; skipHistory?: boolean }
  | { type: 'COMMIT_ELEMENT_FRAME_EDIT'; beforeFrames: Array<{ id: string; frame: CanvasElement['frame'] }> }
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
  | { type: 'INSERT_REUSABLE_COMPONENT'; componentId: string }
  | { type: 'DELETE_REUSABLE_COMPONENT'; componentId: string }
  | { type: 'UPDATE_APPROVAL'; patch: Partial<ProjectState['approval']> }
  | { type: 'APPLY_AI_OPERATIONS'; operations: AiOperation[] }
  | { type: 'UPDATE_GIS_CONFIG'; patch: Partial<GISProjectConfig> }
  | { type: 'SET_GIS_VIEWPORT'; center: [number, number]; zoom: number }
  | { type: 'ADD_GIS_LAYER'; layer: GISLayer }
  | { type: 'UPDATE_GIS_LAYER'; layerId: string; patch: Partial<GISLayer> }
  | { type: 'DELETE_GIS_LAYER'; layerId: string }
  | { type: 'REORDER_GIS_LAYER'; layerId: string; direction: 'up' | 'down' }
  | { type: 'ADD_GIS_FEATURE'; layerId: string; feature: GISFeature }
  | { type: 'UPDATE_GIS_FEATURE'; layerId: string; featureId: string; patch: Partial<GISFeature> }
  | { type: 'DELETE_GIS_FEATURE'; layerId: string; featureId: string }
  | { type: 'UPDATE_CODE_FILE'; path: string; content: string; analysis?: CodeProjectAnalysis }
  | { type: 'CREATE_CODE_FILE'; file: CodeFileEntry; analysis?: CodeProjectAnalysis }
  | { type: 'DELETE_CODE_FILE'; path: string; analysis?: CodeProjectAnalysis }
  | { type: 'RENAME_CODE_FILE'; oldPath: string; newPath: string; analysis?: CodeProjectAnalysis }
  | { type: 'SET_CODE_ANALYSIS'; analysis: CodeProjectAnalysis }
  | { type: 'UPDATE_CODE_ENV'; envVars: Record<string, string> }
  | { type: 'CREATE_CODE_BACKUP'; label: string }
  | { type: 'RESTORE_CODE_SNAPSHOT'; backupId: 'original' | string; analysis?: CodeProjectAnalysis };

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
        metadata: { ...present.metadata, ...action.patch },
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
        const tpl = name.toLowerCase().includes('dash') || name.toLowerCase().includes('analytics') ? 'dashboard' : 'saas_landing';
        const slug = idx === 0 ? '/' : '/' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        return {
          id: uid('page'),
          name,
          slug,
          parentId: idx === 0 ? null : present.pages[0]?.id || null,
          order: idx,
          showInNav: true,
          description: `${name} page generated from Project Plan.`,
          wireframeTemplate: tpl,
          linksTo: [],
          sitemapPos: { x: 80 + (idx % 3) * 250, y: idx === 0 ? 48 : 230 + Math.floor(idx / 3) * 160 },
          responsiveSettings: {
            mobile: { stackVertical: true, padding: 16 },
            tablet: { stackVertical: false, padding: 24 },
            desktop: { maxWidth: 1120, padding: 32 },
          },
          elements: buildWireframeTemplateElements(tpl, present.designSystem),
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
      const isDark = nextDs.themeMode === 'dark' || nextDs.visualStyles.includes('dark_ui');
      const nextPages = present.pages.map((p) => ({
        ...p,
        elements: p.elements.map((el) => ({
          ...el,
          appearance: {
            ...el.appearance,
            borderRadius: el.type === 'button' ? Math.max(nextDs.radius, 8) : nextDs.radius,
            shadow: nextDs.shadow,
            background:
              el.type === 'button' || el.type === 'modal_trigger'
                ? nextDs.primaryColor
                : el.type === 'hero'
                ? isDark
                  ? '#17233D'
                  : '#F8FAFC'
                : isDark
                ? '#131C31'
                : '#FFFFFF',
            textColor: el.type === 'button' || el.type === 'modal_trigger' ? '#FFFFFF' : isDark ? '#F1F5F9' : '#0F172A',
            borderColor: isDark ? '#24314D' : '#E2E8F0',
          },
        })),
      }));
      return pushHistory(state, { ...present, designSystem: nextDs, pages: nextPages });
    }

    case 'UPDATE_DESIGN_SYSTEM': {
      const nextDs: DesignSystemConfig = { ...present.designSystem, ...action.patch };
      const themeOrStyleChanged =
        action.patch.themeMode !== undefined ||
        action.patch.visualStyles !== undefined ||
        action.patch.primaryColor !== undefined ||
        action.patch.radius !== undefined ||
        action.patch.shadow !== undefined;

      let nextPages = present.pages;
      if (themeOrStyleChanged) {
        const isDark = nextDs.themeMode === 'dark' || nextDs.visualStyles.includes('dark_ui');
        nextPages = present.pages.map((p) => ({
          ...p,
          elements: p.elements.map((el) => ({
            ...el,
            appearance: {
              ...el.appearance,
              borderRadius: action.patch.radius !== undefined ? (el.type === 'button' ? Math.max(nextDs.radius, 8) : nextDs.radius) : el.appearance.borderRadius,
              shadow: action.patch.shadow !== undefined ? nextDs.shadow : el.appearance.shadow,
              background:
                el.type === 'button' || el.type === 'modal_trigger'
                  ? nextDs.primaryColor
                  : action.patch.themeMode !== undefined || action.patch.visualStyles !== undefined
                  ? el.type === 'hero'
                    ? isDark
                      ? '#17233D'
                      : '#F8FAFC'
                    : isDark
                    ? '#131C31'
                    : '#FFFFFF'
                  : el.appearance.background,
              textColor:
                el.type === 'button' || el.type === 'modal_trigger'
                  ? '#FFFFFF'
                  : action.patch.themeMode !== undefined || action.patch.visualStyles !== undefined
                  ? isDark
                    ? '#F1F5F9'
                    : '#0F172A'
                  : el.appearance.textColor,
              borderColor:
                action.patch.themeMode !== undefined || action.patch.visualStyles !== undefined
                  ? isDark
                    ? '#24314D'
                    : '#E2E8F0'
                  : el.appearance.borderColor,
            },
          })),
        }));
      }
      return pushHistory(state, { ...present, designSystem: nextDs, pages: nextPages });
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

    case 'ADD_PAGE': {
      const idx = present.pages.length;
      const name = action.name?.trim() || `Page ${idx + 1}`;
      const tpl = action.template || 'saas_landing';
      const requestedParent = action.parentId !== undefined ? action.parentId : present.pages[0]?.id || null;
      const parentId = requestedParent && present.pages.some((page) => page.id === requestedParent)
        ? requestedParent
        : null;
      const newPage: SitemapPage = {
        id: uid('page'),
        name,
        slug: '/' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        parentId,
        order: idx,
        showInNav: true,
        description: `${name} page`,
        wireframeTemplate: tpl,
        linksTo: [],
        sitemapPos: { x: 80 + (idx % 3) * 240, y: 240 + Math.floor(idx / 3) * 150 },
        responsiveSettings: {
          mobile: { stackVertical: true, padding: 16 },
          tablet: { stackVertical: false, padding: 24 },
          desktop: { maxWidth: 1120, padding: 32 },
        },
        elements: buildWireframeTemplateElements(tpl, present.designSystem),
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
      const dup: SitemapPage = {
        ...JSON.parse(JSON.stringify(source)),
        id: uid('page'),
        name: `${source.name} Copy`,
        slug: `${source.slug}-copy`,
        order: present.pages.length,
        sitemapPos: { x: source.sitemapPos.x + 40, y: source.sitemapPos.y + 40 },
        elements: source.elements.map((el) => ({ ...JSON.parse(JSON.stringify(el)), id: uid('el') })),
      };
      const synced = syncNavAcrossPages([...present.pages, dup]);
      return pushHistory(state, { ...present, pages: synced, activePageId: dup.id }, []);
    }

    case 'DELETE_PAGE': {
      if (present.pages.length <= 1 || !present.pages.some((page) => page.id === action.pageId)) return state;
      const remaining = present.pages
        .filter((p) => p.id !== action.pageId)
        .map((p) => ({
          ...p,
          parentId: p.parentId === action.pageId ? null : p.parentId,
          linksTo: p.linksTo.filter((id) => id !== action.pageId),
        }));
      const synced = syncNavAcrossPages(remaining);
      const nextActive = present.activePageId === action.pageId ? synced[0].id : present.activePageId;
      return pushHistory(state, { ...present, pages: synced, activePageId: nextActive }, []);
    }

    case 'TOGGLE_PAGE_LINK': {
      if (
        action.fromPageId === action.toPageId ||
        !present.pages.some((page) => page.id === action.fromPageId) ||
        !present.pages.some((page) => page.id === action.toPageId)
      ) return state;
      const nextPages = present.pages.map((p) => {
        if (p.id !== action.fromPageId) return p;
        const exists = p.linksTo.includes(action.toPageId);
        return {
          ...p,
          linksTo: exists ? p.linksTo.filter((id) => id !== action.toPageId) : [...p.linksTo, action.toPageId],
        };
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
      const bottomY = page.elements.reduce((m, e) => Math.max(m, e.frame.y + e.frame.height + 16), 24);
      const defaultEl = createElementFromType(action.elementType, {}, present.designSystem);
      const orientation = present.metadata.orientation || 'landscape';
      const maxArtboardW = orientation === 'portrait' ? 440 : defaultEl.frame.width;
      const newEl = createElementFromType(
        action.elementType,
        {
          ...action.overrides,
          frame: {
            x: action.x ?? action.overrides?.frame?.x ?? (orientation === 'portrait' ? 20 : 24),
            y: action.y ?? action.overrides?.frame?.y ?? bottomY,
            width: action.overrides?.frame?.width ?? Math.min(defaultEl.frame.width, maxArtboardW),
            height: action.overrides?.frame?.height ?? defaultEl.frame.height,
          },
        },
        present.designSystem,
        maxZ + 1
      );
      const nextProject = mutateActivePageElements(present, (els) => [...els, newEl]);
      return pushHistory(state, syncProjectNav(nextProject), [newEl.id]);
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
      const nextProject = mutateActivePageElements(present, (els) =>
        els.filter((el) => !state.selectedIds.includes(el.id) || el.locked)
      );
      return pushHistory(state, nextProject, []);
    }

    case 'DUPLICATE_SELECTED': {
      if (state.selectedIds.length === 0) return state;
      const page = getActivePage(present);
      let maxZ = page.elements.reduce((m, e) => Math.max(m, e.zIndex), 0);
      const createdIds: string[] = [];
      const clones: CanvasElement[] = page.elements
        .filter((el) => state.selectedIds.includes(el.id))
        .map((el) => {
          maxZ += 1;
          const id = uid('el');
          createdIds.push(id);
          return {
            ...JSON.parse(JSON.stringify(el)),
            id,
            name: `${el.name} Copy`,
            zIndex: maxZ,
            frame: { ...el.frame, x: el.frame.x + 24, y: el.frame.y + 24 },
          };
        });
      const nextProject = mutateActivePageElements(present, (els) => [...els, ...clones]);
      return pushHistory(state, nextProject, createdIds);
    }

    case 'COPY_SELECTED': {
      if (state.selectedIds.length === 0) return state;
      const page = getActivePage(present);
      const copied = page.elements
        .filter((el) => state.selectedIds.includes(el.id))
        .map((el) => JSON.parse(JSON.stringify(el)));
      return { ...state, clipboard: copied };
    }

    case 'PASTE_CLIPBOARD': {
      if (state.clipboard.length === 0) return state;
      const page = getActivePage(present);
      let maxZ = page.elements.reduce((m, e) => Math.max(m, e.zIndex), 0);
      const pastedIds: string[] = [];
      const pasted: CanvasElement[] = state.clipboard.map((el) => {
        maxZ += 1;
        const id = uid('el');
        pastedIds.push(id);
        return {
          ...JSON.parse(JSON.stringify(el)),
          id,
          zIndex: maxZ,
          frame: { ...el.frame, x: el.frame.x + 28, y: el.frame.y + 28 },
        };
      });
      const nextProject = mutateActivePageElements(present, (els) => [...els, ...pasted]);
      return pushHistory(state, nextProject, pastedIds);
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
      const { id: _id, zIndex: _z, groupId: _g, ...tpl } = JSON.parse(JSON.stringify(source)) as CanvasElement;
      const newComp: ReusableComponent = {
        id: uid('rc'),
        name: action.name.trim() || source.name,
        category: action.category || 'Custom',
        createdAt: new Date().toISOString(),
        template: tpl,
      };
      return pushHistory(state, {
        ...present,
        reusableComponents: [newComp, ...present.reusableComponents],
      });
    }

    case 'INSERT_REUSABLE_COMPONENT': {
      const comp = present.reusableComponents.find((c) => c.id === action.componentId);
      if (!comp) return state;
      const page = getActivePage(present);
      const maxZ = page.elements.reduce((m, e) => Math.max(m, e.zIndex), 0);
      const bottomY = page.elements.reduce((m, e) => Math.max(m, e.frame.y + e.frame.height + 16), 24);
      const instance: CanvasElement = {
        ...JSON.parse(JSON.stringify(comp.template)),
        id: uid('el'),
        zIndex: maxZ + 1,
        frame: { ...comp.template.frame, y: bottomY },
      };
      const nextProject = mutateActivePageElements(present, (els) => [...els, instance]);
      return pushHistory(state, nextProject, [instance.id]);
    }

    case 'DELETE_REUSABLE_COMPONENT':
      return pushHistory(state, {
        ...present,
        reusableComponents: present.reusableComponents.filter((c) => c.id !== action.componentId),
      });

    case 'UPDATE_APPROVAL':
      return pushHistory(state, {
        ...present,
        approval: { ...present.approval, ...action.patch },
      });

    case 'APPLY_AI_OPERATIONS': {
      let working = JSON.parse(JSON.stringify(present)) as ProjectState;

      for (const op of action.operations) {
        if (op.type === 'update_design_system') {
          const nextDs = { ...working.designSystem };
          if (op.baseSystem && DESIGN_SYSTEM_PRESETS[op.baseSystem]) {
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
          if (typeof op.radius === 'number') nextDs.radius = Math.max(0, Math.min(24, op.radius));
          if (op.shadow) nextDs.shadow = op.shadow;
          if (typeof op.spacingUnit === 'number') nextDs.spacingUnit = op.spacingUnit;
          if (op.fontFamily) nextDs.fontFamily = op.fontFamily;
          working.designSystem = nextDs;

          const isDark = nextDs.themeMode === 'dark' || nextDs.visualStyles.includes('dark_ui');
          working.pages = working.pages.map((p) => ({
            ...p,
            elements: p.elements.map((el) => ({
              ...el,
              appearance: {
                ...el.appearance,
                borderRadius: el.type === 'button' ? Math.max(nextDs.radius, 8) : nextDs.radius,
                shadow: nextDs.shadow,
                background:
                  el.type === 'button' || el.type === 'modal_trigger'
                    ? nextDs.primaryColor
                    : el.type === 'hero'
                    ? isDark
                      ? '#17233D'
                      : '#F8FAFC'
                    : isDark
                    ? '#131C31'
                    : '#FFFFFF',
                textColor: el.type === 'button' || el.type === 'modal_trigger' ? '#FFFFFF' : isDark ? '#F1F5F9' : '#0F172A',
                borderColor: isDark ? '#24314D' : '#E2E8F0',
              },
            })),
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
                  width: typeof op.width === 'number' && op.width > 0 ? Math.max(40, Math.min(1080, Math.round(op.width))) : el.frame.width,
                  height: typeof op.height === 'number' && op.height > 0 ? Math.max(32, Math.min(900, Math.round(op.height))) : el.frame.height,
                  x: typeof op.x === 'number' && op.x > 0 ? Math.max(0, Math.min(1040, Math.round(op.x))) : el.frame.x,
                  y: typeof op.y === 'number' && op.y > 0 ? Math.max(0, Math.round(op.y)) : el.frame.y,
                },
                layout: {
                  ...el.layout,
                  padding: typeof op.padding === 'number' && op.padding >= 0 ? Math.max(0, Math.min(64, Math.round(op.padding))) : el.layout.padding,
                  gap: typeof op.gap === 'number' && op.gap >= 0 ? Math.max(0, Math.min(64, Math.round(op.gap))) : el.layout.gap,
                  gridCols: typeof op.gridCols === 'number' && op.gridCols > 0 ? Math.max(1, Math.min(6, Math.round(op.gridCols))) : el.layout.gridCols,
                  flexDirection: op.flexDirection || el.layout.flexDirection,
                },
                appearance: {
                  ...el.appearance,
                  borderRadius:
                    typeof op.borderRadius === 'number' && op.borderRadius >= 0
                      ? Math.max(0, Math.min(36, Math.round(op.borderRadius)))
                      : el.appearance.borderRadius,
                  background: op.background || el.appearance.background,
                  textColor: op.textColor || el.appearance.textColor,
                  borderColor: op.borderColor || el.appearance.borderColor,
                  borderWidth:
                    typeof op.borderWidth === 'number' && op.borderWidth >= 0
                      ? Math.max(0, Math.min(8, Math.round(op.borderWidth)))
                      : el.appearance.borderWidth,
                  shadow: op.shadow || el.appearance.shadow,
                  fontSize: typeof op.fontSize === 'number' && op.fontSize > 0 ? Math.max(10, Math.min(48, Math.round(op.fontSize))) : el.appearance.fontSize,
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
            const sorted = [...els].sort((a, b) => a.frame.y - b.frame.y || a.frame.x - b.frame.x);
            let curY = 20;
            return sorted.map((el) => {
              const updated = {
                ...el,
                frame: { ...el.frame, x: 24, y: curY },
                layout: { ...el.layout, padding: pad, gap },
              };
              curY += el.frame.height + gap;
              return updated;
            });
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

    case 'UPDATE_GIS_CONFIG': {
      if (!present.gis) return state;
      const nextGis: GISProjectConfig = { ...present.gis, ...action.patch };
      return pushHistory(state, {
        ...present,
        gis: nextGis,
        metadata: {
          ...present.metadata,
          selectedLayout: nextGis.mapLayout,
          requiredFeatures: nextGis.enabledGISFeatures.map((f) => f.replace(/_/g, ' ')),
        },
      });
    }

    case 'SET_GIS_VIEWPORT': {
      if (!present.gis) return state;
      return {
        ...state,
        present: {
          ...present,
          gis: {
            ...present.gis,
            center: action.center,
            zoom: action.zoom,
          },
        },
      };
    }

    case 'ADD_GIS_LAYER': {
      if (!present.gis) return state;
      return pushHistory(state, {
        ...present,
        gis: {
          ...present.gis,
          layers: [...present.gis.layers, action.layer],
        },
      });
    }

    case 'UPDATE_GIS_LAYER': {
      if (!present.gis) return state;
      return pushHistory(state, {
        ...present,
        gis: {
          ...present.gis,
          layers: present.gis.layers.map((l) =>
            l.id === action.layerId ? { ...l, ...action.patch } : l
          ),
        },
      });
    }

    case 'DELETE_GIS_LAYER': {
      if (!present.gis || present.gis.layers.length <= 1) return state;
      return pushHistory(state, {
        ...present,
        gis: {
          ...present.gis,
          layers: present.gis.layers.filter((l) => l.id !== action.layerId),
        },
      });
    }

    case 'REORDER_GIS_LAYER': {
      if (!present.gis) return state;
      const sorted = [...present.gis.layers].sort((a, b) => a.zIndex - b.zIndex);
      const idx = sorted.findIndex((l) => l.id === action.layerId);
      if (idx === -1) return state;
      const swapIdx = action.direction === 'up' ? idx + 1 : idx - 1;
      if (swapIdx < 0 || swapIdx >= sorted.length) return state;
      const temp = sorted[idx];
      sorted[idx] = sorted[swapIdx];
      sorted[swapIdx] = temp;
      const normalized = sorted.map((l, i) => ({ ...l, zIndex: i + 1 }));
      return pushHistory(state, {
        ...present,
        gis: {
          ...present.gis,
          layers: normalized,
        },
      });
    }

    case 'ADD_GIS_FEATURE': {
      if (!present.gis) return state;
      return pushHistory(state, {
        ...present,
        gis: {
          ...present.gis,
          layers: present.gis.layers.map((l) =>
            l.id === action.layerId
              ? { ...l, features: [...l.features, action.feature] }
              : l
          ),
        },
      });
    }

    case 'UPDATE_GIS_FEATURE': {
      if (!present.gis) return state;
      return pushHistory(state, {
        ...present,
        gis: {
          ...present.gis,
          layers: present.gis.layers.map((l) =>
            l.id === action.layerId
              ? {
                  ...l,
                  features: l.features.map((f) =>
                    f.id === action.featureId ? { ...f, ...action.patch } : f
                  ),
                }
              : l
          ),
        },
      });
    }

    case 'DELETE_GIS_FEATURE': {
      if (!present.gis) return state;
      return pushHistory(state, {
        ...present,
        gis: {
          ...present.gis,
          layers: present.gis.layers.map((l) =>
            l.id === action.layerId
              ? { ...l, features: l.features.filter((f) => f.id !== action.featureId) }
              : l
          ),
        },
      });
    }

    case 'UPDATE_CODE_FILE': {
      if (!present.codeProject) return state;
      const existing = present.codeProject.files[action.path];
      if (!existing) return state;
      const updatedFile: CodeFileEntry = {
        ...existing,
        content: action.content,
        size: action.content.length,
      };
      return pushHistory(state, {
        ...present,
        codeProject: {
          ...present.codeProject,
          files: {
            ...present.codeProject.files,
            [action.path]: updatedFile,
          },
          analysis: action.analysis ?? present.codeProject.analysis,
        },
      });
    }

    case 'CREATE_CODE_FILE': {
      if (!present.codeProject) return state;
      return pushHistory(state, {
        ...present,
        codeProject: {
          ...present.codeProject,
          files: {
            ...present.codeProject.files,
            [action.file.path]: action.file,
          },
          analysis: action.analysis ?? present.codeProject.analysis,
        },
      });
    }

    case 'DELETE_CODE_FILE': {
      if (!present.codeProject || !present.codeProject.files[action.path]) return state;
      const nextFiles = { ...present.codeProject.files };
      delete nextFiles[action.path];
      return pushHistory(state, {
        ...present,
        codeProject: {
          ...present.codeProject,
          files: nextFiles,
          analysis: action.analysis ?? present.codeProject.analysis,
        },
      });
    }

    case 'RENAME_CODE_FILE': {
      if (!present.codeProject || !present.codeProject.files[action.oldPath]) return state;
      if (present.codeProject.files[action.newPath]) return state;
      const nextFiles = { ...present.codeProject.files };
      const target = nextFiles[action.oldPath];
      delete nextFiles[action.oldPath];
      nextFiles[action.newPath] = { ...target, path: action.newPath };
      return pushHistory(state, {
        ...present,
        codeProject: {
          ...present.codeProject,
          files: nextFiles,
          analysis: action.analysis ?? present.codeProject.analysis,
        },
      });
    }

    case 'SET_CODE_ANALYSIS': {
      if (!present.codeProject) return state;
      return {
        ...state,
        present: {
          ...present,
          codeProject: {
            ...present.codeProject,
            analysis: action.analysis,
          },
        },
      };
    }

    case 'UPDATE_CODE_ENV': {
      if (!present.codeProject) return state;
      return pushHistory(state, {
        ...present,
        codeProject: {
          ...present.codeProject,
          envVars: action.envVars,
        },
      });
    }

    case 'CREATE_CODE_BACKUP': {
      if (!present.codeProject) return state;
      const snap = {
        id: uid('bak'),
        label: action.label.trim() || `Snapshot ${present.codeProject.backups.length + 1}`,
        createdAt: new Date().toISOString(),
        files: JSON.parse(JSON.stringify(present.codeProject.files)) as Record<string, CodeFileEntry>,
      };
      return {
        ...state,
        present: {
          ...present,
          codeProject: {
            ...present.codeProject,
            backups: [snap, ...present.codeProject.backups.slice(0, 14)],
          },
        },
      };
    }

    case 'RESTORE_CODE_SNAPSHOT': {
      if (!present.codeProject) return state;
      const sourceFiles =
        action.backupId === 'original'
          ? present.codeProject.originalFiles
          : present.codeProject.backups.find((b) => b.id === action.backupId)?.files;
      if (!sourceFiles) return state;
      // Preserve current state in backup list before restoring
      const preRestoreBackup = {
        id: uid('bak'),
        label: 'Before restore',
        createdAt: new Date().toISOString(),
        files: JSON.parse(JSON.stringify(present.codeProject.files)) as Record<string, CodeFileEntry>,
      };
      return pushHistory(state, {
        ...present,
        codeProject: {
          ...present.codeProject,
          files: JSON.parse(JSON.stringify(sourceFiles)) as Record<string, CodeFileEntry>,
          backups: [preRestoreBackup, ...present.codeProject.backups.slice(0, 14)],
          analysis: action.analysis ?? present.codeProject.analysis,
        },
      });
    }

    default:
      return state;
  }
}

function syncProjectNav(project: ProjectState): ProjectState {
  return {
    ...project,
    pages: syncNavAcrossPages(project.pages),
  };
}
