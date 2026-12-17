import React, { useMemo } from 'react';
import { Rect } from '../utils/canvasTransforms';

interface CanvasRulersProps {
  zoom: number;
  originScreenX: number;
  originScreenY: number;
  stageWidth: number;
  stageHeight: number;
  selectedRect?: Rect | null;
  isDark?: boolean;
  onToggle?: () => void;
}

const RULER_STEPS = [10, 25, 50, 100, 200, 250, 500, 1000];

function pickMajorStep(zoom: number): number {
  const minScreenPx = 64;
  for (const step of RULER_STEPS) {
    if (step * zoom >= minScreenPx) return step;
  }
  return 1000;
}

export const CanvasRulers: React.FC<CanvasRulersProps> = ({
  zoom,
  originScreenX,
  originScreenY,
  stageWidth,
  stageHeight,
  selectedRect,
  isDark = false,
  onToggle,
}) => {
  const safeZoom = Math.max(0.1, zoom);
  const majorStep = pickMajorStep(safeZoom);
  const minorCount = majorStep % 4 === 0 ? 4 : 5;
  const minorStep = majorStep / minorCount;

  const hTicks = useMemo(() => {
    if (stageWidth <= 0) return [];
    const startCanvas = Math.floor((0 - originScreenX) / safeZoom / minorStep) * minorStep;
    const endCanvas = Math.ceil((stageWidth - originScreenX) / safeZoom / minorStep) * minorStep;
    const items: { pos: number; major: boolean; label?: string }[] = [];
    for (let v = startCanvas; v <= endCanvas; v += minorStep) {
      const pos = originScreenX + v * safeZoom;
      if (pos < 20 || pos > stageWidth + 4) continue;
      const rounded = Math.round(v);
      const major = Math.abs(rounded % majorStep) < 0.001;
      items.push({ pos, major, label: major ? String(rounded) : undefined });
    }
    return items;
  }, [originScreenX, stageWidth, safeZoom, majorStep, minorStep]);

  const vTicks = useMemo(() => {
    if (stageHeight <= 0) return [];
    const startCanvas = Math.floor((0 - originScreenY) / safeZoom / minorStep) * minorStep;
    const endCanvas = Math.ceil((stageHeight - originScreenY) / safeZoom / minorStep) * minorStep;
    const items: { pos: number; major: boolean; label?: string }[] = [];
    for (let v = startCanvas; v <= endCanvas; v += minorStep) {
      const pos = originScreenY + v * safeZoom;
      if (pos < 20 || pos > stageHeight + 4) continue;
      const rounded = Math.round(v);
      const major = Math.abs(rounded % majorStep) < 0.001;
      items.push({ pos, major, label: major ? String(rounded) : undefined });
    }
    return items;
  }, [originScreenY, stageHeight, safeZoom, majorStep, minorStep]);

  const bgClass = isDark
    ? 'bg-[#181A1F]/95 border-[#2C313C] text-[#94A3B8]'
    : 'bg-[#F3F4F6]/95 border-[#D1D5DB] text-[#6B7280]';
  const tickColor = isDark ? 'rgba(148,163,184,0.45)' : 'rgba(100,116,139,0.5)';

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden select-none">
      {/* Top-left corner unit button */}
      <button
        type="button"
        onClick={onToggle}
        title="Hide rulers"
        aria-label="Hide rulers"
        className={`pointer-events-auto absolute top-0 left-0 w-5 h-5 border-r border-b text-[8px] font-mono font-semibold flex items-center justify-center ${bgClass}`}
      >
        px
      </button>

      {/* Horizontal ruler */}
      <div aria-hidden="true" className={`absolute top-0 left-5 right-0 h-5 border-b overflow-hidden ${bgClass}`}>
        {selectedRect && (
          <div
            className="absolute top-0 bottom-0 bg-blue-500/25 border-x border-blue-500/60"
            style={{
              left: originScreenX + selectedRect.x * safeZoom - 20,
              width: Math.max(2, selectedRect.width * safeZoom),
            }}
          />
        )}
        {hTicks.map((t, i) => (
          <div
            key={i}
            className="absolute bottom-0"
            style={{
              left: t.pos - 20,
              height: t.major ? 10 : 5,
              borderLeft: `1px solid ${tickColor}`,
            }}
          >
            {t.label !== undefined && (
              <span className="absolute -top-2.5 left-1 text-[8px] font-mono leading-none tabular-nums whitespace-nowrap">
                {t.label}
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Vertical ruler */}
      <div aria-hidden="true" className={`absolute top-5 left-0 bottom-0 w-5 border-r overflow-hidden ${bgClass}`}>
        {selectedRect && (
          <div
            className="absolute left-0 right-0 bg-blue-500/25 border-y border-blue-500/60"
            style={{
              top: originScreenY + selectedRect.y * safeZoom - 20,
              height: Math.max(2, selectedRect.height * safeZoom),
            }}
          />
        )}
        {vTicks.map((t, i) => (
          <div
            key={i}
            className="absolute right-0"
            style={{
              top: t.pos - 20,
              width: t.major ? 10 : 5,
              borderTop: `1px solid ${tickColor}`,
            }}
          >
            {t.label !== undefined && (
              <span
                className="absolute top-0.5 -left-1 text-[8px] font-mono leading-none tabular-nums whitespace-nowrap origin-top-left"
                style={{ transform: 'rotate(-90deg) translateX(-100%)' }}
              >
                {t.label}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
