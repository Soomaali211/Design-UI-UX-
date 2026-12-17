import { WorkspaceState } from '../types/studio';

const WORKSPACE_STORAGE_KEY = 'forma_studio_workspace_v3';

type ViewportBucket = 'compact' | 'medium' | 'wide';
const BUCKET_RANK: Record<ViewportBucket, number> = { compact: 0, medium: 1, wide: 2 };

function getViewportBucket(width: number): ViewportBucket {
  if (width < 768) return 'compact';
  if (width < 1200) return 'medium';
  return 'wide';
}

export function getDefaultWorkspaceState(viewportWidth = 1280): WorkspaceState {
  const isOverlay = viewportWidth < 1200;
  const isNarrow = viewportWidth < 768;

  return {
    leftOpen: !isOverlay,
    leftWidth: 276,
    leftSection: 'components',
    rightOpen: !isOverlay,
    rightWidth: 304,
    bottomOpen: false,
    bottomHeight: 192,
    bottomTab: 'pages',
    bottomFullscreen: 'none',
    panelOrder: 'standard',
    bottomDockPosition: 'bottom',
    activeTool: 'select',
    canvasMode: 'design',
    previewMode: 'canvas',
    zoom: isNarrow ? 0.28 : isOverlay ? 0.6 : 0.7,
    panOffset: { x: 0, y: 0 },
    showGrid: true,
    showRulers: !isNarrow,
    showGuides: true,
    snapToGrid: true,
    showMinimap: !isOverlay,
    canvasBackground: '#E5E7EB',
    isFullscreenCanvas: false,
    selectionTarget: 'canvas',
  };
}

export function loadWorkspaceState(): WorkspaceState {
  const width = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const isOverlay = width < 1200;
  const isNarrow = width < 768;
  const defaults = getDefaultWorkspaceState(width);
  try {
    const raw = localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<WorkspaceState> & { _viewportBucket?: ViewportBucket };
    const { _viewportBucket: savedBucket, ...rest } = parsed;
    const currentBucket = getViewportBucket(width);
    const narrowedFromLarger =
      Boolean(savedBucket && BUCKET_RANK[savedBucket] > BUCKET_RANK[currentBucket]);
    const bothSidebarsOpen = Boolean(rest.leftOpen && rest.rightOpen);
    const shouldResetViewport = narrowedFromLarger || (isNarrow && typeof rest.zoom === 'number' && rest.zoom > 0.45);
    return {
      ...defaults,
      ...rest,
      leftOpen: isNarrow || (isOverlay && (bothSidebarsOpen || narrowedFromLarger)) ? false : Boolean(rest.leftOpen ?? defaults.leftOpen),
      rightOpen: isNarrow || (isOverlay && (bothSidebarsOpen || narrowedFromLarger)) ? false : Boolean(rest.rightOpen ?? defaults.rightOpen),
      bottomOpen: isNarrow || narrowedFromLarger ? false : Boolean(rest.bottomOpen ?? defaults.bottomOpen),
      showRulers: isNarrow ? false : Boolean(rest.showRulers ?? defaults.showRulers),
      showMinimap: isNarrow ? false : Boolean(rest.showMinimap ?? defaults.showMinimap),
      leftWidth: clamp(typeof rest.leftWidth === 'number' ? rest.leftWidth : defaults.leftWidth, 216, 380),
      rightWidth: clamp(typeof rest.rightWidth === 'number' ? rest.rightWidth : defaults.rightWidth, 256, 420),
      bottomHeight: clamp(typeof rest.bottomHeight === 'number' ? rest.bottomHeight : defaults.bottomHeight, 132, 420),
      zoom: shouldResetViewport
        ? defaults.zoom
        : clamp(typeof rest.zoom === 'number' ? rest.zoom : defaults.zoom, 0.15, 3),
      panOffset:
        !shouldResetViewport &&
        rest.panOffset &&
        typeof rest.panOffset.x === 'number' &&
        typeof rest.panOffset.y === 'number'
          ? rest.panOffset
          : defaults.panOffset,
      bottomFullscreen: 'none',
      isFullscreenCanvas: false,
    };
  } catch {
    return defaults;
  }
}

export function saveWorkspaceState(state: WorkspaceState): void {
  try {
    const width = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const payload = { ...state, _viewportBucket: getViewportBucket(width) };
    localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota errors
  }
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

/**
 * Keep the inspector target consistent when history/page changes clear selection.
 */
export function normalizeSelectionTarget(
  target: WorkspaceState['selectionTarget'],
  selectedCount: number
): WorkspaceState['selectionTarget'] {
  return target === 'element' && selectedCount === 0 ? 'canvas' : target;
}
