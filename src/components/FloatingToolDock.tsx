import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronUp,
  Circle,
  FileStack,
  Frame,
  Hand,
  Image as ImageIcon,
  Layers,
  Maximize2,
  MessageSquare,
  Minus,
  MousePointer2,
  PenTool,
  Plus,
  SlidersHorizontal,
  Square,
  Type,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CanvasToolId, LeftNavSection, WorkspaceState } from '../types/studio';
import { WorkspaceLayoutMode } from '../utils/workspaceLayout';

interface FloatingToolDockProps {
  activeTool: CanvasToolId;
  zoom: number;
  layoutMode: WorkspaceLayoutMode;
  leftOpen: boolean;
  leftSection: LeftNavSection;
  rightOpen: boolean;
  bottomOpen: boolean;
  selectedCount: number;
  onSelectTool: (tool: CanvasToolId) => void;
  onUpdateWorkspace: (patch: Partial<WorkspaceState>) => void;
  onFitZoom: () => void;
  onOpenSheet: (sheet: 'layers' | 'insert' | 'inspect' | 'pages') => void;
}

const SHAPE_TOOLS: { id: CanvasToolId; label: string; shortcut: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'rectangle', label: 'Rectangle', shortcut: 'R', icon: Square },
  { id: 'ellipse', label: 'Ellipse', shortcut: 'O', icon: Circle },
  { id: 'line', label: 'Line', shortcut: 'L', icon: Minus },
  { id: 'arrow', label: 'Arrow', shortcut: 'A', icon: ArrowUpRight },
];

const COMPACT_TOOLS: { id: CanvasToolId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'select', label: 'Select', icon: MousePointer2 },
  { id: 'pan', label: 'Pan', icon: Hand },
  { id: 'frame', label: 'Frame', icon: Frame },
  { id: 'rectangle', label: 'Rect', icon: Square },
  { id: 'ellipse', label: 'Ellipse', icon: Circle },
  { id: 'line', label: 'Line', icon: Minus },
  { id: 'arrow', label: 'Arrow', icon: ArrowUpRight },
  { id: 'pen', label: 'Pen', icon: PenTool },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'image', label: 'Image', icon: ImageIcon },
  { id: 'comment', label: 'Note', icon: MessageSquare },
];

function getToolIcon(tool: CanvasToolId) {
  switch (tool) {
    case 'pan':
      return Hand;
    case 'frame':
      return Frame;
    case 'rectangle':
    case 'shapes':
      return Square;
    case 'ellipse':
      return Circle;
    case 'line':
      return Minus;
    case 'arrow':
      return ArrowUpRight;
    case 'pen':
      return PenTool;
    case 'text':
      return Type;
    case 'image':
      return ImageIcon;
    case 'comment':
      return MessageSquare;
    default:
      return MousePointer2;
  }
}

