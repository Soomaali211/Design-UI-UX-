import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
  Box,
  Check,
  ChevronDown,
  Circle,
  Component,
  Download,
  FolderPlus,
  Frame,
  Grid,
  Hand,
  Image as ImageIcon,
  LayoutTemplate,
  Magnet,
  Map as MapIcon,
  Maximize2,
  MessageSquare,
  Minimize2,
  Minus,
  MoreHorizontal,
  MousePointer2,
  Move,
  PanelBottom,
  PanelLeft,
  PanelRight,
  PenTool,
  Play,
  RectangleHorizontal,
  Redo2,
  RotateCcw,
  Ruler,
  Save,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Square,
  Trash2,
  Type,
  Undo2,
  Variable,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CanvasToolId, SavedProjectSummary, WorkspaceState } from '../types/studio';
import { WorkspaceLayoutMode } from '../utils/workspaceLayout';
import { SomaliHelpText } from './SomaliHelpText';

export const CANVAS_BG_SWATCHES = ['#E5E7EB', '#F3F4F6', '#DCE3EC', '#1E2128', '#111318'];

export const CANVAS_TOOLS: { id: CanvasToolId; label: string; short: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'select', label: 'Select (V)', short: 'Select', icon: MousePointer2 },
  { id: 'move', label: 'Move (M)', short: 'Move', icon: Move },
  { id: 'pan', label: 'Hand / Pan (H)', short: 'Pan', icon: Hand },
  { id: 'frame', label: 'Frame (F)', short: 'Frame', icon: Frame },
  { id: 'rectangle', label: 'Rectangle (R)', short: 'Rect', icon: Square },
  { id: 'ellipse', label: 'Ellipse (O)', short: 'Ellipse', icon: Circle },
  { id: 'line', label: 'Line (L)', short: 'Line', icon: Minus },
  { id: 'arrow', label: 'Arrow (A)', short: 'Arrow', icon: ArrowUpRight },
  { id: 'pen', label: 'Pen / Vector (P)', short: 'Pen', icon: PenTool },
  { id: 'section', label: 'Section (S)', short: 'Section', icon: LayoutTemplate },
  { id: 'container', label: 'Container', short: 'Box', icon: Box },
  { id: 'shapes', label: 'Card Block', short: 'Card', icon: Square },
  { id: 'text', label: 'Text (T)', short: 'Text', icon: Type },
  { id: 'button', label: 'Button (B)', short: 'Button', icon: RectangleHorizontal },
  { id: 'image', label: 'Image (I)', short: 'Image', icon: ImageIcon },
  { id: 'components', label: 'Components', short: 'Assets', icon: Component },
  { id: 'comment', label: 'Comment (C)', short: 'Note', icon: MessageSquare },
];

export interface StudioTopToolbarProps {
  projectName: string;
  activeProjectId: string;
  savedProjects: SavedProjectSummary[];
  workspace: WorkspaceState;
  layoutMode?: WorkspaceLayoutMode;
  canUndo: boolean;
  canRedo: boolean;
  saveFlash: boolean;
  autosaveStatus?: 'idle' | 'saving' | 'saved';
  aiDrawerOpen: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSaveProject: () => void;
  onOpenExport: () => void;
  onOpenNewProjectHub: () => void;
  onLoadProject: (id: string) => void;
  onDeleteSavedProject: (id: string) => void;
  onSelectTool?: (tool: CanvasToolId) => void;
  onUpdateWorkspace: (patch: Partial<WorkspaceState>) => void;
  onFitZoom: () => void;
  onRestoreDefaultWorkspace: () => void;
  onToggleAiDrawer: () => void;
  onOpenHandoff: () => void;
  onOpenSettings: () => void;
}

