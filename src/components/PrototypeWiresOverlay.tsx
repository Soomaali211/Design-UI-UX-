import React from 'react';
import { Plus } from 'lucide-react';
import { CanvasElement, ProjectState, PrototypeConnection, SitemapPage } from '../types/studio';
import { getAbsoluteElementRect } from '../utils/canvasTransforms';
import { summarizePrototypeAction } from '../engine/PrototypeGraph';

export interface DraftWire {
  sourceElementId: string;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
}

interface PrototypeWiresOverlayProps {
  project: ProjectState;
  activePage: SitemapPage;
  artboardWidth: number;
  artboardHeight: number;
  selectedIds: string[];
  hoveredId: string | null;
  selectedConnectionId: string | null;
  draftWire: DraftWire | null;
  tapConnectSourceId: string | null;
  onSelectConnection: (conn: PrototypeConnection) => void;
  onStartDragWire: (e: React.PointerEvent, el: CanvasElement) => void;
}

function buildCubicPath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.abs(x2 - x1);
  const curve = Math.max(44, Math.min(180, dx * 0.55));
  const c1x = x1 + curve;
  const c2x = x2 >= x1 ? x2 - curve : x2 + curve;
  return `M ${x1} ${y1} C ${c1x} ${y1}, ${c2x} ${y2}, ${x2} ${y2}`;
}