export const FloatingToolDock: React.FC<FloatingToolDockProps> = ({
  activeTool,
  zoom,
  layoutMode,
  leftOpen,
  leftSection,
  rightOpen,
  bottomOpen,
  selectedCount,
  onSelectTool,
  onUpdateWorkspace,
  onFitZoom,
  onOpenSheet,
}) => {
  const [shapesOpen, setShapesOpen] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [lastShape, setLastShape] = useState<CanvasToolId>('rectangle');
  const dockRef = useRef<HTMLDivElement | null>(null);

  const isShapeActive =
    activeTool === 'rectangle' ||
    activeTool === 'ellipse' ||
    activeTool === 'line' ||
    activeTool === 'arrow' ||
    activeTool === 'shapes';

  useEffect(() => {
    if (isShapeActive && activeTool !== 'shapes') {
      setLastShape(activeTool);
    }
  }, [activeTool, isShapeActive]);

  useEffect(() => {
    if (!shapesOpen && !mobileToolsOpen) return;
    const onDown = (e: PointerEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setShapesOpen(false);
        setMobileToolsOpen(false);
      }
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [shapesOpen, mobileToolsOpen]);

  // Compact touch phone dock (52px height — combined with 44px top bar = 96px <= 11.4% of 844px)
  if (layoutMode === 'compact') {
    const ActiveIcon = getToolIcon(activeTool);
    const activeToolLabel = COMPACT_TOOLS.find((t) => t.id === activeTool)?.label || 'Tool';
    const isLayers = leftOpen && (leftSection === 'layers' || leftSection === 'pages');
    const isInsert = leftOpen && !isLayers;

    return (
      <div
        ref={dockRef}
        role="toolbar"
        aria-label="Canvas tools"
        data-compact-dock="true"
        className="shrink-0 relative z-30 h-[52px] box-border bg-[#181A1F]/95 backdrop-blur-md border-t border-[#2A2E38] flex items-center justify-around px-1"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        {mobileToolsOpen && (
          <div className="absolute bottom-[58px] left-1/2 -translate-x-1/2 w-[min(320px,calc(100vw-16px))] rounded-2xl bg-[#181A1F]/98 backdrop-blur-md border border-[#323744] shadow-2xl p-2 grid grid-cols-4 gap-1 z-40">
            {COMPACT_TOOLS.map((t) => {
              const Icon = t.icon;
              const active = activeTool === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    onSelectTool(t.id);
                    setMobileToolsOpen(false);
                  }}
                  className={`min-h-[44px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                    active ? 'bg-blue-600 text-white' : 'text-[#CBD5E1] hover:bg-[#272B35]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{t.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                onFitZoom();
                setMobileToolsOpen(false);
              }}
              className="min-h-[44px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#CBD5E1] hover:bg-[#272B35]"
            >
              <Maximize2 className="w-4 h-4" />
              <span>{Math.round(zoom * 100)}%</span>
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setMobileToolsOpen(false);
            onOpenSheet('layers');
          }}
          className={`min-h-[44px] min-w-[54px] flex flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-medium ${
            isLayers ? 'text-blue-400' : 'text-[#94A3B8]'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Layers</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMobileToolsOpen(false);
            onOpenSheet('insert');
          }}
          className={`min-h-[44px] min-w-[54px] flex flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-medium ${
            isInsert ? 'text-blue-400' : 'text-[#94A3B8]'
          }`}
        >
          <Plus className="w-4 h-4" />
          <span>Insert</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileToolsOpen((v) => !v)}
          aria-label={`Active tool: ${activeToolLabel}`}
          aria-expanded={mobileToolsOpen}
          className="min-h-[44px] px-3.5 rounded-xl bg-blue-600 text-white flex items-center justify-center gap-1.5 text-[11px] font-semibold shadow-lg shadow-blue-900/40"
        >
          <ActiveIcon className="w-4 h-4" />
          <span className="truncate max-w-[54px]">{activeToolLabel}</span>
          <ChevronUp className="w-3 h-3 opacity-80" />
        </button>

        <button
          type="button"
          onClick={() => {
            setMobileToolsOpen(false);
            onOpenSheet('inspect');
          }}
          className={`min-h-[44px] min-w-[54px] flex flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-medium relative ${
            rightOpen ? 'text-blue-400' : 'text-[#94A3B8]'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span>Inspect</span>
          {selectedCount > 0 && (
            <span className="absolute top-1.5 right-2.5 px-1 min-w-[14px] h-[14px] rounded-full bg-blue-600 text-white text-[9px] font-bold flex items-center justify-center">
              {selectedCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setMobileToolsOpen(false);
            onOpenSheet('pages');
          }}
          className={`min-h-[44px] min-w-[54px] flex flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-medium ${
            bottomOpen ? 'text-blue-400' : 'text-[#94A3B8]'
          }`}
        >
          <FileStack className="w-4 h-4" />
          <span>Pages</span>
        </button>
      </div>
    );
  }

  // Wide & Medium floating Figma UI3-style centered bottom dock
  const ShapeIcon = getToolIcon(lastShape);
  const btnCls = (active: boolean) =>
    `w-9 h-9 rounded-xl flex items-center justify-center transition-colors shrink-0 ${
      active
        ? 'bg-blue-600 text-white shadow-sm'
        : 'text-[#CBD5E1] hover:text-white hover:bg-[#272B35]'
    }`;

  return (
    <div
      ref={dockRef}
      className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-0.5 h-[46px] px-1.5 rounded-2xl bg-[#181A1F]/95 backdrop-blur-md border border-[#323744] shadow-2xl max-w-[calc(100%-24px)]"
      role="toolbar"
      aria-label="Canvas tools"
    >
      {layoutMode === 'medium' && (
        <>
          <button
            type="button"
            onClick={() => onOpenSheet('layers')}
            title="Toggle Layers & Assets"
            aria-label="Toggle Layers and Assets"
            className={btnCls(leftOpen)}
          >
            <Layers className="w-4 h-4" />
          </button>
          <div className="w-px h-5 bg-[#2E3340] mx-0.5" />
        </>
      )}

      <button
        type="button"
        onClick={() => onSelectTool('select')}
        title="Select (V)"
        aria-label="Select tool"
        aria-pressed={activeTool === 'select' || activeTool === 'move'}
        className={btnCls(activeTool === 'select' || activeTool === 'move')}
      >
        <MousePointer2 className="w-4 h-4" />
      </button>

      <button
        type="button"
        onClick={() => onSelectTool('pan')}
        title="Hand / Pan (H)"
        aria-label="Pan tool"
        aria-pressed={activeTool === 'pan'}
        className={btnCls(activeTool === 'pan')}
      >
        <Hand className="w-4 h-4" />
      </button>

      <div className="w-px h-5 bg-[#2E3340] mx-0.5" />

      <button
        type="button"
        onClick={() => onSelectTool('frame')}
        title="Frame (F)"
        aria-label="Frame tool"
        aria-pressed={activeTool === 'frame'}
        className={btnCls(activeTool === 'frame')}
      >
        <Frame className="w-4 h-4" />
      </button>

      {/* Shapes split popover */}
      <div className="relative flex items-center">
        <button
          type="button"
          onClick={() => onSelectTool(lastShape)}
          title="Shape tool (R / O / L / A)"
          aria-label="Shape tool"
          aria-pressed={isShapeActive}
          className={`w-8 h-9 rounded-l-xl flex items-center justify-center transition-colors ${
            isShapeActive ? 'bg-blue-600 text-white' : 'text-[#CBD5E1] hover:text-white hover:bg-[#272B35]'
          }`}
        >
          <ShapeIcon className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setShapesOpen((v) => !v)}
          title="More shapes"
          aria-label="More shapes"
          aria-expanded={shapesOpen}
          className={`w-4 h-9 rounded-r-xl flex items-center justify-center transition-colors ${
            isShapeActive
              ? 'bg-blue-600/90 text-white border-l border-blue-500/50'
              : 'text-[#8E95A5] hover:text-white hover:bg-[#272B35]'
          }`}
        >
          <ChevronUp className="w-3 h-3" />
        </button>
        {shapesOpen && (
          <div className="absolute bottom-[52px] left-0 w-40 rounded-xl bg-[#181A1F] border border-[#323744] shadow-2xl p-1 z-40">
            {SHAPE_TOOLS.map((s) => {
              const Icon = s.icon;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setLastShape(s.id);
                    onSelectTool(s.id);
                    setShapesOpen(false);
                  }}
                  className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between text-xs font-medium ${
                    activeTool === s.id
                      ? 'bg-blue-600 text-white'
                      : 'text-[#CBD5E1] hover:bg-[#272B35] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="w-3.5 h-3.5" />
                    {s.label}
                  </span>
                  <span className="text-[10px] font-mono opacity-60">{s.shortcut}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => onSelectTool('pen')}
        title="Pen / Vector (P)"
        aria-label="Pen tool"
        aria-pressed={activeTool === 'pen'}
        className={btnCls(activeTool === 'pen')}
      >
        <PenTool className="w-4 h-4" />
      </button>

      <button
        type="button"
        onClick={() => onSelectTool('text')}
        title="Text (T)"
        aria-label="Text tool"
        aria-pressed={activeTool === 'text'}
        className={btnCls(activeTool === 'text')}
      >
        <Type className="w-4 h-4" />
      </button>

      <button
        type="button"
        onClick={() => onSelectTool('image')}
        title="Image (I)"
        aria-label="Image tool"
        aria-pressed={activeTool === 'image'}
        className={btnCls(activeTool === 'image')}
      >
        <ImageIcon className="w-4 h-4" />
      </button>

      <button
        type="button"
        onClick={() => onSelectTool('comment')}
        title="Comment (C)"
        aria-label="Comment tool"
        aria-pressed={activeTool === 'comment'}
        className={btnCls(activeTool === 'comment')}
      >
        <MessageSquare className="w-4 h-4" />
      </button>

      <div className="w-px h-5 bg-[#2E3340] mx-1" />

      {/* Compact zoom controls */}
      <button
        type="button"
        onClick={() => onUpdateWorkspace({ zoom: Math.max(0.15, Math.round((zoom - 0.1) * 100) / 100) })}
        title="Zoom out"
        aria-label="Zoom out"
        className="w-7 h-8 rounded-lg flex items-center justify-center text-[#94A3B8] hover:text-white hover:bg-[#272B35]"
      >
        <ZoomOut className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onUpdateWorkspace({ zoom: 1 })}
        title="Reset zoom to 100%"
        className="px-1.5 h-8 rounded-lg text-[11px] font-mono tabular-nums text-[#E2E8F0] hover:bg-[#272B35] min-w-[44px]"
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        type="button"
        onClick={() => onUpdateWorkspace({ zoom: Math.min(3, Math.round((zoom + 0.1) * 100) / 100) })}
        title="Zoom in"
        aria-label="Zoom in"
        className="w-7 h-8 rounded-lg flex items-center justify-center text-[#94A3B8] hover:text-white hover:bg-[#272B35]"
      >
        <ZoomIn className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={onFitZoom}
        title="Fit to screen"
        aria-label="Fit canvas to screen"
        className="w-7 h-8 rounded-lg flex items-center justify-center text-[#94A3B8] hover:text-white hover:bg-[#272B35]"
      >
        <Maximize2 className="w-3.5 h-3.5" />
      </button>

      {layoutMode === 'medium' && (
        <>
          <div className="w-px h-5 bg-[#2E3340] mx-0.5" />
          <button
            type="button"
            onClick={() => onOpenSheet('inspect')}
            title="Toggle Inspector"
            aria-label="Toggle Inspector"
            className={`${btnCls(rightOpen)} relative`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            {selectedCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-blue-500 text-white text-[8px] font-bold flex items-center justify-center">
                {selectedCount}
              </span>
            )}
          </button>
        </>
      )}
    </div>
  );
};
