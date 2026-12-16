import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  Group,
  Layers,
  Lock,
  MessageSquare,
  Plus,
  SlidersHorizontal,
  Trash2,
  Ungroup,
  Unlock,
  X,
} from 'lucide-react';
import {
  CanvasElement,
  CanvasToolId,
  ElementFrame,
  ElementType,
  ProjectState,
  SavedProjectSummary,
  SitemapPage,
  WorkspaceState,
} from '../types/studio';
import { clientPointToCanvas } from '../utils/canvasCoordinates';
import { resolveMarqueeSelection, restoreMarqueeSelection } from '../utils/canvasSelection';
import { canNestElement, getChildElements, isContainerElementType } from '../utils/layoutRules';
import { bindCancelablePointerSession } from '../utils/pointerSession';
import { StudioAction } from '../utils/studioReducer';
import { resolveWorkspaceLayout } from '../utils/workspaceLayout';
import { BottomWorkspacePanel } from './BottomWorkspacePanel';
import { CanvasElementRenderer } from './CanvasElementRenderer';
import { LeftNavigationPanel } from './LeftNavigationPanel';
import { PropertiesInspector } from './PropertiesInspector';
import { PrototypeModeView } from './PrototypeModeView';
import { ResponsiveEditorView } from './ResponsiveEditorView';
import { SitemapBuilderView } from './SitemapBuilderView';
import { CANVAS_TOOLS, StudioTopToolbar } from './StudioTopToolbar';
import { WireframeDesignerView } from './WireframeDesignerView';

export interface VisualCanvasEditorProps {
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
  onOpenSettings: () => void;
}

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface MarqueeBox {
  startX: number;
  startY: number;
  curX: number;
  curY: number;
}

interface SnapGuideLines {
  vertical: number[];
  horizontal: number[];
}

const RESIZE_HANDLES: { id: ResizeHandle; posClass: string; cursor: string }[] = [
  { id: 'nw', posClass: '-top-1.5 -left-1.5', cursor: 'nwse-resize' },
  { id: 'n', posClass: '-top-1.5 left-1/2 -translate-x-1/2', cursor: 'ns-resize' },
  { id: 'ne', posClass: '-top-1.5 -right-1.5', cursor: 'nesw-resize' },
  { id: 'e', posClass: 'top-1/2 -right-1.5 -translate-y-1/2', cursor: 'ew-resize' },
  { id: 'se', posClass: '-bottom-1.5 -right-1.5', cursor: 'nwse-resize' },
  { id: 's', posClass: '-bottom-1.5 left-1/2 -translate-x-1/2', cursor: 'ns-resize' },
  { id: 'sw', posClass: '-bottom-1.5 -left-1.5', cursor: 'nesw-resize' },
  { id: 'w', posClass: 'top-1/2 -left-1.5 -translate-y-1/2', cursor: 'ew-resize' },
];

function toolToElementType(tool: CanvasToolId): ElementType | null {
  switch (tool) {
    case 'frame':
    case 'container':
      return 'container';
    case 'section':
      return 'section';
    case 'shapes':
      return 'card';
    case 'text':
      return 'text';
    case 'button':
      return 'button';
    case 'image':
      return 'image';
    default:
      return null;
  }
}

function getAbsoluteOffset(elements: CanvasElement[], el: CanvasElement): { x: number; y: number } {
  let x = el.frame.x;
  let y = el.frame.y;
  let current = el;
  const visited = new Set<string>([el.id]);
  while (current.parentId && !visited.has(current.parentId)) {
    visited.add(current.parentId);
    const parent = elements.find((p) => p.id === current.parentId);
    if (!parent) break;
    x += parent.frame.x;
    y += parent.frame.y;
    current = parent;
  }
  return { x, y };
}

