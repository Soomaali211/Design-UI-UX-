import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, Code2, ExternalLink, Layers, X } from 'lucide-react';
import {
  CodeProjectConfig,
  CodeStudioWorkspaceState,
  InspectedCssRule,
  InspectedElementInfo,
} from '../../types/studio';
import {
  findMatchedCssRules,
  updateCssRuleDeclaration,
  updateElementSourceAttribute,
} from '../../utils/sourceSyncEngine';

interface Props {
  codeProject: CodeProjectConfig;
  workspace: CodeStudioWorkspaceState;
  selectedElement: InspectedElementInfo | null;
  onUpdateWorkspace: (patch: Partial<CodeStudioWorkspaceState>) => void;
  onGoToSource: (filePath: string, line: number | null) => void;
  onPatchSourceFile: (filePath: string, nextContent: string, summary: string) => void;
}

export function CodePropertiesInspector({
  codeProject,
  workspace,
  selectedElement,
  onUpdateWorkspace,
  onGoToSource,
  onPatchSourceFile,
}: Props) {
  const [textDraft, setTextDraft] = useState('');
  const [classDraft, setClassDraft] = useState('');
  const [bgDraft, setBgDraft] = useState('');
  const [colorDraft, setColorDraft] = useState('');
  const [fontSizeDraft, setFontSizeDraft] = useState('');
  const [paddingDraft, setPaddingDraft] = useState('');
  const [radiusDraft, setRadiusDraft] = useState('');
  const [syncNotice, setSyncNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    setSyncNotice(null);
    if (!selectedElement) return;
    setTextDraft(selectedElement.textContent || '');
    setClassDraft(selectedElement.className || '');
    setBgDraft(selectedElement.inlineStyle['background-color'] || selectedElement.inlineStyle.background || '');
    setColorDraft(selectedElement.inlineStyle.color || '');
    setFontSizeDraft(selectedElement.inlineStyle['font-size'] || selectedElement.computedStyles.fontSize);
    setPaddingDraft(selectedElement.inlineStyle.padding || selectedElement.computedStyles.padding);
    setRadiusDraft(
      selectedElement.inlineStyle['border-radius'] || selectedElement.computedStyles.borderRadius
    );
  }, [selectedElement]);

  if (!workspace.rightOpen) return null;

  const matchedRules: InspectedCssRule[] = selectedElement
    ? findMatchedCssRules(
        codeProject.files,
        selectedElement.tagName,
        selectedElement.idAttr,
        selectedElement.className
      )
    : [];

  const handleStartResize = (e: React.MouseEvent) => {
    e.preventDefault();
    draggingRef.current = true;
    const startX = e.clientX;
    const startW = workspace.rightWidth;
    const onMove = (ev: MouseEvent) => {
      if (!draggingRef.current) return;
      onUpdateWorkspace({
        rightWidth: Math.max(260, Math.min(440, startW + (startX - ev.clientX))),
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

  const applyElementPatch = (
    update:
      | { kind: 'text'; value: string }
      | { kind: 'className'; value: string }
      | { kind: 'inlineStyle'; prop: string; value: string }
  ) => {
    if (!selectedElement) return;
    const res = updateElementSourceAttribute(codeProject.files, selectedElement, update);
    if (res.ok && res.filePath && res.nextContent !== undefined) {
      onPatchSourceFile(res.filePath, res.nextContent, res.summary || 'Updated source');
      setSyncNotice({ ok: true, text: res.summary || 'Source file updated & rebuilt' });
    } else {
      setSyncNotice({
        ok: false,
        text: res.limitationReason || 'Unable to safely map this change to static source code.',
      });
    }
  };

  const applyCssRulePatch = (rule: InspectedCssRule, prop: string, val: string) => {
    const res = updateCssRuleDeclaration(codeProject.files, rule, prop, val);
    if (res.ok && res.filePath && res.nextContent !== undefined) {
      onPatchSourceFile(res.filePath, res.nextContent, res.summary || 'Updated CSS rule');
      setSyncNotice({ ok: true, text: res.summary || 'CSS rule updated' });
    } else {
      setSyncNotice({
        ok: false,
        text: res.limitationReason || 'Could not update CSS rule safely.',
      });
    }
  };

  return (
    <aside
      style={{ width: workspace.rightWidth }}
      className="h-full shrink-0 bg-white border-l border-slate-200 flex flex-col relative z-20 overflow-hidden"
    >
      <div
        onMouseDown={handleStartResize}
        className="absolute top-0 left-0 w-1 h-full cursor-col-resize hover:bg-blue-500/60 transition-colors"
      />

      <div className="h-9 px-3 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50/80">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
          Source &amp; Style Inspector
        </span>
        <button
          type="button"
          onClick={() => onUpdateWorkspace({ rightOpen: false })}
          className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
        {!selectedElement ? (
          <div className="py-8 px-3 text-center space-y-2">
            <Layers className="w-7 h-7 text-slate-300 mx-auto" />
            <div className="font-semibold text-slate-700">No Canvas Element Selected</div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              In <strong>Design Mode</strong>, click any element in the live rendered Canvas to
              inspect its component, source location, CSS rules, computed styles, and sync changes
              back to source code.
            </p>
          </div>
        ) : (
          <>
            {/* Element Identity & Go To Source */}
            <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                    {selectedElement.componentName}
                  </div>
                  <div className="font-mono font-bold text-sm text-slate-900 truncate">
                    &lt;{selectedElement.tagName}&gt;
                    {selectedElement.idAttr ? `#${selectedElement.idAttr}` : ''}
                  </div>
                </div>
                {selectedElement.sourceFile && (
                  <button
                    type="button"
                    onClick={() =>
                      onGoToSource(selectedElement.sourceFile!, selectedElement.sourceLine)
                    }
                    className="px-2 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Code2 className="w-3 h-3" />
                    <span>Go To Source</span>
                  </button>
                )}
              </div>

              <div className="text-[11px] font-mono text-slate-600 tabular-nums">
                {selectedElement.sourceFile
                  ? `${selectedElement.sourceFile}:${selectedElement.sourceLine || 1}${
                      selectedElement.sourceColumn ? `:${selectedElement.sourceColumn}` : ''
                    }`
                  : 'Dynamic / unmapped runtime node'}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200 text-[11px]">
                <div>
                  <span className="text-slate-400 block">Dimensions</span>
                  <span className="font-mono font-semibold text-slate-800 tabular-nums">
                    {selectedElement.rect.width} × {selectedElement.rect.height} px
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Parent</span>
                  <span className="font-mono text-slate-700 truncate block">
                    {selectedElement.parentSummary || 'root'}
                  </span>
                </div>
              </div>

              {selectedElement.childrenSummary.length > 0 && (
                <div className="text-[10px] text-slate-500 truncate">
                  Children: <span className="font-mono">{selectedElement.childrenSummary.join(', ')}</span>
                </div>
              )}
            </div>

            {syncNotice && (
              <div
                className={`p-2.5 rounded-lg border text-[11px] flex items-start gap-2 ${
                  syncNotice.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                {syncNotice.ok ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                )}
                <span>{syncNotice.text}</span>
              </div>
            )}

            {/* Text & Class Source Sync */}
            <div className="space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Source Attributes
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Text Content
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={textDraft}
                    onChange={(e) => setTextDraft(e.target.value)}
                    placeholder="(No direct text)"
                    className="flex-1 min-w-0 px-2 py-1 text-xs rounded border border-slate-300 focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => applyElementPatch({ kind: 'text', value: textDraft })}
                    className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    Sync
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  CSS Classes
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={classDraft}
                    onChange={(e) => setClassDraft(e.target.value)}
                    className="flex-1 min-w-0 px-2 py-1 text-xs font-mono rounded border border-slate-300 focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => applyElementPatch({ kind: 'className', value: classDraft })}
                    className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    Sync
                  </button>
                </div>
              </div>
            </div>

            {/* Matched CSS Rules in Stylesheets */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Matched CSS Rules ({matchedRules.length})
              </div>
              {matchedRules.length === 0 ? (
                <div className="text-[11px] text-slate-400">
                  No matching rule blocks in project .css files (styles may come from utility classes
                  or inline styles).
                </div>
              ) : (
                matchedRules.map((rule) => (
                  <div
                    key={`${rule.file}:${rule.line}:${rule.selector}`}
                    className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-blue-700 truncate">
                        {rule.selector}
                      </span>
                      <button
                        type="button"
                        onClick={() => onGoToSource(rule.file, rule.line)}
                        className="text-[10px] font-mono text-slate-500 hover:text-blue-600 flex items-center gap-0.5 shrink-0 cursor-pointer"
                      >
                        <span>
                          {rule.file}:{rule.line}
                        </span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </button>
                    </div>
                    <div className="space-y-1">
                      {Object.entries(rule.declarations).map(([prop, val]) => (
                        <div key={prop} className="grid grid-cols-5 gap-1 items-center">
                          <span className="col-span-2 font-mono text-[11px] text-slate-600 truncate">
                            {prop}
                          </span>
                          <input
                            type="text"
                            defaultValue={val}
                            onBlur={(e) => {
                              if (e.target.value.trim() && e.target.value !== val) {
                                applyCssRulePatch(rule, prop, e.target.value.trim());
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                const v = (e.target as HTMLInputElement).value.trim();
                                if (v && v !== val) applyCssRulePatch(rule, prop, v);
                              }
                            }}
                            className="col-span-3 px-1.5 py-0.5 text-[11px] font-mono rounded border border-slate-200 bg-white focus:outline-none focus:border-blue-500"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Inline Style Sync */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Inline Style Overrides
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-500">Background</label>
                  <div className="flex gap-1 mt-0.5">
                    <input
                      type="text"
                      value={bgDraft}
                      onChange={(e) => setBgDraft(e.target.value)}
                      placeholder="#ffffff"
                      className="w-full px-1.5 py-1 text-[11px] font-mono rounded border border-slate-200"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        bgDraft &&
                        applyElementPatch({
                          kind: 'inlineStyle',
                          prop: 'background-color',
                          value: bgDraft,
                        })
                      }
                      className="px-1.5 rounded bg-slate-800 text-white text-[10px] cursor-pointer"
                    >
                      Set
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-slate-500">Text Color</label>
                  <div className="flex gap-1 mt-0.5">
                    <input
                      type="text"
                      value={colorDraft}
                      onChange={(e) => setColorDraft(e.target.value)}
                      placeholder="#0f172a"
                      className="w-full px-1.5 py-1 text-[11px] font-mono rounded border border-slate-200"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        colorDraft &&
                        applyElementPatch({ kind: 'inlineStyle', prop: 'color', value: colorDraft })
                      }
                      className="px-1.5 rounded bg-slate-800 text-white text-[10px] cursor-pointer"
                    >
                      Set
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-slate-500">Font Size</label>
                  <div className="flex gap-1 mt-0.5">
                    <input
                      type="text"
                      value={fontSizeDraft}
                      onChange={(e) => setFontSizeDraft(e.target.value)}
                      className="w-full px-1.5 py-1 text-[11px] font-mono rounded border border-slate-200"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        fontSizeDraft &&
                        applyElementPatch({
                          kind: 'inlineStyle',
                          prop: 'font-size',
                          value: fontSizeDraft,
                        })
                      }
                      className="px-1.5 rounded bg-slate-800 text-white text-[10px] cursor-pointer"
                    >
                      Set
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-slate-500">Padding</label>
                  <div className="flex gap-1 mt-0.5">
                    <input
                      type="text"
                      value={paddingDraft}
                      onChange={(e) => setPaddingDraft(e.target.value)}
                      className="w-full px-1.5 py-1 text-[11px] font-mono rounded border border-slate-200"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        paddingDraft &&
                        applyElementPatch({
                          kind: 'inlineStyle',
                          prop: 'padding',
                          value: paddingDraft,
                        })
                      }
                      className="px-1.5 rounded bg-slate-800 text-white text-[10px] cursor-pointer"
                    >
                      Set
                    </button>
                  </div>
                </div>

                <div className="col-span-2">
                  <label className="text-[10px] text-slate-500">Border Radius</label>
                  <div className="flex gap-1 mt-0.5">
                    <input
                      type="text"
                      value={radiusDraft}
                      onChange={(e) => setRadiusDraft(e.target.value)}
                      className="w-full px-1.5 py-1 text-[11px] font-mono rounded border border-slate-200"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        radiusDraft &&
                        applyElementPatch({
                          kind: 'inlineStyle',
                          prop: 'border-radius',
                          value: radiusDraft,
                        })
                      }
                      className="px-2 rounded bg-slate-800 text-white text-[10px] cursor-pointer"
                    >
                      Set
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Computed Styles Readout */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Computed Browser Styles
              </div>
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 text-[11px]">
                {Object.entries(selectedElement.computedStyles).map(([k, v]) => (
                  <div key={k} className="px-2 py-1 flex items-center justify-between gap-2">
                    <span className="font-mono text-slate-500">{k}</span>
                    <span className="font-mono text-slate-800 truncate max-w-[155px] tabular-nums">
                      {v}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
