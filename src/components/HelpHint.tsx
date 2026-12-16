import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle, X } from 'lucide-react';
import { ContextualHelpEntry, getContextualHelp } from '../data/contextualHelp';

interface HelpHintProps {
  helpId: string;
  className?: string;
}

export const HelpHint: React.FC<HelpHintProps> = ({ helpId, className = '' }) => {
  const initialEntry = getContextualHelp(helpId);
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState(helpId);
  const [coords, setCoords] = useState<{ top: number; left: number; mobileSheet: boolean }>({
    top: 0,
    left: 0,
    mobileSheet: false,
  });

  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const hoverTimer = useRef<number | null>(null);
  const popoverId = useId();

  const entry: ContextualHelpEntry | undefined = getContextualHelp(activeId) || initialEntry;

  useEffect(() => {
    if (!open) setActiveId(helpId);
  }, [open, helpId]);

  const updatePosition = useCallback(() => {
    const btn = buttonRef.current;
    if (!btn) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    if (vw < 640) {
      setCoords({ top: vh - 20, left: 12, mobileSheet: true });
      return;
    }

    const rect = btn.getBoundingClientRect();
    const panelWidth = entry?.displayMode === 'tooltip' ? 280 : 336;
    const estHeight = entry?.displayMode === 'tooltip' ? 165 : 275;

    // Prefer placing to the left of right-side inspector controls or below/right if room exists
    let left = rect.left - panelWidth - 10;
    if (left < 12) {
      left = rect.right + 10;
    }
    if (left + panelWidth > vw - 12) {
      left = Math.max(12, vw - panelWidth - 12);
    }

    let top = rect.top - 8;
    if (top + estHeight > vh - 12) {
      top = Math.max(12, vh - estHeight - 12);
    }

    setCoords({ top, left, mobileSheet: false });
  }, [entry?.displayMode]);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (panelRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onScrollOrResize = () => updatePosition();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [open, updatePosition]);

  if (!entry) return null;

  const isTooltip = entry.displayMode === 'tooltip' && activeId === helpId;

  const handleMouseEnter = () => {
    if (!isTooltip) return;
    if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => {
      setOpen(true);
    }, 180);
  };

  const handleMouseLeave = () => {
    if (!isTooltip) return;
    if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => {
      setOpen(false);
    }, 160);
  };

  return (
    <>
      <button data-touch-target
        ref={buttonRef}
        type="button"
        aria-label={`Help: ${entry.englishLabel}`}
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={`inline-flex items-center justify-center rounded-full text-slate-400 hover:text-blue-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors p-0.5 align-middle ${className}`}
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>

      {open &&
        createPortal(
          <div
            ref={panelRef}
            id={popoverId}
            role={isTooltip ? 'tooltip' : 'dialog'}
            aria-label={entry.englishLabel}
            onMouseEnter={() => {
              if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
            }}
            onMouseLeave={handleMouseLeave}
            onClick={(e) => e.stopPropagation()}
            style={
              coords.mobileSheet
                ? {
                    position: 'fixed',
                    left: 12,
                    right: 12,
                    bottom: 12,
                    zIndex: 100,
                  }
                : {
                    position: 'fixed',
                    top: coords.top,
                    left: coords.left,
                    width: isTooltip ? 280 : 336,
                    zIndex: 100,
                  }
            }
            className="bg-slate-950 text-slate-100 rounded-xl border border-slate-700/90 shadow-2xl p-3.5 text-xs space-y-2.5 select-text"
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2">
              <div>
                <div className="font-display font-bold text-white text-xs leading-snug">{entry.englishLabel}</div>
                <div className="text-[10px] text-blue-300 font-medium mt-0.5">
                  {entry.level === 1
                    ? 'Core Concept · Sharaxaad Muhiim ah'
                    : entry.level === 2
                    ? 'Setting Guide · Hagaha Dejinta'
                    : 'Workflow Guide · Hagaha Tallaabada'}
                </div>
              </div>
              <button data-touch-target
                type="button"
                aria-label="Close help"
                onClick={() => setOpen(false)}
                className="p-1 text-slate-400 hover:text-white rounded"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2 leading-relaxed">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Waa maxay?</span>
                <p className="text-slate-100 text-[11.5px] mt-0.5">{entry.whatItIs}</p>
              </div>

              {entry.whatItDoes && (
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Maxay qabataa?</span>
                  <p className="text-slate-200 text-[11.5px] mt-0.5">{entry.whatItDoes}</p>
                </div>
              )}

              {entry.whyItMatters && (
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Maxay muhiim u tahay?</span>
                  <p className="text-slate-200 text-[11.5px] mt-0.5">{entry.whyItMatters}</p>
                </div>
              )}

              {entry.example && (
                <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400 block">
                    Tusaale isticmaal
                  </span>
                  <p className="text-slate-200 text-[11px] mt-0.5">{entry.example}</p>
                </div>
              )}
            </div>

            {entry.relatedIds && entry.relatedIds.length > 0 && (
              <div className="pt-1.5 border-t border-slate-800 flex items-center flex-wrap gap-1.5">
                <span className="text-[10px] text-slate-400">Related:</span>
                {entry.relatedIds.map((rid) => {
                  const rel = getContextualHelp(rid);
                  if (!rel) return null;
                  return (
                    <button data-touch-target
                      key={rid}
                      type="button"
                      onClick={() => setActiveId(rid)}
                      className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-medium text-blue-300 transition-colors"
                    >
                      {rel.englishLabel}
                    </button>
                  );
                })}
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
};
