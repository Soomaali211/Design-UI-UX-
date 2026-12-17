import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  MessageSquare,
  X,
} from 'lucide-react';
import {
  CanvasElement,
  CanvasToolId,
  DesignLibrary,
  ElementFrame,
  ElementType,
  ProjectState,
  PrototypeConnection,
  ResolvedComponentRole,
  SavedProjectSummary,
  SitemapPage,
  VectorPoint,
  WorkspaceState,
} from '../types/studio';
import { findMainComponentElement, getElementComponentRole } from '../engine/ComponentRegistry';
import { defaultLibraryStorage } from '../engine/LibraryManager';
import { createDefaultAction, createPrototypeConnection } from '../engine/PrototypeGraph';
import { resolvePageElementsWithVariables } from '../engine/VariableBindingManager';
import { clientPointToCanvas } from '../utils/canvasCoordinates';
import { resolveMarqueeSelection, restoreMarqueeSelection } from '../utils/canvasSelection';
import {
  computeRotationAngle,
  computeSmartGuidesAndDistances,
  DistanceIndicator,
  getAbsoluteElementRect,
  getMultiSelectionBounds,
  normalizeVectorDraft,
  Rect,
} from '../utils/canvasTransforms';
import { canNestElement, getChildElements, getDescendantIds, isContainerElementType } from '../utils/layoutRules';
import { bindCancelablePointerSession } from '../utils/pointerSession';
import { StudioAction } from '../utils/studioReducer';
import { resolveWorkspaceLayout } from '../utils/workspaceLayout';
import { BottomWorkspacePanel } from './BottomWorkspacePanel';
import { CanvasContextMenu } from './CanvasContextMenu';
import { CanvasElementRenderer } from './CanvasElementRenderer';
import { CanvasMinimap } from './CanvasMinimap';
import { CanvasRulers } from './CanvasRulers';
import { ContextualSelectionBar } from './ContextualSelectionBar';
import { FloatingToolDock } from './FloatingToolDock';
import { LeftNavigationPanel } from './LeftNavigationPanel';
import { PropertiesInspector } from './PropertiesInspector';
import { PrototypeModeView } from './PrototypeModeView';
import { DraftWire, PrototypeWiresOverlay } from './PrototypeWiresOverlay';
import { ResponsiveEditorView } from './ResponsiveEditorView';
import { SitemapBuilderView } from './SitemapBuilderView';
import { StudioTopToolbar } from './StudioTopToolbar';
import { WireframeDesignerView } from './WireframeDesignerView';
import { SomaliHelpText } from './SomaliHelpText';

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
  autosaveStatus?: 'idle' | 'saving' | 'saved';
  aiDrawerOpen: boolean;
  dispatch: React.Dispatch<StudioAction>;
  onUpdateWorkspace: (patch: Partial<WorkspaceState>) => void;
  onRestoreDefaultWorkspace: () => void;
  onSaveProject: () => void;
  onOpenExport: () => void;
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
  distances: DistanceIndicator[];
}

interface DrawDraft {
  type: ElementType;
  parentId: string | null;
  startX: number;
  startY: number;
  curX: number;
  curY: number;
  parentOffsetX: number;
  parentOffsetY: number;
}

const EMPTY_GUIDES: SnapGuideLines = { vertical: [], horizontal: [], distances: [] };
const INLINE_EDITABLE_TYPES = new Set<ElementType>(['heading', 'text', 'badge', 'button', 'modal_trigger']);
const DEFAULT_VECTOR_POINTS: VectorPoint[] = [
  { x: 0.04, y: 0.96 },
  { x: 0.5, y: 0.04 },
  { x: 0.96, y: 0.96 },
];
const VIRTUALIZATION_THRESHOLD = 60;
const VIRTUALIZATION_MARGIN = 400;

