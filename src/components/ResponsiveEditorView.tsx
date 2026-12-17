import React, { useState } from 'react';
import { Monitor, Smartphone, Tablet } from 'lucide-react';
import { BreakpointMode, CanvasElement, ProjectState, SitemapPage } from '../types/studio';
import { getChildElements } from '../utils/layoutRules';
import { StudioAction } from '../utils/studioReducer';
import { SOMALI_ERROR_MESSAGES } from '../utils/validationMessages';
import { CanvasElementRenderer } from './CanvasElementRenderer';
import { HelpHint } from './HelpHint';
import { SomaliHelpText } from './SomaliHelpText';

interface ResponsiveEditorViewProps {
  project: ProjectState;
  activePage: SitemapPage;
  dispatch: React.Dispatch<StudioAction>;
  onContinueToPrototype: () => void;
}

export const ResponsiveEditorView: React.FC<ResponsiveEditorViewProps> = ({
  project,
  activePage,
  dispatch,
  onContinueToPrototype,
}) => {
  const [viewMode, setViewMode] = useState<'simultaneous' | BreakpointMode>('simultaneous');
  const [selectedElId, setSelectedElId] = useState<string>(activePage.elements[0]?.id || '');

  const isDark = project.designSystem.themeMode === 'dark' || project.designSystem.visualStyles.includes('dark_ui');
  const selectedEl = activePage.elements.find((e) => e.id === selectedElId) || activePage.elements[0];
  const sortedElements = [...activePage.elements].sort((a, b) => a.frame.y - b.frame.y || a.frame.x - b.frame.x);

  const renderViewportColumn = (bp: BreakpointMode, widthPx: number, label: string) => {
    const isVisibleOnBp = (el: CanvasElement): boolean => {
      if (!el.visible) return false;
      if (bp === 'mobile' && el.advanced.hideOnMobile) return false;
      if (bp === 'tablet' && el.advanced.hideOnTablet) return false;
      if (bp === 'desktop' && el.advanced.hideOnDesktop) return false;
      return true;
    };

    const visibleElements = sortedElements.filter(isVisibleOnBp);
    const rootVisible = sortedElements.filter((el) => !el.parentId && isVisibleOnBp(el));

    const renderNode = (el: CanvasElement, isRoot: boolean): React.ReactNode => {
      const isSel = selectedEl?.id === el.id;
      const kids = getChildElements(activePage.elements, el.id).filter(isVisibleOnBp);
      const hasChildren = kids.length > 0;
      const isFlow = el.layout.positionMode === 'flow';

      return (
        <div
          key={el.id}
          role="button"
          tabIndex={0}
          aria-pressed={isSel}
          aria-label={`Select ${el.name} in ${label} preview`}
          onClick={(event) => {
            event.stopPropagation();
            setSelectedElId(el.id);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              event.stopPropagation();
              setSelectedElId(el.id);
            }
          }}
          style={{
            height: isRoot ? (hasChildren && !isFlow ? el.frame.height : undefined) : isFlow ? undefined : '100%',
            minHeight: isRoot ? Math.min(240, el.frame.height) : isFlow ? el.frame.height : undefined,
            width: '100%',
          }}
          className={`cursor-pointer transition-all rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
            isSel ? 'ring-2 ring-blue-600' : 'hover:ring-1 hover:ring-blue-400'
          }`}
        >
          <CanvasElementRenderer
            element={el}
            designSystem={project.designSystem}
            pages={project.pages}
            mode="design"
            breakpoint={bp}
            hasChildren={hasChildren}
          >
            {hasChildren &&
              kids.map((child) =>
                isFlow ? (
                  <div key={child.id} style={{ minHeight: child.frame.height, width: '100%' }}>
                    {renderNode(child, false)}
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
                    {renderNode(child, false)}
                  </div>
                )
              )}
          </CanvasElementRenderer>
        </div>
      );
    };

    const pagePad =
      bp === 'mobile'
        ? activePage.responsiveSettings.mobile.padding
        : bp === 'tablet'
        ? activePage.responsiveSettings.tablet.padding
        : activePage.responsiveSettings.desktop.padding;

    const overflowIssue =
      bp !== 'desktop'
        ? visibleElements.find((el) => {
            const ov = el.responsiveOverrides?.[bp];
            const effW = ov?.width ?? el.frame.width;
            const excessivePad = (ov?.padding ?? el.layout.padding) * 2 + pagePad * 2 >= widthPx;
            const unstackedGridOverflow = (ov?.gridCols ?? (bp === 'mobile' ? 1 : el.layout.gridCols)) > (bp === 'mobile' ? 2 : 4);
            const explicitWidthOverflow = ov?.width !== undefined && effW > widthPx;
            return explicitWidthOverflow || excessivePad || unstackedGridOverflow;
          })
        : undefined;

    return (
      <div key={bp} className="flex flex-col items-center gap-2 shrink-0">
        <div className="flex items-center gap-2 text-xs font-mono text-slate-600 tabular-nums">
          {bp === 'mobile' && <Smartphone className="w-3.5 h-3.5" />}
          {bp === 'tablet' && <Tablet className="w-3.5 h-3.5" />}
          {bp === 'desktop' && <Monitor className="w-3.5 h-3.5" />}
          <span className="font-semibold text-slate-800">{label}</span>
          <span className="text-slate-400">· {widthPx}px</span>
        </div>

        {overflowIssue && (
          <div
            role="alert"
            style={{ width: widthPx }}
            className="p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 text-[11px] leading-snug space-y-2"
          >
            <div>
              {SOMALI_ERROR_MESSAGES.responsiveOverflow(
                overflowIssue.name,
                (bp !== 'desktop' ? overflowIssue.responsiveOverrides?.[bp]?.width : undefined) ?? overflowIssue.frame.width,
                label,
                widthPx
              ).message}
            </div>
            {bp !== 'desktop' && (
              <button data-touch-target
                type="button"
                onClick={() =>
                  dispatch({
                    type: 'UPDATE_RESPONSIVE_OVERRIDE',
                    id: overflowIssue.id,
                    breakpoint: bp,
                    patch: { width: undefined, padding: 14, gridCols: 1 },
                  })
                }
                className="px-2.5 py-1 rounded bg-amber-900 text-white text-[11px] font-semibold hover:bg-amber-800"
              >
                Auto-Fit to {label}
              </button>
            )}
          </div>
        )}

        <div
          style={{
            width: widthPx,
            backgroundColor: isDark ? '#0B1120' : '#F8FAFC',
            padding: pagePad,
          }}
          className="rounded-2xl border border-slate-300 shadow-lg min-h-[600px] space-y-3 overflow-hidden"
        >
          {rootVisible.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 border border-dashed border-slate-300 rounded-xl">
              All elements are hidden or empty on {bp}.
            </div>
          ) : (
            rootVisible.map((el) => renderNode(el, true))
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col lg:flex-row overflow-hidden bg-slate-100">
      {/* Left Breakpoint Inspector */}
      <aside className="w-full lg:w-80 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col shrink-0 max-h-[42vh] lg:max-h-none">
        <div className="p-4 border-b border-slate-200 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <h2 className="font-display font-bold text-sm text-slate-900">Responsive Editor</h2>
              <HelpHint helpId="responsive_breakpoints" />
            </div>
            <select
              value={activePage.id}
              onChange={(e) => dispatch({ type: 'SET_ACTIVE_PAGE', pageId: e.target.value })}
              className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
            >
              {project.pages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <p className="text-xs text-slate-500">
            Strategy: <strong className="text-slate-700">{project.metadata.strategy}</strong>. Customize breakpoint overrides below.
          </p>
          <SomaliHelpText helpId="responsive_breakpoints" />
        </div>

        <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-5 text-xs">
          {/* Page Breakpoint Settings */}
          <div className="space-y-2.5">
            <span className="font-semibold text-slate-800 inline-flex items-center gap-1">
              <span>Page Breakpoint Padding</span>
              <HelpHint helpId="padding" />
            </span>
            <div className="grid grid-cols-3 gap-2">
              <label className="text-[11px] text-slate-600">
                Desktop
                <input
                  type="number"
                  min={0}
                  max={96}
                  value={activePage.responsiveSettings.desktop.padding}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_PAGE',
                      pageId: activePage.id,
                      patch: {
                        responsiveSettings: {
                          ...activePage.responsiveSettings,
                          desktop: {
                            ...activePage.responsiveSettings.desktop,
                            padding: Math.max(0, Math.min(96, Number(e.target.value) || 0)),
                          },
                        },
                      },
                    })
                  }
                  className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                />
              </label>
              <label className="text-[11px] text-slate-600">
                Tablet
                <input
                  type="number"
                  min={0}
                  max={96}
                  value={activePage.responsiveSettings.tablet.padding}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_PAGE',
                      pageId: activePage.id,
                      patch: {
                        responsiveSettings: {
                          ...activePage.responsiveSettings,
                          tablet: {
                            ...activePage.responsiveSettings.tablet,
                            padding: Math.max(0, Math.min(96, Number(e.target.value) || 0)),
                          },
                        },
                      },
                    })
                  }
                  className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                />
              </label>
              <label className="text-[11px] text-slate-600">
                Mobile
                <input
                  type="number"
                  min={0}
                  max={96}
                  value={activePage.responsiveSettings.mobile.padding}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_PAGE',
                      pageId: activePage.id,
                      patch: {
                        responsiveSettings: {
                          ...activePage.responsiveSettings,
                          mobile: {
                            ...activePage.responsiveSettings.mobile,
                            padding: Math.max(0, Math.min(96, Number(e.target.value) || 0)),
                          },
                        },
                      },
                    })
                  }
                  className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                />
              </label>
            </div>
          </div>

          {/* Element-level Responsive Overrides */}
          {selectedEl && (
            <div className="space-y-3 pt-3 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900">Element Overrides</span>
                <select
                  value={selectedEl.id}
                  onChange={(e) => setSelectedElId(e.target.value)}
                  className="px-2 py-1 text-[11px] border border-slate-300 rounded bg-white max-w-[150px]"
                >
                  {sortedElements.map((el: CanvasElement) => (
                    <option key={el.id} value={el.id}>
                      {el.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <span className="text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1">
                  <span>Visibility per Breakpoint</span>
                  <HelpHint helpId="responsive_visibility" />
                </span>
                <label className="flex items-center justify-between cursor-pointer">
                  <span>Show on Desktop</span>
                  <input
                    type="checkbox"
                    checked={!selectedEl.advanced.hideOnDesktop}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_ELEMENTS',
                        ids: [selectedEl.id],
                        updater: (item) => ({ ...item, advanced: { ...item.advanced, hideOnDesktop: !e.target.checked } }),
                      })
                    }
                  />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span>Show on Tablet</span>
                  <input
                    type="checkbox"
                    checked={!selectedEl.advanced.hideOnTablet}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_ELEMENTS',
                        ids: [selectedEl.id],
                        updater: (item) => ({ ...item, advanced: { ...item.advanced, hideOnTablet: !e.target.checked } }),
                      })
                    }
                  />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span>Show on Mobile</span>
                  <input
                    type="checkbox"
                    checked={!selectedEl.advanced.hideOnMobile}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_ELEMENTS',
                        ids: [selectedEl.id],
                        updater: (item) => ({ ...item, advanced: { ...item.advanced, hideOnMobile: !e.target.checked } }),
                      })
                    }
                  />
                </label>
              </div>

              <div className="space-y-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <span className="text-[11px] font-semibold text-slate-700 block">Mobile Override (375px)</span>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[11px] text-slate-600">
                    Padding px
                    <input
                      type="number"
                      min={0}
                      max={96}
                      value={selectedEl.responsiveOverrides.mobile?.padding ?? selectedEl.layout.padding}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_RESPONSIVE_OVERRIDE',
                          id: selectedEl.id,
                          breakpoint: 'mobile',
                          patch: { padding: Math.max(0, Math.min(96, Number(e.target.value) || 0)) },
                        })
                      }
                      className="mt-1 w-full px-2 py-1 border border-slate-300 rounded bg-white font-mono tabular-nums"
                    />
                  </label>
                  <label className="text-[11px] text-slate-600">
                    Grid Cols
                    <input
                      type="number"
                      min={1}
                      max={3}
                      value={selectedEl.responsiveOverrides.mobile?.gridCols ?? 1}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_RESPONSIVE_OVERRIDE',
                          id: selectedEl.id,
                          breakpoint: 'mobile',
                          patch: { gridCols: Math.max(1, Math.min(3, Number(e.target.value) || 1)) },
                        })
                      }
                      className="mt-1 w-full px-2 py-1 border border-slate-300 rounded bg-white font-mono tabular-nums"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-slate-200 bg-slate-50 shrink-0">
          <button data-touch-target
            type="button"
            onClick={onContinueToPrototype}
            className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
          >
            Test Interactive Prototype →
          </button>
        </div>
      </aside>

      {/* Right Multi-Viewport Stage */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <div className="min-h-[48px] bg-white border-b border-slate-200 px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5">
            <span>Live Breakpoint Inspection</span>
            <HelpHint helpId="workflow_responsive_testing" />
          </span>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto no-scrollbar max-w-full">
            {(
              [
                { id: 'simultaneous', label: 'All Viewports' },
                { id: 'desktop', label: 'Desktop' },
                { id: 'tablet', label: 'Tablet' },
                { id: 'mobile', label: 'Mobile' },
              ] as const
            ).map((opt) => (
              <button data-touch-target
                key={opt.id}
                type="button"
                onClick={() => setViewMode(opt.id)}
                className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  viewMode === opt.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-auto canvas-dot-grid p-6 flex items-start gap-8">
          {(viewMode === 'simultaneous' || viewMode === 'mobile') && renderViewportColumn('mobile', 375, 'Mobile')}
          {(viewMode === 'simultaneous' || viewMode === 'tablet') && renderViewportColumn('tablet', 768, 'Tablet')}
          {(viewMode === 'simultaneous' || viewMode === 'desktop') && renderViewportColumn('desktop', 1024, 'Desktop')}
        </div>
      </div>
    </div>
  );
};
