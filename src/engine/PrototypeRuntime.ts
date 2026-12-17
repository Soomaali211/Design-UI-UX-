import {
  ProjectState,
  PrototypeAction,
  PrototypeConnection,
  PrototypeOverlayConfig,
  PrototypeTransitionConfig,
  PrototypeTriggerType,
  VariableValue,
} from '../types/studio';
import { uid } from '../utils/defaults';
import { appendPrototypeHistory } from '../utils/prototypeHistory';
import {
  evaluatePrototypeCondition,
  MAX_ACTION_DEPTH,
  resolveMatchingConnections,
  TriggerMatchMeta,
} from './InteractionResolver';
import { DEFAULT_OVERLAY_CONFIG, getConnectionsForNode } from './PrototypeGraph';
import { normalizeTransition } from './TransitionEngine';
import { resolveActiveModes, resolveAllVariablesSnapshot } from './VariableResolver';

export interface ActivePrototypeOverlay {
  id: string;
  targetPageId?: string;
  targetElementId?: string;
  sourcePageId: string;
  config: PrototypeOverlayConfig;
  transition: PrototypeTransitionConfig;
}

export interface RuntimeVariantOverride {
  variantName?: string;
  variantValues?: Record<string, string>;
  stateName?: string;
}

export interface ActiveTransitionEvent {
  id: number;
  fromPageId: string;
  toPageId: string;
  transition: PrototypeTransitionConfig;
  isBack: boolean;
}

export interface PrototypeRuntimeState {
  startPageId: string;
  currentPageId: string;
  history: string[];
  overlays: ActivePrototypeOverlay[];
  variables: Record<string, VariableValue>;
  activeModes: Record<string, string>;
  variantOverrides: Record<string, RuntimeVariantOverride>;
  hoverSavedOverrides: Record<string, RuntimeVariantOverride | null>;
  pressSavedOverrides: Record<string, RuntimeVariantOverride | null>;
  hiddenToggleIds: Record<string, boolean>;
  lastTransition: ActiveTransitionEvent | null;
  pendingExternalUrl: string | null;
  toast: string | null;
  scrollTargetElementId: string | null;
  stepCount: number;
}

export type PrototypeRuntimeEffect =
  | { type: 'mark_tested' }
  | { type: 'scroll_to'; elementId: string }
  | { type: 'open_url'; url: string }
  | { type: 'toast'; message: string };

