import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { X } from 'lucide-react';
import { RELEASE_CONFIG } from './config/releaseConfig';
import { AiDesignAssistantDrawer } from './components/AiDesignAssistantDrawer';
import { ApprovalHandoffView } from './components/ApprovalHandoffView';
import { ExportDialogModal } from './components/ExportDialogModal';
import { NewProjectHubView } from './components/NewProjectHubView';
import { SettingsModal, SettingsModalTab } from './components/SettingsModal';
import { VisualCanvasEditor } from './components/VisualCanvasEditor';
import { importZipArchive } from './utils/codeProjectImporter';
import { createStarterGisConfig } from './utils/gisDefaults';
import { CodeStudioWorkspace } from './components/code/CodeStudioWorkspace';
import { GisCanvasWorkspace } from './components/gis/GisCanvasWorkspace';
import {
  AppSettingsConfig,
  ProjectState,
  SavedProjectSummary,
  UpdateStateSnapshot,
  WorkspaceState,
} from './types/studio';
import { CreateStarterOptions, createStarterProject } from './utils/defaults';
import {
  deleteProjectPersistent,
  duplicateProjectPersistent,
  getDefaultAppSettings,
  listProjectsPersistent,
  loadAppSettings,
  loadProjectPersistent,
  renameProjectPersistent,
  runStorageMigrationAudit,
  saveAppSettings,
  saveProjectPersistent,
} from './utils/projectStorage';
import {
  HistoryState,
  listSavedProjects,
  loadInitialProject,
  studioReducer,
} from './utils/studioReducer';
import {
  checkForUpdatesUnified,
  createInitialUpdateState,
  detectRuntimePlatform,
} from './utils/updateManager';
import {
  clearRecoveryCheckpoint,
  getPendingRecoveryCheckpoint,
  PendingRecovery,
  saveRecoveryCheckpoint,
} from './utils/recoveryStore';
import { getDefaultWorkspaceState, loadWorkspaceState, normalizeSelectionTarget, saveWorkspaceState } from './utils/workspaceState';
import { resolveAndroidBackAction } from './utils/androidBackAction';

