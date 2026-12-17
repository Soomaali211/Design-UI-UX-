import {
  PrototypeAction,
  PrototypeCondition,
  PrototypeConnection,
  PrototypeTransitionConfig,
  PrototypeTriggerType,
  VariableValue,
} from '../types/studio';

export const MAX_ACTION_DEPTH = 16;

export interface TriggerMatchMeta {
  dragDirection?: 'left' | 'right' | 'up' | 'down';
  strictTrigger?: boolean;
  connectionId?: string;
}

export interface ResolvedExecutableAction {
  connectionId: string;
  trigger: PrototypeTriggerType;
  action: PrototypeAction;
  transition: PrototypeTransitionConfig;
}

function toComparableNumber(val: VariableValue | undefined): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/** Evaluate a variable comparison condition against the current runtime variable map. */
export function evaluatePrototypeCondition(
  condition: PrototypeCondition | undefined,
  variables: Record<string, VariableValue>
): boolean {
  if (!condition || !condition.variableId) return true;
  const left = variables[condition.variableId];
  const right =
    condition.compareVariableId && condition.compareVariableId in variables
      ? variables[condition.compareVariableId]
      : condition.value;

  if (condition.operator === 'eq') {
    if (typeof left === 'boolean') return left === (right === true || right === 'true' || right === 1);
    const ln = toComparableNumber(left);
    const rn = toComparableNumber(right);
    if (ln !== null && rn !== null) return ln === rn;
    return String(left ?? '') === String(right ?? '');
  }
  if (condition.operator === 'neq') {
    return !evaluatePrototypeCondition({ ...condition, operator: 'eq' }, variables);
  }

  const ln = toComparableNumber(left);
  const rn = toComparableNumber(right);
  if (ln === null || rn === null) return false;
  switch (condition.operator) {
    case 'gt':
      return ln > rn;
    case 'gte':
      return ln >= rn;
    case 'lt':
      return ln < rn;
    case 'lte':
      return ln <= rn;
  }
}

/** Check if a connection's trigger matches a dispatched trigger (treating tap & click as interchangeable unless strict). */
export function doesTriggerMatch(
  connection: PrototypeConnection,
  dispatched: PrototypeTriggerType,
  meta?: TriggerMatchMeta
): boolean {
  if (connection.enabled === false) return false;
  if (meta?.connectionId && connection.id !== meta.connectionId) return false;
  const matchesKind =
    connection.trigger === dispatched ||
    (!meta?.strictTrigger &&
      ((dispatched === 'on_tap' && connection.trigger === 'on_click') ||
        (dispatched === 'on_click' && connection.trigger === 'on_tap')));
  if (!matchesKind) return false;

  if (connection.trigger === 'on_drag' && connection.dragDirection && connection.dragDirection !== 'any') {
    if (meta?.dragDirection && meta.dragDirection !== connection.dragDirection) {
      return false;
    }
  }
  return true;
}

/** Flatten nested conditional actions up to `MAX_ACTION_DEPTH` against the provided variable state. */
export function flattenActions(
  actions: readonly PrototypeAction[],
  variables: Record<string, VariableValue>,
  depth = 0
): PrototypeAction[] {
  if (depth >= MAX_ACTION_DEPTH) return [];
  const out: PrototypeAction[] = [];
  for (const act of actions) {
    if (act.type === 'conditional') {
      const branch = evaluatePrototypeCondition(act.condition, variables)
        ? act.thenActions || []
        : act.elseActions || [];
      out.push(...flattenActions(branch, variables, depth + 1));
    } else {
      out.push(act);
    }
  }
  return out;
}

/** Return ordered matching connections for a dispatched trigger (with guard condition checked lazily). */
export function resolveMatchingConnections(
  connections: readonly PrototypeConnection[],
  trigger: PrototypeTriggerType,
  meta?: TriggerMatchMeta
): PrototypeConnection[] {
  return connections.filter((conn) => doesTriggerMatch(conn, trigger, meta));
}
