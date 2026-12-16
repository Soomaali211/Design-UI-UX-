import { WorkspacePreviewMode, BottomWorkspaceTab } from '../types/studio';

export type AndroidBackAction =
  | 'close_handoff'
  | 'close_settings'
  | 'close_ai_drawer'
  | 'exit_preview'
  | 'close_bottom_fullscreen'
  | 'close_bottom_panel'
  | 'close_right_panel'
  | 'close_left_panel'
  | 'return_to_projects'
  | 'exit_app';

export interface AndroidBackContext {
  handoffOpen: boolean;
  settingsOpen: boolean;
  aiDrawerOpen: boolean;
  previewMode: WorkspacePreviewMode;
  bottomFullscreen: 'none' | BottomWorkspaceTab;
  bottomOpen: boolean;
  rightOpen: boolean;
  leftOpen: boolean;
  screen: 'new_project' | 'canvas';
}

/** Resolve Android system Back in a predictable, least-destructive order. */
export function resolveAndroidBackAction(context: AndroidBackContext): AndroidBackAction {
  if (context.handoffOpen) return 'close_handoff';
  if (context.settingsOpen) return 'close_settings';
  if (context.aiDrawerOpen) return 'close_ai_drawer';
  if (context.previewMode !== 'canvas') return 'exit_preview';
  if (context.bottomFullscreen !== 'none') return 'close_bottom_fullscreen';
  if (context.bottomOpen) return 'close_bottom_panel';
  if (context.rightOpen) return 'close_right_panel';
  if (context.leftOpen) return 'close_left_panel';
  if (context.screen === 'canvas') return 'return_to_projects';
  return 'exit_app';
}
