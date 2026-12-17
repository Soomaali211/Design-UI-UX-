import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SomaliHelpText } from './SomaliHelpText';
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Maximize2,
  Minimize2,
  Monitor,
  Play,
  RotateCcw,
  Smartphone,
  Tablet,
  Variable,
  X,
} from 'lucide-react';
import {
  BreakpointMode,
  CanvasElement,
  ProjectState,
  PrototypeTransitionConfig,
  PrototypeTriggerType,
  ScreenTransitionType,
  SitemapPage,
  VariableValue,
} from '../types/studio';
import { getChildElements } from '../utils/layoutRules';
import { prunePrototypeHistory } from '../utils/prototypeHistory';
import { buildEffectiveVariantTemplate } from '../engine/ComponentResolver';
import { TriggerMatchMeta } from '../engine/InteractionResolver';
import { getConnectionsForNode } from '../engine/PrototypeGraph';
import {
  closeOverlayById,
  createPrototypeRuntimeState,
  dispatchPrototypeTrigger,
  getDelayedConnectionsForPage,
  navigateRuntimeBack,
  navigateRuntimeToPage,
  PrototypeRuntimeEffect,
  PrototypeRuntimeState,
  releasePrototypeTrigger,
  resetPrototypeRuntime,
  RuntimeVariantOverride,
} from '../engine/PrototypeRuntime';
import {
  buildTransitionPlan,
  computeSmartAnimateDeltas,
  getOverlayPresentation,
  SmartAnimateRect,
} from '../engine/TransitionEngine';
import { resolvePageElementsWithVariables } from '../engine/VariableBindingManager';
import { resolveActiveModes, resolveAllVariablesSnapshot } from '../engine/VariableResolver';
import { CanvasElementRenderer } from './CanvasElementRenderer';

interface PrototypeModeViewProps {
  project: ProjectState;
  onExitToDesign: () => void;
  onMarkTested: () => void;
}

function legacyTransitionToConfig(t: ScreenTransitionType): Partial<PrototypeTransitionConfig> {
  if (t === 'fade') return { type: 'dissolve', durationMs: 220, easing: 'ease_out' };
  if (t === 'slide_left') return { type: 'slide_in', direction: 'left', durationMs: 260, easing: 'ease_out' };
  if (t === 'slide_up') return { type: 'move_in', direction: 'top', durationMs: 260, easing: 'ease_out' };
  return { type: 'instant', durationMs: 0 };
}

function applyRuntimeVariant(
  el: CanvasElement,
  project: ProjectState,
  override?: RuntimeVariantOverride
): CanvasElement {
  if (!override) return el;
  const compId = el.sourceComponentId || el.componentId;
  if (!compId) return el;
  const comp = project.reusableComponents.find((c) => c.id === compId);
  if (!comp) return el;

  const { template, matchedVariant } = buildEffectiveVariantTemplate(
    comp,
    override.variantName ?? override.stateName ?? el.componentVariant,
    override.variantValues ?? el.variantValues
  );
  if (!matchedVariant) return el;

  const overridden = new Set(el.overriddenProps || []);
  const mergeObj = <T extends Record<string, unknown>>(
    base: T,
    patch: T,
    prefix: string,
    skipKeys?: Set<string>
  ): T => {
    const out: Record<string, unknown> = { ...base };
    for (const [k, v] of Object.entries(patch)) {
      if (skipKeys?.has(k)) continue;
      if (overridden.has(`${prefix}.${k}`)) continue;
      out[k] = v;
    }
    return out as T;
  };

  return {
    ...el,
    componentVariant: matchedVariant.name,
    variantValues: matchedVariant.variantValues ? { ...matchedVariant.variantValues } : el.variantValues,
    appearance: mergeObj(
      el.appearance as unknown as Record<string, unknown>,
      template.appearance as unknown as Record<string, unknown>,
      'appearance'
    ) as unknown as CanvasElement['appearance'],
    content: mergeObj(
      el.content as unknown as Record<string, unknown>,
      template.content as unknown as Record<string, unknown>,
      'content'
    ) as unknown as CanvasElement['content'],
    layout: mergeObj(
      el.layout as unknown as Record<string, unknown>,
      template.layout as unknown as Record<string, unknown>,
      'layout'
    ) as unknown as CanvasElement['layout'],
    frame: mergeObj(
      el.frame as unknown as Record<string, unknown>,
      template.frame as unknown as Record<string, unknown>,
      'frame',
      new Set(['x', 'y'])
    ) as unknown as CanvasElement['frame'],
  };
}

