import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  FolderOpen,
  Layers,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Undo2,
} from 'lucide-react';
import { ProjectState, SavedProjectSummary, StudioWorkspaceTab } from '../types/studio';
import { StarterProjectTemplate } from '../utils/defaults';

interface TopStudioBarProps {
  project: ProjectState;
  activeTab: StudioWorkspaceTab;
  onSelectTab: (tab: StudioWorkspaceTab) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  savedProjects: SavedProjectSummary[];
  onSaveProject: () => void;
  onLoadProject: (id: string) => void;
  onNewProject: (template?: StarterProjectTemplate) => void;
  onDeleteSavedProject: (id: string) => void;
  onToggleAiDrawer: () => void;
  aiDrawerOpen: boolean;
  saveFlash: boolean;
}

const STUDIO_TABS: { id: StudioWorkspaceTab; num: string; label: string }[] = [
  { id: 'create', num: '00', label: 'New Project' },
  { id: 'planner', num: '01', label: 'Plan' },
  { id: 'sitemap', num: '02', label: 'User Flow' },
  { id: 'wireframe', num: '03', label: 'Wireframes' },
  { id: 'design', num: '04', label: 'Canvas' },
  { id: 'responsive', num: '05', label: 'Responsive' },
  { id: 'prototype', num: '06', label: 'Prototype' },
  { id: 'handoff', num: '07', label: 'Handoff' },
];

const STARTER_OPTIONS: { id: StarterProjectTemplate; label: string }[] = [
  { id: 'saas_landing', label: 'SaaS App' },
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'storefront', label: 'Storefront' },
  { id: 'portfolio', label: 'Portfolio' },
  { id: 'blank', label: 'Blank' },
];

export const TopStudioBar: React.FC<TopStudioBarProps> = ({
  project,
  activeTab,
  onSelectTab,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  savedProjects,
  onSaveProject,
  onLoadProject,
  onNewProject,
  onDeleteSavedProject,
  onToggleAiDrawer,
  aiDrawerOpen,
  saveFlash,
}) => {
  const [projectsMenuOpen, setProjectsMenuOpen] = useState(false);
  const [newPickerOpen, setNewPickerOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!projectsMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setProjectsMenuOpen(false);
        setNewPickerOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProjectsMenuOpen(false);
        setNewPickerOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [projectsMenuOpen]);

  return (
    <header className="h-14 bg-slate-950 text-white border-b border-slate-800 px-3 lg:px-4 flex items-center justify-between gap-3 shrink-0 z-30 relative">
      {/* Left: Brand + Project Switcher */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-md bg-blue-600 flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4 text-white" />
          </div>
          <span className="font-display font-bold text-sm tracking-tight whitespace-nowrap">Forma Studio</span>
        </div>

        <div className="h-4 w-px bg-slate-800 hidden sm:block" />

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => {
              setProjectsMenuOpen((v) => !v);
              setNewPickerOpen(false);
            }}
            className="px-2.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 flex items-center gap-1.5 max-w-[170px]"
          >
            <FolderOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{project.metadata.name}</span>
          </button>

          {projectsMenuOpen && (
            <div className="absolute left-0 mt-1.5 w-72 bg-white text-slate-900 rounded-xl border border-slate-200 shadow-xl z-50 p-2 space-y-2">
              <div className="flex items-center justify-between px-2 py-1 border-b border-slate-100">
                <span className="text-xs font-semibold text-slate-700">Saved Projects</span>
                <button
                  type="button"
                  onClick={() => setNewPickerOpen((v) => !v)}
                  className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  New Project
                </button>
              </div>

              {newPickerOpen && (
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-700">Choose a starter template:</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {STARTER_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onNewProject(opt.id);
                          setNewPickerOpen(false);
                          setProjectsMenuOpen(false);
                        }}
                        className="px-2.5 py-1.5 rounded-md bg-white border border-slate-200 hover:border-blue-500 hover:bg-blue-50 text-xs font-medium text-slate-800 text-left transition-colors"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="max-h-56 overflow-y-auto space-y-1">
                {savedProjects.length === 0 ? (
                  <div className="px-2 py-3 text-xs text-slate-500 text-center">No saved projects yet.</div>
                ) : (
                  savedProjects.map((p) => (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs ${
                        p.id === project.metadata.id ? 'bg-blue-50 text-blue-700' : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onLoadProject(p.id);
                          setProjectsMenuOpen(false);
                        }}
                        className="flex-1 text-left min-w-0"
                      >
                        <div className="font-semibold truncate">{p.name}</div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {p.pageCount} pages · {p.approvalStatus === 'approved' ? 'Approved' : 'Draft'}
                        </div>
                      </button>
                      {savedProjects.length > 1 && p.id !== project.metadata.id && (
                        <button
                          type="button"
                          onClick={() => onDeleteSavedProject(p.id)}
                          title="Delete saved project"
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Center: Studio Workflow Stage Tabs */}
      <nav aria-label="Design Workflow Stages" className="hidden xl:flex items-center gap-1 overflow-x-auto studio-scroll">
        {STUDIO_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors ${
                active
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <span className={`font-mono text-[10px] tabular-nums ${active ? 'text-blue-100' : 'text-slate-500'}`}>
                {tab.num}
              </span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Right: Undo/Redo, Save, AI Assistant, Approval Gate Status */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="hidden sm:flex items-center bg-slate-900 border border-slate-800 rounded-md p-0.5">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl/Cmd+Z)"
            className="p-1.5 text-slate-300 hover:text-white disabled:opacity-30 disabled:pointer-events-none rounded"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl/Cmd+Shift+Z)"
            className="p-1.5 text-slate-300 hover:text-white disabled:opacity-30 disabled:pointer-events-none rounded"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onSaveProject}
          className="px-2.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
          title="Save project locally"
        >
          {saveFlash ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Save className="w-3.5 h-3.5 text-slate-400" />}
          <span className="hidden md:inline">{saveFlash ? 'Saved' : 'Save'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleAiDrawer}
          className={`px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors ${
            aiDrawerOpen ? 'bg-indigo-600 text-white' : 'bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">AI Assistant</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('handoff')}
          className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-colors ${
            project.approval.status === 'approved'
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
              : 'bg-white text-slate-950 hover:bg-slate-200'
          }`}
        >
          {project.approval.status === 'approved' ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Approved · Handoff</span>
            </>
          ) : (
            <>
              <RotateCcw className="w-3.5 h-3.5 hidden" />
              <span>Review &amp; Approve</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
};