function isDarkHexColor(hex?: string): boolean {
  const s = (hex || '').trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(s)) return false;
  const r = Number.parseInt(s.slice(1, 3), 16);
  const g = Number.parseInt(s.slice(3, 5), 16);
  const b = Number.parseInt(s.slice(5, 7), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b < 110;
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
      return 'frame';
    case 'container':
      return 'container';
    case 'rectangle':
      return 'rectangle';
    case 'ellipse':
      return 'ellipse';
    case 'line':
      return 'line';
    case 'arrow':
      return 'arrow';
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
  autosaveStatus,
  aiDrawerOpen,
  dispatch,
  onUpdateWorkspace,
  onRestoreDefaultWorkspace,
  onSaveProject,
  onOpenExport,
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
  const [snapGuides, setSnapGuides] = useState<SnapGuideLines>(EMPTY_GUIDES);
  const [drawDraft, setDrawDraft] = useState<DrawDraft | null>(null);
  const [penDraft, setPenDraft] = useState<VectorPoint[]>([]);
  const [penCursor, setPenCursor] = useState<VectorPoint | null>(null);
  const [rotatingAngle, setRotatingAngle] = useState<{ id: string; angle: number } | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [editingVectorId, setEditingVectorId] = useState<string | null>(null);
  const [stageMetrics, setStageMetrics] = useState({ width: 0, height: 0, originX: 0, originY: 0 });
  const [draftComment, setDraftComment] = useState<{ x: number; y: number; text: string } | null>(null);
  const [openCommentId, setOpenCommentId] = useState<string | null>(null);
  const [localLibraries, setLocalLibraries] = useState<DesignLibrary[]>([]);
  const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(null);
  const [draftWire, setDraftWire] = useState<DraftWire | null>(null);
  const [tapConnectSourceId, setTapConnectSourceId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; elementId: string } | null>(null);
  const [variablesFullTableOpen, setVariablesFullTableOpen] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const artboardRef = useRef<HTMLDivElement | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressCancelRef = useRef<(() => void) | null>(null);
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
  const panOffsetRef = useRef(workspace.panOffset);
  panOffsetRef.current = workspace.panOffset;
  const showRulersRef = useRef(workspace.showRulers);
  showRulersRef.current = workspace.showRulers;
  const workspaceWidthRef = useRef(1120);
  const onUpdateWorkspaceRef = useRef(onUpdateWorkspace);
  onUpdateWorkspaceRef.current = onUpdateWorkspace;

  const clearLongPress = useCallback(() => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (longPressCancelRef.current) {
      const fn = longPressCancelRef.current;
      longPressCancelRef.current = null;
      fn();
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const libs = await defaultLibraryStorage.listLibraries();
        if (!cancelled) setLocalLibraries(libs);
      } catch {
        // Ignore storage read errors in restricted contexts
      }
    })();
    return () => {
      cancelled = true;
      clearLongPress();
    };
  }, [clearLongPress]);

  const handleSaveLibrary = useCallback(async (library: DesignLibrary) => {
    try {
      await defaultLibraryStorage.saveLibrary(library);
      setLocalLibraries((prev) => {
        const exists = prev.some((l) => l.id === library.id);
        return exists ? prev.map((l) => (l.id === library.id ? library : l)) : [library, ...prev];
      });
    } catch {
      // Ignore storage write errors in restricted contexts
    }
  }, []);

  const handleDeleteLibrary = useCallback(async (libraryId: string) => {
    try {
      await defaultLibraryStorage.deleteLibrary(libraryId);
      setLocalLibraries((prev) => prev.filter((l) => l.id !== libraryId));
    } catch {
      // Ignore storage delete errors in restricted contexts
    }
  }, []);

  useEffect(() => {
    setSelectedConnectionId(null);
    setTapConnectSourceId(null);
    setContextMenu(null);
    setDraftWire(null);
  }, [activePage.id]);

  useEffect(() => {
    if (workspace.canvasMode !== 'prototype') {
      setSelectedConnectionId(null);
      setTapConnectSourceId(null);
      setDraftWire(null);
    }
  }, [workspace.canvasMode]);

  const resolvedElementsMap = useMemo(
    () => resolvePageElementsWithVariables(activePage.elements, project, activePage),
    [activePage, project]
  );

  const handleSelectMainElement = useCallback(
    (pageId: string, elementId: string) => {
      dispatch({ type: 'SET_ACTIVE_PAGE', pageId });
      dispatch({ type: 'SELECT_ELEMENTS', ids: [elementId] });
      onUpdateWorkspace({ selectionTarget: 'element', rightOpen: true });
    },
    [dispatch, onUpdateWorkspace]
  );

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
        const prevZoom = zoomRef.current;
        const delta = e.deltaY < 0 ? 0.08 : -0.08;
        const nextZoom = Math.max(0.15, Math.min(3, Number((prevZoom + delta).toFixed(2))));
        if (nextZoom === prevZoom) return;
        const artboard = artboardRef.current;
        if (artboard) {
          const aRect = artboard.getBoundingClientRect();
          const canvasX = (e.clientX - aRect.left) / prevZoom;
          const canvasY = (e.clientY - aRect.top) / prevZoom;
          const padX = showRulersRef.current ? 84 : 80;
          const innerW = Math.max(0, el.clientWidth - padX);
          const oldAutoX = Math.max(0, (innerW - workspaceWidthRef.current * prevZoom) / 2);
          const newAutoX = Math.max(0, (innerW - workspaceWidthRef.current * nextZoom) / 2);
          const nextPanX = Math.round(
            panOffsetRef.current.x + canvasX * (prevZoom - nextZoom) - (newAutoX - oldAutoX)
          );
          const nextPanY = Math.round(panOffsetRef.current.y + canvasY * (prevZoom - nextZoom));
          onUpdateWorkspaceRef.current({ zoom: nextZoom, panOffset: { x: nextPanX, y: nextPanY } });
        } else {
          onUpdateWorkspaceRef.current({ zoom: nextZoom });
        }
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

  const selectedBounds = useMemo(
    () => getMultiSelectionBounds(selectedElements.map((el) => getAbsoluteElementRect(activePage.elements, el))),
    [activePage.elements, selectedElements]
  );

  const { workspaceWidth, workspaceHeight } = useMemo(() => {
    let maxRight = artboardWidth;
    let maxBottom = artboardHeight;
    for (const el of activePage.elements) {
      const abs = getAbsoluteElementRect(activePage.elements, el);
      if (abs.x + abs.width > artboardWidth) {
        maxRight = Math.max(maxRight, abs.x + abs.width + 120);
      }
      if (abs.y + abs.height > artboardHeight) {
        maxBottom = Math.max(maxBottom, abs.y + abs.height + 120);
      }
    }
    return { workspaceWidth: Math.ceil(maxRight), workspaceHeight: Math.ceil(maxBottom) };
  }, [activePage.elements, artboardHeight, artboardWidth]);
  workspaceWidthRef.current = workspaceWidth;

  useEffect(() => {
    if (workspace.activeTool !== 'pen') {
      setPenDraft([]);
      setPenCursor(null);
    }
  }, [workspace.activeTool, activePage.id]);

  useEffect(() => {
    if (editingTextId && !selectedIds.includes(editingTextId)) {
      setEditingTextId(null);
    }
  }, [editingTextId, selectedIds, activePage.id]);

  useEffect(() => {
    if (
      editingVectorId &&
      (selectedIds.length !== 1 ||
        selectedIds[0] !== editingVectorId ||
        workspace.activeTool !== 'select' ||
        !activePage.elements.some((el) => el.id === editingVectorId && el.type === 'vector' && !el.locked))
    ) {
      setEditingVectorId(null);
    }
  }, [editingVectorId, selectedIds, activePage.id, activePage.elements, workspace.activeTool]);

  const updateStageMetrics = useCallback(() => {
    const stage = stageRef.current;
    const artboard = artboardRef.current;
    if (!stage || !artboard) return;
    const sRect = stage.getBoundingClientRect();
    const aRect = artboard.getBoundingClientRect();
    const next = {
      width: Math.round(sRect.width),
      height: Math.round(sRect.height),
      originX: Math.round(aRect.left - sRect.left),
      originY: Math.round(aRect.top - sRect.top),
    };
    setStageMetrics((prev) =>
      prev.width === next.width &&
      prev.height === next.height &&
      prev.originX === next.originX &&
      prev.originY === next.originY
        ? prev
        : next
    );
  }, []);

  useEffect(() => {
    if (workspace.previewMode !== 'canvas') return;
    const raf = window.requestAnimationFrame(updateStageMetrics);
    const stage = stageRef.current;
    if (!stage) return () => window.cancelAnimationFrame(raf);
    const onScroll = () => updateStageMetrics();
    stage.addEventListener('scroll', onScroll, { passive: true });
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateStageMetrics);
      ro.observe(stage);
    }
    return () => {
      window.cancelAnimationFrame(raf);
      stage.removeEventListener('scroll', onScroll);
      ro?.disconnect();
    };
  }, [
    updateStageMetrics,
    workspace.previewMode,
    workspace.zoom,
    workspace.panOffset.x,
    workspace.panOffset.y,
    workspace.showRulers,
    workspace.showMinimap,
    workspace.leftOpen,
    workspace.rightOpen,
    workspace.leftWidth,
    workspace.rightWidth,
    workspace.bottomOpen,
    viewportSize.width,
    viewportSize.height,
    artboardWidth,
    artboardHeight,
  ]);

  const viewportRect: Rect = useMemo(() => {
    const z = Math.max(0.15, workspace.zoom);
    return {
      x: -stageMetrics.originX / z,
      y: -stageMetrics.originY / z,
      width: (stageMetrics.width || viewportSize.width) / z,
      height: (stageMetrics.height || viewportSize.height) / z,
    };
  }, [stageMetrics, viewportSize.height, viewportSize.width, workspace.zoom]);

  const handleMinimapNavigate = useCallback(
    (centerCanvasX: number, centerCanvasY: number) => {
      const z = Math.max(0.15, workspace.zoom);
      const viewW = stageMetrics.width || viewportSize.width;
      const viewH = stageMetrics.height || viewportSize.height;
      const desiredOriginX = viewW / 2 - centerCanvasX * z;
      const desiredOriginY = viewH / 2 - centerCanvasY * z;
      onUpdateWorkspace({
        panOffset: {
          x: Math.round(workspace.panOffset.x + (desiredOriginX - stageMetrics.originX)),
          y: Math.round(workspace.panOffset.y + (desiredOriginY - stageMetrics.originY)),
        },
      });
    },
    [onUpdateWorkspace, stageMetrics, viewportSize.height, viewportSize.width, workspace.panOffset.x, workspace.panOffset.y, workspace.zoom]
  );

  // Single-sheet exclusivity on compact phones
  const openExclusiveSheet = useCallback(
    (which: 'left' | 'right' | 'bottom', extra?: Partial<WorkspaceState>) => {
      if (isCompact) {
        const sameLeft = which === 'left' && workspace.leftOpen && (!extra?.leftSection || extra.leftSection === workspace.leftSection);
        const sameRight = which === 'right' && workspace.rightOpen;
        const sameBottom = which === 'bottom' && workspace.bottomOpen;
        if (sameLeft || sameRight || sameBottom) {
          onUpdateWorkspace({ leftOpen: false, rightOpen: false, bottomOpen: false });
          return;
        }
        onUpdateWorkspace({
          leftOpen: which === 'left',
          rightOpen: which === 'right',
          bottomOpen: which === 'bottom',
          ...extra,
        });
      } else {
        const switchLeftTab =
          which === 'left' && workspace.leftOpen && Boolean(extra?.leftSection) && extra?.leftSection !== workspace.leftSection;
        onUpdateWorkspace({
          ...(which === 'left' ? { leftOpen: switchLeftTab ? true : !workspace.leftOpen } : {}),
          ...(which === 'right' ? { rightOpen: !workspace.rightOpen } : {}),
          ...(which === 'bottom' ? { bottomOpen: !workspace.bottomOpen } : {}),
          ...extra,
        });
      }
    },
    [isCompact, onUpdateWorkspace, workspace.bottomOpen, workspace.leftOpen, workspace.leftSection, workspace.rightOpen]
  );

  const handleFitZoom = useCallback(() => {
    const rect = stageRef.current?.getBoundingClientRect();
    const availW = Math.max(240, (rect?.width || viewportSize.width) - (isCompact ? 32 : 96));
    const availH = Math.max(240, (rect?.height || viewportSize.height - 120) - (isCompact ? 120 : 96));
    const scaleW = availW / artboardWidth;
    const scaleH = availH / Math.min(artboardHeight, 920);
    const nextZoom = Math.max(0.15, Math.min(1.5, Number(Math.min(scaleW, scaleH).toFixed(2))));
    onUpdateWorkspace({ zoom: nextZoom, panOffset: { x: 0, y: 0 } });
  }, [artboardHeight, artboardWidth, isCompact, onUpdateWorkspace, viewportSize.height, viewportSize.width]);

  const handleSelectTool = useCallback(
    (tool: CanvasToolId) => {
      if (tool === 'components') {
        openExclusiveSheet('left', { leftOpen: true, leftSection: 'components', activeTool: 'select' });
        return;
      }
      onUpdateWorkspace({ activeTool: tool, previewMode: 'canvas' });
    },
    [onUpdateWorkspace, openExclusiveSheet]
  );

  const snapValue = useCallback(
    (val: number) => (workspace.snapToGrid ? Math.round(val / 8) * 8 : Math.round(val)),
    [workspace.snapToGrid]
  );

  const commitPenDraft = useCallback(
    (pts: VectorPoint[], closed: boolean) => {
      if (pts.length >= 2) {
        const norm = normalizeVectorDraft(pts);
        dispatch({
          type: 'ADD_ELEMENT',
          elementType: 'vector',
          x: norm.x,
          y: norm.y,
          overrides: {
            frame: { x: norm.x, y: norm.y, width: norm.width, height: norm.height, rotation: 0 },
            content: { title: 'Vector Path', vectorPoints: norm.points, vectorClosed: closed },
          },
        });
        onUpdateWorkspace({ activeTool: 'select', selectionTarget: 'element' });
      }
      setPenDraft([]);
      setPenCursor(null);
    },
    [dispatch, onUpdateWorkspace]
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
      if (mod && key === 'g') {
        e.preventDefault();
        if (e.shiftKey) dispatch({ type: 'UNGROUP_SELECTED' });
        else dispatch({ type: 'GROUP_SELECTED' });
        return;
      }
      if (mod && key === '0') {
        e.preventDefault();
        onUpdateWorkspace({ zoom: 1, panOffset: { x: 0, y: 0 } });
        return;
      }
      if (mod && key === '1') {
        e.preventDefault();
        handleFitZoom();
        return;
      }
      if (mod && (key === '=' || key === '+')) {
        e.preventDefault();
        const nextZoom = Math.min(3, Number((zoomRef.current + 0.1).toFixed(2)));
        onUpdateWorkspace({ zoom: nextZoom });
        return;
      }
      if (mod && key === '-') {
        e.preventDefault();
        const nextZoom = Math.max(0.15, Number((zoomRef.current - 0.1).toFixed(2)));
        onUpdateWorkspace({ zoom: nextZoom });
        return;
      }
      if (e.key === 'Enter' && workspace.activeTool === 'pen' && penDraft.length >= 2) {
        e.preventDefault();
        commitPenDraft(penDraft, false);
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length > 0) {
        e.preventDefault();
        dispatch({ type: 'DELETE_SELECTED' });
        return;
      }
      if (e.key === 'Escape') {
        if (contextMenu) {
          setContextMenu(null);
          return;
        }
        if (tapConnectSourceId) {
          setTapConnectSourceId(null);
          return;
        }
        if (variablesFullTableOpen) {
          setVariablesFullTableOpen(false);
          return;
        }
        if (penDraft.length > 0) {
          setPenDraft([]);
          setPenCursor(null);
          return;
        }
        if (editingVectorId) {
          setEditingVectorId(null);
          return;
        }
        if (editingTextId) {
          setEditingTextId(null);
          return;
        }
        if (draftComment) {
          setDraftComment(null);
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

      if (selectedIds.length === 1 && !e.altKey && (e.key === ']' || e.key === '[')) {
        e.preventDefault();
        const direction =
          e.key === ']' ? (mod ? 'front' : 'forward') : mod ? 'back' : 'backward';
        dispatch({ type: 'LAYER_ORDER', id: selectedIds[0], direction });
        return;
      }

      if (!mod && !e.altKey) {
        const toolMap: Record<string, CanvasToolId> = {
          v: 'select',
          m: 'move',
          h: 'pan',
          f: 'frame',
          r: 'rectangle',
          o: 'ellipse',
          l: 'line',
          a: 'arrow',
          p: 'pen',
          s: 'section',
          t: 'text',
          b: 'button',
          i: 'image',
          c: 'comment',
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
    commitPenDraft,
    contextMenu,
    dispatch,
    draftComment,
    editingTextId,
    editingVectorId,
    handleFitZoom,
    handleSelectTool,
    onUpdateWorkspace,
    penDraft,
    selectedIds,
    tapConnectSourceId,
    variablesFullTableOpen,
    workspace.activeTool,
    workspace.bottomFullscreen,
    workspace.previewMode,
  ]);

  const handlePenCanvasClick = (pt: VectorPoint) => {
    const snapped = { x: Math.max(0, snapValue(pt.x)), y: Math.max(0, snapValue(pt.y)) };
    if (penDraft.length >= 3) {
      const first = penDraft[0];
      if (Math.hypot(pt.x - first.x, pt.y - first.y) <= 10 / Math.max(0.15, workspace.zoom)) {
        commitPenDraft(penDraft, true);
        return;
      }
    }
    setPenDraft((prev) => [...prev, snapped]);
    setPenCursor(snapped);
  };

  const beginDrawElement = (
    e: React.PointerEvent,
    createType: ElementType,
    parentId: string | null,
    originRect: DOMRect,
    parentOffset: { x: number; y: number }
  ) => {
    const start = clientPointToCanvas(e.clientX, e.clientY, originRect, workspace.zoom);
    let latestCur = { x: start.x, y: start.y };
    const isLinear = createType === 'line' || createType === 'arrow';
    const isSquareable =
      createType === 'rectangle' ||
      createType === 'ellipse' ||
      createType === 'frame' ||
      createType === 'container' ||
      createType === 'card' ||
      createType === 'image';

    const onMove = (ev: PointerEvent) => {
      const raw = clientPointToCanvas(ev.clientX, ev.clientY, originRect, workspace.zoom);
      let cx = raw.x;
      let cy = raw.y;
      if (ev.shiftKey && isSquareable) {
        const dx = cx - start.x;
        const dy = cy - start.y;
        const size = Math.max(Math.abs(dx), Math.abs(dy));
        cx = start.x + Math.sign(dx || 1) * size;
        cy = start.y + Math.sign(dy || 1) * size;
      }
      latestCur = { x: cx, y: cy };
      setDrawDraft({
        type: createType,
        parentId,
        startX: start.x,
        startY: start.y,
        curX: cx,
        curY: cy,
        parentOffsetX: parentOffset.x,
        parentOffsetY: parentOffset.y,
      });
    };

    startPointerSession(
      onMove,
      () => {
        setDrawDraft(null);
        const dist = Math.hypot(latestCur.x - start.x, latestCur.y - start.y);
        if (dist < 6) {
          dispatch({
            type: 'ADD_ELEMENT',
            elementType: createType,
            parentId,
            x: Math.max(0, snapValue(start.x)),
            y: Math.max(0, snapValue(start.y)),
          });
        } else {
          const minX = Math.min(start.x, latestCur.x);
          const minY = Math.min(start.y, latestCur.y);
          const maxX = Math.max(start.x, latestCur.x);
          const maxY = Math.max(start.y, latestCur.y);
          const x = Math.max(0, snapValue(minX));
          const y = Math.max(0, snapValue(minY));
          let w = Math.max(isLinear ? 4 : 12, snapValue(maxX - minX));
          const h = Math.max(isLinear ? 4 : 12, snapValue(maxY - minY));
          if (isLinear && w < 16 && h < 16) w = 16;
          dispatch({
            type: 'ADD_ELEMENT',
            elementType: createType,
            parentId,
            x,
            y,
            overrides: { frame: { x, y, width: w, height: h, rotation: 0 } },
          });
        }
        onUpdateWorkspace({ activeTool: 'select', selectionTarget: 'element' });
      },
      () => setDrawDraft(null)
    );
  };

  // Two-finger pinch-to-zoom capture tracking (runs even when child handlers stopPropagation)
  const handleStagePointerDownCapture = (e: React.PointerEvent) => {
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2) {
      activeSessionCleanupRef.current?.();
      activeSessionCleanupRef.current = null;
      setMarquee(null);
      setDrawDraft(null);
      setSnapGuides(EMPTY_GUIDES);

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

  // Single-pointer stage pan & backdrop deselect / infinite-canvas creation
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
      setOpenCommentId(null);
      const artboardEl = artboardRef.current;
      if (artboardEl) {
        const rect = artboardEl.getBoundingClientRect();
        const pt = clientPointToCanvas(e.clientX, e.clientY, rect, workspace.zoom);
        if (workspace.activeTool === 'pen') {
          e.stopPropagation();
          handlePenCanvasClick(pt);
          return;
        }
        if (workspace.activeTool === 'comment') {
          e.stopPropagation();
          setDraftComment({ x: Math.max(0, snapValue(pt.x)), y: Math.max(0, snapValue(pt.y)), text: '' });
          return;
        }
        const createType = toolToElementType(workspace.activeTool);
        if (createType) {
          e.stopPropagation();
          beginDrawElement(e, createType, null, rect, { x: 0, y: 0 });
          return;
        }
      }
      if (selectedIds.length > 0) {
        dispatch({ type: 'CLEAR_SELECTION' });
      }
      onUpdateWorkspace({ selectionTarget: 'canvas' });
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent) => {
    if (workspace.activeTool === 'pen' && penDraft.length > 0 && artboardRef.current) {
      const rect = artboardRef.current.getBoundingClientRect();
      const pt = clientPointToCanvas(e.clientX, e.clientY, rect, workspace.zoom);
      setPenCursor({ x: Math.max(0, Math.round(pt.x)), y: Math.max(0, Math.round(pt.y)) });
    }

    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pinchStateRef.current && activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const p = pinchStateRef.current;
      const nextZoom = Math.max(0.15, Math.min(3, Number((p.startZoom * (dist / p.startDist)).toFixed(2))));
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

  // Artboard pointer down: create element, draw pen vertex, add comment, or marquee select
  const handleArtboardPointerDown = (e: React.PointerEvent) => {
    if (e.target !== artboardRef.current) return;
    if (workspace.activeTool === 'pan' || spacePressed || e.button === 1) return;
    if (activePointersRef.current.size >= 2 || pinchStateRef.current) return;

    const rect = artboardRef.current.getBoundingClientRect();
    const pt = clientPointToCanvas(e.clientX, e.clientY, rect, workspace.zoom);
    const snappedX = Math.max(0, snapValue(pt.x));
    const snappedY = Math.max(0, snapValue(pt.y));

    setOpenCommentId(null);
    setContextMenu(null);
    setSelectedConnectionId(null);

    if (workspace.activeTool === 'pen') {
      e.stopPropagation();
      handlePenCanvasClick(pt);
      return;
    }

    if (workspace.activeTool === 'comment') {
      e.stopPropagation();
      setDraftComment({ x: snappedX, y: snappedY, text: '' });
      return;
    }

    const createType = toolToElementType(workspace.activeTool);
    if (createType) {
      e.stopPropagation();
      beginDrawElement(e, createType, null, rect, { x: 0, y: 0 });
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
    if (e.button === 2) {
      e.stopPropagation();
      return;
    }
    setContextMenu(null);

    if (tapConnectSourceId && workspace.canvasMode === 'prototype') {
      e.stopPropagation();
      if (tapConnectSourceId !== el.id) {
        const actionType = el.type === 'dialog' ? 'open_overlay' : 'scroll_to';
        const conn = createPrototypeConnection({
          sourcePageId: activePage.id,
          sourceElementId: tapConnectSourceId,
          trigger: 'on_tap',
          actions: [createDefaultAction(actionType, { targetElementId: el.id })],
        });
        dispatch({ type: 'ADD_PROTOTYPE_CONNECTION', connection: conn });
        dispatch({ type: 'SELECT_ELEMENTS', ids: [tapConnectSourceId] });
        setSelectedConnectionId(conn.id);
        onUpdateWorkspace({ selectionTarget: 'element', rightOpen: true, inspectorTab: 'prototype' });
      }
      setTapConnectSourceId(null);
      return;
    }

    if (editingTextId === el.id) {
      e.stopPropagation();
      return;
    }
    if (workspace.activeTool === 'pan' || spacePressed || e.button === 1) return;
    if (activePointersRef.current.size >= 2 || pinchStateRef.current) return;

    if (workspace.activeTool === 'pen' && artboardRef.current) {
      e.stopPropagation();
      const rect = artboardRef.current.getBoundingClientRect();
      const pt = clientPointToCanvas(e.clientX, e.clientY, rect, workspace.zoom);
      handlePenCanvasClick(pt);
      return;
    }

    // If user has a creation tool active, auto-nest only into explicit structural containers
    // (never overwrite pre-styled content blocks like hero/pricing/features when drawing over them).
    const createType = toolToElementType(workspace.activeTool);
    if (createType) {
      const isExplicitDrawContainer =
        el.type === 'frame' ||
        el.type === 'group' ||
        el.type === 'container' ||
        el.type === 'section' ||
        el.type === 'row' ||
        el.type === 'column' ||
        el.type === 'grid' ||
        el.type === 'stack' ||
        el.type === 'sidebar' ||
        el.type === 'dialog';
      if (
        isExplicitDrawContainer &&
        isContainerElementType(el.type) &&
        canNestElement(el.type, createType, el.id, null, activePage.elements).allowed
      ) {
        e.stopPropagation();
        const targetRect = (e.currentTarget as HTMLElement).getBoundingClientRect();
        beginDrawElement(e, createType, el.id, targetRect, getAbsoluteOffset(activePage.elements, el));
        return;
      }
      if (artboardRef.current) {
        e.stopPropagation();
        beginDrawElement(e, createType, null, artboardRef.current.getBoundingClientRect(), { x: 0, y: 0 });
        return;
      }
    }

    if (workspace.activeTool === 'comment' && artboardRef.current) {
      e.stopPropagation();
      const rect = artboardRef.current.getBoundingClientRect();
      const pt = clientPointToCanvas(e.clientX, e.clientY, rect, workspace.zoom);
      setDraftComment({ x: Math.max(12, Math.round(pt.x)), y: Math.max(12, Math.round(pt.y)), text: '' });
      return;
    }

    e.stopPropagation();

    // Expand selection to enclosing group element (or legacy groupId) on first click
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
      let targetId = el.id;
      if (!e.metaKey && !e.ctrlKey && el.parentId) {
        let cursor: CanvasElement | undefined = el;
        let outerGroup: CanvasElement | null = null;
        const seen = new Set<string>([el.id]);
        while (cursor?.parentId && !seen.has(cursor.parentId)) {
          seen.add(cursor.parentId);
          const parent = activePage.elements.find((item) => item.id === cursor!.parentId);
          if (!parent) break;
          if (parent.type === 'group' && !parent.locked) outerGroup = parent;
          cursor = parent;
        }
        if (outerGroup) {
          const groupSubtree = getDescendantIds(activePage.elements, outerGroup.id);
          const alreadyInside =
            selectedIds.includes(outerGroup.id) || selectedIds.some((id) => groupSubtree.has(id));
          if (!alreadyInside) {
            targetId = outerGroup.id;
          }
        }
      }
      nextSelected = [targetId];
    }

    dispatch({ type: 'SELECT_ELEMENTS', ids: nextSelected });
    onUpdateWorkspace({ selectionTarget: nextSelected.length > 0 ? 'element' : 'screen' });

    // 500ms touch/pen long-press context menu (works for locked elements too)
    clearLongPress();
    if ((e.pointerType === 'touch' || e.pointerType === 'pen') && e.isPrimary) {
      const lpX = e.clientX;
      const lpY = e.clientY;
      const onLpMove = (ev: PointerEvent) => {
        if (Math.hypot(ev.clientX - lpX, ev.clientY - lpY) > 8) clearLongPress();
      };
      const onLpEnd = () => clearLongPress();
      window.addEventListener('pointermove', onLpMove);
      window.addEventListener('pointerup', onLpEnd);
      window.addEventListener('pointercancel', onLpEnd);
      longPressCancelRef.current = () => {
        window.removeEventListener('pointermove', onLpMove);
        window.removeEventListener('pointerup', onLpEnd);
        window.removeEventListener('pointercancel', onLpEnd);
      };
      longPressTimerRef.current = setTimeout(() => {
        clearLongPress();
        activeSessionCleanupRef.current?.();
        setContextMenu({ x: lpX, y: lpY, elementId: el.id });
      }, 500);
    }

    if (el.locked) return;

    const selectedDescendants = new Set<string>();
    for (const id of nextSelected) {
      for (const d of getDescendantIds(activePage.elements, id)) selectedDescendants.add(d);
    }
    const movable = activePage.elements.filter(
      (item) => nextSelected.includes(item.id) && !selectedDescendants.has(item.id) && !item.locked
    );
    if (movable.length === 0) return;

    const primaryEl = movable[0];
    const beforeFrames = movable.map((item) => ({ id: item.id, frame: { ...item.frame } }));
    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const siblings = activePage.elements.filter(
      (item) => (item.parentId || null) === (primaryEl.parentId || null) && !nextSelected.includes(item.id) && item.visible
    );
    const siblingRects: Rect[] = siblings.map((s) => ({
      x: s.frame.x,
      y: s.frame.y,
      width: s.frame.width,
      height: s.frame.height,
    }));
    const parentEl = primaryEl.parentId ? activePage.elements.find((item) => item.id === primaryEl.parentId) : undefined;
    const parentAbs = parentEl ? getAbsoluteOffset(activePage.elements, parentEl) : { x: 0, y: 0 };
    const containerRect: Rect | null = !primaryEl.parentId
      ? { x: 24, y: 20, width: Math.max(0, artboardWidth - 48), height: Math.max(0, artboardHeight - 40) }
      : parentEl
      ? { x: 0, y: 0, width: parentEl.frame.width, height: parentEl.frame.height }
      : null;

    const onMove = (ev: PointerEvent) => {
      if (Math.hypot(ev.clientX - startClientX, ev.clientY - startClientY) > 8) {
        clearLongPress();
      }
      const dx = (ev.clientX - startClientX) / workspace.zoom;
      const dy = (ev.clientY - startClientY) / workspace.zoom;

      let snapDx = 0;
      let snapDy = 0;
      let guides: SnapGuideLines = EMPTY_GUIDES;

      if (workspace.showGuides && movable.length === 1) {
        const orig = beforeFrames[0].frame;
        const movingRect: Rect = { x: orig.x + dx, y: orig.y + dy, width: orig.width, height: orig.height };
        const res = computeSmartGuidesAndDistances(movingRect, siblingRects, containerRect, parentAbs, 5);
        snapDx = res.snapDx;
        snapDy = res.snapDy;
        guides = { vertical: res.vertical, horizontal: res.horizontal, distances: res.distances };
      }

      setSnapGuides(guides);

      for (const bf of beforeFrames) {
        const rawX = bf.frame.x + dx + snapDx;
        const rawY = bf.frame.y + dy + snapDy;
        const nextX = guides.vertical.length > 0 ? Math.round(rawX) : snapValue(rawX);
        const nextY = guides.horizontal.length > 0 ? Math.round(rawY) : snapValue(rawY);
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
        clearLongPress();
        setSnapGuides(EMPTY_GUIDES);
        dispatch({ type: 'COMMIT_ELEMENT_FRAME_EDIT', beforeFrames });
      },
      () => {
        clearLongPress();
        setSnapGuides(EMPTY_GUIDES);
        for (const bf of beforeFrames) {
          dispatch({ type: 'UPDATE_ELEMENT_FRAME', id: bf.id, frame: bf.frame, skipHistory: true });
        }
      }
    );
  };

  // Resize single selected element (constraint-aware for nested descendants)
  const handleResizePointerDown = (e: React.PointerEvent, el: CanvasElement, handle: ResizeHandle) => {
    if (activePointersRef.current.size >= 2 || pinchStateRef.current) return;
    e.stopPropagation();
    e.preventDefault();
    if (el.locked) return;

    const orig: ElementFrame = { ...el.frame };
    const startX = e.clientX;
    const startY = e.clientY;
    const minW = Math.max(4, orig.minWidth ?? 24);
    const minH = Math.max(2, orig.minHeight ?? 12);
    const aspect = orig.height > 0 ? orig.width / orig.height : 1;
    const isCorner = handle === 'nw' || handle === 'ne' || handle === 'se' || handle === 'sw';
    const snapshotElements = activePage.elements;
    const descIds = new Set(getDescendantIds(snapshotElements, el.id));
    const beforeFrames = [
      { id: el.id, frame: orig },
      ...snapshotElements.filter((item) => descIds.has(item.id)).map((item) => ({ id: item.id, frame: { ...item.frame } })),
    ];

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

      if (ev.shiftKey && isCorner && aspect > 0) {
        if (Math.abs(dx) >= Math.abs(dy)) {
          const nextH = Math.max(minH, Math.round(width / aspect));
          if (handle.includes('n')) y = Math.max(0, orig.y + orig.height - nextH);
          height = handle.includes('n') ? orig.y + orig.height - y : nextH;
        } else {
          const nextW = Math.max(minW, Math.round(height * aspect));
          if (handle.includes('w')) x = Math.max(0, orig.x + orig.width - nextW);
          width = handle.includes('w') ? orig.x + orig.width - x : nextW;
        }
      }

      dispatch({
        type: 'RESIZE_WITH_CONSTRAINTS',
        id: el.id,
        frame: { x, y, width, height },
        baseElements: snapshotElements,
        skipHistory: true,
      });
    };

    startPointerSession(
      onMove,
      () => {
        dispatch({ type: 'COMMIT_ELEMENT_FRAME_EDIT', beforeFrames });
      },
      () => {
        for (const bf of beforeFrames) {
          dispatch({ type: 'UPDATE_ELEMENT_FRAME', id: bf.id, frame: bf.frame, skipHistory: true });
        }
      }
    );
  };

  // Rotate single selected element around its center
  const handleRotatePointerDown = (e: React.PointerEvent, el: CanvasElement) => {
    if (activePointersRef.current.size >= 2 || pinchStateRef.current) return;
    e.stopPropagation();
    e.preventDefault();
    if (el.locked) return;

    const parentEl = (e.currentTarget as HTMLElement).parentElement;
    if (!parentEl) return;
    const rect = parentEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const orig: ElementFrame = { ...el.frame };

    const onMove = (ev: PointerEvent) => {
      const angle = computeRotationAngle(cx, cy, ev.clientX, ev.clientY, ev.shiftKey);
      setRotatingAngle({ id: el.id, angle });
      dispatch({
        type: 'UPDATE_ELEMENT_FRAME',
        id: el.id,
        frame: { rotation: angle },
        skipHistory: true,
      });
    };

    startPointerSession(
      onMove,
      () => {
        setRotatingAngle(null);
        dispatch({ type: 'COMMIT_ELEMENT_FRAME_EDIT', beforeFrames: [{ id: el.id, frame: orig }] });
      },
      () => {
        setRotatingAngle(null);
        dispatch({ type: 'UPDATE_ELEMENT_FRAME', id: el.id, frame: orig, skipHistory: true });
      }
    );
  };

  // Resize multiple selected elements proportionally within their shared bounding box
  const handleMultiResizePointerDown = (e: React.PointerEvent, handle: ResizeHandle, origBounds: Rect) => {
    if (activePointersRef.current.size >= 2 || pinchStateRef.current) return;
    e.stopPropagation();
    e.preventDefault();
    if (origBounds.width <= 0 || origBounds.height <= 0) return;

    const snapshot = activePage.elements;
    const selectedSet = new Set(selectedIds);
    const descendants = new Set<string>();
    for (const id of selectedIds) {
      for (const d of getDescendantIds(snapshot, id)) descendants.add(d);
    }
    const targets = snapshot.filter((item) => {
      if (!selectedSet.has(item.id) || descendants.has(item.id) || item.locked) return false;
      if (item.parentId) {
        const parent = snapshot.find((p) => p.id === item.parentId);
        if (parent && parent.layout.positionMode === 'flow') return false;
      }
      return true;
    });
    if (targets.length === 0) return;

    const targetMeta = targets.map((item) => {
      const abs = getAbsoluteElementRect(snapshot, item);
      return {
        id: item.id,
        frame: { ...item.frame },
        absX: abs.x,
        absY: abs.y,
        parentAbsX: abs.x - item.frame.x,
        parentAbsY: abs.y - item.frame.y,
      };
    });
    const beforeFrames = targetMeta.map((m) => ({ id: m.id, frame: { ...m.frame } }));
    const startX = e.clientX;
    const startY = e.clientY;
    const minBoxW = 24;
    const minBoxH = 24;
    const aspect = origBounds.width / origBounds.height;
    const isCorner = handle === 'nw' || handle === 'ne' || handle === 'se' || handle === 'sw';

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / workspace.zoom;
      const dy = (ev.clientY - startY) / workspace.zoom;
      let bx = origBounds.x;
      let by = origBounds.y;
      let bw = origBounds.width;
      let bh = origBounds.height;

      if (handle.includes('e')) bw = Math.max(minBoxW, origBounds.width + dx);
      if (handle.includes('s')) bh = Math.max(minBoxH, origBounds.height + dy);
      if (handle.includes('w')) {
        bw = Math.max(minBoxW, origBounds.width - dx);
        bx = origBounds.x + (origBounds.width - bw);
      }
      if (handle.includes('n')) {
        bh = Math.max(minBoxH, origBounds.height - dy);
        by = origBounds.y + (origBounds.height - bh);
      }

      if (ev.shiftKey && isCorner && aspect > 0) {
        if (Math.abs(dx) >= Math.abs(dy)) {
          bh = Math.max(minBoxH, bw / aspect);
          if (handle.includes('n')) by = origBounds.y + (origBounds.height - bh);
        } else {
          bw = Math.max(minBoxW, bh * aspect);
          if (handle.includes('w')) bx = origBounds.x + (origBounds.width - bw);
        }
      }

      const sx = bw / origBounds.width;
      const sy = bh / origBounds.height;

      for (const m of targetMeta) {
        const minW = Math.max(4, m.frame.minWidth ?? 8);
        const minH = Math.max(2, m.frame.minHeight ?? 4);
        const nextAbsX = bx + (m.absX - origBounds.x) * sx;
        const nextAbsY = by + (m.absY - origBounds.y) * sy;
        const nextX = Math.max(0, Math.round(nextAbsX - m.parentAbsX));
        const nextY = Math.max(0, Math.round(nextAbsY - m.parentAbsY));
        const nextW = Math.max(minW, Math.round(m.frame.width * sx));
        const nextH = Math.max(minH, Math.round(m.frame.height * sy));
        dispatch({
          type: 'UPDATE_ELEMENT_FRAME',
          id: m.id,
          frame: { x: nextX, y: nextY, width: nextW, height: nextH },
          skipHistory: true,
        });
      }
    };

    startPointerSession(
      onMove,
      () => {
        dispatch({ type: 'COMMIT_ELEMENT_FRAME_EDIT', beforeFrames });
      },
      () => {
        for (const bf of beforeFrames) {
          dispatch({ type: 'UPDATE_ELEMENT_FRAME', id: bf.id, frame: bf.frame, skipHistory: true });
        }
      }
    );
  };

  // Drag a single vertex anchor of a vector path in interactive edit mode
  const handleVectorVertexPointerDown = (
    e: React.PointerEvent,
    el: CanvasElement,
    index: number,
    basePoints: VectorPoint[]
  ) => {
    if (activePointersRef.current.size >= 2 || pinchStateRef.current) return;
    e.stopPropagation();
    e.preventDefault();
    if (el.locked) return;

    const previousProject = project;
    const origPoints = basePoints.map((p) => ({ x: p.x, y: p.y }));
    const startPt = origPoints[index];
    if (!startPt) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const w = Math.max(1, el.frame.width);
    const h = Math.max(1, el.frame.height);
    const rad = -((el.frame.rotation || 0) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const hadExplicitPoints = Boolean(el.content.vectorPoints && el.content.vectorPoints.length >= 2);
    const defaultClosed = hadExplicitPoints ? Boolean(el.content.vectorClosed) : true;
    let moved = false;

    const onMove = (ev: PointerEvent) => {
      const rawDx = (ev.clientX - startX) / workspace.zoom;
      const rawDy = (ev.clientY - startY) / workspace.zoom;
      if (!moved && Math.hypot(rawDx, rawDy) < 1) return;
      moved = true;
      const localDx = rawDx * cos - rawDy * sin;
      const localDy = rawDx * sin + rawDy * cos;
      const nx = Math.max(0, Math.min(1, Math.round((startPt.x + localDx / w) * 1000) / 1000));
      const ny = Math.max(0, Math.min(1, Math.round((startPt.y + localDy / h) * 1000) / 1000));
      const nextPoints = origPoints.map((p, i) => (i === index ? { x: nx, y: ny } : p));
      dispatch({
        type: 'UPDATE_ELEMENTS',
        ids: [el.id],
        skipHistory: true,
        updater: (prev) => ({
          ...prev,
          content: {
            ...prev.content,
            vectorPoints: nextPoints,
            vectorClosed: defaultClosed,
          },
        }),
      });
    };

    startPointerSession(
      onMove,
      () => {
        if (moved) {
          dispatch({ type: 'COMMIT_PROJECT_SNAPSHOT', previousProject });
        }
      },
      () => {
        if (moved) {
          dispatch({
            type: 'UPDATE_ELEMENTS',
            ids: [el.id],
            skipHistory: true,
            updater: (prev) => ({
              ...prev,
              content: {
                ...prev.content,
                vectorPoints: origPoints,
                vectorClosed: defaultClosed,
              },
            }),
          });
        }
      }
    );
  };

  // Drag-to-connect prototype wire from right-edge node handle
  const handleStartDragWire = useCallback(
    (e: React.PointerEvent, sourceEl: CanvasElement) => {
      const artboardEl = artboardRef.current;
      if (!artboardEl) return;
      e.preventDefault();
      e.stopPropagation();
      const rect = artboardEl.getBoundingClientRect();
      const srcRect = getAbsoluteElementRect(activePage.elements, sourceEl);
      const startX = srcRect.x + srcRect.width;
      const startY = srcRect.y + srcRect.height / 2;
      let latest = { x: startX, y: startY };

      setDraftWire({ sourceElementId: sourceEl.id, startX, startY, currentX: startX, currentY: startY });

      startPointerSession(
        (ev) => {
          const pt = clientPointToCanvas(ev.clientX, ev.clientY, rect, zoomRef.current);
          latest = pt;
          setDraftWire({
            sourceElementId: sourceEl.id,
            startX,
            startY,
            currentX: pt.x,
            currentY: pt.y,
          });
        },
        () => {
          setDraftWire(null);
          const dist = Math.hypot(latest.x - startX, latest.y - startY);
          if (dist < 10) return;

          const hit = [...activePage.elements]
            .filter((item) => {
              if (item.id === sourceEl.id || !item.visible) return false;
              const r = getAbsoluteElementRect(activePage.elements, item);
              return latest.x >= r.x && latest.x <= r.x + r.width && latest.y >= r.y && latest.y <= r.y + r.height;
            })
            .sort((a, b) => b.zIndex - a.zIndex)[0];

          let conn: PrototypeConnection | null = null;
          if (hit) {
            const actionType = hit.type === 'dialog' ? 'open_overlay' : 'scroll_to';
            conn = createPrototypeConnection({
              sourcePageId: activePage.id,
              sourceElementId: sourceEl.id,
              trigger: 'on_tap',
              actions: [createDefaultAction(actionType, { targetElementId: hit.id })],
            });
          } else if (
            latest.x < 0 ||
            latest.x > artboardWidth ||
            latest.y < 0 ||
            latest.y > artboardHeight
          ) {
            const otherPages = project.pages.filter((p) => p.id !== activePage.id);
            const curIdx = project.pages.findIndex((p) => p.id === activePage.id);
            const nextPage =
              otherPages.length > 0
                ? project.pages[(curIdx + 1) % project.pages.length]
                : undefined;
            conn = createPrototypeConnection({
              sourcePageId: activePage.id,
              sourceElementId: sourceEl.id,
              trigger: 'on_tap',
              actions: [
                createDefaultAction(
                  'navigate',
                  nextPage && nextPage.id !== activePage.id ? { targetPageId: nextPage.id } : undefined
                ),
              ],
            });
          }

          if (conn) {
            dispatch({ type: 'ADD_PROTOTYPE_CONNECTION', connection: conn });
            setSelectedConnectionId(conn.id);
            dispatch({ type: 'SELECT_ELEMENTS', ids: [sourceEl.id] });
            onUpdateWorkspace({ selectionTarget: 'element', rightOpen: true, inspectorTab: 'prototype' });
          }
        },
        () => setDraftWire(null)
      );
    },
    [activePage.elements, activePage.id, artboardHeight, artboardWidth, dispatch, onUpdateWorkspace, project.pages, startPointerSession]
  );

  // Drag & drop from LeftNavigationPanel
  const handleArtboardDragOver = (e: React.DragEvent) => {
    if (
      e.dataTransfer.types.includes('application/x-forma-element') ||
      e.dataTransfer.types.includes('application/x-forma-component-id')
    ) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  };

  const handleArtboardDrop = (e: React.DragEvent, parentContainer?: CanvasElement) => {
    const componentId = e.dataTransfer.getData('application/x-forma-component-id');
    if (componentId) {
      e.preventDefault();
      e.stopPropagation();
      const comp = project.reusableComponents.find((c) => c.id === componentId);
      const canDropInside =
        parentContainer &&
        comp &&
        canNestElement(parentContainer.type, comp.template.type, parentContainer.id, null, activePage.elements)
          .allowed;
      if (canDropInside && parentContainer) {
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
        const pt = clientPointToCanvas(e.clientX, e.clientY, rect, workspace.zoom);
        dispatch({
          type: 'INSERT_REUSABLE_COMPONENT',
          componentId,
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
          type: 'INSERT_REUSABLE_COMPONENT',
          componentId,
          x: Math.max(0, snapValue(pt.x - 60)),
          y: Math.max(0, snapValue(pt.y - 24)),
        });
      }
      onUpdateWorkspace({ selectionTarget: 'element' });
      return;
    }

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
    const resolvedEl = resolvedElementsMap.get(el.id) || el;
    if (!resolvedEl.visible) return null;
    const isSelected = selectedIds.includes(el.id);
    const isSingleSelected = isSelected && selectedIds.length === 1;
    const children = getChildElements(activePage.elements, el.id);
    const hasChildren = children.length > 0;
    const isFlow = resolvedEl.layout.positionMode === 'flow';
    const isContainer = isContainerElementType(el.type);
    const compRole: ResolvedComponentRole = getElementComponentRole(el, activePage.elements);
    const isCompVisual =
      compRole === 'main' ||
      compRole === 'component_set' ||
      compRole === 'instance' ||
      compRole === 'nested_instance';

    const rotationTransform = el.frame.rotation ? `rotate(${el.frame.rotation}deg)` : undefined;
    const wrapperStyle: React.CSSProperties = isParentFlow
      ? {
          position: 'relative',
          width: resolvedEl.frame.width,
          maxWidth: '100%',
          height: resolvedEl.frame.height,
          zIndex: isSelected ? 500 + el.zIndex : el.zIndex,
          flexShrink: 0,
          transform: rotationTransform,
          transformOrigin: 'center center',
        }
      : {
          position: 'absolute',
          left: el.frame.x,
          top: el.frame.y,
          width: resolvedEl.frame.width,
          height: resolvedEl.frame.height,
          zIndex: isSelected ? 500 + el.zIndex : el.zIndex,
          transform: rotationTransform,
          transformOrigin: 'center center',
        };

    const isEditingThis = editingTextId === el.id;
    const isEditingVectorThis =
      isSingleSelected && el.type === 'vector' && editingVectorId === el.id && !el.locked;
    const vectorPoints: VectorPoint[] = isEditingVectorThis
      ? el.content.vectorPoints && el.content.vectorPoints.length >= 2
        ? el.content.vectorPoints
        : DEFAULT_VECTOR_POINTS
      : [];
    const vectorIsClosed =
      el.content.vectorPoints && el.content.vectorPoints.length >= 2 ? Boolean(el.content.vectorClosed) : true;

    return (
      <div
        key={el.id}
        data-element-id={el.id}
        data-element-type={el.type}
        style={wrapperStyle}
        onPointerDown={(e) => handleElementPointerDown(e, el)}
        onMouseEnter={(e) => {
          e.stopPropagation();
          setHoveredId(el.id);
        }}
        onMouseLeave={() => setHoveredId((cur) => (cur === el.id ? null : cur))}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          dispatch({ type: 'SELECT_ELEMENTS', ids: selectedIds.includes(el.id) ? selectedIds : [el.id] });
          onUpdateWorkspace({ selectionTarget: 'element' });
          setContextMenu({ x: e.clientX, y: e.clientY, elementId: el.id });
        }}
        onDoubleClick={(e) => {
          if (el.locked || workspace.canvasMode !== 'design' || workspace.activeTool !== 'select') return;
          if (INLINE_EDITABLE_TYPES.has(el.type)) {
            e.stopPropagation();
            setEditingTextId(el.id);
          } else if (el.type === 'vector') {
            e.stopPropagation();
            setEditingVectorId(el.id);
          }
        }}
        onDragOver={(e) => {
          if (
            isContainer &&
            (e.dataTransfer.types.includes('application/x-forma-element') ||
              e.dataTransfer.types.includes('application/x-forma-component-id'))
          ) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        onDrop={(e) => isContainer && handleArtboardDrop(e, el)}
        className={`group touch-none ${
          el.locked
            ? 'cursor-not-allowed'
            : workspace.activeTool === 'pan' || spacePressed
            ? 'cursor-grab'
            : isEditingThis
            ? 'cursor-text'
            : isEditingVectorThis
            ? 'cursor-crosshair'
            : 'cursor-move'
        }`}
      >
        <CanvasElementRenderer
          element={resolvedEl}
          designSystem={project.designSystem}
          pages={project.pages}
          mode={workspace.canvasMode === 'wireframe' ? 'wireframe' : 'design'}
          breakpoint={orientation === 'portrait' ? 'mobile' : 'desktop'}
          hasChildren={hasChildren}
          isEditingText={isEditingThis}
          onCancelTextEdit={isEditingThis ? () => setEditingTextId(null) : undefined}
          onCommitText={
            isEditingThis
              ? (txt) => {
                  dispatch({
                    type: 'UPDATE_ELEMENTS',
                    ids: [el.id],
                    updater: (prev) => {
                      if (prev.type === 'text') return { ...prev, content: { ...prev.content, body: txt } };
                      if (prev.type === 'button' || prev.type === 'modal_trigger') {
                        return { ...prev, content: { ...prev.content, buttonText: txt } };
                      }
                      return { ...prev, content: { ...prev.content, title: txt } };
                    },
                  });
                  setEditingTextId(null);
                }
              : undefined
          }
        >
          {hasChildren && children.map((child) => renderCanvasNode(child, isFlow))}
        </CanvasElementRenderer>

        {/* Selection / Hover Outline */}
        <div
          className={`pointer-events-none absolute inset-0 transition-none ${
            isSelected
              ? isCompVisual
                ? compRole === 'component_set'
                  ? 'ring-2 ring-purple-600 border border-dashed border-purple-500'
                  : 'ring-2 ring-purple-600'
                : 'ring-2 ring-[#2563EB]'
              : compRole === 'component_set'
              ? 'border border-dashed border-purple-500'
              : compRole === 'main'
              ? 'ring-1 ring-purple-400/70'
              : 'group-hover:ring-1 group-hover:ring-blue-400/80'
          }`}
        />

        {/* Subtle Clickable Figma-style Frame Label when Unselected */}
        {el.type === 'frame' && !isSingleSelected && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              dispatch({ type: 'SELECT_ELEMENTS', ids: [el.id] });
              onUpdateWorkspace({ selectionTarget: 'element' });
            }}
            className={`absolute -top-5 left-0 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
              isCompVisual ? 'text-purple-600 hover:text-purple-700' : 'text-slate-600 hover:text-blue-600'
            }`}
          >
            {compRole === 'component_set' ? 'Set · ' : compRole === 'main' ? 'Main · ' : ''}
            {el.name} · {Math.round(resolvedEl.frame.width)}×{Math.round(resolvedEl.frame.height)}
          </button>
        )}

        {/* Subtle Unselected Main Component / Component Set Label */}
        {el.type !== 'frame' && !isSingleSelected && (compRole === 'main' || compRole === 'component_set') && (
          <div className="pointer-events-none absolute -top-4 left-0 max-w-[160px] truncate text-[10px] font-medium text-purple-600 whitespace-nowrap">
            {compRole === 'component_set' ? 'Set' : 'Main'} · {el.name}
          </div>
        )}

        {/* Selected Name & Bottom Dimension Pill (Figma-style; keeps top-center rotation handle clear) */}
        {isSingleSelected && (
          <>
            <div
              className={`pointer-events-none absolute -top-5 left-0 max-w-[160px] truncate text-[10px] font-medium whitespace-nowrap ${
                isCompVisual ? 'text-purple-600' : 'text-[#2563EB]'
              }`}
            >
              {compRole === 'component_set'
                ? 'Set · '
                : compRole === 'main'
                ? 'Main · '
                : compRole === 'instance' || compRole === 'nested_instance'
                ? '◇ '
                : ''}
              {el.name}
            </div>
            <div
              className={`pointer-events-none absolute -bottom-6 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-xs text-[10px] font-mono font-semibold text-white whitespace-nowrap tabular-nums shadow-xs ${
                isCompVisual ? 'bg-purple-600' : 'bg-[#2563EB]'
              }`}
            >
              {Math.round(resolvedEl.frame.width)} × {Math.round(resolvedEl.frame.height)}
            </div>
          </>
        )}

        {/* Rotation Handle & Live Degree Badge */}
        {isSingleSelected && !el.locked && !isParentFlow && (
          <>
            <div
              className={`pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 w-px h-5 ${
                isCompVisual ? 'bg-purple-600' : 'bg-[#2563EB]'
              }`}
            />
            <div
              role="slider"
              aria-label={`Rotate ${el.name}`}
              aria-valuemin={-180}
              aria-valuemax={180}
              aria-valuenow={Math.round(el.frame.rotation ?? 0)}
              tabIndex={-1}
              onPointerDown={(e) => handleRotatePointerDown(e, el)}
              className={`absolute -top-7 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-white border-2 ${
                isCompVisual ? 'border-purple-600' : 'border-[#2563EB]'
              } cursor-grab active:cursor-grabbing z-30 shadow-xs after:content-[''] after:absolute after:-inset-3`}
            />
            {rotatingAngle?.id === el.id && (
              <div className="pointer-events-none absolute -top-13 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#181A1F] text-white text-[10px] font-mono font-semibold whitespace-nowrap shadow-md z-40 tabular-nums">
                {rotatingAngle.angle}°
              </div>
            )}
          </>
        )}

        {/* 8 Resize Handles */}
        {isSingleSelected &&
          !isEditingVectorThis &&
          !el.locked &&
          !isParentFlow &&
          RESIZE_HANDLES.map((h) => (
            <div
              key={h.id}
              onPointerDown={(e) => handleResizePointerDown(e, el, h.id)}
              style={{ cursor: h.cursor }}
              className={`absolute ${h.posClass} w-3 h-3 rounded-[2px] bg-white border-2 ${
                isCompVisual ? 'border-purple-600' : 'border-[#2563EB]'
              } z-30 shadow-xs after:content-[''] after:absolute after:-inset-3`}
            />
          ))}

        {/* Interactive Vector Vertex & Midpoint Handles */}
        {isEditingVectorThis && (
          <div className="pointer-events-none absolute inset-0 z-40">
            {vectorPoints.map((pt, idx) => {
              const nextIdx = idx + 1 < vectorPoints.length ? idx + 1 : vectorIsClosed ? 0 : -1;
              if (nextIdx === -1) return null;
              const nextPt = vectorPoints[nextIdx];
              const mid = {
                x: Math.round(((pt.x + nextPt.x) / 2) * 1000) / 1000,
                y: Math.round(((pt.y + nextPt.y) / 2) * 1000) / 1000,
              };
              return (
                <button
                  key={`mid-${idx}`}
                  type="button"
                  data-vector-midpoint="true"
                  aria-label={`Insert vector point between ${idx + 1} and ${nextIdx + 1}`}
                  title="Click to insert vertex"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    const inserted = [
                      ...vectorPoints.slice(0, idx + 1),
                      mid,
                      ...vectorPoints.slice(idx + 1),
                    ];
                    dispatch({
                      type: 'UPDATE_ELEMENTS',
                      ids: [el.id],
                      updater: (prev) => ({
                        ...prev,
                        content: {
                          ...prev.content,
                          vectorPoints: inserted,
                          vectorClosed: vectorIsClosed,
                        },
                      }),
                    });
                  }}
                  style={{ left: `${mid.x * 100}%`, top: `${mid.y * 100}%` }}
                  className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-blue-500/80 hover:bg-blue-600 border border-white shadow-xs cursor-copy after:content-[''] after:absolute after:-inset-2"
                />
              );
            })}
            {vectorPoints.map((pt, idx) => (
              <div
                key={`vtx-${idx}`}
                role="slider"
                tabIndex={-1}
                data-vector-handle={idx}
                aria-label={`Drag vector point ${idx + 1}`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(pt.x * 100)}
                title={vectorPoints.length >= 3 ? 'Drag to move · Double-click to remove' : 'Drag to move'}
                onPointerDown={(e) => handleVectorVertexPointerDown(e, el, idx, vectorPoints)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  if (vectorPoints.length < 3) return;
                  const trimmed = vectorPoints.filter((_, i) => i !== idx);
                  dispatch({
                    type: 'UPDATE_ELEMENTS',
                    ids: [el.id],
                    updater: (prev) => ({
                      ...prev,
                      content: {
                        ...prev.content,
                        vectorPoints: trimmed,
                        vectorClosed: trimmed.length >= 3 ? vectorIsClosed : false,
                      },
                    }),
                  });
                }}
                style={{ left: `${pt.x * 100}%`, top: `${pt.y * 100}%` }}
                className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-[#2563EB] hover:scale-115 shadow-sm cursor-move after:content-[''] after:absolute after:-inset-2.5"
              />
            ))}
          </div>
        )}
      </div>
    );
  };

  const rootElements = useMemo(
    () => getChildElements(activePage.elements, null),
    [activePage.elements]
  );

  const visibleRootElements = useMemo(() => {
    if (rootElements.length <= VIRTUALIZATION_THRESHOLD) return rootElements;
    const pinnedRoots = new Set<string>();
    const activeIds = [...selectedIds];
    if (editingTextId) activeIds.push(editingTextId);
    if (editingVectorId) activeIds.push(editingVectorId);
    const byId = new Map(activePage.elements.map((e) => [e.id, e]));
    for (const id of activeIds) {
      let cur = byId.get(id);
      const seen = new Set<string>();
      while (cur && !seen.has(cur.id)) {
        seen.add(cur.id);
        if (!cur.parentId) {
          pinnedRoots.add(cur.id);
          break;
        }
        cur = byId.get(cur.parentId);
      }
    }
    const minX = viewportRect.x - VIRTUALIZATION_MARGIN;
    const minY = viewportRect.y - VIRTUALIZATION_MARGIN;
    const maxX = viewportRect.x + viewportRect.width + VIRTUALIZATION_MARGIN;
    const maxY = viewportRect.y + viewportRect.height + VIRTUALIZATION_MARGIN;
    return rootElements.filter((el) => {
      if (pinnedRoots.has(el.id)) return true;
      return (
        el.frame.x + el.frame.width >= minX &&
        el.frame.x <= maxX &&
        el.frame.y + el.frame.height >= minY &&
        el.frame.y <= maxY
      );
    });
  }, [activePage.elements, editingTextId, editingVectorId, rootElements, selectedIds, viewportRect]);
  const isDarkArtboard =
    project.designSystem.themeMode === 'dark' || project.designSystem.visualStyles.includes('dark_ui');
  const canvasBg = workspace.canvasBackground || '#E5E7EB';
  const isDarkStage = workspace.canvasMode !== 'wireframe' && isDarkHexColor(canvasBg);

  const anySheetOpenOnCompact =
    isCompact && (workspace.leftOpen || workspace.rightOpen || workspace.bottomOpen);

  return (
    <div className="h-full w-full flex flex-col overflow-hidden" style={{ backgroundColor: canvasBg }}>
      {/* Single-Row Top Toolbar */}
      <StudioTopToolbar
        projectName={project.metadata.name}
        activeProjectId={project.metadata.id}
        savedProjects={savedProjects}
        workspace={workspace}
        layoutMode={layout.mode}
        canUndo={canUndo}
        canRedo={canRedo}
        saveFlash={saveFlash}
        autosaveStatus={autosaveStatus}
        aiDrawerOpen={aiDrawerOpen}
        onUndo={() => dispatch({ type: 'UNDO' })}
        onRedo={() => dispatch({ type: 'REDO' })}
        onSaveProject={onSaveProject}
        onOpenExport={onOpenExport}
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

      {workspace.previewMode === 'canvas' && (
        <div className="px-3 py-1 bg-white/90 border-b border-slate-200 shrink-0">
          <SomaliHelpText helpId="canvas_workspace" />
        </div>
      )}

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
              onMoveLayerInTree={(elementId, targetId, position) =>
                dispatch({ type: 'MOVE_LAYER_IN_TREE', elementId, targetId, position })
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
              onGroupSelected={() => dispatch({ type: 'GROUP_SELECTED' })}
              onUngroupSelected={() => dispatch({ type: 'UNGROUP_SELECTED' })}
              onRenamePage={(pageId, name) => dispatch({ type: 'UPDATE_PAGE', pageId, patch: { name } })}
              onDuplicatePage={(pageId) => dispatch({ type: 'DUPLICATE_PAGE', pageId })}
              onDeletePage={(pageId) => dispatch({ type: 'DELETE_PAGE', pageId })}
              onSetDesignSystem={(baseSystem) => dispatch({ type: 'SET_DESIGN_SYSTEM', baseSystem })}
              onUpdateDesignSystem={(patch) => dispatch({ type: 'UPDATE_DESIGN_SYSTEM', patch })}
              onToggleSavedColor={(color) => dispatch({ type: 'TOGGLE_SAVED_COLOR', color })}
              onRecordRecentColor={(color) => dispatch({ type: 'RECORD_RECENT_COLOR', color })}
              onUpdateMetadata={(patch) => dispatch({ type: 'UPDATE_METADATA', patch })}
              onOpenHandoff={onOpenHandoff}
              onOpenSettings={onOpenSettings}
              onDispatch={dispatch}
              libraries={localLibraries}
              onSaveLibrary={handleSaveLibrary}
              onDeleteLibrary={handleDeleteLibrary}
              onSelectMainElement={handleSelectMainElement}
              variablesFullTableOpen={variablesFullTableOpen}
              onToggleVariablesFullTable={setVariablesFullTableOpen}
            />

            {/* Center Canvas + Floating Dock */}
            <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden relative">
              {/* Stage Host (anchors rulers, contextual selection bar, and minimap) */}
              <div className="relative flex-1 min-h-0 overflow-hidden flex flex-col">
                {workspace.showRulers && (
                  <CanvasRulers
                    zoom={workspace.zoom}
                    originScreenX={stageMetrics.originX}
                    originScreenY={stageMetrics.originY}
                    stageWidth={stageMetrics.width}
                    stageHeight={stageMetrics.height}
                    selectedRect={selectedBounds}
                    isDark={isDarkStage}
                    onToggle={() => onUpdateWorkspace({ showRulers: false })}
                  />
                )}

                {selectedElements.length > 0 && (
                  <div
                    className={`pointer-events-none [&>*]:pointer-events-auto absolute left-0 right-0 z-30 ${
                      workspace.showRulers ? 'top-5' : 'top-0'
                    }`}
                  >
                    <ContextualSelectionBar
                      selectedElements={selectedElements}
                      isWide={isWide}
                      editingVectorId={editingVectorId}
                      onUpdateElements={(ids, updater) => dispatch({ type: 'UPDATE_ELEMENTS', ids, updater })}
                      onResizeFrame={(id, frame) => dispatch({ type: 'RESIZE_WITH_CONSTRAINTS', id, frame })}
                      onToggleEditVector={(id) => {
                        onUpdateWorkspace({ activeTool: 'select' });
                        setEditingVectorId((cur) => (cur === id ? null : id));
                      }}
                      onAlign={(alignment) => dispatch({ type: 'ALIGN_SELECTED', alignment })}
                      onDistribute={(axis) => dispatch({ type: 'DISTRIBUTE_SELECTED', axis })}
                      onGroup={() => dispatch({ type: 'GROUP_SELECTED' })}
                      onUngroup={() => dispatch({ type: 'UNGROUP_SELECTED' })}
                      onDuplicate={() => dispatch({ type: 'DUPLICATE_SELECTED' })}
                      onDelete={() => dispatch({ type: 'DELETE_SELECTED' })}
                      onOpenInspector={() =>
                        openExclusiveSheet('right', { rightOpen: true, selectionTarget: 'element' })
                      }
                      onQuickExport={onOpenExport}
                    />
                  </div>
                )}

                {editingVectorId && (
                  <div
                    className={`absolute left-1/2 -translate-x-1/2 z-30 px-2.5 py-1 rounded-lg bg-[#181A1F]/95 text-white border border-[#323744] text-[11px] flex items-center gap-2 shadow-lg whitespace-nowrap ${
                      workspace.showRulers ? 'top-[72px]' : 'top-[52px]'
                    }`}
                  >
                    <span>Editing vector · Drag points · Dbl-click to remove</span>
                    <button
                      type="button"
                      onClick={() => setEditingVectorId(null)}
                      className="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-500 text-[10px] font-semibold cursor-pointer"
                    >
                      Done (Esc)
                    </button>
                  </div>
                )}

                {tapConnectSourceId && workspace.canvasMode === 'prototype' && (
                  <div
                    className={`absolute left-1/2 -translate-x-1/2 z-30 px-2.5 py-1 rounded-lg bg-[#181A1F]/95 text-white border border-blue-500/60 text-[11px] flex items-center gap-2 shadow-lg whitespace-nowrap ${
                      workspace.showRulers ? 'top-7' : 'top-2.5'
                    }`}
                  >
                    <span>Tap a target layer to connect</span>
                    <button
                      type="button"
                      onClick={() => setTapConnectSourceId(null)}
                      className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-[10px] font-semibold cursor-pointer"
                    >
                      Cancel (Esc)
                    </button>
                  </div>
                )}

                {workspace.activeTool === 'pen' && penDraft.length > 0 && (
                  <div
                    className={`absolute left-1/2 -translate-x-1/2 z-30 px-2.5 py-1 rounded-lg bg-[#181A1F]/95 text-white border border-[#323744] text-[11px] flex items-center gap-2 shadow-lg ${
                      workspace.showRulers ? 'top-7' : 'top-2.5'
                    }`}
                  >
                    <span>
                      Pen: {penDraft.length} {penDraft.length === 1 ? 'point' : 'points'}
                    </span>
                    {penDraft.length >= 2 && (
                      <button
                        type="button"
                        onClick={() => commitPenDraft(penDraft, false)}
                        className="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-500 text-[10px] font-semibold cursor-pointer"
                      >
                        Finish (Enter)
                      </button>
                    )}
                    {penDraft.length >= 3 && (
                      <button
                        type="button"
                        onClick={() => commitPenDraft(penDraft, true)}
                        className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-[10px] font-semibold cursor-pointer"
                      >
                        Close
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setPenDraft([]);
                        setPenCursor(null);
                      }}
                      className="text-slate-400 hover:text-white text-[10px] cursor-pointer"
                    >
                      Esc
                    </button>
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
                  onDoubleClick={() => {
                    if (workspace.activeTool === 'pen' && penDraft.length >= 2) {
                      commitPenDraft(penDraft, false);
                    }
                  }}
                  data-canvas-backdrop="true"
                  style={
                    workspace.canvasMode === 'wireframe'
                      ? undefined
                      : {
                          backgroundColor: canvasBg,
                          backgroundImage: workspace.showGrid
                            ? `radial-gradient(circle, ${
                                isDarkStage ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)'
                              } 1px, transparent 1px)`
                            : undefined,
                          backgroundSize: workspace.showGrid ? '20px 20px' : undefined,
                        }
                  }
                  className={`flex-1 min-h-0 overflow-auto studio-scroll relative touch-none select-none ${
                    workspace.canvasMode === 'wireframe' ? 'wireframe-grid-bg' : ''
                  } ${
                    workspace.activeTool === 'pan' || spacePressed
                      ? 'cursor-grab active:cursor-grabbing'
                      : workspace.activeTool === 'pen' || toolToElementType(workspace.activeTool)
                      ? 'cursor-crosshair'
                      : 'cursor-default'
                  }`}
                >
                  {/* Scaled Artboard Wrapper */}
                  <div
                    data-canvas-backdrop="true"
                    className={`w-max min-w-full min-h-full flex items-start pb-28 ${
                      workspace.showRulers
                        ? workspace.canvasMode === 'prototype'
                          ? 'pt-9 pl-11 pr-44 sm:pl-12 sm:pr-48'
                          : 'pt-9 pl-11 pr-8 sm:pl-12 sm:pr-10'
                        : workspace.canvasMode === 'prototype'
                        ? 'pt-6 pl-4 pr-44 sm:pt-8 sm:pl-10 sm:pr-48'
                        : 'pt-6 px-4 sm:pt-8 sm:px-10'
                    }`}
                  >
                    <div
                      style={{
                        width: workspaceWidth * workspace.zoom,
                        height: (workspaceHeight + 28) * workspace.zoom,
                        transform: `translate3d(${workspace.panOffset.x}px, ${workspace.panOffset.y}px, 0)`,
                        transformOrigin: 'top left',
                      }}
                      className="relative shrink-0 mx-auto"
                    >
                      <div
                        style={{
                          width: artboardWidth,
                          transform: `scale(${workspace.zoom})`,
                          transformOrigin: 'top left',
                        }}
                      >
                        {/* Figma-style Frame Label Directly Above Artboard */}
                        <div
                          className={`h-7 flex items-center justify-between gap-2 px-0.5 ${
                            isDarkStage ? 'text-slate-300' : 'text-slate-600'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              dispatch({ type: 'CLEAR_SELECTION' });
                              onUpdateWorkspace({ selectionTarget: 'screen' });
                            }}
                            className="text-xs font-semibold hover:text-blue-500 truncate cursor-pointer"
                          >
                            {activePage.name}
                          </button>
                          <span
                            className={`text-[11px] font-mono tabular-nums shrink-0 ${
                              isDarkStage ? 'text-slate-400' : 'text-slate-500'
                            }`}
                          >
                            {artboardWidth} × {artboardHeight}
                          </span>
                        </div>

                        {/* Artboard Surface (overflow-visible supports multi-frame side-by-side workspace) */}
                        <div
                          ref={artboardRef}
                          data-artboard="true"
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
                          className="relative shadow-xl ring-1 ring-slate-900/15 overflow-visible"
                        >
                          {rootElements.length === 0 ? (
                            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center p-8 text-slate-400">
                              <p className="text-sm font-semibold">Blank Screen &ldquo;{activePage.name}&rdquo;</p>
                              <p className="text-xs mt-1">
                                {isWide
                                  ? 'Drag components from Assets or pick a drawing tool from the bottom dock.'
                                  : 'Tap Insert or pick a tool in the bottom dock to start designing.'}
                              </p>
                            </div>
                          ) : (
                            visibleRootElements.map((el) => renderCanvasNode(el, false))
                          )}

                          {/* Multi-Selection Outer Bounding Box & 8 Resize Handles */}
                          {selectedElements.length >= 2 && selectedBounds && (
                            <div
                              data-multi-selection-box="true"
                              style={{
                                left: selectedBounds.x,
                                top: selectedBounds.y,
                                width: selectedBounds.width,
                                height: selectedBounds.height,
                              }}
                              className="pointer-events-none absolute border border-dashed border-[#2563EB] z-[880]"
                            >
                              {RESIZE_HANDLES.map((h) => (
                                <div
                                  key={`multi-${h.id}`}
                                  data-multi-resize-handle={h.id}
                                  aria-label={`Resize selection ${h.id}`}
                                  onPointerDown={(e) => handleMultiResizePointerDown(e, h.id, selectedBounds)}
                                  style={{ cursor: h.cursor }}
                                  className={`pointer-events-auto absolute ${h.posClass} w-3 h-3 rounded-[2px] bg-white border-2 border-[#2563EB] shadow-xs after:content-[''] after:absolute after:-inset-3`}
                                />
                              ))}
                              <div className="pointer-events-none absolute -bottom-6 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-xs bg-[#2563EB] text-white text-[10px] font-mono font-semibold whitespace-nowrap tabular-nums shadow-xs">
                                {Math.round(selectedBounds.width)} × {Math.round(selectedBounds.height)}
                              </div>
                            </div>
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

                          {/* Smart Distance Indicators */}
                          {snapGuides.distances.map((d, idx) => {
                            const isH = d.axis === 'horizontal';
                            const left = Math.min(d.x1, d.x2);
                            const top = Math.min(d.y1, d.y2);
                            const length = isH ? Math.abs(d.x2 - d.x1) : Math.abs(d.y2 - d.y1);
                            if (length < 2) return null;
                            return (
                              <React.Fragment key={`dist-${idx}`}>
                                <div
                                  style={
                                    isH
                                      ? { left, top: d.y1, width: length, height: 1 }
                                      : { left: d.x1, top, width: 1, height: length }
                                  }
                                  className="pointer-events-none absolute bg-rose-500 z-[902]"
                                />
                                <div
                                  style={{ left: d.labelX, top: d.labelY }}
                                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 px-1 py-px rounded-xs bg-rose-600 text-white text-[9px] font-mono font-semibold leading-tight z-[903] tabular-nums"
                                >
                                  {d.label}
                                </div>
                              </React.Fragment>
                            );
                          })}

                          {/* Click-and-Drag Creation Preview */}
                          {drawDraft && (() => {
                            const minX = Math.min(drawDraft.startX, drawDraft.curX);
                            const minY = Math.min(drawDraft.startY, drawDraft.curY);
                            const w = Math.max(2, Math.abs(drawDraft.curX - drawDraft.startX));
                            const h = Math.max(2, Math.abs(drawDraft.curY - drawDraft.startY));
                            return (
                              <div
                                style={{
                                  left: drawDraft.parentOffsetX + minX,
                                  top: drawDraft.parentOffsetY + minY,
                                  width: w,
                                  height: h,
                                  borderRadius: drawDraft.type === 'ellipse' ? '9999px' : undefined,
                                }}
                                className="pointer-events-none absolute border border-dashed border-[#2563EB] bg-[#2563EB]/10 z-[908]"
                              >
                                <span className="absolute -bottom-5 right-0 px-1 py-px rounded-xs bg-[#2563EB] text-white text-[9px] font-mono tabular-nums whitespace-nowrap">
                                  {Math.round(w)}×{Math.round(h)}
                                </span>
                              </div>
                            );
                          })()}

                          {/* Pen / Vector Live Polyline Preview */}
                          {penDraft.length > 0 && (
                            <svg
                              className="pointer-events-none absolute inset-0 overflow-visible z-[909]"
                              width={artboardWidth}
                              height={artboardHeight}
                            >
                              <polyline
                                fill="none"
                                stroke="#2563EB"
                                strokeWidth={2 / Math.max(0.25, workspace.zoom)}
                                points={penDraft.map((p) => `${p.x},${p.y}`).join(' ')}
                              />
                              {penCursor && (
                                <line
                                  x1={penDraft[penDraft.length - 1].x}
                                  y1={penDraft[penDraft.length - 1].y}
                                  x2={penCursor.x}
                                  y2={penCursor.y}
                                  stroke="#2563EB"
                                  strokeOpacity={0.65}
                                  strokeDasharray={`${4 / Math.max(0.25, workspace.zoom)} ${3 / Math.max(0.25, workspace.zoom)}`}
                                  strokeWidth={1.5 / Math.max(0.25, workspace.zoom)}
                                />
                              )}
                              {penDraft.map((pt, idx) => {
                                const canClose =
                                  idx === 0 &&
                                  penDraft.length >= 3 &&
                                  penCursor !== null &&
                                  Math.hypot(penCursor.x - pt.x, penCursor.y - pt.y) <= 10 / Math.max(0.15, workspace.zoom);
                                const r = (canClose ? 6 : 4) / Math.max(0.3, workspace.zoom);
                                return (
                                  <circle
                                    key={`pv-${idx}`}
                                    cx={pt.x}
                                    cy={pt.y}
                                    r={r}
                                    fill={canClose ? '#2563EB' : '#FFFFFF'}
                                    stroke="#2563EB"
                                    strokeWidth={2 / Math.max(0.3, workspace.zoom)}
                                  />
                                );
                              })}
                            </svg>
                          )}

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

                          {/* Interactive Prototype Wires & Drag-to-Connect Handles */}
                          {workspace.canvasMode === 'prototype' && (
                            <PrototypeWiresOverlay
                              project={project}
                              activePage={activePage}
                              artboardWidth={artboardWidth}
                              artboardHeight={artboardHeight}
                              selectedIds={selectedIds}
                              hoveredId={hoveredId}
                              selectedConnectionId={selectedConnectionId}
                              draftWire={draftWire}
                              tapConnectSourceId={tapConnectSourceId}
                              onSelectConnection={(conn) => {
                                setSelectedConnectionId(conn.id);
                                dispatch({ type: 'SELECT_ELEMENTS', ids: [conn.sourceElementId] });
                                onUpdateWorkspace({
                                  selectionTarget: 'element',
                                  rightOpen: true,
                                  inspectorTab: 'prototype',
                                });
                              }}
                              onStartDragWire={handleStartDragWire}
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

                {workspace.showMinimap && !workspace.bottomOpen && (
                  <CanvasMinimap
                    workspaceWidth={workspaceWidth}
                    workspaceHeight={workspaceHeight}
                    artboardWidth={artboardWidth}
                    artboardHeight={artboardHeight}
                    elements={activePage.elements}
                    selectedIds={selectedIds}
                    viewportRect={viewportRect}
                    onNavigate={handleMinimapNavigate}
                    onClose={() => onUpdateWorkspace({ showMinimap: false })}
                  />
                )}

                {/* Wide & Medium Floating Tool Dock (anchored inside stage host, stays visible above bottom panel) */}
                {!isCompact && (
                  <FloatingToolDock
                    activeTool={workspace.activeTool}
                    zoom={workspace.zoom}
                    layoutMode={layout.mode}
                    leftOpen={workspace.leftOpen}
                    leftSection={workspace.leftSection}
                    rightOpen={workspace.rightOpen}
                    bottomOpen={workspace.bottomOpen}
                    selectedCount={selectedIds.length}
                    onSelectTool={handleSelectTool}
                    onUpdateWorkspace={onUpdateWorkspace}
                    onFitZoom={handleFitZoom}
                    onOpenSheet={(sheet) => {
                      if (sheet === 'layers') openExclusiveSheet('left', { leftSection: 'layers' });
                      else if (sheet === 'insert') openExclusiveSheet('left', { leftSection: 'components' });
                      else if (sheet === 'inspect') {
                        openExclusiveSheet('right', {
                          selectionTarget: selectedIds.length > 0 ? 'element' : 'screen',
                        });
                      } else if (sheet === 'pages') openExclusiveSheet('bottom', { bottomTab: 'pages' });
                    }}
                  />
                )}
              </div>

              {/* Compact Touch Tool Dock (in-flow 52px bar pinned below canvas stage) */}
              {isCompact && !anySheetOpenOnCompact && !workspace.bottomOpen && (
                <FloatingToolDock
                  activeTool={workspace.activeTool}
                  zoom={workspace.zoom}
                  layoutMode={layout.mode}
                  leftOpen={workspace.leftOpen}
                  leftSection={workspace.leftSection}
                  rightOpen={workspace.rightOpen}
                  bottomOpen={workspace.bottomOpen}
                  selectedCount={selectedIds.length}
                  onSelectTool={handleSelectTool}
                  onUpdateWorkspace={onUpdateWorkspace}
                  onFitZoom={handleFitZoom}
                  onOpenSheet={(sheet) => {
                    if (sheet === 'layers') openExclusiveSheet('left', { leftSection: 'layers' });
                    else if (sheet === 'insert') openExclusiveSheet('left', { leftSection: 'components' });
                    else if (sheet === 'inspect') {
                      openExclusiveSheet('right', {
                        selectionTarget: selectedIds.length > 0 ? 'element' : 'screen',
                      });
                    } else if (sheet === 'pages') openExclusiveSheet('bottom', { bottomTab: 'pages' });
                  }}
                />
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
                onSelectConnection={(pageId, elementId, connectionId) => {
                  dispatch({ type: 'SET_ACTIVE_PAGE', pageId });
                  dispatch({ type: 'SELECT_ELEMENTS', ids: elementId === pageId ? [] : [elementId] });
                  setSelectedConnectionId(connectionId);
                  openExclusiveSheet('right', {
                    rightOpen: true,
                    selectionTarget: elementId === pageId ? 'screen' : 'element',
                    inspectorTab: 'prototype',
                  });
                }}
                onDeleteConnection={(connectionId) => {
                  dispatch({ type: 'DELETE_PROTOTYPE_CONNECTION', connectionId });
                  setSelectedConnectionId((cur) => (cur === connectionId ? null : cur));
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
              onResizeWithConstraints={(id, frame) => dispatch({ type: 'RESIZE_WITH_CONSTRAINTS', id, frame })}
              onAddComponentVariant={(componentId, variant) =>
                dispatch({ type: 'ADD_COMPONENT_VARIANT', componentId, variant })
              }
              onSwitchElementVariant={(elementId, variantName) =>
                dispatch({ type: 'SWITCH_ELEMENT_VARIANT', elementId, variantName })
              }
              onOpenExport={onOpenExport}
              onDispatch={dispatch}
              selectedConnectionId={selectedConnectionId}
              onSelectConnection={setSelectedConnectionId}
              onSelectMainElement={handleSelectMainElement}
              onLaunchPrototype={() => onUpdateWorkspace({ previewMode: 'prototype', bottomFullscreen: 'none' })}
              onStartTapConnect={(elementId) => {
                setTapConnectSourceId(elementId);
                onUpdateWorkspace({ canvasMode: 'prototype', previewMode: 'canvas' });
              }}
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

      {/* Right-click & Long-press Canvas Context Menu */}
      {contextMenu && (() => {
        const menuEl = activePage.elements.find((item) => item.id === contextMenu.elementId);
        if (!menuEl) return null;
        const menuRole = getElementComponentRole(menuEl, activePage.elements);
        const mainTarget = menuEl.sourceComponentId
          ? findMainComponentElement(project, menuEl.sourceComponentId)
          : null;
        return (
          <CanvasContextMenu
            x={contextMenu.x}
            y={contextMenu.y}
            element={menuEl}
            selectedCount={selectedIds.includes(menuEl.id) ? selectedIds.length : 1}
            role={menuRole}
            hasMainTarget={Boolean(mainTarget)}
            onClose={() => setContextMenu(null)}
            onCreateComponent={() =>
              dispatch({
                type: 'SAVE_REUSABLE_COMPONENT',
                elementId: menuEl.id,
                name: menuEl.name || 'Component',
                category: 'Custom',
              })
            }
            onCombineComponentSet={() =>
              dispatch({
                type: 'CREATE_COMPONENT_SET',
                elementIds: selectedIds.length >= 2 ? selectedIds : [menuEl.id],
              })
            }
            onGoToMain={() => {
              if (mainTarget) handleSelectMainElement(mainTarget.pageId, mainTarget.element.id);
            }}
            onResetOverrides={() => dispatch({ type: 'RESET_INSTANCE_OVERRIDES', elementId: menuEl.id })}
            onDetach={() => dispatch({ type: 'DETACH_REUSABLE_INSTANCE', elementId: menuEl.id })}
            onAddInteraction={() => {
              const other = project.pages.find((p) => p.id !== activePage.id);
              const conn = createPrototypeConnection({
                sourcePageId: activePage.id,
                sourceElementId: menuEl.id,
                trigger: 'on_tap',
                actions: [createDefaultAction('navigate', other ? { targetPageId: other.id } : undefined)],
              });
              dispatch({ type: 'ADD_PROTOTYPE_CONNECTION', connection: conn });
              setSelectedConnectionId(conn.id);
              onUpdateWorkspace({
                canvasMode: 'prototype',
                selectionTarget: 'element',
                rightOpen: true,
                inspectorTab: 'prototype',
              });
            }}
            onDuplicate={() => dispatch({ type: 'DUPLICATE_SELECTED' })}
            onGroup={() => dispatch({ type: 'GROUP_SELECTED' })}
            onUngroup={() => dispatch({ type: 'UNGROUP_SELECTED' })}
            onBringForward={() => dispatch({ type: 'LAYER_ORDER', id: menuEl.id, direction: 'forward' })}
            onSendBackward={() => dispatch({ type: 'LAYER_ORDER', id: menuEl.id, direction: 'backward' })}
            onToggleLock={() =>
              dispatch({
                type: 'UPDATE_ELEMENTS',
                ids: [menuEl.id],
                updater: (prev) => ({ ...prev, locked: !prev.locked }),
              })
            }
            onHide={() =>
              dispatch({
                type: 'UPDATE_ELEMENTS',
                ids: [menuEl.id],
                updater: (prev) => ({ ...prev, visible: false }),
              })
            }
            onDelete={() => dispatch({ type: 'DELETE_SELECTED' })}
          />
        );
      })()}
    </div>
  );
};
