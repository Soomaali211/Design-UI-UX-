import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Component,
  FileCode2,
  FileImage,
  FileJson,
  FilePlus,
  FileText,
  Folder,
  FolderOpen,
  History,
  Info,
  Route,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  CodeFileEntry,
  CodeLeftSection,
  CodeProjectConfig,
  CodeStudioWorkspaceState,
} from '../../types/studio';
import { detectFileLanguage, normalizeRepoPath } from '../../utils/codeAnalyzer';

interface Props {
  codeProject: CodeProjectConfig;
  workspace: CodeStudioWorkspaceState;
  onUpdateWorkspace: (patch: Partial<CodeStudioWorkspaceState>) => void;
  onOpenFile: (path: string, line?: number | null) => void;
  onCreateFile: (file: CodeFileEntry) => void;
  onDeleteFile: (path: string) => void;
  onCreateBackup: (label: string) => void;
  onRestoreSnapshot: (backupId: 'original' | string) => void;
}

interface TreeNode {
  name: string;
  path: string;
  isDir: boolean;
  children: TreeNode[];
}

function buildTree(paths: string[]): TreeNode[] {
  const root: TreeNode[] = [];

  for (const p of paths) {
    const parts = p.split('/');
    let level = root;
    let curPath = '';
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      curPath = curPath ? `${curPath}/${part}` : part;
      const isDir = i < parts.length - 1;
      let node = level.find((n) => n.name === part && n.isDir === isDir);
      if (!node) {
        node = { name: part, path: curPath, isDir, children: [] };
        level.push(node);
      }
      level = node.children;
    }
  }

  const sortNodes = (nodes: TreeNode[]): TreeNode[] =>
    nodes
      .sort((a, b) => {
        if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
        return a.name.localeCompare(b.name);
      })
      .map((n) => ({ ...n, children: sortNodes(n.children) }));

  return sortNodes(root);
}

function FileIcon({ filePath, isBinary }: { filePath: string; isBinary?: boolean }) {
  if (isBinary) return <FileImage className="w-3.5 h-3.5 text-violet-500 shrink-0" />;
  if (filePath.endsWith('.json')) return <FileJson className="w-3.5 h-3.5 text-amber-500 shrink-0" />;
  if (filePath.endsWith('.css') || filePath.endsWith('.scss'))
    return <FileCode2 className="w-3.5 h-3.5 text-sky-500 shrink-0" />;
  if (filePath.endsWith('.tsx') || filePath.endsWith('.jsx') || filePath.endsWith('.vue'))
    return <FileCode2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />;
  if (filePath.endsWith('.html')) return <FileCode2 className="w-3.5 h-3.5 text-orange-500 shrink-0" />;
  return <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
}