/** Validate that an external URL strictly uses http: or https: protocol (blocks javascript:, data:, etc.). */
export function sanitizeExternalUrl(rawUrl: string | undefined): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  try {
    const candidate = rawUrl.trim();
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export function createPrototypeRuntimeState(
  project: ProjectState,
  preferredStartPageId?: string
): PrototypeRuntimeState {
  const validStart =
    (preferredStartPageId && project.pages.some((p) => p.id === preferredStartPageId)
      ? preferredStartPageId
      : undefined) ||
    (project.prototypeStartPageId && project.pages.some((p) => p.id === project.prototypeStartPageId)
      ? project.prototypeStartPageId
      : undefined) ||
    project.pages.find((p) => p.isHome)?.id ||
    project.activePageId ||
    project.pages[0]?.id ||
    '';

  const activeModes = resolveActiveModes(project);
  const variables = resolveAllVariablesSnapshot(project, activeModes);

  return {
    startPageId: validStart,
    currentPageId: validStart,
    history: validStart ? [validStart] : [],
    overlays: [],
    variables,
    activeModes,
    variantOverrides: {},
    hoverSavedOverrides: {},
    pressSavedOverrides: {},
    hiddenToggleIds: {},
    lastTransition: null,
    pendingExternalUrl: null,
    toast: null,
    scrollTargetElementId: null,
    stepCount: 0,
  };
}

export function resetPrototypeRuntime(
  project: ProjectState,
  preferredStartPageId?: string
): PrototypeRuntimeState {
  return createPrototypeRuntimeState(project, preferredStartPageId);
}

function executeSingleAction(
  state: PrototypeRuntimeState,
  project: ProjectState,
  action: PrototypeAction,
  sourcePageId: string,
  sourceElementId: string,
  connectionTransition: PrototypeTransitionConfig,
  trigger: PrototypeTriggerType,
  effects: PrototypeRuntimeEffect[],
  depth: number
): PrototypeRuntimeState {
  if (depth >= MAX_ACTION_DEPTH) return state;

  if (action.type === 'conditional') {
    const branch = evaluatePrototypeCondition(action.condition, state.variables)
      ? action.thenActions || []
      : action.elseActions || [];
    let working = state;
    for (const child of branch) {
      working = executeSingleAction(
        working,
        project,
        child,
        sourcePageId,
        sourceElementId,
        connectionTransition,
        trigger,
        effects,
        depth + 1
      );
    }
    return working;
  }

  const transition = normalizeTransition(action.transition || connectionTransition);

  switch (action.type) {
    case 'navigate': {
      const targetId = action.targetPageId;
      if (!targetId || targetId === state.currentPageId) return state;
      if (!project.pages.some((p) => p.id === targetId)) return state;
      const nextStep = state.stepCount + 1;
      effects.push({ type: 'mark_tested' });
      return {
        ...state,
        currentPageId: targetId,
        history: appendPrototypeHistory(state.history, targetId),
        overlays: [],
        lastTransition: {
          id: nextStep,
          fromPageId: state.currentPageId,
          toPageId: targetId,
          transition,
          isBack: false,
        },
        stepCount: nextStep,
      };
    }

    case 'back': {
      if (state.overlays.length > 0) {
        return {
          ...state,
          overlays: state.overlays.slice(0, -1),
          stepCount: state.stepCount + 1,
        };
      }
      if (state.history.length <= 1) return state;
      const nextHistory = state.history.slice(0, -1);
      const prevPageId = nextHistory[nextHistory.length - 1];
      const nextStep = state.stepCount + 1;
      return {
        ...state,
        currentPageId: prevPageId,
        history: nextHistory,
        lastTransition: {
          id: nextStep,
          fromPageId: state.currentPageId,
          toPageId: prevPageId,
          transition: transition.type === 'instant'
            ? { type: 'slide_out', direction: 'right', durationMs: 240, easing: 'ease_out' }
            : transition,
          isBack: true,
        },
        stepCount: nextStep,
      };
    }

    case 'open_overlay': {
      if (!action.targetPageId && !action.targetElementId) return state;
      if (action.targetPageId && !project.pages.some((p) => p.id === action.targetPageId)) return state;
      const overlay: ActivePrototypeOverlay = {
        id: uid('ovl'),
        targetPageId: action.targetPageId,
        targetElementId: action.targetElementId,
        sourcePageId,
        config: { ...DEFAULT_OVERLAY_CONFIG, ...(action.overlay || {}) },
        transition,
      };
      effects.push({ type: 'mark_tested' });
      return {
        ...state,
        overlays: [...state.overlays, overlay],
        stepCount: state.stepCount + 1,
      };
    }

    case 'close_overlay': {
      if (state.overlays.length === 0) return state;
      return {
        ...state,
        overlays: state.overlays.slice(0, -1),
        stepCount: state.stepCount + 1,
      };
    }

    case 'swap_variant':
    case 'change_state': {
      const targetElId =
        action.targetElementId && action.targetElementId !== 'self'
          ? action.targetElementId
          : sourceElementId;
      const nextOverride: RuntimeVariantOverride = {
        ...(state.variantOverrides[targetElId] || {}),
        ...(action.variantName !== undefined ? { variantName: action.variantName } : {}),
        ...(action.variantValues ? { variantValues: { ...(state.variantOverrides[targetElId]?.variantValues || {}), ...action.variantValues } } : {}),
        ...(action.stateName !== undefined ? { stateName: action.stateName } : {}),
      };
      const hoverSaved = { ...state.hoverSavedOverrides };
      const pressSaved = { ...state.pressSavedOverrides };
      if (trigger === 'on_hover' && !(targetElId in hoverSaved)) {
        hoverSaved[targetElId] = state.variantOverrides[targetElId] || null;
      }
      if (trigger === 'while_pressing' && !(targetElId in pressSaved)) {
        pressSaved[targetElId] = state.variantOverrides[targetElId] || null;
      }
      effects.push({ type: 'mark_tested' });
      return {
        ...state,
        variantOverrides: {
          ...state.variantOverrides,
          [targetElId]: nextOverride,
        },
        hoverSavedOverrides: hoverSaved,
        pressSavedOverrides: pressSaved,
        stepCount: state.stepCount + 1,
      };
    }

    case 'set_variable': {
      const varId = action.variableId;
      if (!varId) return state;
      const varDef = (project.variables || []).find((v) => v.id === varId);
      const currentVal = state.variables[varId];
      const op = action.variableOperator || 'set';
      let nextVal: VariableValue = currentVal ?? '';

      if (op === 'toggle') {
        nextVal = !Boolean(currentVal);
      } else if (op === 'increment') {
        const delta = typeof action.variableValue === 'number' ? action.variableValue : Number(action.variableValue ?? 1) || 1;
        nextVal = (typeof currentVal === 'number' ? currentVal : Number(currentVal) || 0) + delta;
      } else if (op === 'decrement') {
        const delta = typeof action.variableValue === 'number' ? action.variableValue : Number(action.variableValue ?? 1) || 1;
        nextVal = (typeof currentVal === 'number' ? currentVal : Number(currentVal) || 0) - delta;
      } else if (op === 'copy_variable' && action.sourceVariableId) {
        if (action.sourceVariableId in state.variables) {
          nextVal = state.variables[action.sourceVariableId];
        }
      } else if (action.variableValue !== undefined) {
        if (varDef?.type === 'boolean') {
          nextVal = action.variableValue === true || action.variableValue === 'true' || action.variableValue === 1;
        } else if (varDef?.type === 'number') {
          const parsed = Number(action.variableValue);
          nextVal = Number.isFinite(parsed) ? parsed : 0;
        } else {
          nextVal = action.variableValue;
        }
      }

      effects.push({ type: 'mark_tested' });
      return {
        ...state,
        variables: { ...state.variables, [varId]: nextVal },
        stepCount: state.stepCount + 1,
      };
    }

    case 'scroll_to': {
      if (!action.targetElementId) return state;
      effects.push({ type: 'scroll_to', elementId: action.targetElementId });
      effects.push({ type: 'mark_tested' });
      return {
        ...state,
        scrollTargetElementId: action.targetElementId,
        stepCount: state.stepCount + 1,
      };
    }

    case 'open_url': {
      const safe = sanitizeExternalUrl(action.url);
      if (!safe) {
        const msg = 'Blocked unsafe URL (only http:// and https:// links are allowed).';
        effects.push({ type: 'toast', message: msg });
        return { ...state, toast: msg };
      }
      effects.push({ type: 'open_url', url: safe });
      effects.push({ type: 'mark_tested' });
      return {
        ...state,
        pendingExternalUrl: safe,
        stepCount: state.stepCount + 1,
      };
    }
  }
}

/** Dispatch a trigger from an element (or page) and compute the next immutable runtime state + side effects. */
export function dispatchPrototypeTrigger(
  state: PrototypeRuntimeState,
  project: ProjectState,
  sourcePageId: string,
  sourceElementId: string,
  trigger: PrototypeTriggerType,
  meta?: TriggerMatchMeta
): { nextState: PrototypeRuntimeState; effects: PrototypeRuntimeEffect[]; handled: boolean } {
  const allConnections = getConnectionsForNode(project, sourcePageId, sourceElementId);
  const matching = resolveMatchingConnections(allConnections, trigger, meta);
  if (matching.length === 0) {
    return { nextState: state, effects: [], handled: false };
  }

  let working = state;
  const effects: PrototypeRuntimeEffect[] = [];
  let handled = false;

  for (const conn of matching) {
    if (conn.condition && !evaluatePrototypeCondition(conn.condition, working.variables)) {
      continue;
    }
    handled = true;
    for (const act of conn.actions) {
      working = executeSingleAction(
        working,
        project,
        act,
        sourcePageId,
        sourceElementId,
        conn.transition,
        trigger,
        effects,
        0
      );
    }
  }

  return { nextState: working, effects, handled };
}

/** Restore temporary variant overrides when `on_hover` ends or `while_pressing` is released. */
export function releasePrototypeTrigger(
  state: PrototypeRuntimeState,
  elementId: string,
  trigger: 'on_hover' | 'while_pressing'
): PrototypeRuntimeState {
  const savedMap = trigger === 'on_hover' ? state.hoverSavedOverrides : state.pressSavedOverrides;
  if (!(elementId in savedMap)) return state;

  const previous = savedMap[elementId];
  const nextSaved = { ...savedMap };
  delete nextSaved[elementId];

  const nextOverrides = { ...state.variantOverrides };
  if (previous === null) delete nextOverrides[elementId];
  else nextOverrides[elementId] = previous;

  return {
    ...state,
    variantOverrides: nextOverrides,
    hoverSavedOverrides: trigger === 'on_hover' ? nextSaved : state.hoverSavedOverrides,
    pressSavedOverrides: trigger === 'while_pressing' ? nextSaved : state.pressSavedOverrides,
  };
}

export function closeTopOverlay(state: PrototypeRuntimeState): PrototypeRuntimeState {
  if (state.overlays.length === 0) return state;
  return { ...state, overlays: state.overlays.slice(0, -1) };
}

export function closeOverlayById(state: PrototypeRuntimeState, overlayId: string): PrototypeRuntimeState {
  return { ...state, overlays: state.overlays.filter((o) => o.id !== overlayId) };
}

export function navigateRuntimeToPage(
  state: PrototypeRuntimeState,
  project: ProjectState,
  targetPageId: string,
  transition?: Partial<PrototypeTransitionConfig>
): PrototypeRuntimeState {
  if (targetPageId === state.currentPageId) return state;
  if (!project.pages.some((p) => p.id === targetPageId)) return state;
  const nextStep = state.stepCount + 1;
  return {
    ...state,
    currentPageId: targetPageId,
    history: appendPrototypeHistory(state.history, targetPageId),
    overlays: [],
    lastTransition: {
      id: nextStep,
      fromPageId: state.currentPageId,
      toPageId: targetPageId,
      transition: normalizeTransition(transition || { type: 'dissolve', durationMs: 220, easing: 'ease_out' }),
      isBack: false,
    },
    stepCount: nextStep,
  };
}

export function navigateRuntimeBack(state: PrototypeRuntimeState): PrototypeRuntimeState {
  if (state.overlays.length > 0) return closeTopOverlay(state);
  if (state.history.length <= 1) return state;
  const nextHistory = state.history.slice(0, -1);
  const prevPageId = nextHistory[nextHistory.length - 1];
  const nextStep = state.stepCount + 1;
  return {
    ...state,
    currentPageId: prevPageId,
    history: nextHistory,
    lastTransition: {
      id: nextStep,
      fromPageId: state.currentPageId,
      toPageId: prevPageId,
      transition: { type: 'slide_out', direction: 'right', durationMs: 240, easing: 'ease_out' },
      isBack: true,
    },
    stepCount: nextStep,
  };
}

/** Collect all `after_delay` connections that should be scheduled when `pageId` mounts. */
export function getDelayedConnectionsForPage(
  project: ProjectState,
  pageId: string
): PrototypeConnection[] {
  const page = project.pages.find((p) => p.id === pageId);
  if (!page) return [];
  const results: PrototypeConnection[] = [];
  for (const conn of project.prototypeConnections || []) {
    if (conn.enabled === false) continue;
    if (conn.sourcePageId === pageId && conn.trigger === 'after_delay') {
      results.push({
        ...conn,
        delayMs: Math.max(0, Math.min(60000, conn.delayMs ?? 1000)),
      });
    }
  }
  return results;
}