function captureSmartAnimateRects(container: HTMLElement | null): Record<string, SmartAnimateRect> {
  const rects: Record<string, SmartAnimateRect> = {};
  if (!container) return rects;
  const hostRect = container.getBoundingClientRect();
  const nodes = container.querySelectorAll<HTMLElement>('[data-proto-el-name]');
  nodes.forEach((node) => {
    const name = node.dataset.protoElName;
    if (!name || name in rects) return;
    const r = node.getBoundingClientRect();
    const opacityRaw = typeof window !== 'undefined' ? Number.parseFloat(window.getComputedStyle(node).opacity) : 1;
    rects[name] = {
      x: r.left - hostRect.left,
      y: r.top - hostRect.top,
      width: r.width,
      height: r.height,
      opacity: Number.isFinite(opacityRaw) ? opacityRaw : 1,
    };
  });
  return rects;
}

function prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export const PrototypeModeView: React.FC<PrototypeModeViewProps> = ({
  project,
  onExitToDesign,
  onMarkTested,
}) => {
  const preferredStartId =
    project.prototypeStartPageId ||
    project.activePageId ||
    project.pages.find((p) => p.isHome)?.id ||
    project.pages[0]?.id;

  const defaultViewport: BreakpointMode =
    project.metadata.orientation === 'portrait' || project.metadata.targetPlatform === 'mobile'
      ? 'mobile'
      : 'desktop';

  const [runtime, setRuntime] = useState<PrototypeRuntimeState>(() =>
    createPrototypeRuntimeState(project, preferredStartId)
  );
  // Track only variables explicitly mutated during runtime so page/frame mode overrides stay intact
  const [mutatedVarIds, setMutatedVarIds] = useState<string[]>([]);
  // Track only collection modes explicitly overridden via the Variables popover
  const [userModeOverrides, setUserModeOverrides] = useState<Record<string, string>>({});
  const [viewport, setViewport] = useState<BreakpointMode>(defaultViewport);
  const [searchQuery, setSearchQuery] = useState('');
  const [modalElement, setModalElement] = useState<CanvasElement | null>(null);
  const [toggledHiddenIds, setToggledHiddenIds] = useState<Set<string>>(() => new Set());
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [varsOpen, setVarsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [outgoingSnapshot, setOutgoingSnapshot] = useState<{
    page: SitemapPage;
    key: number;
    overlayNewOnTop: boolean;
  } | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const incomingRef = useRef<HTMLDivElement | null>(null);
  const outgoingRef = useRef<HTMLDivElement | null>(null);
  const varsPopoverRef = useRef<HTMLDivElement | null>(null);
  const beforeRectsRef = useRef<Record<string, SmartAnimateRect>>({});
  const lastTransitionIdRef = useRef<number | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const transitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerDownRef = useRef<{ id: string; x: number; y: number } | null>(null);
  const runtimeRef = useRef(runtime);
  runtimeRef.current = runtime;

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (!varsOpen) return;
    const onOutside = (e: PointerEvent) => {
      if (varsPopoverRef.current && !varsPopoverRef.current.contains(e.target as Node)) {
        setVarsOpen(false);
      }
    };
    window.addEventListener('pointerdown', onOutside, true);
    return () => window.removeEventListener('pointerdown', onOutside, true);
  }, [varsOpen]);

  // Guard against deleted pages while preview is open
  useEffect(() => {
    const validIds = new Set(project.pages.map((p) => p.id));
    setRuntime((prev) => {
      if (!validIds.has(prev.currentPageId)) {
        const fallbackId = project.pages[0]?.id || '';
        setModalElement(null);
        setToggledHiddenIds(new Set());
        return createPrototypeRuntimeState(project, fallbackId || undefined);
      }
      const nextHistory = prunePrototypeHistory(prev.history, validIds, prev.currentPageId);
      if (
        nextHistory.length === prev.history.length &&
        nextHistory.every((id, idx) => id === prev.history[idx])
      ) {
        return prev;
      }
      return { ...prev, history: nextHistory };
    });
  }, [project]);

  const showToast = useCallback(
    (msg: string) => {
      setToastMsg(msg);
      onMarkTested();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => {
        setToastMsg(null);
        toastTimerRef.current = null;
      }, 2400);
    },
    [onMarkTested]
  );

  const processEffects = useCallback(
    (effects: PrototypeRuntimeEffect[]) => {
      let marked = false;
      for (const eff of effects) {
        if (eff.type === 'mark_tested' && !marked) {
          marked = true;
          onMarkTested();
        } else if (eff.type === 'toast') {
          showToast(eff.message);
        } else if (eff.type === 'scroll_to') {
          window.requestAnimationFrame(() => {
            const target = stageRef.current?.querySelector<HTMLElement>(
              `[data-proto-el-id="${CSS.escape ? CSS.escape(eff.elementId) : eff.elementId}"]`
            );
            target?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
          });
        }
      }
    },
    [onMarkTested, showToast]
  );

  const recordMutatedVars = useCallback(
    (prevVars: Record<string, VariableValue>, nextVars: Record<string, VariableValue>) => {
      const changed: string[] = [];
      for (const key of Object.keys(nextVars)) {
        if (nextVars[key] !== prevVars[key]) changed.push(key);
      }
      if (changed.length > 0) {
        setMutatedVarIds((prev) => {
          const set = new Set(prev);
          let added = false;
          for (const id of changed) {
            if (!set.has(id)) {
              set.add(id);
              added = true;
            }
          }
          return added ? Array.from(set) : prev;
        });
      }
    },
    []
  );

  const preparePageTransition = useCallback(
    (fromPageId: string, nextState: PrototypeRuntimeState, prevState: PrototypeRuntimeState) => {
      if (
        nextState.lastTransition &&
        nextState.lastTransition.id !== prevState.lastTransition?.id &&
        nextState.currentPageId !== prevState.currentPageId
      ) {
        const plan = buildTransitionPlan(nextState.lastTransition.transition, nextState.lastTransition.isBack);
        if (!prefersReducedMotion() && plan.durationMs > 0) {
          const fromPage = project.pages.find((p) => p.id === fromPageId);
          if (fromPage) {
            setOutgoingSnapshot({
              page: fromPage,
              key: nextState.lastTransition.id,
              overlayNewOnTop: plan.overlayNewOnTop,
            });
          }
        } else {
          setOutgoingSnapshot(null);
        }
        setModalElement(null);
        setToggledHiddenIds(new Set());
      }
    },
    [project.pages]
  );

  const runTrigger = useCallback(
    (
      sourcePageId: string,
      elementId: string,
      trigger: PrototypeTriggerType,
      meta?: TriggerMatchMeta
    ): boolean => {
      const prev = runtimeRef.current;
      beforeRectsRef.current = captureSmartAnimateRects(incomingRef.current);
      const { nextState, effects, handled } = dispatchPrototypeTrigger(
        prev,
        project,
        sourcePageId,
        elementId,
        trigger,
        meta
      );
      if (!handled && nextState === prev && effects.length === 0) return false;
      recordMutatedVars(prev.variables, nextState.variables);
      preparePageTransition(prev.currentPageId, nextState, prev);
      runtimeRef.current = nextState;
      setRuntime(nextState);
      if (effects.length > 0) processEffects(effects);
      return handled;
    },
    [preparePageTransition, processEffects, project, recordMutatedVars]
  );

  // Schedule `after_delay` connections when current page mounts or changes
  useEffect(() => {
    const delayed = getDelayedConnectionsForPage(project, runtime.currentPageId);
    if (delayed.length === 0) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (const conn of delayed) {
      const ms = Math.max(0, conn.delayMs ?? 1000);
      const t = setTimeout(() => {
        runTrigger(conn.sourcePageId, conn.sourceElementId, 'after_delay', { connectionId: conn.id });
      }, ms);
      timers.push(t);
    }
    return () => {
      for (const t of timers) clearTimeout(t);
    };
  }, [project, runtime.currentPageId, runtime.startPageId, runTrigger]);

  // Execute compositor-safe screen transitions and Smart Animate FLIP deltas
  useEffect(() => {
    const ev = runtime.lastTransition;
    if (!ev || ev.id === lastTransitionIdRef.current) return;
    lastTransitionIdRef.current = ev.id;

    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }

    const plan = buildTransitionPlan(ev.transition, ev.isBack);
    if (prefersReducedMotion() || plan.durationMs <= 0) {
      setOutgoingSnapshot(null);
      return;
    }

    const opts: KeyframeAnimationOptions = {
      duration: plan.durationMs,
      delay: plan.delayMs,
      easing: plan.easing,
      fill: 'both',
    };

    const incoming = incomingRef.current;
    const outgoing = outgoingRef.current;

    if (incoming && typeof incoming.animate === 'function') {
      incoming.animate(plan.enterKeyframes, opts);
    }
    if (outgoing && typeof outgoing.animate === 'function') {
      outgoing.animate(plan.exitKeyframes, opts);
    }

    if (plan.useSmartAnimate && incoming) {
      const afterRects = captureSmartAnimateRects(incoming);
      const deltas = computeSmartAnimateDeltas(beforeRectsRef.current, afterRects);
      for (const d of deltas) {
        const nodes = incoming.querySelectorAll<HTMLElement>('[data-proto-el-name]');
        let match: HTMLElement | null = null;
        nodes.forEach((n) => {
          if (!match && n.dataset.protoElName === d.key) match = n;
        });
        if (match && typeof (match as HTMLElement).animate === 'function') {
          (match as HTMLElement).animate(
            [
              {
                transformOrigin: 'top left',
                transform: `translate3d(${d.dx}px, ${d.dy}px, 0) scale(${d.scaleX}, ${d.scaleY})`,
                opacity: d.fromOpacity,
              },
              {
                transformOrigin: 'top left',
                transform: 'translate3d(0, 0, 0) scale(1, 1)',
                opacity: d.toOpacity,
              },
            ],
            opts
          );
        }
      }
    }

    transitionTimerRef.current = setTimeout(() => {
      setOutgoingSnapshot(null);
      transitionTimerRef.current = null;
    }, plan.durationMs + plan.delayMs + 40);
  }, [runtime.lastTransition]);

  const onlyMutatedOverrides = useMemo(() => {
    const out: Record<string, VariableValue> = {};
    for (const id of mutatedVarIds) {
      if (id in runtime.variables) out[id] = runtime.variables[id];
    }
    return out;
  }, [mutatedVarIds, runtime.variables]);

  const hasUserModeOverrides = Object.keys(userModeOverrides).length > 0;

  const resolvePageForRender = useCallback(
    (page: SitemapPage): Map<string, CanvasElement> => {
      const baseMap = resolvePageElementsWithVariables(
        page.elements,
        project,
        page,
        onlyMutatedOverrides,
        hasUserModeOverrides ? userModeOverrides : undefined
      );
      const result = new Map<string, CanvasElement>();
      for (const [id, el] of baseMap.entries()) {
        const override = runtime.variantOverrides[id];
        result.set(id, override ? applyRuntimeVariant(el, project, override) : el);
      }
      return result;
    },
    [hasUserModeOverrides, onlyMutatedOverrides, project, runtime.variantOverrides, userModeOverrides]
  );

  const currentPage = project.pages.find((p) => p.id === runtime.currentPageId) || project.pages[0];

  const resolvedCurrentMap = useMemo(
    () => (currentPage ? resolvePageForRender(currentPage) : new Map<string, CanvasElement>()),
    [currentPage, resolvePageForRender]
  );

  const resolvedOutgoingMap = useMemo(
    () => (outgoingSnapshot ? resolvePageForRender(outgoingSnapshot.page) : null),
    [outgoingSnapshot, resolvePageForRender]
  );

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

  const navigateTo = (pageId: string, transition: ScreenTransitionType = 'fade') => {
    const prev = runtimeRef.current;
    beforeRectsRef.current = captureSmartAnimateRects(incomingRef.current);
    const next = navigateRuntimeToPage(prev, project, pageId, legacyTransitionToConfig(transition));
    if (next === prev) return;
    preparePageTransition(prev.currentPageId, next, prev);
    runtimeRef.current = next;
    setRuntime(next);
    onMarkTested();
  };

  const navigateBack = () => {
    const prev = runtimeRef.current;
    beforeRectsRef.current = captureSmartAnimateRects(incomingRef.current);
    const next = navigateRuntimeBack(prev);
    if (next === prev) return;
    preparePageTransition(prev.currentPageId, next, prev);
    runtimeRef.current = next;
    setRuntime(next);
  };

  const handleRestart = () => {
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
    const fresh = resetPrototypeRuntime(project, preferredStartId);
    runtimeRef.current = fresh;
    lastTransitionIdRef.current = null;
    setRuntime(fresh);
    setMutatedVarIds([]);
    setUserModeOverrides({});
    setOutgoingSnapshot(null);
    setModalElement(null);
    setToggledHiddenIds(new Set());
    setCopiedUrl(false);
    showToast('Prototype restarted');
  };

  const handleToggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (rootRef.current?.requestFullscreen) {
        await rootRef.current.requestFullscreen();
      }
    } catch {
      // Fullscreen may be disallowed inside embedded iframes
    }
  };

  const handleChangePopoverMode = (collectionId: string, modeId: string) => {
    const nextUserModes = { ...userModeOverrides, [collectionId]: modeId };
    setUserModeOverrides(nextUserModes);
    const mergedModes = resolveActiveModes(project, undefined, undefined, nextUserModes);
    const freshSnapshot = resolveAllVariablesSnapshot(project, mergedModes);
    setRuntime((prev) => {
      const nextVars = { ...freshSnapshot };
      for (const id of mutatedVarIds) {
        if (id in prev.variables) nextVars[id] = prev.variables[id];
      }
      const nextState = { ...prev, activeModes: mergedModes, variables: nextVars };
      runtimeRef.current = nextState;
      return nextState;
    });
  };

  const handleSetPopoverVariable = (varId: string, value: VariableValue) => {
    setMutatedVarIds((prev) => (prev.includes(varId) ? prev : [...prev, varId]));
    setRuntime((prev) => {
      const nextState = { ...prev, variables: { ...prev.variables, [varId]: value } };
      runtimeRef.current = nextState;
      return nextState;
    });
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
    const baseVisible =
      toggledHiddenIds.has(el.id) || runtime.hiddenToggleIds[el.id] ? !el.visible : el.visible;
    if (!baseVisible) return false;
    if (viewport === 'mobile' && el.advanced.hideOnMobile) return false;
    if (viewport === 'tablet' && el.advanced.hideOnTablet) return false;
    if (viewport === 'desktop' && el.advanced.hideOnDesktop) return false;
    return true;
  };

  const renderElementTree = (
    page: SitemapPage,
    resolvedMap: Map<string, CanvasElement>,
    rawEl: CanvasElement,
    interactive: boolean
  ): React.ReactNode => {
    const el = resolvedMap.get(rawEl.id) || rawEl;
    if (!isElementVisible(el)) return null;

    const kids = getChildElements(page.elements, rawEl.id).filter((k) =>
      isElementVisible(resolvedMap.get(k.id) || k)
    );
    const hasChildren = kids.length > 0;
    const isFlow = el.layout.positionMode === 'flow';
    const hasGraphConn = interactive && getConnectionsForNode(project, page.id, el.id).length > 0;

    return (
      <div
        data-proto-el-id={el.id}
        data-proto-el-name={el.name}
        className={`w-full h-full ${hasGraphConn ? 'cursor-pointer' : ''}`}
        onPointerDown={
          interactive
            ? (e) => {
                pointerDownRef.current = { id: el.id, x: e.clientX, y: e.clientY };
                if (hasGraphConn) e.stopPropagation();
                runTrigger(page.id, el.id, 'on_press');
                runTrigger(page.id, el.id, 'while_pressing');
              }
            : undefined
        }
        onPointerUp={
          interactive
            ? (e) => {
                const start = pointerDownRef.current;
                if (start && start.id === el.id) {
                  pointerDownRef.current = null;
                  const dx = e.clientX - start.x;
                  const dy = e.clientY - start.y;
                  const dist = Math.hypot(dx, dy);
                  if (dist >= 28) {
                    const dragDirection =
                      Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
                    if (hasGraphConn) e.stopPropagation();
                    runTrigger(page.id, el.id, 'on_drag', { dragDirection });
                  } else if (dist < 10) {
                    if (hasGraphConn) e.stopPropagation();
                    runTrigger(page.id, el.id, 'on_tap');
                  }
                }
                const released = releasePrototypeTrigger(runtimeRef.current, el.id, 'while_pressing');
                if (released !== runtimeRef.current) {
                  runtimeRef.current = released;
                  setRuntime(released);
                }
              }
            : undefined
        }
        onPointerCancel={
          interactive
            ? () => {
                if (pointerDownRef.current?.id === el.id) pointerDownRef.current = null;
                const released = releasePrototypeTrigger(runtimeRef.current, el.id, 'while_pressing');
                if (released !== runtimeRef.current) {
                  runtimeRef.current = released;
                  setRuntime(released);
                }
              }
            : undefined
        }
        onMouseEnter={
          interactive
            ? () => {
                runTrigger(page.id, el.id, 'on_hover');
              }
            : undefined
        }
        onMouseLeave={
          interactive
            ? () => {
                const released = releasePrototypeTrigger(runtimeRef.current, el.id, 'on_hover');
                if (released !== runtimeRef.current) {
                  runtimeRef.current = released;
                  setRuntime(released);
                }
              }
            : undefined
        }
      >
        <CanvasElementRenderer
          element={el}
          designSystem={project.designSystem}
          pages={project.pages}
          mode="prototype"
          breakpoint={viewport}
          hasChildren={hasChildren}
          suppressLegacyInteractions={hasGraphConn}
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
            kids.map((childRaw) => {
              const child = resolvedMap.get(childRaw.id) || childRaw;
              return isFlow ? (
                <div key={child.id} style={{ minHeight: child.frame.height, width: '100%' }}>
                  {renderElementTree(page, resolvedMap, childRaw, interactive)}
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
                  {renderElementTree(page, resolvedMap, childRaw, interactive)}
                </div>
              );
            })}
        </CanvasElementRenderer>
      </div>
    );
  };

  const renderPageSurface = (
    page: SitemapPage,
    resolvedMap: Map<string, CanvasElement>,
    interactive: boolean
  ) => {
    const isDark =
      project.designSystem.themeMode === 'dark' || project.designSystem.visualStyles.includes('dark_ui');
    const roots = page.elements
      .filter((raw) => !raw.parentId && isElementVisible(resolvedMap.get(raw.id) || raw))
      .sort((a, b) => a.frame.y - b.frame.y || a.frame.x - b.frame.x);

    return (
      <div
        style={{
          backgroundColor: page.backgroundColor || (isDark ? '#0B1120' : '#F8FAFC'),
          padding:
            viewport === 'mobile'
              ? page.responsiveSettings.mobile.padding
              : viewport === 'tablet'
              ? page.responsiveSettings.tablet.padding
              : page.responsiveSettings.desktop.padding,
        }}
        className="w-full min-h-[620px] space-y-4 relative overflow-x-hidden"
      >
        {roots.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-400">
            No visible components on &ldquo;{page.name}&rdquo;. Return to the Canvas to add modules.
          </div>
        ) : (
          roots.map((raw) => {
            const el = resolvedMap.get(raw.id) || raw;
            const hasKids = getChildElements(page.elements, raw.id).length > 0;
            return (
              <div
                key={raw.id}
                style={{
                  height: hasKids && el.layout.positionMode !== 'flow' ? el.frame.height : undefined,
                  minHeight:
                    el.type === 'header' || el.type === 'navbar' ? 60 : Math.min(480, el.frame.height),
                }}
              >
                {renderElementTree(page, resolvedMap, raw, interactive)}
              </div>
            );
          })
        )}
      </div>
    );
  };

  const widthPx = viewport === 'mobile' ? 375 : viewport === 'tablet' ? 768 : 1120;
  const collections = project.variableCollections || [];
  const variables = project.variables || [];
  const canGoBack = runtime.history.length > 1 || runtime.overlays.length > 0;

  return (
    <div ref={rootRef} className="h-full flex flex-col bg-[#1E2128] overflow-hidden">
        <SomaliHelpText helpId="prototype_mode" className="mx-3 mt-2 mb-1 text-slate-400"/>
      {/* Compact Prototype Bar */}
      <div className="min-h-[48px] bg-[#14161B] border-b border-[#2D313B] px-2 sm:px-4 py-1 flex flex-wrap items-center justify-between gap-2 text-white shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {canGoBack && (
            <button
              data-touch-target
              type="button"
              onClick={navigateBack}
              className="h-9 px-2.5 rounded-lg bg-[#252932] hover:bg-[#313642] text-xs font-semibold text-slate-200 flex items-center gap-1 shrink-0 whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          )}
          <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400 shrink-0 whitespace-nowrap">
            <Play className="w-3.5 h-3.5 fill-current" />
            <span className="hidden sm:inline">Prototype</span>
          </span>
          <div className="hidden lg:flex items-center gap-1 text-xs text-slate-400 truncate">
            {runtime.history.map((pid, idx) => {
              const pg = project.pages.find((p) => p.id === pid);
              if (!pg) return null;
              return (
                <React.Fragment key={`${pid}-${idx}`}>
                  <span className="text-slate-600">/</span>
                  <button
                    type="button"
                    onClick={() => navigateTo(pid, 'fade')}
                    className={`px-1.5 py-1 hover:text-white whitespace-nowrap cursor-pointer ${
                      idx === runtime.history.length - 1 ? 'text-white font-semibold' : ''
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

          <button
            data-touch-target
            type="button"
            onClick={handleRestart}
            title="Restart prototype"
            aria-label="Restart prototype"
            className="h-9 px-2.5 rounded-lg bg-[#20232A] border border-[#2D313B] hover:bg-[#2C313C] text-xs text-slate-200 flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Restart</span>
          </button>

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

          <div ref={varsPopoverRef} className="relative">
            <button
              data-touch-target
              type="button"
              onClick={() => setVarsOpen((o) => !o)}
              aria-label="Inspect prototype variables"
              aria-expanded={varsOpen}
              className={`h-9 px-2.5 rounded-lg border text-xs flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                varsOpen
                  ? 'bg-[#2563EB] border-blue-500 text-white'
                  : 'bg-[#20232A] border-[#2D313B] text-slate-200 hover:bg-[#2C313C]'
              }`}
            >
              <Variable className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Variables</span>
            </button>

            {varsOpen && (
              <div
                role="dialog"
                aria-label="Live prototype variables"
                className="fixed sm:absolute right-2 sm:right-0 top-14 sm:top-11 z-50 w-[min(320px,calc(100vw-16px))] max-h-[70vh] overflow-y-auto studio-scroll rounded-xl bg-[#181A1F] border border-[#2D313B] shadow-2xl p-3 space-y-3 text-white"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#2D313B] pb-2">
                  <span className="text-xs font-semibold">Live Variables & Modes</span>
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="text-[11px] text-blue-400 hover:text-blue-300 cursor-pointer"
                  >
                    Reset
                  </button>
                </div>

                {collections.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      Modes
                    </div>
                    {collections.map((col) => {
                      const activeModeId =
                        userModeOverrides[col.id] || runtime.activeModes[col.id] || col.defaultModeId;
                      return (
                        <div key={col.id} className="flex items-center justify-between gap-2">
                          <span className="text-xs text-slate-200 truncate">{col.name}</span>
                          <select
                            aria-label={`${col.name} mode`}
                            value={activeModeId}
                            onChange={(e) => handleChangePopoverMode(col.id, e.target.value)}
                            className="h-7 px-2 rounded bg-[#242830] border border-[#343A46] text-xs text-white"
                          >
                            {col.modes.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Values ({variables.length})
                  </div>
                  {variables.length === 0 ? (
                    <p className="text-xs text-slate-400">No variables defined in this project.</p>
                  ) : (
                    variables.map((v) => {
                      const val = runtime.variables[v.id];
                      const isMutated = mutatedVarIds.includes(v.id);
                      return (
                        <div
                          key={v.id}
                          className="flex items-center justify-between gap-2 py-1 border-b border-[#242830] last:border-0"
                        >
                          <div className="min-w-0">
                            <div className="text-xs text-slate-100 truncate">
                              {v.name}
                              {isMutated && <span className="ml-1 text-[10px] text-blue-400">•</span>}
                            </div>
                          </div>
                          {v.type === 'boolean' ? (
                            <button
                              type="button"
                              onClick={() => handleSetPopoverVariable(v.id, !Boolean(val))}
                              className={`h-6 px-2 rounded text-[11px] font-mono cursor-pointer ${
                                val ? 'bg-emerald-600 text-white' : 'bg-[#2C313C] text-slate-300'
                              }`}
                            >
                              {val ? 'true' : 'false'}
                            </button>
                          ) : v.type === 'color' ? (
                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="color"
                                value={typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val) ? val : '#2563EB'}
                                onChange={(e) => handleSetPopoverVariable(v.id, e.target.value)}
                                className="w-6 h-6 rounded border border-[#343A46] bg-transparent cursor-pointer"
                              />
                              <span className="text-[11px] font-mono text-slate-300 w-[60px] truncate">
                                {String(val ?? '')}
                              </span>
                            </label>
                          ) : v.type === 'number' ? (
                            <input
                              type="number"
                              value={typeof val === 'number' ? val : Number(val) || 0}
                              onChange={(e) => handleSetPopoverVariable(v.id, Number(e.target.value) || 0)}
                              className="h-7 w-20 px-1.5 rounded bg-[#242830] border border-[#343A46] text-xs font-mono text-white text-right"
                            />
                          ) : (
                            <input
                              type="text"
                              value={String(val ?? '')}
                              onChange={(e) => handleSetPopoverVariable(v.id, e.target.value)}
                              className="h-7 w-28 px-1.5 rounded bg-[#242830] border border-[#343A46] text-xs text-white"
                            />
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            data-touch-target
            type="button"
            onClick={handleToggleFullscreen}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg bg-[#20232A] border border-[#2D313B] hover:bg-[#2C313C] text-slate-200 cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>

          <button
            data-touch-target
            type="button"
            onClick={onExitToDesign}
            className="h-9 px-3 rounded-lg bg-[#2563EB] hover:bg-blue-500 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
          >
            Edit
          </button>
        </div>
      </div>

      {/* Interactive Device Stage */}
      <div
        ref={stageRef}
        className="flex-1 overflow-auto studio-scroll p-3 sm:p-6 flex justify-center items-start"
      >
        <div
          style={{ width: widthPx, maxWidth: '100%' }}
          className="rounded-2xl border border-[#343A46] shadow-2xl min-h-[620px] relative overflow-hidden"
        >
          {outgoingSnapshot && resolvedOutgoingMap && (
            <div
              ref={outgoingRef}
              key={`out-${outgoingSnapshot.key}`}
              style={{ zIndex: outgoingSnapshot.overlayNewOnTop ? 1 : 2 }}
              className="absolute inset-0 pointer-events-none"
            >
              {renderPageSurface(outgoingSnapshot.page, resolvedOutgoingMap, false)}
            </div>
          )}

          <div
            ref={incomingRef}
            key={`in-${currentPage.id}-${runtime.lastTransition?.id ?? 0}`}
            style={{ zIndex: outgoingSnapshot && !outgoingSnapshot.overlayNewOnTop ? 1 : 2 }}
            className="relative w-full"
          >
            {renderPageSurface(currentPage, resolvedCurrentMap, true)}
          </div>

          {/* Active Interactive Overlays */}
          {runtime.overlays.map((ov) => {
            const spec = getOverlayPresentation(ov.config);
            const ovPage = ov.targetPageId
              ? project.pages.find((p) => p.id === ov.targetPageId)
              : undefined;
            const ovSourcePage = project.pages.find((p) => p.id === ov.sourcePageId) || currentPage;
            const ovElement =
              !ovPage && ov.targetElementId
                ? ovSourcePage.elements.find((e) => e.id === ov.targetElementId)
                : undefined;

            const ovResolvedMap = ovPage
              ? resolvePageForRender(ovPage)
              : resolvePageForRender(ovSourcePage);

            return (
              <div
                key={ov.id}
                role="dialog"
                aria-modal="true"
                aria-label={ovPage?.name || ovElement?.name || 'Overlay'}
                onClick={() => {
                  if (ov.config.closeOnOutsideTap !== false) {
                    const next = closeOverlayById(runtimeRef.current, ov.id);
                    runtimeRef.current = next;
                    setRuntime(next);
                  }
                }}
                className={`absolute inset-0 z-40 flex ${spec.containerAlignClass}`}
                style={{
                  backgroundColor:
                    spec.backdropOpacity > 0
                      ? /^#[0-9a-fA-F]{6}$/.test(spec.backdropColor)
                        ? `${spec.backdropColor}${Math.round(spec.backdropOpacity * 255)
                            .toString(16)
                            .padStart(2, '0')}`
                        : spec.backdropColor
                      : 'transparent',
                }}
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className={`relative bg-white text-slate-900 shadow-2xl border border-slate-200 max-h-[85%] overflow-auto studio-scroll ${spec.panelWidthClass}`}
                >
                  <button
                    data-touch-target
                    type="button"
                    aria-label="Close overlay"
                    onClick={() => {
                      const next = closeOverlayById(runtimeRef.current, ov.id);
                      runtimeRef.current = next;
                      setRuntime(next);
                    }}
                    className="absolute top-2 right-2 z-10 h-8 w-8 rounded-full bg-white/90 hover:bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  {ovPage ? (
                    renderPageSurface(ovPage, ovResolvedMap, true)
                  ) : ovElement ? (
                    <div className="p-4 min-h-[140px]">
                      {renderElementTree(ovSourcePage, ovResolvedMap, ovElement, true)}
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Safe External URL Preview Card (never calls window.open) */}
      {runtime.pendingExternalUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="External link preview"
          onClick={() => {
            setCopiedUrl(false);
            setRuntime((prev) => ({ ...prev, pendingExternalUrl: null }));
          }}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white text-slate-900 rounded-xl border border-slate-200 shadow-2xl max-w-md w-full p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <ExternalLink className="w-4 h-4 text-blue-600 shrink-0" />
                <h3 className="font-display font-bold text-sm">External Link</h3>
              </div>
              <button
                data-touch-target
                type="button"
                aria-label="Dismiss link dialog"
                onClick={() => {
                  setCopiedUrl(false);
                  setRuntime((prev) => ({ ...prev, pendingExternalUrl: null }));
                }}
                className="h-8 w-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              This prototype interaction links to an external address:
            </p>
            <div className="px-3 py-2 rounded-lg bg-slate-100 border border-slate-200 text-xs font-mono text-slate-800 break-all">
              {runtime.pendingExternalUrl}
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                data-touch-target
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard?.writeText(runtime.pendingExternalUrl || '');
                    setCopiedUrl(true);
                  } catch {
                    showToast('Could not copy URL');
                  }
                }}
                className="h-9 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedUrl ? 'Copied' : 'Copy URL'}
              </button>
              <a
                href={runtime.pendingExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  setCopiedUrl(false);
                  setRuntime((prev) => ({ ...prev, pendingExternalUrl: null }));
                }}
                className="h-9 px-3.5 rounded-lg bg-[#2563EB] hover:bg-blue-600 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Link
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Legacy Prototype Modal Dialog */}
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
