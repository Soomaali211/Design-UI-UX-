import React, { useMemo, useState } from 'react';
import { SomaliHelpText } from './SomaliHelpText';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  GitBranch,
  Home,
  Info,
  LayoutGrid,
  Link2,
  Maximize2,
  Pencil,
  Plus,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { summarizePrototypeAction, TRIGGER_LABELS } from '../engine/PrototypeGraph';
import { BottomWorkspaceTab, ProjectState, SitemapPage, WorkspaceState } from '../types/studio';
import { validateProjectDesign } from '../utils/designValidator';
import { PanelPresentation } from '../utils/workspaceLayout';

export interface BottomWorkspacePanelProps {
  project: ProjectState;
  activePage: SitemapPage;
  workspace: WorkspaceState;
  presentation?: PanelPresentation;
  onUpdateWorkspace: (patch: Partial<WorkspaceState>) => void;
  onSelectPage: (pageId: string) => void;
  onSetHomePage: (pageId: string) => void;
  onAddPage: (name?: string, template?: string) => void;
  onRenamePage: (pageId: string, name: string) => void;
  onReorderPage: (fromIndex: number, toIndex: number) => void;
  onDuplicatePage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
  onApplyWireframeTemplate: (pageId: string, templateId: string) => void;
  onReorderElements: (pageId: string, fromIndex: number, toIndex: number) => void;
  onTogglePageLink: (fromPageId: string, toPageId: string) => void;
  onUpdateFlowEdgeLabel: (fromPageId: string, toPageId: string, label: string) => void;
  onSelectElement: (pageId: string, elementId: string) => void;
  onSelectConnection?: (pageId: string, elementId: string, connectionId: string) => void;
  onDeleteConnection?: (connectionId: string) => void;
}

type FullscreenCapableTab = 'pages' | 'wireframes' | 'user_flow';

function isFullscreenCapable(tab: BottomWorkspaceTab): tab is FullscreenCapableTab {
  return tab === 'pages' || tab === 'wireframes' || tab === 'user_flow';
}

const TEMPLATE_OPTIONS = [
  { id: 'saas_landing', label: 'SaaS Landing' },
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'admin_dashboard', label: 'Admin Panel' },
  { id: 'gis_map_ui', label: 'GIS Map UI' },
  { id: 'storefront', label: 'Storefront' },
  { id: 'blank', label: 'Blank' },
];

