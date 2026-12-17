import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Check,
  Component as ComponentIcon,
  Layers,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  DesignLibrary,
  LibraryConflictResolution,
  ProjectState,
  ReusableComponent,
} from '../types/studio';
import {
  countComponentUsage,
  findMainComponentElement,
  getComponentDependencies,
  searchComponents,
} from '../engine/ComponentRegistry';
import {
  applyLibraryUpdates,
  computeLibraryDiff,
  disableLibraryInProject,
  enableLibraryInProject,
  insertLibraryComponentIntoProject,
  publishProjectAsLibrary,
  searchEnabledLibraryComponents,
} from '../engine/LibraryManager';
import { StudioAction } from '../utils/studioReducer';
import { SomaliHelpText } from './SomaliHelpText';

interface ComponentsLibraryViewProps {
  project: ProjectState;
  libraries: DesignLibrary[];
  onDispatch: React.Dispatch<StudioAction>;
  onSaveLibrary: (library: DesignLibrary) => Promise<void>;
  onDeleteLibrary: (libraryId: string) => Promise<void>;
  onSelectMainElement?: (pageId: string, elementId: string) => void;
  onAfterInsert?: () => void;
}

type SubTab = 'local' | 'libraries' | 'updates';

export const ComponentsLibraryView: React.FC<ComponentsLibraryViewProps> = ({
  project,
  libraries,
  onDispatch,
  onSaveLibrary,
  onDeleteLibrary,
  onSelectMainElement,
  onAfterInsert,
}) => {
  const [tab, setTab] = useState<SubTab>('local');
  const [query, setQuery] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [pubName, setPubName] = useState('');
  const [pubDesc, setPubDesc] = useState('');
  const [pubChangelog, setPubChangelog] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDeleteLibId, setConfirmDeleteLibId] = useState<string | null>(null);
  const [resolutions, setResolutions] = useState<Record<string, LibraryConflictResolution>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const enabledIds = project.enabledLibraryIds || [];
  const usageCounts = useMemo(() => countComponentUsage(project), [project]);
  const componentSets = project.componentSets || [];

  const existingPublished = useMemo(
    () => libraries.find((l) => l.sourceProjectId === project.metadata.id),
    [libraries, project.metadata.id]
  );

  const localResults = useMemo(
    () => searchComponents(project.reusableComponents, query),
    [project.reusableComponents, query]
  );

  const libraryHits = useMemo(
    () => searchEnabledLibraryComponents(libraries, enabledIds, query),
    [libraries, enabledIds, query]
  );

  const diffs = useMemo(() => {
    const linkedIds = new Set([...enabledIds, ...Object.keys(project.libraryLinks || {})]);
    return libraries
      .filter((lib) => linkedIds.has(lib.id))
      .map((lib) => computeLibraryDiff(project, lib));
  }, [libraries, enabledIds, project]);

  const pendingUpdateCount = useMemo(
    () => diffs.reduce((sum, d) => sum + d.components.filter((c) => c.status === 'modified' || c.status === 'conflict').length + d.updatedVariables, 0),
    [diffs]
  );

  const announce = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((cur) => (cur === msg ? null : cur)), 3200);
  };

  const handleDragStart = (e: React.DragEvent, comp: ReusableComponent) => {
    e.dataTransfer.setData('application/x-forma-component-id', comp.id);
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handlePublish = async () => {
    if (project.reusableComponents.length === 0 && (project.variables || []).length === 0) {
      announce('Create at least one component or variable before publishing.');
      return;
    }
    setBusy(true);
    try {
      const lib = publishProjectAsLibrary(
        project,
        {
          name: pubName.trim() || existingPublished?.name || `${project.metadata.name} Library`,
          description: pubDesc.trim() || existingPublished?.description || '',
          changelog: pubChangelog.trim(),
        },
        existingPublished
      );
      await onSaveLibrary(lib);
      setPublishing(false);
      setPubChangelog('');
      announce(`Published ${lib.name} v${lib.version}`);
    } finally {
      setBusy(false);
    }
  };

  const handleInsertFromLibrary = (library: DesignLibrary, libraryComponentId: string) => {
    const res = insertLibraryComponentIntoProject(project, library, libraryComponentId, {
      insertInstance: true,
      pageId: project.activePageId,
    });
    if (!res) return;
    onDispatch({
      type: 'REPLACE_PROJECT_WITH_HISTORY',
      project: res.project,
      selectedIds: res.insertedElementId ? [res.insertedElementId] : undefined,
    });
    onAfterInsert?.();
  };

  const handleApplyLibraryUpdate = (library: DesignLibrary) => {
    const res = applyLibraryUpdates(project, library, resolutions);
    onDispatch({ type: 'REPLACE_PROJECT_WITH_HISTORY', project: res.project });
    announce(
      res.skippedConflicts > 0
        ? `Updated ${res.updatedCount}, kept ${res.skippedConflicts} local.`
        : `Updated ${res.updatedCount} component${res.updatedCount === 1 ? '' : 's'} from ${library.name}.`
    );
  };

  return (
    <div className="flex flex-col h-full min-h-0 p-2.5 space-y-2.5">
      <SomaliHelpText helpId="components_panel" />
      {/* Sub-navigation */}
      <div className="flex items-center gap-0.5 p-0.5 rounded bg-slate-100 border border-slate-200">
        {(
          [
            { id: 'local', label: 'Local', count: project.reusableComponents.length },
            { id: 'libraries', label: 'Libraries', count: libraries.length },
            { id: 'updates', label: 'Updates', count: pendingUpdateCount > 0 ? pendingUpdateCount : null },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`flex-auto py-1 px-1.5 rounded text-[10px] font-medium whitespace-nowrap inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
              tab === item.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>{item.label}</span>
            {item.count !== null && (
              <span className={`tabular-nums text-[9px] ${tab === item.id ? 'text-slate-500' : 'text-slate-400'}`}>
                {item.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {notice && (
        <div role="status" className="px-2 py-1.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-medium">
          {notice}
        </div>
      )}

      {tab === 'local' && (
        <>
          <div className="relative">
            <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search components..."
              className="w-full pl-6 pr-2 py-1 text-[11px] border border-slate-200 rounded bg-slate-50 focus:bg-white"
            />
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto studio-scroll space-y-3">
            {componentSets.length > 0 && !query.trim() && (
              <div className="space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-purple-700">
                  Component Sets
                </div>
                {componentSets.map((set) => (
                  <div
                    key={set.id}
                    className="p-2 rounded border border-dashed border-purple-300 bg-purple-50/40 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 text-[11px] font-semibold text-purple-900 truncate">
                        <Layers className="w-3 h-3 shrink-0" />
                        <span className="truncate">{set.name}</span>
                      </div>
                      <div className="text-[10px] text-purple-700/80 tabular-nums">
                        {set.componentIds.length} variants · {set.variantPropertyNames.join(', ')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onDispatch({ type: 'INSERT_REUSABLE_COMPONENT', componentId: set.defaultComponentId });
                        onAfterInsert?.();
                      }}
                      className="px-2 py-1 rounded bg-purple-600 text-white text-[10px] font-medium whitespace-nowrap cursor-pointer"
                    >
                      Insert
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                Project Components
              </div>
              {localResults.length === 0 ? (
                <div className="p-4 rounded border border-dashed border-slate-200 text-center text-[11px] text-slate-500">
                  {project.reusableComponents.length === 0
                    ? 'Select any element on the canvas and click Create Component.'
                    : 'No matching components.'}
                </div>
              ) : (
                localResults.map((comp) => {
                  const uses = usageCounts[comp.id] || 0;
                  const deps = getComponentDependencies(project.reusableComponents, comp.id).length;
                  const mainRef = findMainComponentElement(project, comp.id);
                  return (
                    <div
                      key={comp.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, comp)}
                      className="p-2 rounded border border-slate-200 bg-white hover:border-purple-300 transition-colors flex items-center justify-between gap-1.5"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onDispatch({ type: 'INSERT_REUSABLE_COMPONENT', componentId: comp.id });
                          onAfterInsert?.();
                        }}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-900 truncate">
                          <ComponentIcon className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                          <span className="truncate">{comp.name}</span>
                        </div>
                        <div className="text-[10px] text-slate-500 tabular-nums mt-0.5 truncate">
                          {comp.category} · {uses} used
                          {comp.variants?.length ? ` · ${comp.variants.length + 1} vars` : ''}
                          {deps > 0 ? ` · ${deps} deps` : ''}
                          {comp.libraryId ? ' · Linked' : ''}
                        </div>
                      </button>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          title="Insert instance"
                          onClick={() => {
                            onDispatch({ type: 'INSERT_REUSABLE_COMPONENT', componentId: comp.id });
                            onAfterInsert?.();
                          }}
                          className="p-1 rounded text-purple-700 hover:bg-purple-50 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        {mainRef && onSelectMainElement && (
                          <button
                            type="button"
                            title="Go to main component"
                            onClick={() => onSelectMainElement(mainRef.pageId, mainRef.element.id)}
                            className="p-1 rounded text-slate-400 hover:text-slate-800 cursor-pointer"
                          >
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          title="Delete component"
                          onClick={() => onDispatch({ type: 'DELETE_REUSABLE_COMPONENT', componentId: comp.id })}
                          className="p-1 rounded text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {libraryHits.length > 0 && (
              <div className="space-y-1 pt-2 border-t border-slate-200">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  From Enabled Libraries
                </div>
                {libraryHits.map(({ library, component }) => (
                  <div
                    key={`${library.id}:${component.id}`}
                    className="p-2 rounded border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-slate-800 truncate">{component.name}</div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {library.name} · v{library.version}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleInsertFromLibrary(library, component.libraryComponentId || component.id)}
                      className="px-2 py-1 rounded border border-purple-200 bg-white text-purple-700 hover:bg-purple-50 text-[10px] font-medium whitespace-nowrap cursor-pointer"
                    >
                      Insert
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {tab === 'libraries' && (
        <div className="flex-1 min-h-0 overflow-y-auto studio-scroll space-y-2.5">
          <div className="p-2.5 rounded border border-slate-200 bg-slate-50 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-slate-900 truncate">
                  {existingPublished ? `${existingPublished.name} (v${existingPublished.version})` : 'Publish Local Library'}
                </div>
                <div className="text-[10px] text-slate-500 tabular-nums">
                  {project.reusableComponents.length} components · {(project.variables || []).length} variables
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPubName(existingPublished?.name || `${project.metadata.name} Library`);
                  setPubDesc(existingPublished?.description || '');
                  setPublishing((v) => !v);
                }}
                className="px-2 py-1 rounded bg-purple-600 hover:bg-purple-700 text-white text-[10px] font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-3 h-3" /> {existingPublished ? 'Publish Update' : 'Publish'}
              </button>
            </div>
            {publishing && (
              <div className="space-y-1.5 pt-1 border-t border-slate-200">
                <input
                  type="text"
                  aria-label="Library name"
                  value={pubName}
                  onChange={(e) => setPubName(e.target.value)}
                  placeholder="Library name"
                  className="w-full px-2 py-1 text-[11px] border border-slate-300 rounded bg-white"
                />
                <input
                  type="text"
                  aria-label="Library description"
                  value={pubDesc}
                  onChange={(e) => setPubDesc(e.target.value)}
                  placeholder="Short description"
                  className="w-full px-2 py-1 text-[11px] border border-slate-300 rounded bg-white"
                />
                {existingPublished && (
                  <input
                    type="text"
                    value={pubChangelog}
                    onChange={(e) => setPubChangelog(e.target.value)}
                    placeholder="What changed in this version?"
                    className="w-full px-2 py-1 text-[11px] border border-slate-300 rounded bg-white"
                  />
                )}
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPublishing(false)}
                    className="px-2 py-1 text-[11px] text-slate-600 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handlePublish}
                    className="px-2.5 py-1 rounded bg-purple-600 text-white text-[11px] font-medium disabled:opacity-50 cursor-pointer"
                  >
                    {existingPublished ? `Publish v${existingPublished.version + 1}` : 'Publish v1'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {libraries.length === 0 ? (
            <div className="p-4 rounded border border-dashed border-slate-200 text-center text-[11px] text-slate-500 space-y-1">
              <BookOpen className="w-5 h-5 mx-auto text-slate-300" />
              <div>No published libraries yet.</div>
              <div className="text-[10px]">
                Libraries are stored locally on this device for reuse across projects.
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {libraries.map((lib) => {
                const enabled = enabledIds.includes(lib.id);
                const confirming = confirmDeleteLibId === lib.id;
                return (
                  <div key={lib.id} className="p-2.5 rounded border border-slate-200 bg-white space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-slate-900 truncate">{lib.name}</div>
                        <div className="text-[10px] text-slate-500 tabular-nums">
                          v{lib.version} · {lib.components.length} comps · {lib.variables.length} vars
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const next = enabled
                            ? disableLibraryInProject(project, lib.id)
                            : enableLibraryInProject(project, lib.id);
                          onDispatch({ type: 'REPLACE_PROJECT_WITH_HISTORY', project: next });
                        }}
                        className={`px-2 py-0.5 rounded border text-[10px] font-medium whitespace-nowrap cursor-pointer ${
                          enabled
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {enabled ? 'Enabled' : 'Enable'}
                      </button>
                    </div>
                    {lib.description && (
                      <p className="text-[10px] text-slate-600 m-0 leading-snug">{lib.description}</p>
                    )}
                    {enabled && lib.components.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-100">
                        {lib.components.slice(0, 6).map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => handleInsertFromLibrary(lib, c.libraryComponentId || c.id)}
                            className="px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 hover:border-purple-300 text-[10px] text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-2.5 h-2.5 text-purple-600" />
                            <span className="truncate max-w-[110px]">{c.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-slate-100">
                      {confirming ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteLibId(null)}
                            className="text-[10px] text-slate-500 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteLibrary(lib.id);
                              setConfirmDeleteLibId(null);
                              announce(`Deleted ${lib.name}`);
                            }}
                            className="text-[10px] font-semibold text-rose-600 hover:underline cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteLibId(lib.id)}
                          className="text-[10px] text-slate-400 hover:text-rose-600 inline-flex items-center gap-0.5 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" /> Delete
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div className="text-[10px] text-slate-400 leading-snug">
            Stored locally on this device. Real-time multi-user sync is not enabled.
          </div>
        </div>
      )}

      {tab === 'updates' && (
        <div className="flex-1 min-h-0 overflow-y-auto studio-scroll space-y-2.5">
          {diffs.length === 0 ? (
            <div className="p-4 rounded border border-dashed border-slate-200 text-center text-[11px] text-slate-500">
              Enable or insert from a library to review version updates here.
            </div>
          ) : (
            diffs.map((diff) => {
              const lib = libraries.find((l) => l.id === diff.libraryId);
              if (!lib) return null;
              const actionable = diff.components.filter((c) => c.status !== 'added');
              return (
                <div key={diff.libraryId} className="p-2.5 rounded border border-slate-200 bg-white space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-slate-900 truncate">{diff.libraryName}</div>
                      <div className="text-[10px] text-slate-500 tabular-nums">
                        Linked v{diff.currentVersion} → v{diff.incomingVersion}
                      </div>
                    </div>
                    {diff.hasChanges ? (
                      <button
                        type="button"
                        onClick={() => handleApplyLibraryUpdate(lib)}
                        className="px-2 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" /> Apply
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 font-medium">
                        <Check className="w-3 h-3" /> Up to date
                      </span>
                    )}
                  </div>

                  {diff.missingDependencies.length > 0 && (
                    <div className="p-1.5 rounded bg-amber-50 border border-amber-200 text-[10px] text-amber-800 flex items-start gap-1.5">
                      <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                      <span>
                        {diff.missingDependencies.length} missing component{' '}
                        {diff.missingDependencies.length === 1 ? 'dependency' : 'dependencies'}.
                      </span>
                    </div>
                  )}

                  {actionable.map((item) => (
                    <div
                      key={item.libraryComponentId}
                      className="p-1.5 rounded border border-slate-100 bg-slate-50 space-y-1 text-[10px]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-medium text-slate-800 truncate">{item.name}</span>
                        <span
                          className={`uppercase font-semibold ${
                            item.status === 'conflict'
                              ? 'text-rose-600'
                              : item.status === 'modified'
                              ? 'text-blue-600'
                              : 'text-slate-500'
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <div className="text-slate-500">{item.summary}</div>
                      {item.status === 'conflict' && (
                        <div className="flex items-center gap-2 pt-0.5">
                          <label className="inline-flex items-center gap-1 cursor-pointer">
                            <input
                              type="radio"
                              name={`res_${item.libraryComponentId}`}
                              checked={(resolutions[item.libraryComponentId] || 'keep_local') === 'keep_local'}
                              onChange={() =>
                                setResolutions((r) => ({ ...r, [item.libraryComponentId]: 'keep_local' }))
                              }
                            />
                            Keep local
                          </label>
                          <label className="inline-flex items-center gap-1 cursor-pointer">
                            <input
                              type="radio"
                              name={`res_${item.libraryComponentId}`}
                              checked={resolutions[item.libraryComponentId] === 'accept_incoming'}
                              onChange={() =>
                                setResolutions((r) => ({ ...r, [item.libraryComponentId]: 'accept_incoming' }))
                              }
                            />
                            Accept incoming
                          </label>
                        </div>
                      )}
                    </div>
                  ))}
                  {diff.updatedVariables > 0 && (
                    <div className="text-[10px] text-blue-700 tabular-nums">
                      {diff.updatedVariables} linked variable{diff.updatedVariables === 1 ? '' : 's'} updated.
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
