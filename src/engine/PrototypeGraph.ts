import {
  CanvasElement,
  OverlayPositionType,
  ProjectState,
  PrototypeAction,
  PrototypeActionType,
  PrototypeConnection,
  PrototypeOverlayConfig,
  PrototypeTransitionConfig,
  PrototypeTriggerType,
  ScreenTransitionType,
} from '../types/studio';
import { uid } from '../utils/defaults';
import { getComponentById } from './ComponentRegistry';

export const DEFAULT_OVERLAY_CONFIG: PrototypeOverlayConfig = {
  position: 'center',
  closeOnOutsideTap: true,
  backdropColor: '#0F172A',
  backdropOpacity: 0.45,
};

export const DEFAULT_TRANSITION_CONFIG: PrototypeTransitionConfig = {
  type: 'dissolve',
  direction: 'left',
  durationMs: 260,
  delayMs: 0,
  easing: 'ease_out',
};

export function createOverlayConfig(position: OverlayPositionType = 'center'): PrototypeOverlayConfig {
  return { ...DEFAULT_OVERLAY_CONFIG, position };
}

export function createDefaultAction(
  type: PrototypeActionType,
  defaults?: Partial<PrototypeAction>
): PrototypeAction {
  const base: PrototypeAction = {
    id: uid('pact'),
    type,
    ...(type === 'open_overlay' ? { overlay: createOverlayConfig('center') } : {}),
    ...(type === 'set_variable' ? { variableOperator: 'set', variableValue: '' } : {}),
    ...(type === 'conditional'
      ? {
          condition: { variableId: '', operator: 'eq', value: true },
          thenActions: [],
          elseActions: [],
        }
      : {}),
    ...defaults,
  };
  return base;
}

export function derivePrimaryDestination(actions: readonly PrototypeAction[]): {
  destinationPageId?: string;
  destinationElementId?: string;
} {
  for (const act of actions) {
    if (act.type === 'navigate' && act.targetPageId) {
      return { destinationPageId: act.targetPageId };
    }
    if (act.type === 'open_overlay') {
      return {
        destinationPageId: act.targetPageId,
        destinationElementId: act.targetElementId,
      };
    }
    if ((act.type === 'scroll_to' || act.type === 'swap_variant' || act.type === 'change_state') && act.targetElementId) {
      return { destinationElementId: act.targetElementId };
    }
  }
  return {};
}

export function createPrototypeConnection(input: {
  sourcePageId: string;
  sourceElementId: string;
  sourceComponentId?: string;
  trigger?: PrototypeTriggerType;
  actions?: PrototypeAction[];
  transition?: Partial<PrototypeTransitionConfig>;
  delayMs?: number;
  dragDirection?: PrototypeConnection['dragDirection'];
  label?: string;
}): PrototypeConnection {
  const actions = input.actions && input.actions.length > 0 ? input.actions : [createDefaultAction('navigate')];
  const dest = derivePrimaryDestination(actions);
  return {
    id: uid('pconn'),
    sourcePageId: input.sourcePageId,
    sourceElementId: input.sourceElementId,
    sourceComponentId: input.sourceComponentId,
    destinationPageId: dest.destinationPageId,
    destinationElementId: dest.destinationElementId,
    trigger: input.trigger || 'on_tap',
    delayMs: input.trigger === 'after_delay' ? Math.max(0, input.delayMs ?? 1200) : input.delayMs,
    dragDirection: input.trigger === 'on_drag' ? input.dragDirection || 'any' : input.dragDirection,
    actions,
    transition: { ...DEFAULT_TRANSITION_CONFIG, ...(input.transition || {}) },
    label: input.label,
    enabled: true,
  };
}

export function addPrototypeConnection(
  project: ProjectState,
  connection: PrototypeConnection
): ProjectState {
  const normalized: PrototypeConnection = {
    ...connection,
    ...derivePrimaryDestination(connection.actions),
  };
  return {
    ...project,
    prototypeConnections: [...(project.prototypeConnections || []), normalized],
  };
}

export function updatePrototypeConnection(
  project: ProjectState,
  connectionId: string,
  patch: Partial<PrototypeConnection>
): ProjectState {
  return {
    ...project,
    prototypeConnections: (project.prototypeConnections || []).map((conn) => {
      if (conn.id !== connectionId) return conn;
      const merged: PrototypeConnection = {
        ...conn,
        ...patch,
        transition: patch.transition ? { ...conn.transition, ...patch.transition } : conn.transition,
      };
      if (patch.actions) {
        const dest = derivePrimaryDestination(patch.actions);
        merged.destinationPageId = dest.destinationPageId;
        merged.destinationElementId = dest.destinationElementId;
      }
      return merged;
    }),
  };
}

export function deletePrototypeConnection(project: ProjectState, connectionId: string): ProjectState {
  return {
    ...project,
    prototypeConnections: (project.prototypeConnections || []).filter((c) => c.id !== connectionId),
  };
}

