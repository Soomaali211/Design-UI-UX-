import { useEffect, useRef, useState } from 'react';
import Editor, { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import editorWorker from 'monaco-editor/editor/editor.worker?worker';
import jsonWorker from 'monaco-editor/language/json/json.worker?worker';
import cssWorker from 'monaco-editor/language/css/css.worker?worker';
import htmlWorker from 'monaco-editor/language/html/html.worker?worker';
import tsWorker from 'monaco-editor/language/typescript/ts.worker?worker';
import { CodeDiagnostic } from '../../types/studio';

// Configure Monaco offline workers for Electron, Capacitor Android, and Web without external CDN calls
if (typeof self !== 'undefined' && !(self as unknown as { MonacoEnvironment?: unknown }).MonacoEnvironment) {
  (self as unknown as { MonacoEnvironment: unknown }).MonacoEnvironment = {
    getWorker(_workerId: string, label: string) {
      if (label === 'json') return new jsonWorker();
      if (label === 'css' || label === 'scss' || label === 'less') return new cssWorker();
      if (label === 'html' || label === 'handlebars' || label === 'razor') return new htmlWorker();
      if (label === 'typescript' || label === 'javascript') return new tsWorker();
      return new editorWorker();
    },
  };
}

loader.config({ monaco });

interface Props {
  filePath: string;
  value: string;
  targetLine: number | null;
  diagnostics: CodeDiagnostic[];
  onChange: (next: string) => void;
}

function resolveMonacoLanguage(filePath: string): string {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.tsx') || lower.endsWith('.ts')) return 'typescript';
  if (lower.endsWith('.jsx') || lower.endsWith('.js') || lower.endsWith('.mjs')) return 'javascript';
  if (lower.endsWith('.css')) return 'css';
  if (lower.endsWith('.scss')) return 'scss';
  if (lower.endsWith('.html') || lower.endsWith('.htm') || lower.endsWith('.vue')) return 'html';
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.md')) return 'markdown';
  if (lower.endsWith('.svg') || lower.endsWith('.xml')) return 'xml';
  return 'plaintext';
}

export function MonacoCodeEditor({ filePath, value, targetLine, diagnostics, onChange }: Props) {
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const [wordWrap, setWordWrap] = useState<'on' | 'off'>('on');
  const [isMobileWidth, setIsMobileWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobileWidth(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!targetLine || !editorRef.current) return;
    editorRef.current.revealLineInCenter(targetLine);
    editorRef.current.setPosition({ lineNumber: targetLine, column: 1 });
    editorRef.current.focus();
  }, [targetLine, filePath]);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const model = editor.getModel();
    if (!model) return;

    const markers: monaco.editor.IMarkerData[] = diagnostics
      .filter((d) => d.file === filePath && d.line)
      .map((d) => ({
        severity:
          d.severity === 'error' ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning,
        message: d.message,
        startLineNumber: d.line || 1,
        startColumn: d.column || 1,
        endLineNumber: d.line || 1,
        endColumn: (d.column || 1) + 12,
      }));
    monaco.editor.setModelMarkers(model, 'forma-diagnostics', markers);
  }, [diagnostics, filePath]);

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-950 overflow-hidden">
      <div className="h-8 px-3 bg-slate-900/80 border-b border-slate-800 flex items-center justify-between text-[11px] text-slate-400 shrink-0">
        <span className="font-mono truncate">
          {filePath} · {resolveMonacoLanguage(filePath)}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setWordWrap((w) => (w === 'on' ? 'off' : 'on'))}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] whitespace-nowrap cursor-pointer"
          >
            Wrap: {wordWrap === 'on' ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            onClick={() => {
              void editorRef.current?.getAction('editor.action.formatDocument')?.run();
            }}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] whitespace-nowrap cursor-pointer"
          >
            Format
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0">
        <Editor
          path={filePath}
          language={resolveMonacoLanguage(filePath)}
          value={value}
          theme="vs-dark"
          onMount={(editor) => {
            editorRef.current = editor;
            if (targetLine) {
              editor.revealLineInCenter(targetLine);
              editor.setPosition({ lineNumber: targetLine, column: 1 });
            }
          }}
          onChange={(nextVal) => {
            if (typeof nextVal === 'string') {
              onChange(nextVal);
            }
          }}
          options={{
            fontSize: isMobileWidth ? 14 : 13,
            lineHeight: 20,
            minimap: { enabled: !isMobileWidth },
            wordWrap,
            tabSize: 2,
            automaticLayout: true,
            scrollBeyondLastLine: false,
            smoothScrolling: true,
            padding: { top: 10, bottom: 10 },
            quickSuggestions: !isMobileWidth,
          }}
        />
      </div>
    </div>
  );
}
