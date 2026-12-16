import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  FileCode2,
  FolderOpen,
  Frame,
  Grid3x3,
  Hand,
  Image as ImageIcon,
  LayoutGrid,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  MonitorSmartphone,
  MousePointer2,
  Move,
  PanelBottom,
  PanelLeft,
  PanelRight,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Ruler,
  Save,
  Settings,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  SquareStack,
  Trash2,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CanvasToolId,
  ProjectState,
  SavedProjectSummary,
  WorkspaceState,
} from '../types/studio';

interface StudioTopToolbarProps {
  project: ProjectState;
  savedProjects: SavedProjectSummary[];
  workspace: WorkspaceState;
  canUndo: boolean;
  canRedo: boolean;
  saveFlash: boolean;
  aiDrawerOpen: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSaveProject: () => void;
  onOpenNewProjectHub: () => void;
  onLoadProject: (id: string) => void;
  onDeleteSavedProject: (id: string) => void;
  onSelectTool: (tool: CanvasToolId) => void;
  onUpdateWorkspace: (patch: Partial<WorkspaceState>) => void;
  onFitToScreen: () => void;
  onRestoreDefaultWorkspace: () => void;
  onToggleAiDrawer: () => void;
  onOpenHandoff: () => void;
  onOpenSettings?: () => void;
}

const DESIGN_TOOLS: {
  id: CanvasToolId;
  label: string;
  shortcut: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'select', label: 'Select', shortcut: 'V', icon: MousePointer2 },
  { id: 'move', label: 'Move', shortcut: 'M', icon: Move },
  { id: 'pan', label: 'Pan', shortcut: 'H', icon: Hand },
  { id: 'frame', label: 'Frame', shortcut: 'F', icon: Frame },
  { id: 'text', label: 'Text', shortcut: 'T', icon: Type },
  { id: 'shapes', label: 'Shapes', shortcut: 'R', icon: Shapes },
  { id: 'image', label: 'Image', shortcut: 'I', icon: ImageIcon },
  { id: 'components', label: 'Components', shortcut: 'C', icon: LayoutGrid },
  { id: 'comment', label: 'Comment', shortcut: 'N', icon: MessageSquarePlus },
];

