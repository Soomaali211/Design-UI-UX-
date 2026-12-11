import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Code2, Eye, FolderTree, SlidersHorizontal, Terminal } from 'lucide-react';
import {
  CodeDiagnostic,
  CodeFileEntry,
  CodeStudioWorkspaceState,
  InspectedElementInfo,
  ProjectState,
  SavedProjectSummary,
} from '../../types/studio';
import { analyzeCodeProject } from '../../utils/codeAnalyzer';
import { runClientBrowserBundler } from '../../utils/clientCodeBundler';
import { exportCrossPlatformProjectZip, triggerFileDownload } from '../../utils/projectStorage';
import { StudioAction } from '../../utils/studioReducer';
import { detectRuntimePlatform } from '../../utils/updateManager';
import { CodeBottomPanel, RuntimeConsoleEntry, SnapshotCapture } from './CodeBottomPanel';
import { CodeCenterStage } from './CodeCenterStage';
import { CodeLeftPanel } from './CodeLeftPanel';
import { CodePropertiesInspector } from './CodePropertiesInspector';
import { CodeTopToolbar } from './CodeTopToolbar';

interface Props {
  project: ProjectState;
  savedProjects: SavedProjectSummary[];
  canUndo: boolean;
  canRedo: boolean;
  saveFlash: boolean;
  dispatch: React.Dispatch<StudioAction>;
  onSaveProject: () => void;
  onOpenNewProjectHub: () => void;
  onLoadProject: (id: string) => void;
  onDeleteSavedProject: (id: string) => void;
  onOpenHandoff: () => void;
  onOpenSettings?: () => void;
}

const CODE_WS_PREFIX = 'forma_code_workspace_v1_';

function getDefaultCodeWorkspace(
  entryFile: string | null,
  routes: { path: string }[],
  mobile = false
): CodeStudioWorkspaceState {
  return {
    leftOpen: !mobile,
    leftWidth: 260,
    leftSection: 'files',
    rightOpen: !mobile,
    rightWidth: 310,
    bottomOpen: !mobile,
    bottomHeight: 205,
    bottomTab: 'build',
    mode: 'design',
    viewport: mobile ? 'mobile' : 'desktop',
    orientation: mobile ? 'portrait' : 'landscape',
    zoom: mobile ? 0.9 : 0.85,
    fullscreen: false,
    activeFilePath: entryFile,
    openTabs: entryFile ? [entryFile] : [],
    targetLine: null,
    activeRoute: routes[0]?.path || '/',
  };
}

type MobileDockTab = 'files' | 'code' | 'canvas' | 'inspector' | 'console';

