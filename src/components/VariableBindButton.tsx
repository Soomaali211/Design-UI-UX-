import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link2, Search, Unlink2, Variable } from 'lucide-react';
import {
  BindablePropertyPath,
  DesignVariable,
  ProjectState,
  SitemapPage,
  VariableType,
} from '../types/studio';
import { isVariableCompatibleWithProperty } from '../engine/VariableBindingManager';
import { resolveActiveModes, resolveVariableValue } from '../engine/VariableResolver';

interface VariableBindButtonProps {
  project: ProjectState;
  activePage?: SitemapPage;
  path: BindablePropertyPath;
  boundVariableId?: string;
  expectedType?: VariableType;
  label?: string;
  onBind: (variableId: string) => void;
  onUnbind: () => void;
  onOpenVariables?: () => void;
  compact?: boolean;
}

export const VariableBindButton: React.FC<VariableBindButtonProps> = ({
  project,
  activePage,
  path,
  boundVariableId,
  expectedType,
  label,
  onBind,
  onUnbind,
  onOpenVariables,
  compact = true,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);

  const variables = project.variables || [];
  const collections = project.variableCollections || [];
  const boundVar = boundVariableId ? variables.find((v) => v.id === boundVariableId) : undefined;

  const activeModes = useMemo(() => resolveActiveModes(project, activePage), [project, activePage]);
  const varMap = useMemo(() => new Map(variables.map((v) => [v.id, v])), [variables]);
  const colMap = useMemo(() => new Map(collections.map((c) => [c.id, c])), [collections]);

  const compatible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return variables.filter((v) => {
      if (!isVariableCompatibleWithProperty(v, path, expectedType)) return false;
      if (!q) return true;
      return v.name.toLowerCase().includes(q) || (colMap.get(v.collectionId)?.name || '').toLowerCase().includes(q);
    });
  }, [variables, path, expectedType, query, colMap]);

  const grouped = useMemo(() => {
    const map = new Map<string, { collectionName: string; items: DesignVariable[] }>();
    for (const v of compatible) {
      const colName = colMap.get(v.collectionId)?.name || 'Variables';
      const entry = map.get(v.collectionId) || { collectionName: colName, items: [] };
      entry.items.push(v);
      map.set(v.collectionId, entry);
    }
    return Array.from(map.values());
  }, [compatible, colMap]);

  const openPopover = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (open) {
      setOpen(false);
      return;
    }
    const rect = btnRef.current?.getBoundingClientRect();
    const popW = 248;
    const popH = 290;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (rect) {
      const left = Math.max(8, Math.min(vw - popW - 8, rect.right - popW));
      const top = rect.bottom + popH + 8 <= vh ? rect.bottom + 6 : Math.max(8, rect.top - popH - 6);
      setCoords({ top, left });
    }
    setQuery('');
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const handleOutside = (ev: MouseEvent) => {
      const target = ev.target as Node;
      if (btnRef.current?.contains(target) || popRef.current?.contains(target)) return;
      setOpen(false);
    };
    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const resolvedBound = boundVar ? resolveVariableValue(boundVar.id, varMap, colMap, activeModes) : null;

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={openPopover}
        aria-label={boundVar ? `Bound to variable ${boundVar.name}` : `Bind ${label || path} variable`}
        title={boundVar ? `${boundVar.name} (${String(resolvedBound?.value ?? '')})` : `Bind variable to ${label || path}`}
        className={`inline-flex items-center justify-center gap-1 rounded border transition-colors shrink-0 cursor-pointer ${
          boundVar
            ? 'border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100'
            : 'border-slate-200 bg-white text-slate-400 hover:text-slate-800 hover:border-slate-300'
        } ${compact && !boundVar ? 'w-6 h-6' : 'h-6 px-1.5 max-w-[116px]'}`}
      >
        {boundVar?.type === 'color' && typeof resolvedBound?.value === 'string' ? (
          <span
            className="w-2.5 h-2.5 rounded-xs border border-slate-300 shrink-0"
            style={{ backgroundColor: resolvedBound.value }}
          />
        ) : (
          <Variable className="w-3 h-3 shrink-0" />
        )}
        {boundVar && <span className="text-[10px] font-medium truncate">{boundVar.name}</span>}
      </button>

      {open &&
        createPortal(
          <div
            ref={popRef}
            style={{ top: coords.top, left: coords.left, width: 248 }}
            onMouseDown={(e) => e.stopPropagation()}
            className="fixed z-[1100] rounded-lg border border-slate-200 bg-white shadow-xl text-slate-900 overflow-hidden"
          >
            <div className="px-2.5 py-2 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50">
              <span className="text-[11px] font-semibold text-slate-800 truncate">
                {label ? `${label} Variable` : 'Bind Variable'}
              </span>
              {boundVar && (
                <button
                  type="button"
                  onClick={() => {
                    onUnbind();
                    setOpen(false);
                  }}
                  className="inline-flex items-center gap-1 text-[10px] font-medium text-rose-600 hover:underline whitespace-nowrap cursor-pointer"
                >
                  <Unlink2 className="w-3 h-3" /> Unbind
                </button>
              )}
            </div>

            <div className="p-2 border-b border-slate-100">
              <div className="relative">
                <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search variables..."
                  className="w-full pl-6 pr-2 py-1 text-[11px] rounded border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="max-h-52 overflow-y-auto studio-scroll p-1.5 space-y-2">
              {grouped.length === 0 ? (
                <div className="px-2 py-4 text-center text-[11px] text-slate-500 space-y-1.5">
                  <div>No matching variables</div>
                  {onOpenVariables && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onOpenVariables();
                      }}
                      className="text-blue-600 font-medium hover:underline cursor-pointer"
                    >
                      Create in Variables
                    </button>
                  )}
                </div>
              ) : (
                grouped.map((group) => (
                  <div key={group.collectionName}>
                    <div className="px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      {group.collectionName}
                    </div>
                    <div className="space-y-0.5">
                      {group.items.map((v) => {
                        const res = resolveVariableValue(v.id, varMap, colMap, activeModes);
                        const active = v.id === boundVariableId;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => {
                              onBind(v.id);
                              setOpen(false);
                            }}
                            className={`w-full px-1.5 py-1.5 rounded flex items-center justify-between gap-2 text-left text-[11px] cursor-pointer ${
                              active
                                ? 'bg-blue-50 text-blue-800 font-medium'
                                : 'text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <span className="flex items-center gap-1.5 min-w-0">
                              {v.type === 'color' && typeof res.value === 'string' ? (
                                <span
                                  className="w-3.5 h-3.5 rounded-xs border border-slate-300 shrink-0"
                                  style={{ backgroundColor: res.value }}
                                />
                              ) : (
                                <Link2 className="w-3 h-3 text-slate-400 shrink-0" />
                              )}
                              <span className="truncate">{v.name}</span>
                            </span>
                            <span className="text-[10px] font-mono text-slate-500 tabular-nums shrink-0 max-w-[72px] truncate">
                              {res.cycle ? 'Cycle' : String(res.value)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {onOpenVariables && (
              <div className="px-2 py-1.5 border-t border-slate-100 bg-slate-50">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenVariables();
                  }}
                  className="w-full text-left text-[10px] font-medium text-blue-600 hover:underline cursor-pointer"
                >
                  Manage Variables &amp; Modes
                </button>
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
};
