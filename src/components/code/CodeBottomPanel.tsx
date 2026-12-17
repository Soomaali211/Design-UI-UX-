import { useRef, useState } from 'react';
import { SomaliHelpText } from '../SomaliHelpText';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Hammer,
  Info,
  MonitorSmartphone,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import {
  CodeBottomTab,
  CodeDiagnostic,
  CodeProjectConfig,
  CodeStudioWorkspaceState,
} from '../../types/studio';

export interface RuntimeConsoleEntry {
  id: string;
  level: 'log' | 'info' | 'warn' | 'error';
  text: string;
  ts: string;
}

export interface SnapshotCapture {
  nodeCount: number;
  scrollWidth: number;
  scrollHeight: number;
  viewportWidth: number;
  textDigest: string;
  capturedAt: string;
}

interface Props {
  codeProject: CodeProjectConfig;
  workspace: CodeStudioWorkspaceState;
  bundleHtml: string;
  buildLogs: string[];
  resolvedPackages: string[];
  hasSourceMap: boolean;
  consoleEntries: RuntimeConsoleEntry[];
  allDiagnostics: CodeDiagnostic[];
  baselineSnapshot: SnapshotCapture | null;
  latestSnapshot: SnapshotCapture | null;
  onUpdateWorkspace: (patch: Partial<CodeStudioWorkspaceState>) => void;
  onClearConsole: () => void;
  onOpenFileAtLine: (path: string, line: number | null) => void;
  onCaptureBaseline: () => void;
  onCompareSnapshot: () => void;
  onTriggerRebuild: () => void;
  onRestoreOriginal: () => void;
}