/** Return all active connections originating from `elementId` (or page ID), including inherited component interactions. */
export function getConnectionsForNode(
  project: ProjectState,
  pageId: string,
  elementId: string,
  includeDisabled = false
): PrototypeConnection[] {
  const direct = (project.prototypeConnections || []).filter(
    (c) =>
      c.sourcePageId === pageId &&
      c.sourceElementId === elementId &&
      (includeDisabled || c.enabled !== false)
  );

  const page = project.pages.find((p) => p.id === pageId);
  const el = page?.elements.find((e) => e.id === elementId);
  if (!el || !el.sourceComponentId || el.componentRole === 'detached') {
    return direct;
  }

  const comp = getComponentById(project, el.sourceComponentId);
  if (!comp || !comp.interactions || comp.interactions.length === 0) {
    return direct;
  }

  const inherited = comp.interactions
    .filter((c) => includeDisabled || c.enabled !== false)
    .map((c) => ({
      ...c,
      id: `${c.id}::${elementId}`,
      sourcePageId: pageId,
      sourceElementId: elementId,
      sourceComponentId: comp.id,
    }));

  return [...direct, ...inherited];
}

export function getConnectionsForPage(project: ProjectState, pageId: string): PrototypeConnection[] {
  return (project.prototypeConnections || []).filter((c) => c.sourcePageId === pageId);
}

export function getIncomingConnectionsForPage(project: ProjectState, pageId: string): PrototypeConnection[] {
  return (project.prototypeConnections || []).filter(
    (c) =>
      c.destinationPageId === pageId ||
      c.actions.some((a) => (a.type === 'navigate' || a.type === 'open_overlay') && a.targetPageId === pageId)
  );
}

function mapLegacyTransition(legacy?: ScreenTransitionType): PrototypeTransitionConfig {
  switch (legacy) {
    case 'fade':
      return { type: 'dissolve', durationMs: 240, easing: 'ease_out' };
    case 'slide_left':
      return { type: 'slide_in', direction: 'left', durationMs: 280, easing: 'ease_out' };
    case 'slide_up':
      return { type: 'move_in', direction: 'top', durationMs: 300, easing: 'ease_out' };
    case 'none':
    default:
      return { type: 'instant', durationMs: 0, easing: 'linear' };
  }
}

/** Convert legacy `element.advanced.interactionAction` entries into real `PrototypeConnection`s on first v3 migration. */
export function migrateLegacyInteractions(project: ProjectState): PrototypeConnection[] {
  const existing = project.prototypeConnections || [];
  const existingBySource = new Set(existing.map((c) => `${c.sourcePageId}:${c.sourceElementId}`));
  const migrated: PrototypeConnection[] = [...existing];

  const convertElement = (pageId: string, el: CanvasElement) => {
    const act = el.advanced?.interactionAction;
    if (!act || act === 'none') return;
    if (existingBySource.has(`${pageId}:${el.id}`)) return;

    if (act === 'navigate' && el.advanced.targetPageId) {
      migrated.push(
        createPrototypeConnection({
          sourcePageId: pageId,
          sourceElementId: el.id,
          trigger: 'on_tap',
          actions: [createDefaultAction('navigate', { targetPageId: el.advanced.targetPageId })],
          transition: mapLegacyTransition(el.advanced.transition),
        })
      );
      return;
    }
    if (act === 'open_modal' && el.advanced.targetElementId) {
      migrated.push(
        createPrototypeConnection({
          sourcePageId: pageId,
          sourceElementId: el.id,
          trigger: 'on_tap',
          actions: [
            createDefaultAction('open_overlay', {
              targetElementId: el.advanced.targetElementId,
              overlay: createOverlayConfig('center'),
            }),
          ],
          transition: { type: 'dissolve', durationMs: 200, easing: 'ease_out' },
        })
      );
      return;
    }
    if (act === 'close_modal') {
      migrated.push(
        createPrototypeConnection({
          sourcePageId: pageId,
          sourceElementId: el.id,
          trigger: 'on_tap',
          actions: [createDefaultAction('close_overlay')],
          transition: { type: 'dissolve', durationMs: 180, easing: 'ease_out' },
        })
      );
      return;
    }
    if (act === 'external_url' && el.advanced.externalUrl) {
      migrated.push(
        createPrototypeConnection({
          sourcePageId: pageId,
          sourceElementId: el.id,
          trigger: 'on_tap',
          actions: [createDefaultAction('open_url', { url: el.advanced.externalUrl })],
          transition: { type: 'instant', durationMs: 0, easing: 'linear' },
        })
      );
    }
  };

  for (const page of project.pages) {
    for (const el of page.elements) {
      convertElement(page.id, el);
    }
  }
  return migrated;
}