export const VisualCanvasEditor: React.FC<VisualCanvasEditorProps> = ({
  project,
  activePage,
  selectedIds,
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
  const [viewportSize, setViewportSize] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));
  const [spacePressed, setSpacePressed] = useState(false);
  const [marquee, setMarquee] = useState<MarqueeBox | null>(null);
  const [snapGuides, setSnapGuides] = useState<SnapGuideLines>({ vertical: [], horizontal: [] });
  const [toolPickerOpen, setToolPickerOpen] = useState(false);
  const [draftComment, setDraftComment] = useState<{ x: number; y: number; text: string } | null>(null);
  const [openCommentId, setOpenCommentId] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const artboardRef = useRef<HTMLDivElement | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStateRef = useRef<{
    startDist: number;
    startZoom: number;
    startMidX: number;
    startMidY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);
  const activeSessionCleanupRef = useRef<(() => void) | null>(null);
  const zoomRef = useRef(workspace.zoom);
  zoomRef.current = workspace.zoom;
  const onUpdateWorkspaceRef = useRef(onUpdateWorkspace);
  onUpdateWorkspaceRef.current = onUpdateWorkspace;

  const startPointerSession = useCallback(
    (onMove: (ev: PointerEvent) => void, onCommit: () => void, onRollback: () => void) => {
      activeSessionCleanupRef.current?.();
      let settled = false;
      const finishCommit = () => {
        if (settled) return;
        settled = true;
        window.removeEventListener('pointerup', finishCommit);
        cleanup();
        if (activeSessionCleanupRef.current === cancelWithRollback) {
          activeSessionCleanupRef.current = null;
        }
        onCommit();
      };
      const handleRollback = () => {
        if (settled) return;
        settled = true;
        window.removeEventListener('pointerup', finishCommit);
        if (activeSessionCleanupRef.current === cancelWithRollback) {
          activeSessionCleanupRef.current = null;
        }
        onRollback();
      };
      const cleanup = bindCancelablePointerSession(window, onMove, handleRollback);
      const cancelWithRollback = () => {
        if (settled) return;
        cleanup();
        handleRollback();
      };
      window.addEventListener('pointerup', finishCommit);
      activeSessionCleanupRef.current = cancelWithRollback;
    },
    []
  );

  useEffect(() => {
    const onResize = () => {
      setViewportSize({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const onPointerEnd = (e: PointerEvent) => {
      activePointersRef.current.delete(e.pointerId);
      if (activePointersRef.current.size < 2) {
        pinchStateRef.current = null;
      }
    };
    const onBlur = () => {
      activePointersRef.current.clear();
      pinchStateRef.current = null;
    };
    window.addEventListener('pointerup', onPointerEnd);
    window.addEventListener('pointercancel', onPointerEnd);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || workspace.previewMode !== 'canvas') return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.08 : -0.08;
        const nextZoom = Math.max(0.25, Math.min(2, Number((zoomRef.current + delta).toFixed(2))));
        onUpdateWorkspaceRef.current({ zoom: nextZoom });
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [workspace.previewMode]);

  useEffect(() => () => {
    activeSessionCleanupRef.current?.();
  }, []);

  const layout = useMemo(() => resolveWorkspaceLayout(viewportSize.width), [viewportSize.width]);
  const isCompact = layout.mode === 'compact';
  const isWide = layout.mode === 'wide';

  const orientation = project.metadata.orientation || 'landscape';
  const artboardWidth = orientation === 'portrait' ? 480 : 1120;
  const artboardHeight = useMemo(() => {
    const base = orientation === 'portrait' ? 860 : 920;
    const maxBottom = activePage.elements.reduce((max, el) => {
      const abs = getAbsoluteOffset(activePage.elements, el);
      return Math.max(max, abs.y + el.frame.height + 120);
    }, 820);
    return Math.max(base, maxBottom);
  }, [activePage.elements, orientation]);

  const selectedElements = useMemo(
    () => activePage.elements.filter((el) => selectedIds.includes(el.id)),
    [activePage.elements, selectedIds]
  );

  // Single-sheet exclusivity on compact phones
  const openExclusiveSheet = useCallback(
    (which: 'left' | 'right' | 'bottom', extra?: Partial<WorkspaceState>) => {
      setToolPickerOpen(false);
      if (isCompact) {
        onUpdateWorkspace({
          leftOpen: which === 'left',
          rightOpen: which === 'right',
          bottomOpen: which === 'bottom',
          ...extra,
        });
      } else {
        onUpdateWorkspace({
          ...(which === 'left' ? { leftOpen: !workspace.leftOpen } : {}),
          ...(which === 'right' ? { rightOpen: !workspace.rightOpen } : {}),
          ...(which === 'bottom' ? { bottomOpen: !workspace.bottomOpen } : {}),
          ...extra,
        });
      }
    },
    [isCompact, onUpdateWorkspace, workspace.bottomOpen, workspace.leftOpen, workspace.rightOpen]
  );

  const handleFitZoom = useCallback(() => {
    const rect = stageRef.current?.getBoundingClientRect();
    const availW = Math.max(240, (rect?.width || viewportSize.width) - (isCompact ? 32 : 96));
    const availH = Math.max(240, (rect?.height || viewportSize.height - 120) - (isCompact ? 120 : 96));
    const scaleW = availW / artboardWidth;
    const scaleH = availH / Math.min(artboardHeight, 920);
    const nextZoom = Math.max(0.25, Math.min(1.25, Number(Math.min(scaleW, scaleH).toFixed(2))));
    onUpdateWorkspace({ zoom: nextZoom, panOffset: { x: 0, y: 0 } });
  }, [artboardHeight, artboardWidth, isCompact, onUpdateWorkspace, viewportSize.height, viewportSize.width]);

  const handleSelectTool = useCallback(
    (tool: CanvasToolId) => {
      setToolPickerOpen(false);
      if (tool === 'components') {
        openExclusiveSheet('left', { leftOpen: true, leftSection: 'components', activeTool: 'select' });
        return;
      }
      onUpdateWorkspace({ activeTool: tool, previewMode: 'canvas' });
    },
    [onUpdateWorkspace, openExclusiveSheet]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const isCanvasActive = workspace.previewMode === 'canvas' && workspace.bottomFullscreen === 'none';

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      if (typeof document !== 'undefined' && document.querySelector('[aria-modal="true"]')) return;
      if (e.code === 'Space' && isCanvasActive) {
        e.preventDefault();
        setSpacePressed(true);
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) dispatch({ type: 'REDO' });
        else dispatch({ type: 'UNDO' });
        return;
      }
      if (mod && key === 'y') {
        e.preventDefault();
        dispatch({ type: 'REDO' });
        return;
      }
      if (!isCanvasActive) return;
      if (mod && key === 'd') {
        e.preventDefault();
        dispatch({ type: 'DUPLICATE_SELECTED' });
        return;
      }
      if (mod && key === 'c') {
        e.preventDefault();
        dispatch({ type: 'COPY_SELECTED' });
        return;
      }
      if (mod && key === 'v') {
        e.preventDefault();
        dispatch({ type: 'PASTE_CLIPBOARD' });
        return;
      }
      if (mod && key === 'a') {
        e.preventDefault();
        dispatch({ type: 'SELECT_ELEMENTS', ids: activePage.elements.map((el) => el.id) });
        onUpdateWorkspace({ selectionTarget: 'element' });
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length > 0) {
        e.preventDefault();
        dispatch({ type: 'DELETE_SELECTED' });
        return;
      }
      if (e.key === 'Escape') {
        if (draftComment) {
          setDraftComment(null);
          return;
        }
        if (toolPickerOpen) {
          setToolPickerOpen(false);
          return;
        }
        if (workspace.activeTool !== 'select') {
          onUpdateWorkspace({ activeTool: 'select' });
          return;
        }
        if (selectedIds.length > 0) {
          dispatch({ type: 'CLEAR_SELECTION' });
          onUpdateWorkspace({ selectionTarget: 'canvas' });
        }
        return;
      }

      if (selectedIds.length > 0 && ['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = key === 'arrowleft' ? -step : key === 'arrowright' ? step : 0;
        const dy = key === 'arrowup' ? -step : key === 'arrowdown' ? step : 0;
        dispatch({ type: 'NUDGE_SELECTED', dx, dy });
        return;
      }

      if (!mod && !e.altKey) {
        const toolMap: Record<string, CanvasToolId> = {
          v: 'select',
          m: 'move',
          h: 'pan',
          f: 'frame',
          s: 'section',
          r: 'shapes',
          t: 'text',
          b: 'button',
          i: 'image',
          c: 'components',
          n: 'comment',
        };
        if (Object.prototype.hasOwnProperty.call(toolMap, key)) {
          handleSelectTool(toolMap[key]);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };

    const onWindowBlur = () => {
      setSpacePressed(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [
    activePage.elements,
    dispatch,
    draftComment,
    handleSelectTool,
    onUpdateWorkspace,
    selectedIds.length,
    toolPickerOpen,
    workspace.activeTool,
    workspace.bottomFullscreen,
    workspace.previewMode,
  ]);

  const snapValue = useCallback(
    (val: number) => (workspace.snapToGrid ? Math.round(val / 8) * 8 : Math.round(val)),
    [workspace.snapToGrid]
  );

  // Two-finger pinch-to-zoom capture tracking (runs even when child handlers stopPropagation)
  const handleStagePointerDownCapture = (e: React.PointerEvent) => {
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2) {
      activeSessionCleanupRef.current?.();
      activeSessionCleanupRef.current = null;
      setMarquee(null);
      setSnapGuides({ vertical: [], horizontal: [] });

      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStateRef.current = {
        startDist: Math.max(10, dist),
        startZoom: workspace.zoom,
        startMidX: (pts[0].x + pts[1].x) / 2,
        startMidY: (pts[0].y + pts[1].y) / 2,
        startPanX: workspace.panOffset.x,
        startPanY: workspace.panOffset.y,
      };
    }
  };

  // Single-pointer stage pan & backdrop deselect
  const handleStagePointerDown = (e: React.PointerEvent) => {
    if (pinchStateRef.current || activePointersRef.current.size >= 2) return;

    const isPanGesture = workspace.activeTool === 'pan' || spacePressed || e.button === 1;
    if (isPanGesture) {
      e.preventDefault();
      const startX = e.clientX;
      const startY = e.clientY;
      const startPan = { ...workspace.panOffset };
      startPointerSession(
        (ev) => {
          onUpdateWorkspace({
            panOffset: {
              x: Math.round(startPan.x + (ev.clientX - startX)),
              y: Math.round(startPan.y + (ev.clientY - startY)),
            },
          });
        },
        () => {},
        () => onUpdateWorkspace({ panOffset: startPan })
      );
      return;
    }

    // Clicked directly on stage background outside artboard
    if (e.target === stageRef.current || (e.target instanceof HTMLElement && e.target.dataset.canvasBackdrop === 'true')) {
      setToolPickerOpen(false);
      setOpenCommentId(null);
      if (selectedIds.length > 0) {
        dispatch({ type: 'CLEAR_SELECTION' });
      }
      onUpdateWorkspace({ selectionTarget: 'canvas' });
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pinchStateRef.current && activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const p = pinchStateRef.current;
      const nextZoom = Math.max(0.25, Math.min(2, Number((p.startZoom * (dist / p.startDist)).toFixed(2))));
      onUpdateWorkspace({
        zoom: nextZoom,
        panOffset: {
          x: Math.round(p.startPanX + (midX - p.startMidX)),
          y: Math.round(p.startPanY + (midY - p.startMidY)),
        },
      });
    }
  };

  const handleStagePointerEnd = (e: React.PointerEvent) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStateRef.current = null;
    }
  };

  // Artboard pointer down: create element, add comment, or marquee select
  const handleArtboardPointerDown = (e: React.PointerEvent) => {
    if (e.target !== artboardRef.current) return;
    if (workspace.activeTool === 'pan' || spacePressed || e.button === 1) return;
    if (activePointersRef.current.size >= 2 || pinchStateRef.current) return;

    const rect = artboardRef.current.getBoundingClientRect();
    const pt = clientPointToCanvas(e.clientX, e.clientY, rect, workspace.zoom);
    const snappedX = Math.max(0, snapValue(pt.x));
    const snappedY = Math.max(0, snapValue(pt.y));

    setToolPickerOpen(false);
    setOpenCommentId(null);

    if (workspace.activeTool === 'comment') {
      e.stopPropagation();
      setDraftComment({ x: snappedX, y: snappedY, text: '' });
      return;
    }

    const createType = toolToElementType(workspace.activeTool);
    if (createType) {
      e.stopPropagation();
      dispatch({ type: 'ADD_ELEMENT', elementType: createType, x: snappedX, y: snappedY });
      onUpdateWorkspace({ activeTool: 'select', selectionTarget: 'element' });
      return;
    }

    // Marquee selection
    e.stopPropagation();
    const additive = e.shiftKey;
    const baseIds = [...selectedIds];
    const baseTarget = workspace.selectionTarget;
    let moved = false;

    const box: MarqueeBox = { startX: pt.x, startY: pt.y, curX: pt.x, curY: pt.y };
    setMarquee(box);

    const onMove = (ev: PointerEvent) => {
      const cur = clientPointToCanvas(ev.clientX, ev.clientY, rect, workspace.zoom);
      if (Math.hypot(cur.x - box.startX, cur.y - box.startY) > 4) moved = true;
      setMarquee({ startX: box.startX, startY: box.startY, curX: cur.x, curY: cur.y });
      if (!moved) return;

      const minX = Math.min(box.startX, cur.x);
      const maxX = Math.max(box.startX, cur.x);
      const minY = Math.min(box.startY, cur.y);
      const maxY = Math.max(box.startY, cur.y);

      const hitIds = activePage.elements
        .filter((el) => {
          if (!el.visible) return false;
          const abs = getAbsoluteOffset(activePage.elements, el);
          return abs.x < maxX && abs.x + el.frame.width > minX && abs.y < maxY && abs.y + el.frame.height > minY;
        })
        .map((el) => el.id);

      const nextIds = resolveMarqueeSelection(baseIds, hitIds, additive);
      dispatch({ type: 'SELECT_ELEMENTS', ids: nextIds });
      onUpdateWorkspace({ selectionTarget: nextIds.length > 0 ? 'element' : 'screen' });
    };

    startPointerSession(
      onMove,
      () => {
        setMarquee(null);
        if (!moved && !additive) {
          dispatch({ type: 'CLEAR_SELECTION' });
          onUpdateWorkspace({ selectionTarget: 'screen' });
        }
      },
      () => {
        setMarquee(null);
        const restored = restoreMarqueeSelection(baseIds, baseTarget);
        dispatch({ type: 'SELECT_ELEMENTS', ids: restored.selectedIds });
        onUpdateWorkspace({ selectionTarget: restored.selectionTarget });
      }
    );
  };

  // Drag an element (or group / multi-selection)
  const handleElementPointerDown = (e: React.PointerEvent, el: CanvasElement) => {
    if (workspace.activeTool === 'pan' || spacePressed || e.button === 1) return;
    if (activePointersRef.current.size >= 2 || pinchStateRef.current) return;

    // If user has a creation tool active and clicks inside a container, insert nested child inside it!
    const createType = toolToElementType(workspace.activeTool);
    if (createType && isContainerElementType(el.type) && canNestElement(el.type, createType, el.id, null, activePage.elements).allowed) {
      e.stopPropagation();
      const targetRect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const pt = clientPointToCanvas(e.clientX, e.clientY, targetRect, workspace.zoom);
      dispatch({
        type: 'ADD_ELEMENT',
        elementType: createType,
        parentId: el.id,
        x: Math.max(8, snapValue(pt.x)),
        y: Math.max(8, snapValue(pt.y)),
      });
      onUpdateWorkspace({ activeTool: 'select', selectionTarget: 'element' });
      return;
    }

    if (workspace.activeTool === 'comment' && artboardRef.current) {
      e.stopPropagation();
      const rect = artboardRef.current.getBoundingClientRect();
      const pt = clientPointToCanvas(e.clientX, e.clientY, rect, workspace.zoom);
      setDraftComment({ x: Math.max(12, Math.round(pt.x)), y: Math.max(12, Math.round(pt.y)), text: '' });
      return;
    }

    e.stopPropagation();
    setToolPickerOpen(false);

    // Expand selection to group if grouped and not holding shift
    let nextSelected: string[];
    if (e.shiftKey) {
      const set = new Set(selectedIds);
      if (set.has(el.id)) set.delete(el.id);
      else set.add(el.id);
      nextSelected = Array.from(set);
    } else if (selectedIds.includes(el.id)) {
      nextSelected = selectedIds;
    } else if (el.groupId) {
      nextSelected = activePage.elements.filter((item) => item.groupId === el.groupId).map((item) => item.id);
    } else {
      nextSelected = [el.id];
    }

    dispatch({ type: 'SELECT_ELEMENTS', ids: nextSelected });
    onUpdateWorkspace({ selectionTarget: nextSelected.length > 0 ? 'element' : 'screen' });

    if (el.locked) return;

    const movable = activePage.elements.filter((item) => nextSelected.includes(item.id) && !item.locked);
    if (movable.length === 0) return;

    const beforeFrames = movable.map((item) => ({ id: item.id, frame: { ...item.frame } }));
    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const siblings = activePage.elements.filter(
      (item) => (item.parentId || null) === (el.parentId || null) && !nextSelected.includes(item.id) && item.visible
    );
    const parentAbs = el.parentId
      ? (() => {
          const p = activePage.elements.find((item) => item.id === el.parentId);
          return p ? getAbsoluteOffset(activePage.elements, p) : { x: 0, y: 0 };
        })()
      : { x: 0, y: 0 };

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startClientX) / workspace.zoom;
      const dy = (ev.clientY - startClientY) / workspace.zoom;

      let snapDx = 0;
      let snapDy = 0;
      const vLines: number[] = [];
      const hLines: number[] = [];

      if (workspace.showGuides && movable.length === 1) {
        const orig = beforeFrames[0].frame;
        const candX = orig.x + dx;
        const candY = orig.y + dy;
        const candCx = candX + orig.width / 2;
        const candCy = candY + orig.height / 2;
        const candR = candX + orig.width;
        const candB = candY + orig.height;
        const threshold = 5;

        const targetXs: number[] = !el.parentId ? [24, artboardWidth / 2, artboardWidth - 24] : [];
        const targetYs: number[] = !el.parentId ? [20] : [];
        for (const sib of siblings) {
          targetXs.push(sib.frame.x, sib.frame.x + sib.frame.width / 2, sib.frame.x + sib.frame.width);
          targetYs.push(sib.frame.y, sib.frame.y + sib.frame.height / 2, sib.frame.y + sib.frame.height);
        }

        for (const tx of targetXs) {
          if (Math.abs(candX - tx) <= threshold) { snapDx = tx - candX; vLines.push(parentAbs.x + tx); break; }
          if (Math.abs(candCx - tx) <= threshold) { snapDx = tx - candCx; vLines.push(parentAbs.x + tx); break; }
          if (Math.abs(candR - tx) <= threshold) { snapDx = tx - candR; vLines.push(parentAbs.x + tx); break; }
        }
        for (const ty of targetYs) {
          if (Math.abs(candY - ty) <= threshold) { snapDy = ty - candY; hLines.push(parentAbs.y + ty); break; }
          if (Math.abs(candCy - ty) <= threshold) { snapDy = ty - candCy; hLines.push(parentAbs.y + ty); break; }
          if (Math.abs(candB - ty) <= threshold) { snapDy = ty - candB; hLines.push(parentAbs.y + ty); break; }
        }
      }

      setSnapGuides({ vertical: vLines, horizontal: hLines });

      for (const bf of beforeFrames) {
        const rawX = bf.frame.x + dx + snapDx;
        const rawY = bf.frame.y + dy + snapDy;
        const nextX = vLines.length > 0 ? Math.round(rawX) : snapValue(rawX);
        const nextY = hLines.length > 0 ? Math.round(rawY) : snapValue(rawY);
        dispatch({
          type: 'UPDATE_ELEMENT_FRAME',
          id: bf.id,
          frame: { x: Math.max(0, nextX), y: Math.max(0, nextY) },
          skipHistory: true,
        });
      }
    };

    startPointerSession(
      onMove,
      () => {
        setSnapGuides({ vertical: [], horizontal: [] });
        dispatch({ type: 'COMMIT_ELEMENT_FRAME_EDIT', beforeFrames });
      },
      () => {
        setSnapGuides({ vertical: [], horizontal: [] });
        for (const bf of beforeFrames) {
          dispatch({ type: 'UPDATE_ELEMENT_FRAME', id: bf.id, frame: bf.frame, skipHistory: true });
        }
      }
    );
  };

  // Resize single selected element
  const handleResizePointerDown = (e: React.PointerEvent, el: CanvasElement, handle: ResizeHandle) => {
    if (activePointersRef.current.size >= 2 || pinchStateRef.current) return;
    e.stopPropagation();
    e.preventDefault();
    if (el.locked) return;

    const orig: ElementFrame = { ...el.frame };
    const startX = e.clientX;
    const startY = e.clientY;
    const minW = Math.max(24, orig.minWidth ?? 24);
    const minH = Math.max(12, orig.minHeight ?? 12);

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / workspace.zoom;
      const dy = (ev.clientY - startY) / workspace.zoom;
      let { x, y, width, height } = orig;

      if (handle.includes('e')) width = Math.max(minW, snapValue(orig.width + dx));
      if (handle.includes('s')) height = Math.max(minH, snapValue(orig.height + dy));
      if (handle.includes('w')) {
        const nextW = Math.max(minW, snapValue(orig.width - dx));
        x = Math.max(0, orig.x + (orig.width - nextW));
        width = orig.x + orig.width - x;
      }
      if (handle.includes('n')) {
        const nextH = Math.max(minH, snapValue(orig.height - dy));
        y = Math.max(0, orig.y + (orig.height - nextH));
        height = orig.y + orig.height - y;
      }

      dispatch({
        type: 'UPDATE_ELEMENT_FRAME',
        id: el.id,
        frame: { x, y, width, height },
        skipHistory: true,
      });
    };

    startPointerSession(
      onMove,
      () => {
        dispatch({ type: 'COMMIT_ELEMENT_FRAME_EDIT', beforeFrames: [{ id: el.id, frame: orig }] });
      },
      () => {
        dispatch({ type: 'UPDATE_ELEMENT_FRAME', id: el.id, frame: orig, skipHistory: true });
      }
    );
  };

  // Drag & drop from LeftNavigationPanel
  const handleArtboardDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes('application/x-forma-element')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  };

  const handleArtboardDrop = (e: React.DragEvent, parentContainer?: CanvasElement) => {
    const rawType = e.dataTransfer.getData('application/x-forma-element') as ElementType;
    if (!rawType) return;
    e.preventDefault();
    e.stopPropagation();

    if (
      parentContainer &&
      canNestElement(parentContainer.type, rawType, parentContainer.id, null, activePage.elements).allowed
    ) {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const pt = clientPointToCanvas(e.clientX, e.clientY, rect, workspace.zoom);
      dispatch({
        type: 'ADD_ELEMENT',
        elementType: rawType,
        parentId: parentContainer.id,
        x: Math.max(8, snapValue(pt.x - 40)),
        y: Math.max(8, snapValue(pt.y - 20)),
      });
    } else {
      const artboardRect =
        artboardRef.current?.getBoundingClientRect() ||
        (e.currentTarget as HTMLElement).getBoundingClientRect();
      const pt = clientPointToCanvas(e.clientX, e.clientY, artboardRect, workspace.zoom);
      dispatch({
        type: 'ADD_ELEMENT',
        elementType: rawType,
        x: Math.max(0, snapValue(pt.x - 80)),
        y: Math.max(0, snapValue(pt.y - 24)),
      });
    }
    onUpdateWorkspace({ selectionTarget: 'element' });
  };

  // Recursive Canvas Element Renderer
  const renderCanvasNode = (el: CanvasElement, isParentFlow = false): React.ReactNode => {
    if (!el.visible) return null;
    const isSelected = selectedIds.includes(el.id);
    const isSingleSelected = isSelected && selectedIds.length === 1;
    const children = getChildElements(activePage.elements, el.id);
    const hasChildren = children.length > 0;
    const isFlow = el.layout.positionMode === 'flow';
    const isContainer = isContainerElementType(el.type);

    const wrapperStyle: React.CSSProperties = isParentFlow
      ? {
          position: 'relative',
          width: el.frame.width,
          maxWidth: '100%',
          height: el.frame.height,
          zIndex: isSelected ? 500 + el.zIndex : el.zIndex,
          flexShrink: 0,
        }
      : {
          position: 'absolute',
          left: el.frame.x,
          top: el.frame.y,
          width: el.frame.width,
          height: el.frame.height,
          zIndex: isSelected ? 500 + el.zIndex : el.zIndex,
        };

    return (
      <div
        key={el.id}
        style={wrapperStyle}
        onPointerDown={(e) => handleElementPointerDown(e, el)}
        onDragOver={(e) => {
          if (isContainer && e.dataTransfer.types.includes('application/x-forma-element')) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        onDrop={(e) => isContainer && handleArtboardDrop(e, el)}
        className={`group touch-none ${
          el.locked ? 'cursor-not-allowed' : workspace.activeTool === 'pan' || spacePressed ? 'cursor-grab' : 'cursor-move'
        }`}
      >
        <CanvasElementRenderer
          element={el}
          designSystem={project.designSystem}
          pages={project.pages}
          mode={workspace.canvasMode}
          breakpoint={orientation === 'portrait' ? 'mobile' : 'desktop'}
          hasChildren={hasChildren}
        >
          {hasChildren && children.map((child) => renderCanvasNode(child, isFlow))}
        </CanvasElementRenderer>

        {/* Selection / Hover Outline */}
        <div
          className={`pointer-events-none absolute inset-0 transition-none ${
            isSelected
              ? el.sourceComponentId
                ? 'ring-2 ring-purple-600'
                : 'ring-2 ring-[#2563EB]'
              : 'group-hover:ring-1 group-hover:ring-blue-400/80'
          }`}
        />

        {/* Selected Dimension / Name Tag */}
        {isSingleSelected && (
          <div
            className={`pointer-events-none absolute -top-5 left-0 px-1.5 py-0.5 rounded-xs text-[10px] font-mono font-semibold text-white whitespace-nowrap tabular-nums ${
              el.sourceComponentId ? 'bg-purple-600' : 'bg-[#2563EB]'
            }`}
          >
            {el.name} · {Math.round(el.frame.width)}×{Math.round(el.frame.height)}
          </div>
        )}

        {/* 8 Resize Handles */}
        {isSingleSelected &&
          !el.locked &&
          !isParentFlow &&
          RESIZE_HANDLES.map((h) => (
            <div
              key={h.id}
              onPointerDown={(e) => handleResizePointerDown(e, el, h.id)}
              style={{ cursor: h.cursor }}
              className={`absolute ${h.posClass} w-3 h-3 rounded-[2px] bg-white border-2 ${
                el.sourceComponentId ? 'border-purple-600' : 'border-[#2563EB]'
              } z-30 shadow-xs after:content-[''] after:absolute after:-inset-3`}
            />
          ))}
      </div>
    );
  };

  const rootElements = getChildElements(activePage.elements, null);
  const isDarkArtboard =
    project.designSystem.themeMode === 'dark' || project.designSystem.visualStyles.includes('dark_ui');
  const activeToolDef = CANVAS_TOOLS.find((t) => t.id === workspace.activeTool) || CANVAS_TOOLS[0];
  const ActiveToolIcon = activeToolDef.icon;

  const anySheetOpenOnCompact =
    isCompact && (workspace.leftOpen || workspace.rightOpen || workspace.bottomOpen);

  return (
    <div className="h-full w-full flex flex-col overflow-hidden bg-[#E5E7EB]">
      {/* Top Figma-Inspired Toolbar */}
      <StudioTopToolbar
        projectName={project.metadata.name}
        activeProjectId={project.metadata.id}
        savedProjects={savedProjects}
        workspace={workspace}
        layoutMode={layout.mode}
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
        onFitZoom={handleFitZoom}
        onRestoreDefaultWorkspace={onRestoreDefaultWorkspace}
        onToggleAiDrawer={onToggleAiDrawer}
        onOpenHandoff={onOpenHandoff}
        onOpenSettings={onOpenSettings}
      />

      {/* Main Workspace Area */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {workspace.previewMode === 'prototype' ? (
          <div className="flex-1 min-w-0 min-h-0">
            <PrototypeModeView
              key={project.metadata.id}
              project={project}
              onExitToDesign={() => onUpdateWorkspace({ previewMode: 'canvas' })}
              onMarkTested={() =>
                dispatch({
                  type: 'UPDATE_APPROVAL',
                  patch: { checklist: { ...project.approval.checklist, prototypeTested: true } },
                })
              }
            />
          </div>
        ) : workspace.previewMode === 'responsive' ? (
          <div className="flex-1 min-w-0 min-h-0">
            <ResponsiveEditorView
              project={project}
              activePage={activePage}
              dispatch={dispatch}
              onContinueToPrototype={() => onUpdateWorkspace({ previewMode: 'prototype' })}
            />
          </div>
        ) : (
          <>
            {/* Left Layers / Assets / Design Panel */}
            <LeftNavigationPanel
              project={project}
              activePage={activePage}
              selectedIds={selectedIds}
              workspace={workspace}
              presentation={layout.leftPanel}
              viewportWidth={viewportSize.width}
              onUpdateWorkspace={onUpdateWorkspace}
              onSelectPage={(pageId) => dispatch({ type: 'SET_ACTIVE_PAGE', pageId })}
              onAddPage={() => dispatch({ type: 'ADD_PAGE' })}
              onSelectElements={(ids, append) => {
                dispatch({ type: 'SELECT_ELEMENTS', ids, append });
                onUpdateWorkspace({ selectionTarget: ids.length > 0 ? 'element' : 'screen' });
              }}
              onAddElement={(type, parentId, overrides) => {
                dispatch({ type: 'ADD_ELEMENT', elementType: type, parentId, overrides });
                onUpdateWorkspace({ selectionTarget: 'element' });
              }}
              onInsertSectionBlock={(sectionId) => {
                dispatch({ type: 'INSERT_SECTION_BLOCK', sectionId });
                onUpdateWorkspace({ selectionTarget: 'element' });
              }}
              onInsertReusableComponent={(componentId) => {
                dispatch({ type: 'INSERT_REUSABLE_COMPONENT', componentId });
                onUpdateWorkspace({ selectionTarget: 'element' });
              }}
              onDeleteReusableComponent={(componentId) =>
                dispatch({ type: 'DELETE_REUSABLE_COMPONENT', componentId })
              }
              onSaveReusableComponent={(elementId, name, category) =>
                dispatch({ type: 'SAVE_REUSABLE_COMPONENT', elementId, name, category })
              }
              onApplyWireframeTemplate={(templateId) =>
                dispatch({ type: 'APPLY_WIREFRAME_TEMPLATE', pageId: activePage.id, templateId })
              }
              onUpdateElement={(id, updater) => dispatch({ type: 'UPDATE_ELEMENTS', ids: [id], updater })}
              onReparentElement={(elementId, newParentId) =>
                dispatch({ type: 'REPARENT_ELEMENT', elementId, newParentId })
              }
              onLayerOrder={(id, direction) => dispatch({ type: 'LAYER_ORDER', id, direction })}
              onDuplicateElement={(id) => {
                dispatch({ type: 'SELECT_ELEMENTS', ids: [id] });
                dispatch({ type: 'DUPLICATE_SELECTED' });
              }}
              onDeleteElement={(id) => {
                dispatch({ type: 'SELECT_ELEMENTS', ids: [id] });
                dispatch({ type: 'DELETE_SELECTED' });
              }}
              onSetDesignSystem={(baseSystem) => dispatch({ type: 'SET_DESIGN_SYSTEM', baseSystem })}
              onUpdateDesignSystem={(patch) => dispatch({ type: 'UPDATE_DESIGN_SYSTEM', patch })}
              onToggleSavedColor={(color) => dispatch({ type: 'TOGGLE_SAVED_COLOR', color })}
              onRecordRecentColor={(color) => dispatch({ type: 'RECORD_RECENT_COLOR', color })}
              onUpdateMetadata={(patch) => dispatch({ type: 'UPDATE_METADATA', patch })}
              onOpenHandoff={onOpenHandoff}
              onOpenSettings={onOpenSettings}
            />

            {/* Center Canvas + Bottom Dock */}
            <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden relative">
              {/* Optional Horizontal Ruler (Wide only) */}
              {isWide && workspace.showRulers && (
                <div className="h-5 bg-[#F1F5F9] border-b border-slate-300 flex items-end overflow-hidden shrink-0 select-none pl-5">
                  <div className="flex items-end text-[9px] font-mono text-slate-400 tabular-nums">
                    {Array.from({ length: 16 }, (_, i) => (
                      <div key={i} className="w-[100px] border-l border-slate-300 pl-1 pb-0.5 shrink-0">
                        {i * 100}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Infinite Canvas Stage */}
              <div
                ref={stageRef}
                onPointerDownCapture={handleStagePointerDownCapture}
                onPointerDown={handleStagePointerDown}
                onPointerMove={handleStagePointerMove}
                onPointerUp={handleStagePointerEnd}
                onPointerCancel={handleStagePointerEnd}
                data-canvas-backdrop="true"
                className={`flex-1 min-h-0 overflow-auto studio-scroll relative touch-none select-none ${
                  workspace.canvasMode === 'wireframe'
                    ? 'wireframe-grid-bg'
                    : workspace.showGrid
                    ? 'canvas-dot-grid'
                    : 'canvas-plain-stage'
                } ${workspace.activeTool === 'pan' || spacePressed ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'}`}
              >
                {/* Floating Contextual Selection Bar */}
                {selectedElements.length > 0 && (
                  <div className="sticky top-2.5 left-0 right-0 z-30 flex justify-center pointer-events-none px-2">
                    <div className="pointer-events-auto inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-[#181A1F]/95 text-white border border-[#323744] shadow-xl max-w-full overflow-x-auto no-scrollbar">
                      <span className="text-[11px] font-semibold px-1.5 truncate max-w-[110px] sm:max-w-[160px]">
                        {selectedElements.length === 1 ? selectedElements[0].name : `${selectedElements.length} selected`}
                      </span>
                      <div className="w-px h-4 bg-[#323744] shrink-0" />
                      {!isWide && (
                        <button
                          type="button"
                          onClick={() => openExclusiveSheet('right', { rightOpen: true, selectionTarget: 'element' })}
                          className="h-8 px-2 rounded-lg bg-[#2563EB] hover:bg-blue-500 text-[11px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'DUPLICATE_SELECTED' })}
                        title="Duplicate"
                        aria-label="Duplicate selected"
                        className="h-8 w-8 rounded-lg hover:bg-[#2B303B] flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {selectedElements.length >= 2 && (
                        <button
                          type="button"
                          onClick={() => dispatch({ type: 'GROUP_SELECTED' })}
                          title="Group"
                          aria-label="Group selected"
                          className="h-8 w-8 rounded-lg hover:bg-[#2B303B] flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Group className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {selectedElements.some((e) => e.groupId) && (
                        <button
                          type="button"
                          onClick={() => dispatch({ type: 'UNGROUP_SELECTED' })}
                          title="Ungroup"
                          aria-label="Ungroup selected"
                          className="h-8 w-8 rounded-lg hover:bg-[#2B303B] flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Ungroup className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          dispatch({
                            type: 'UPDATE_ELEMENTS',
                            ids: selectedIds,
                            updater: (el) => ({ ...el, locked: !el.locked }),
                          })
                        }
                        title={selectedElements[0]?.locked ? 'Unlock' : 'Lock'}
                        aria-label="Toggle lock"
                        className="h-8 w-8 rounded-lg hover:bg-[#2B303B] flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        {selectedElements[0]?.locked ? (
                          <Unlock className="w-3.5 h-3.5 text-amber-400" />
                        ) : (
                          <Lock className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'DELETE_SELECTED' })}
                        title="Delete"
                        aria-label="Delete selected"
                        className="h-8 w-8 rounded-lg hover:bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Scaled Artboard Wrapper */}
                <div
                  data-canvas-backdrop="true"
                  className="min-w-full min-h-full flex items-start justify-center pt-8 pb-28 px-8"
                >
                  <div
                    style={{
                      width: artboardWidth * workspace.zoom,
                      height: (artboardHeight + 28) * workspace.zoom,
                      transform: `translate3d(${workspace.panOffset.x}px, ${workspace.panOffset.y}px, 0)`,
                      transformOrigin: 'top left',
                    }}
                    className="relative shrink-0"
                  >
                    <div
                      style={{
                        width: artboardWidth,
                        transform: `scale(${workspace.zoom})`,
                        transformOrigin: 'top left',
                      }}
                    >
                      {/* Figma-style Frame Label Directly Above Artboard */}
                      <div className="h-7 flex items-center justify-between gap-2 px-0.5 text-slate-600">
                        <button
                          type="button"
                          onClick={() => {
                            dispatch({ type: 'CLEAR_SELECTION' });
                            onUpdateWorkspace({ selectionTarget: 'screen' });
                          }}
                          className="text-xs font-semibold hover:text-blue-600 truncate cursor-pointer"
                        >
                          {activePage.name}
                        </button>
                        <span className="text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
                          {artboardWidth} × {artboardHeight}
                        </span>
                      </div>

                      {/* Artboard Surface */}
                      <div
                        ref={artboardRef}
                        onPointerDown={handleArtboardPointerDown}
                        onDragOver={handleArtboardDragOver}
                        onDrop={(e) => handleArtboardDrop(e)}
                        style={{
                          width: artboardWidth,
                          height: artboardHeight,
                          backgroundColor:
                            workspace.canvasMode === 'wireframe'
                              ? '#FFFFFF'
                              : activePage.backgroundColor ||
                                project.designSystem.backgroundColor ||
                                (isDarkArtboard ? '#0B1120' : '#F8FAFC'),
                        }}
                        className="relative shadow-xl ring-1 ring-slate-900/10 overflow-hidden"
                      >
                        {rootElements.length === 0 ? (
                          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center p-8 text-slate-400">
                            <p className="text-sm font-semibold">Blank Screen &ldquo;{activePage.name}&rdquo;</p>
                            <p className="text-xs mt-1">
                              {isWide
                                ? 'Drag components from the Assets panel or pick a tool from the top bar.'
                                : 'Tap Insert in the bottom dock to add UI blocks, sections, or templates.'}
                            </p>
                          </div>
                        ) : (
                          rootElements.map((el) => renderCanvasNode(el, false))
                        )}

                        {/* Smart Snap Guides */}
                        {snapGuides.vertical.map((x, idx) => (
                          <div
                            key={`vg-${idx}`}
                            style={{ left: x }}
                            className="pointer-events-none absolute top-0 bottom-0 w-px bg-rose-500 z-[900]"
                          />
                        ))}
                        {snapGuides.horizontal.map((y, idx) => (
                          <div
                            key={`hg-${idx}`}
                            style={{ top: y }}
                            className="pointer-events-none absolute left-0 right-0 h-px bg-rose-500 z-[900]"
                          />
                        ))}

                        {/* Marquee Box */}
                        {marquee && (
                          <div
                            style={{
                              left: Math.min(marquee.startX, marquee.curX),
                              top: Math.min(marquee.startY, marquee.curY),
                              width: Math.abs(marquee.curX - marquee.startX),
                              height: Math.abs(marquee.curY - marquee.startY),
                            }}
                            className="pointer-events-none absolute border border-[#2563EB] bg-[#2563EB]/12 z-[910]"
                          />
                        )}

                        {/* Canvas Comments */}
                        {(activePage.comments || []).map((cmt, idx) => (
                          <div
                            key={cmt.id}
                            style={{ left: cmt.x, top: cmt.y }}
                            className="absolute z-[920]"
                            onPointerDown={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => setOpenCommentId(openCommentId === cmt.id ? null : cmt.id)}
                              className={`w-7 h-7 rounded-full border-2 border-white shadow-md text-[11px] font-bold flex items-center justify-center cursor-pointer ${
                                cmt.resolved ? 'bg-emerald-600 text-white' : 'bg-[#2563EB] text-white'
                              }`}
                            >
                              {cmt.resolved ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                            </button>
                            {openCommentId === cmt.id && (
                              <div className="mt-1.5 w-56 rounded-xl bg-white border border-slate-200 shadow-xl p-2.5 text-slate-900 space-y-2">
                                <div className="flex items-center justify-between text-[10px] text-slate-500">
                                  <span className="font-semibold">{cmt.author}</span>
                                  <button type="button" onClick={() => setOpenCommentId(null)}>
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                                <p className="text-xs m-0 leading-snug">{cmt.text}</p>
                                <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-100 text-[10px]">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      dispatch({
                                        type: 'UPDATE_COMMENT',
                                        commentId: cmt.id,
                                        patch: { resolved: !cmt.resolved },
                                      })
                                    }
                                    className="font-semibold text-blue-600 hover:underline cursor-pointer"
                                  >
                                    {cmt.resolved ? 'Reopen' : 'Resolve'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      dispatch({ type: 'DELETE_COMMENT', commentId: cmt.id });
                                      setOpenCommentId(null);
                                    }}
                                    className="font-semibold text-rose-600 hover:underline cursor-pointer"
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
                            style={{
                              left: Math.max(8, Math.min(artboardWidth - 230, draftComment.x)),
                              top: Math.max(8, draftComment.y),
                            }}
                            className="absolute z-[930] w-56 rounded-xl bg-white border border-slate-300 shadow-2xl p-2.5 space-y-2"
                            onPointerDown={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-800">
                              <MessageSquare className="w-3.5 h-3.5 text-blue-600" /> Add Note
                            </div>
                            <textarea
                              rows={2}
                              autoFocus
                              value={draftComment.text}
                              onChange={(e) => setDraftComment({ ...draftComment, text: e.target.value })}
                              placeholder="Write design feedback..."
                              className="w-full p-1.5 text-xs border border-slate-200 rounded bg-slate-50 focus:bg-white"
                            />
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setDraftComment(null)}
                                className="px-2 py-1 text-[11px] text-slate-600 cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (draftComment.text.trim()) {
                                    dispatch({
                                      type: 'ADD_COMMENT',
                                      x: draftComment.x,
                                      y: draftComment.y,
                                      text: draftComment.text,
                                    });
                                  }
                                  setDraftComment(null);
                                  onUpdateWorkspace({ activeTool: 'select' });
                                }}
                                className="px-2.5 py-1 rounded bg-[#2563EB] text-white text-[11px] font-semibold cursor-pointer"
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

              {/* Floating Figma UI3-Style Bottom Action Dock (Compact & Medium touch devices) */}
              {!isWide && !anySheetOpenOnCompact && !workspace.bottomOpen && (
                <div className="fixed left-1/2 -translate-x-1/2 safe-bottom-offset z-30 flex flex-col items-center gap-2 max-w-[calc(100vw-20px)]">
                  {toolPickerOpen && (
                    <div className="p-2 rounded-2xl bg-[#181A1F]/95 border border-[#323744] shadow-2xl grid grid-cols-4 gap-1 w-[292px] max-w-[calc(100vw-24px)] text-slate-100">
                      {CANVAS_TOOLS.map((tool) => {
                        const Icon = tool.icon;
                        const active = workspace.activeTool === tool.id;
                        return (
                          <button
                            key={tool.id}
                            type="button"
                            onClick={() => handleSelectTool(tool.id)}
                            className={`min-h-[48px] px-1 py-1.5 rounded-xl flex flex-col items-center justify-center gap-1 text-[10px] font-medium cursor-pointer ${
                              active ? 'bg-[#2563EB] text-white' : 'hover:bg-[#2A2F3A] text-slate-300'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                            <span>{tool.short}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <nav
                    aria-label="Canvas quick dock"
                    className="flex items-center gap-1 px-1.5 py-1 rounded-2xl bg-[#181A1F]/95 border border-[#323744] shadow-2xl text-slate-200 backdrop-blur-md"
                  >
                    <button
                      data-touch-target
                      type="button"
                      onClick={() => openExclusiveSheet('left', { leftSection: 'layers' })}
                      className={`h-11 px-2.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                        workspace.leftOpen && workspace.leftSection === 'layers'
                          ? 'bg-[#2B303B] text-white'
                          : 'hover:bg-[#252932] text-slate-300'
                      }`}
                    >
                      <Layers className="w-4 h-4" />
                      <span>Layers</span>
                    </button>

                    <button
                      data-touch-target
                      type="button"
                      onClick={() => openExclusiveSheet('left', { leftSection: 'components' })}
                      className="h-11 px-2.5 rounded-xl hover:bg-[#252932] text-slate-300 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Insert</span>
                    </button>

                    <button
                      data-touch-target
                      type="button"
                      onClick={() => setToolPickerOpen((v) => !v)}
                      aria-expanded={toolPickerOpen}
                      className="h-11 px-3 rounded-xl bg-[#2563EB] hover:bg-blue-500 text-white flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer shadow-md"
                    >
                      <ActiveToolIcon className="w-4 h-4" />
                      <span>{activeToolDef.short}</span>
                    </button>

                    <button
                      data-touch-target
                      type="button"
                      onClick={() =>
                        openExclusiveSheet('right', {
                          selectionTarget: selectedIds.length > 0 ? 'element' : 'screen',
                        })
                      }
                      className={`h-11 px-2.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                        workspace.rightOpen ? 'bg-[#2B303B] text-white' : 'hover:bg-[#252932] text-slate-300'
                      }`}
                    >
                      <SlidersHorizontal className="w-4 h-4" />
                      <span>Inspect</span>
                    </button>

                    <button
                      data-touch-target
                      type="button"
                      onClick={() => openExclusiveSheet('bottom', { bottomTab: 'pages' })}
                      className={`h-11 px-2.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                        workspace.bottomOpen ? 'bg-[#2B303B] text-white' : 'hover:bg-[#252932] text-slate-300'
                      }`}
                    >
                      <FileText className="w-4 h-4" />
                      <span>Pages</span>
                    </button>
                  </nav>
                </div>
              )}

              {/* Bottom Dock / Sheet */}
              <BottomWorkspacePanel
                project={project}
                activePage={activePage}
                workspace={workspace}
                presentation={layout.bottomPanel}
                onUpdateWorkspace={onUpdateWorkspace}
                onSelectPage={(pageId) => dispatch({ type: 'SET_ACTIVE_PAGE', pageId })}
                onSetHomePage={(pageId) => dispatch({ type: 'SET_HOME_PAGE', pageId })}
                onAddPage={(name, template) => dispatch({ type: 'ADD_PAGE', name, template })}
                onRenamePage={(pageId, name) => dispatch({ type: 'UPDATE_PAGE', pageId, patch: { name } })}
                onReorderPage={(fromIndex, toIndex) =>
                  dispatch({ type: 'REORDER_PAGE_LIST', fromIndex, toIndex })
                }
                onDuplicatePage={(pageId) => dispatch({ type: 'DUPLICATE_PAGE', pageId })}
                onDeletePage={(pageId) => dispatch({ type: 'DELETE_PAGE', pageId })}
                onApplyWireframeTemplate={(pageId, templateId) =>
                  dispatch({ type: 'APPLY_WIREFRAME_TEMPLATE', pageId, templateId })
                }
                onReorderElements={(pageId, fromIndex, toIndex) =>
                  dispatch({ type: 'REORDER_PAGE_ELEMENTS', pageId, fromIndex, toIndex })
                }
                onTogglePageLink={(fromPageId, toPageId) =>
                  dispatch({ type: 'TOGGLE_PAGE_LINK', fromPageId, toPageId })
                }
                onUpdateFlowEdgeLabel={(fromPageId, toPageId, label) =>
                  dispatch({ type: 'UPDATE_PAGE_FLOW_EDGE', fromPageId, toPageId, label })
                }
                onSelectElement={(pageId, elementId) => {
                  dispatch({ type: 'SET_ACTIVE_PAGE', pageId });
                  dispatch({ type: 'SELECT_ELEMENTS', ids: [elementId] });
                  openExclusiveSheet('right', { rightOpen: true, selectionTarget: 'element' });
                }}
              />
            </div>

            {/* Right Properties Inspector */}
            <PropertiesInspector
              project={project}
              activePage={activePage}
              selectedElements={selectedElements}
              workspace={workspace}
              presentation={layout.rightPanel}
              viewportWidth={viewportSize.width}
              onUpdateWorkspace={onUpdateWorkspace}
              onUpdateElements={(ids, updater) => dispatch({ type: 'UPDATE_ELEMENTS', ids, updater })}
              onUpdatePage={(pageId, patch) => dispatch({ type: 'UPDATE_PAGE', pageId, patch })}
              onSetHomePage={(pageId) => dispatch({ type: 'SET_HOME_PAGE', pageId })}
              onUpdateMetadata={(patch) => dispatch({ type: 'UPDATE_METADATA', patch })}
              onUpdateDesignSystem={(patch) => dispatch({ type: 'UPDATE_DESIGN_SYSTEM', patch })}
              onAlignSelected={(alignment) => dispatch({ type: 'ALIGN_SELECTED', alignment })}
              onDistributeSelected={(axis) => dispatch({ type: 'DISTRIBUTE_SELECTED', axis })}
              onGroupSelected={() => dispatch({ type: 'GROUP_SELECTED' })}
              onUngroupSelected={() => dispatch({ type: 'UNGROUP_SELECTED' })}
              onSaveReusable={(elementId, name, category) =>
                dispatch({ type: 'SAVE_REUSABLE_COMPONENT', elementId, name, category })
              }
              onUpdateReusableMaster={(elementId) => {
                const el = activePage.elements.find((item) => item.id === elementId);
                if (!el || !el.sourceComponentId) return;
                dispatch({
                  type: 'UPDATE_REUSABLE_COMPONENT',
                  componentId: el.sourceComponentId,
                  patch: {
                    templatePatch: {
                      content: el.content,
                      appearance: el.appearance,
                      layout: el.layout,
                      advanced: el.advanced,
                    },
                  },
                });
              }}
              onDetachReusable={(elementId) => dispatch({ type: 'DETACH_REUSABLE_INSTANCE', elementId })}
              onToggleSavedColor={(color) => dispatch({ type: 'TOGGLE_SAVED_COLOR', color })}
              onRecordRecentColor={(color) => dispatch({ type: 'RECORD_RECENT_COLOR', color })}
              onDuplicateSelected={() => dispatch({ type: 'DUPLICATE_SELECTED' })}
              onDeleteSelected={() => dispatch({ type: 'DELETE_SELECTED' })}
              onCopyToPage={(targetPageId) => dispatch({ type: 'COPY_ELEMENTS_TO_PAGE', targetPageId })}
            />
          </>
        )}

        {/* Fullscreen Sitemap / Wireframe Overlay */}
        {workspace.bottomFullscreen !== 'none' && workspace.previewMode === 'canvas' && (
          <div className="fixed inset-0 z-50 bg-slate-100 flex flex-col">
            <div className="min-h-[48px] px-4 bg-[#181A1F] text-white border-b border-[#2D313B] flex items-center justify-between gap-2 shrink-0">
              <span className="font-display font-bold text-sm capitalize">
                {workspace.bottomFullscreen.replace('_', ' ')} · {project.metadata.name}
              </span>
              <button
                data-touch-target
                type="button"
                onClick={() => onUpdateWorkspace({ bottomFullscreen: 'none' })}
                className="h-9 px-3 rounded-lg bg-[#2563EB] hover:bg-blue-500 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Return to Canvas
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden">
              {workspace.bottomFullscreen === 'wireframes' ? (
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
                  onContinueToCanvas={() => onUpdateWorkspace({ bottomFullscreen: 'none' })}
                />
              ) : (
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
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