export const StudioTopToolbar: React.FC<StudioTopToolbarProps> = ({
  project,
  savedProjects,
  workspace,
  canUndo,
  canRedo,
  saveFlash,
  aiDrawerOpen,
  onUndo,
  onRedo,
  onSaveProject,
  onOpenNewProjectHub,
  onLoadProject,
  onDeleteSavedProject,
  onSelectTool,
  onUpdateWorkspace,
  onFitToScreen,
  onRestoreDefaultWorkspace,
  onToggleAiDrawer,
  onOpenHandoff,
  onOpenSettings,
}) => {
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);

  return (
    <header className="bg-slate-950 text-slate-100 border-b border-slate-800 shrink-0 select-none z-40">
      {/* Row 1: Project Controls + Preview Controls + AI & Handoff */}
      <div className="min-h-11 px-2.5 sm:px-3 py-1 flex items-center justify-between gap-2 border-b border-slate-800/90 overflow-x-auto studio-scroll">
        {/* Left: Brand + Project Switcher + Save + Undo/Redo */}
        <div className="flex items-center gap-2 min-w-0">
          <button data-touch-target
            type="button"
            onClick={onOpenNewProjectHub}
            title="New Project Hub"
            className="flex items-center gap-2 pr-1.5 hover:opacity-90 shrink-0 cursor-pointer"
          >
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center font-display font-bold text-xs text-white shrink-0">
              F
            </div>
            <span className="font-display font-bold text-xs tracking-tight text-white hidden sm:inline">
              Forma
            </span>
          </button>

          <div className="relative min-w-0">
            <button data-touch-target
              type="button"
              onClick={() => setProjectMenuOpen((v) => !v)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs transition-colors max-w-[230px] cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="font-semibold text-white truncate">{project.metadata.name}</span>
              <span className="text-slate-400 text-[11px] hidden md:inline truncate">
                · {project.metadata.category.split('/')[0].trim()}
              </span>
              <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
            </button>

            {projectMenuOpen && (
              <div
                onMouseLeave={() => setProjectMenuOpen(false)}
                className="absolute left-0 mt-1.5 w-80 bg-white text-slate-900 rounded-xl shadow-2xl border border-slate-200 p-2 z-50"
              >
                <div className="flex items-center justify-between px-2 py-1.5 border-b border-slate-100 mb-1">
                  <span className="text-xs font-bold text-slate-900">Switch or Create Project</span>
                  <button data-touch-target
                    type="button"
                    onClick={() => {
                      setProjectMenuOpen(false);
                      onOpenNewProjectHub();
                    }}
                    className="px-2 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>New Project</span>
                  </button>
                </div>

                <div className="max-h-56 overflow-y-auto studio-scroll space-y-1">
                  {savedProjects.map((p) => (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-xs ${
                        p.id === project.metadata.id ? 'bg-blue-50 text-blue-900' : 'hover:bg-slate-50'
                      }`}
                    >
                      <button data-touch-target
                        type="button"
                        onClick={() => {
                          onLoadProject(p.id);
                          setProjectMenuOpen(false);
                        }}
                        className="flex-1 text-left min-w-0"
                      >
                        <div className="font-semibold truncate">{p.name}</div>
                        <div className="text-[11px] text-slate-500 tabular-nums truncate">
                          {p.category} · {p.pageCount} pages
                        </div>
                      </button>
                      {savedProjects.length > 1 && p.id !== project.metadata.id && (
                        <button data-touch-target
                          type="button"
                          onClick={() => onDeleteSavedProject(p.id)}
                          title="Delete saved project"
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button data-touch-target
            type="button"
            onClick={onOpenNewProjectHub}
            title="Create New Project"
            className="hidden lg:inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-800 bg-slate-900 hover:bg-slate-800 text-[11px] font-medium text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>New</span>
          </button>

          <button data-touch-target
            type="button"
            onClick={onSaveProject}
            title="Save project locally"
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              saveFlash ? 'bg-emerald-600 text-white' : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800'
            }`}
          >
            {saveFlash ? <Check className="w-3 h-3" /> : <Save className="w-3 h-3" />}
            <span>{saveFlash ? 'Saved' : 'Save'}</span>
          </button>

          <div className="flex items-center border-l border-slate-800 pl-2 gap-0.5 shrink-0">
            <button data-touch-target
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              title="Undo (Ctrl/Cmd+Z)"
              className="p-1.5 rounded hover:bg-slate-800 disabled:opacity-30 text-slate-300 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button data-touch-target
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              title="Redo (Ctrl/Cmd+Y)"
              className="p-1.5 rounded hover:bg-slate-800 disabled:opacity-30 text-slate-300 cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Center/Right: Preview Controls + AI + Handoff */}
        <div className="flex items-center gap-1.5 overflow-x-auto studio-scroll shrink-0">
          {/* Visual Look | Wireframe toggle */}
          <div className="flex items-center p-0.5 rounded-md bg-slate-900 border border-slate-800 shrink-0">
            <button data-touch-target
              type="button"
              onClick={() => onUpdateWorkspace({ canvasMode: 'design', previewMode: 'canvas' })}
              className={`px-2 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                workspace.previewMode === 'canvas' && workspace.canvasMode === 'design'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Visual Look
            </button>
            <button data-touch-target
              type="button"
              onClick={() => onUpdateWorkspace({ canvasMode: 'wireframe', previewMode: 'canvas' })}
              className={`px-2 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                workspace.previewMode === 'canvas' && workspace.canvasMode === 'wireframe'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Wireframe
            </button>
          </div>

          <button data-touch-target
            type="button"
            onClick={() =>
              onUpdateWorkspace({
                previewMode: workspace.previewMode === 'responsive' ? 'canvas' : 'responsive',
              })
            }
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
              workspace.previewMode === 'responsive'
                ? 'bg-blue-600 border-blue-500 text-white'
                : 'bg-slate-900 border-slate-800 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <MonitorSmartphone className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Responsive</span>
          </button>

          <button data-touch-target
            type="button"
            onClick={() =>
              onUpdateWorkspace({
                previewMode: workspace.previewMode === 'prototype' ? 'canvas' : 'prototype',
              })
            }
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
              workspace.previewMode === 'prototype'
                ? 'bg-emerald-600 border-emerald-500 text-white'
                : 'bg-slate-900 border-slate-800 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Play className="w-3.5 h-3.5" />
            <span>Prototype</span>
          </button>

          <button data-touch-target
            type="button"
            onClick={onToggleAiDrawer}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              aiDrawerOpen ? 'bg-indigo-600 text-white' : 'bg-indigo-500/20 text-indigo-200 hover:bg-indigo-500/35'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden md:inline">AI Copilot</span>
          </button>

          <button data-touch-target
            type="button"
            onClick={onOpenHandoff}
            className={`min-h-[36px] sm:min-h-0 px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              project.approval.status === 'approved'
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {project.approval.status === 'approved' ? 'Approved · Export' : 'Handoff'}
            </span>
          </button>

          {onOpenSettings && (
            <button data-touch-target
              type="button"
              onClick={onOpenSettings}
              title="Settings, Storage & Updates"
              className="min-h-[36px] sm:min-h-0 p-1.5 sm:px-2 sm:py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-slate-300" />
              <span className="hidden lg:inline text-[11px] font-medium">Settings</span>
            </button>
          )}
        </div>
      </div>

      {/* Row 2: Design Tools + View Controls + Workspace Controls */}
      <div className="h-9 bg-slate-900/95 px-3 flex items-center justify-between gap-3 overflow-x-auto studio-scroll">
        {/* Design Tools */}
        <div className="flex items-center gap-0.5 shrink-0">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mr-1.5 hidden xl:inline">
            Tools
          </span>
          {DESIGN_TOOLS.map((tool) => {
            const Icon = tool.icon;
            const active = workspace.activeTool === tool.id && workspace.previewMode === 'canvas';
            return (
              <button data-touch-target
                key={tool.id}
                type="button"
                onClick={() => onSelectTool(tool.id)}
                title={`${tool.label} (${tool.shortcut})`}
                className={`min-h-[44px] min-w-[44px] px-2 py-1 rounded text-[11px] font-medium flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                  active ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden 2xl:inline">{tool.label}</span>
              </button>
            );
          })}
        </div>

        {/* View Controls */}
        <div className="flex items-center gap-1 shrink-0">
          <div className="flex items-center border border-slate-800 rounded bg-slate-950/60">
            <button data-touch-target
              type="button"
              onClick={() =>
                onUpdateWorkspace({ zoom: Math.max(0.3, Number((workspace.zoom - 0.1).toFixed(2))) })
              }
              title="Zoom Out (Ctrl+-)"
              className="p-1 text-slate-300 hover:text-white cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button data-touch-target
              type="button"
              onClick={() => onUpdateWorkspace({ zoom: 1 })}
              title="Actual Size (100%)"
              className="px-1.5 text-[11px] font-mono tabular-nums text-slate-200 hover:text-blue-400 cursor-pointer"
            >
              {Math.round(workspace.zoom * 100)}%
            </button>
            <button data-touch-target
              type="button"
              onClick={() =>
                onUpdateWorkspace({ zoom: Math.min(1.6, Number((workspace.zoom + 0.1).toFixed(2))) })
              }
              title="Zoom In (Ctrl++)"
              className="p-1 text-slate-300 hover:text-white cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button data-touch-target
            type="button"
            onClick={onFitToScreen}
            title="Fit to Screen"
            className="px-2 py-1 rounded text-[11px] font-medium text-slate-300 hover:bg-slate-800 hover:text-white whitespace-nowrap cursor-pointer"
          >
            Fit
          </button>
          <button data-touch-target
            type="button"
            onClick={() => onUpdateWorkspace({ zoom: 1, panOffset: { x: 0, y: 0 } })}
            title="Actual Size (100%)"
            className="px-2 py-1 rounded text-[11px] font-mono font-medium text-slate-300 hover:bg-slate-800 hover:text-white whitespace-nowrap hidden sm:inline-block cursor-pointer"
          >
            100%
          </button>

          <div className="h-3.5 w-px bg-slate-800 mx-0.5" />

          <button data-touch-target
            type="button"
            onClick={() => onUpdateWorkspace({ showGrid: !workspace.showGrid })}
            title="Toggle Canvas Grid"
            className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer ${
              workspace.showGrid ? 'bg-slate-800 text-blue-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Grid3x3 className="w-3 h-3" />
            <span className="hidden md:inline">Grid</span>
          </button>

          <button data-touch-target
            type="button"
            onClick={() => onUpdateWorkspace({ showRulers: !workspace.showRulers })}
            title="Toggle Rulers"
            className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer ${
              workspace.showRulers ? 'bg-slate-800 text-blue-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Ruler className="w-3 h-3" />
            <span className="hidden lg:inline">Rulers</span>
          </button>

          <button data-touch-target
            type="button"
            onClick={() => onUpdateWorkspace({ showGuides: !workspace.showGuides })}
            title="Toggle Snap Guides"
            className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer ${
              workspace.showGuides ? 'bg-slate-800 text-blue-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span className="hidden lg:inline">Guides</span>
          </button>

          <button data-touch-target
            type="button"
            onClick={() =>
              onUpdateWorkspace({
                isFullscreenCanvas: !workspace.isFullscreenCanvas,
                leftOpen: workspace.isFullscreenCanvas ? true : false,
                rightOpen: workspace.isFullscreenCanvas ? true : false,
                bottomOpen: workspace.isFullscreenCanvas ? true : false,
              })
            }
            title={workspace.isFullscreenCanvas ? 'Exit Fullscreen Canvas' : 'Fullscreen Canvas'}
            className={`p-1 rounded cursor-pointer ${
              workspace.isFullscreenCanvas ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            {workspace.isFullscreenCanvas ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Workspace Controls */}
        <div className="flex items-center gap-1 shrink-0 border-l border-slate-800 pl-2">
          <button data-touch-target
            type="button"
            onClick={() => onUpdateWorkspace({ leftOpen: !workspace.leftOpen })}
            title={workspace.leftOpen ? 'Hide Left Panel' : 'Show Left Panel'}
            className={`min-h-[44px] min-w-[44px] px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer ${
              workspace.leftOpen ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <PanelLeft className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Left</span>
          </button>
          <button data-touch-target
            type="button"
            onClick={() => onUpdateWorkspace({ bottomOpen: !workspace.bottomOpen })}
            title={workspace.bottomOpen ? 'Hide Bottom Panel' : 'Show Bottom Panel'}
            className={`min-h-[44px] min-w-[44px] px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer ${
              workspace.bottomOpen ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <PanelBottom className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Bottom</span>
          </button>
          <button data-touch-target
            type="button"
            onClick={() => onUpdateWorkspace({ rightOpen: !workspace.rightOpen })}
            title={workspace.rightOpen ? 'Hide Right Inspector' : 'Show Right Inspector'}
            className={`min-h-[44px] min-w-[44px] px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer ${
              workspace.rightOpen ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <PanelRight className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Right</span>
          </button>
          <button data-touch-target
            type="button"
            onClick={onRestoreDefaultWorkspace}
            title="Restore Default Workspace"
            className="px-2 py-1 rounded text-[11px] font-medium text-slate-300 hover:bg-slate-800 hover:text-white flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span className="hidden 2xl:inline">Reset Layout</span>
          </button>
        </div>
      </div>
    </header>
  );
};
