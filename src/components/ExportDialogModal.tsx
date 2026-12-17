import React, { useEffect, useMemo, useState } from 'react';
import { SomaliHelpText } from './SomaliHelpText';
import { Check, Download, FileCode2, FileImage, FileJson, FileText, Package, X } from 'lucide-react';
import { exportTokens } from '../engine/DesignTokenManager';
import { resolvePageElementsWithVariables } from '../engine/VariableBindingManager';
import { CanvasElement, DesignTokenExportFormat, ExportFormat, ProjectState, SitemapPage } from '../types/studio';
import { getAbsoluteElementRect, getMultiSelectionBounds } from '../utils/canvasTransforms';
import {
  exportDesignDocumentJson,
  exportElementHtml,
  exportMultipleFramesZip,
  exportProjectAssetsZip,
  exportToAndroidXml,
  renderElementsToSvgString,
  renderFrameToSvgString,
  renderPageToSvgString,
  sanitizeSlug,
  svgStringToRasterBlob,
  svgsToPdfBlob,
} from '../utils/exportEngine';
import { exportCrossPlatformProjectZip, saveExportedFile } from '../utils/projectStorage';

export type ExportScope = 'selected' | 'page' | 'frame' | 'multi_frame' | 'assets' | 'tokens' | 'project';
type ExportFormatChoice = ExportFormat | 'zip_bundle' | 'tokens_json' | 'tokens_css' | 'tokens_android_xml';

interface ExportDialogModalProps {
  open: boolean;
  project: ProjectState;
  activePage: SitemapPage;
  selectedElements: CanvasElement[];
  artboardWidth: number;
  artboardHeight: number;
  initialScope?: ExportScope;
  onClose: () => void;
}

const FORMAT_OPTIONS: {
  id: ExportFormatChoice;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'png', label: 'PNG', desc: 'Lossless raster image', icon: FileImage },
  { id: 'jpeg', label: 'JPEG', desc: 'Compressed photo image', icon: FileImage },
  { id: 'svg', label: 'SVG', desc: 'Scalable vector markup', icon: FileCode2 },
  { id: 'pdf', label: 'PDF', desc: 'Single or multi-page document', icon: FileText },
  { id: 'android_xml', label: 'Android XML', desc: 'ConstraintLayout / LinearLayout', icon: FileCode2 },
  { id: 'html', label: 'HTML', desc: 'Standalone snippet', icon: FileCode2 },
  { id: 'json', label: 'Design JSON', desc: 'Structured document data', icon: FileJson },
  { id: 'zip_bundle', label: 'ZIP Bundle', desc: 'Portable Forma archive', icon: Package },
  { id: 'tokens_css', label: 'CSS Variables', desc: 'Custom properties + modes', icon: FileCode2 },
  { id: 'tokens_json', label: 'Tokens JSON', desc: 'W3C DTCG-style tokens & aliases', icon: FileJson },
  { id: 'tokens_android_xml', label: 'Android XML', desc: 'colors, dimens, strings, bools', icon: FileCode2 },
];

