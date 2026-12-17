import {
  CanvasElement,
  DesignVariable,
  ProjectState,
  SitemapPage,
  VariableCollection,
  VariableType,
  VariableValue,
} from '../types/studio';
import { defaultValueForType, isVariableAlias } from './VariableRegistry';

export const MAX_ALIAS_DEPTH = 32;

export interface VariableResolutionResult {
  ok: boolean;
  value: VariableValue;
  type?: VariableType;
  resolvedModeId?: string;
  chain: string[];
  cycle?: boolean;
  missing?: boolean;
}

/** Compute effective `collectionId -> modeId` map by layering project -> page -> ancestor frame -> runtime overrides. */
export function resolveActiveModes(
  project: ProjectState,
  page?: SitemapPage,
  ancestorsOuterToInner?: readonly CanvasElement[],
  runtimeModeOverrides?: Record<string, string>
): Record<string, string> {
  const modes: Record<string, string> = {};
  for (const col of project.variableCollections || []) {
    modes[col.id] = col.defaultModeId;
  }
  if (project.activeVariableModes) {
    for (const [colId, modeId] of Object.entries(project.activeVariableModes)) {
      modes[colId] = modeId;
    }
  }
  if (page?.variableModeOverrides) {
    for (const [colId, modeId] of Object.entries(page.variableModeOverrides)) {
      modes[colId] = modeId;
    }
  }
  if (ancestorsOuterToInner) {
    for (const el of ancestorsOuterToInner) {
      if (!el.variableModeOverrides) continue;
      for (const [colId, modeId] of Object.entries(el.variableModeOverrides)) {
        modes[colId] = modeId;
      }
    }
  }
  if (runtimeModeOverrides) {
    for (const [colId, modeId] of Object.entries(runtimeModeOverrides)) {
      modes[colId] = modeId;
    }
  }
  return modes;
}

/** Resolve a single variable's value across collection modes and alias chains with cycle protection. */
export function resolveVariableValue(
  variableId: string,
  variablesById: ReadonlyMap<string, DesignVariable> | readonly DesignVariable[],
  collectionsById: ReadonlyMap<string, VariableCollection> | readonly VariableCollection[],
  activeModes: Record<string, string>,
  runtimeOverrides?: Record<string, VariableValue>,
  explicitModeId?: string
): VariableResolutionResult {
  const varMap = Array.isArray(variablesById)
    ? new Map(variablesById.map((v) => [v.id, v]))
    : (variablesById as ReadonlyMap<string, DesignVariable>);
  const colMap = Array.isArray(collectionsById)
    ? new Map(collectionsById.map((c) => [c.id, c]))
    : (collectionsById as ReadonlyMap<string, VariableCollection>);

  const chain: string[] = [];
  const visited = new Set<string>();
  let curId = variableId;
  let firstType: VariableType | undefined;
  let firstModeId: string | undefined;

  for (let depth = 0; depth < MAX_ALIAS_DEPTH; depth++) {
    if (visited.has(curId)) {
      return {
        ok: false,
        cycle: true,
        type: firstType,
        resolvedModeId: firstModeId,
        chain: [...chain, curId],
        value: firstType ? defaultValueForType(firstType) : '',
      };
    }
    visited.add(curId);
    chain.push(curId);

    const variable = varMap.get(curId);
    if (!variable) {
      return {
        ok: false,
        missing: true,
        type: firstType,
        resolvedModeId: firstModeId,
        chain,
        value: firstType ? defaultValueForType(firstType) : '',
      };
    }
    if (!firstType) firstType = variable.type;

    if (runtimeOverrides && Object.prototype.hasOwnProperty.call(runtimeOverrides, curId)) {
      return {
        ok: true,
        type: variable.type,
        resolvedModeId: 'runtime',
        chain,
        value: runtimeOverrides[curId],
      };
    }

    const col = colMap.get(variable.collectionId);
    const chosenModeId =
      (depth === 0 && explicitModeId) ||
      activeModes[variable.collectionId] ||
      col?.defaultModeId ||
      Object.keys(variable.valuesByMode)[0];
    if (!firstModeId) firstModeId = chosenModeId;

    const raw =
      (chosenModeId !== undefined ? variable.valuesByMode[chosenModeId] : undefined) ??
      (col ? variable.valuesByMode[col.defaultModeId] : undefined) ??
      Object.values(variable.valuesByMode)[0];

    if (raw === undefined) {
      return {
        ok: false,
        type: variable.type,
        resolvedModeId: chosenModeId,
        chain,
        value: defaultValueForType(variable.type),
      };
    }

    if (isVariableAlias(raw)) {
      curId = raw.id;
      continue;
    }

    return {
      ok: true,
      type: variable.type,
      resolvedModeId: chosenModeId,
      chain,
      value: raw,
    };
  }

  return {
    ok: false,
    cycle: true,
    type: firstType,
    resolvedModeId: firstModeId,
    chain,
    value: firstType ? defaultValueForType(firstType) : '',
  };
}

/** Return direct and transitive alias targets referenced by `variableId`. */
export function getVariableAliasDependencies(
  variables: readonly DesignVariable[],
  variableId: string
): string[] {
  const byId = new Map(variables.map((v) => [v.id, v]));
  const deps = new Set<string>();
  const stack = [variableId];
  const visited = new Set<string>([variableId]);
  while (stack.length > 0) {
    const cur = byId.get(stack.pop()!);
    if (!cur) continue;
    for (const val of Object.values(cur.valuesByMode)) {
      if (!isVariableAlias(val)) continue;
      deps.add(val.id);
      if (!visited.has(val.id)) {
        visited.add(val.id);
        stack.push(val.id);
      }
    }
  }
  deps.delete(variableId);
  return Array.from(deps);
}

/** Detect all variable alias cycles present in a variable list. */
export function detectAllAliasCycles(
  variables: readonly DesignVariable[],
  collections: readonly VariableCollection[]
): Array<{ variableId: string; modeId: string; chain: string[] }> {
  const varMap = new Map(variables.map((v) => [v.id, v]));
  const colMap = new Map(collections.map((c) => [c.id, c]));
  const cycles: Array<{ variableId: string; modeId: string; chain: string[] }> = [];
  for (const v of variables) {
    for (const modeId of Object.keys(v.valuesByMode)) {
      const res = resolveVariableValue(v.id, varMap, colMap, { [v.collectionId]: modeId }, undefined, modeId);
      if (res.cycle) {
        cycles.push({ variableId: v.id, modeId, chain: res.chain });
      }
    }
  }
  return cycles;
}

/** Snapshot all resolved variable values for a given mode map (used to initialize PrototypeRuntime). */
export function resolveAllVariablesSnapshot(
  project: ProjectState,
  activeModes?: Record<string, string>
): Record<string, VariableValue> {
  const variables = project.variables || [];
  const collections = project.variableCollections || [];
  const varMap = new Map(variables.map((v) => [v.id, v]));
  const colMap = new Map(collections.map((c) => [c.id, c]));
  const modes = activeModes || resolveActiveModes(project);
  const snapshot: Record<string, VariableValue> = {};
  for (const v of variables) {
    const res = resolveVariableValue(v.id, varMap, colMap, modes);
    snapshot[v.id] = res.value;
  }
  return snapshot;
}
