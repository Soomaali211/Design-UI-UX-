import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Clipboard,
  Copy,
  Eye,
  EyeOff,
  Grid3x3,
  Group,
  Lock,
  Plus,
  Trash2,
  Ungroup,
  Unlock,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BaseDesignSystem,
  CanvasElement,
  DesignSystemConfig,
  ElementType,
  ProjectState,
  SitemapPage,
} from '../types/studio';
import { ELEMENT_PALETTE } from '../utils/defaults';
import { StudioAction } from '../utils/studioReducer';
import { SOMALI_ERROR_MESSAGES } from '../utils/validationMessages';
import { CanvasElementRenderer } from './CanvasElementRenderer';
import { HelpHint } from './HelpHint';
import { PropertiesInspector } from './PropertiesInspector';

interface VisualCanvasEditorProps {
  project: ProjectState;
  activePage: SitemapPage;
  selectedIds: string[];
  hasClipboard: boolean;
  dispatch: React.Dispatch<StudioAction>;
}

export const VisualCanvasEditor: React.FC<VisualCanvasEditorProps> = ({
  project,
  activePage,
  selectedIds,
  hasClipboard,
  dispatch,
}) => {
  const [leftTab, setLeftTab] = useState<'components' | 'library' | 'layers'>('components');
  const [zoom, setZoom] = useState(0.82);
  const [showGrid, setShowGrid] = useState(true);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [guides, setGuides] = useState<{ x: number | null; y: number | null }>({ x: null, y: null });
  const [saveCompName, setSaveCompName] = useState('');
  const [showSaveComp, setShowSaveComp] = useState(false);
  const [compNameError, setCompNameError] = useState<string | null>(null);

  const artboardRef = useRef<HTMLDivElement>(null);
  const dragInfo = useRef<{
    mode: 'move' | 'resize';
    handle?: string;
    elementId: string;
    startX: number;
    startY: number;
    origFrames: Map<string, CanvasElement['frame']>;
  } | null>(null);

  const selectedElements = activePage.elements.filter((el) => selectedIds.includes(el.id));

  // Keyboard shortcuts for Canvas operations
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        dispatch({ type: 'UNDO' });
      } else if ((mod && e.key.toLowerCase() === 'z' && e.shiftKey) || (mod && e.key.toLowerCase() === 'y')) {
        e.preventDefault();
        dispatch({ type: 'REDO' });
      } else if (mod && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        dispatch({ type: 'COPY_SELECTED' });
      } else if (mod && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        dispatch({ type: 'PASTE_CLIPBOARD' });
      } else if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        dispatch({ type: 'DUPLICATE_SELECTED' });
      } else if (mod && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        dispatch({ type: e.shiftKey ? 'UNGROUP_SELECTED' : 'GROUP_SELECTED' });
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIds.length > 0) {
          e.preventDefault();
          dispatch({ type: 'DELETE_SELECTED' });
        }
      } else if (e.key === 'Escape') {
        dispatch({ type: 'CLEAR_SELECTION' });
      } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && selectedIds.length > 0) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 2;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        dispatch({ type: 'NUDGE_SELECTED', dx, dy });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dispatch, selectedIds]);

  const startMove = (e: React.PointerEvent, el: CanvasElement) => {
    e.stopPropagation();
    const shift = e.shiftKey;

    let activeSel = selectedIds;
    if (!selectedIds.includes(el.id)) {
      const groupIds = el.groupId
        ? activePage.elements.filter((x) => x.groupId === el.groupId).map((x) => x.id)
        : [el.id];
      dispatch({ type: 'SELECT_ELEMENTS', ids: groupIds, append: shift });
      activeSel = shift ? Array.from(new Set([...selectedIds, ...groupIds])) : groupIds;
    } else if (shift) {
      dispatch({ type: 'SELECT_ELEMENTS', ids: [el.id], append: true });
      return;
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
    e.stopPropagation();
    if (el.locked) return;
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

  const onCanvasPointerMove = (e: React.PointerEvent) => {
    const info = dragInfo.current;
    if (!info) return;

    const dx = (e.clientX - info.startX) / zoom;
    const dy = (e.clientY - info.startY) / zoom;
    const snap = (v: number) => (snapToGrid ? Math.round(v / 8) * 8 : Math.round(v));

    if (info.mode === 'move') {
      let guideX: number | null = null;
      let guideY: number | null = null;

      const primaryOrig = info.origFrames.get(info.elementId);
      if (primaryOrig) {
        const candX = snap(Math.max(0, primaryOrig.x + dx));
        const candY = snap(Math.max(0, primaryOrig.y + dy));
        // Alignment guides against artboard center or other elements
        const centerX = candX + primaryOrig.width / 2;
        if (Math.abs(centerX - 560) < 10) guideX = 560;
        for (const other of activePage.elements) {
          if (info.origFrames.has(other.id)) continue;
          if (Math.abs(candX - other.frame.x) < 8) guideX = other.frame.x;
          if (Math.abs(candY - other.frame.y) < 8) guideY = other.frame.y;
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

      if (h.includes('e')) width = snap(Math.max(60, orig.width + dx));
      if (h.includes('s')) height = snap(Math.max(36, orig.height + dy));
      if (h.includes('w')) {
        const nextW = snap(Math.max(60, orig.width - dx));
        x = snap(orig.x + (orig.width - nextW));
        width = nextW;
      }
      if (h.includes('n')) {
        const nextH = snap(Math.max(36, orig.height - dy));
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
    if (dragInfo.current) {
      dragInfo.current = null;
      setGuides({ x: null, y: null });
    }
  };

  const handleDropFromPalette = (e: React.DragEvent) => {
    e.preventDefault();
    const elementType = e.dataTransfer.getData('application/forma-element') as ElementType;
    if (!elementType || !artboardRef.current) return;
    const rect = artboardRef.current.getBoundingClientRect();
    const x = Math.max(8, Math.round((e.clientX - rect.left) / zoom));
    const y = Math.max(8, Math.round((e.clientY - rect.top) / zoom));
    dispatch({ type: 'ADD_ELEMENT', elementType, x, y });
  };

  const isDarkCanvas = project.designSystem.themeMode === 'dark' || project.designSystem.visualStyles.includes('dark_ui');
  const sortedLayers = [...activePage.elements].sort((a, b) => b.zIndex - a.zIndex);

  return (
    <div className="h-full flex flex-col lg:flex-row overflow-hidden bg-slate-100">
      {/* Left Rail: Multi-Page Manager + Components + Library + Layers */}
      <aside className="w-full lg:w-72 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col shrink-0 max-h-[36vh] lg:max-h-none">
        {/* Page Switcher Bar */}
        <div className="p-3 border-b border-slate-200 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Pages ({project.pages.length})</span>
            <button
              type="button"
              onClick={() => dispatch({ type: 'ADD_PAGE', name: `Page ${project.pages.length + 1}` })}
              className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              New Page
            </button>
          </div>
          <div className="flex items-center gap-1 overflow-x-auto studio-scroll pb-1">
            {project.pages.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => dispatch({ type: 'SET_ACTIVE_PAGE', pageId: p.id })}
                className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  p.id === activePage.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>

        {/* Left Panel Mode Tabs */}
        <div className="px-3 pt-2.5">
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'components', label: 'Insert' },
                { id: 'library', label: 'Library' },
                { id: 'layers', label: 'Layers' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setLeftTab(t.id)}
                className={`py-1 rounded text-xs font-semibold transition-colors ${
                  leftTab === t.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto studio-scroll p-3 space-y-3">
          {leftTab === 'components' && (
            <>
              <p className="text-[11px] text-slate-500">Drag onto the artboard or click to insert.</p>
              {(['Structure', 'Content', 'Data & Forms', 'Interactive'] as const).map((cat) => (
                <div key={cat} className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">{cat}</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ELEMENT_PALETTE.filter((p) => p.category === cat).map((item) => (
                      <button
                        key={item.type}
                        type="button"
                        draggable
                        onDragStart={(e) => e.dataTransfer.setData('application/forma-element', item.type)}
                        onClick={() => dispatch({ type: 'ADD_ELEMENT', elementType: item.type })}
                        className="p-2 rounded-lg border border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50/40 text-left text-[11px] font-medium text-slate-800 transition-colors cursor-grab active:cursor-grabbing"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </>
          )}

          {leftTab === 'library' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1">
                  <span>Reusable Components</span>
                  <HelpHint helpId="workflow_reusable_components" />
                </span>
                {selectedElements.length === 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSaveCompName(selectedElements[0].name);
                      setCompNameError(null);
                      setShowSaveComp((v) => !v);
                    }}
                    className="text-[11px] font-semibold text-blue-600 hover:underline flex items-center gap-1"
                  >
                    <BookmarkPlus className="w-3 h-3" />
                    Save Selected
                  </button>
                )}
              </div>

              {showSaveComp && selectedElements.length === 1 && (
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                  <input
                    type="text"
                    value={saveCompName}
                    onChange={(e) => {
                      setSaveCompName(e.target.value);
                      if (e.target.value.trim()) setCompNameError(null);
                    }}
                    placeholder="Component name..."
                    className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                  />
                  {compNameError && <div className="text-[11px] text-red-600 leading-snug">{compNameError}</div>}
                  <div className="flex justify-end gap-1.5">
                    <button type="button" onClick={() => setShowSaveComp(false)} className="px-2 py-1 text-[11px] text-slate-600">
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!saveCompName.trim()) {
                          setCompNameError(SOMALI_ERROR_MESSAGES.missingRequiredField('Component Name').message);
                          return;
                        }
                        dispatch({
                          type: 'SAVE_REUSABLE_COMPONENT',
                          elementId: selectedElements[0].id,
                          name: saveCompName,
                          category: 'Custom',
                        });
                        setCompNameError(null);
                        setShowSaveComp(false);
                      }}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-blue-600 text-white rounded"
                    >
                      Save
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {project.reusableComponents.map((rc) => (
                  <div key={rc.id} className="p-2.5 rounded-lg border border-slate-200 bg-white flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">{rc.name}</div>
                      <div className="text-[11px] text-slate-500">{rc.category} · {rc.template.type}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'INSERT_REUSABLE_COMPONENT', componentId: rc.id })}
                        className="px-2 py-1 rounded bg-slate-900 text-white text-[11px] font-semibold"
                      >
                        Insert
                      </button>
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'DELETE_REUSABLE_COMPONENT', componentId: rc.id })}
                        className="p-1 text-slate-400 hover:text-red-600"
                        title="Delete reusable component"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {leftTab === 'layers' && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between pb-1">
                <span className="text-[11px] font-semibold text-slate-600 inline-flex items-center gap-1">
                  <span>Layer Stack (Z-index)</span>
                  <HelpHint helpId="z_index" />
                </span>
              </div>
              {sortedLayers.length === 0 ? (
                <div className="text-xs text-slate-500 text-center py-6">No layers on this page yet.</div>
              ) : (
                sortedLayers.map((el) => {
                  const sel = selectedIds.includes(el.id);
                  return (
                    <div
                      key={el.id}
                      onClick={(e) => dispatch({ type: 'SELECT_ELEMENTS', ids: [el.id], append: e.shiftKey })}
                      className={`px-2.5 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 cursor-pointer ${
                        sel ? 'border-blue-600 bg-blue-50/70' : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 truncate">{el.name}</div>
                        <div className="text-[10px] font-mono text-slate-400">
                          z:{el.zIndex} {el.groupId ? `· grp` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            dispatch({ type: 'LAYER_ORDER', id: el.id, direction: 'forward' });
                          }}
                          className="p-1 text-slate-400 hover:text-slate-800"
                          title="Bring forward"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            dispatch({ type: 'LAYER_ORDER', id: el.id, direction: 'backward' });
                          }}
                          className="p-1 text-slate-400 hover:text-slate-800"
                          title="Send backward"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            dispatch({
                              type: 'UPDATE_ELEMENTS',
                              ids: [el.id],
                              updater: (item) => ({ ...item, visible: !item.visible }),
                            });
                          }}
                          className="p-1 text-slate-400 hover:text-slate-800"
                          title="Toggle visibility"
                        >
                          {el.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3 text-amber-600" />}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            dispatch({
                              type: 'UPDATE_ELEMENTS',
                              ids: [el.id],
                              updater: (item) => ({ ...item, locked: !item.locked }),
                            });
                          }}
                          className="p-1 text-slate-400 hover:text-slate-800"
                          title="Lock / Unlock"
                        >
                          {el.locked ? <Lock className="w-3 h-3 text-amber-600" /> : <Unlock className="w-3 h-3" />}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Center: Canvas Toolbar + Interactive Artboard */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Canvas Manipulation Toolbar */}
        <div className="h-11 bg-white border-b border-slate-200 px-3 flex items-center justify-between gap-2 overflow-x-auto studio-scroll shrink-0">
          {/* Align & Distribute */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => dispatch({ type: 'ALIGN_SELECTED', alignment: 'left' })}
              title="Align Left"
              className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30 text-slate-700"
            >
              <AlignStartVertical className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => dispatch({ type: 'ALIGN_SELECTED', alignment: 'center' })}
              title="Align Center Horizontal"
              className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30 text-slate-700"
            >
              <AlignCenterVertical className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => dispatch({ type: 'ALIGN_SELECTED', alignment: 'right' })}
              title="Align Right"
              className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30 text-slate-700"
            >
              <AlignEndVertical className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => dispatch({ type: 'ALIGN_SELECTED', alignment: 'top' })}
              title="Align Top"
              className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30 text-slate-700"
            >
              <AlignStartHorizontal className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => dispatch({ type: 'ALIGN_SELECTED', alignment: 'middle' })}
              title="Align Middle Vertical"
              className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30 text-slate-700"
            >
              <AlignCenterHorizontal className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => dispatch({ type: 'ALIGN_SELECTED', alignment: 'bottom' })}
              title="Align Bottom"
              className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30 text-slate-700"
            >
              <AlignEndHorizontal className="w-3.5 h-3.5" />
            </button>

            <div className="h-4 w-px bg-slate-200 mx-1" />

            <button
              type="button"
              disabled={selectedIds.length < 3}
              onClick={() => dispatch({ type: 'DISTRIBUTE_SELECTED', axis: 'vertical' })}
              title="Distribute Vertically (3+ selected)"
              className="px-2 py-1 rounded text-[11px] font-medium hover:bg-slate-100 disabled:opacity-30 text-slate-700"
            >
              Dist V
            </button>
            <button
              type="button"
              disabled={selectedIds.length < 3}
              onClick={() => dispatch({ type: 'DISTRIBUTE_SELECTED', axis: 'horizontal' })}
              title="Distribute Horizontally (3+ selected)"
              className="px-2 py-1 rounded text-[11px] font-medium hover:bg-slate-100 disabled:opacity-30 text-slate-700"
            >
              Dist H
            </button>

            <div className="h-4 w-px bg-slate-200 mx-1" />

            <button
              type="button"
              disabled={selectedIds.length < 2}
              onClick={() => dispatch({ type: 'GROUP_SELECTED' })}
              title="Group (Ctrl/Cmd+G)"
              className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30 text-slate-700"
            >
              <Group className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => dispatch({ type: 'UNGROUP_SELECTED' })}
              title="Ungroup (Ctrl/Cmd+Shift+G)"
              className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30 text-slate-700"
            >
              <Ungroup className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => dispatch({ type: 'COPY_SELECTED' })}
              title="Copy (Ctrl/Cmd+C)"
              className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30 text-slate-700"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={!hasClipboard}
              onClick={() => dispatch({ type: 'PASTE_CLIPBOARD' })}
              title="Paste (Ctrl/Cmd+V)"
              className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30 text-slate-700"
            >
              <Clipboard className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => dispatch({ type: 'DELETE_SELECTED' })}
              title="Delete (Del)"
              className="p-1.5 rounded hover:bg-red-50 disabled:opacity-30 text-red-600"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Grid, Snap & Zoom */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              className={`px-2 py-1 rounded text-[11px] font-medium border flex items-center gap-1 ${
                showGrid ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              <Grid3x3 className="w-3 h-3" />
              <span>Grid</span>
            </button>
            <button
              type="button"
              onClick={() => setSnapToGrid((v) => !v)}
              className={`px-2 py-1 rounded text-[11px] font-medium border ${
                snapToGrid ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              Snap 8px
            </button>

            <div className="flex items-center border border-slate-200 rounded-md bg-slate-50">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(2))))}
                className="p-1 text-slate-600 hover:text-slate-900"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 text-[11px] font-mono tabular-nums text-slate-700">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
                className="p-1 text-slate-600 hover:text-slate-900"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Interactive Canvas Viewport */}
        <div
          className="flex-1 overflow-auto canvas-dot-grid p-6"
          onPointerMove={onCanvasPointerMove}
          onPointerUp={onCanvasPointerUp}
          onPointerLeave={onCanvasPointerUp}
          onClick={() => dispatch({ type: 'CLEAR_SELECTION' })}
        >
          <div
            style={{
              width: 1120 * zoom,
              height: Math.max(1050, activePage.elements.reduce((m, e) => Math.max(m, e.frame.y + e.frame.height + 120), 900)) * zoom,
              margin: '0 auto',
            }}
          >
            <div
              ref={artboardRef}
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDropFromPalette}
              style={{
                width: 1120,
                height: Math.max(1050, activePage.elements.reduce((m, e) => Math.max(m, e.frame.y + e.frame.height + 120), 900)),
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
                backgroundColor: isDarkCanvas ? '#0B1120' : '#F8FAFC',
                backgroundImage: showGrid
                  ? isDarkCanvas
                    ? 'linear-gradient(to right, rgba(148,163,184,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.08) 1px, transparent 1px)'
                    : 'linear-gradient(to right, rgba(15,23,42,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.05) 1px, transparent 1px)'
                  : undefined,
                backgroundSize: '24px 24px',
              }}
              className="relative rounded-xl border border-slate-300 shadow-xl overflow-hidden"
            >
              {/* Smart Alignment Guides */}
              {guides.x !== null && (
                <div className="absolute top-0 bottom-0 w-px bg-blue-500 z-40 pointer-events-none" style={{ left: guides.x }} />
              )}
              {guides.y !== null && (
                <div className="absolute left-0 right-0 h-px bg-blue-500 z-40 pointer-events-none" style={{ top: guides.y }} />
              )}

              {activePage.elements.length === 0 && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-8 pointer-events-none">
                  <div className="text-sm font-semibold text-slate-600">Empty Page Artboard ({activePage.name})</div>
                  <p className="text-xs text-slate-400 mt-1">Drag components from the left panel or click any block to add it.</p>
                </div>
              )}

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
                      className={`absolute group ${el.locked ? 'cursor-not-allowed' : 'cursor-move'} ${
                        isSelected ? 'ring-2 ring-blue-600' : 'hover:ring-1 hover:ring-blue-400/70'
                      }`}
                    >
                      <CanvasElementRenderer
                        element={el}
                        designSystem={project.designSystem}
                        pages={project.pages}
                        mode="design"
                        breakpoint="desktop"
                      />

                      {/* Selection Tag & 8 Resize Handles */}
                      {isSelected && !el.locked && (
                        <>
                          <div className="absolute -top-5 left-0 bg-blue-600 text-white text-[10px] font-mono px-1.5 py-0.5 rounded-t whitespace-nowrap pointer-events-none tabular-nums">
                            {el.name} · {el.frame.width}×{el.frame.height}
                          </div>
                          {['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((dir) => {
                            const posStyle: React.CSSProperties = {
                              top: dir.includes('n') ? -4 : dir.includes('s') ? 'calc(100% - 4px)' : 'calc(50% - 4px)',
                              left: dir.includes('w') ? -4 : dir.includes('e') ? 'calc(100% - 4px)' : 'calc(50% - 4px)',
                              cursor: `${dir}-resize`,
                            };
                            return (
                              <div
                                key={dir}
                                onPointerDown={(e) => startResize(e, el, dir)}
                                style={posStyle}
                                className="absolute w-2.5 h-2.5 bg-white border-2 border-blue-600 rounded-xs z-30"
                              />
                            );
                          })}
                        </>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      </div>

      {/* Right Rail: Properties Inspector */}
      <PropertiesInspector
        selectedElements={selectedElements}
        designSystem={project.designSystem}
        pages={project.pages}
        onSetDesignSystem={(baseSystem: BaseDesignSystem) => dispatch({ type: 'SET_DESIGN_SYSTEM', baseSystem })}
        onUpdateDesignSystem={(patch: Partial<DesignSystemConfig>) => dispatch({ type: 'UPDATE_DESIGN_SYSTEM', patch })}
        onUpdateElements={(ids, updater) => dispatch({ type: 'UPDATE_ELEMENTS', ids, updater })}
      />
    </div>
  );
};