export const BottomWorkspacePanel: React.FC<BottomWorkspacePanelProps> = ({
  project,
  activePage,
  workspace,
  presentation = 'docked',
  onUpdateWorkspace,
  onSelectPage,
  onSetHomePage,
  onAddPage,
  onRenamePage,
  onReorderPage,
  onDuplicatePage,
  onDeletePage,
  onApplyWireframeTemplate,
  onReorderElements,
  onTogglePageLink,
  onUpdateFlowEdgeLabel,
  onSelectElement,
  onSelectConnection,
  onDeleteConnection,
}) => {
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [editingPageName, setEditingPageName] = useState('');
  const [connectFromId, setConnectFromId] = useState<string | null>(null);
  const [newPageName, setNewPageName] = useState('');

  const orderedPages = useMemo(
    () => [...project.pages].sort((a, b) => a.order - b.order),
    [project.pages]
  );

  const zOrderedElements = useMemo(
    () => [...activePage.elements].sort((a, b) => a.zIndex - b.zIndex),
    [activePage.elements]
  );

  const graphConnections = useMemo(
    () => project.prototypeConnections || [],
    [project.prototypeConnections]
  );

  const unmigratedLegacyElements = useMemo(() => {
    const graphSourceIds = new Set(
      graphConnections.filter((c) => c.sourcePageId === activePage.id).map((c) => c.sourceElementId)
    );
    return activePage.elements.filter(
      (el) => el.advanced.interactionAction !== 'none' && !graphSourceIds.has(el.id)
    );
  }, [activePage.elements, activePage.id, graphConnections]);

  const totalInteractionCount = graphConnections.length + unmigratedLegacyElements.length;

  const validationReport = useMemo(
    () => (workspace.bottomOpen && workspace.bottomTab === 'validation' ? validateProjectDesign(project) : null),
    [project, workspace.bottomOpen, workspace.bottomTab]
  );

  const isSheet = presentation === 'sheet';
  if (isSheet && !workspace.bottomOpen) return null;

  const tabs: { id: BottomWorkspaceTab; label: string; icon: React.ComponentType<{ className?: string }>; count?: number }[] = [
    { id: 'pages', label: 'Pages', icon: FileText, count: project.pages.length },
    { id: 'wireframes', label: 'Wireframes', icon: LayoutGrid, count: activePage.elements.length },
    { id: 'user_flow', label: 'Flow', icon: GitBranch },
    { id: 'interactions', label: 'Interactions', icon: Zap, count: totalInteractionCount },
    { id: 'validation', label: 'Validate', icon: CheckCircle2 },
  ];

  const handleClose = () => onUpdateWorkspace({ bottomOpen: false, bottomFullscreen: 'none' });

  const renderBody = () => {
    if (workspace.bottomTab === 'pages') {
      return (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={newPageName}
              onChange={(e) => setNewPageName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  onAddPage(newPageName.trim() || undefined);
                  setNewPageName('');
                }
              }}
              placeholder="New screen name..."
              className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 flex-1 min-w-[160px]"
            />
            <button
              data-touch-target
              type="button"
              onClick={() => {
                onAddPage(newPageName.trim() || undefined);
                setNewPageName('');
              }}
              className="h-9 px-3 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Page</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {orderedPages.map((pg, idx) => {
              const isActive = pg.id === activePage.id;
              const isEditing = editingPageId === pg.id;
              return (
                <div
                  key={pg.id}
                  className={`p-2.5 rounded-xl border transition-colors ${
                    isActive ? 'border-[#2563EB] bg-blue-50/50' : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  {isEditing ? (
                    <div className="flex items-center gap-1 mb-2">
                      <input
                        type="text"
                        autoFocus
                        value={editingPageName}
                        onChange={(e) => setEditingPageName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && editingPageName.trim()) {
                            onRenamePage(pg.id, editingPageName.trim());
                            setEditingPageId(null);
                          } else if (e.key === 'Escape') {
                            setEditingPageId(null);
                          }
                        }}
                        className="flex-1 min-w-0 px-2 py-1 text-xs border border-blue-500 rounded bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (editingPageName.trim()) onRenamePage(pg.id, editingPageName.trim());
                          setEditingPageId(null);
                        }}
                        className="px-2 py-1 text-[11px] font-semibold bg-blue-600 text-white rounded"
                      >
                        OK
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectPage(pg.id)}
                      className="w-full text-left mb-2 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-semibold text-slate-900 truncate">{pg.name}</span>
                        {pg.isHome && (
                          <span className="text-[10px] font-mono font-semibold text-blue-700 shrink-0 flex items-center gap-0.5">
                            <Home className="w-3 h-3" />
                            Home
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 tabular-nums mt-0.5 truncate">
                        {pg.slug} · {pg.elements.length} layers
                      </div>
                    </button>
                  )}

                  <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-slate-100">
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onReorderPage(idx, idx - 1)}
                        title="Move earlier"
                        aria-label={`Move ${pg.name} earlier`}
                        className="h-7 w-7 rounded hover:bg-slate-100 disabled:opacity-30 flex items-center justify-center text-slate-600 cursor-pointer"
                      >
                        <ArrowLeft className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === orderedPages.length - 1}
                        onClick={() => onReorderPage(idx, idx + 1)}
                        title="Move later"
                        aria-label={`Move ${pg.name} later`}
                        className="h-7 w-7 rounded hover:bg-slate-100 disabled:opacity-30 flex items-center justify-center text-slate-600 cursor-pointer"
                      >
                        <ArrowRight className="w-3 h-3" />
                      </button>
                      {!pg.isHome && (
                        <button
                          type="button"
                          onClick={() => onSetHomePage(pg.id)}
                          title="Set as Home screen"
                          aria-label={`Set ${pg.name} as Home screen`}
                          className="h-7 w-7 rounded hover:bg-blue-50 flex items-center justify-center text-slate-500 hover:text-blue-600 cursor-pointer"
                        >
                          <Home className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPageId(pg.id);
                          setEditingPageName(pg.name);
                        }}
                        title="Rename"
                        aria-label={`Rename ${pg.name}`}
                        className="h-7 w-7 rounded hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicatePage(pg.id)}
                        title="Duplicate"
                        aria-label={`Duplicate ${pg.name}`}
                        className="h-7 w-7 rounded hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      {orderedPages.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeletePage(pg.id)}
                          title="Delete page"
                          aria-label={`Delete ${pg.name}`}
                          className="h-7 w-7 rounded hover:bg-rose-50 flex items-center justify-center text-slate-500 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (workspace.bottomTab === 'wireframes') {
      return (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-600 mr-1">Apply template:</span>
            {TEMPLATE_OPTIONS.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onApplyWireframeTemplate(activePage.id, tpl.id)}
                className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-[11px] font-medium text-slate-700 cursor-pointer"
              >
                {tpl.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                onUpdateWorkspace({
                  canvasMode: workspace.canvasMode === 'wireframe' ? 'design' : 'wireframe',
                })
              }
              className="ml-auto px-2.5 py-1 rounded-md bg-slate-900 text-white text-[11px] font-semibold cursor-pointer"
            >
              {workspace.canvasMode === 'wireframe' ? 'Switch to Visual' : 'Switch to Wireframe'}
            </button>
          </div>

          {zOrderedElements.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              No blocks on &ldquo;{activePage.name}&rdquo; yet. Pick a template above or add a component.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
              {zOrderedElements.map((el, idx) => (
                <div
                  key={el.id}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => onSelectElement(activePage.id, el.id)}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-slate-800 truncate">{el.name}</div>
                    <div className="text-[10px] font-mono text-slate-500 tabular-nums">
                      {el.type} · z{el.zIndex}
                    </div>
                  </button>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onReorderElements(activePage.id, idx, idx - 1)}
                      title="Send backward"
                      aria-label={`Send ${el.name} backward`}
                      className="h-7 w-7 rounded hover:bg-slate-100 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === zOrderedElements.length - 1}
                      onClick={() => onReorderElements(activePage.id, idx, idx + 1)}
                      title="Bring forward"
                      aria-label={`Bring ${el.name} forward`}
                      className="h-7 w-7 rounded hover:bg-slate-100 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (workspace.bottomTab === 'user_flow') {
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">
              {connectFromId
                ? `Tap a destination screen to toggle link from "${project.pages.find((p) => p.id === connectFromId)?.name}"`
                : 'Connect screens and label user flow transitions.'}
            </span>
            {connectFromId && (
              <button
                type="button"
                onClick={() => setConnectFromId(null)}
                className="px-2 py-1 rounded bg-slate-200 text-slate-700 text-[11px] font-semibold"
              >
                Cancel Link
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {orderedPages.map((pg) => {
              const isSource = connectFromId === pg.id;
              return (
                <div
                  key={pg.id}
                  onClick={() => {
                    if (connectFromId && connectFromId !== pg.id) {
                      onTogglePageLink(connectFromId, pg.id);
                      setConnectFromId(null);
                    }
                  }}
                  className={`p-3 rounded-xl border bg-white space-y-2 ${
                    isSource
                      ? 'border-blue-600 ring-2 ring-blue-200'
                      : connectFromId
                      ? 'border-dashed border-blue-400 cursor-pointer hover:bg-blue-50/40'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectPage(pg.id);
                      }}
                      className="text-xs font-bold text-slate-900 truncate cursor-pointer"
                    >
                      {pg.name}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setConnectFromId(isSource ? null : pg.id);
                      }}
                      className={`px-2 py-1 rounded text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                        isSource ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      <Link2 className="w-3 h-3" />
                      <span>{isSource ? 'Linking...' : 'Connect'}</span>
                    </button>
                  </div>

                  {pg.linksTo.length === 0 ? (
                    <div className="text-[10px] text-slate-400">No outgoing flow links</div>
                  ) : (
                    <div className="space-y-1.5">
                      {pg.linksTo.map((targetId) => {
                        const target = project.pages.find((p) => p.id === targetId);
                        if (!target) return null;
                        const edge = pg.flowEdges?.find((e) => e.toPageId === targetId);
                        return (
                          <div key={targetId} className="flex items-center gap-1.5 text-[11px]">
                            <span className="text-slate-500 shrink-0">→ {target.name}</span>
                            <input
                              key={`${pg.id}-${targetId}-${edge?.label || ''}`}
                              type="text"
                              defaultValue={edge?.label || ''}
                              onClick={(e) => e.stopPropagation()}
                              onBlur={(e) => onUpdateFlowEdgeLabel(pg.id, targetId, e.target.value)}
                              placeholder="Label..."
                              className="flex-1 min-w-0 px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 text-[10px]"
                            />
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onTogglePageLink(pg.id, targetId);
                              }}
                              title="Remove link"
                              aria-label={`Remove link to ${target.name}`}
                              className="text-slate-400 hover:text-rose-600 p-0.5 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (workspace.bottomTab === 'interactions') {
      if (totalInteractionCount === 0) {
        return (
          <div className="py-6 text-center text-xs text-slate-500">
            No prototype interactions yet. Switch to Prototype mode or select an element to add an interaction.
          </div>
        );
      }
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {graphConnections.map((conn) => {
            const srcPage = project.pages.find((p) => p.id === conn.sourcePageId);
            const srcEl =
              conn.sourceElementId === conn.sourcePageId
                ? null
                : srcPage?.elements.find((e) => e.id === conn.sourceElementId) || null;
            const sourceLabel = srcEl ? srcEl.name : srcPage ? `${srcPage.name} (Screen)` : 'Unknown';
            const firstAction = conn.actions[0];
            const summary = firstAction ? summarizePrototypeAction(firstAction, project) : 'No action';
            const extraCount = conn.actions.length > 1 ? ` +${conn.actions.length - 1}` : '';
            return (
              <div
                key={conn.id}
                className="p-2.5 rounded-xl border border-slate-200 bg-white hover:border-blue-400 flex items-start justify-between gap-2"
              >
                <button
                  type="button"
                  onClick={() => {
                    if (onSelectConnection) {
                      onSelectConnection(conn.sourcePageId, conn.sourceElementId, conn.id);
                    } else if (srcEl) {
                      onSelectElement(conn.sourcePageId, srcEl.id);
                    } else if (srcPage) {
                      onSelectPage(srcPage.id);
                    }
                  }}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="text-xs font-semibold text-slate-900 truncate flex items-center gap-1.5">
                    <span className="truncate">{sourceLabel}</span>
                    {srcPage && srcPage.id !== activePage.id && (
                      <span className="text-[10px] font-normal text-slate-400 shrink-0">{srcPage.name}</span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5 truncate">
                    {TRIGGER_LABELS[conn.trigger]} →{' '}
                    <span className="font-mono text-blue-700">{summary}</span>
                    {extraCount && <span className="text-[10px] text-slate-400 font-mono">{extraCount}</span>}
                  </div>
                  <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                    {conn.transition.type.replace(/_/g, ' ')}
                    {conn.transition.type !== 'instant' ? ` · ${conn.transition.durationMs}ms` : ''}
                    {conn.enabled === false ? ' · disabled' : ''}
                  </div>
                </button>
                {onDeleteConnection && (
                  <button
                    type="button"
                    onClick={() => onDeleteConnection(conn.id)}
                    aria-label={`Delete interaction from ${sourceLabel}`}
                    className="h-7 w-7 rounded-md hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
          {unmigratedLegacyElements.map((el) => {
            const targetPage = el.advanced.targetPageId
              ? project.pages.find((p) => p.id === el.advanced.targetPageId)
              : undefined;
            return (
              <button
                key={`legacy-${el.id}`}
                type="button"
                onClick={() => onSelectElement(activePage.id, el.id)}
                className="p-2.5 rounded-xl border border-slate-200 bg-white hover:border-blue-400 text-left cursor-pointer"
              >
                <div className="text-xs font-semibold text-slate-900 truncate">{el.name}</div>
                <div className="text-[11px] text-slate-600 mt-0.5">
                  Tap → <span className="font-mono text-blue-700">{el.advanced.interactionAction}</span>
                  {targetPage ? ` (${targetPage.name})` : ''}
                </div>
                {el.advanced.transition && el.advanced.transition !== 'none' && (
                  <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                    Transition: {el.advanced.transition}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      );
    }

    // Validation Tab
    if (!validationReport) return null;
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
          <span className="font-semibold text-rose-700">{validationReport.errorCount} Errors</span>
          <span className="font-semibold text-amber-700">{validationReport.warningCount} Warnings</span>
          <span className="font-semibold text-slate-600">{validationReport.infoCount} Notes</span>
          <span className="text-slate-400 ml-auto">{validationReport.totalElements} total layers</span>
        </div>
        {validationReport.issues.length === 0 ? (
          <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>No validation issues detected across this project.</span>
          </div>
        ) : (
          <div className="space-y-1.5">
            {validationReport.issues.map((issue) => (
              <div
                key={issue.id}
                className="p-2.5 rounded-lg border border-slate-200 bg-white flex items-start justify-between gap-2.5"
              >
                <div className="flex items-start gap-2 min-w-0">
                  {issue.severity === 'error' ? (
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  ) : issue.severity === 'warning' ? (
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  ) : (
                    <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900">{issue.title}</div>
                    <div className="text-[11px] text-slate-600">{issue.description}</div>
                  </div>
                </div>
                {issue.pageId && (
                  <button
                    type="button"
                    onClick={() => {
                      if (issue.elementId) {
                        onSelectElement(issue.pageId!, issue.elementId);
                      } else {
                        onSelectPage(issue.pageId!);
                      }
                    }}
                    className="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 shrink-0 cursor-pointer"
                  >
                    Inspect
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const panelContent = (
    <div
      className={
        isSheet
          ? 'bg-slate-50 text-slate-900 rounded-t-2xl border-t border-slate-300 shadow-2xl flex flex-col max-h-[72dvh] safe-bottom-pad'
          : 'bg-slate-50 text-slate-900 border-t border-slate-200 flex flex-col shrink-0'
      }
      style={!isSheet && workspace.bottomOpen ? { height: workspace.bottomHeight } : undefined}
    >
      {isSheet && (
        <div className="pt-2 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-300" />
        </div>
      )}

      {/* Header Tab Strip */}
      <div className="min-h-[44px] px-2 sm:px-3 bg-white border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = workspace.bottomTab === t.id && (workspace.bottomOpen || isSheet);
            return (
              <button
                data-touch-target
                key={t.id}
                type="button"
                onClick={() => onUpdateWorkspace({ bottomTab: t.id, bottomOpen: true })}
                className={`min-h-[36px] px-2.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                {typeof t.count === 'number' && (
                  <span className={`text-[10px] font-mono tabular-nums ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isFullscreenCapable(workspace.bottomTab) && workspace.bottomOpen && (
            <button
              data-touch-target
              type="button"
              onClick={() => {
                const current = workspace.bottomTab;
                if (isFullscreenCapable(current)) {
                  onUpdateWorkspace({ bottomFullscreen: current, bottomOpen: false });
                }
              }}
              title="Expand Fullscreen"
              aria-label="Expand fullscreen"
              className="h-8 w-8 rounded-md hover:bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            data-touch-target
            type="button"
            onClick={() => (isSheet ? handleClose() : onUpdateWorkspace({ bottomOpen: !workspace.bottomOpen }))}
            title={workspace.bottomOpen ? 'Collapse dock' : 'Expand dock'}
            aria-label={workspace.bottomOpen ? 'Close bottom panel' : 'Open bottom panel'}
            className="h-8 w-8 rounded-md hover:bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer"
          >
            {isSheet ? (
              <X className="w-4 h-4" />
            ) : workspace.bottomOpen ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronUp className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      <div className="px-3 py-1.5 bg-white border-b border-slate-100 shrink-0"><SomaliHelpText helpId="workspace_bottom_panel" /></div>

      {/* Body */}
      {(workspace.bottomOpen || isSheet) && (
        <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-3">{renderBody()}</div>
      )}
    </div>
  );

  if (isSheet) {
    return (
      <div className="fixed inset-0 z-40 bg-slate-950/45 flex flex-col justify-end" onClick={handleClose}>
        <div onClick={(e) => e.stopPropagation()}>{panelContent}</div>
      </div>
    );
  }

  return panelContent;
};
