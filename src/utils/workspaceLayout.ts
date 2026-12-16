export type WorkspaceLayoutMode = 'wide' | 'medium' | 'compact';
export type PanelPresentation = 'docked' | 'overlay' | 'sheet';

export interface WorkspaceLayout {
  mode: WorkspaceLayoutMode;
  leftPanel: PanelPresentation;
  rightPanel: PanelPresentation;
  bottomPanel: PanelPresentation;
  showPersistentToolRail: boolean;
  canvasPriority: 'balanced' | 'high' | 'maximum';
  minTouchTargetPx: 44;
}

/**
 * Resolves presentation only. It must never alter document geometry or project data.
 * Breakpoints are CSS viewport pixels, not physical device pixels.
 */
export function resolveWorkspaceLayout(viewportWidth: number): WorkspaceLayout {
  const width = Number.isFinite(viewportWidth) ? Math.max(0, viewportWidth) : 0;

  if (width >= 1200) {
    return {
      mode: 'wide',
      leftPanel: 'docked',
      rightPanel: 'docked',
      bottomPanel: 'docked',
      showPersistentToolRail: false,
      canvasPriority: 'balanced',
      minTouchTargetPx: 44,
    };
  }

  if (width >= 768) {
    return {
      mode: 'medium',
      leftPanel: 'overlay',
      rightPanel: 'overlay',
      bottomPanel: 'docked',
      showPersistentToolRail: true,
      canvasPriority: 'high',
      minTouchTargetPx: 44,
    };
  }

  return {
    mode: 'compact',
    leftPanel: 'sheet',
    rightPanel: 'sheet',
    bottomPanel: 'sheet',
    showPersistentToolRail: true,
    canvasPriority: 'maximum',
    minTouchTargetPx: 44,
  };
}
