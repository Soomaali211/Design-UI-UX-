import { useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  CheckCircle2,
  Code2,
  Eye,
  FolderOpen,
  History,
  Maximize2,
  Monitor,
  MousePointerClick,
  PanelBottom,
  PanelLeft,
  PanelRight,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  Smartphone,
  Tablet,
  Trash2,
  Undo2,
} from 'lucide-react';
import {
  BreakpointMode,
  CodeDiagnostic,
  CodeProjectConfig,
  CodeStudioMode,
  CodeStudioWorkspaceState,
  ProjectState,
  SavedProjectSummary,
} from '../../types/studio';
import { SomaliHelpText } from '../SomaliHelpText';

interface Props {
  project: ProjectState;
  codeProject: CodeProjectConfig;
  workspace: CodeStudioWorkspaceState;
  savedProjects: SavedProjectSummary[];
  canUndo: boolean;
  canRedo: boolean;
  saveFlash: boolean;
  building: boolean;
  buildTimeMs: number | null;
  allDiagnostics: CodeDiagnostic[];
  onUpdateWorkspace: (patch: Partial<CodeStudioWorkspaceState>) => void;
  onRebuild: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onSaveProject: () => void;
  onExportZip: () => void;
  onCreateBackup: () => void;
  onRestoreOriginal: () => void;
  onOpenNewProjectHub: () => void;
  onLoadProject: (id: string) => void;
  onDeleteSavedProject: (id: string) => void;
  onOpenHandoff: () => void;
  onOpenSettings?: () => void;
}