export const StudioTopToolbar: React.FC<StudioTopToolbarProps> = ({
  projectName,
  activeProjectId,
  savedProjects,
  workspace,
  layoutMode = 'wide',
  canUndo,
  canRedo,
  saveFlash,
  autosaveStatus = 'idle',
  aiDrawerOpen,
  onUndo,
  onRedo,
  onSaveProject,
  onOpenExport,
  onOpenNewProjectHub,
  onLoadProject,
  onDeleteSavedProject,
  onUpdateWorkspace,
  onFitZoom,
  onRestoreDefaultWorkspace,
  onToggleAiDrawer,
  onOpenHandoff,
  onOpenSettings,
}) => {
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [viewMenuOpen, setViewMenuOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<{ top: number; left: number; right: number }>({ top: 48, left: 8, right: 8 });
  const projectBtnRef = useRef<HTMLButtonElement | null>(null);
  const moreBtnRef = useRef<HTMLButtonElement | null>(null);
  const viewBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!projectMenuOpen) setConfirmDeleteId(null);
  }, [projectMenuOpen]);

  const isCompact = layoutMode === 'compact';

  useEffect(() => {
    if (!projectMenuOpen && !moreMenuOpen && !viewMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProjectMenuOpen(false);
        setMoreMenuOpen(false);
        setViewMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [projectMenuOpen, moreMenuOpen, viewMenuOpen]);

  const toggleProjectMenu = () => {
    setMoreMenuOpen(false);
    setViewMenuOpen(false);
    if (!projectMenuOpen && projectBtnRef.current) {
      const rect = projectBtnRef.current.getBoundingClientRect();
      setMenuAnchor({
        top: Math.min(window.innerHeight - 160, rect.bottom + 6),
        left: Math.max(8, Math.min(window.innerWidth - 276, rect.left)),
        right: 8,
      });
    }
    setProjectMenuOpen((v) => !v);
  };

  const toggleMoreMenu = () => {
    setProjectMenuOpen(false);
    setViewMenuOpen(false);
    if (!moreMenuOpen && moreBtnRef.current) {
      const rect = moreBtnRef.current.getBoundingClientRect();
      setMenuAnchor({
        top: Math.min(window.innerHeight - 240, rect.bottom + 6),
        left: 8,
        right: Math.max(8, window.innerWidth - rect.right),
      });
    }
    setMoreMenuOpen((v) => !v);
  };

  const toggleViewMenu = () => {
    setProjectMenuOpen(false);
    setMoreMenuOpen(false);
    if (!viewMenuOpen && viewBtnRef.current) {
      const rect = viewBtnRef.current.getBoundingClientRect();
      setMenuAnchor({
        top: Math.min(window.innerHeight - 260, rect.bottom + 6),
        left: 8,
        right: Math.max(8, window.innerWidth - rect.right),
      });
    }
    setViewMenuOpen((v) => !v);
  };

  const canvasBg = workspace.canvasBackground || '#E5E7EB';

  return (
    <header className="h-11 box-border bg-[#181A1F] text-slate-100 border-b border-[#2D313B] shrink-0 select-none z-30">
      {/* Single Compact 44px Chrome Bar */}
      <div className="h-full px-1.5 sm:px-2.5 flex items-center justify-between gap-1">
        {/* Left Cluster: Brand, Project Switcher, Undo/Redo */}
        <div className="flex items-center gap-0.5 sm:gap-1 min-w-0 flex-1">
          <button
            data-touch-target
            type="button"
            onClick={onOpenNewProjectHub}
            title="All Projects"
            aria-label="Open Projects Hub"
            className="h-8 w-8 rounded-lg bg-[#2563EB] hover:bg-blue-500 text-white font-display font-bold text-sm flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            F
          </button>

          <button
            ref={projectBtnRef}
            data-touch-target
            type="button"
            onClick={toggleProjectMenu}
            aria-expanded={projectMenuOpen}
            className="h-8 px-1.5 sm:px-2 rounded-lg hover:bg-[#252932] text-left flex items-center gap-1 min-w-0 max-w-[140px] sm:max-w-[220px] cursor-pointer transition-colors"
          >
            <span className="text-xs font-semibold text-slate-100 truncate">{projectName}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>

          <div className="w-px h-4 bg-[#2D313B] mx-0.5 shrink-0 hidden sm:block" />

          <div className="flex items-center shrink-0">
            <button
              data-touch-target
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              className="h-8 w-8 rounded-lg hover:bg-[#252932] disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center text-slate-200 cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              data-touch-target
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              title="Redo (Ctrl+Y)"
              aria-label="Redo"
              className="h-8 w-8 rounded-lg hover:bg-[#252932] disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center text-slate-200 cursor-pointer"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>

          {!isCompact && (autosaveStatus === 'saving' || autosaveStatus === 'saved') && (
            <span className="hidden lg:inline text-[11px] text-slate-400 ml-1.5 shrink-0">
              {autosaveStatus === 'saving' ? 'Saving...' : 'Saved'}
            </span>
          )}
        </div>

        {/* Center Cluster (Medium & Wide): Design / Prototype / Wireframe Toggle */}
        {!isCompact && (
          <div className="flex items-center bg-[#111317] border border-[#2D313B] rounded-lg p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onUpdateWorkspace({ canvasMode: 'design', previewMode: 'canvas', inspectorTab: 'design' })}
              className={`h-7 px-2.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                workspace.previewMode === 'canvas' && workspace.canvasMode === 'design'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Design
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateWorkspace({
                  canvasMode: 'prototype',
                  previewMode: 'canvas',
                  inspectorTab: 'prototype',
                })
              }
              className={`h-7 px-2.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                workspace.previewMode === 'canvas' && workspace.canvasMode === 'prototype'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Prototype
            </button>
            <button
              type="button"
              onClick={() => onUpdateWorkspace({ canvasMode: 'wireframe', previewMode: 'canvas' })}
              className={`h-7 px-2.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                workspace.previewMode === 'canvas' && workspace.canvasMode === 'wireframe'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Wireframe
            </button>
          </div>
        )}

        {/* Right Cluster */}
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          {!isCompact && (
            <>
              <button
                ref={viewBtnRef}
                type="button"
                onClick={toggleViewMenu}
                aria-expanded={viewMenuOpen}
                title="View, Grid, Rulers & Panels"
                className={`h-8 px-2 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  viewMenuOpen ? 'bg-[#252932] text-white' : 'text-slate-300 hover:bg-[#252932] hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">View</span>
              </button>

              <button
                type="button"
                onClick={onOpenExport}
                title="Export PNG, SVG, PDF, Android XML"
                className="h-8 px-2 rounded-lg text-[11px] font-semibold text-slate-200 hover:bg-[#252932] hover:text-white flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Export</span>
              </button>
            </>
          )}

          <button
            data-touch-target
            type="button"
            onClick={onSaveProject}
            title="Save Project"
            aria-label="Save Project"
            className={`h-8 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
              saveFlash
                ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40'
                : 'hover:bg-[#252932] text-slate-200'
            }`}
          >
            {saveFlash ? <Check className="w-4 h-4 text-emerald-400" /> : <Save className="w-4 h-4" />}
            {!isCompact && <span className="hidden xl:inline">{saveFlash ? 'Saved' : 'Save'}</span>}
          </button>

          {!isCompact && (
            <button
              data-touch-target
              type="button"
              onClick={() =>
                onUpdateWorkspace({
                  previewMode: workspace.previewMode === 'responsive' ? 'canvas' : 'responsive',
                  bottomFullscreen: 'none',
                })
              }
              title="Responsive Breakpoints"
              className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                workspace.previewMode === 'responsive'
                  ? 'bg-[#252932] text-white border border-slate-600'
                  : 'text-slate-300 hover:bg-[#252932] hover:text-white'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Responsive</span>
            </button>
          )}

          <button
            data-touch-target
            type="button"
            onClick={() =>
              onUpdateWorkspace({
                previewMode: workspace.previewMode === 'prototype' ? 'canvas' : 'prototype',
                bottomFullscreen: 'none',
              })
            }
            title="Run Interactive Prototype"
            aria-label="Run Interactive Prototype"
            className={`h-8 w-8 sm:w-auto sm:px-2.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              workspace.previewMode === 'prototype'
                ? 'bg-emerald-600 text-white'
                : 'bg-[#2563EB] hover:bg-blue-500 text-white'
            }`}
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {!isCompact && <span className="hidden md:inline whitespace-nowrap">Play</span>}
          </button>

          {!isCompact && (
            <>
              <button
                data-touch-target
                type="button"
                onClick={onToggleAiDrawer}
                title="AI Design Assistant"
                className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  aiDrawerOpen ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-[#252932] hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">AI</span>
              </button>

              <button
                data-touch-target
                type="button"
                onClick={onOpenHandoff}
                title="Validate & Handoff"
                className="h-8 px-2.5 rounded-lg text-[11px] font-semibold text-slate-300 hover:bg-[#252932] hover:text-white flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden lg:inline">Handoff</span>
              </button>

              <button
                data-touch-target
                type="button"
                onClick={onOpenSettings}
                title="Settings & Storage"
                aria-label="Settings"
                className="h-8 w-8 rounded-lg text-slate-300 hover:bg-[#252932] hover:text-white flex items-center justify-center cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>
            </>
          )}

          {isCompact && (
            <button
              ref={moreBtnRef}
              data-touch-target
              type="button"
              onClick={toggleMoreMenu}
              aria-expanded={moreMenuOpen}
              aria-label="More workspace options"
              className="h-8 w-8 rounded-lg hover:bg-[#252932] text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <MoreHorizontal className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Portal: Desktop/Tablet View & Panels Menu */}
      {viewMenuOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[1100]" onClick={() => setViewMenuOpen(false)}>
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ top: menuAnchor.top, right: menuAnchor.right }}
              className="fixed w-[248px] max-w-[calc(100vw-16px)] rounded-xl bg-[#1E2128] border border-[#323744] shadow-2xl text-slate-100 p-2 space-y-1.5 text-xs"
            >
              <div className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Canvas Aids
              </div>
              <button
                type="button"
                onClick={() => onUpdateWorkspace({ showGrid: !workspace.showGrid })}
                className="w-full h-8 px-2 rounded-lg hover:bg-[#292D36] flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-2"><Grid className="w-3.5 h-3.5 text-slate-400" /> Grid</span>
                <span className="text-[10px] font-mono text-slate-400">{workspace.showGrid ? 'ON' : 'OFF'}</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateWorkspace({ snapToGrid: !workspace.snapToGrid, showGuides: !workspace.snapToGrid })}
                className="w-full h-8 px-2 rounded-lg hover:bg-[#292D36] flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-2"><Magnet className="w-3.5 h-3.5 text-slate-400" /> Snap &amp; Guides</span>
                <span className="text-[10px] font-mono text-slate-400">{workspace.snapToGrid ? 'ON' : 'OFF'}</span>
              </button>
              <SomaliHelpText helpId="canvas_view_aids" className="px-2 pb-1 text-[9px] leading-snug text-slate-400" />
              <button
                type="button"
                onClick={() => onUpdateWorkspace({ showRulers: !workspace.showRulers })}
                className="w-full h-8 px-2 rounded-lg hover:bg-[#292D36] flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-2"><Ruler className="w-3.5 h-3.5 text-slate-400" /> Rulers</span>
                <span className="text-[10px] font-mono text-slate-400">{workspace.showRulers ? 'ON' : 'OFF'}</span>
              </button>
              <SomaliHelpText helpId="canvas_rulers" className="px-2 pb-1 text-[9px] leading-snug text-slate-400" />
              <button
                type="button"
                onClick={() => onUpdateWorkspace({ showMinimap: !workspace.showMinimap })}
                className="w-full h-8 px-2 rounded-lg hover:bg-[#292D36] flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-2"><MapIcon className="w-3.5 h-3.5 text-slate-400" /> Minimap</span>
                <span className="text-[10px] font-mono text-slate-400">{workspace.showMinimap ? 'ON' : 'OFF'}</span>
              </button>

              <div className="h-px bg-[#2D313B] my-1" />
              <div className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Canvas Background
              </div>
              <div className="px-2 py-1 flex items-center gap-1.5">
                {CANVAS_BG_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Set canvas background ${hex}`}
                    onClick={() => onUpdateWorkspace({ canvasBackground: hex })}
                    style={{ backgroundColor: hex }}
                    className={`w-6 h-6 rounded-md border cursor-pointer ${
                      canvasBg.toLowerCase() === hex.toLowerCase()
                        ? 'border-blue-500 ring-2 ring-blue-500/40'
                        : 'border-white/20'
                    }`}
                  />
                ))}
              </div>
              <SomaliHelpText helpId="canvas_background" className="px-2 pb-1 text-[9px] leading-snug text-slate-400" />

              <div className="h-px bg-[#2D313B] my-1" />
              <div className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Panels
              </div>
              <button
                type="button"
                onClick={() => onUpdateWorkspace({ leftOpen: !workspace.leftOpen })}
                className="w-full h-8 px-2 rounded-lg hover:bg-[#292D36] flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-2"><PanelLeft className="w-3.5 h-3.5 text-slate-400" /> Layers &amp; Assets</span>
                <span className="text-[10px] font-mono text-slate-400">{workspace.leftOpen ? 'ON' : 'OFF'}</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateWorkspace({ rightOpen: !workspace.rightOpen })}
                className="w-full h-8 px-2 rounded-lg hover:bg-[#292D36] flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-2"><PanelRight className="w-3.5 h-3.5 text-slate-400" /> Inspector</span>
                <span className="text-[10px] font-mono text-slate-400">{workspace.rightOpen ? 'ON' : 'OFF'}</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateWorkspace({ bottomOpen: !workspace.bottomOpen })}
                className="w-full h-8 px-2 rounded-lg hover:bg-[#292D36] flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-2"><PanelBottom className="w-3.5 h-3.5 text-slate-400" /> Pages &amp; Flow</span>
                <span className="text-[10px] font-mono text-slate-400">{workspace.bottomOpen ? 'ON' : 'OFF'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateWorkspace({
                    isFullscreenCanvas: !workspace.isFullscreenCanvas,
                    leftOpen: workspace.isFullscreenCanvas,
                    rightOpen: workspace.isFullscreenCanvas,
                    bottomOpen: false,
                  });
                  setViewMenuOpen(false);
                }}
                className="w-full h-8 px-2 rounded-lg hover:bg-[#292D36] flex items-center gap-2 cursor-pointer"
              >
                {workspace.isFullscreenCanvas ? <Minimize2 className="w-3.5 h-3.5 text-slate-400" /> : <Maximize2 className="w-3.5 h-3.5 text-slate-400" />}
                <span>{workspace.isFullscreenCanvas ? 'Show Panels' : 'Focus Canvas'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onRestoreDefaultWorkspace();
                  setViewMenuOpen(false);
                }}
                className="w-full h-8 px-2 rounded-lg hover:bg-[#292D36] flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                <span>Reset Layout</span>
              </button>
              <SomaliHelpText helpId="canvas_panels" className="px-2 pb-1 text-[9px] leading-snug text-slate-400" />
            </div>
          </div>,
          document.body
        )}

      {/* Portal: Project Switcher Dropdown */}
      {projectMenuOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[1100]" onClick={() => setProjectMenuOpen(false)}>
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ top: menuAnchor.top, left: menuAnchor.left }}
              className="fixed w-[268px] max-w-[calc(100vw-16px)] rounded-xl bg-[#1E2128] border border-[#323744] shadow-2xl text-slate-100 overflow-hidden"
            >
              <div className="p-2 border-b border-[#2D313B]">
                <button
                  type="button"
                  onClick={() => {
                    setProjectMenuOpen(false);
                    onOpenNewProjectHub();
                  }}
                  className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <FolderPlus className="w-4 h-4" />
                  <span>New Project / All Projects</span>
                </button>
              </div>
              <div className="max-h-64 overflow-y-auto studio-scroll p-1.5 space-y-0.5">
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Recent Projects ({savedProjects.length})
                </div>
                {savedProjects.map((sp) => {
                  const isActive = sp.id === activeProjectId;
                  return (
                    <div
                      key={sp.id}
                      className={`flex items-center gap-1 rounded-lg px-2 py-1 ${
                        isActive ? 'bg-[#2563EB]/20 text-white' : 'hover:bg-[#292D36] text-slate-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setProjectMenuOpen(false);
                          if (!isActive) onLoadProject(sp.id);
                        }}
                        className="flex-1 min-w-0 min-h-[36px] text-left cursor-pointer"
                      >
                        <div className="text-xs font-medium truncate">{sp.name}</div>
                        <div className="text-[10px] text-slate-400 tabular-nums">
                          {sp.pageCount} pages · {sp.category}
                        </div>
                      </button>
                      {savedProjects.length > 1 && !isActive && (
                        confirmDeleteId === sp.id ? (
                          <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(null);
                                onDeleteSavedProject(sp.id);
                              }}
                              aria-label={`Confirm delete ${sp.name}`}
                              className="h-7 px-2 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-semibold cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              aria-label={`Cancel delete ${sp.name}`}
                              className="h-7 px-1.5 rounded-md bg-[#292D36] hover:bg-[#343A46] text-slate-300 text-[10px] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteId(sp.id);
                            }}
                            title="Delete project"
                            aria-label={`Delete ${sp.name}`}
                            className="h-8 w-8 rounded-md hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="p-1.5 border-t border-[#2D313B]">
                <button
                  type="button"
                  onClick={() => {
                    setProjectMenuOpen(false);
                    onOpenSettings();
                  }}
                  className="w-full min-h-[36px] px-2.5 py-1.5 rounded-lg hover:bg-[#292D36] text-xs text-slate-300 flex items-center gap-2 cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>Settings, Backup &amp; Storage</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Portal: Compact Mobile Overflow Menu */}
      {moreMenuOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[1100]" onClick={() => setMoreMenuOpen(false)}>
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ top: menuAnchor.top, right: menuAnchor.right }}
              className="fixed w-[248px] max-w-[calc(100vw-16px)] rounded-xl bg-[#1E2128] border border-[#323744] shadow-2xl text-slate-100 p-2 space-y-2"
            >
              {/* Mode Switch */}
              <div className="grid grid-cols-3 gap-1 bg-[#14161B] p-1 rounded-lg border border-[#2D313B]">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateWorkspace({ canvasMode: 'design', previewMode: 'canvas', inspectorTab: 'design' });
                    setMoreMenuOpen(false);
                  }}
                  className={`min-h-[36px] rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                    workspace.canvasMode === 'design' && workspace.previewMode === 'canvas'
                      ? 'bg-[#2563EB] text-white'
                      : 'text-slate-300'
                  }`}
                >
                  Design
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateWorkspace({ canvasMode: 'prototype', previewMode: 'canvas', inspectorTab: 'prototype' });
                    setMoreMenuOpen(false);
                  }}
                  className={`min-h-[36px] rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                    workspace.canvasMode === 'prototype' && workspace.previewMode === 'canvas'
                      ? 'bg-[#2563EB] text-white'
                      : 'text-slate-300'
                  }`}
                >
                  Prototype
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateWorkspace({ canvasMode: 'wireframe', previewMode: 'canvas' });
                    setMoreMenuOpen(false);
                  }}
                  className={`min-h-[36px] rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                    workspace.canvasMode === 'wireframe' && workspace.previewMode === 'canvas'
                      ? 'bg-[#2563EB] text-white'
                      : 'text-slate-300'
                  }`}
                >
                  Wireframe
                </button>
              </div>

              {/* Zoom Row */}
              <div className="flex items-center justify-between gap-1 bg-[#14161B] px-2 py-1 rounded-lg border border-[#2D313B]">
                <button
                  type="button"
                  onClick={() => onUpdateWorkspace({ zoom: Math.max(0.25, Number((workspace.zoom - 0.1).toFixed(2))) })}
                  className="h-9 w-9 rounded hover:bg-[#292D36] flex items-center justify-center"
                  aria-label="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono tabular-nums">{Math.round(workspace.zoom * 100)}%</span>
                <button
                  type="button"
                  onClick={() => onUpdateWorkspace({ zoom: Math.min(2, Number((workspace.zoom + 0.1).toFixed(2))) })}
                  className="h-9 w-9 rounded hover:bg-[#292D36] flex items-center justify-center"
                  aria-label="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onFitZoom();
                    setMoreMenuOpen(false);
                  }}
                  className="h-9 px-2.5 rounded bg-[#292D36] text-xs font-semibold"
                >
                  Fit
                </button>
              </div>

              {/* Quick Actions */}
              <div className="space-y-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateWorkspace({
                      leftOpen: true,
                      rightOpen: false,
                      bottomOpen: false,
                      leftSection: 'components_library',
                    });
                    setMoreMenuOpen(false);
                  }}
                  className="w-full min-h-[40px] px-2.5 rounded-lg hover:bg-[#292D36] flex items-center gap-2.5 text-left font-medium text-purple-300"
                >
                  <Component className="w-4 h-4 text-purple-400" />
                  <span>Components &amp; Libraries</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateWorkspace({
                      leftOpen: true,
                      rightOpen: false,
                      bottomOpen: false,
                      leftSection: 'variables',
                    });
                    setMoreMenuOpen(false);
                  }}
                  className="w-full min-h-[40px] px-2.5 rounded-lg hover:bg-[#292D36] flex items-center gap-2.5 text-left font-medium text-cyan-300"
                >
                  <Variable className="w-4 h-4 text-cyan-400" />
                  <span>Variables &amp; Tokens</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenExport();
                    setMoreMenuOpen(false);
                  }}
                  className="w-full min-h-[40px] px-2.5 rounded-lg hover:bg-[#292D36] flex items-center gap-2.5 text-left font-medium text-blue-300"
                >
                  <Download className="w-4 h-4 text-blue-400" />
                  <span>Export Design...</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateWorkspace({
                      previewMode: workspace.previewMode === 'responsive' ? 'canvas' : 'responsive',
                      bottomFullscreen: 'none',
                    });
                    setMoreMenuOpen(false);
                  }}
                  className="w-full min-h-[40px] px-2.5 rounded-lg hover:bg-[#292D36] flex items-center gap-2.5 text-left"
                >
                  <Smartphone className="w-4 h-4 text-slate-400" />
                  <span>Responsive Preview</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleAiDrawer();
                    setMoreMenuOpen(false);
                  }}
                  className="w-full min-h-[40px] px-2.5 rounded-lg hover:bg-[#292D36] flex items-center gap-2.5 text-left"
                >
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                  <span>AI Design Assistant</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenHandoff();
                    setMoreMenuOpen(false);
                  }}
                  className="w-full min-h-[40px] px-2.5 rounded-lg hover:bg-[#292D36] flex items-center gap-2.5 text-left"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Validate &amp; Handoff</span>
                </button>
                <div className="h-px bg-[#2D313B] my-1" />
                <button
                  type="button"
                  onClick={() => onUpdateWorkspace({ showGrid: !workspace.showGrid })}
                  className="w-full min-h-[36px] px-2.5 rounded-lg hover:bg-[#292D36] flex items-center justify-between"
                >
                  <span className="flex items-center gap-2.5">
                    <Grid className="w-4 h-4 text-slate-400" />
                    Canvas Grid
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">{workspace.showGrid ? 'ON' : 'OFF'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateWorkspace({ snapToGrid: !workspace.snapToGrid, showGuides: !workspace.snapToGrid })}
                  className="w-full min-h-[36px] px-2.5 rounded-lg hover:bg-[#292D36] flex items-center justify-between"
                >
                  <span className="flex items-center gap-2.5">
                    <Magnet className="w-4 h-4 text-slate-400" />
                    Snap &amp; Guides
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">{workspace.snapToGrid ? 'ON' : 'OFF'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateWorkspace({ showRulers: !workspace.showRulers })}
                  className="w-full min-h-[36px] px-2.5 rounded-lg hover:bg-[#292D36] flex items-center justify-between"
                >
                  <span className="flex items-center gap-2.5">
                    <Ruler className="w-4 h-4 text-slate-400" />
                    Rulers
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">{workspace.showRulers ? 'ON' : 'OFF'}</span>
                </button>
                <SomaliHelpText helpId="canvas_rulers" className="px-2.5 pb-1 text-[9px] leading-snug text-slate-400" />
                <div className="px-2.5 py-1.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">Backdrop</span>
                  <div className="flex items-center gap-1">
                    {CANVAS_BG_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Set backdrop ${hex}`}
                        onClick={() => onUpdateWorkspace({ canvasBackground: hex })}
                        style={{ backgroundColor: hex }}
                        className={`w-5 h-5 rounded border ${
                          canvasBg.toLowerCase() === hex.toLowerCase() ? 'border-blue-400 ring-1 ring-blue-400' : 'border-white/20'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onRestoreDefaultWorkspace();
                    setMoreMenuOpen(false);
                  }}
                  className="w-full min-h-[36px] px-2.5 rounded-lg hover:bg-[#292D36] flex items-center gap-2.5"
                >
                  <RotateCcw className="w-4 h-4 text-slate-400" />
                  <span>Reset Layout</span>
                </button>
                <div className="h-px bg-[#2D313B] my-1" />
                <button
                  type="button"
                  onClick={() => {
                    onOpenSettings();
                    setMoreMenuOpen(false);
                  }}
                  className="w-full min-h-[40px] px-2.5 rounded-lg hover:bg-[#292D36] flex items-center gap-2.5"
                >
                  <Settings className="w-4 h-4 text-slate-400" />
                  <span>Settings &amp; Storage</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </header>
  );
};