/** Remove connections whose source page or source element (or sole destination page) was deleted. */
export function pruneDanglingConnections(project: ProjectState): ProjectState {
  const conns = project.prototypeConnections;
  if (!conns || conns.length === 0) return project;

  const pageIds = new Set(project.pages.map((p) => p.id));
  const elementIdsByPage = new Map(project.pages.map((p) => [p.id, new Set(p.elements.map((e) => e.id))]));

  const cleanActions = (actions: PrototypeAction[], pageId: string): PrototypeAction[] =>
    actions.map((act) => {
      const copy = { ...act };
      if ((copy.type === 'navigate' || copy.type === 'open_overlay') && copy.targetPageId && !pageIds.has(copy.targetPageId)) {
        copy.targetPageId = undefined;
      }
      if (copy.type === 'scroll_to' && copy.targetElementId && !elementIdsByPage.get(pageId)?.has(copy.targetElementId)) {
        copy.targetElementId = undefined;
      }
      if (copy.thenActions) copy.thenActions = cleanActions(copy.thenActions, pageId);
      if (copy.elseActions) copy.elseActions = cleanActions(copy.elseActions, pageId);
      return copy;
    });

  const next = conns
    .filter((c) => {
      if (!pageIds.has(c.sourcePageId)) return false;
      if (c.sourceElementId === c.sourcePageId) return true;
      return Boolean(elementIdsByPage.get(c.sourcePageId)?.has(c.sourceElementId));
    })
    .map((c) => {
      const actions = cleanActions(c.actions, c.sourcePageId);
      const dest = derivePrimaryDestination(actions);
      return {
        ...c,
        actions,
        destinationPageId: dest.destinationPageId,
        destinationElementId: dest.destinationElementId,
      };
    });

  const nextStart =
    project.prototypeStartPageId && pageIds.has(project.prototypeStartPageId)
      ? project.prototypeStartPageId
      : undefined;

  return {
    ...project,
    prototypeConnections: next,
    prototypeStartPageId: nextStart,
  };
}

/** Return pages that cannot be reached from the starting frame via prototype navigation/overlay links. */
export function findUnreachablePages(project: ProjectState): string[] {
  if (project.pages.length <= 1) return [];
  const startId =
    project.prototypeStartPageId ||
    project.pages.find((p) => p.isHome)?.id ||
    project.pages[0].id;
  const visited = new Set<string>([startId]);
  const queue = [startId];

  const collectTargets = (actions: readonly PrototypeAction[], out: string[]) => {
    for (const act of actions) {
      if ((act.type === 'navigate' || act.type === 'open_overlay') && act.targetPageId) {
        out.push(act.targetPageId);
      }
      if (act.thenActions) collectTargets(act.thenActions, out);
      if (act.elseActions) collectTargets(act.elseActions, out);
    }
  };

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const page = project.pages.find((p) => p.id === cur);
    if (!page) continue;
    const targets: string[] = [...page.linksTo];
    for (const conn of getConnectionsForPage(project, cur)) {
      if (conn.enabled === false) continue;
      collectTargets(conn.actions, targets);
    }
    for (const t of targets) {
      if (!visited.has(t) && project.pages.some((p) => p.id === t)) {
        visited.add(t);
        queue.push(t);
      }
    }
  }

  return project.pages.filter((p) => !visited.has(p.id)).map((p) => p.id);
}

/** Resolve a readable one-line summary for an action list (used in wires, inspector, and bottom panel). */
export function summarizePrototypeAction(
  action: PrototypeAction,
  project: ProjectState
): string {
  switch (action.type) {
    case 'navigate': {
      const page = project.pages.find((p) => p.id === action.targetPageId);
      return page ? `Navigate → ${page.name}` : 'Navigate (pick screen)';
    }
    case 'back':
      return 'Back';
    case 'open_overlay': {
      const page = project.pages.find((p) => p.id === action.targetPageId);
      if (page) return `Overlay → ${page.name}`;
      return action.targetElementId ? 'Overlay → Frame' : 'Open Overlay';
    }
    case 'close_overlay':
      return 'Close Overlay';
    case 'swap_variant':
      return `Variant → ${action.variantName || 'Default'}`;
    case 'change_state':
      return `State → ${action.stateName || action.variantName || 'Active'}`;
    case 'set_variable': {
      const v = (project.variables || []).find((item) => item.id === action.variableId);
      const op = action.variableOperator || 'set';
      if (!v) return 'Set Variable';
      if (op === 'toggle') return `Toggle ${v.name}`;
      if (op === 'increment') return `${v.name} + ${action.variableValue ?? 1}`;
      if (op === 'decrement') return `${v.name} − ${action.variableValue ?? 1}`;
      return `${v.name} = ${String(action.variableValue ?? '')}`;
    }
    case 'scroll_to': {
      for (const p of project.pages) {
        const el = p.elements.find((e) => e.id === action.targetElementId);
        if (el) return `Scroll → ${el.name}`;
      }
      return 'Scroll To';
    }
    case 'open_url':
      return action.url ? `URL → ${action.url}` : 'Open URL';
    case 'conditional':
      return 'If / Else';
  }
}

export const TRIGGER_LABELS: Record<PrototypeTriggerType, string> = {
  on_tap: 'On Tap',
  on_click: 'On Click',
  on_press: 'On Press',
  on_drag: 'On Drag',
  on_hover: 'While Hovering',
  after_delay: 'After Delay',
  while_pressing: 'While Pressing',
};
