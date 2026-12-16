import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Monitor, Play, Smartphone, Tablet, X } from 'lucide-react';
import { BreakpointMode, CanvasElement, ProjectState } from '../types/studio';
import { CanvasElementRenderer } from './CanvasElementRenderer';
import { HelpHint } from './HelpHint';
import { appendPrototypeHistory, prunePrototypeHistory } from '../utils/prototypeHistory';

interface PrototypeModeViewProps {
  project: ProjectState;
  onExitToDesign: () => void;
  onMarkTested: () => void;
}

export const PrototypeModeView: React.FC<PrototypeModeViewProps> = ({
  project,
  onExitToDesign,
  onMarkTested,
}) => {
  const [currentPageId, setCurrentPageId] = useState(project.activePageId || project.pages[0]?.id);
  const [historyTrail, setHistoryTrail] = useState<string[]>([project.activePageId || project.pages[0]?.id]);
  const [viewport, setViewport] = useState<BreakpointMode>('desktop');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalElement, setModalElement] = useState<CanvasElement | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  useEffect(() => {
    const validIds = new Set(project.pages.map((page) => page.id));
    if (!validIds.has(currentPageId)) {
      const fallbackId = project.pages[0]?.id;
      if (fallbackId) {
        setCurrentPageId(fallbackId);
        setHistoryTrail([fallbackId]);
      } else {
        setHistoryTrail([]);
      }
      setModalElement(null);
      return;
    }

    setHistoryTrail((previous) => {
      const nextTrail = prunePrototypeHistory(previous, validIds, currentPageId);
      return nextTrail.length === previous.length && nextTrail.every((id, index) => id === previous[index])
        ? previous
        : nextTrail;
    });
  }, [project.pages, currentPageId]);

  const currentPage = project.pages.find((p) => p.id === currentPageId) || project.pages[0];

  // A project can legitimately contain no pages (for example, an imported or
  // partially recovered blank document). Keep the prototype player usable
  // instead of dereferencing currentPage.id/elements below.
  if (!currentPage) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3 bg-slate-900 px-6 text-center text-white">
        <p className="text-sm font-semibold">This project has no pages to preview.</p>
        <p className="max-w-sm text-xs text-slate-400">
          Return to the editor and add a page before starting the prototype.
        </p>
        <button data-touch-target
          type="button"
          onClick={onExitToDesign}
          className="min-h-[44px] px-4 py-2 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-medium"
        >
          Back to Editor
        </button>
      </div>
    );
  }

  const isDark = project.designSystem.themeMode === 'dark' || project.designSystem.visualStyles.includes('dark_ui');

  const navigateTo = (pageId: string) => {
    if (!project.pages.some((p) => p.id === pageId) || pageId === currentPageId) return;
    setCurrentPageId(pageId);
    setHistoryTrail((prev) => appendPrototypeHistory(prev, pageId));
    setModalElement(null);
    onMarkTested();
  };

  const navigateBack = () => {
    if (historyTrail.length <= 1) return;
    const trimmed = historyTrail.slice(0, -1);
    const prevId = trimmed[trimmed.length - 1];
    setHistoryTrail(trimmed);
    setCurrentPageId(prevId);
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    onMarkTested();
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 2400);
  };

  const widthPx = viewport === 'mobile' ? 375 : viewport === 'tablet' ? 768 : 1120;

  const visibleElements = [...currentPage.elements]
    .filter((el) => {
      if (!el.visible) return false;
      if (viewport === 'mobile' && el.advanced.hideOnMobile) return false;
      if (viewport === 'tablet' && el.advanced.hideOnTablet) return false;
      if (viewport === 'desktop' && el.advanced.hideOnDesktop) return false;
      return true;
    })
    .sort((a, b) => a.frame.y - b.frame.y || a.frame.x - b.frame.x);

  return (
    <div className="h-full flex flex-col bg-slate-900 overflow-hidden">
      {/* Prototype Player Controls */}
      <div className="min-h-12 bg-slate-950 border-b border-slate-800 px-2 sm:px-4 py-1 flex flex-wrap items-center justify-between gap-2 text-white shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {historyTrail.length > 1 && (
            <button data-touch-target
              type="button"
              onClick={navigateBack}
              className="min-h-[44px] min-w-[44px] px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 flex items-center justify-center gap-1 shrink-0"
              title="Go to previous page"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>Back</span>
            </button>
          )}
          <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400 shrink-0">
            <Play className="w-3.5 h-3.5" />
            <span>Interactive Prototype</span>
            <HelpHint helpId="workflow_prototype_mode" />
          </span>
          <span className="text-slate-600 hidden sm:inline">/</span>
          <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-400 truncate">
            {historyTrail.map((pid, idx) => {
              const pg = project.pages.find((p) => p.id === pid);
              if (!pg) return null;
              return (
                <React.Fragment key={`${pid}-${idx}`}>
                  {idx > 0 && <span className="text-slate-600">→</span>}
                  <button data-touch-target
                    type="button"
                    onClick={() => navigateTo(pid)}
                    className={`min-h-[44px] px-2 hover:text-white ${idx === historyTrail.length - 1 ? 'text-white font-semibold' : ''}`}
                  >
                    {pg.name}
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Page Selector & Viewport Switcher */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
          <select
            aria-label="Select prototype page"
            value={currentPage.id}
            onChange={(e) => navigateTo(e.target.value)}
            className="sm:hidden min-h-[44px] max-w-[116px] px-2 py-1 rounded bg-slate-900 border border-slate-800 text-xs text-white"
          >
            {project.pages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <div className="hidden sm:flex items-center gap-1 bg-slate-900 border border-slate-800 p-0.5 rounded-lg">
            {project.pages.map((p) => (
              <button data-touch-target
                key={p.id}
                type="button"
                onClick={() => navigateTo(p.id)}
                className={`min-h-[44px] px-3 py-1 rounded text-xs font-medium transition-colors ${
                  p.id === currentPage.id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 p-0.5 rounded-lg">
            <button data-touch-target
              type="button"
              onClick={() => setViewport('mobile')}
              className={`min-h-[44px] min-w-[44px] p-1.5 flex items-center justify-center rounded ${viewport === 'mobile' ? 'bg-slate-700 text-white' : 'text-slate-400'}`}
              title="Mobile 375px"
            >
              <Smartphone className="w-3.5 h-3.5" />
            </button>
            <button data-touch-target
              type="button"
              onClick={() => setViewport('tablet')}
              className={`min-h-[44px] min-w-[44px] p-1.5 flex items-center justify-center rounded ${viewport === 'tablet' ? 'bg-slate-700 text-white' : 'text-slate-400'}`}
              title="Tablet 768px"
            >
              <Tablet className="w-3.5 h-3.5" />
            </button>
            <button data-touch-target
              type="button"
              onClick={() => setViewport('desktop')}
              className={`min-h-[44px] min-w-[44px] p-1.5 flex items-center justify-center rounded ${viewport === 'desktop' ? 'bg-slate-700 text-white' : 'text-slate-400'}`}
              title="Desktop 1120px"
            >
              <Monitor className="w-3.5 h-3.5" />
            </button>
          </div>

          <button data-touch-target
            type="button"
            onClick={onExitToDesign}
            className="min-h-[44px] px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200"
          >
            Back to Editor
          </button>
        </div>
      </div>

      {/* Live App Viewport */}
      <div className="flex-1 overflow-auto p-4 md:p-8 flex justify-center items-start relative">
        <div
          style={{
            width: widthPx,
            maxWidth: '100%',
            backgroundColor: isDark ? '#0B1120' : '#F8FAFC',
            padding:
              viewport === 'mobile'
                ? currentPage.responsiveSettings.mobile.padding
                : viewport === 'tablet'
                ? currentPage.responsiveSettings.tablet.padding
                : currentPage.responsiveSettings.desktop.padding,
          }}
          className="rounded-2xl border border-slate-700 shadow-2xl min-h-[640px] space-y-4 relative transition-all duration-200"
        >
          {visibleElements.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-400">
              No visible components on "{currentPage.name}". Return to the Canvas Editor to add modules.
            </div>
          ) : (
            visibleElements.map((el) => (
              <div key={el.id} style={{ minHeight: el.type === 'header' || el.type === 'navbar' ? 64 : Math.min(340, el.frame.height) }}>
                <CanvasElementRenderer
                  element={el}
                  designSystem={project.designSystem}
                  pages={project.pages}
                  mode="prototype"
                  breakpoint={viewport}
                  onNavigatePage={navigateTo}
                  onOpenModal={(item) => {
                    setModalElement(item);
                    onMarkTested();
                  }}
                  onToast={showToast}
                  searchQuery={searchQuery}
                  onSearchChange={(q) => setSearchQuery(q)}
                />
              </div>
            ))
          )}

          {/* Prototype Modal Dialog */}
          {modalElement && (
            <div
              onClick={() => setModalElement(null)}
              className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="bg-white text-slate-900 rounded-xl border border-slate-200 shadow-2xl max-w-md w-full p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display font-bold text-base">{modalElement.content.title}</h3>
                    <p className="text-xs text-slate-500 mt-1">{modalElement.content.body || 'Interactive modal dialog state.'}</p>
                  </div>
                  <button data-touch-target type="button" onClick={() => setModalElement(null)} className="min-h-[44px] min-w-[44px] flex items-center justify-center p-1 text-slate-400 hover:text-slate-700">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button data-touch-target
                    type="button"
                    onClick={() => setModalElement(null)}
                    className="min-h-[44px] px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button data-touch-target
                    type="button"
                    onClick={() => {
                      setModalElement(null);
                      showToast('Dialog action confirmed');
                    }}
                    style={{ background: project.designSystem.primaryColor }}
                    className="min-h-[44px] px-4 py-2 text-xs font-semibold rounded-lg text-white"
                  >
                    Confirm
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Live Prototype Toast */}
          {toastMsg && (
            <div
              style={{ background: project.designSystem.primaryColor }}
              className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl text-white text-xs font-semibold shadow-xl"
            >
              {toastMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
