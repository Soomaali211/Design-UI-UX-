import React, { useRef } from 'react';
import { X } from 'lucide-react';
import { CanvasElement } from '../types/studio';
import { getAbsoluteElementRect, Rect } from '../utils/canvasTransforms';
import { bindCancelablePointerSession } from '../utils/pointerSession';
import { SomaliHelpText } from './SomaliHelpText';

interface CanvasMinimapProps {
  workspaceWidth: number;
  workspaceHeight: number;
  artboardWidth: number;
  artboardHeight: number;
  elements: CanvasElement[];
  selectedIds: string[];
  viewportRect: Rect;
  onNavigate: (centerCanvasX: number, centerCanvasY: number) => void;
  onClose: () => void;
}

const MAP_W = 160;
const MAP_H = 104;

export const CanvasMinimap: React.FC<CanvasMinimapProps> = ({
  workspaceWidth,
  workspaceHeight,
  artboardWidth,
  artboardHeight,
  elements,
  selectedIds,
  viewportRect,
  onNavigate,
  onClose,
}) => {
  const svgRef = useRef<HTMLDivElement | null>(null);
  const safeW = Math.max(200, workspaceWidth);
  const safeH = Math.max(200, workspaceHeight);
  const scale = Math.min((MAP_W - 8) / safeW, (MAP_H - 8) / safeH);
  const offsetX = (MAP_W - safeW * scale) / 2;
  const offsetY = (MAP_H - safeH * scale) / 2;

  const panToClient = (clientX: number, clientY: number) => {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box) return;
    const lx = clientX - box.left;
    const ly = clientY - box.top;
    const cx = Math.max(0, Math.min(safeW, (lx - offsetX) / scale));
    const cy = Math.max(0, Math.min(safeH, (ly - offsetY) / scale));
    onNavigate(cx, cy);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    panToClient(e.clientX, e.clientY);
    bindCancelablePointerSession(
      window,
      (ev) => panToClient(ev.clientX, ev.clientY),
      () => {}
    );
  };

  const vpX = Math.max(0, Math.min(MAP_W - 12, offsetX + viewportRect.x * scale));
  const vpY = Math.max(0, Math.min(MAP_H - 12, offsetY + viewportRect.y * scale));
  const vpW = Math.max(12, Math.min(MAP_W, viewportRect.width * scale));
  const vpH = Math.max(10, Math.min(MAP_H, viewportRect.height * scale));
  const visibleElements = elements.filter((el) => el.visible).slice(0, 120);

  return (
    <div
      className="hidden sm:flex flex-col absolute right-3 bottom-[68px] z-20 rounded-xl bg-[#181A1F]/92 backdrop-blur-md border border-[#323744] shadow-2xl overflow-hidden select-none"
      aria-label="Canvas minimap"
    >
      <div className="flex items-start justify-between gap-1 px-2 py-1 border-b border-[#272B35]">
        <div className="min-w-0">
          <span className="text-[9px] font-semibold uppercase tracking-wider text-[#94A3B8]">Minimap</span>
          <SomaliHelpText helpId="canvas_minimap" className="text-[8px] leading-tight text-[#94A3B8]" />
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Hide minimap"
          aria-label="Hide minimap"
          className="p-0.5 rounded text-[#8E95A5] hover:text-white hover:bg-[#272B35]"
        >
          <X className="w-2.5 h-2.5" />
        </button>
      </div>
      <div
        ref={svgRef}
        onPointerDown={handlePointerDown}
        className="relative cursor-crosshair touch-none bg-[#121419]"
        style={{ width: MAP_W, height: MAP_H }}
      >
        <svg width={MAP_W} height={MAP_H} className="block pointer-events-none">
          {/* Primary artboard outline */}
          <rect
            x={offsetX}
            y={offsetY}
            width={artboardWidth * scale}
            height={artboardHeight * scale}
            fill="rgba(255,255,255,0.12)"
            stroke="rgba(148,163,184,0.45)"
            strokeWidth={1}
          />
          {visibleElements.map((el) => {
            const abs = getAbsoluteElementRect(elements, el);
            const isSelected = selectedIds.includes(el.id);
            const isFrame = el.type === 'frame';
            return (
              <rect
                key={el.id}
                x={offsetX + abs.x * scale}
                y={offsetY + abs.y * scale}
                width={Math.max(1.5, abs.width * scale)}
                height={Math.max(1.5, abs.height * scale)}
                fill={
                  isSelected
                    ? 'rgba(59,130,246,0.75)'
                    : isFrame
                    ? 'rgba(255,255,255,0.22)'
                    : 'rgba(148,163,184,0.42)'
                }
                stroke={isSelected ? '#60A5FA' : isFrame ? 'rgba(226,232,240,0.6)' : 'none'}
                strokeWidth={isSelected || isFrame ? 0.75 : 0}
              />
            );
          })}
          {/* Viewport box */}
          <rect
            x={vpX}
            y={vpY}
            width={vpW}
            height={vpH}
            fill="rgba(37,99,235,0.18)"
            stroke="#3B82F6"
            strokeWidth={1.25}
            rx={1.5}
          />
        </svg>
      </div>
    </div>
  );
};