export const PrototypeWiresOverlay: React.FC<PrototypeWiresOverlayProps> = ({
  project,
  activePage,
  artboardWidth,
  artboardHeight,
  selectedIds,
  hoveredId,
  selectedConnectionId,
  draftWire,
  tapConnectSourceId,
  onSelectConnection,
  onStartDragWire,
}) => {
  const pageConnections = (project.prototypeConnections || []).filter(
    (c) => c.sourcePageId === activePage.id && c.enabled !== false && c.sourceElementId !== activePage.id
  );

  const byId = new Map(activePage.elements.map((e) => [e.id, e]));
  const rectCache = new Map<string, { x: number; y: number; width: number; height: number }>();
  const getRect = (el: CanvasElement) => {
    const cached = rectCache.get(el.id);
    if (cached) return cached;
    const r = getAbsoluteElementRect(activePage.elements, el);
    rectCache.set(el.id, r);
    return r;
  };

  // Track which elements should show the draggable right-edge prototype node handle
  const handleTargetIds = new Set<string>();
  if (selectedIds.length === 1) handleTargetIds.add(selectedIds[0]);
  if (hoveredId) handleTargetIds.add(hoveredId);
  if (tapConnectSourceId) handleTargetIds.add(tapConnectSourceId);

  return (
    <div
      className="absolute inset-0 pointer-events-none z-[880]"
      style={{ overflow: 'visible' }}
      aria-hidden="false"
    >
      <svg
        width={artboardWidth + 240}
        height={artboardHeight}
        style={{ position: 'absolute', top: 0, left: 0, overflow: 'visible' }}
        className="pointer-events-none"
      >
        <defs>
          <marker id="forma-proto-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#2563EB" />
          </marker>
          <marker id="forma-proto-arrow-active" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#1D4ED8" />
          </marker>
        </defs>

        {pageConnections.map((conn, idx) => {
          const src = byId.get(conn.sourceElementId);
          if (!src || !src.visible) return null;
          const srcRect = getRect(src);
          const x1 = srcRect.x + srcRect.width;
          const y1 = srcRect.y + srcRect.height / 2;
          const isSelected = conn.id === selectedConnectionId || selectedIds.includes(conn.sourceElementId);

          const samePageTarget =
            conn.destinationElementId && conn.destinationElementId !== 'self'
              ? byId.get(conn.destinationElementId)
              : undefined;

          if (samePageTarget && samePageTarget.visible) {
            const dstRect = getRect(samePageTarget);
            const x2 = dstRect.x;
            const y2 = dstRect.y + dstRect.height / 2;
            const pathD = buildCubicPath(x1, y1, x2, y2);
            return (
              <g key={conn.id} className="pointer-events-auto cursor-pointer" onClick={() => onSelectConnection(conn)}>
                <path d={pathD} fill="none" stroke="transparent" strokeWidth={14} />
                <path
                  d={pathD}
                  fill="none"
                  stroke={isSelected ? '#1D4ED8' : '#3B82F6'}
                  strokeWidth={isSelected ? 2.5 : 1.75}
                  className={isSelected ? 'proto-wire-active' : undefined}
                  markerEnd={isSelected ? 'url(#forma-proto-arrow-active)' : 'url(#forma-proto-arrow)'}
                />
                <circle cx={x1} cy={y1} r={3.5} fill="#FFFFFF" stroke="#2563EB" strokeWidth={2} />
              </g>
            );
          }

          // Cross-page / variable / back / overlay wire routed to a crisp external pill badge beside the artboard
          const x2 = artboardWidth + 28;
          const y2 = Math.max(24, Math.min(artboardHeight - 24, y1 + ((idx % 3) - 1) * 14));
          const pathD = buildCubicPath(x1, y1, x2, y2);
          return (
            <g key={conn.id} className="pointer-events-auto cursor-pointer" onClick={() => onSelectConnection(conn)}>
              <path d={pathD} fill="none" stroke="transparent" strokeWidth={14} />
              <path
                d={pathD}
                fill="none"
                stroke={isSelected ? '#1D4ED8' : '#3B82F6'}
                strokeWidth={isSelected ? 2.5 : 1.75}
                className={isSelected ? 'proto-wire-active' : undefined}
                markerEnd={isSelected ? 'url(#forma-proto-arrow-active)' : 'url(#forma-proto-arrow)'}
              />
              <circle cx={x1} cy={y1} r={3.5} fill="#FFFFFF" stroke="#2563EB" strokeWidth={2} />
            </g>
          );
        })}

        {draftWire && (
          <path
            d={buildCubicPath(draftWire.startX, draftWire.startY, draftWire.currentX, draftWire.currentY)}
            fill="none"
            stroke="#2563EB"
            strokeWidth={2.5}
            strokeDasharray="6 4"
            markerEnd="url(#forma-proto-arrow-active)"
          />
        )}
      </svg>

      {/* External destination badges */}
      {pageConnections.map((conn, idx) => {
        const src = byId.get(conn.sourceElementId);
        if (!src || !src.visible) return null;
        if (conn.destinationElementId && conn.destinationElementId !== 'self' && byId.has(conn.destinationElementId)) {
          return null;
        }
        const srcRect = getRect(src);
        const y2 = Math.max(12, Math.min(artboardHeight - 32, srcRect.y + srcRect.height / 2 + ((idx % 3) - 1) * 14 - 11));
        const label = conn.actions[0] ? summarizePrototypeAction(conn.actions[0], project) : 'Interaction';
        const isSelected = conn.id === selectedConnectionId;
        return (
          <button
            key={`badge_${conn.id}`}
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onSelectConnection(conn)}
            style={{ left: artboardWidth + 30, top: y2 }}
            className={`absolute pointer-events-auto px-2 py-0.5 rounded border text-[10px] font-medium whitespace-nowrap shadow-xs cursor-pointer ${
              isSelected
                ? 'bg-blue-600 border-blue-700 text-white'
                : 'bg-white border-blue-300 text-blue-700 hover:bg-blue-50'
            }`}
          >
            {label}
          </button>
        );
      })}

      {/* Draggable connector anchor handle on hovered/selected element */}
      {Array.from(handleTargetIds).map((id) => {
        const el = byId.get(id);
        if (!el || !el.visible) return null;
        const rect = getRect(el);
        const isTapSource = tapConnectSourceId === id;
        return (
          <button
            key={`handle_${id}`}
            type="button"
            aria-label={`Connect interaction from ${el.name}`}
            title="Drag to connect interaction to another layer or drop outside to pick a screen"
            onPointerDown={(e) => {
              e.stopPropagation();
              onStartDragWire(e, el);
            }}
            style={{
              left: rect.x + rect.width - 8,
              top: rect.y + rect.height / 2 - 8,
            }}
            className={`absolute pointer-events-auto w-4 h-4 rounded-full border-2 flex items-center justify-center shadow-sm cursor-crosshair transition-transform hover:scale-125 ${
              isTapSource
                ? 'bg-blue-600 border-white text-white scale-125'
                : 'bg-white border-blue-600 text-blue-600'
            }`}
          >
            <Plus className="w-2.5 h-2.5 stroke-[3]" />
          </button>
        );
      })}
    </div>
  );
};