export function CodeBottomPanel({
  codeProject,
  workspace,
  bundleHtml,
  buildLogs,
  resolvedPackages,
  hasSourceMap,
  consoleEntries,
  allDiagnostics,
  baselineSnapshot,
  latestSnapshot,
  onUpdateWorkspace,
  onClearConsole,
  onOpenFileAtLine,
  onCaptureBaseline,
  onCompareSnapshot,
  onTriggerRebuild,
  onRestoreOriginal,
}: Props) {
  const [termInput, setTermInput] = useState('');
  const [termHistory, setTermHistory] = useState<string[]>([
    'Forma Code Runtime Shell ready. Type "help" for available workspace commands.',
  ]);
  const draggingRef = useRef(false);

  if (!workspace.bottomOpen) return null;

  const errorCount = allDiagnostics.filter((d) => d.severity === 'error').length;

  const tabs: { id: CodeBottomTab; label: string; icon: typeof Hammer }[] = [
    { id: 'build', label: 'Build Output', icon: Hammer },
    { id: 'console', label: `Console (${consoleEntries.length})`, icon: Terminal },
    {
      id: 'diagnostics',
      label: `Diagnostics (${allDiagnostics.length})`,
      icon: errorCount > 0 ? AlertTriangle : CheckCircle2,
    },
    { id: 'responsive', label: 'Responsive & Snapshots', icon: MonitorSmartphone },
    { id: 'terminal', label: 'Terminal & Env', icon: Terminal },
  ];

  const handleStartResize = (e: React.MouseEvent) => {
    e.preventDefault();
    draggingRef.current = true;
    const startY = e.clientY;
    const startH = workspace.bottomHeight;
    const onMove = (ev: MouseEvent) => {
      if (!draggingRef.current) return;
      onUpdateWorkspace({
        bottomHeight: Math.max(150, Math.min(440, startH + (startY - ev.clientY))),
      });
    };
    const onUp = () => {
      draggingRef.current = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleRunCommand = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = termInput.trim();
    if (!cmd) return;
    setTermInput('');
    const out: string[] = [`$ ${cmd}`];

    if (cmd === 'help') {
      out.push(
        'Commands: analyze | build | routes | deps | check-assets | env | restore-original | clear'
      );
    } else if (cmd === 'clear') {
      setTermHistory([]);
      return;
    } else if (cmd === 'build') {
      onTriggerRebuild();
      out.push('Triggered live esbuild bundle rebuild...');
    } else if (cmd === 'analyze') {
      const a = codeProject.analysis;
      out.push(
        `Framework: ${a.frameworkLabel} | Build: ${a.buildTool} | Files: ${a.fileCount} | Diagnostics: ${allDiagnostics.length}`
      );
    } else if (cmd === 'routes') {
      codeProject.analysis.routes.forEach((r) => out.push(`  ${r.path} -> ${r.file}`));
    } else if (cmd === 'deps') {
      const entries = Object.entries(codeProject.analysis.dependencies);
      if (entries.length === 0) out.push('No package.json dependencies.');
      else entries.forEach(([k, v]) => out.push(`  ${k}: ${v}`));
    } else if (cmd === 'check-assets') {
      const missing = codeProject.analysis.assets.filter((a) => !a.exists);
      out.push(
        `Scanned ${codeProject.analysis.assets.length} asset reference(s); ${missing.length} missing.`
      );
    } else if (cmd === 'env') {
      const envKeys = Object.keys(codeProject.envVars);
      out.push(
        envKeys.length > 0
          ? envKeys.map((k) => `  ${k}=${codeProject.envVars[k]}`).join('\n')
          : 'No .env variables defined.'
      );
    } else if (cmd === 'restore-original') {
      onRestoreOriginal();
      out.push('Restored original imported source snapshot (with automatic backup created).');
    } else {
      out.push(`Unknown command "${cmd}". Type "help" to list supported workspace commands.`);
    }

    setTermHistory((prev) => [...prev, ...out]);
  };

  return (
    <section
      style={{ height: workspace.bottomHeight }}
      className="shrink-0 bg-slate-950 text-slate-100 border-t border-slate-800 flex flex-col relative z-20"
    >
      <div
        onMouseDown={handleStartResize}
        className="absolute top-0 left-0 right-0 h-1 cursor-row-resize hover:bg-blue-500/60 transition-colors"
      />

      <div className="h-9 px-3 border-b border-slate-800 bg-slate-900 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = workspace.bottomTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onUpdateWorkspace({ bottomTab: tab.id })}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  active ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onUpdateWorkspace({ bottomOpen: false })}
          className="p-1 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="px-3 py-1.5 bg-slate-900 border-b border-slate-800 shrink-0"><SomaliHelpText helpId="code_bottom_panel" className="!text-slate-400" /></div>

      <div className="flex-1 min-h-0 overflow-auto p-3 text-xs">
        {/* 1. BUILD OUTPUT */}
        {workspace.bottomTab === 'build' && (
          <div className="space-y-2 font-mono text-[11px]">
            <div className="flex flex-wrap items-center gap-4 text-slate-400 pb-2 border-b border-slate-800">
              <span>
                Framework: <strong className="text-slate-200">{codeProject.analysis.frameworkLabel}</strong>
              </span>
              <span>
                Source Maps: <strong className="text-emerald-400">{hasSourceMap ? 'Inline Enabled' : 'None'}</strong>
              </span>
              <span>
                External Packages:{' '}
                <strong className="text-slate-200">
                  {resolvedPackages.length > 0 ? resolvedPackages.join(', ') : 'None (Local Only)'}
                </strong>
              </span>
            </div>
            {buildLogs.map((log, i) => (
              <div key={i} className="text-slate-300">
                {log}
              </div>
            ))}
          </div>
        )}

        {/* 2. CONSOLE */}
        {workspace.bottomTab === 'console' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
              <span className="text-[11px] text-slate-400">
                Live Console Output from Sandboxed Runtime
              </span>
              <button
                type="button"
                onClick={onClearConsole}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear</span>
              </button>
            </div>
            {consoleEntries.length === 0 ? (
              <div className="text-slate-500 py-4 font-mono text-[11px]">
                No console messages captured yet. Interact with the Live Canvas to inspect logs.
              </div>
            ) : (
              consoleEntries.map((entry) => (
                <div
                  key={entry.id}
                  className={`font-mono text-[11px] px-2 py-1 rounded flex items-start gap-2 ${
                    entry.level === 'error'
                      ? 'bg-rose-950/60 text-rose-200'
                      : entry.level === 'warn'
                      ? 'bg-amber-950/50 text-amber-200'
                      : 'text-slate-200'
                  }`}
                >
                  <span className="text-slate-500 tabular-nums shrink-0">{entry.ts}</span>
                  <span className="uppercase text-[10px] font-bold shrink-0">{entry.level}</span>
                  <span className="break-all">{entry.text}</span>
                </div>
              ))
            )}
          </div>
        )}

        {/* 3. DIAGNOSTICS */}
        {workspace.bottomTab === 'diagnostics' && (
          <div className="space-y-1.5">
            {allDiagnostics.length === 0 ? (
              <div className="flex items-center gap-2 text-emerald-400 py-3">
                <CheckCircle2 className="w-4 h-4" />
                <span>Zero syntax, build, runtime, dependency, or asset issues detected.</span>
              </div>
            ) : (
              allDiagnostics.map((d) => (
                <div
                  key={d.id}
                  className="p-2 rounded-lg border border-slate-800 bg-slate-900/70 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-2">
                    {d.severity === 'error' ? (
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    ) : d.severity === 'warning' ? (
                      <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    ) : (
                      <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="text-slate-100">{d.message}</div>
                      <div className="text-[10px] text-slate-400 uppercase tracking-wider mt-0.5">
                        {d.category} · {d.severity}
                      </div>
                    </div>
                  </div>
                  {d.file && (
                    <button
                      type="button"
                      onClick={() => onOpenFileAtLine(d.file!, d.line || 1)}
                      className="text-[11px] font-mono text-blue-400 hover:underline shrink-0 cursor-pointer"
                    >
                      {d.file}
                      {d.line ? `:${d.line}` : ''}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* 4. RESPONSIVE MATRIX & SNAPSHOT COMPARISON */}
        {workspace.bottomTab === 'responsive' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] text-slate-400">
                Compare live DOM metrics across edits and test Mobile / Tablet / Desktop viewports.
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onCaptureBaseline}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-sky-400" />
                  <span>Save Baseline Snapshot</span>
                </button>
                <button
                  type="button"
                  onClick={onCompareSnapshot}
                  className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold cursor-pointer"
                >
                  Compare Current Render
                </button>
              </div>
            </div>

            {baselineSnapshot || latestSnapshot ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
                <div className="p-2.5 rounded-lg border border-slate-800 bg-slate-900">
                  <div className="font-bold text-slate-300 mb-1">Baseline Snapshot</div>
                  {baselineSnapshot ? (
                    <div className="space-y-0.5 font-mono text-slate-400 tabular-nums">
                      <div>Captured: {baselineSnapshot.capturedAt}</div>
                      <div>DOM Nodes: {baselineSnapshot.nodeCount}</div>
                      <div>
                        Layout: {baselineSnapshot.scrollWidth} × {baselineSnapshot.scrollHeight} px
                      </div>
                    </div>
                  ) : (
                    <div className="text-slate-500">No baseline saved yet.</div>
                  )}
                </div>
                <div className="p-2.5 rounded-lg border border-slate-800 bg-slate-900">
                  <div className="font-bold text-slate-300 mb-1">Latest Comparison</div>
                  {latestSnapshot ? (
                    <div className="space-y-0.5 font-mono text-slate-400 tabular-nums">
                      <div>Captured: {latestSnapshot.capturedAt}</div>
                      <div>
                        DOM Nodes: {latestSnapshot.nodeCount}
                        {baselineSnapshot
                          ? ` (${latestSnapshot.nodeCount - baselineSnapshot.nodeCount >= 0 ? '+' : ''}${
                              latestSnapshot.nodeCount - baselineSnapshot.nodeCount
                            })`
                          : ''}
                      </div>
                      <div>
                        Layout: {latestSnapshot.scrollWidth} × {latestSnapshot.scrollHeight} px ·{' '}
                        {latestSnapshot.scrollWidth > latestSnapshot.viewportWidth
                          ? 'Horizontal overflow detected'
                          : 'No horizontal overflow'}
                      </div>
                    </div>
                  ) : (
                    <div className="text-slate-500">Click Compare Current Render to capture.</div>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Mobile (390px)', w: 390 },
                  { label: 'Tablet (768px)', w: 768 },
                  { label: 'Desktop (1280px)', w: 1280 },
                ].map((vp) => (
                  <div
                    key={vp.label}
                    className="border border-slate-800 rounded-lg overflow-hidden bg-slate-900"
                  >
                    <div className="px-2 py-1 border-b border-slate-800 text-[10px] font-mono text-slate-300 flex justify-between">
                      <span>{vp.label}</span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateWorkspace({
                            viewport: vp.w === 390 ? 'mobile' : vp.w === 768 ? 'tablet' : 'desktop',
                            orientation: vp.w === 390 ? 'portrait' : 'landscape',
                          })
                        }
                        className="text-blue-400 hover:underline cursor-pointer"
                      >
                        Focus
                      </button>
                    </div>
                    <div className="h-24 overflow-hidden relative bg-white">
                      <iframe
                        title={vp.label}
                        sandbox="allow-scripts"
                        srcDoc={bundleHtml}
                        style={{
                          width: vp.w,
                          height: 400,
                          transform: `scale(${220 / vp.w})`,
                          transformOrigin: 'top left',
                        }}
                        className="border-0 pointer-events-none"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 5. TERMINAL & ENV */}
        {workspace.bottomTab === 'terminal' && (
          <div className="flex flex-col h-full gap-2 font-mono text-[11px]">
            <div className="flex-1 overflow-y-auto space-y-1">
              {termHistory.map((line, i) => (
                <pre key={i} className="whitespace-pre-wrap text-slate-300">
                  {line}
                </pre>
              ))}
            </div>
            <form onSubmit={handleRunCommand} className="flex items-center gap-2 pt-1 border-t border-slate-800">
              <span className="text-emerald-400">$</span>
              <input
                type="text"
                value={termInput}
                onChange={(e) => setTermInput(e.target.value)}
                placeholder="Type command (help, analyze, build, routes, deps, check-assets)..."
                className="flex-1 bg-transparent text-slate-100 focus:outline-none"
              />
            </form>
          </div>
        )}
      </div>
    </section>
  );
}
