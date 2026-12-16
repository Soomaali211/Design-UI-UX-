import { WorkspaceState } from '../types/studio';

const WORKSPACE_STORAGE_KEY = 'forma_studio_workspace_v3';

export function getDefaultWorkspaceState(viewportWidth = 1280): WorkspaceState {
  const isCompact = viewportWidth < 1024;
  const isNarrow = viewportWidth < 768;

  return {
    leftOpen: !isCompact,
    leftWidth: 256,
    leftSection: 'components',
    rightOpen: !isCompact,
    rightWidth: 304,
    bottomOpen: !isNarrow && viewportWidth >= 1024,
    bottomHeight: 192,
    bottomTab: 'pages',
    bottomFullscreen: 'none',
    panelOrder: 'standard',
    bottomDockPosition: 'bottom',
    activeTool: 'select',
    canvasMode: 'design',
    previewMode: 'canvas',
    zoom: isNarrow ? 0.42 : isCompact ? 0.62 : 0.78,
    panOffset: { x: 0, y: 0 },
    showGrid: true,
    showRulers: !isNarrow,
    showGuides: true,
    snapToGrid: true,
    isFullscreenCanvas: false,
    selectionTarget: 'canvas',
  };
}

export function loadWorkspaceState(): WorkspaceState {
  const width = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const defaults = getDefaultWorkspaceState(width);
  try {
    const raw = localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    return {
      ...defaults,
      ...parsed,
      leftWidth: clamp(typeof parsed.leftWidth === 'number' ? parsed.leftWidth : defaults.leftWidth, 216, 380),
      rightWidth: clamp(typeof parsed.rightWidth === 'number' ? parsed.rightWidth : defaults.rightWidth, 256, 420),
      bottomHeight: clamp(typeof parsed.bottomHeight === 'number' ? parsed.bottomHeight : defaults.bottomHeight, 132, 420),
      zoom: clamp(typeof parsed.zoom === 'number' ? parsed.zoom : defaults.zoom, 0.3, 1.6),
      panOffset:
        parsed.panOffset && typeof parsed.panOffset.x === 'number' && typeof parsed.panOffset.y === 'number'
          ? parsed.panOffset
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
    localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(state));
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
