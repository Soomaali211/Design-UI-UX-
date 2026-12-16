import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  CopyPlus,
  Edit3,
  FileText,
  GitBranch,
  LayoutGrid,
  Link2,
  Maximize2,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  BottomWorkspaceTab,
  ProjectState,
  SitemapPage,
  WorkspaceState,
} from '../types/studio';
import { StudioAction } from '../utils/studioReducer';
import { PanelPresentation } from '../utils/workspaceLayout';
import { bindCancelablePointerSession } from '../utils/pointerSession';

interface BottomWorkspacePanelProps {
  presentation: PanelPresentation;
  project: ProjectState;
  activePage: SitemapPage;
  selectedIds: string[];
  workspace: WorkspaceState;
  dispatch: React.Dispatch<StudioAction>;
  onUpdateWorkspace: (patch: Partial<WorkspaceState>) => void;
}

const TEMPLATE_LABELS: Record<string, string> = {
  saas_landing: 'SaaS Landing',
  dashboard: 'Analytics Dashboard',
  storefront: 'Storefront',
  blank: 'Blank',
};

export const BottomWorkspacePanel: React.FC<BottomWorkspacePanelProps> = ({
  presentation,
  project,
  activePage,
  selectedIds,
  workspace,
  dispatch,
  onUpdateWorkspace,
}) => {
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [linkSourceId, setLinkSourceId] = useState<string | null>(null);

  const sortedPages = [...project.pages].sort((a, b) => a.order - b.order);
  const orderedWireframeElements = [...activePage.elements].sort((a, b) => a.zIndex - b.zIndex);

  const handleTabClick = (tab: BottomWorkspaceTab) => {
    if (workspace.bottomOpen && workspace.bottomTab === tab) {
      onUpdateWorkspace({ bottomOpen: false });
    } else {
      onUpdateWorkspace({ bottomOpen: true, bottomTab: tab, isFullscreenCanvas: false });
    }
  };

  const startResizeBottom = (e: React.PointerEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const orig = workspace.bottomHeight;
    const onMove = (ev: PointerEvent) => {
      const next = Math.max(132, Math.min(420, orig - (ev.clientY - startY)));
      onUpdateWorkspace({ bottomHeight: next });
    };
    bindCancelablePointerSession(window, onMove, () => onUpdateWorkspace({ bottomHeight: orig }));
  };

  const flowEdges: { from: SitemapPage; to: SitemapPage; kind: 'hierarchy' | 'flow' }[] = [];
  project.pages.forEach((p) => {
    if (p.parentId) {
      const parent = project.pages.find((x) => x.id === p.parentId);
      if (parent) flowEdges.push({ from: parent, to: p, kind: 'hierarchy' });
    }
    p.linksTo.forEach((tid) => {
      const target = project.pages.find((x) => x.id === tid);
      if (target) flowEdges.push({ from: p, to: target, kind: 'flow' });
    });
  });

  return (
    <div
      className={`bg-white border-t border-slate-200 shrink-0 z-40 ${
        presentation === 'sheet'
          ? 'fixed inset-x-0 bottom-0 shadow-2xl rounded-t-xl'
          : 'relative'
      }`}
      style={presentation === 'sheet' ? { maxHeight: '72dvh' } : undefined}
    >
      {/* Top Drag Resizer when open */}
      {workspace.bottomOpen && (
        <div
          onPointerDown={startResizeBottom}
          title="Drag to resize bottom workspace"
          role="separator"
          aria-orientation="horizontal"
          aria-label="Resize bottom workspace"
          className="h-11 cursor-row-resize hover:bg-blue-500/10 transition-colors bg-transparent flex items-center justify-center touch-none"
        >
          <div className="w-12 h-1.5 rounded-full bg-slate-300" />
        </div>
      )}

      {/* Dock Header Bar */}
      <div className="h-9 px-3 flex items-center justify-between gap-2 bg-slate-50 border-b border-slate-200/80">
        <div className="flex items-center gap-1 overflow-x-auto studio-scroll">
          <button data-touch-target
            type="button"
            onClick={() => handleTabClick('pages')}
            className={`min-h-[44px] px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
              workspace.bottomOpen && workspace.bottomTab === 'pages'
                ? 'bg-blue-600 text-white'
                : 'text-slate-700 hover:bg-slate-200/70'
            }`}
          >
            <FileText className="w-3 h-3" />
            <span>Pages ({project.pages.length})</span>
          </button>

          <button data-touch-target
            type="button"
            onClick={() => handleTabClick('wireframes')}
            className={`min-h-[44px] px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
              workspace.bottomOpen && workspace.bottomTab === 'wireframes'
                ? 'bg-blue-600 text-white'
                : 'text-slate-700 hover:bg-slate-200/70'
            }`}
          >
            <LayoutGrid className="w-3 h-3" />
            <span>Wireframes ({activePage.elements.length})</span>
          </button>

          <button data-touch-target
            type="button"
            onClick={() => handleTabClick('user_flow')}
            className={`min-h-[44px] px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
              workspace.bottomOpen && workspace.bottomTab === 'user_flow'
                ? 'bg-blue-600 text-white'
                : 'text-slate-700 hover:bg-slate-200/70'
            }`}
          >
            <GitBranch className="w-3 h-3" />
            <span>User Flow ({flowEdges.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button data-touch-target
            type="button"
            onClick={() => onUpdateWorkspace({ bottomFullscreen: workspace.bottomTab })}
            title={`Fullscreen ${workspace.bottomTab.replace('_', ' ')}`}
            className="min-h-[44px] min-w-[44px] px-2 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-700 flex items-center justify-center gap-1 cursor-pointer"
          >
            <Maximize2 className="w-3 h-3" />
            <span className="hidden sm:inline">Fullscreen</span>
          </button>

          <button data-touch-target
            type="button"
            onClick={() => onUpdateWorkspace({ bottomOpen: !workspace.bottomOpen })}
            className="min-h-[44px] min-w-[44px] px-2 py-0.5 rounded text-[11px] font-medium text-slate-600 hover:text-slate-900 flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
          >
            {workspace.bottomOpen ? (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Hide</span>
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Open</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Resizable Drawer Body */}
      {workspace.bottomOpen && (
        <div
          style={{
            height: presentation === 'sheet'
              ? Math.min(workspace.bottomHeight, Math.max(180, window.innerHeight * 0.58))
              : workspace.bottomHeight,
          }}
          className="overflow-y-auto studio-scroll p-3.5 bg-white"
        >
          {/* 1. PAGES TAB */}
          {workspace.bottomTab === 'pages' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-900">
                  Screens in {project.metadata.name}
                  <span className="ml-2 font-normal text-slate-500">Click any screen to open it in Canvas</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button data-touch-target
                    type="button"
                    onClick={() => dispatch({ type: 'ADD_PAGE', name: `Screen ${project.pages.length + 1}` })}
                    className="min-h-[44px] px-3 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Page</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                {sortedPages.map((pg, idx) => {
                  const isCurrent = pg.id === activePage.id;
                  return (
                    <div
                      key={pg.id}
                      role="group"
                      aria-label={`Page actions for ${pg.name}`}
                      className={`p-2.5 rounded-xl border transition-colors ${
                        isCurrent ? 'border-blue-600 bg-blue-50/70' : 'border-slate-200 bg-slate-50 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        {renamingId === pg.id ? (
                          <input
                            type="text"
                            autoFocus
                            value={renameDraft}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onBlur={() => {
                              if (renameDraft.trim()) {
                                dispatch({ type: 'UPDATE_PAGE', pageId: pg.id, patch: { name: renameDraft.trim() } });
                              }
                              setRenamingId(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                if (renameDraft.trim()) {
                                  dispatch({ type: 'UPDATE_PAGE', pageId: pg.id, patch: { name: renameDraft.trim() } });
                                }
                                setRenamingId(null);
                              }
                            }}
                            className="w-full min-h-[44px] px-1.5 py-0.5 text-xs border border-blue-500 rounded bg-white"
                          />
                        ) : (
                          <button data-touch-target
                            type="button"
                            aria-pressed={isCurrent}
                            onClick={() => {
                              dispatch({ type: 'SET_ACTIVE_PAGE', pageId: pg.id });
                              onUpdateWorkspace({ previewMode: 'canvas' });
                            }}
                            className="min-w-0 flex-1 text-left text-xs font-bold text-slate-900 truncate"
                          >
                            {pg.name}
                          </button>
                        )}

                        <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button data-touch-target
                            type="button"
                            disabled={idx === 0}
                            onClick={() => dispatch({ type: 'REORDER_PAGE_LIST', fromIndex: idx, toIndex: idx - 1 })}
                            title="Move left"
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-800 disabled:opacity-25"
                          >
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                          <button data-touch-target
                            type="button"
                            disabled={idx === sortedPages.length - 1}
                            onClick={() => dispatch({ type: 'REORDER_PAGE_LIST', fromIndex: idx, toIndex: idx + 1 })}
                            title="Move right"
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-800 disabled:opacity-25"
                          >
                            <ArrowRight className="w-3 h-3" />
                          </button>
                          <button data-touch-target
                            type="button"
                            onClick={() => {
                              setRenamingId(pg.id);
                              setRenameDraft(pg.name);
                            }}
                            title="Rename page"
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-800"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          <button data-touch-target
                            type="button"
                            onClick={() => dispatch({ type: 'DUPLICATE_PAGE', pageId: pg.id })}
                            title="Duplicate page"
                            className="p-0.5 text-slate-400 hover:text-slate-800"
                          >
                            <CopyPlus className="w-3 h-3" />
                          </button>
                          {project.pages.length > 1 && (
                            <button data-touch-target
                              type="button"
                              onClick={() => dispatch({ type: 'DELETE_PAGE', pageId: pg.id })}
                              title="Delete page"
                              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-red-600"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 mt-1 truncate tabular-nums">
                        {pg.slug} · {pg.elements.length} blocks · {TEMPLATE_LABELS[pg.wireframeTemplate] || 'Custom'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. WIREFRAMES TAB */}
          {workspace.bottomTab === 'wireframes' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-900">
                  Wireframes · {activePage.name}
                </div>
                <div className="flex items-center gap-2">
                  <button data-touch-target
                    type="button"
                    onClick={() =>
                      onUpdateWorkspace({
                        canvasMode: workspace.canvasMode === 'wireframe' ? 'design' : 'wireframe',
                        previewMode: 'canvas',
                      })
                    }
                    className={`min-h-[44px] px-3 py-1 rounded border text-[11px] font-semibold cursor-pointer ${
                      workspace.canvasMode === 'wireframe'
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {workspace.canvasMode === 'wireframe' ? 'Switch Canvas to Visual Look' : 'View Wireframe on Canvas'}
                  </button>
                  <button data-touch-target
                    type="button"
                    onClick={() => onUpdateWorkspace({ bottomFullscreen: 'wireframes' })}
                    className="min-h-[44px] px-3 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Maximize2 className="w-3 h-3" />
                    <span>Fullscreen Wireframes</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-4 grid grid-cols-2 gap-1.5 content-start">
                  {(
                    [
                      { id: 'saas_landing', label: 'SaaS Landing' },
                      { id: 'dashboard', label: 'Dashboard' },
                      { id: 'storefront', label: 'Storefront' },
                      { id: 'blank', label: 'Blank' },
                    ] as const
                  ).map((tpl) => (
                    <button data-touch-target
                      key={tpl.id}
                      type="button"
                      onClick={() =>
                        dispatch({ type: 'APPLY_WIREFRAME_TEMPLATE', pageId: activePage.id, templateId: tpl.id })
                      }
                      className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-medium text-left ${
                        activePage.wireframeTemplate === tpl.id
                          ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                          : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800'
                      }`}
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>

                <div className="md:col-span-8">
                  {orderedWireframeElements.length === 0 ? (
                    <div className="p-4 rounded-lg border border-dashed border-slate-300 text-xs text-slate-500 text-center">
                      No structural blocks yet. Pick a template or add components from the Left Panel.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {orderedWireframeElements.map((el, idx) => (
                        <div
                          key={el.id}
                          role="group"
                          aria-label={`Wireframe actions for ${el.name}`}
                          className={`px-2.5 py-1.5 rounded-lg border border-dashed flex items-center justify-between gap-2 ${
                            selectedIds.includes(el.id)
                              ? 'border-blue-600 bg-blue-50/70'
                              : 'border-slate-300 bg-slate-50 hover:bg-white'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <button data-touch-target
                              type="button"
                              aria-pressed={selectedIds.includes(el.id)}
                              onClick={() => dispatch({ type: 'SELECT_ELEMENTS', ids: [el.id] })}
                              className="w-full text-left text-xs font-semibold text-slate-900 truncate"
                            >
                              {idx + 1}. {el.name}
                            </button>
                            <div className="text-[10px] font-mono text-slate-500 tabular-nums">
                              {el.type} · {el.frame.width}×{el.frame.height}
                            </div>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button data-touch-target
                              type="button"
                              disabled={idx === 0}
                              onClick={(e) => {
                                e.stopPropagation();
                                dispatch({
                                  type: 'REORDER_PAGE_ELEMENTS',
                                  pageId: activePage.id,
                                  fromIndex: idx,
                                  toIndex: idx - 1,
                                });
                              }}
                              className="min-h-[44px] min-w-[44px] p-1 flex items-center justify-center text-slate-500 hover:text-slate-900 disabled:opacity-30"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button data-touch-target
                              type="button"
                              disabled={idx === orderedWireframeElements.length - 1}
                              onClick={(e) => {
                                e.stopPropagation();
                                dispatch({
                                  type: 'REORDER_PAGE_ELEMENTS',
                                  pageId: activePage.id,
                                  fromIndex: idx,
                                  toIndex: idx + 1,
                                });
                              }}
                              className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 3. USER FLOW TAB */}
          {workspace.bottomTab === 'user_flow' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-900">
                  User Flow &amp; Journey Connections
                  <span className="ml-2 font-normal text-slate-500">
                    {linkSourceId
                      ? 'Click a target screen to toggle flow link...'
                      : 'Click a screen to view in Canvas, or use Link Flow to connect screens.'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button data-touch-target
                    type="button"
                    onClick={() => setLinkSourceId((v) => (v ? null : activePage.id))}
                    className={`px-2.5 py-1 rounded border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                      linkSourceId
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Link2 className="w-3 h-3" />
                    <span>{linkSourceId ? 'Cancel Link' : 'Connect Screens'}</span>
                  </button>
                  <button data-touch-target
                    type="button"
                    onClick={() => onUpdateWorkspace({ bottomFullscreen: 'user_flow' })}
                    className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Maximize2 className="w-3 h-3" />
                    <span>Fullscreen Flow</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                {sortedPages.map((pg, idx) => {
                  const isCurrent = pg.id === activePage.id;
                  const isLinkSource = linkSourceId === pg.id;
                  const targets = pg.linksTo
                    .map((tid) => project.pages.find((x) => x.id === tid)?.name)
                    .filter(Boolean);
                  return (
                    <React.Fragment key={pg.id}>
                      {idx > 0 && <ArrowRight className="w-4 h-4 text-blue-500 shrink-0" />}
                      <button data-touch-target
                        type="button"
                        onClick={() => {
                          if (linkSourceId) {
                            if (linkSourceId !== pg.id) {
                              dispatch({ type: 'TOGGLE_PAGE_LINK', fromPageId: linkSourceId, toPageId: pg.id });
                            }
                            setLinkSourceId(null);
                          } else {
                            dispatch({ type: 'SET_ACTIVE_PAGE', pageId: pg.id });
                            onUpdateWorkspace({ previewMode: 'canvas' });
                          }
                        }}
                        className={`p-2.5 rounded-xl border text-left min-w-[164px] transition-colors cursor-pointer ${
                          isLinkSource
                            ? 'border-emerald-600 bg-emerald-50'
                            : isCurrent
                            ? 'border-blue-600 bg-white ring-2 ring-blue-600/20'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 truncate">{pg.name}</span>
                          <span className="text-[10px] font-mono text-slate-400 tabular-nums">{pg.elements.length} el</span>
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 mt-0.5">{pg.slug}</div>
                        <div className="text-[10px] text-blue-600 mt-1 truncate">
                          {targets.length > 0 ? `→ ${targets.join(', ')}` : 'Standalone / End'}
                        </div>
                      </button>
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
