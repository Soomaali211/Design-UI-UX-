import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Component as ComponentIcon,
  Copy,
  EyeOff,
  Group,
  Layers,
  Lock,
  RotateCcw,
  Trash2,
  Ungroup,
  Unlink,
  Unlock,
  Zap,
} from 'lucide-react';
import { CanvasElement, ResolvedComponentRole } from '../types/studio';
import { SomaliHelpText } from './SomaliHelpText';

export interface CanvasContextMenuProps {
  x: number;
  y: number;
  element: CanvasElement;
  selectedCount: number;
  role: ResolvedComponentRole;
  hasMainTarget: boolean;
  onClose: () => void;
  onCreateComponent: () => void;
  onCombineComponentSet: () => void;
  onGoToMain: () => void;
  onResetOverrides: () => void;
  onDetach: () => void;
  onAddInteraction: () => void;
  onDuplicate: () => void;
  onGroup: () => void;
  onUngroup: () => void;
  onBringForward: () => void;
  onSendBackward: () => void;
  onToggleLock: () => void;
  onHide: () => void;
  onDelete: () => void;
}

export const CanvasContextMenu: React.FC<CanvasContextMenuProps> = ({
  x,
  y,
  element,
  selectedCount,
  role,
  hasMainTarget,
  onClose,
  onCreateComponent,
  onCombineComponentSet,
  onGoToMain,
  onResetOverrides,
  onDetach,
  onAddInteraction,
  onDuplicate,
  onGroup,
  onUngroup,
  onBringForward,
  onSendBackward,
  onToggleLock,
  onHide,
  onDelete,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const menuW = 224;
  const menuH = 380;
  const left = typeof window !== 'undefined' ? Math.max(8, Math.min(window.innerWidth - menuW - 8, x)) : x;
  const top = typeof window !== 'undefined' ? Math.max(8, Math.min(window.innerHeight - menuH - 8, y)) : y;

  useEffect(() => {
    const onOutside = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', onOutside, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onOutside, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const isInstance = role === 'instance' || role === 'nested_instance';
  const hasOverrides = (element.overriddenProps || []).length > 0;
  const isGroup = element.type === 'group' || Boolean(element.groupId);

  const run = (fn: () => void) => () => {
    fn();
    onClose();
  };

  const itemClass =
    'w-full px-3 py-2 text-left text-xs text-slate-800 hover:bg-slate-100 flex items-center gap-2 cursor-pointer whitespace-nowrap';

  return createPortal(
    <div
      ref={ref}
      role="menu"
      aria-label={`Actions for ${element.name}`}
      style={{ left, top, width: menuW }}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed z-[1200] rounded-lg border border-slate-200 bg-white shadow-2xl py-1 text-slate-900 select-none"
    >
      <div className="px-3 py-1.5 border-b border-slate-100 text-[10px] font-semibold text-slate-500 truncate">
        {selectedCount > 1 ? `${selectedCount} elements` : element.name}
        <SomaliHelpText helpId="canvas_context_menu" className="mt-1 text-[9px] leading-snug text-slate-500 whitespace-normal font-normal" />
      </div>

      {selectedCount >= 2 ? (
        <button data-touch-target type="button" role="menuitem" onClick={run(onCombineComponentSet)} className={itemClass}>
          <Layers className="w-3.5 h-3.5 text-purple-600" /> Combine as Component Set
        </button>
      ) : role === 'none' || role === 'detached' ? (
        <button data-touch-target type="button" role="menuitem" onClick={run(onCreateComponent)} className={itemClass}>
          <ComponentIcon className="w-3.5 h-3.5 text-purple-600" /> Create Component
        </button>
      ) : null}

      {isInstance && hasMainTarget && (
        <button data-touch-target type="button" role="menuitem" onClick={run(onGoToMain)} className={itemClass}>
          <ArrowUpRight className="w-3.5 h-3.5 text-purple-600" /> Go to Main Component
        </button>
      )}
      {isInstance && hasOverrides && (
        <button data-touch-target type="button" role="menuitem" onClick={run(onResetOverrides)} className={itemClass}>
          <RotateCcw className="w-3.5 h-3.5 text-purple-600" /> Reset All Overrides
        </button>
      )}
      {(isInstance || role === 'main') && (
        <button data-touch-target type="button" role="menuitem" onClick={run(onDetach)} className={itemClass}>
          <Unlink className="w-3.5 h-3.5 text-slate-500" /> Detach Instance
        </button>
      )}

      <button data-touch-target type="button" role="menuitem" onClick={run(onAddInteraction)} className={itemClass}>
        <Zap className="w-3.5 h-3.5 text-blue-600" /> Add Interaction
      </button>

      <div className="my-1 border-t border-slate-100" />

      <button data-touch-target type="button" role="menuitem" onClick={run(onDuplicate)} className={itemClass}>
        <Copy className="w-3.5 h-3.5 text-slate-500" /> Duplicate
      </button>
      {selectedCount >= 2 && (
        <button data-touch-target type="button" role="menuitem" onClick={run(onGroup)} className={itemClass}>
          <Group className="w-3.5 h-3.5 text-slate-500" /> Group Selection
        </button>
      )}
      {isGroup && (
        <button data-touch-target type="button" role="menuitem" onClick={run(onUngroup)} className={itemClass}>
          <Ungroup className="w-3.5 h-3.5 text-slate-500" /> Ungroup
        </button>
      )}
      <button data-touch-target type="button" role="menuitem" onClick={run(onBringForward)} className={itemClass}>
        <ArrowUp className="w-3.5 h-3.5 text-slate-500" /> Bring Forward
      </button>
      <button data-touch-target type="button" role="menuitem" onClick={run(onSendBackward)} className={itemClass}>
        <ArrowDown className="w-3.5 h-3.5 text-slate-500" /> Send Backward
      </button>

      <div className="my-1 border-t border-slate-100" />

      <button data-touch-target type="button" role="menuitem" onClick={run(onToggleLock)} className={itemClass}>
        {element.locked ? <Unlock className="w-3.5 h-3.5 text-slate-500" /> : <Lock className="w-3.5 h-3.5 text-slate-500" />}
        {element.locked ? 'Unlock' : 'Lock'}
      </button>
      <button data-touch-target type="button" role="menuitem" onClick={run(onHide)} className={itemClass}>
        <EyeOff className="w-3.5 h-3.5 text-slate-500" /> Hide Layer
      </button>
      <button
        data-touch-target
        type="button"
        role="menuitem"
        onClick={run(onDelete)}
        className="w-full px-3 py-2 text-left text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer whitespace-nowrap"
      >
        <Trash2 className="w-3.5 h-3.5" /> Delete
      </button>
    </div>,
    document.body
  );
};