export default function App() {
  const [history, dispatch] = useReducer(studioReducer, undefined, (): HistoryState => {
    const initial = loadInitialProject();
    return {
      past: [],
      present: initial,
      future: [],
      selectedIds: [],
      clipboard: [],
    };
  });

  // Canvas-First boot: open directly into the active workspace; Projects Hub stays one tap away.
  const [screen, setScreen] = useState<'new_project' | 'canvas'>('canvas');
  const [activeWorkspace, setActiveWorkspace] = useState<'canvas' | 'gis' | 'code'>(() =>
    history.present.gis && !history.present.codeProject
      ? 'gis'
      : history.present.codeProject && !history.present.gis
      ? 'code'
      : 'canvas'
  );
  const [workspace, setWorkspace] = useState<WorkspaceState>(() => loadWorkspaceState());
  const [savedProjects, setSavedProjects] = useState<SavedProjectSummary[]>(() => listSavedProjects());
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [handoffOpen, setHandoffOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsModalTab>('application');
  const [appSettings, setAppSettings] = useState<AppSettingsConfig>(() => getDefaultAppSettings());
  const [updateState, setUpdateState] = useState<UpdateStateSnapshot>(() =>
    createInitialUpdateState(RELEASE_CONFIG.version)
  );
  const [saveFlash, setSaveFlash] = useState(false);
  const [autosaveStatus, setAutosaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [saveError, setSaveError] = useState(false);
  const [pendingRecovery, setPendingRecovery] = useState<PendingRecovery | null>(null);
  const [migrationPendingCount, setMigrationPendingCount] = useState(0);
  const hydratedRef = useRef(false);
  const skipNextAutosaveRef = useRef(false);
  const dirtyRef = useRef(false);
  const pendingRecoveryRef = useRef<PendingRecovery | null>(null);
  pendingRecoveryRef.current = pendingRecovery;
  const exportOpenRef = useRef(exportOpen);
  exportOpenRef.current = exportOpen;
  const projectRef = useRef(history.present);
  projectRef.current = history.present;
  const saveFlashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checkpointTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const backContextRef = useRef({
    handoffOpen,
    settingsOpen,
    aiDrawerOpen,
    previewMode: workspace.previewMode,
    bottomFullscreen: workspace.bottomFullscreen,
    bottomOpen: workspace.bottomOpen,
    rightOpen: workspace.rightOpen,
    leftOpen: workspace.leftOpen,
    screen,
  });

  useEffect(
    () => () => {
      if (saveFlashTimerRef.current) clearTimeout(saveFlashTimerRef.current);
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
      if (checkpointTimerRef.current) clearTimeout(checkpointTimerRef.current);
    },
    []
  );

  const project = history.present;
  const activePage = project.pages.find((p) => p.id === project.activePageId) || project.pages[0];
  // Mixed legacy projects stay in Canvas so neither workspace hides the other payload.
  const isCodeProject = activeWorkspace === 'code' && Boolean(project.codeProject);
  const isGisProject = activeWorkspace === 'gis' && Boolean(project.gis);

  // Undo/redo, page changes, and deleting the active selection clear selectedIds.
  // Do not leave the Inspector pointing at a non-existent selected element.
  useEffect(() => {
    const selectionTarget = normalizeSelectionTarget(workspace.selectionTarget, history.selectedIds.length);
    if (selectionTarget !== workspace.selectionTarget) {
      setWorkspace((current) =>
        current.selectionTarget === workspace.selectionTarget
          ? { ...current, selectionTarget }
          : current
      );
    }
  }, [history.selectedIds.length, workspace.selectionTarget]);

  // Track Android soft keyboard height via visualViewport CSS variable.
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!vv) return;
    const updateOffset = () => {
      const offset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      document.documentElement.style.setProperty('--keyboard-offset', `${offset}px`);
    };
    updateOffset();
    vv.addEventListener('resize', updateOffset);
    vv.addEventListener('scroll', updateOffset);
    return () => {
      vv.removeEventListener('resize', updateOffset);
      vv.removeEventListener('scroll', updateOffset);
      document.documentElement.style.setProperty('--keyboard-offset', '0px');
    };
  }, []);

  // Keep latest navigation overlay state in a ref so the Android backButton listener mounts once.
  useEffect(() => {
    backContextRef.current = {
      handoffOpen,
      settingsOpen,
      aiDrawerOpen,
      previewMode: workspace.previewMode,
      bottomFullscreen: workspace.bottomFullscreen,
      bottomOpen: workspace.bottomOpen,
      rightOpen: workspace.rightOpen,
      leftOpen: workspace.leftOpen,
      screen,
    };
  }, [
    handoffOpen,
    settingsOpen,
    aiDrawerOpen,
    workspace.previewMode,
    workspace.bottomFullscreen,
    workspace.bottomOpen,
    workspace.rightOpen,
    workspace.leftOpen,
    screen,
  ]);

  // Handle the Android system Back button as a layered workspace navigation command.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let cancelled = false;
    let removeListener: (() => void) | undefined;

    void CapacitorApp.addListener('backButton', () => {
      if (exportOpenRef.current) {
        setExportOpen(false);
        return;
      }
      const action = resolveAndroidBackAction(backContextRef.current);

      switch (action) {
        case 'close_handoff':
          setHandoffOpen(false);
          break;
        case 'close_settings':
          setSettingsOpen(false);
          break;
        case 'close_ai_drawer':
          setAiDrawerOpen(false);
          break;
        case 'exit_preview':
          setWorkspace((current) => ({ ...current, previewMode: 'canvas', bottomFullscreen: 'none' }));
          break;
        case 'close_bottom_fullscreen':
          setWorkspace((current) => ({ ...current, bottomFullscreen: 'none' }));
          break;
        case 'close_bottom_panel':
          setWorkspace((current) => ({ ...current, bottomOpen: false, bottomFullscreen: 'none' }));
          break;
        case 'close_right_panel':
          setWorkspace((current) => ({ ...current, rightOpen: false }));
          break;
        case 'close_left_panel':
          setWorkspace((current) => ({ ...current, leftOpen: false }));
          break;
        case 'return_to_projects':
          setScreen('new_project');
          break;
        case 'exit_app':
          void CapacitorApp.exitApp();
          break;
      }
    }).then((listener) => {
      if (cancelled) {
        void listener.remove();
      } else {
        removeListener = () => { void listener.remove(); };
      }
    }).catch(() => {
      // Keep the workspace usable if the native Back listener is unavailable.
    });

    return () => {
      cancelled = true;
      removeListener?.();
    };
  }, []);

  const refreshMigrationCount = useCallback(async () => {
    try {
      const res = await runStorageMigrationAudit();
      setMigrationPendingCount(res.audit.needsReviewCount);
    } catch {
      // Keep previous count if storage scan is temporarily unavailable.
    }
  }, []);

  const refreshSavedProjects = useCallback(async () => {
    const list = await listProjectsPersistent();
    setSavedProjects(list);
  }, []);

  const refreshProjectsAndAudit = useCallback(async () => {
    await Promise.all([refreshSavedProjects(), refreshMigrationCount()]);
  }, [refreshSavedProjects, refreshMigrationCount]);

  // Hydrate persistent native/IndexedDB project catalog & app settings on startup
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [loadedSettings, persistentList] = await Promise.all([
        loadAppSettings(),
        listProjectsPersistent(),
      ]);
      if (cancelled) return;
      setAppSettings(loadedSettings);
      let resolvedProject = projectRef.current;
      if (persistentList.length > 0) {
        setSavedProjects(persistentList);
        const latestFull = await loadProjectPersistent(persistentList[0].id);
        if (!cancelled && latestFull) {
          resolvedProject = latestFull;
          skipNextAutosaveRef.current = true;
          dispatch({ type: 'LOAD_PROJECT', project: latestFull });
        }
      } else {
        try {
          await saveProjectPersistent(resolvedProject);
        } catch {
          // Keep the editor usable; the manual save action can report/retry later.
        }
        if (!cancelled) await refreshSavedProjects();
      }
      if (!cancelled) {
        const recovery = getPendingRecoveryCheckpoint(resolvedProject);
        if (recovery) {
          pendingRecoveryRef.current = recovery;
          setPendingRecovery(recovery);
        }
        setAutosaveStatus('saved');
        hydratedRef.current = true;
        void refreshMigrationCount();
      }

      if (loadedSettings.autoCheckUpdates) {
        const plat = detectRuntimePlatform();
        if (plat !== 'web') {
          const checked = await checkForUpdatesUnified(
            RELEASE_CONFIG.version,
            loadedSettings.githubOwner,
            loadedSettings.githubRepo,
            plat
          );
          if (!cancelled) setUpdateState(checked);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced autosave + crash-recovery checkpointing (avoids hammering storage during live drag/resize)
  const flushPendingSave = useCallback(() => {
    if (!hydratedRef.current || !dirtyRef.current) return;
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    if (checkpointTimerRef.current) {
      clearTimeout(checkpointTimerRef.current);
      checkpointTimerRef.current = null;
    }
    const snapshot = projectRef.current;
    saveRecoveryCheckpoint(snapshot);
    void saveProjectPersistent(snapshot)
      .then(() => {
        if (projectRef.current === snapshot) {
          dirtyRef.current = false;
          clearRecoveryCheckpoint();
          setAutosaveStatus('saved');
        }
        return refreshSavedProjects();
      })
      .catch(() => setSaveFlash(false));
  }, [refreshSavedProjects]);

  useEffect(() => {
    if (!hydratedRef.current) return;
    if (skipNextAutosaveRef.current) {
      skipNextAutosaveRef.current = false;
      return;
    }
    dirtyRef.current = true;
    setAutosaveStatus((prev) => (prev === 'saving' ? prev : 'saving'));

    if (checkpointTimerRef.current) clearTimeout(checkpointTimerRef.current);
    checkpointTimerRef.current = setTimeout(() => {
      if (!pendingRecoveryRef.current) {
        saveRecoveryCheckpoint(project);
      }
      checkpointTimerRef.current = null;
    }, 250);

    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      autosaveTimerRef.current = null;
      void saveProjectPersistent(project)
        .then(() => {
          if (projectRef.current === project) {
            dirtyRef.current = false;
            clearRecoveryCheckpoint();
            setAutosaveStatus('saved');
            setSaveError(false);
          }
          return refreshSavedProjects();
        })
        .catch(() => {
          setSaveFlash(false);
        });
    }, 450);
  }, [project, refreshSavedProjects]);

  useEffect(() => {
    const onHide = () => flushPendingSave();
    const onVis = () => {
      if (document.visibilityState === 'hidden') flushPendingSave();
    };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [flushPendingSave]);

  // Persist workspace panel state independently of project
  useEffect(() => {
    saveWorkspaceState(workspace);
  }, [workspace]);

  const handleOpenSettings = (tab: SettingsModalTab = 'application') => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  };

  const handleUpdateSettings = (next: AppSettingsConfig) => {
    setAppSettings(next);
    void saveAppSettings(next);
  };

  const handleUpdateWorkspace = (patch: Partial<WorkspaceState>) => {
    setWorkspace((prev) => ({ ...prev, ...patch }));
  };

  const handleRestoreDefaultWorkspace = () => {
    const width = typeof window !== 'undefined' ? window.innerWidth : 1280;
    setWorkspace(getDefaultWorkspaceState(width));
  };

  const handleManualSave = async () => {
    if (saveFlashTimerRef.current) {
      clearTimeout(saveFlashTimerRef.current);
      saveFlashTimerRef.current = null;
    }
    setSaveFlash(false);
    try {
      await saveProjectPersistent(project);
      dirtyRef.current = false;
      clearRecoveryCheckpoint();
      await refreshSavedProjects();
      setSaveError(false);
      setAutosaveStatus('saved');
      setSaveFlash(true);
      saveFlashTimerRef.current = setTimeout(() => {
        setSaveFlash(false);
        saveFlashTimerRef.current = null;
      }, 1600);
    } catch {
      // Never report success when every available storage backend failed.
      setSaveFlash(false);
      setSaveError(true);
    }
  };

  const handleCreateConfiguredProject = (options: CreateStarterOptions) => {
    const created = createStarterProject({
      ...options,
      projectNumber: options.projectNumber ?? savedProjects.length + 1,
    });
    void saveProjectPersistent(created)
      .then(() => refreshSavedProjects())
      .catch(() => setSaveFlash(false));
    dispatch({ type: 'LOAD_PROJECT', project: created });
    setActiveWorkspace('canvas');
    setWorkspace((prev) => ({
      ...prev,
      previewMode: 'canvas',
      canvasMode: 'design',
      bottomFullscreen: 'none',
      selectionTarget: 'canvas',
    }));
    setScreen('canvas');
  };

  const handleOpenExistingProject = (id: string) => {
    void loadProjectPersistent(id).then((loaded) => {
      if (loaded) {
        dispatch({ type: 'LOAD_PROJECT', project: loaded });
        setActiveWorkspace(
          loaded.gis && !loaded.codeProject ? 'gis' : loaded.codeProject && !loaded.gis ? 'code' : 'canvas'
        );
        setWorkspace((prev) => ({
          ...prev,
          previewMode: 'canvas',
          bottomFullscreen: 'none',
          selectionTarget: 'canvas',
        }));
        setScreen('canvas');
      }
    });
  };

  const handleImportCodeProject = async (file: File) => {
    const importedCode = await importZipArchive(file);
    const base = createStarterProject({
      template: 'blank',
      name: file.name.replace(/\.zip$/i, '') || 'Imported Code Project',
      description: 'Imported source project',
    });
    const created: ProjectState = {
      ...base,
      codeProject: importedCode,
      metadata: { ...base.metadata, category: 'Code Project' },
    };
    await saveProjectPersistent(created);
    dispatch({ type: 'LOAD_PROJECT', project: created });
    setActiveWorkspace('code');
    setWorkspace((prev) => ({
      ...prev,
      previewMode: 'canvas',
      bottomFullscreen: 'none',
      selectionTarget: 'canvas',
    }));
    await refreshProjectsAndAudit();
    setScreen('canvas');
  };

  const handleCreateGisWorkspace = async () => {
    const base = createStarterProject({
      template: 'gis_map_ui',
      name: 'GIS Workspace',
      description: 'Map-first geospatial workspace',
    });
    const gis = {
      ...createStarterGisConfig({ offlineSupport: false }),
      center: [0, 0] as [number, number],
      zoom: 2,
      layers: [],
      offlineSupport: false,
    };
    const created: ProjectState = {
      ...base,
      gis,
      metadata: { ...base.metadata, category: 'GIS Project' },
    };
    await saveProjectPersistent(created);
    dispatch({ type: 'LOAD_PROJECT', project: created });
    setActiveWorkspace('gis');
    await refreshProjectsAndAudit();
    setScreen('canvas');
  };

  const handleRenameSavedProject = async (id: string, nextName: string) => {
    const updated = await renameProjectPersistent(id, nextName);
    if (updated && updated.metadata.id === project.metadata.id) {
      dispatch({ type: 'UPDATE_METADATA', patch: { name: updated.metadata.name } });
    }
    await refreshSavedProjects();
  };

  const handleDuplicateSavedProject = async (id: string) => {
    await duplicateProjectPersistent(id);
    await refreshSavedProjects();
  };

  const handleDeleteSavedProject = async (id: string) => {
    await deleteProjectPersistent(id);
    await refreshProjectsAndAudit();
  };

  const handleImportCrossPlatformBundle = async (loaded: ProjectState) => {
    await saveProjectPersistent(loaded);
    dispatch({ type: 'LOAD_PROJECT', project: loaded });
    setActiveWorkspace(
      loaded.gis && !loaded.codeProject ? 'gis' : loaded.codeProject && !loaded.gis ? 'code' : 'canvas'
    );
    setWorkspace((prev) => ({
      ...prev,
      previewMode: 'canvas',
      bottomFullscreen: 'none',
      selectionTarget: 'canvas',
    }));
    await refreshProjectsAndAudit();
    setScreen('canvas');
  };

  return (
    <div className="app-viewport flex flex-col overflow-hidden bg-[#E5E7EB] text-slate-900">
      <main className="flex-1 min-h-0 overflow-hidden relative">
        {saveError && (
          <div
            role="alert"
            className="absolute top-3 left-3 right-3 z-[70] mx-auto max-w-xl rounded-lg border border-red-200 bg-white px-3 py-2 shadow-lg flex items-center justify-between gap-3"
          >
            <span className="text-xs font-medium text-red-700">
              Project could not be saved. Check device storage and try again.
            </span>
            <button
              type="button"
              onClick={() => void handleManualSave()}
              className="min-h-[44px] shrink-0 rounded-md bg-red-600 px-3 text-xs font-semibold text-white"
            >
              Retry
            </button>
          </div>
        )}
        {pendingRecovery && !saveError && (
          <div
            role="status"
            className="absolute top-12 left-3 right-3 z-[65] mx-auto max-w-xl rounded-lg border border-blue-200 bg-white px-3 py-2 shadow-lg flex items-center justify-between gap-2"
          >
            <span className="text-xs font-medium text-slate-800 truncate">
              Recovered unsaved changes for <strong>{pendingRecovery.projectName}</strong>.
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  dispatch({ type: 'LOAD_PROJECT', project: pendingRecovery.project });
                  clearRecoveryCheckpoint();
                  setPendingRecovery(null);
                }}
                className="min-h-[34px] px-2.5 rounded-md bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white cursor-pointer"
              >
                Restore
              </button>
              <button
                type="button"
                onClick={() => {
                  clearRecoveryCheckpoint();
                  setPendingRecovery(null);
                }}
                className="min-h-[34px] px-2 rounded-md text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
        {screen === 'new_project' ? (
          <NewProjectHubView
            activeProjectId={project.metadata.id}
            savedProjects={savedProjects}
            onCreateProject={handleCreateConfiguredProject}
            onOpenExistingProject={handleOpenExistingProject}
            onResumeCurrentCanvas={() => {
              setActiveWorkspace('canvas');
              setScreen('canvas');
            }}
            onDeleteSavedProject={(id) => void handleDeleteSavedProject(id)}
            onDuplicateSavedProject={(id) => void handleDuplicateSavedProject(id)}
            onOpenSettings={handleOpenSettings}
            onImportCrossPlatformBundle={handleImportCrossPlatformBundle}
            onImportCodeProject={handleImportCodeProject}
            onCreateGisWorkspace={() => {
              void handleCreateGisWorkspace().catch(() => setSaveError(true));
            }}
            migrationPendingCount={migrationPendingCount}
          />
        ) : isCodeProject ? (
          <CodeStudioWorkspace
            project={project}
            savedProjects={savedProjects}
            canUndo={history.past.length > 0}
            canRedo={history.future.length > 0}
            saveFlash={saveFlash}
            dispatch={dispatch}
            onSaveProject={handleManualSave}
            onOpenNewProjectHub={() => setScreen('new_project')}
            onLoadProject={handleOpenExistingProject}
            onDeleteSavedProject={(id) => void handleDeleteSavedProject(id)}
            onOpenHandoff={() => setHandoffOpen(true)}
            onOpenSettings={() => handleOpenSettings('application')}
          />
        ) : isGisProject ? (
          <GisCanvasWorkspace
            project={project}
            savedProjects={savedProjects}
            canUndo={history.past.length > 0}
            canRedo={history.future.length > 0}
            saveFlash={saveFlash}
            dispatch={dispatch}
            onSaveProject={handleManualSave}
            onOpenNewProjectHub={() => setScreen('new_project')}
            onLoadProject={handleOpenExistingProject}
            onDeleteSavedProject={(id) => void handleDeleteSavedProject(id)}
            onOpenHandoff={() => setHandoffOpen(true)}
            onOpenSettings={() => handleOpenSettings('application')}
          />
        ) : (
          <VisualCanvasEditor
            project={project}
            activePage={activePage}
            selectedIds={history.selectedIds}
            hasClipboard={history.clipboard.length > 0}
            workspace={workspace}
            savedProjects={savedProjects}
            canUndo={history.past.length > 0}
            canRedo={history.future.length > 0}
            saveFlash={saveFlash}
            autosaveStatus={autosaveStatus}
            aiDrawerOpen={aiDrawerOpen}
            dispatch={dispatch}
            onUpdateWorkspace={handleUpdateWorkspace}
            onRestoreDefaultWorkspace={handleRestoreDefaultWorkspace}
            onSaveProject={handleManualSave}
            onOpenExport={() => setExportOpen(true)}
            onOpenNewProjectHub={() => setScreen('new_project')}
            onLoadProject={handleOpenExistingProject}
            onDeleteSavedProject={(id) => void handleDeleteSavedProject(id)}
            onToggleAiDrawer={() => setAiDrawerOpen((v) => !v)}
            onOpenHandoff={() => setHandoffOpen(true)}
            onOpenSettings={() => handleOpenSettings('application')}
          />
        )}

        {/* Validate & Code Handoff Overlay Modal */}
        {handoffOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Validate and Development Handoff"
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex flex-col"
          >
            <div className="min-h-[48px] px-4 bg-[#181A1F] text-white border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
              <span className="font-display font-bold text-sm truncate">
                Validate &amp; Development Handoff · {project.metadata.name}
              </span>
              <button
                data-touch-target
                type="button"
                onClick={() => setHandoffOpen(false)}
                className="min-h-[36px] px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                <span>Return to Canvas</span>
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden bg-[#F1F3F5]">
              <ApprovalHandoffView
                project={project}
                onUpdateApproval={(patch) => dispatch({ type: 'UPDATE_APPROVAL', patch })}
                onImportProjectJson={(loaded) => {
                  void handleImportCrossPlatformBundle(loaded);
                  setHandoffOpen(false);
                }}
                onInspectOnCanvas={(pageId, elementId) => {
                  dispatch({ type: 'SET_ACTIVE_PAGE', pageId });
                  if (elementId) {
                    dispatch({ type: 'SELECT_ELEMENTS', ids: [elementId] });
                  } else {
                    dispatch({ type: 'CLEAR_SELECTION' });
                  }
                  setHandoffOpen(false);
                }}
                onOpenExportModal={() => setExportOpen(true)}
              />
            </div>
          </div>
        )}

        {!isCodeProject && !isGisProject && (
          <AiDesignAssistantDrawer
            open={aiDrawerOpen}
            onClose={() => setAiDrawerOpen(false)}
            project={project}
            activePage={activePage}
            selectedIds={history.selectedIds}
            onApplyOperations={(ops) => dispatch({ type: 'APPLY_AI_OPERATIONS', operations: ops })}
          />
        )}

        <SettingsModal
          open={settingsOpen}
          initialTab={settingsTab}
          activeProjectId={project.metadata.id}
          savedProjects={savedProjects}
          settings={appSettings}
          updateState={updateState}
          onUpdateSettings={handleUpdateSettings}
          onUpdateStateChange={setUpdateState}
          onOpenProject={handleOpenExistingProject}
          onRenameProject={handleRenameSavedProject}
          onDuplicateProject={handleDuplicateSavedProject}
          onDeleteProject={handleDeleteSavedProject}
          onImportProjectState={handleImportCrossPlatformBundle}
          onRefreshProjects={refreshProjectsAndAudit}
          onClose={() => setSettingsOpen(false)}
        />

        <ExportDialogModal
          open={exportOpen}
          project={project}
          activePage={activePage}
          selectedElements={activePage.elements.filter((el) => history.selectedIds.includes(el.id))}
          artboardWidth={(project.metadata.orientation || 'landscape') === 'portrait' ? 480 : 1120}
          artboardHeight={Math.max(
            (project.metadata.orientation || 'landscape') === 'portrait' ? 860 : 920,
            activePage.elements.reduce((max, el) => Math.max(max, el.frame.y + el.frame.height + 120), 820)
          )}
          onClose={() => setExportOpen(false)}
        />
      </main>
    </div>
  );
}