export const ExportDialogModal: React.FC<ExportDialogModalProps> = ({
  open,
  project,
  activePage,
  selectedElements,
  artboardWidth,
  artboardHeight,
  initialScope,
  onClose,
}) => {
  const frames = useMemo(
    () => activePage.elements.filter((el) => el.type === 'frame').sort((a, b) => a.zIndex - b.zIndex),
    [activePage.elements]
  );

  const [scope, setScope] = useState<ExportScope>(() =>
    initialScope || (selectedElements.length > 0 ? 'selected' : 'page')
  );
  const [format, setFormat] = useState<ExportFormatChoice>('png');
  const [scale, setScale] = useState<1 | 2 | 3>(2);
  const [selectedFrameId, setSelectedFrameId] = useState<string>('');
  const [checkedFrameIds, setCheckedFrameIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setDoneMsg(null);
    setScope(initialScope || (selectedElements.length > 0 ? 'selected' : 'page'));
    if (frames.length > 0) {
      setSelectedFrameId((prev) => (frames.some((f) => f.id === prev) ? prev : frames[0].id));
      setCheckedFrameIds((prev) => {
        const valid = prev.filter((id) => frames.some((f) => f.id === id));
        return valid.length > 0 ? valid : frames.map((f) => f.id);
      });
    }
  }, [open, initialScope, selectedElements.length, frames]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onClose]);

  const availableFormats = useMemo(() => {
    if (scope === 'tokens') {
      return FORMAT_OPTIONS.filter(
        (f) => f.id === 'tokens_css' || f.id === 'tokens_json' || f.id === 'tokens_android_xml'
      );
    }
    if (scope === 'assets') {
      return FORMAT_OPTIONS.filter((f) => f.id === 'zip_bundle');
    }
    if (scope === 'project') {
      return FORMAT_OPTIONS.filter((f) => f.id === 'pdf' || f.id === 'json' || f.id === 'zip_bundle');
    }
    if (scope === 'multi_frame') {
      return FORMAT_OPTIONS.filter(
        (f) => f.id === 'png' || f.id === 'jpeg' || f.id === 'svg' || f.id === 'pdf' || f.id === 'android_xml' || f.id === 'json'
      );
    }
    return FORMAT_OPTIONS.filter((f) => {
      if (f.id === 'zip_bundle' || f.id.startsWith('tokens_')) return false;
      if (f.id === 'html') return scope === 'selected' && selectedElements.length === 1;
      return true;
    });
  }, [scope, selectedElements.length]);

  useEffect(() => {
    if (!availableFormats.some((f) => f.id === format)) {
      setFormat(availableFormats[0]?.id || 'png');
    }
  }, [availableFormats, format]);

  if (!open) return null;

  const isDark = project.designSystem.themeMode === 'dark' || project.designSystem.visualStyles.includes('dark_ui');
  const pageBg = activePage.backgroundColor || project.designSystem.backgroundColor || (isDark ? '#0B1120' : '#FFFFFF');
  const slugBase = sanitizeSlug(project.metadata.name, 'forma-design');
  const showScale = format === 'png' || format === 'jpeg' || format === 'svg' || format === 'pdf';

  const saveAndAnnounce = async (blob: Blob, filename: string, suffix = '', base64?: string) => {
    const res = await saveExportedFile(blob, filename, base64);
    const base = res.native ? `Saved to ${res.savedPath}` : `Exported ${filename}`;
    setDoneMsg(suffix ? `${base} ${suffix}` : base);
  };

  const handleExport = async () => {
    setBusy(true);
    setError(null);
    setDoneMsg(null);
    try {
      if (scope === 'tokens') {
        const tokenFmt: DesignTokenExportFormat =
          format === 'tokens_css' ? 'css' : format === 'tokens_android_xml' ? 'android_xml' : 'json';
        const { content, mime, ext } = exportTokens(project, tokenFmt);
        const filename = `${slugBase}-tokens.${ext}`;
        await saveAndAnnounce(new Blob([content], { type: mime }), filename);
        return;
      }

      const resolvePage = (pg: SitemapPage): SitemapPage => {
        const map = resolvePageElementsWithVariables(pg.elements, project, pg);
        return { ...pg, elements: pg.elements.map((el) => map.get(el.id) || el) };
      };
      const resolvedActivePage = resolvePage(activePage);
      const resolvedById = new Map(resolvedActivePage.elements.map((el) => [el.id, el]));
      const resolvedSelected = selectedElements.map((el) => resolvedById.get(el.id) || el);
      const resolvedFrames = frames.map((f) => resolvedById.get(f.id) || f);

      if (scope === 'assets') {
        const { blob, filename, imageCount, vectorCount } = await exportProjectAssetsZip(project);
        await saveAndAnnounce(
          blob,
          filename,
          `(${imageCount} ${imageCount === 1 ? 'image' : 'images'}, ${vectorCount} ${vectorCount === 1 ? 'vector' : 'vectors'}, tokens)`
        );
        return;
      }

      if (scope === 'project') {
        if (format === 'pdf') {
          const orderedPages = [...project.pages].sort((a, b) => a.order - b.order);
          const rendered = orderedPages.map((rawPg) => {
            const pg = resolvePage(rawPg);
            const maxBottom = pg.elements.reduce((m, el) => {
              const abs = getAbsoluteElementRect(pg.elements, el);
              return Math.max(m, abs.y + el.frame.height + 120);
            }, 820);
            const pgHeight = Math.max(project.metadata.orientation === 'portrait' ? 860 : 920, maxBottom);
            const bg = pg.backgroundColor || project.designSystem.backgroundColor || (isDark ? '#0B1120' : '#FFFFFF');
            return {
              ...renderPageToSvgString(pg, project.designSystem, artboardWidth, pgHeight, 1),
              background: bg,
            };
          });
          const pdfBlob = await svgsToPdfBlob(rendered, scale);
          const filename = `${slugBase}-${orderedPages.length}p.pdf`;
          await saveAndAnnounce(pdfBlob, filename);
        } else if (format === 'zip_bundle') {
          const { blob, filename, base64 } = await exportCrossPlatformProjectZip(project);
          await saveAndAnnounce(blob, filename, '', base64);
        } else {
          const blob = exportDesignDocumentJson(project);
          const filename = `${slugBase}.forma.json`;
          await saveAndAnnounce(blob, filename);
        }
        return;
      }

      if (scope === 'multi_frame') {
        const chosen = resolvedFrames.filter((f) => checkedFrameIds.includes(f.id));
        if (chosen.length === 0) {
          setError('Select at least one frame to export.');
          return;
        }
        if (format === 'pdf') {
          const rendered = chosen.map((f) => ({
            ...renderFrameToSvgString(f, resolvedActivePage.elements, project.designSystem, 1),
            background: f.appearance.background && f.appearance.background.startsWith('#') ? f.appearance.background : '#FFFFFF',
          }));
          const pdfBlob = await svgsToPdfBlob(rendered, scale);
          const filename = `${slugBase}-frames-${chosen.length}.pdf`;
          await saveAndAnnounce(pdfBlob, filename);
          return;
        }
        const zipFmt = format as Exclude<ExportFormat, 'pdf' | 'html'>;
        const { blob, filename } = await exportMultipleFramesZip(
          chosen,
          resolvedActivePage.elements,
          project.designSystem,
          zipFmt,
          scale
        );
        await saveAndAnnounce(blob, filename);
        return;
      }

      // Single SVG-backed scope: selected, frame, or active page
      let targetRoots: CanvasElement[] = resolvedActivePage.elements.filter((e) => !e.parentId);
      let label = sanitizeSlug(resolvedActivePage.name, 'page');
      let svgData: { svg: string; width: number; height: number };
      let bg = pageBg;

      if (scope === 'selected') {
        if (resolvedSelected.length === 0) {
          setError('Select at least one element on the canvas.');
          return;
        }
        targetRoots = resolvedSelected;
        label = sanitizeSlug(resolvedSelected.length === 1 ? resolvedSelected[0].name : `selection-${resolvedSelected.length}`, 'selection');
        if (resolvedSelected.length === 1) {
          svgData = renderFrameToSvgString(resolvedSelected[0], resolvedActivePage.elements, project.designSystem, format === 'svg' ? scale : 1);
          if (resolvedSelected[0].appearance.background.startsWith('#')) {
            bg = resolvedSelected[0].appearance.background;
          }
        } else {
          const bounds = getMultiSelectionBounds(
            resolvedSelected.map((e) => getAbsoluteElementRect(resolvedActivePage.elements, e))
          )!;
          const svg = renderElementsToSvgString(
            resolvedSelected,
            resolvedActivePage.elements,
            { width: bounds.width, height: bounds.height, originX: bounds.x, originY: bounds.y, scale: format === 'svg' ? scale : 1, title: label },
            project.designSystem
          );
          svgData = { svg, width: Math.round(bounds.width), height: Math.round(bounds.height) };
        }
      } else if (scope === 'frame') {
        const frame = resolvedFrames.find((f) => f.id === selectedFrameId) || resolvedFrames[0];
        if (!frame) {
          setError('No frame elements exist on this page yet.');
          return;
        }
        targetRoots = [frame];
        label = sanitizeSlug(frame.name, 'frame');
        svgData = renderFrameToSvgString(frame, resolvedActivePage.elements, project.designSystem, format === 'svg' ? scale : 1);
        if (frame.appearance.background.startsWith('#')) bg = frame.appearance.background;
      } else {
        svgData = renderPageToSvgString(resolvedActivePage, project.designSystem, artboardWidth, artboardHeight, format === 'svg' ? scale : 1);
      }

      if (format === 'svg') {
        const filename = `${label}@${scale}x.svg`;
        await saveAndAnnounce(new Blob([svgData.svg], { type: 'image/svg+xml;charset=utf-8' }), filename);
      } else if (format === 'png' || format === 'jpeg') {
        const { blob } = await svgStringToRasterBlob(svgData.svg, svgData.width, svgData.height, format, scale, bg);
        const filename = `${label}@${scale}x.${format}`;
        await saveAndAnnounce(blob, filename);
      } else if (format === 'pdf') {
        const pdfBlob = await svgsToPdfBlob([{ ...svgData, background: bg }], scale);
        const filename = `${label}.pdf`;
        await saveAndAnnounce(pdfBlob, filename);
      } else if (format === 'android_xml') {
        const xml = exportToAndroidXml(targetRoots, resolvedActivePage.elements, { background: bg });
        const filename = `layout_${label.replace(/-/g, '_')}.xml`;
        await saveAndAnnounce(new Blob([xml], { type: 'application/xml;charset=utf-8' }), filename);
      } else if (format === 'html' && resolvedSelected.length === 1) {
        const html = exportElementHtml(resolvedSelected[0]);
        const filename = `${label}.html`;
        await saveAndAnnounce(new Blob([html], { type: 'text/html;charset=utf-8' }), filename);
      } else {
        const payload = scope === 'page' ? activePage : targetRoots.length === 1 ? targetRoots[0] : targetRoots;
        const filename = `${label}.json`;
        await saveAndAnnounce(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), filename);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed. Try another format.');
    } finally {
      setBusy(false);
    }
  };

  const scopeButtons: { id: ExportScope; label: string; disabled?: boolean }[] = [
    { id: 'selected', label: `Selected (${selectedElements.length})`, disabled: selectedElements.length === 0 },
    { id: 'page', label: 'Active Page' },
    { id: 'frame', label: `Frame (${frames.length})`, disabled: frames.length === 0 },
    { id: 'multi_frame', label: 'Multi-Frame', disabled: frames.length === 0 },
    { id: 'assets', label: 'Assets' },
    { id: 'tokens', label: 'Tokens' },
    { id: 'project', label: 'Full Project' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Export design assets"
      className="fixed inset-0 z-[80] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3"
      onClick={() => !busy && onClose()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-[#181A1F] border border-[#323744] text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
      >
        <SomaliHelpText helpId="export_dialog" className="px-4 pt-2 pb-1 text-[#94A3B8]"/>
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#2A2E38]">
          <div>
            <h2 className="text-sm font-semibold text-white">Export Design</h2>
            <p className="text-[11px] text-[#94A3B8]">
              {project.metadata.name} · {activePage.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close export dialog"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#94A3B8] hover:text-white hover:bg-[#272B35]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto studio-scroll">
          {/* Scope */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">Scope</div>
            <div className="flex flex-wrap gap-1.5">
              {scopeButtons.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  disabled={b.disabled}
                  onClick={() => setScope(b.id)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-medium border transition-colors ${
                    scope === b.id
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : b.disabled
                      ? 'bg-[#121419] border-[#242832] text-[#4B5563] cursor-not-allowed'
                      : 'bg-[#111318] border-[#2D313B] text-slate-200 hover:bg-[#252932]'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          {/* Single frame picker */}
          {scope === 'frame' && frames.length > 0 && (
            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                Target Frame
              </label>
              <select
                value={selectedFrameId}
                onChange={(e) => setSelectedFrameId(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#111318] border border-[#2D313B] text-xs text-white"
              >
                {frames.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({Math.round(f.frame.width)}×{Math.round(f.frame.height)})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Multi-frame checklist */}
          {scope === 'multi_frame' && frames.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                  Frames ({checkedFrameIds.length}/{frames.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setCheckedFrameIds(checkedFrameIds.length === frames.length ? [] : frames.map((f) => f.id))
                  }
                  className="text-[11px] text-blue-400 hover:text-blue-300 font-medium"
                >
                  {checkedFrameIds.length === frames.length ? 'Clear all' : 'Select all'}
                </button>
              </div>
              <div className="max-h-36 overflow-y-auto rounded-lg border border-[#2D313B] bg-[#111318] divide-y divide-[#222630]">
                {frames.map((f) => {
                  const checked = checkedFrameIds.includes(f.id);
                  return (
                    <label
                      key={f.id}
                      className="flex items-center justify-between px-3 py-2 text-xs cursor-pointer hover:bg-[#1B1F27]"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setCheckedFrameIds((prev) =>
                              prev.includes(f.id) ? prev.filter((id) => id !== f.id) : [...prev, f.id]
                            )
                          }
                          className="accent-blue-600"
                        />
                        <span className="truncate">{f.name}</span>
                      </span>
                      <span className="text-[10px] font-mono text-[#94A3B8] tabular-nums shrink-0">
                        {Math.round(f.frame.width)}×{Math.round(f.frame.height)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Format */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">Format</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {availableFormats.map((f) => {
                const Icon = f.icon;
                const active = format === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFormat(f.id)}
                    className={`p-2.5 rounded-xl border text-left transition-colors ${
                      active
                        ? 'bg-blue-600/20 border-blue-500 text-white'
                        : 'bg-[#111318] border-[#2D313B] text-slate-200 hover:bg-[#222630]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <Icon className="w-3.5 h-3.5 text-blue-400" />
                      <span>{f.label}</span>
                    </div>
                    <div className="text-[10px] text-[#94A3B8] mt-0.5 leading-snug">{f.desc}</div>
                  </button>
                );
              })}
            </div>
            {scope === 'multi_frame' && format !== 'pdf' && (
              <p className="text-[11px] text-[#94A3B8]">
                Multiple frames are packaged into a single ZIP archive. Choose PDF for a multi-page document.
              </p>
            )}
            {scope === 'assets' && (
              <p className="text-[11px] text-[#94A3B8]">
                Exports embedded images, standalone vector SVGs, and design-tokens.json in one ZIP archive.
              </p>
            )}
            {scope === 'project' && format === 'pdf' && (
              <p className="text-[11px] text-[#94A3B8]">
                Exports all {project.pages.length} {project.pages.length === 1 ? 'page' : 'pages'} into a single multi-page PDF document.
              </p>
            )}
          </div>

          {/* Scale */}
          {showScale && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">Scale</div>
              <div className="grid grid-cols-3 gap-1.5">
                {([1, 2, 3] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setScale(s)}
                    className={`min-h-[36px] rounded-lg text-xs font-mono font-semibold border ${
                      scale === s
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-[#111318] border-[#2D313B] text-slate-300 hover:bg-[#222630]'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-lg bg-rose-500/15 border border-rose-500/40 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}
          {doneMsg && (
            <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/40 px-3 py-2 text-xs text-emerald-200 flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span className="truncate">{doneMsg}</span>
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t border-[#2A2E38] flex items-center justify-end gap-2 bg-[#14161B]">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="min-h-[40px] px-4 rounded-lg text-xs font-medium text-slate-300 hover:bg-[#252932]"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => void handleExport()}
            disabled={busy}
            className="min-h-[40px] px-4 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>{busy ? 'Exporting...' : `Export ${format === 'zip_bundle' ? 'ZIP' : format.replace('_', ' ').toUpperCase()}`}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
