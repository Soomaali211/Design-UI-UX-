import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Monitor, Play, Smartphone, Tablet, X } from 'lucide-react';
import { BreakpointMode, CanvasElement, ProjectState, ScreenTransitionType } from '../types/studio';
import { getChildElements } from '../utils/layoutRules';
import { appendPrototypeHistory, prunePrototypeHistory } from '../utils/prototypeHistory';
import { CanvasElementRenderer } from './CanvasElementRenderer';

interface PrototypeModeViewProps {
  project: ProjectState;
  onExitToDesign: () => void;
  onMarkTested: () => void;
}

function transitionClass(t: ScreenTransitionType): string {
  if (t === 'fade') return 'proto-fade';
  if (t === 'slide_left') return 'proto-slide-left';
  if (t === 'slide_up') return 'proto-slide-up';
  return '';
}

export const PrototypeModeView: React.FC<PrototypeModeViewProps> = ({
  project,
  onExitToDesign,
  onMarkTested,
}) => {
  const defaultPageId =
    project.activePageId || project.pages.find((p) => p.isHome)?.id || project.pages[0]?.id || '';
  const defaultViewport: BreakpointMode =
    project.metadata.orientation === 'portrait' || project.metadata.targetPlatform === 'mobile'
      ? 'mobile'
      : 'desktop';

  const [currentPageId, setCurrentPageId] = useState(defaultPageId);
  const [historyTrail, setHistoryTrail] = useState<string[]>(defaultPageId ? [defaultPageId] : []);
  const [viewport, setViewport] = useState<BreakpointMode>(defaultViewport);
  const [activeTransition, setActiveTransition] = useState<ScreenTransitionType>('none');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalElement, setModalElement] = useState<CanvasElement | null>(null);
  const [toggledHiddenIds, setToggledHiddenIds] = useState<Set<string>>(() => new Set());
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
      setToggledHiddenIds(new Set());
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

  if (!currentPage) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3 bg-[#181A1F] px-6 text-center text-white">
        <p className="text-sm font-semibold">This project has no pages to preview.</p>
        <p className="max-w-sm text-xs text-slate-400">
          Return to the editor and add a page before starting the prototype.
        </p>
        <button
          data-touch-target
          type="button"
          onClick={onExitToDesign}
          className="min-h-[44px] px-4 py-2 rounded-lg bg-[#2563EB] text-xs font-semibold cursor-pointer"
        >
          Back to Canvas
        </button>
      </div>
    );
  }

  const isDark = project.designSystem.themeMode === 'dark' || project.designSystem.visualStyles.includes('dark_ui');

  const navigateTo = (pageId: string, transition: ScreenTransitionType = 'fade') => {
    if (!project.pages.some((p) => p.id === pageId) || pageId === currentPageId) return;
    setActiveTransition(transition);
    setCurrentPageId(pageId);
    setHistoryTrail((prev) => appendPrototypeHistory(prev, pageId));
    setModalElement(null);
    setToggledHiddenIds(new Set());
    onMarkTested();
  };

  const navigateBack = () => {
    if (historyTrail.length <= 1) return;
    const trimmed = historyTrail.slice(0, -1);
    const prevId = trimmed[trimmed.length - 1];
    setActiveTransition('fade');
    setHistoryTrail(trimmed);
    setCurrentPageId(prevId);
    setModalElement(null);
    setToggledHiddenIds(new Set());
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

  const handleToggleElementVisibility = (targetElementId: string) => {
    setToggledHiddenIds((prev) => {
      const next = new Set(prev);
      if (next.has(targetElementId)) next.delete(targetElementId);
      else next.add(targetElementId);
      return next;
    });
    onMarkTested();
  };

  const isElementVisible = (el: CanvasElement): boolean => {
    const baseVisible = toggledHiddenIds.has(el.id) ? !el.visible : el.visible;
    if (!baseVisible) return false;
    if (viewport === 'mobile' && el.advanced.hideOnMobile) return false;
    if (viewport === 'tablet' && el.advanced.hideOnTablet) return false;
    if (viewport === 'desktop' && el.advanced.hideOnDesktop) return false;
    return true;
  };

  const renderElementTree = (el: CanvasElement): React.ReactNode => {
    if (!isElementVisible(el)) return null;
    const kids = getChildElements(currentPage.elements, el.id).filter(isElementVisible);
    const hasChildren = kids.length > 0;
    const isFlow = el.layout.positionMode === 'flow';

    return (
      <CanvasElementRenderer
        element={el}
        designSystem={project.designSystem}
        pages={project.pages}
        mode="prototype"
        breakpoint={viewport}
        hasChildren={hasChildren}
        onNavigatePage={navigateTo}
        onOpenModal={(item) => {
          setModalElement(item);
          onMarkTested();
        }}
        onToggleVisibility={handleToggleElementVisibility}
        onToast={showToast}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      >
        {hasChildren &&
          kids.map((child) =>
            isFlow ? (
              <div key={child.id} style={{ minHeight: child.frame.height, width: '100%' }}>
                {renderElementTree(child)}
              </div>
            ) : (
              <div
                key={child.id}
                style={{
                  position: 'absolute',
                  left: child.frame.x,
                  top: child.frame.y,
                  width: child.frame.width,
                  height: child.frame.height,
                  zIndex: child.zIndex,
                }}
              >
                {renderElementTree(child)}
              </div>
            )
          )}
      </CanvasElementRenderer>
    );
  };

  const widthPx = viewport === 'mobile' ? 375 : viewport === 'tablet' ? 768 : 1120;
  const rootElements = currentPage.elements
    .filter((el) => !el.parentId && isElementVisible(el))
    .sort((a, b) => a.frame.y - b.frame.y || a.frame.x - b.frame.x);

  return (
    <div className="h-full flex flex-col bg-[#1E2128] overflow-hidden">
      {/* Compact Prototype Bar */}
      <div className="min-h-[48px] bg-[#14161B] border-b border-[#2D313B] px-2 sm:px-4 py-1 flex flex-wrap items-center justify-between gap-2 text-white shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {historyTrail.length > 1 && (
            <button
              data-touch-target
              type="button"
              onClick={navigateBack}
              className="h-9 px-2.5 rounded-lg bg-[#252932] hover:bg-[#313642] text-xs font-semibold text-slate-200 flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          )}
          <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400 shrink-0">
            <Play className="w-3.5 h-3.5 fill-current" />
            <span className="hidden sm:inline">Prototype</span>
          </span>
          <div className="hidden md:flex items-center gap-1 text-xs text-slate-400 truncate">
            {historyTrail.map((pid, idx) => {
              const pg = project.pages.find((p) => p.id === pid);
              if (!pg) return null;
              return (
                <React.Fragment key={`${pid}-${idx}`}>
                  <span className="text-slate-600">/</span>
                  <button
                    type="button"
                    onClick={() => navigateTo(pid, 'fade')}
                    className={`px-1.5 py-1 hover:text-white cursor-pointer ${
                      idx === historyTrail.length - 1 ? 'text-white font-semibold' : ''
                    }`}
                  >
                    {pg.name}
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <select
            aria-label="Select prototype screen"
            value={currentPage.id}
            onChange={(e) => navigateTo(e.target.value, 'fade')}
            className="h-9 max-w-[140px] px-2 rounded-lg bg-[#20232A] border border-[#2D313B] text-xs text-white"
          >
            {project.pages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <div className="flex items-center bg-[#20232A] border border-[#2D313B] p-0.5 rounded-lg">
            {(
              [
                { id: 'mobile', icon: Smartphone, title: 'Mobile 375px' },
                { id: 'tablet', icon: Tablet, title: 'Tablet 768px' },
                { id: 'desktop', icon: Monitor, title: 'Desktop 1120px' },
              ] as const
            ).map((vp) => {
              const Icon = vp.icon;
              return (
                <button
                  key={vp.id}
                  type="button"
                  onClick={() => setViewport(vp.id)}
                  title={vp.title}
                  aria-label={vp.title}
                  className={`h-8 w-8 flex items-center justify-center rounded-md cursor-pointer ${
                    viewport === vp.id ? 'bg-[#343A46] text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              );
            })}
          </div>

          <button
            data-touch-target
            type="button"
            onClick={onExitToDesign}
            className="h-9 px-3 rounded-lg bg-[#2563EB] hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer"
          >
            Edit
          </button>
        </div>
      </div>

      {/* Interactive Device Stage */}
      <div className="flex-1 overflow-auto studio-scroll p-3 sm:p-6 flex justify-center items-start">
        <div
          key={currentPage.id}
          style={{
            width: widthPx,
            maxWidth: '100%',
            backgroundColor: currentPage.backgroundColor || (isDark ? '#0B1120' : '#F8FAFC'),
            padding:
              viewport === 'mobile'
                ? currentPage.responsiveSettings.mobile.padding
                : viewport === 'tablet'
                ? currentPage.responsiveSettings.tablet.padding
                : currentPage.responsiveSettings.desktop.padding,
          }}
          className={`rounded-2xl border border-[#343A46] shadow-2xl min-h-[620px] space-y-4 relative overflow-x-hidden ${transitionClass(
            activeTransition
          )}`}
        >
          {rootElements.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-400">
              No visible components on &ldquo;{currentPage.name}&rdquo;. Return to the Canvas to add modules.
            </div>
          ) : (
            rootElements.map((el) => {
              const hasKids = getChildElements(currentPage.elements, el.id).length > 0;
              return (
                <div
                  key={el.id}
                  style={{
                    height: hasKids && el.layout.positionMode !== 'flow' ? el.frame.height : undefined,
                    minHeight: el.type === 'header' || el.type === 'navbar' ? 60 : Math.min(480, el.frame.height),
                  }}
                >
                  {renderElementTree(el)}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Prototype Modal Dialog */}
      {modalElement && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={modalElement.content.title || 'Dialog'}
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
                <p className="text-xs text-slate-500 mt-1">
                  {modalElement.content.body || 'Interactive modal dialog state.'}
                </p>
              </div>
              <button
                data-touch-target
                type="button"
                onClick={() => setModalElement(null)}
                className="h-9 w-9 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                data-touch-target
                type="button"
                onClick={() => setModalElement(null)}
                className="h-10 px-3.5 text-xs font-medium rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                data-touch-target
                type="button"
                onClick={() => {
                  setModalElement(null);
                  showToast('Dialog action confirmed');
                }}
                style={{ background: project.designSystem.primaryColor }}
                className="h-10 px-4 text-xs font-semibold rounded-lg text-white cursor-pointer"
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
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl text-white text-xs font-semibold shadow-xl max-w-[90vw] truncate"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
};