export function CodeStudioWorkspace({
  project,
  savedProjects,
  canUndo,
  canRedo,
  saveFlash,
  dispatch,
  onSaveProject,
  onOpenNewProjectHub,
  onLoadProject,
  onDeleteSavedProject,
  onOpenHandoff,
  onOpenSettings,
}: Props) {
  const codeProject = project.codeProject!;
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const platformKind = useMemo(() => detectRuntimePlatform(), []);

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [mobileDock, setMobileDock] = useState<MobileDockTab>('canvas');

  const [workspace, setWorkspace] = useState<CodeStudioWorkspaceState>(() => {
    const mobileInit = typeof window !== 'undefined' ? window.innerWidth < 768 : false;
    try {
      const raw = localStorage.getItem(CODE_WS_PREFIX + project.metadata.id);
      if (raw) {
        return {
          ...getDefaultCodeWorkspace(
            codeProject.analysis.entryFile,
            codeProject.analysis.routes,
            mobileInit
          ),
          ...JSON.parse(raw),
          ...(mobileInit ? { leftOpen: false, rightOpen: false, bottomOpen: false } : {}),
        };
      }
    } catch {
      // Fallback
    }
    return getDefaultCodeWorkspace(
      codeProject.analysis.entryFile,
      codeProject.analysis.routes,
      mobileInit
    );
  });

  const [bundleHtml, setBundleHtml] = useState('');
  const [building, setBuilding] = useState(false);
  const [buildTimeMs, setBuildTimeMs] = useState<number | null>(null);
  const [buildLogs, setBuildLogs] = useState<string[]>([]);
  const [buildDiagnostics, setBuildDiagnostics] = useState<CodeDiagnostic[]>([]);
  const [runtimeDiagnostics, setRuntimeDiagnostics] = useState<CodeDiagnostic[]>([]);
  const [resolvedPackages, setResolvedPackages] = useState<string[]>([]);
  const [hasSourceMap, setHasSourceMap] = useState(true);
  const [consoleEntries, setConsoleEntries] = useState<RuntimeConsoleEntry[]>([]);
  const [selectedElement, setSelectedElement] = useState<InspectedElementInfo | null>(null);
  const [baselineSnapshot, setBaselineSnapshot] = useState<SnapshotCapture | null>(null);
  const [latestSnapshot, setLatestSnapshot] = useState<SnapshotCapture | null>(null);
  const [pendingSnapshotKind, setPendingSnapshotKind] = useState<'baseline' | 'compare'>('compare');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    const onResize = () => {
      const nextMobile = window.innerWidth < 768;
      setIsMobile(nextMobile);
      if (nextMobile) {
        setWorkspace((prev) => ({
          ...prev,
          leftOpen: false,
          rightOpen: false,
          bottomOpen: false,
        }));
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2400);
  }, []);

  const handleUpdateWorkspace = useCallback((patch: Partial<CodeStudioWorkspaceState>) => {
    setWorkspace((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleMobileDockSelect = useCallback((tab: MobileDockTab) => {
    setMobileDock(tab);
    setWorkspace((prev) => {
      if (tab === 'files') {
        return { ...prev, leftOpen: true, rightOpen: false, bottomOpen: false };
      }
      if (tab === 'code') {
        return { ...prev, mode: 'code', leftOpen: false, rightOpen: false, bottomOpen: false };
      }
      if (tab === 'inspector') {
        return { ...prev, rightOpen: true, leftOpen: false, bottomOpen: false };
      }
      if (tab === 'console') {
        return { ...prev, bottomOpen: true, leftOpen: false, rightOpen: false };
      }
      return { ...prev, mode: 'design', leftOpen: false, rightOpen: false, bottomOpen: false };
    });
  }, []);

  // Persist workspace layout per project
  useEffect(() => {
    try {
      localStorage.setItem(CODE_WS_PREFIX + project.metadata.id, JSON.stringify(workspace));
    } catch {
      // Ignore
    }
  }, [project.metadata.id, workspace]);

  // Reset workspace when switching projects
  useEffect(() => {
    setSelectedElement(null);
    setConsoleEntries([]);
    setRuntimeDiagnostics([]);
    setBaselineSnapshot(null);
    setLatestSnapshot(null);
    try {
      const raw = localStorage.getItem(CODE_WS_PREFIX + project.metadata.id);
      if (raw) {
        setWorkspace({
          ...getDefaultCodeWorkspace(
            codeProject.analysis.entryFile,
            codeProject.analysis.routes,
            isMobile
          ),
          ...JSON.parse(raw),
          ...(isMobile ? { leftOpen: false, rightOpen: false, bottomOpen: false } : {}),
        });
        return;
      }
    } catch {
      // Fallback
    }
    setWorkspace(
      getDefaultCodeWorkspace(
        codeProject.analysis.entryFile,
        codeProject.analysis.routes,
        isMobile
      )
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.metadata.id]);

  // Execute across Windows Electron offline IPC, Android offline browser bundler, or Web server bundler
  const runBundle = useCallback(async () => {
    setBuilding(true);
    setRuntimeDiagnostics([]);

    const applyOutput = (data: {
      html?: string;
      buildTimeMs?: number;
      logs?: string[];
      resolvedPackages?: string[];
      hasSourceMap?: boolean;
      diagnostics?: Omit<CodeDiagnostic, 'id'>[];
    }) => {
      setBuildTimeMs(typeof data.buildTimeMs === 'number' ? data.buildTimeMs : null);
      setBuildLogs(Array.isArray(data.logs) ? data.logs : []);
      setResolvedPackages(Array.isArray(data.resolvedPackages) ? data.resolvedPackages : []);
      setHasSourceMap(Boolean(data.hasSourceMap));
      const diags: CodeDiagnostic[] = Array.isArray(data.diagnostics)
        ? data.diagnostics.map((d, idx) => ({
            ...d,
            id: `bld_${idx}_${Date.now()}`,
          }))
        : [];
      setBuildDiagnostics(diags);
      setBundleHtml(typeof data.html === 'string' ? data.html : '');
    };

    try {
      // 1. Windows Desktop (Electron): real offline esbuild bundler via preload IPC
      if (typeof window !== 'undefined' && window.formaDesktop) {
        const res = await window.formaDesktop.bundleCode({
          files: codeProject.files,
          activeRoute: workspace.activeRoute,
          envVars: codeProject.envVars,
        });
        applyOutput(res);
        return;
      }

      // 2. Android Capacitor (offline mobile sandbox)
      if (platformKind === 'android') {
        const clientRes = runClientBrowserBundler(
          codeProject.files,
          codeProject.analysis,
          workspace.activeRoute,
          'android'
        );
        applyOutput(clientRes);
        return;
      }

      // 3. Web Studio backend bundler with local fallback
      try {
        const res = await fetch('/api/code/bundle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            files: codeProject.files,
            activeRoute: workspace.activeRoute,
            envVars: codeProject.envVars,
          }),
        });
        if (!res.ok) throw new Error(`Runtime server HTTP ${res.status}`);
        const data = await res.json();
        applyOutput(data);
      } catch {
        const fallbackRes = runClientBrowserBundler(
          codeProject.files,
          codeProject.analysis,
          workspace.activeRoute,
          'web'
        );
        applyOutput(fallbackRes);
      }
    } catch (err) {
      setBuildDiagnostics([
        {
          id: `bld_net_${Date.now()}`,
          severity: 'error',
          category: 'build',
          message: err instanceof Error ? err.message : 'Failed to execute code runtime bundler.',
        },
      ]);
    } finally {
      setBuilding(false);
    }
  }, [codeProject.files, codeProject.analysis, codeProject.envVars, workspace.activeRoute, platformKind]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void runBundle();
    }, 240);
    return () => window.clearTimeout(timer);
  }, [runBundle]);

  // Listen to isolated sandboxed iframe postMessage events safely
  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (ev.source !== iframeRef.current?.contentWindow) return;
      const msg = ev.data;
      if (!msg || msg.source !== 'forma-code-runtime') return;

      if (msg.type === 'STUDIO_CONSOLE' && msg.payload) {
        setConsoleEntries((prev) => [
          ...prev.slice(-99),
          {
            id: `con_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            level: msg.payload.level || 'log',
            text: String(msg.payload.text || ''),
            ts: String(msg.payload.ts || ''),
          },
        ]);
      } else if (msg.type === 'STUDIO_RUNTIME_ERROR' && msg.payload) {
        setRuntimeDiagnostics((prev) => [
          ...prev,
          {
            id: `rt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            severity: 'error',
            category: 'runtime',
            message: String(msg.payload.message || 'Uncaught Runtime Error'),
            file: msg.payload.file ? String(msg.payload.file) : undefined,
            line: Number(msg.payload.line) || undefined,
            column: Number(msg.payload.column) || undefined,
          },
        ]);
      } else if (msg.type === 'STUDIO_ELEMENT_SELECTED' && msg.payload) {
        setSelectedElement(msg.payload as InspectedElementInfo);
        if (!isMobile) {
          handleUpdateWorkspace({ rightOpen: true });
        }
      } else if (msg.type === 'STUDIO_ROUTE_CHANGE' && msg.payload?.route) {
        handleUpdateWorkspace({ activeRoute: String(msg.payload.route) });
      } else if (msg.type === 'STUDIO_SNAPSHOT_RESULT' && msg.payload) {
        const snap = msg.payload as SnapshotCapture;
        if (pendingSnapshotKind === 'baseline') setBaselineSnapshot(snap);
        else setLatestSnapshot(snap);
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [handleUpdateWorkspace, isMobile, pendingSnapshotKind]);

  const allDiagnostics = useMemo(
    () => [...codeProject.analysis.diagnostics, ...buildDiagnostics, ...runtimeDiagnostics],
    [codeProject.analysis.diagnostics, buildDiagnostics, runtimeDiagnostics]
  );

  const handleOpenFile = (path: string, line: number | null = null) => {
    setWorkspace((prev) => ({
      ...prev,
      activeFilePath: path,
      openTabs: prev.openTabs.includes(path) ? prev.openTabs : [...prev.openTabs, path],
      targetLine: line,
      ...(isMobile ? { leftOpen: false, rightOpen: false, bottomOpen: false } : {}),
    }));
    if (isMobile) setMobileDock('code');
  };

  const handleGoToSource = (path: string, line: number | null) => {
    setWorkspace((prev) => ({
      ...prev,
      mode: 'code',
      activeFilePath: path,
      openTabs: prev.openTabs.includes(path) ? prev.openTabs : [...prev.openTabs, path],
      targetLine: line,
      ...(isMobile ? { leftOpen: false, rightOpen: false, bottomOpen: false } : {}),
    }));
    if (isMobile) setMobileDock('code');
  };

  const handleUpdateFileContent = (path: string, nextContent: string) => {
    const updatedFiles = {
      ...codeProject.files,
      [path]: {
        ...codeProject.files[path],
        content: nextContent,
        size: nextContent.length,
      },
    };
    const nextAnalysis = analyzeCodeProject(updatedFiles);
    dispatch({
      type: 'UPDATE_CODE_FILE',
      path,
      content: nextContent,
      analysis: nextAnalysis,
    });
  };

  const handleCreateFile = (file: CodeFileEntry) => {
    const updatedFiles = { ...codeProject.files, [file.path]: file };
    dispatch({
      type: 'CREATE_CODE_FILE',
      file,
      analysis: analyzeCodeProject(updatedFiles),
    });
    showToast(`Created ${file.path}`);
  };

  const handleDeleteFile = (path: string) => {
    const nextFiles = { ...codeProject.files };
    delete nextFiles[path];
    dispatch({
      type: 'DELETE_CODE_FILE',
      path,
      analysis: analyzeCodeProject(nextFiles),
    });
    if (workspace.activeFilePath === path) {
      const rem = workspace.openTabs.filter((t) => t !== path);
      handleUpdateWorkspace({
        openTabs: rem,
        activeFilePath: rem[rem.length - 1] || Object.keys(nextFiles)[0] || null,
      });
    }
  };

  const handleRestoreSnapshot = (backupId: 'original' | string) => {
    const targetFiles =
      backupId === 'original'
        ? codeProject.originalFiles
        : codeProject.backups.find((b) => b.id === backupId)?.files;
    if (!targetFiles) return;
    dispatch({
      type: 'RESTORE_CODE_SNAPSHOT',
      backupId,
      analysis: analyzeCodeProject(targetFiles),
    });
    showToast(backupId === 'original' ? 'Restored original source code' : 'Restored snapshot');
  };

  const handleExportZip = async () => {
    const exported = await exportCrossPlatformProjectZip(project);
    triggerFileDownload(exported.blob, exported.filename, exported.base64);
    showToast('Cross-platform ZIP bundle exported');
  };

  const requestIframeSnapshot = (kind: 'baseline' | 'compare') => {
    setPendingSnapshotKind(kind);
    iframeRef.current?.contentWindow?.postMessage(
      { target: 'forma-code-runtime', type: 'STUDIO_REQUEST_SNAPSHOT' },
      '*'
    );
  };

  return (
    <div className="h-full w-full flex flex-col overflow-hidden bg-slate-950">
      {!workspace.fullscreen && (
        <CodeTopToolbar
          project={project}
          codeProject={codeProject}
          workspace={workspace}
          savedProjects={savedProjects}
          canUndo={canUndo}
          canRedo={canRedo}
          saveFlash={saveFlash}
          building={building}
          buildTimeMs={buildTimeMs}
          allDiagnostics={allDiagnostics}
          onUpdateWorkspace={handleUpdateWorkspace}
          onRebuild={() => void runBundle()}
          onUndo={() => dispatch({ type: 'UNDO' })}
          onRedo={() => dispatch({ type: 'REDO' })}
          onSaveProject={onSaveProject}
          onExportZip={() => void handleExportZip()}
          onCreateBackup={() => {
            dispatch({ type: 'CREATE_CODE_BACKUP', label: 'Manual Snapshot' });
            showToast('Backup snapshot created');
          }}
          onRestoreOriginal={() => handleRestoreSnapshot('original')}
          onOpenNewProjectHub={onOpenNewProjectHub}
          onLoadProject={onLoadProject}
          onDeleteSavedProject={onDeleteSavedProject}
          onOpenHandoff={onOpenHandoff}
          onOpenSettings={onOpenSettings}
        />
      )}

      {workspace.fullscreen && (
        <div className="h-10 px-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between text-xs text-white shrink-0">
          <span className="font-semibold truncate">
            {project.metadata.name} · Fullscreen Live Preview
          </span>
          <button
            type="button"
            onClick={() => handleUpdateWorkspace({ fullscreen: false })}
            className="px-3 py-1 rounded bg-blue-600 hover:bg-blue-700 font-semibold cursor-pointer shrink-0"
          >
            Exit Fullscreen
          </button>
        </div>
      )}

      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {!workspace.fullscreen && (!isMobile || mobileDock === 'files') && (
          <div className={isMobile ? 'absolute inset-0 z-20 flex bg-slate-950' : 'flex'}>
            <CodeLeftPanel
              codeProject={codeProject}
              workspace={isMobile ? { ...workspace, leftOpen: true, leftWidth: window.innerWidth } : workspace}
              onUpdateWorkspace={handleUpdateWorkspace}
              onOpenFile={(path, line) => {
                handleOpenFile(path, line);
                handleUpdateWorkspace({ mode: 'code' });
              }}
              onCreateFile={handleCreateFile}
              onDeleteFile={handleDeleteFile}
              onCreateBackup={(label) => {
                dispatch({ type: 'CREATE_CODE_BACKUP', label });
                showToast('Backup snapshot saved');
              }}
              onRestoreSnapshot={handleRestoreSnapshot}
            />
          </div>
        )}

        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden relative">
          <CodeCenterStage
            codeProject={codeProject}
            workspace={workspace}
            iframeRef={iframeRef}
            bundleHtml={bundleHtml}
            building={building}
            buildDiagnostics={buildDiagnostics}
            onUpdateWorkspace={handleUpdateWorkspace}
            onUpdateFileContent={handleUpdateFileContent}
            onRevertFileToOriginal={(path) => {
              const orig = codeProject.originalFiles[path];
              if (orig) {
                handleUpdateFileContent(path, orig.content);
                showToast(`Reverted ${path}`);
              }
            }}
            onOpenFileAtLine={handleGoToSource}
          />

          {!workspace.fullscreen && (!isMobile || mobileDock === 'console') && (
            <div className={isMobile ? 'absolute inset-0 z-20 flex flex-col bg-slate-950' : ''}>
              <CodeBottomPanel
                codeProject={codeProject}
                workspace={isMobile ? { ...workspace, bottomOpen: true, bottomHeight: 360 } : workspace}
                bundleHtml={bundleHtml}
                buildLogs={buildLogs}
                resolvedPackages={resolvedPackages}
                hasSourceMap={hasSourceMap}
                consoleEntries={consoleEntries}
                allDiagnostics={allDiagnostics}
                baselineSnapshot={baselineSnapshot}
                latestSnapshot={latestSnapshot}
                onUpdateWorkspace={handleUpdateWorkspace}
                onClearConsole={() => setConsoleEntries([])}
                onOpenFileAtLine={handleGoToSource}
                onCaptureBaseline={() => requestIframeSnapshot('baseline')}
                onCompareSnapshot={() => requestIframeSnapshot('compare')}
                onTriggerRebuild={() => void runBundle()}
                onRestoreOriginal={() => handleRestoreSnapshot('original')}
              />
            </div>
          )}
        </div>

        {!workspace.fullscreen && (!isMobile || mobileDock === 'inspector') && (
          <div className={isMobile ? 'absolute inset-0 z-20 flex bg-slate-950' : 'flex'}>
            <CodePropertiesInspector
              codeProject={codeProject}
              workspace={isMobile ? { ...workspace, rightOpen: true, rightWidth: window.innerWidth } : workspace}
              selectedElement={selectedElement}
              onUpdateWorkspace={handleUpdateWorkspace}
              onGoToSource={handleGoToSource}
              onPatchSourceFile={(filePath, nextContent, summary) => {
                handleUpdateFileContent(filePath, nextContent);
                showToast(summary);
              }}
            />
          </div>
        )}

        {toastMsg && (
          <div className="pointer-events-none absolute bottom-14 left-1/2 -translate-x-1/2 z-50 px-3 py-1.5 rounded-lg bg-slate-950/95 text-white text-xs font-medium border border-slate-700 shadow-lg">
            {toastMsg}
          </div>
        )}
      </div>

      {/* Android & Mobile Responsive Touch Dock (< 768px) */}
      {isMobile && !workspace.fullscreen && (
        <nav
          aria-label="Mobile studio workspace switcher"
          className="bg-slate-950 border-t border-slate-800 grid grid-cols-5 shrink-0 z-30"
        >
          {(
            [
              { id: 'files', label: 'Files', icon: FolderTree },
              { id: 'code', label: 'Code', icon: Code2 },
              { id: 'canvas', label: 'Canvas', icon: Eye },
              { id: 'inspector', label: 'Inspect', icon: SlidersHorizontal },
              { id: 'console', label: 'Output', icon: Terminal },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = mobileDock === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleMobileDockSelect(item.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                  active ? 'text-blue-400 bg-slate-900' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}

