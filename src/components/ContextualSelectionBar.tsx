import React from 'react';
import {
  AlignCenter,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignLeft,
  AlignRight,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  Copy,
  Download,
  Group,
  LayoutGrid,
  Lock,
  PenTool,
  RotateCw,
  Scissors,
  SlidersHorizontal,
  Trash2,
  Ungroup,
  Unlock,
} from 'lucide-react';
import { CanvasElement, FontFamilyOption } from '../types/studio';
import { normalizeAngle } from '../utils/canvasTransforms';
import { SomaliHelpText } from './SomaliHelpText';

interface ContextualSelectionBarProps {
  selectedElements: CanvasElement[];
  isWide: boolean;
  editingVectorId?: string | null;
  onUpdateElements: (ids: string[], updater: (el: CanvasElement) => CanvasElement) => void;
  onResizeFrame?: (id: string, frame: Partial<CanvasElement['frame']>) => void;
  onToggleEditVector?: (id: string) => void;
  onAlign: (alignment: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void;
  onDistribute: (axis: 'horizontal' | 'vertical') => void;
  onGroup: () => void;
  onUngroup: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onOpenInspector: () => void;
  onQuickExport: () => void;
}

const FONT_OPTIONS: FontFamilyOption[] = [
  'Plus Jakarta Sans',
  'Inter',
  'Roboto',
  'JetBrains Mono',
  'Playfair Display',
  'System UI',
];

function toHexColor(raw: string | undefined, fallback = '#2563EB'): string {
  const s = (raw || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s;
  if (/^#[0-9a-fA-F]{8}$/.test(s)) return s.slice(0, 7);
  if (/^#[0-9a-fA-F]{3}$/.test(s)) return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  return fallback;
}

export const ContextualSelectionBar: React.FC<ContextualSelectionBarProps> = ({
  selectedElements,
  isWide,
  editingVectorId,
  onUpdateElements,
  onResizeFrame,
  onToggleEditVector,
  onAlign,
  onDistribute,
  onGroup,
  onUngroup,
  onDuplicate,
  onDelete,
  onOpenInspector,
  onQuickExport,
}) => {
  if (selectedElements.length === 0) return null;

  const isMulti = selectedElements.length >= 2;
  const single = selectedElements.length === 1 ? selectedElements[0] : null;
  const ids = selectedElements.map((e) => e.id);
  const allLocked = selectedElements.every((e) => e.locked);
  const canUngroup =
    selectedElements.some((e) => Boolean(e.groupId)) || (single?.type === 'group' && !single.locked);

  const isText =
    single && (single.type === 'heading' || single.type === 'text' || single.type === 'button' || single.type === 'badge');
  const isFrame = single && single.type === 'frame';
  const isShape =
    single &&
    (single.type === 'rectangle' ||
      single.type === 'ellipse' ||
      single.type === 'vector' ||
      single.type === 'line' ||
      single.type === 'arrow');
  const isImage = single && single.type === 'image';

  const iconBtn =
    'w-8 h-8 rounded-lg flex items-center justify-center text-[#CBD5E1] hover:text-white hover:bg-[#272B35] shrink-0 transition-colors cursor-pointer';
  const numCls =
    'h-7 px-1.5 rounded-lg bg-[#111318] border border-[#323744] text-[11px] font-mono text-white text-center tabular-nums shrink-0 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none';
  const selCls =
    'h-7 px-1.5 rounded-lg bg-[#111318] border border-[#323744] text-[11px] text-white shrink-0';

  const rotateBy90 = () => {
    onUpdateElements(ids, (el) =>
      el.locked
        ? el
        : { ...el, frame: { ...el.frame, rotation: normalizeAngle((el.frame.rotation || 0) + 90) } }
    );
  };

  const commitFrameSize = (el: CanvasElement, patch: Partial<CanvasElement['frame']>) => {
    if (el.locked) return;
    if (onResizeFrame) {
      onResizeFrame(el.id, patch);
    } else {
      onUpdateElements([el.id], (prev) => ({ ...prev, frame: { ...prev.frame, ...patch } }));
    }
  };

  const renderOpacityControl = (el: CanvasElement) => {
    const pct = Math.round(Math.max(0, Math.min(1, el.appearance.opacity ?? 1)) * 100);
    return (
      <label className="flex items-center gap-0.5 shrink-0" title="Opacity (%)">
        <input
          type="number"
          aria-label="Opacity percent"
          min={0}
          max={100}
          step={5}
          value={pct}
          onChange={(e) => {
            const raw = Number(e.target.value);
            const next = Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) / 100 : 1;
            onUpdateElements([el.id], (prev) => ({
              ...prev,
              appearance: { ...prev.appearance, opacity: Math.round(next * 100) / 100 },
            }));
          }}
          className={`w-12 ${numCls}`}
        />
        <span className="text-[10px] text-slate-300">%</span>
      </label>
    );
  };

  return (
    <div
      className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 px-1.5 py-1 rounded-xl bg-[#181A1F]/95 backdrop-blur-md border border-[#323744] shadow-xl max-w-[calc(100%-24px)] overflow-x-auto no-scrollbar"
      onPointerDown={(e) => e.stopPropagation()}
      role="toolbar"
      aria-label="Selection quick actions"
    >
      <div className="hidden sm:flex flex-col justify-center max-w-[112px] min-w-[88px] px-1 border-r border-[#2E3340] shrink-0">
        <span className="text-[9px] font-semibold text-slate-300">Selection</span>
        <SomaliHelpText helpId="canvas_selection_bar" className="text-[8px] leading-tight text-slate-400" />
      </div>
      {!isWide && (
        <>
          <button
            type="button"
            onClick={onOpenInspector}
            aria-label="Open properties inspector"
            className="h-8 px-2.5 rounded-lg bg-blue-600 text-white text-[11px] font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Edit</span>
          </button>
          <div className="w-px h-5 bg-[#2E3340] shrink-0" />
        </>
      )}

      {isMulti && (
        <>
          <span className="px-1.5 text-[11px] font-semibold text-[#93C5FD] tabular-nums shrink-0">
            {selectedElements.length}
          </span>
          <button type="button" onClick={() => onAlign('left')} title="Align left" aria-label="Align left" className={iconBtn}>
            <AlignStartVertical className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => onAlign('center')} title="Align horizontal center" aria-label="Align horizontal center" className={iconBtn}>
            <AlignCenterVertical className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => onAlign('right')} title="Align right" aria-label="Align right" className={iconBtn}>
            <AlignEndVertical className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => onAlign('top')} title="Align top" aria-label="Align top" className={iconBtn}>
            <AlignStartHorizontal className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => onAlign('middle')} title="Align vertical middle" aria-label="Align vertical middle" className={iconBtn}>
            <AlignCenterHorizontal className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => onAlign('bottom')} title="Align bottom" aria-label="Align bottom" className={iconBtn}>
            <AlignEndHorizontal className="w-3.5 h-3.5" />
          </button>
          {selectedElements.length >= 3 && (
            <>
              <button type="button" onClick={() => onDistribute('horizontal')} title="Distribute horizontally" aria-label="Distribute horizontally" className={iconBtn}>
                <AlignHorizontalSpaceAround className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => onDistribute('vertical')} title="Distribute vertically" aria-label="Distribute vertically" className={iconBtn}>
                <AlignVerticalSpaceAround className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          <div className="w-px h-5 bg-[#2E3340] shrink-0" />
          <button type="button" onClick={onGroup} title="Group selection (Ctrl+G)" aria-label="Group selection" className={iconBtn}>
            <Group className="w-3.5 h-3.5" />
          </button>
        </>
      )}

      {isFrame && single && (
        <>
          <label className="flex items-center gap-0.5 shrink-0" title="Frame width">
            <span className="text-[10px] font-mono text-slate-300">W</span>
            <input
              type="number"
              aria-label="Frame width"
              min={16}
              max={6000}
              value={Math.round(single.frame.width)}
              onChange={(e) => {
                const v = Math.max(16, Math.min(6000, Math.round(Number(e.target.value) || single.frame.width)));
                commitFrameSize(single, { width: v });
              }}
              className={`w-14 ${numCls}`}
            />
          </label>
          <label className="flex items-center gap-0.5 shrink-0" title="Frame height">
            <span className="text-[10px] font-mono text-slate-300">H</span>
            <input
              type="number"
              aria-label="Frame height"
              min={16}
              max={6000}
              value={Math.round(single.frame.height)}
              onChange={(e) => {
                const v = Math.max(16, Math.min(6000, Math.round(Number(e.target.value) || single.frame.height)));
                commitFrameSize(single, { height: v });
              }}
              className={`w-14 ${numCls}`}
            />
          </label>
          <label className="w-7 h-7 rounded-lg overflow-hidden border border-[#3C4252] cursor-pointer shrink-0" title="Frame fill">
            <input
              type="color"
              aria-label="Frame fill color"
              value={toHexColor(single.appearance.background, '#FFFFFF')}
              onChange={(e) =>
                onUpdateElements([single.id], (el) => ({
                  ...el,
                  appearance: { ...el.appearance, background: e.target.value, backgroundToken: undefined },
                }))
              }
              className="w-9 h-9 -m-1 cursor-pointer bg-transparent border-0"
            />
          </label>
          <button
            type="button"
            onClick={() =>
              onUpdateElements([single.id], (el) => ({
                ...el,
                layout: { ...el.layout, clipContent: el.layout.clipContent === false },
              }))
            }
            title={single.layout.clipContent !== false ? 'Clip content: On' : 'Clip content: Off'}
            aria-label="Toggle clip content"
            aria-pressed={single.layout.clipContent !== false}
            className={`${iconBtn} ${single.layout.clipContent !== false ? 'text-blue-400 bg-blue-500/15' : ''}`}
          >
            <Scissors className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateElements([single.id], (el) => ({
                ...el,
                layout: {
                  ...el.layout,
                  positionMode: el.layout.positionMode === 'flow' ? 'free' : 'flow',
                  display: el.layout.positionMode === 'flow' ? 'block' : 'flex',
                },
              }))
            }
            title={single.layout.positionMode === 'flow' ? 'Auto Layout: On' : 'Auto Layout: Off'}
            aria-label="Toggle auto layout"
            aria-pressed={single.layout.positionMode === 'flow'}
            className={`${iconBtn} ${single.layout.positionMode === 'flow' ? 'text-blue-400 bg-blue-500/15' : ''}`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={onQuickExport} title="Export frame" aria-label="Export frame" className={iconBtn}>
            <Download className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-5 bg-[#2E3340] shrink-0" />
        </>
      )}

      {isText && single && (
        <>
          <select
            aria-label="Font family"
            title="Font family"
            value={single.appearance.fontFamilyOverride || ''}
            onChange={(e) =>
              onUpdateElements([single.id], (el) => ({
                ...el,
                appearance: {
                  ...el.appearance,
                  fontFamilyOverride: (e.target.value || undefined) as FontFamilyOption | undefined,
                },
              }))
            }
            className={`max-w-[112px] ${selCls}`}
          >
            <option value="">Theme font</option>
            {FONT_OPTIONS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
          <input
            type="number"
            aria-label="Font size"
            title="Font size (px)"
            min={8}
            max={160}
            value={single.appearance.fontSize}
            onChange={(e) => {
              const v = Math.max(8, Math.min(160, Number(e.target.value) || 14));
              onUpdateElements([single.id], (el) => ({ ...el, appearance: { ...el.appearance, fontSize: v } }));
            }}
            className={`w-12 ${numCls}`}
          />
          <select
            aria-label="Font weight"
            title="Font weight"
            value={single.appearance.fontWeight || '500'}
            onChange={(e) =>
              onUpdateElements([single.id], (el) => ({
                ...el,
                appearance: {
                  ...el.appearance,
                  fontWeight: e.target.value as CanvasElement['appearance']['fontWeight'],
                },
              }))
            }
            className={selCls}
          >
            <option value="400">Regular</option>
            <option value="500">Medium</option>
            <option value="600">Semibold</option>
            <option value="700">Bold</option>
          </select>
          <button
            type="button"
            onClick={() => {
              const next =
                single.appearance.textAlign === 'left'
                  ? 'center'
                  : single.appearance.textAlign === 'center'
                  ? 'right'
                  : 'left';
              onUpdateElements([single.id], (el) => ({ ...el, appearance: { ...el.appearance, textAlign: next } }));
            }}
            title={`Text align: ${single.appearance.textAlign}`}
            aria-label="Cycle text alignment"
            className={iconBtn}
          >
            {single.appearance.textAlign === 'center' ? (
              <AlignCenter className="w-3.5 h-3.5" />
            ) : single.appearance.textAlign === 'right' ? (
              <AlignRight className="w-3.5 h-3.5" />
            ) : (
              <AlignLeft className="w-3.5 h-3.5" />
            )}
          </button>
          <label className="flex items-center gap-0.5 shrink-0" title="Line height">
            <span className="text-[9px] font-mono text-slate-300">LH</span>
            <input
              type="number"
              aria-label="Line height"
              min={0.8}
              max={3}
              step={0.05}
              value={single.appearance.lineHeight ?? 1.45}
              onChange={(e) => {
                const raw = Number(e.target.value);
                const v = Number.isFinite(raw) ? Math.max(0.8, Math.min(3, Math.round(raw * 100) / 100)) : 1.45;
                onUpdateElements([single.id], (el) => ({ ...el, appearance: { ...el.appearance, lineHeight: v } }));
              }}
              className={`w-12 ${numCls}`}
            />
          </label>
          <label className="w-7 h-7 rounded-lg overflow-hidden border border-[#3C4252] cursor-pointer shrink-0" title="Text color">
            <input
              type="color"
              aria-label="Text color"
              value={toHexColor(single.appearance.textColor, '#0F172A')}
              onChange={(e) =>
                onUpdateElements([single.id], (el) => ({
                  ...el,
                  appearance: { ...el.appearance, textColor: e.target.value, textColorToken: undefined },
                }))
              }
              className="w-9 h-9 -m-1 cursor-pointer bg-transparent border-0"
            />
          </label>
          <div className="w-px h-5 bg-[#2E3340] shrink-0" />
        </>
      )}

      {isShape && single && (
        <>
          {(single.type === 'rectangle' || single.type === 'ellipse' || single.type === 'vector') && (
            <label className="w-7 h-7 rounded-lg overflow-hidden border border-[#3C4252] cursor-pointer shrink-0" title="Fill color">
              <input
                type="color"
                aria-label="Fill color"
                value={toHexColor(single.appearance.background, '#DBEAFE')}
                onChange={(e) =>
                  onUpdateElements([single.id], (el) => ({
                    ...el,
                    appearance: { ...el.appearance, background: e.target.value, backgroundToken: undefined },
                  }))
                }
                className="w-9 h-9 -m-1 cursor-pointer bg-transparent border-0"
              />
            </label>
          )}
          <label className="w-7 h-7 rounded-lg overflow-hidden border-2 border-[#64748B] cursor-pointer shrink-0" title="Stroke color">
            <input
              type="color"
              aria-label="Stroke color"
              value={toHexColor(single.appearance.borderColor, '#2563EB')}
              onChange={(e) =>
                onUpdateElements([single.id], (el) => ({
                  ...el,
                  appearance: {
                    ...el.appearance,
                    borderColor: e.target.value,
                    borderColorToken: undefined,
                    borderWidth: Math.max(1, el.appearance.borderWidth || 1),
                  },
                }))
              }
              className="w-9 h-9 -m-1 cursor-pointer bg-transparent border-0"
            />
          </label>
          <label className="flex items-center gap-0.5 shrink-0" title="Stroke width (px)">
            <span className="text-[9px] font-mono text-slate-300">S</span>
            <input
              type="number"
              aria-label="Stroke width"
              min={0}
              max={24}
              value={single.appearance.borderWidth}
              onChange={(e) => {
                const v = Math.max(0, Math.min(24, Number(e.target.value) || 0));
                onUpdateElements([single.id], (el) => ({ ...el, appearance: { ...el.appearance, borderWidth: v } }));
              }}
              className={`w-11 ${numCls}`}
            />
          </label>
          {single.type === 'rectangle' && (
            <label className="flex items-center gap-0.5 shrink-0" title="Corner radius (px)">
              <span className="text-[9px] font-mono text-slate-300">R</span>
              <input
                type="number"
                aria-label="Corner radius"
                min={0}
                max={200}
                value={single.appearance.borderRadius}
                onChange={(e) => {
                  const v = Math.max(0, Math.min(200, Number(e.target.value) || 0));
                  onUpdateElements([single.id], (el) => ({
                    ...el,
                    appearance: { ...el.appearance, borderRadius: v, cornerRadii: undefined },
                  }));
                }}
                className={`w-11 ${numCls}`}
              />
            </label>
          )}
          {renderOpacityControl(single)}
          {single.type === 'vector' && (
            <>
              {onToggleEditVector && !single.locked && (
                <button
                  type="button"
                  onClick={() => onToggleEditVector(single.id)}
                  title="Edit vector points"
                  aria-label="Edit vector points"
                  aria-pressed={editingVectorId === single.id}
                  className={`h-7 px-2 rounded-lg text-[10px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer ${
                    editingVectorId === single.id
                      ? 'bg-blue-600 text-white'
                      : 'text-[#CBD5E1] hover:bg-[#272B35]'
                  }`}
                >
                  <PenTool className="w-3 h-3" />
                  <span>{editingVectorId === single.id ? 'Done' : 'Edit'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  onUpdateElements([single.id], (el) => ({
                    ...el,
                    content: { ...el.content, vectorClosed: !el.content.vectorClosed },
                  }))
                }
                aria-label="Toggle closed vector path"
                aria-pressed={Boolean(single.content.vectorClosed)}
                className={`h-7 px-2 rounded-lg text-[10px] font-semibold shrink-0 cursor-pointer ${
                  single.content.vectorClosed ? 'bg-blue-500/20 text-blue-300' : 'text-[#94A3B8] hover:bg-[#272B35]'
                }`}
              >
                {single.content.vectorClosed ? 'Closed' : 'Open'}
              </button>
            </>
          )}
          <div className="w-px h-5 bg-[#2E3340] shrink-0" />
        </>
      )}

      {isImage && single && (
        <>
          <select
            aria-label="Image fit"
            value={single.appearance.objectFit}
            onChange={(e) =>
              onUpdateElements([single.id], (el) => ({
                ...el,
                appearance: { ...el.appearance, objectFit: e.target.value as 'cover' | 'contain' | 'fill' },
              }))
            }
            className={selCls}
          >
            <option value="cover">Cover</option>
            <option value="contain">Contain</option>
            <option value="fill">Fill</option>
          </select>
          <select
            aria-label="Image crop zoom"
            value={String(single.appearance.crop?.zoom ?? 1)}
            onChange={(e) => {
              const zoom = Number(e.target.value) || 1;
              onUpdateElements([single.id], (el) => ({
                ...el,
                appearance: {
                  ...el.appearance,
                  crop: { x: el.appearance.crop?.x ?? 0, y: el.appearance.crop?.y ?? 0, zoom },
                },
              }));
            }}
            className={selCls}
          >
            <option value="1">100%</option>
            <option value="1.25">125%</option>
            <option value="1.5">150%</option>
            <option value="2">200%</option>
          </select>
          {renderOpacityControl(single)}
          <div className="w-px h-5 bg-[#2E3340] shrink-0" />
        </>
      )}

      {canUngroup && (
        <button type="button" onClick={onUngroup} title="Ungroup (Ctrl+Shift+G)" aria-label="Ungroup selection" className={iconBtn}>
          <Ungroup className="w-3.5 h-3.5" />
        </button>
      )}

      <button type="button" onClick={rotateBy90} title="Rotate 90°" aria-label="Rotate 90 degrees" className={iconBtn}>
        <RotateCw className="w-3.5 h-3.5" />
      </button>
      <button type="button" onClick={onDuplicate} title="Duplicate (Ctrl+D)" aria-label="Duplicate selection" className={iconBtn}>
        <Copy className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onUpdateElements(ids, (el) => ({ ...el, locked: !allLocked }))}
        title={allLocked ? 'Unlock' : 'Lock'}
        aria-label={allLocked ? 'Unlock selection' : 'Lock selection'}
        className={`${iconBtn} ${allLocked ? 'text-amber-400' : ''}`}
      >
        {allLocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
      </button>
      <button
        type="button"
        onClick={onDelete}
        title="Delete"
        aria-label="Delete selection"
        className="w-8 h-8 rounded-lg flex items-center justify-center text-rose-400 hover:text-rose-300 hover:bg-rose-500/15 shrink-0 cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
