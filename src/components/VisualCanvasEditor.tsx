import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CopyPlus,
  MessageSquare,
  Monitor,
  Plus,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import {
  BaseDesignSystem,
  CanvasComment,
  CanvasElement,
  CanvasToolId,
  DesignSystemConfig,
  ElementType,
  ProjectState,
  SavedProjectSummary,
  SitemapPage,
  WorkspaceState,
} from '../types/studio';
import { DESIGN_SYSTEM_PRESETS } from '../utils/defaults';
import { StudioAction } from '../utils/studioReducer';
import { BottomWorkspacePanel } from './BottomWorkspacePanel';
import { CanvasElementRenderer } from './CanvasElementRenderer';
import { LeftNavigationPanel } from './LeftNavigationPanel';
import { PropertiesInspector } from './PropertiesInspector';
import { PrototypeModeView } from './PrototypeModeView';
import { ResponsiveEditorView } from './ResponsiveEditorView';
import { SitemapBuilderView } from './SitemapBuilderView';
import { StudioTopToolbar } from './StudioTopToolbar';
import { WireframeDesignerView } from './WireframeDesignerView';
import { resolveWorkspaceLayout } from '../utils/workspaceLayout';
import { resolveMarqueeSelection, restoreMarqueeSelection } from '../utils/canvasSelection';
import { clientPointToCanvas } from '../utils/canvasCoordinates';

interface VisualCanvasEditorProps {
  project: ProjectState;
  activePage: SitemapPage;
  selectedIds: string[];
  hasClipboard: boolean;
  workspace: WorkspaceState;
  savedProjects: SavedProjectSummary[];
  canUndo: boolean;
  canRedo: boolean;
  saveFlash: boolean;
  aiDrawerOpen: boolean;
  dispatch: React.Dispatch<StudioAction>;
  onUpdateWorkspace: (patch: Partial<WorkspaceState>) => void;
  onRestoreDefaultWorkspace: () => void;
  onSaveProject: () => void;
  onOpenNewProjectHub: () => void;
  onLoadProject: (id: string) => void;
  onDeleteSavedProject: (id: string) => void;
  onToggleAiDrawer: () => void;
  onOpenHandoff: () => void;
  onOpenSettings?: () => void;
}

const TEMPLATE_LABELS: Record<string, string> = {
  saas_landing: 'SaaS Landing',
  dashboard: 'Analytics Dashboard',
  storefront: 'E-Commerce Storefront',
  blank: 'Custom Blank',
};