export function CodeTopToolbar({
  project,
  codeProject,
  workspace,
  savedProjects,
  canUndo,
  canRedo,
  saveFlash,
  building,
  buildTimeMs,
  allDiagnostics,
  onUpdateWorkspace,
  onRebuild,
  onUndo,
  onRedo,
  onSaveProject,
  onExportZip,
  onCreateBackup,
  onRestoreOriginal,
  onOpenNewProjectHub,
  onLoadProject,
  onDeleteSavedProject,
  onOpenHandoff,
  onOpenSettings,
}: Props) {
  const [projectsOpen, setProjectsOpen] = useState(false);

  const errorCount = allDiagnostics.filter((d) => d.severity === 'error').length;
  const warningCount = allDiagnostics.filter((d) => d.severity === 'warning').length;

  const modeTabs: { id: CodeStudioMode; label: string; icon: typeof Code2 }[] = [
    { id: 'design', label: 'Design Mode', icon: MousePointerClick },
    { id: 'code', label: 'Code Mode', icon: Code2 },
    { id: 'preview', label: 'Live Preview', icon: Eye },
  ];

  const viewports: { id: BreakpointMode; label: string; icon: typeof Monitor }[] = [
    { id: 'desktop', label: 'Desktop', icon: Monitor },
    { id: 'tablet', label: 'Tablet', icon: Tablet },
    { id: 'mobile', label: 'Mobile', icon: Smartphone },
  ];

  return (
    <header className="bg-slate-950 text-slate-100 border-b border-slate-800 shrink-0 select-none z-30">
      {/* Row 1: Brand, Project Switcher, Mode Switcher, Runtime Status, Save/Export */}
      <div className="min-h-11 px-2.5 sm:px-3 py-1 flex items-center justify-between gap-2 border-b border-slate-800/80 overflow-x-auto studio-scroll">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
            <Code2 className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-xs text-white truncate max-w-[190px]">
              {project.metadata.name}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {codeProject.analysis.frameworkLabel} · {codeProject.analysis.fileCount} files
            </div>
            <SomaliHelpText helpId="code_studio" className="text-slate-400 max-w-[220px] line-clamp-2" />
          </div>

          {/* Saved Projects Dropdown */}
          <div className="relative ml-1 shrink-0">
            <button
              type="button"
              onClick={() => setProjectsOpen((v) => !v)}
              className="px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-[11px] font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5 text-blue-400" />
              <span className="hidden sm:inline">Projects</span>
            </button>

            {projectsOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setProjectsOpen(false)} />
                <div className="absolute left-0 top-9 w-72 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-2 z-50">
                  <div className="flex items-center justify-between px-2 py-1.5 border-b border-slate-800 mb-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Saved Projects
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setProjectsOpen(false);
                        onOpenNewProjectHub();
                      }}
                      className="px-2 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>New / Import</span>
                    </button>
                  </div>
                  <div className="max-h-56 overflow-y-auto space-y-1">
                    {savedProjects.map((sp) => (
                      <div
                        key={sp.id}
                        className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-xs ${
                          sp.id === project.metadata.id
                            ? 'bg-blue-950/70 border border-blue-700/60 text-blue-100'
                            : 'hover:bg-slate-800 text-slate-200'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onLoadProject(sp.id);
                            setProjectsOpen(false);
                          }}
                          className="flex-1 text-left min-w-0 cursor-pointer"
                        >
                          <div className="font-semibold truncate">{sp.name}</div>
                          <div className="text-[10px] text-slate-400 truncate">{sp.category}</div>
                        </button>
                        {savedProjects.length > 1 && sp.id !== project.metadata.id && (
                          <button
                            type="button"
                            onClick={() => onDeleteSavedProject(sp.id)}
                            className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenNewProjectHub}
            className="hidden md:flex px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-[11px] font-medium text-slate-200 items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3 h-3 text-blue-400" />
            <span>Import Code</span>
          </button>
        </div>

        {/* Center: 3 Integrated Workspace Modes */}
        <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-0.5 shrink-0">
          {modeTabs.map((tab) => {
            const Icon = tab.icon;
            const active = workspace.mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onUpdateWorkspace({ mode: tab.id })}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right: History, Backup, Save, Export */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo source change"
            className="p-1.5 rounded-md text-slate-300 hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo source change"
            className="p-1.5 rounded-md text-slate-300 hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onCreateBackup}
            title="Create backup snapshot"
            className="hidden xl:flex px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-[11px] font-medium text-slate-200 items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-slate-400" />
            <span>Snapshot</span>
          </button>

          <button
            type="button"
            onClick={onRestoreOriginal}
            title="Restore original imported codebase"
            className="hidden xl:flex px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-[11px] font-medium text-amber-300 items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Restore Original</span>
          </button>

          <button
            type="button"
            onClick={onExportZip}
            title="Download modified project as ZIP"
            className="hidden sm:flex px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-[11px] font-medium text-slate-200 items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Archive className="w-3.5 h-3.5 text-emerald-400" />
            <span>ZIP</span>
          </button>

          <button
            type="button"
            onClick={onSaveProject}
            className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-[11px] font-semibold text-slate-100 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {saveFlash ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300">Saved</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5 text-slate-300" />
                <span className="hidden sm:inline">Save</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenHandoff}
            className="min-h-[36px] sm:min-h-0 px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Handoff
          </button>

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              title="Settings, Storage & Updates"
              className="min-h-[36px] sm:min-h-0 p-1.5 sm:px-2 sm:py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-slate-300" />
              <span className="hidden lg:inline text-[11px] font-medium">Settings</span>
            </button>
          )}
        </div>
      </div>

      {/* Row 2: Route Bar, Responsive Viewport Controls, Build Status, Panel Toggles */}
      <div className="min-h-9 px-3 py-1 flex items-center justify-between gap-2 overflow-x-auto bg-slate-900/90">
        <div className="flex items-center gap-2 shrink-0">
          {/* Active Route Selector */}
          <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-700/80 rounded-md px-2 h-7">
            <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
              Route
            </span>
            <select
              value={workspace.activeRoute}
              onChange={(e) => onUpdateWorkspace({ activeRoute: e.target.value })}
              className="bg-transparent text-xs font-mono text-slate-200 focus:outline-none cursor-pointer"
            >
              {codeProject.analysis.routes.map((r) => (
                <option key={r.path} value={r.path} className="bg-slate-900 text-white">
                  {r.path}
                </option>
              ))}
            </select>
          </div>

          {/* Device Viewports */}
          <div className="flex items-center gap-0.5 bg-slate-950 border border-slate-800 rounded-md p-0.5">
            {viewports.map((vp) => {
              const Icon = vp.icon;
              const active = workspace.viewport === vp.id;
              return (
                <button
                  key={vp.id}
                  type="button"
                  onClick={() => onUpdateWorkspace({ viewport: vp.id })}
                  title={`${vp.label} preview`}
                  className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                    active ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden lg:inline">{vp.label}</span>
                </button>
              );
            })}
          </div>

          {/* Portrait / Landscape */}
          <button
            type="button"
            onClick={() =>
              onUpdateWorkspace({
                orientation: workspace.orientation === 'landscape' ? 'portrait' : 'landscape',
              })
            }
            className="h-7 px-2 rounded-md border border-slate-700/80 bg-slate-950 text-[11px] font-medium text-slate-300 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            {workspace.orientation === 'landscape' ? 'Landscape' : 'Portrait'}
          </button>

          {/* Zoom Controls */}
          <select
            value={workspace.zoom}
            onChange={(e) => onUpdateWorkspace({ zoom: parseFloat(e.target.value) })}
            aria-label="Preview zoom"
            className="h-7 px-2 rounded-md border border-slate-700/80 bg-slate-950 text-[11px] font-mono text-slate-200 tabular-nums cursor-pointer"
          >
            <option value={0.5}>50%</option>
            <option value={0.75}>75%</option>
            <option value={1}>100%</option>
            <option value={1.25}>125%</option>
          </select>

          <button
            type="button"
            onClick={() => onUpdateWorkspace({ fullscreen: !workspace.fullscreen })}
            title="Toggle fullscreen preview"
            className={`h-7 px-2 rounded-md border border-slate-700/80 text-[11px] font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer ${
              workspace.fullscreen
                ? 'bg-blue-600 text-white border-blue-500'
                : 'bg-slate-950 text-slate-300 hover:text-white'
            }`}
          >
            <Maximize2 className="w-3 h-3" />
            <span className="hidden xl:inline">Fullscreen</span>
          </button>
        </div>

        {/* Right: Honest Runtime Diagnostic Status + Rebuild + Panel Toggles */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              onUpdateWorkspace({
                bottomOpen: true,
                bottomTab: errorCount > 0 ? 'diagnostics' : 'build',
              })
            }
            className={`h-7 px-2.5 rounded-md text-[11px] font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer border ${
              errorCount > 0
                ? 'bg-rose-950/80 border-rose-700 text-rose-200'
                : warningCount > 0
                ? 'bg-amber-950/70 border-amber-700 text-amber-200'
                : 'bg-emerald-950/70 border-emerald-700 text-emerald-200'
            }`}
          >
            {errorCount > 0 ? (
              <>
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                <span className="tabular-nums">
                  {errorCount} Error{errorCount > 1 ? 's' : ''}
                </span>
              </>
            ) : warningCount > 0 ? (
              <>
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                <span className="tabular-nums">
                  {warningCount} Warning{warningCount > 1 ? 's' : ''}
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span className="tabular-nums">
                  Runtime OK{buildTimeMs !== null ? ` · ${buildTimeMs}ms` : ''}
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onRebuild}
            disabled={building}
            title="Rebuild & Reload Runtime"
            className="h-7 px-2 rounded-md bg-slate-800 hover:bg-slate-700 text-[11px] font-medium text-slate-100 flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${building ? 'animate-spin' : ''}`} />
            <span className="hidden md:inline">{building ? 'Building...' : 'Rebuild'}</span>
          </button>

          <div className="w-px h-4 bg-slate-700" />

          <button
            type="button"
            onClick={() => onUpdateWorkspace({ leftOpen: !workspace.leftOpen })}
            title="Toggle File Explorer"
            className={`h-7 px-2 rounded-md cursor-pointer ${
              workspace.leftOpen ? 'bg-slate-800 text-blue-300' : 'text-slate-400 hover:bg-slate-800'
            }`}
          >
            <PanelLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onUpdateWorkspace({ bottomOpen: !workspace.bottomOpen })}
            title="Toggle Console & Build Output"
            className={`h-7 px-2 rounded-md cursor-pointer ${
              workspace.bottomOpen ? 'bg-slate-800 text-blue-300' : 'text-slate-400 hover:bg-slate-800'
            }`}
          >
            <PanelBottom className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onUpdateWorkspace({ rightOpen: !workspace.rightOpen })}
            title="Toggle Properties Inspector"
            className={`h-7 px-2 rounded-md cursor-pointer ${
              workspace.rightOpen ? 'bg-slate-800 text-blue-300' : 'text-slate-400 hover:bg-slate-800'
            }`}
          >
            <PanelRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
