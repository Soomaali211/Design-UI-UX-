import { useEffect } from 'react';
import {
  AlertTriangle,
  Code2,
  Eye,
  FileImage,
  MousePointerClick,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  CodeDiagnostic,
  CodeProjectConfig,
  CodeStudioWorkspaceState,
} from '../../types/studio';
import { MonacoCodeEditor } from './MonacoCodeEditor';

interface Props {
  codeProject: CodeProjectConfig;
  workspace: CodeStudioWorkspaceState;
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
  bundleHtml: string;
  building: boolean;
  buildDiagnostics: CodeDiagnostic[];
  onUpdateWorkspace: (patch: Partial<CodeStudioWorkspaceState>) => void;
  onUpdateFileContent: (path: string, content: string) => void;
  onRevertFileToOriginal: (path: string) => void;
  onOpenFileAtLine: (path: string, line: number | null) => void;
}

const VIEWPORT_DIMS = {
  desktop: { landscape: { w: 1280, h: 780 }, portrait: { w: 900, h: 1120 } },
  tablet: { landscape: { w: 1024, h: 720 }, portrait: { w: 768, h: 980 } },
  mobile: { landscape: { w: 812, h: 390 }, portrait: { w: 390, h: 812 } },
};

export function CodeCenterStage({
  codeProject,
  workspace,
  iframeRef,
  bundleHtml,
  building,
  buildDiagnostics,
  onUpdateWorkspace,
  onUpdateFileContent,
  onRevertFileToOriginal,
  onOpenFileAtLine,
}: Props) {
  const activeFile = workspace.activeFilePath
    ? codeProject.files[workspace.activeFilePath] || null
    : null;

  const origFile = workspace.activeFilePath
    ? codeProject.originalFiles[workspace.activeFilePath]
    : undefined;

  const isDirty = Boolean(activeFile && (!origFile || origFile.content !== activeFile.content));
  const buildErrors = buildDiagnostics.filter((d) => d.severity === 'error');

  // Synchronize inspect mode flag to sandboxed iframe
  useEffect(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      {
        target: 'forma-code-runtime',
        type: 'STUDIO_SET_INSPECT_MODE',
        enabled: workspace.mode === 'design',
      },
      '*'
    );
  }, [workspace.mode, bundleHtml, iframeRef]);

  const handleCloseTab = (path: string) => {
    const remaining = workspace.openTabs.filter((t) => t !== path);
    const nextActive =
      workspace.activeFilePath === path ? remaining[remaining.length - 1] || null : workspace.activeFilePath;
    onUpdateWorkspace({ openTabs: remaining, activeFilePath: nextActive });
  };

  // CODE MODE VIEW
  if (workspace.mode === 'code') {
    return (
      <section className="flex-1 min-w-0 min-h-0 flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
        {/* Open File Tabs */}
        <div className="h-9 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-2 gap-2 shrink-0">
          <div className="flex items-center gap-1 overflow-x-auto">
            {workspace.openTabs.map((tabPath) => {
              const isAct = tabPath === workspace.activeFilePath;
              const f = codeProject.files[tabPath];
              const o = codeProject.originalFiles[tabPath];
              const mod = Boolean(f && (!o || o.content !== f.content));
              return (
                <div
                  key={tabPath}
                  onClick={() => onUpdateWorkspace({ activeFilePath: tabPath, targetLine: null })}
                  className={`h-7 px-2.5 rounded-md text-xs flex items-center gap-2 cursor-pointer shrink-0 ${
                    isAct
                      ? 'bg-slate-950 text-white border border-slate-700'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                  }`}
                >
                  <span className="font-mono truncate max-w-[160px]">{tabPath}</span>
                  {mod && <span className="text-amber-400 text-[10px] font-bold">M</span>}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCloseTab(tabPath);
                    }}
                    className="text-slate-500 hover:text-white cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>

          {activeFile && isDirty && origFile && (
            <button
              type="button"
              onClick={() => onRevertFileToOriginal(activeFile.path)}
              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-medium text-amber-300 flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Revert File</span>
            </button>
          )}
        </div>

        {/* Editor Body */}
        {!activeFile ? (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-500 gap-2 p-6 text-center">
            <Code2 className="w-8 h-8 text-slate-600" />
            <div className="text-sm font-semibold text-slate-300">Select a file from Explorer</div>
            <p className="text-xs text-slate-500 max-w-sm">
              Choose any HTML, CSS, JS, JSX, TSX, Vue, or asset file on the left to inspect and edit
              the original source code directly.
            </p>
          </div>
        ) : activeFile.isBinary ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 gap-4 bg-slate-900/50">
            <div className="p-4 rounded-xl border border-slate-800 bg-slate-950 max-w-md flex flex-col items-center gap-3">
              {activeFile.mimeType?.startsWith('image/') ? (
                <img
                  src={activeFile.content}
                  alt={activeFile.path}
                  className="max-h-72 object-contain rounded border border-slate-800"
                />
              ) : (
                <FileImage className="w-12 h-12 text-slate-500" />
              )}
              <div className="text-xs font-mono text-slate-300">{activeFile.path}</div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                {activeFile.mimeType} · {(activeFile.size / 1024).toFixed(1)} KB
              </div>
            </div>
          </div>
        ) : (
          <MonacoCodeEditor
            filePath={activeFile.path}
            value={activeFile.content}
            targetLine={workspace.targetLine}
            diagnostics={buildDiagnostics}
            onChange={(nextVal) => onUpdateFileContent(activeFile.path, nextVal)}
          />
        )}
      </section>
    );
  }

  // DESIGN MODE OR LIVE PREVIEW MODE: Actual Sandboxed Browser Runtime Canvas
  const dims = VIEWPORT_DIMS[workspace.viewport][workspace.orientation];

  return (
    <section className="flex-1 min-w-0 min-h-0 flex flex-col bg-slate-200/80 overflow-hidden relative">
      {/* Canvas Sub-header: Mode Hint + Security Sandbox Indicator */}
      <div className="h-8 px-3 bg-white border-b border-slate-200 flex items-center justify-between text-[11px] shrink-0">
        <div className="flex items-center gap-2 text-slate-600">
          {workspace.mode === 'design' ? (
            <>
              <MousePointerClick className="w-3.5 h-3.5 text-blue-600" />
              <span>
                <strong>Inspect &amp; Sync Active:</strong> Click any rendered element to inspect
                source location &amp; styles
              </span>
            </>
          ) : (
            <>
              <Eye className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                <strong>Interactive Runtime:</strong> Full CSS, JS state, routing &amp; UI
                interactions enabled
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3 text-slate-500 tabular-nums">
          <span>
            {dims.w} × {dims.h}px ({Math.round(workspace.zoom * 100)}%)
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 text-emerald-700 font-medium">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Isolated Sandbox</span>
          </span>
        </div>
      </div>

      {/* Scrollable Device Stage */}
      <div className="flex-1 min-h-0 overflow-auto p-6 flex items-start justify-center">
        <div
          style={{
            width: dims.w * workspace.zoom,
            height: dims.h * workspace.zoom,
          }}
          className="relative shrink-0"
        >
          <div
            style={{
              width: dims.w,
              height: dims.h,
              transform: `scale(${workspace.zoom})`,
              transformOrigin: 'top left',
            }}
            className="bg-white rounded-xl border border-slate-300 shadow-xl overflow-hidden flex flex-col"
          >
            {buildErrors.length > 0 ? (
              <div className="flex-1 p-6 bg-slate-950 text-slate-100 overflow-y-auto space-y-3">
                <div className="flex items-center gap-2 text-rose-400 font-display font-bold text-base">
                  <AlertTriangle className="w-5 h-5" />
                  <span>Build Failed — Unresolved Source Errors ({buildErrors.length})</span>
                </div>
                <p className="text-xs text-slate-400">
                  The live runtime cannot execute until syntax or module resolution errors below are
                  fixed.
                </p>
                <div className="space-y-2">
                  {buildErrors.map((err) => (
                    <div
                      key={err.id}
                      className="p-3 rounded-lg bg-rose-950/50 border border-rose-800/80 text-xs space-y-1.5"
                    >
                      <div className="font-mono text-rose-200">{err.message}</div>
                      {err.file && (
                        <button
                          type="button"
                          onClick={() => onOpenFileAtLine(err.file!, err.line || 1)}
                          className="text-[11px] font-mono text-blue-300 hover:underline cursor-pointer"
                        >
                          Open {err.file}
                          {err.line ? `:${err.line}` : ''} in Code Mode →
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <iframe
                ref={iframeRef}
                title="Isolated Live Application Canvas"
                sandbox="allow-scripts allow-forms allow-modals"
                srcDoc={bundleHtml}
                onLoad={() => {
                  const win = iframeRef.current?.contentWindow;
                  if (win) {
                    win.postMessage(
                      {
                        target: 'forma-code-runtime',
                        type: 'STUDIO_SET_INSPECT_MODE',
                        enabled: workspace.mode === 'design',
                      },
                      '*'
                    );
                  }
                }}
                className="w-full h-full border-0 bg-white"
              />
            )}

            {building && (
              <div className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-slate-950/85 text-white text-[11px] font-medium border border-slate-700">
                Compiling bundle...
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