export const VisualCanvasEditor: React.FC<VisualCanvasEditorProps> = ({
  project,
  activePage,
  selectedIds,
  hasClipboard,
  workspace,
  savedProjects,
  canUndo,
  canRedo,
  saveFlash,
  aiDrawerOpen,
  dispatch,
  onUpdateWorkspace,
  onRestoreDefaultWorkspace,
  onSaveProject,
  onOpenNewProjectHub,
  onLoadProject,
  onDeleteSavedProject,
  onToggleAiDrawer,
  onOpenHandoff,
  onOpenSettings,
}) => {
  const [viewportWidth, setViewportWidth] = useState(() => typeof window === 'undefined' ? 1280 : window.innerWidth);
  const [guides, setGuides] = useState<{ x: number | null; y: number | null }>({ x: null, y: null });
  const [spacePressed, setSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [draftComment, setDraftComment] = useState<{ x: number; y: number; text: string } | null>(null);
  const [openCommentId, setOpenCommentId] = useState<string | null>(null);
  const [selectionRect, setSelectionRect] = useState<{ x: number; y: number; width: number; height: number } | null>(null);

  useEffect(() => {
    const updateViewportWidth = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', updateViewportWidth);
    return () => window.removeEventListener('resize', updateViewportWidth);
  }, []);

  const workspaceLayout = resolveWorkspaceLayout(viewportWidth);

  const viewportRef = useRef<HTMLDivElement>(null);
  const artboardRef = useRef<HTMLDivElement>(null);
  const panStartRef = useRef<{ clientX: number; clientY: number; origX: number; origY: number } | null>(null);
  const selectionStartRef = useRef<{ clientX: number; clientY: number; baseIds: string[]; additive: boolean; baseTarget: WorkspaceState['selectionTarget'] } | null>(null);
  const suppressArtboardClickRef = useRef(false);
  const dragInfo = useRef<{
    mode: 'move' | 'resize';
    handle?: string;
    elementId: string;
    startX: number;
    startY: number;
    origFrames: Map<string, CanvasElement['frame']>;
  } | null>(null);

  const selectedElements = activePage.elements.filter((el) => selectedIds.includes(el.id));
  const orientation = project.metadata.orientation || 'landscape';
  const artboardWidth = orientation === 'portrait' ? 480 : 1120;
  const artboardHeight = Math.max(
    orientation === 'portrait' ? 860 : 920,
    activePage.elements.reduce((m, e) => Math.max(m, e.frame.y + e.frame.height + 120), 820)
  );

  const handleSelectTool = (tool: CanvasToolId) => {
    const patch: Partial<WorkspaceState> = {
      activeTool: tool,
      previewMode: 'canvas',
    };
    if (tool === 'components') {
      patch.leftOpen = true;
      patch.leftSection = 'components';
    }
    onUpdateWorkspace(patch);
  };

  const handleFitToScreen = () => {
    const el = viewportRef.current;
    if (!el) return;
    const availW = Math.max(240, el.clientWidth - 64);
    const nextZoom = Math.max(0.32, Math.min(1.1, Number((availW / artboardWidth).toFixed(2))));
    onUpdateWorkspace({ zoom: nextZoom, panOffset: { x: 0, y: 0 } });
  };

  // Keyboard shortcuts for Tools, Zoom, Undo/Redo, Selection & Nudge
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const isEditable = Boolean(
        target?.isContentEditable ||
        target?.closest('[contenteditable="true"]') ||
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT'
      );
      const isInteractiveControl = Boolean(
        tag === 'BUTTON' ||
        tag === 'A' ||
        target?.getAttribute('role') === 'button' ||
        target?.closest('[role="button"]')
      );
      if (isEditable || isInteractiveControl) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setSpacePressed(true);
        return;
      }

      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      if (mod && key === 'z' && !e.shiftKey) {
        e.preventDefault();
        dispatch({ type: 'UNDO' });
      } else if ((mod && key === 'z' && e.shiftKey) || (mod && key === 'y')) {
        e.preventDefault();
        dispatch({ type: 'REDO' });
      } else if (mod && key === 'c') {
        e.preventDefault();
        dispatch({ type: 'COPY_SELECTED' });
      } else if (mod && key === 'v') {
        e.preventDefault();
        dispatch({ type: 'PASTE_CLIPBOARD' });
      } else if (mod && key === 'd') {
        e.preventDefault();
        dispatch({ type: 'DUPLICATE_SELECTED' });
      } else if (mod && key === 'g') {
        e.preventDefault();
        dispatch({ type: e.shiftKey ? 'UNGROUP_SELECTED' : 'GROUP_SELECTED' });
      } else if (mod && (key === '=' || key === '+')) {
        e.preventDefault();
        onUpdateWorkspace({ zoom: Math.min(1.6, Number((workspace.zoom + 0.1).toFixed(2))) });
      } else if (mod && key === '-') {
        e.preventDefault();
        onUpdateWorkspace({ zoom: Math.max(0.3, Number((workspace.zoom - 0.1).toFixed(2))) });
      } else if (mod && key === '0') {
        e.preventDefault();
        onUpdateWorkspace({ zoom: 1, panOffset: { x: 0, y: 0 } });
      } else if (!mod && !e.altKey) {
        if (key === 'v') handleSelectTool('select');
        else if (key === 'm') handleSelectTool('move');
        else if (key === 'h') handleSelectTool('pan');
        else if (key === 'f') handleSelectTool('frame');
        else if (key === 't') handleSelectTool('text');
        else if (key === 'r') handleSelectTool('shapes');
        else if (key === 'i') handleSelectTool('image');
        else if (key === 'c') handleSelectTool('components');
        else if (key === 'n') handleSelectTool('comment');
        else if (e.key === 'Delete' || e.key === 'Backspace') {
          if (selectedIds.length > 0) {
            e.preventDefault();
            dispatch({ type: 'DELETE_SELECTED' });
          }
        } else if (e.key === 'Escape') {
          setDraftComment(null);
          setOpenCommentId(null);
          if (workspaceLayout.mode !== 'wide' && workspace.bottomOpen) {
            onUpdateWorkspace({ bottomOpen: false, bottomFullscreen: 'none' });
          } else if (workspaceLayout.mode !== 'wide' && workspace.rightOpen) {
            onUpdateWorkspace({ rightOpen: false });
          } else if (workspaceLayout.mode !== 'wide' && workspace.leftOpen) {
            onUpdateWorkspace({ leftOpen: false });
          } else {
            dispatch({ type: 'CLEAR_SELECTION' });
            onUpdateWorkspace({ selectionTarget: 'canvas', bottomFullscreen: 'none' });
          }
        } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && selectedIds.length > 0) {
          e.preventDefault();
          const step = e.shiftKey ? 10 : 2;
          const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
          const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
          dispatch({ type: 'NUDGE_SELECTED', dx, dy });
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    const onWindowBlur = () => setSpacePressed(false);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [dispatch, selectedIds, workspace.zoom, workspace.leftOpen, workspace.rightOpen, workspace.bottomOpen, workspaceLayout.mode]);

  const captureCanvasPointer = (e: React.PointerEvent) => {
    const viewport = viewportRef.current;
    if (!viewport || !e.isPrimary) return;
    try {
      viewport.setPointerCapture(e.pointerId);
    } catch {
      // Pointer capture may be unavailable after the browser cancels a gesture.
    }
  };

  const startMove = (e: React.PointerEvent, el: CanvasElement) => {
    if (workspace.activeTool === 'pan' || spacePressed) return;
    captureCanvasPointer(e);
    e.stopPropagation();
    const shift = e.shiftKey;

    let activeSel = selectedIds;
    if (!selectedIds.includes(el.id)) {
      const groupIds = el.groupId
        ? activePage.elements.filter((x) => x.groupId === el.groupId).map((x) => x.id)
        : [el.id];
      dispatch({ type: 'SELECT_ELEMENTS', ids: groupIds, append: shift });
      onUpdateWorkspace({ selectionTarget: 'element' });
      activeSel = shift ? Array.from(new Set([...selectedIds, ...groupIds])) : groupIds;
    } else if (shift) {
      dispatch({ type: 'SELECT_ELEMENTS', ids: [el.id], append: true });
      return;
    } else {
      onUpdateWorkspace({ selectionTarget: 'element' });
    }

    if (el.locked) return;

    const origFrames = new Map<string, CanvasElement['frame']>();
    activePage.elements
      .filter((item) => activeSel.includes(item.id) || item.id === el.id)
      .forEach((item) => origFrames.set(item.id, { ...item.frame }));

    dragInfo.current = {
      mode: 'move',
      elementId: el.id,
      startX: e.clientX,
      startY: e.clientY,
      origFrames,
    };
  };

  const startResize = (e: React.PointerEvent, el: CanvasElement, handle: string) => {
    if (el.locked) return;
    captureCanvasPointer(e);
    e.stopPropagation();
    const origFrames = new Map<string, CanvasElement['frame']>();
    origFrames.set(el.id, { ...el.frame });
    dragInfo.current = {
      mode: 'resize',
      handle,
      elementId: el.id,
      startX: e.clientX,
      startY: e.clientY,
      origFrames,
    };
  };

  const onViewportPointerDown = (e: React.PointerEvent) => {
    if (!e.isPrimary) return;
    if (workspace.activeTool === 'pan' || spacePressed || e.button === 1) {
      captureCanvasPointer(e);
      e.preventDefault();
      setIsPanning(true);
      panStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        origX: workspace.panOffset.x,
        origY: workspace.panOffset.y,
      };
      return;
    }

    if ((workspace.activeTool === 'select' || workspace.activeTool === 'move') && e.target === artboardRef.current) {
      captureCanvasPointer(e);
      e.preventDefault();
      selectionStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        baseIds: [...selectedIds],
        additive: e.shiftKey,
        baseTarget: workspace.selectionTarget,
      };
      suppressArtboardClickRef.current = false;
      setSelectionRect({ x: 0, y: 0, width: 0, height: 0 });
    }
  };

  const onCanvasPointerMove = (e: React.PointerEvent) => {
    if (selectionStartRef.current && artboardRef.current) {
      const start = selectionStartRef.current;
      const rect = artboardRef.current.getBoundingClientRect();
      const startPoint = clientPointToCanvas(start.clientX, start.clientY, rect, workspace.zoom);
      const currentPoint = clientPointToCanvas(e.clientX, e.clientY, rect, workspace.zoom);
      const x1 = startPoint.x;
      const y1 = startPoint.y;
      const x2 = currentPoint.x;
      const y2 = currentPoint.y;
      const left = Math.max(0, Math.min(x1, x2));
      const top = Math.max(0, Math.min(y1, y2));
      const right = Math.min(artboardWidth, Math.max(x1, x2));
      const bottom = Math.min(artboardHeight, Math.max(y1, y2));
      const nextRect = { x: left, y: top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
      setSelectionRect(nextRect);

      if (nextRect.width >= 4 || nextRect.height >= 4) {
        const hits = activePage.elements.filter((el) => {
          const frame = el.frame;
          return el.visible && frame.x < right && frame.x + frame.width > left && frame.y < bottom && frame.y + frame.height > top;
        }).map((el) => el.id);
        const nextIds = resolveMarqueeSelection(start.baseIds, hits, start.additive);
        dispatch({ type: 'SELECT_ELEMENTS', ids: nextIds });
        onUpdateWorkspace({ selectionTarget: nextIds.length ? 'element' : 'canvas' });
        suppressArtboardClickRef.current = true;
      }
      return;
    }

    if (panStartRef.current) {
      const dx = e.clientX - panStartRef.current.clientX;
      const dy = e.clientY - panStartRef.current.clientY;
      onUpdateWorkspace({
        panOffset: {
          x: Math.round(panStartRef.current.origX + dx),
          y: Math.round(panStartRef.current.origY + dy),
        },
      });
      return;
    }

    const info = dragInfo.current;
    if (!info) return;

    const dx = (e.clientX - info.startX) / workspace.zoom;
    const dy = (e.clientY - info.startY) / workspace.zoom;
    const snap = (v: number) => (workspace.snapToGrid ? Math.round(v / 8) * 8 : Math.round(v));

    if (info.mode === 'move') {
      let guideX: number | null = null;
      let guideY: number | null = null;

      if (workspace.showGuides) {
        const primaryOrig = info.origFrames.get(info.elementId);
        if (primaryOrig) {
          const candX = snap(Math.max(0, primaryOrig.x + dx));
          const candY = snap(Math.max(0, primaryOrig.y + dy));
          const centerX = candX + primaryOrig.width / 2;
          if (Math.abs(centerX - artboardWidth / 2) < 10) guideX = artboardWidth / 2;
          for (const other of activePage.elements) {
            if (info.origFrames.has(other.id)) continue;
            if (Math.abs(candX - other.frame.x) < 8) guideX = other.frame.x;
            if (Math.abs(candY - other.frame.y) < 8) guideY = other.frame.y;
          }
        }
      }
      setGuides({ x: guideX, y: guideY });

      info.origFrames.forEach((orig, id) => {
        dispatch({
          type: 'UPDATE_ELEMENT_FRAME',
          id,
          frame: {
            x: snap(Math.max(0, orig.x + dx)),
            y: snap(Math.max(0, orig.y + dy)),
          },
          skipHistory: true,
        });
      });
    } else if (info.mode === 'resize') {
      const orig = info.origFrames.get(info.elementId);
      if (!orig) return;
      const h = info.handle || 'se';
      let { x, y, width, height } = orig;

      if (h.includes('e')) width = snap(Math.max(48, orig.width + dx));
      if (h.includes('s')) height = snap(Math.max(32, orig.height + dy));
      if (h.includes('w')) {
        const nextW = snap(Math.max(48, orig.width - dx));
        x = snap(orig.x + (orig.width - nextW));
        width = nextW;
      }
      if (h.includes('n')) {
        const nextH = snap(Math.max(32, orig.height - dy));
        y = snap(orig.y + (orig.height - nextH));
        height = nextH;
      }
      dispatch({
        type: 'UPDATE_ELEMENT_FRAME',
        id: info.elementId,
        frame: { x, y, width, height },
        skipHistory: true,
      });
    }
  };

  const onCanvasPointerUp = () => {
    if (selectionStartRef.current) {
      selectionStartRef.current = null;
      setSelectionRect(null);
    }
    if (panStartRef.current) {
      panStartRef.current = null;
      setIsPanning(false);
    }
    if (dragInfo.current) {
      const beforeFrames = Array.from(dragInfo.current.origFrames.entries()).map(([id, frame]) => ({ id, frame }));
      dispatch({ type: 'COMMIT_ELEMENT_FRAME_EDIT', beforeFrames });
      dragInfo.current = null;
      setGuides({ x: null, y: null });
    }
  };

  const onCanvasPointerCancel = () => {
    // A cancelled pointer gesture must not be committed as a completed edit.
    // Restore the original document frames and viewport offset without adding
    // an undo entry, then clear every transient gesture state.
    const drag = dragInfo.current;
    if (drag) {
      drag.origFrames.forEach((frame, id) => {
        dispatch({
          type: 'UPDATE_ELEMENT_FRAME',
          id,
          frame,
          skipHistory: true,
        });
      });
      dragInfo.current = null;
    }

    if (panStartRef.current) {
      onUpdateWorkspace({
        panOffset: {
          x: panStartRef.current.origX,
          y: panStartRef.current.origY,
        },
      });
      panStartRef.current = null;
    }

    const selectionStart = selectionStartRef.current;
    if (selectionStart) {
      const restoredSelection = restoreMarqueeSelection(selectionStart.baseIds, selectionStart.baseTarget);
      dispatch({ type: 'SELECT_ELEMENTS', ids: restoredSelection.selectedIds });
      onUpdateWorkspace({ selectionTarget: restoredSelection.selectionTarget });
    }
    selectionStartRef.current = null;
    setSelectionRect(null);
    setIsPanning(false);
    setGuides({ x: null, y: null });
    suppressArtboardClickRef.current = false;
  };

  const handleArtboardClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (suppressArtboardClickRef.current) {
      suppressArtboardClickRef.current = false;
      return;
    }
    if (workspace.activeTool === 'pan' || spacePressed) return;
    if (!artboardRef.current) return;

    const rect = artboardRef.current.getBoundingClientRect();
    const clickPoint = clientPointToCanvas(e.clientX, e.clientY, rect, workspace.zoom);
    const clickX = Math.max(12, Math.round(clickPoint.x));
    const clickY = Math.max(12, Math.round(clickPoint.y));

    if (workspace.activeTool === 'comment') {
      setDraftComment({ x: clickX, y: clickY, text: '' });
      return;
    }

    if (workspace.activeTool === 'frame') {
      dispatch({
        type: 'ADD_ELEMENT',
        elementType: 'section',
        x: clickX,
        y: clickY,
        overrides: { name: 'Frame Container', frame: { x: clickX, y: clickY, width: Math.min(480, artboardWidth - 40), height: 220 } },
      });
      onUpdateWorkspace({ activeTool: 'select', selectionTarget: 'element' });
      return;
    }

    if (workspace.activeTool === 'text') {
      dispatch({
        type: 'ADD_ELEMENT',
        elementType: 'text',
        x: clickX,
        y: clickY,
      });
      onUpdateWorkspace({ activeTool: 'select', selectionTarget: 'element' });
      return;
    }

    if (workspace.activeTool === 'shapes') {
      dispatch({
        type: 'ADD_ELEMENT',
        elementType: 'card',
        x: clickX,
        y: clickY,
        overrides: {
          name: 'Shape Box',
          frame: { x: clickX, y: clickY, width: 220, height: 140 },
          content: { title: 'Surface Shape', subtitle: '', body: '' },
        },
      });
      onUpdateWorkspace({ activeTool: 'select', selectionTarget: 'element' });
      return;
    }

    if (workspace.activeTool === 'image') {
      dispatch({
        type: 'ADD_ELEMENT',
        elementType: 'image',
        x: clickX,
        y: clickY,
      });
      onUpdateWorkspace({ activeTool: 'select', selectionTarget: 'element' });
      return;
    }

    // Default Select/Move click on empty canvas selects the active screen or canvas
    setOpenCommentId(null);
    dispatch({ type: 'CLEAR_SELECTION' });
    onUpdateWorkspace({ selectionTarget: 'screen' });
  };

  const handleDropFromPalette = (e: React.DragEvent) => {
    e.preventDefault();
    const elementType = e.dataTransfer.getData('application/forma-element') as ElementType;
    if (!elementType || !artboardRef.current) return;
    const rect = artboardRef.current.getBoundingClientRect();
    const dropPoint = clientPointToCanvas(e.clientX, e.clientY, rect, workspace.zoom);
    const x = Math.max(8, Math.round(dropPoint.x));
    const y = Math.max(8, Math.round(dropPoint.y));
    dispatch({ type: 'ADD_ELEMENT', elementType, x, y });
    onUpdateWorkspace({ selectionTarget: 'element' });
  };

  const isDarkCanvas =
    workspace.canvasMode === 'design' &&
    (project.designSystem.themeMode === 'dark' || project.designSystem.visualStyles.includes('dark_ui'));
  const dsName = DESIGN_SYSTEM_PRESETS[project.designSystem.baseSystem]?.name || 'Custom';
  const layoutLabel =
    project.metadata.selectedLayout || TEMPLATE_LABELS[activePage.wireframeTemplate] || 'Custom Layout';
  const targetPlatform = project.metadata.targetPlatform || 'web';
  const pageComments: CanvasComment[] = activePage.comments || [];

  const viewportCursorClass =
    workspace.activeTool === 'pan' || spacePressed
      ? isPanning
        ? 'cursor-grabbing'
        : 'cursor-grab'
      : workspace.activeTool === 'comment' ||
        workspace.activeTool === 'frame' ||
        workspace.activeTool === 'text' ||
        workspace.activeTool === 'shapes' ||
        workspace.activeTool === 'image'
      ? 'cursor-crosshair'
      : '';

  const rulerTicksX = Array.from({ length: Math.floor(artboardWidth / 100) + 1 }, (_, i) => i * 100);
  const rulerTicksY = Array.from({ length: Math.floor(artboardHeight / 100) + 1 }, (_, i) => i * 100);

  return (
    <div className="h-full flex flex-col overflow-hidden bg-slate-100">
      {/* 1. TOP TOOLBAR */}
      <StudioTopToolbar
        project={project}
        savedProjects={savedProjects}
        workspace={workspace}
        canUndo={canUndo}
        canRedo={canRedo}
        saveFlash={saveFlash}
        aiDrawerOpen={aiDrawerOpen}
        onUndo={() => dispatch({ type: 'UNDO' })}
        onRedo={() => dispatch({ type: 'REDO' })}
        onSaveProject={onSaveProject}
        onOpenNewProjectHub={onOpenNewProjectHub}
        onLoadProject={onLoadProject}
        onDeleteSavedProject={onDeleteSavedProject}
        onSelectTool={handleSelectTool}
        onUpdateWorkspace={onUpdateWorkspace}
        onFitToScreen={handleFitToScreen}
        onRestoreDefaultWorkspace={onRestoreDefaultWorkspace}
        onToggleAiDrawer={onToggleAiDrawer}
        onOpenHandoff={onOpenHandoff}
        onOpenSettings={onOpenSettings}
      />

      {/* MIDDLE WORKSPACE ROW: Left Nav + Center Canvas + Bottom Panel + Right Inspector */}
      <div
        data-layout-mode={workspaceLayout.mode}
        className="flex-1 flex min-h-0 overflow-hidden relative"
      >
        {/* 2. LEFT NAVIGATION PANEL */}
        <LeftNavigationPanel
          presentation={workspaceLayout.leftPanel}
          project={project}
          activePage={activePage}
          selectedElements={selectedElements}
          workspace={workspace}
          dispatch={dispatch}
          onUpdateWorkspace={onUpdateWorkspace}
          onOpenHandoff={onOpenHandoff}
        />

        {workspaceLayout.mode !== 'wide' && (workspace.leftOpen || workspace.rightOpen) && (
          <button data-touch-target
            type="button"
            aria-label="Close side panels"
            onClick={() => onUpdateWorkspace({ leftOpen: false, rightOpen: false })}
            className="absolute inset-y-0 right-0 z-[35] bg-slate-950/20 backdrop-blur-[1px] cursor-pointer"
            style={{ left: workspaceLayout.mode === 'medium' || viewportWidth >= 640 ? 138 : 48 }}
          />
        )}

        {/* 3. CENTER WORKSPACE + 5. BOTTOM WORKSPACE PANEL */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {workspace.previewMode === 'responsive' ? (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="h-10 px-4 bg-white border-b border-slate-200 flex items-center justify-between text-xs shrink-0">
                <span className="font-semibold text-slate-800">
                  Responsive Preview · {activePage.name}
                </span>
                <button data-touch-target
                  type="button"
                  onClick={() => onUpdateWorkspace({ previewMode: 'canvas' })}
                  className="px-3 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold cursor-pointer"
                >
                  Back to Canvas
                </button>
              </div>
              <div className="flex-1 min-h-0 overflow-hidden">
                <ResponsiveEditorView
                  project={project}
                  activePage={activePage}
                  dispatch={dispatch}
                  onContinueToPrototype={() => onUpdateWorkspace({ previewMode: 'prototype' })}
                />
              </div>
            </div>
          ) : workspace.previewMode === 'prototype' ? (
            <div className="flex-1 min-h-0 overflow-hidden">
              <PrototypeModeView
                project={project}
                onExitToDesign={() => onUpdateWorkspace({ previewMode: 'canvas' })}
                onMarkTested={() => {
                  if (!project.approval.checklist.prototypeTested) {
                    dispatch({
                      type: 'UPDATE_APPROVAL',
                      patch: {
                        checklist: { ...project.approval.checklist, prototypeTested: true },
                      },
                    });
                  }
                }}
              />
            </div>
          ) : (
            <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
              {/* Central Canvas Identity & Design Mode Bar */}
              <div className="bg-white border-b border-slate-200 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="font-display font-bold text-slate-900 truncate">{project.metadata.name}</span>
                  <span className="text-slate-300">·</span>
                  <span className="text-slate-600 truncate">{project.metadata.category}</span>
                  <span className="text-slate-300 hidden sm:inline">·</span>
                  <span className="text-slate-600 hidden sm:inline truncate">Layout: {layoutLabel}</span>
                  <span className="text-slate-300 hidden md:inline">·</span>
                  <span className="text-slate-500 hidden md:inline-flex items-center gap-1 capitalize">
                    {orientation === 'portrait' ? <Smartphone className="w-3 h-3" /> : <Monitor className="w-3 h-3" />}
                    <span>{targetPlatform} ({orientation})</span>
                  </span>
                  <span className="text-slate-300 hidden xl:inline">·</span>
                  <span className="text-slate-500 hidden xl:inline">{dsName}</span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {/* Inline Visual Look | Wireframe Toggle (preserves screen/zoom/selection) */}
                  <div className="flex items-center p-0.5 rounded-md bg-slate-100 border border-slate-200">
                    <button data-touch-target
                      type="button"
                      onClick={() => onUpdateWorkspace({ canvasMode: 'design' })}
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                        workspace.canvasMode === 'design'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Visual Look
                    </button>
                    <button data-touch-target
                      type="button"
                      onClick={() => onUpdateWorkspace({ canvasMode: 'wireframe' })}
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                        workspace.canvasMode === 'wireframe'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Wireframe
                    </button>
                  </div>

                  <button data-touch-target
                    type="button"
                    onClick={() => {
                      dispatch({ type: 'CLEAR_SELECTION' });
                      onUpdateWorkspace({ selectionTarget: 'screen', rightOpen: true });
                    }}
                    className="px-2 py-0.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-700 cursor-pointer"
                  >
                    Screen: {activePage.name}
                  </button>
                </div>
              </div>

              {/* Quick Selection Context Bar */}
              {selectedElements.length > 0 && (
                <div className="bg-blue-50/95 border-b border-blue-200 px-3.5 py-1.5 flex items-center justify-between gap-2 text-xs shrink-0 overflow-x-auto studio-scroll">
                  <span className="font-semibold text-blue-950 whitespace-nowrap truncate">
                    Selected: {selectedElements.length > 1 ? `${selectedElements.length} elements` : selectedElements[0].name}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button data-touch-target
                      type="button"
                      onClick={() => dispatch({ type: 'DUPLICATE_SELECTED' })}
                      className="px-2.5 py-0.5 rounded bg-white border border-blue-200 hover:bg-blue-100 text-[11px] font-medium text-slate-800 flex items-center gap-1"
                    >
                      <CopyPlus className="w-3 h-3 text-blue-600" />
                      <span>Duplicate</span>
                    </button>
                    <button data-touch-target
                      type="button"
                      onClick={() => dispatch({ type: 'ALIGN_SELECTED', alignment: 'center' })}
                      className="px-2.5 py-0.5 rounded bg-white border border-blue-200 hover:bg-blue-100 text-[11px] font-medium text-slate-800"
                    >
                      Center
                    </button>
                    <button data-touch-target
                      type="button"
                      onClick={() => dispatch({ type: 'DELETE_SELECTED' })}
                      className="px-2.5 py-0.5 rounded bg-white border border-red-200 hover:bg-red-50 text-[11px] font-medium text-red-600"
                    >
                      Delete
                    </button>
                    <button data-touch-target
                      type="button"
                      onClick={() => {
                        dispatch({ type: 'CLEAR_SELECTION' });
                        onUpdateWorkspace({ selectionTarget: 'canvas' });
                      }}
                      className="px-2 py-0.5 rounded text-[11px] font-medium text-slate-600 hover:text-slate-900"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}

              {/* Scrollable Interactive Canvas Stage */}
              <div
                ref={viewportRef}
                onPointerDown={onViewportPointerDown}
                onPointerMove={onCanvasPointerMove}
                onPointerUp={onCanvasPointerUp}
                onPointerCancel={onCanvasPointerCancel}
                onClick={() => {
                  if (suppressArtboardClickRef.current) {
                    suppressArtboardClickRef.current = false;
                    return;
                  }
                  if (workspace.activeTool === 'select' || workspace.activeTool === 'move') {
                    dispatch({ type: 'CLEAR_SELECTION' });
                    onUpdateWorkspace({ selectionTarget: 'canvas' });
                  }
                }}
                className={`flex-1 overflow-auto canvas-dot-grid p-5 lg:p-7 min-h-0 relative ${viewportCursorClass} ${workspace.activeTool === 'pan' || spacePressed ? 'touch-none' : ''}`}
              >
                <div
                  style={{
                    transform: `translate(${workspace.panOffset.x}px, ${workspace.panOffset.y}px)`,
                    width: artboardWidth * workspace.zoom + (workspace.showRulers ? 24 : 0),
                    margin: '0 auto',
                  }}
                >
                  {/* Top Horizontal Ruler */}
                  {workspace.showRulers && (
                    <div
                      style={{
                        marginLeft: 24,
                        width: artboardWidth * workspace.zoom,
                      }}
                      className="h-5 bg-white/90 border border-b-0 border-slate-300 relative overflow-hidden select-none text-[9px] font-mono text-slate-400"
                    >
                      {rulerTicksX.map((tick) => (
                        <div
                          key={tick}
                          style={{ left: tick * workspace.zoom }}
                          className="absolute top-0 bottom-0 border-l border-slate-300 pl-1 flex items-center tabular-nums"
                        >
                          {tick}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-start">
                    {/* Left Vertical Ruler */}
                    {workspace.showRulers && (
                      <div
                        style={{ height: artboardHeight * workspace.zoom }}
                        className="w-6 bg-white/90 border border-r-0 border-slate-300 relative overflow-hidden select-none text-[9px] font-mono text-slate-400 shrink-0"
                      >
                        {rulerTicksY.map((tick) => (
                          <div
                            key={tick}
                            style={{ top: tick * workspace.zoom }}
                            className="absolute left-0 right-0 border-t border-slate-300 pt-0.5 text-center tabular-nums"
                          >
                            {tick}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Artboard Wrapper */}
                    <div>
                      {/* Clickable Screen Header (opens Screen Properties in Inspector) */}
                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                          dispatch({ type: 'CLEAR_SELECTION' });
                          onUpdateWorkspace({ selectionTarget: 'screen', rightOpen: true });
                        }}
                        style={{ width: artboardWidth * workspace.zoom }}
                        className="mb-1.5 flex items-center justify-between text-[11px] cursor-pointer group"
                      >
                        <span className="font-semibold text-slate-700 group-hover:text-blue-600 transition-colors">
                          {activePage.name} <span className="font-mono text-slate-400">({activePage.slug})</span>
                        </span>
                        <span className="font-mono text-slate-400 tabular-nums">
                          {artboardWidth} × {artboardHeight}px
                        </span>
                      </div>

                      <div
                        style={{
                          width: artboardWidth * workspace.zoom,
                          height: artboardHeight * workspace.zoom,
                        }}
                      >
                        <div
                          ref={artboardRef}
                          onClick={handleArtboardClick}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={handleDropFromPalette}
                          style={{
                            width: artboardWidth,
                            height: artboardHeight,
                            transform: `scale(${workspace.zoom})`,
                            transformOrigin: 'top left',
                            backgroundColor:
                              activePage.backgroundColor || (isDarkCanvas ? '#0B1120' : '#F8FAFC'),
                            backgroundImage: workspace.showGrid
                              ? isDarkCanvas
                                ? 'linear-gradient(to right, rgba(148,163,184,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.08) 1px, transparent 1px)'
                                : 'linear-gradient(to right, rgba(15,23,42,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.05) 1px, transparent 1px)'
                              : undefined,
                            backgroundSize: '24px 24px',
                          }}
                          className="relative touch-none rounded-xl border border-slate-300 shadow-xl overflow-hidden"
                        >
                          {/* Smart Alignment Guides */}
                          {workspace.showGuides && guides.x !== null && (
                            <div
                              className="absolute top-0 bottom-0 w-px bg-blue-500 z-40 pointer-events-none"
                              style={{ left: guides.x }}
                            />
                          )}
                          {workspace.showGuides && guides.y !== null && (
                            <div
                              className="absolute left-0 right-0 h-px bg-blue-500 z-40 pointer-events-none"
                              style={{ top: guides.y }}
                            />
                          )}

                          {/* Empty Screen Quick Starter */}
                          {activePage.elements.length === 0 && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 pointer-events-auto"
                            >
                              <div className="max-w-md bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
                                <div className="text-sm font-display font-bold text-slate-900">
                                  "{activePage.name}" Artboard Ready
                                </div>
                                <p className="text-xs text-slate-500">
                                  Select any tool in the Top Toolbar (Frame, Text, Shapes, Image), drag blocks from the Left Panel, or load a starter layout.
                                </p>
                                <div className="grid grid-cols-3 gap-2">
                                  {(
                                    [
                                      { id: 'saas_landing', label: 'SaaS' },
                                      { id: 'dashboard', label: 'Dashboard' },
                                      { id: 'storefront', label: 'Storefront' },
                                    ] as const
                                  ).map((tpl) => (
                                    <button data-touch-target
                                      key={tpl.id}
                                      type="button"
                                      onClick={() =>
                                        dispatch({
                                          type: 'APPLY_WIREFRAME_TEMPLATE',
                                          pageId: activePage.id,
                                          templateId: tpl.id,
                                        })
                                      }
                                      className="px-2.5 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:border-blue-500 hover:bg-blue-50 text-xs font-semibold text-slate-800"
                                    >
                                      {tpl.label}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}

                          {selectionRect && (selectionRect.width >= 4 || selectionRect.height >= 4) && (
                            <div
                              aria-hidden="true"
                              className="absolute z-[9999] border border-blue-500 bg-blue-500/10 pointer-events-none"
                              style={{ left: selectionRect.x, top: selectionRect.y, width: selectionRect.width, height: selectionRect.height }}
                            />
                          )}

                          {/* Canvas Elements */}
                          {activePage.elements
                            .filter((el) => el.visible)
                            .sort((a, b) => a.zIndex - b.zIndex)
                            .map((el) => {
                              const isSelected = selectedIds.includes(el.id);
                              return (
                                <div
                                  key={el.id}
                                  onPointerDown={(e) => startMove(e, el)}
                                  onClick={(e) => e.stopPropagation()}
                                  style={{
                                    left: el.frame.x,
                                    top: el.frame.y,
                                    width: el.frame.width,
                                    height: el.frame.height,
                                    zIndex: el.zIndex,
                                  }}
                                  className={`absolute group touch-none select-none ${
                                    workspace.activeTool === 'pan' || spacePressed
                                      ? 'cursor-grab'
                                      : el.locked
                                      ? 'cursor-not-allowed'
                                      : 'cursor-move'
                                  } ${isSelected ? 'ring-2 ring-blue-600' : 'hover:ring-1 hover:ring-blue-400/70'}`}
                                >
                                  <CanvasElementRenderer
                                    element={el}
                                    designSystem={project.designSystem}
                                    pages={project.pages}
                                    mode={workspace.canvasMode}
                                    breakpoint="desktop"
                                  />

                                  {isSelected && !el.locked && (
                                    <>
                                      <div className="absolute -top-5 left-0 bg-blue-600 text-white text-[10px] font-mono px-1.5 py-0.5 rounded-t whitespace-nowrap pointer-events-none tabular-nums">
                                        {el.name} · {el.frame.width}×{el.frame.height}
                                      </div>
                                      {['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((dir) => {
                                        const posStyle: React.CSSProperties = {
                                          top: dir.includes('n')
                                            ? -22
                                            : dir.includes('s')
                                            ? 'calc(100% - 22px)'
                                            : 'calc(50% - 22px)',
                                          left: dir.includes('w')
                                            ? -22
                                            : dir.includes('e')
                                            ? 'calc(100% - 22px)'
                                            : 'calc(50% - 22px)',
                                          cursor: `${dir}-resize`,
                                        };
                                        return (
                                          <button data-touch-target
                                            key={dir}
                                            type="button"
                                            aria-label={`Resize ${el.name} from ${dir.toUpperCase()} handle`}
                                            title={`Resize ${dir.toUpperCase()}`}
                                            onPointerDown={(e) => startResize(e, el, dir)}
                                            onClick={(e) => e.stopPropagation()}
                                            onKeyDown={(e) => {
                                              const horizontal = e.key === 'ArrowLeft' || e.key === 'ArrowRight';
                                              const vertical = e.key === 'ArrowUp' || e.key === 'ArrowDown';
                                              if ((!horizontal && !vertical) || (horizontal && !dir.includes('e') && !dir.includes('w')) || (vertical && !dir.includes('n') && !dir.includes('s'))) return;
                                              e.preventDefault();
                                              e.stopPropagation();
                                              const step = e.shiftKey ? 1 : 8;
                                              const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? step : -step;
                                              const frame = { ...el.frame };
                                              if (horizontal && dir.includes('e')) frame.width = Math.max(48, frame.width + delta);
                                              if (horizontal && dir.includes('w')) {
                                                const nextWidth = Math.max(48, frame.width - delta);
                                                frame.x += frame.width - nextWidth;
                                                frame.width = nextWidth;
                                              }
                                              if (vertical && dir.includes('s')) frame.height = Math.max(32, frame.height + delta);
                                              if (vertical && dir.includes('n')) {
                                                const nextHeight = Math.max(32, frame.height - delta);
                                                frame.y += frame.height - nextHeight;
                                                frame.height = nextHeight;
                                              }
                                              dispatch({ type: 'UPDATE_ELEMENT_FRAME', id: el.id, frame, skipHistory: true });
                                              dispatch({ type: 'COMMIT_ELEMENT_FRAME_EDIT', beforeFrames: [{ id: el.id, frame: el.frame }] });
                                            }}
                                            style={posStyle}
                                            className="absolute w-11 h-11 touch-none bg-transparent border-0 p-0 z-30 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-full"
                                          >
                                            <span aria-hidden="true" className="w-2.5 h-2.5 bg-white border-2 border-blue-600 rounded-xs" />
                                          </button>
                                        );
                                      })}
                                    </>
                                  )}
                                </div>
                              );
                            })}

                          {/* Canvas Comment Pins */}
                          {pageComments.map((c, idx) => (
                            <div
                              key={c.id}
                              style={{ left: c.x, top: c.y }}
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenCommentId((prev) => (prev === c.id ? null : c.id));
                              }}
                              className="absolute z-40 -translate-x-1/2 -translate-y-1/2"
                            >
                              <button data-touch-target
                                type="button"
                                className={`w-7 h-7 rounded-full shadow-md border-2 border-white flex items-center justify-center text-[11px] font-bold cursor-pointer ${
                                  c.resolved ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-slate-950'
                                }`}
                                title={c.text}
                              >
                                {idx + 1}
                              </button>

                              {openCommentId === c.id && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="mt-1.5 w-56 bg-white rounded-xl border border-slate-200 shadow-xl p-2.5 text-xs space-y-2"
                                >
                                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                                    <span className="font-semibold text-slate-800">{c.author}</span>
                                    <button data-touch-target
                                      type="button"
                                      onClick={() => setOpenCommentId(null)}
                                      className="text-slate-400 hover:text-slate-700"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </div>
                                  <p className="text-slate-800 leading-snug">{c.text}</p>
                                  <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                                    <button data-touch-target
                                      type="button"
                                      onClick={() =>
                                        dispatch({
                                          type: 'UPDATE_COMMENT',
                                          commentId: c.id,
                                          patch: { resolved: !c.resolved },
                                        })
                                      }
                                      className="text-[11px] font-semibold text-emerald-700 hover:underline flex items-center gap-1"
                                    >
                                      <Check className="w-3 h-3" />
                                      <span>{c.resolved ? 'Reopen' : 'Resolve'}</span>
                                    </button>
                                    <button data-touch-target
                                      type="button"
                                      onClick={() => {
                                        dispatch({ type: 'DELETE_COMMENT', commentId: c.id });
                                        setOpenCommentId(null);
                                      }}
                                      className="text-[11px] text-red-600 hover:underline"
                                    >
                                      Delete
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          ))}

                          {/* Draft Comment Popover */}
                          {draftComment && (
                            <div
                              style={{ left: draftComment.x, top: draftComment.y }}
                              onClick={(e) => e.stopPropagation()}
                              className="absolute z-50 w-60 bg-white rounded-xl border border-blue-500 shadow-2xl p-2.5 text-xs space-y-2"
                            >
                              <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                                <MessageSquare className="w-3.5 h-3.5 text-amber-500" />
                                <span>Add Canvas Comment</span>
                              </div>
                              <textarea
                                rows={2}
                                autoFocus
                                value={draftComment.text}
                                onChange={(e) =>
                                  setDraftComment((prev) => (prev ? { ...prev, text: e.target.value } : null))
                                }
                                placeholder="Write feedback or note..."
                                className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                              />
                              <div className="flex justify-end gap-1.5">
                                <button data-touch-target
                                  type="button"
                                  onClick={() => setDraftComment(null)}
                                  className="px-2 py-1 text-[11px] text-slate-600"
                                >
                                  Cancel
                                </button>
                                <button data-touch-target
                                  type="button"
                                  onClick={() => {
                                    if (draftComment.text.trim()) {
                                      dispatch({
                                        type: 'ADD_COMMENT',
                                        x: draftComment.x,
                                        y: draftComment.y,
                                        text: draftComment.text.trim(),
                                      });
                                    }
                                    setDraftComment(null);
                                    onUpdateWorkspace({ activeTool: 'select' });
                                  }}
                                  className="px-2.5 py-1 rounded bg-blue-600 text-white text-[11px] font-semibold"
                                >
                                  Post
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 5. BOTTOM WORKSPACE PANEL */}
          <BottomWorkspacePanel
            presentation={workspaceLayout.bottomPanel}
            project={project}
            activePage={activePage}
            selectedIds={selectedIds}
            workspace={workspace}
            dispatch={dispatch}
            onUpdateWorkspace={onUpdateWorkspace}
          />
        </div>

        {/* 4. RIGHT PROPERTIES INSPECTOR */}
        {workspace.rightOpen && (
          <PropertiesInspector
            presentation={workspaceLayout.rightPanel}
            selectedElements={selectedElements}
            selectionTarget={workspace.selectionTarget}
            activePage={activePage}
            metadata={project.metadata}
            designSystem={project.designSystem}
            pages={project.pages}
            panelWidth={workspace.rightWidth}
            onResizeWidth={(rightWidth) => onUpdateWorkspace({ rightWidth })}
            onClose={() => onUpdateWorkspace({ rightOpen: false })}
            onSelectScreen={() => {
              dispatch({ type: 'CLEAR_SELECTION' });
              onUpdateWorkspace({ selectionTarget: 'screen' });
            }}
            onSetDesignSystem={(baseSystem: BaseDesignSystem) => dispatch({ type: 'SET_DESIGN_SYSTEM', baseSystem })}
            onUpdateDesignSystem={(patch: Partial<DesignSystemConfig>) =>
              dispatch({ type: 'UPDATE_DESIGN_SYSTEM', patch })
            }
            onUpdateElements={(ids, updater) => dispatch({ type: 'UPDATE_ELEMENTS', ids, updater })}
            onUpdatePage={(pageId, patch) => dispatch({ type: 'UPDATE_PAGE', pageId, patch })}
            onUpdateMetadata={(patch) => dispatch({ type: 'UPDATE_METADATA', patch })}
            onAlignSelected={(alignment) => dispatch({ type: 'ALIGN_SELECTED', alignment })}
            onGroupSelected={() => dispatch({ type: 'GROUP_SELECTED' })}
            onUngroupSelected={() => dispatch({ type: 'UNGROUP_SELECTED' })}
          />
        )}
      </div>

      {/* FULLSCREEN OVERLAYS FOR BOTTOM PANEL TABS (User Flow, Wireframes, Pages) */}
      {workspace.bottomFullscreen !== 'none' && (
        <div className="fixed inset-0 z-50 bg-white flex flex-col">
          <div className="h-12 px-4 bg-slate-950 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
            <span className="font-display font-bold text-sm">
              {workspace.bottomFullscreen === 'user_flow'
                ? 'Fullscreen User Flow & Sitemap Architecture'
                : workspace.bottomFullscreen === 'wireframes'
                ? 'Fullscreen Wireframe Designer'
                : `Fullscreen Pages Overview · ${project.metadata.name}`}
            </span>
            <button data-touch-target
              type="button"
              onClick={() => onUpdateWorkspace({ bottomFullscreen: 'none' })}
              className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Return to Canvas</span>
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-hidden">
            {workspace.bottomFullscreen === 'user_flow' && (
              <SitemapBuilderView
                pages={project.pages}
                activePageId={activePage.id}
                onSelectPage={(pageId) => dispatch({ type: 'SET_ACTIVE_PAGE', pageId })}
                onAddPage={(name, parentId) => dispatch({ type: 'ADD_PAGE', name, parentId })}
                onUpdatePage={(pageId, patch) => dispatch({ type: 'UPDATE_PAGE', pageId, patch })}
                onDuplicatePage={(pageId) => dispatch({ type: 'DUPLICATE_PAGE', pageId })}
                onDeletePage={(pageId) => dispatch({ type: 'DELETE_PAGE', pageId })}
                onTogglePageLink={(fromPageId, toPageId) =>
                  dispatch({ type: 'TOGGLE_PAGE_LINK', fromPageId, toPageId })
                }
                onOpenWireframe={(pageId) => {
                  dispatch({ type: 'SET_ACTIVE_PAGE', pageId });
                  onUpdateWorkspace({ bottomFullscreen: 'wireframes' });
                }}
                onContinueToWireframe={() => onUpdateWorkspace({ bottomFullscreen: 'wireframes' })}
              />
            )}

            {workspace.bottomFullscreen === 'wireframes' && (
              <WireframeDesignerView
                pages={project.pages}
                activePage={activePage}
                designSystem={project.designSystem}
                onSelectPage={(pageId) => dispatch({ type: 'SET_ACTIVE_PAGE', pageId })}
                onApplyTemplate={(pageId, templateId) =>
                  dispatch({ type: 'APPLY_WIREFRAME_TEMPLATE', pageId, templateId })
                }
                onAddBlock={(elementType) => dispatch({ type: 'ADD_ELEMENT', elementType })}
                onReorderElements={(pageId, fromIndex, toIndex) =>
                  dispatch({ type: 'REORDER_PAGE_ELEMENTS', pageId, fromIndex, toIndex })
                }
                onDeleteElement={(id) => {
                  dispatch({ type: 'SELECT_ELEMENTS', ids: [id] });
                  dispatch({ type: 'DELETE_SELECTED' });
                }}
                onContinueToCanvas={() => onUpdateWorkspace({ bottomFullscreen: 'none', previewMode: 'canvas' })}
              />
            )}

            {workspace.bottomFullscreen === 'pages' && (
              <div className="h-full overflow-y-auto studio-scroll bg-slate-100 p-6">
                <div className="max-w-6xl mx-auto space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-display font-bold text-lg text-slate-900">
                        All Application Screens ({project.pages.length})
                      </h2>
                      <p className="text-xs text-slate-500">
                        Click any screen to open it directly on the Canvas, or add and duplicate screens here.
                      </p>
                    </div>
                    <button data-touch-target
                      type="button"
                      onClick={() => dispatch({ type: 'ADD_PAGE', name: `Screen ${project.pages.length + 1}` })}
                      className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Screen</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {project.pages
                      .slice()
                      .sort((a, b) => a.order - b.order)
                      .map((pg) => (
                        <div
                          key={pg.id}
                          className={`bg-white rounded-xl border p-4 space-y-3 ${
                            pg.id === activePage.id ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-display font-bold text-sm text-slate-900 truncate">{pg.name}</div>
                              <div className="text-xs font-mono text-slate-500">{pg.slug}</div>
                            </div>
                            <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                              {pg.elements.length} blocks
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 line-clamp-2">{pg.description}</p>
                          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                            <button data-touch-target
                              type="button"
                              onClick={() => {
                                dispatch({ type: 'SET_ACTIVE_PAGE', pageId: pg.id });
                                onUpdateWorkspace({ bottomFullscreen: 'none', previewMode: 'canvas' });
                              }}
                              className="px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                            >
                              Open in Canvas
                            </button>
                            <div className="flex items-center gap-1">
                              <button data-touch-target
                                type="button"
                                onClick={() => dispatch({ type: 'DUPLICATE_PAGE', pageId: pg.id })}
                                className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 text-slate-600"
                                title="Duplicate"
                              >
                                <CopyPlus className="w-3.5 h-3.5" />
                              </button>
                              {project.pages.length > 1 && (
                                <button data-touch-target
                                  type="button"
                                  onClick={() => dispatch({ type: 'DELETE_PAGE', pageId: pg.id })}
                                  className="p-1.5 rounded border border-slate-200 hover:bg-red-50 text-red-600"
                                  title="Delete"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