export function CodeLeftPanel({
  codeProject,
  workspace,
  onUpdateWorkspace,
  onOpenFile,
  onCreateFile,
  onDeleteFile,
  onCreateBackup,
  onRestoreSnapshot,
}: Props) {
  const [search, setSearch] = useState('');
  const [collapsedDirs, setCollapsedDirs] = useState<Record<string, boolean>>({});
  const [newFileInputOpen, setNewFileInputOpen] = useState(false);
  const [newFilePath, setNewFilePath] = useState('');
  const [backupLabel, setBackupLabel] = useState('');
  const draggingRef = useRef(false);

  const sections: { id: CodeLeftSection; label: string; icon: typeof Folder }[] = [
    { id: 'files', label: 'Files', icon: Folder },
    { id: 'structure', label: 'Tree', icon: Component },
    { id: 'routes', label: 'Routes', icon: Route },
    { id: 'analysis', label: 'Report', icon: Info },
    { id: 'backups', label: 'Backups', icon: History },
  ];

  const filePaths = useMemo(() => {
    const q = search.trim().toLowerCase();
    return Object.keys(codeProject.files)
      .filter((p) => !q || p.toLowerCase().includes(q))
      .sort();
  }, [codeProject.files, search]);

  const treeNodes = useMemo(() => buildTree(filePaths), [filePaths]);

  const handleSelectSection = (id: CodeLeftSection) => {
    if (workspace.leftOpen && workspace.leftSection === id) {
      onUpdateWorkspace({ leftOpen: false });
    } else {
      onUpdateWorkspace({ leftOpen: true, leftSection: id });
    }
  };

  const handleStartResize = (e: React.MouseEvent) => {
    e.preventDefault();
    draggingRef.current = true;
    const startX = e.clientX;
    const startW = workspace.leftWidth;

    const onMove = (ev: MouseEvent) => {
      if (!draggingRef.current) return;
      onUpdateWorkspace({ leftWidth: Math.max(220, Math.min(400, startW + (ev.clientX - startX))) });
    };
    const onUp = () => {
      draggingRef.current = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleCreateNewFile = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeRepoPath(newFilePath.trim());
    if (!clean || codeProject.files[clean]) return;
    onCreateFile({
      path: clean,
      content: '',
      isBinary: false,
      size: 0,
      language: detectFileLanguage(clean, false),
    });
    setNewFilePath('');
    setNewFileInputOpen(false);
    onOpenFile(clean, null);
  };

  const renderTree = (nodes: TreeNode[], depth = 0) =>
    nodes.map((node) => {
      if (node.isDir) {
        const collapsed = Boolean(collapsedDirs[node.path]) && !search;
        return (
          <div key={node.path}>
            <button
              type="button"
              onClick={() =>
                setCollapsedDirs((prev) => ({ ...prev, [node.path]: !prev[node.path] }))
              }
              style={{ paddingLeft: `${8 + depth * 12}px` }}
              className="w-full py-1 pr-2 text-left text-xs text-slate-700 hover:bg-slate-100 rounded flex items-center gap-1.5 cursor-pointer"
            >
              {collapsed ? (
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              )}
              {collapsed ? (
                <Folder className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              ) : (
                <FolderOpen className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              )}
              <span className="truncate font-medium">{node.name}</span>
            </button>
            {!collapsed && renderTree(node.children, depth + 1)}
          </div>
        );
      }

      const file = codeProject.files[node.path];
      const orig = codeProject.originalFiles[node.path];
      const isModified = !orig || orig.content !== file?.content;
      const isActive = workspace.activeFilePath === node.path;

      return (
        <div
          key={node.path}
          style={{ paddingLeft: `${18 + depth * 12}px` }}
          className={`group pr-1.5 py-1 rounded flex items-center justify-between gap-1 text-xs cursor-pointer ${
            isActive ? 'bg-blue-50 text-blue-800 font-semibold' : 'text-slate-700 hover:bg-slate-100'
          }`}
          onClick={() => onOpenFile(node.path, null)}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <FileIcon filePath={node.path} isBinary={file?.isBinary} />
            <span className="truncate">{node.name}</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {isModified && (
              <span className="text-[10px] font-mono text-amber-600" title="Modified">
                M
              </span>
            )}
            {Object.keys(codeProject.files).length > 1 && (
              <button
                type="button"
                title="Delete file"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteFile(node.path);
                }}
                className="opacity-0 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      );
    });

  const { analysis } = codeProject;

  return (
    <aside className="flex h-full shrink-0 bg-white border-r border-slate-200 z-20 relative">
      {/* 48px Navigation Rail */}
      <nav className="w-12 bg-slate-950 border-r border-slate-800 flex flex-col items-center py-2 gap-1 shrink-0">
        {sections.map((sec) => {
          const Icon = sec.icon;
          const active = workspace.leftOpen && workspace.leftSection === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => handleSelectSection(sec.id)}
              title={sec.label}
              className={`w-9 h-9 rounded-lg flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[9px] font-medium leading-none">{sec.label}</span>
            </button>
          );
        })}
      </nav>

      {workspace.leftOpen && (
        <div
          style={{ width: workspace.leftWidth }}
          className="h-full flex flex-col bg-white overflow-hidden relative"
        >
          <div className="h-9 px-3 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50/80">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
              {sections.find((s) => s.id === workspace.leftSection)?.label}
            </span>
            {workspace.leftSection === 'files' && (
              <button
                type="button"
                onClick={() => setNewFileInputOpen((v) => !v)}
                title="Create new file"
                className="p-1 rounded hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <FilePlus className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
            {/* 1. FILES */}
            {workspace.leftSection === 'files' && (
              <>
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-md border border-slate-200 bg-slate-50">
                  <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter files..."
                    className="w-full text-xs bg-transparent focus:outline-none"
                  />
                </div>

                {newFileInputOpen && (
                  <form onSubmit={handleCreateNewFile} className="flex gap-1">
                    <input
                      type="text"
                      value={newFilePath}
                      onChange={(e) => setNewFilePath(e.target.value)}
                      placeholder="src/components/Card.tsx"
                      className="flex-1 min-w-0 px-2 py-1 text-xs rounded border border-blue-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-2 py-1 rounded bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Add
                    </button>
                  </form>
                )}

                <div className="space-y-0.5">{renderTree(treeNodes)}</div>
              </>
            )}

            {/* 2. COMPONENT STRUCTURE */}
            {workspace.leftSection === 'structure' && (
              <div className="space-y-1.5">
                <div className="text-[11px] text-slate-500">
                  Detected components &amp; modules ({analysis.components.length})
                </div>
                {analysis.components.length === 0 ? (
                  <div className="text-xs text-slate-400 py-4 text-center">
                    No component declarations detected. Inspect HTML files under Files.
                  </div>
                ) : (
                  analysis.components.map((comp) => (
                    <button
                      key={`${comp.file}:${comp.name}:${comp.line}`}
                      type="button"
                      onClick={() => onOpenFile(comp.file, comp.line)}
                      className="w-full text-left p-2 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/30 cursor-pointer"
                    >
                      <div className="text-xs font-semibold text-slate-900">{comp.name}</div>
                      <div className="text-[10px] font-mono text-slate-500 truncate tabular-nums">
                        {comp.file}:{comp.line}
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}

            {/* 3. ROUTES */}
            {workspace.leftSection === 'routes' && (
              <div className="space-y-1.5">
                <div className="text-[11px] text-slate-500">
                  Click a route to navigate the Live Canvas
                </div>
                {analysis.routes.map((rt) => (
                  <div
                    key={rt.path}
                    className={`p-2 rounded-lg border ${
                      workspace.activeRoute === rt.path
                        ? 'border-blue-500 bg-blue-50/50'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onUpdateWorkspace({ activeRoute: rt.path })}
                      className="w-full text-left cursor-pointer"
                    >
                      <div className="text-xs font-mono font-semibold text-slate-900">
                        {rt.path}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">{rt.file}</div>
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* 4. PROJECT ANALYSIS REPORT */}
            {workspace.leftSection === 'analysis' && (
              <div className="space-y-3 text-xs">
                <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 space-y-1">
                  <div className="font-bold text-slate-900">Environment Summary</div>
                  <div className="text-[11px] text-slate-600">
                    Framework: <strong className="text-slate-900">{analysis.frameworkLabel}</strong>
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Build Tool: <strong className="text-slate-900">{analysis.buildTool}</strong>
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Language: <strong className="text-slate-900">{analysis.language}</strong>
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Styling:{' '}
                    <strong className="text-slate-900">
                      {analysis.cssFrameworks.join(', ') || 'None'}
                    </strong>
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Lockfile: <strong className="text-slate-900">{analysis.lockfile || 'None'}</strong>
                  </div>
                  <div className="text-[11px] text-slate-600 truncate">
                    Entry: <strong className="text-slate-900">{analysis.entryFile || 'None'}</strong>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-bold text-slate-700 mb-1">
                    Dependencies ({Object.keys(analysis.dependencies).length})
                  </div>
                  <div className="max-h-36 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
                    {Object.entries(analysis.dependencies).map(([pkg, ver]) => (
                      <div
                        key={pkg}
                        className="px-2 py-1 flex items-center justify-between text-[11px]"
                      >
                        <span className="font-mono text-slate-800 truncate">{pkg}</span>
                        <span className="font-mono text-slate-500 tabular-nums">{ver}</span>
                      </div>
                    ))}
                    {Object.keys(analysis.dependencies).length === 0 && (
                      <div className="px-2 py-2 text-[11px] text-slate-400">
                        No package.json dependencies
                      </div>
                    )}
                  </div>
                </div>

                {analysis.missingDependencies.length > 0 && (
                  <div className="p-2 rounded-lg border border-amber-200 bg-amber-50 text-[11px] text-amber-900 flex items-start gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <strong>Missing from package.json:</strong>{' '}
                      {analysis.missingDependencies.join(', ')}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 5. BACKUPS & RESTORATION */}
            {workspace.leftSection === 'backups' && (
              <div className="space-y-2.5 text-xs">
                <div className="flex gap-1">
                  <input
                    type="text"
                    value={backupLabel}
                    onChange={(e) => setBackupLabel(e.target.value)}
                    placeholder="Backup note..."
                    className="flex-1 min-w-0 px-2 py-1 text-xs rounded border border-slate-300"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onCreateBackup(backupLabel || 'Manual Snapshot');
                      setBackupLabel('');
                    }}
                    className="px-2.5 py-1 rounded bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Save
                  </button>
                </div>

                <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900">Original Import</div>
                    <div className="text-[10px] text-slate-500">
                      {Object.keys(codeProject.originalFiles).length} files preserved verbatim
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRestoreSnapshot('original')}
                    className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Restore</span>
                  </button>
                </div>

                <div className="space-y-1.5">
                  {codeProject.backups.map((bak) => (
                    <div
                      key={bak.id}
                      className="p-2 rounded-lg border border-slate-200 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800 truncate">{bak.label}</div>
                        <div className="text-[10px] text-slate-500 tabular-nums">
                          {new Date(bak.createdAt).toLocaleTimeString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRestoreSnapshot(bak.id)}
                        className="px-2 py-1 rounded border border-slate-300 hover:bg-slate-100 text-[11px] font-medium cursor-pointer"
                      >
                        Restore
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Drag resize handle */}
          <div
            onMouseDown={handleStartResize}
            className="absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-blue-500/60 transition-colors"
          />
        </div>
      )}
    </aside>
  );
}
