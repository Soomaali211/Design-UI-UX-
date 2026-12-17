import {
  DesignSystemConfig,
  DesignVariable,
  ProjectState,
  VariableAliasValue,
  VariableCollection,
  VariableMode,
  VariableModeValue,
  VariableScope,
  VariableType,
  VariableValue,
} from '../types/studio';
import { uid } from '../utils/defaults';

export const DEFAULT_COLORS_COLLECTION_ID = 'vc_colors';
export const DEFAULT_SPACING_COLLECTION_ID = 'vc_spacing';
export const DEFAULT_LIGHT_MODE_ID = 'mode_light';
export const DEFAULT_DARK_MODE_ID = 'mode_dark';
export const DEFAULT_DENSITY_DEFAULT_MODE_ID = 'mode_density_default';
export const DEFAULT_DENSITY_COMPACT_MODE_ID = 'mode_density_compact';

export function isVariableAlias(value: unknown): value is VariableAliasValue {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { type?: unknown }).type === 'VARIABLE_ALIAS' &&
    typeof (value as { id?: unknown }).id === 'string' &&
    (value as { id: string }).id.length > 0
  );
}

export function createVariableAlias(targetVariableId: string): VariableAliasValue {
  return { type: 'VARIABLE_ALIAS', id: targetVariableId };
}

export function defaultValueForType(type: VariableType): VariableValue {
  switch (type) {
    case 'color':
      return '#2563EB';
    case 'number':
      return 16;
    case 'string':
      return '';
    case 'boolean':
      return true;
  }
}

export function coerceVariableLiteral(type: VariableType, raw: unknown): VariableValue | null {
  if (type === 'color') {
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (type === 'number') {
    const num = typeof raw === 'number' ? raw : Number(raw);
    return Number.isFinite(num) ? num : null;
  }
  if (type === 'string') {
    if (typeof raw === 'string') return raw;
    if (typeof raw === 'number' || typeof raw === 'boolean') return String(raw);
    return null;
  }
  if (type === 'boolean') {
    if (typeof raw === 'boolean') return raw;
    if (raw === 'true' || raw === 1) return true;
    if (raw === 'false' || raw === 0) return false;
    return null;
  }
  return null;
}

/** Seed starter Colors (Light/Dark) and Spacing (Default/Compact) collections from a DesignSystemConfig. */
export function createDefaultVariableCollections(designSystem: DesignSystemConfig): {
  collections: VariableCollection[];
  variables: DesignVariable[];
  activeModes: Record<string, string>;
} {
  const isDark = designSystem.themeMode === 'dark';
  const unit = Math.max(4, Math.round(designSystem.spacingUnit || 8));
  const radius = Math.max(0, Math.round(designSystem.radius ?? 10));
  const now = new Date().toISOString();

  const colorsCollection: VariableCollection = {
    id: DEFAULT_COLORS_COLLECTION_ID,
    name: 'Colors',
    defaultModeId: DEFAULT_LIGHT_MODE_ID,
    modes: [
      { id: DEFAULT_LIGHT_MODE_ID, name: 'Light' },
      { id: DEFAULT_DARK_MODE_ID, name: 'Dark' },
    ],
  };

  const spacingCollection: VariableCollection = {
    id: DEFAULT_SPACING_COLLECTION_ID,
    name: 'Spacing & Radius',
    defaultModeId: DEFAULT_DENSITY_DEFAULT_MODE_ID,
    modes: [
      { id: DEFAULT_DENSITY_DEFAULT_MODE_ID, name: 'Default' },
      { id: DEFAULT_DENSITY_COMPACT_MODE_ID, name: 'Compact' },
    ],
  };

  const primary = designSystem.primaryColor || '#2563EB';
  const secondary = designSystem.secondaryColor || '#0F172A';
  const accent = designSystem.accentColor || '#0EA5E9';

  const makeColor = (
    id: string,
    name: string,
    light: string,
    dark: string,
    scopes: VariableScope[] = ['ALL_SCOPES']
  ): DesignVariable => ({
    id,
    collectionId: DEFAULT_COLORS_COLLECTION_ID,
    name,
    type: 'color',
    scopes,
    valuesByMode: {
      [DEFAULT_LIGHT_MODE_ID]: light,
      [DEFAULT_DARK_MODE_ID]: dark,
    },
    updatedAt: now,
  });

  const makeNumber = (
    id: string,
    name: string,
    def: number,
    compact: number,
    scopes: VariableScope[]
  ): DesignVariable => ({
    id,
    collectionId: DEFAULT_SPACING_COLLECTION_ID,
    name,
    type: 'number',
    scopes,
    valuesByMode: {
      [DEFAULT_DENSITY_DEFAULT_MODE_ID]: def,
      [DEFAULT_DENSITY_COMPACT_MODE_ID]: compact,
    },
    updatedAt: now,
  });

  const variables: DesignVariable[] = [
    makeColor('var_color_primary', 'brand/primary', primary, primary, ['ALL_SCOPES']),
    makeColor('var_color_secondary', 'brand/secondary', secondary, '#E2E8F0', ['ALL_SCOPES']),
    makeColor('var_color_accent', 'brand/accent', accent, accent, ['ALL_SCOPES']),
    makeColor(
      'var_color_bg',
      'surface/background',
      isDark ? '#F8FAFC' : designSystem.backgroundColor || '#F8FAFC',
      isDark ? designSystem.backgroundColor || '#0B1120' : '#0B1120',
      ['ALL_FILLS']
    ),
    makeColor(
      'var_color_surface',
      'surface/card',
      isDark ? '#FFFFFF' : designSystem.surfaceColor || '#FFFFFF',
      isDark ? designSystem.surfaceColor || '#131C31' : '#131C31',
      ['ALL_FILLS']
    ),
    makeColor(
      'var_color_text',
      'text/primary',
      isDark ? '#0F172A' : designSystem.textColor || '#0F172A',
      isDark ? designSystem.textColor || '#F1F5F9' : '#F1F5F9',
      ['TEXT_FILL', 'ALL_FILLS']
    ),
    makeColor(
      'var_color_muted',
      'text/muted',
      isDark ? '#64748B' : designSystem.mutedColor || '#64748B',
      isDark ? designSystem.mutedColor || '#94A3B8' : '#94A3B8',
      ['TEXT_FILL', 'STROKE_COLOR']
    ),
    makeColor(
      'var_color_border',
      'border/default',
      isDark ? '#E2E8F0' : designSystem.borderColor || '#E2E8F0',
      isDark ? designSystem.borderColor || '#24314D' : '#24314D',
      ['STROKE_COLOR']
    ),
    makeColor('var_color_success', 'status/success', designSystem.successColor || '#16A34A', '#22C55E', ['ALL_SCOPES']),
    makeColor('var_color_warning', 'status/warning', designSystem.warningColor || '#D97706', '#F59E0B', ['ALL_SCOPES']),
    makeColor('var_color_error', 'status/error', designSystem.errorColor || '#DC2626', '#EF4444', ['ALL_SCOPES']),
    makeNumber('var_space_xs', 'space/xs', Math.max(4, unit / 2), Math.max(2, Math.round(unit / 4)), ['GAP', 'PADDING']),
    makeNumber('var_space_sm', 'space/sm', unit, Math.max(4, Math.round(unit * 0.75)), ['GAP', 'PADDING']),
    makeNumber('var_space_md', 'space/md', unit * 2, Math.max(6, Math.round(unit * 1.25)), ['GAP', 'PADDING']),
    makeNumber('var_space_lg', 'space/lg', unit * 3, Math.max(8, unit * 2), ['GAP', 'PADDING']),
    makeNumber('var_radius_base', 'radius/base', radius, Math.max(0, Math.round(radius * 0.7)), ['CORNER_RADIUS']),
    makeNumber('var_radius_lg', 'radius/lg', Math.max(radius + 6, 14), Math.max(radius, 8), ['CORNER_RADIUS']),
  ];

  return {
    collections: [colorsCollection, spacingCollection],
    variables,
    activeModes: {
      [DEFAULT_COLORS_COLLECTION_ID]: isDark ? DEFAULT_DARK_MODE_ID : DEFAULT_LIGHT_MODE_ID,
      [DEFAULT_SPACING_COLLECTION_ID]: DEFAULT_DENSITY_DEFAULT_MODE_ID,
    },
  };
}

/** Check whether pointing `fromVarId` -> `targetVarId` (in any mode) creates an alias cycle. */
export function wouldCreateAliasCycle(
  variables: readonly DesignVariable[],
  fromVarId: string,
  targetVarId: string
): boolean {
  if (fromVarId === targetVarId) return true;
  const byId = new Map(variables.map((v) => [v.id, v]));
  const stack = [targetVarId];
  const visited = new Set<string>([targetVarId]);
  while (stack.length > 0) {
    const curId = stack.pop()!;
    const cur = byId.get(curId);
    if (!cur) continue;
    for (const val of Object.values(cur.valuesByMode)) {
      if (!isVariableAlias(val)) continue;
      if (val.id === fromVarId) return true;
      if (!visited.has(val.id)) {
        visited.add(val.id);
        stack.push(val.id);
      }
    }
  }
  return false;
}

export function getVariableById(
  project: ProjectState,
  variableId: string | undefined
): DesignVariable | undefined {
  if (!variableId) return undefined;
  return (project.variables || []).find((v) => v.id === variableId);
}

export function getCollectionById(
  project: ProjectState,
  collectionId: string | undefined
): VariableCollection | undefined {
  if (!collectionId) return undefined;
  return (project.variableCollections || []).find((c) => c.id === collectionId);
}

export function createVariableCollection(name: string, initialModes?: string[]): VariableCollection {
  const modeNames = (initialModes && initialModes.length > 0 ? initialModes : ['Default']).map(
    (m) => m.trim() || 'Mode'
  );
  const modes: VariableMode[] = modeNames.map((mName) => ({ id: uid('vmode'), name: mName }));
  return {
    id: uid('vc'),
    name: name.trim() || 'Collection',
    modes,
    defaultModeId: modes[0].id,
  };
}

export function addModeToCollection(
  collections: readonly VariableCollection[],
  variables: readonly DesignVariable[],
  collectionId: string,
  modeName: string,
  cloneFromModeId?: string
): { collections: VariableCollection[]; variables: DesignVariable[]; mode: VariableMode } | null {
  const col = collections.find((c) => c.id === collectionId);
  if (!col) return null;
  const newMode: VariableMode = {
    id: uid('vmode'),
    name: modeName.trim() || `Mode ${col.modes.length + 1}`,
  };
  const sourceModeId = cloneFromModeId && col.modes.some((m) => m.id === cloneFromModeId)
    ? cloneFromModeId
    : col.defaultModeId;

  const nextCollections = collections.map((c) =>
    c.id === collectionId ? { ...c, modes: [...c.modes, newMode] } : c
  );
  const nextVariables = variables.map((v) => {
    if (v.collectionId !== collectionId) return v;
    const inherited = v.valuesByMode[sourceModeId] ?? defaultValueForType(v.type);
    return {
      ...v,
      valuesByMode: {
        ...v.valuesByMode,
        [newMode.id]: isVariableAlias(inherited) ? { ...inherited } : inherited,
      },
    };
  });
  return { collections: nextCollections, variables: nextVariables, mode: newMode };
}

export function removeModeFromCollection(
  project: ProjectState,
  collectionId: string,
  modeId: string
): ProjectState | null {
  const collections = project.variableCollections || [];
  const col = collections.find((c) => c.id === collectionId);
  if (!col || col.modes.length <= 1) return null;
  const remainingModes = col.modes.filter((m) => m.id !== modeId);
  if (remainingModes.length === col.modes.length) return null;

  const nextDefaultId = col.defaultModeId === modeId ? remainingModes[0].id : col.defaultModeId;
  const nextCollections = collections.map((c) =>
    c.id === collectionId ? { ...c, modes: remainingModes, defaultModeId: nextDefaultId } : c
  );
  const nextVariables = (project.variables || []).map((v) => {
    if (v.collectionId !== collectionId) return v;
    const nextVals = { ...v.valuesByMode };
    delete nextVals[modeId];
    return { ...v, valuesByMode: nextVals };
  });
  const nextActive = { ...(project.activeVariableModes || {}) };
  if (nextActive[collectionId] === modeId) nextActive[collectionId] = nextDefaultId;

  const cleanOverrides = (map?: Record<string, string>) => {
    if (!map || map[collectionId] !== modeId) return map;
    const copy = { ...map };
    delete copy[collectionId];
    return Object.keys(copy).length > 0 ? copy : undefined;
  };

  const nextPages = project.pages.map((p) => ({
    ...p,
    variableModeOverrides: cleanOverrides(p.variableModeOverrides),
    elements: p.elements.map((el) => ({
      ...el,
      variableModeOverrides: cleanOverrides(el.variableModeOverrides),
    })),
  }));

  return {
    ...project,
    variableCollections: nextCollections,
    variables: nextVariables,
    activeVariableModes: nextActive,
    pages: nextPages,
  };
}

export function createDesignVariable(
  collection: VariableCollection,
  input: {
    id?: string;
    name: string;
    type: VariableType;
    description?: string;
    scopes?: VariableScope[];
    initialValue?: VariableModeValue;
    valuesByMode?: Record<string, VariableModeValue>;
    isShared?: boolean;
  }
): DesignVariable {
  const baseVal = input.initialValue !== undefined ? input.initialValue : defaultValueForType(input.type);
  const valuesByMode: Record<string, VariableModeValue> = {};
  for (const mode of collection.modes) {
    if (input.valuesByMode && mode.id in input.valuesByMode) {
      valuesByMode[mode.id] = input.valuesByMode[mode.id];
    } else {
      valuesByMode[mode.id] = isVariableAlias(baseVal) ? { ...baseVal } : baseVal;
    }
  }
  return {
    id: input.id || uid('var'),
    collectionId: collection.id,
    name: input.name.trim() || `token/${input.type}`,
    type: input.type,
    description: input.description?.trim() || undefined,
    scopes: input.scopes && input.scopes.length > 0 ? [...input.scopes] : ['ALL_SCOPES'],
    valuesByMode,
    isShared: input.isShared,
    updatedAt: new Date().toISOString(),
  };
}

export interface SetVariableValueResult {
  ok: boolean;
  variables: DesignVariable[];
  error?: string;
}

/** Set a literal value or alias on a variable mode, validating type match and rejecting circular aliases. */
export function setVariableModeValue(
  variables: readonly DesignVariable[],
  variableId: string,
  modeId: string,
  nextValue: VariableModeValue
): SetVariableValueResult {
  const target = variables.find((v) => v.id === variableId);
  if (!target) return { ok: false, variables: [...variables], error: 'Variable not found.' };

  let valueToStore: VariableModeValue = nextValue;
  if (isVariableAlias(nextValue)) {
    const aliasTargetId = nextValue.id;
    const ref = variables.find((v) => v.id === aliasTargetId);
    if (!ref) return { ok: false, variables: [...variables], error: 'Referenced alias variable not found.' };
    if (ref.type !== target.type) {
      return {
        ok: false,
        variables: [...variables],
        error: `Cannot alias ${target.type} variable to ${ref.type} variable.`,
      };
    }
    if (wouldCreateAliasCycle(variables, variableId, aliasTargetId)) {
      return {
        ok: false,
        variables: [...variables],
        error: 'Circular alias detected. Choose a variable that does not reference this one.',
      };
    }
  } else {
    const coerced = coerceVariableLiteral(target.type, nextValue);
    if (coerced === null) {
      return {
        ok: false,
        variables: [...variables],
        error: `Invalid ${target.type} value.`,
      };
    }
    valueToStore = coerced;
  }

  const now = new Date().toISOString();
  return {
    ok: true,
    variables: variables.map((v) =>
      v.id === variableId
        ? { ...v, valuesByMode: { ...v.valuesByMode, [modeId]: valueToStore }, updatedAt: now }
        : v
    ),
  };
}

/** Safely rename a variable (all bindings/aliases/prototype actions stay intact because they reference IDs). */
export function renameVariableSafe(
  project: ProjectState,
  variableId: string,
  nextName: string
): { project: ProjectState; updated: boolean; affectedBindings: number } {
  const trimmed = nextName.trim();
  if (!trimmed) return { project, updated: false, affectedBindings: 0 };
  const variables = project.variables || [];
  const existing = variables.find((v) => v.id === variableId);
  if (!existing || existing.name === trimmed) return { project, updated: false, affectedBindings: 0 };

  let affectedBindings = 0;
  for (const page of project.pages) {
    for (const el of page.elements) {
      if (!el.variableBindings) continue;
      for (const vid of Object.values(el.variableBindings)) {
        if (vid === variableId) affectedBindings++;
      }
    }
  }
  for (const v of variables) {
    for (const val of Object.values(v.valuesByMode)) {
      if (isVariableAlias(val) && val.id === variableId) affectedBindings++;
    }
  }

  return {
    updated: true,
    affectedBindings,
    project: {
      ...project,
      variables: variables.map((v) =>
        v.id === variableId ? { ...v, name: trimmed, updatedAt: new Date().toISOString() } : v
      ),
    },
  };
}

/** Safely delete a variable: unbinds all element references and inlines fallback literal values into aliases. */
export function deleteVariableSafe(
  project: ProjectState,
  variableId: string,
  fallbackValue?: VariableValue
): ProjectState {
  const variables = project.variables || [];
  const target = variables.find((v) => v.id === variableId);
  if (!target) return project;

  const fallback = fallbackValue !== undefined ? fallbackValue : defaultValueForType(target.type);
  const nextVariables = variables
    .filter((v) => v.id !== variableId)
    .map((v) => {
      let changed = false;
      const nextVals: Record<string, VariableModeValue> = {};
      for (const [mId, val] of Object.entries(v.valuesByMode)) {
        if (isVariableAlias(val) && val.id === variableId) {
          nextVals[mId] = fallback;
          changed = true;
        } else {
          nextVals[mId] = val;
        }
      }
      return changed ? { ...v, valuesByMode: nextVals } : v;
    });

  const nextPages = project.pages.map((p) => ({
    ...p,
    elements: p.elements.map((el) => {
      if (!el.variableBindings) return el;
      const entries = Object.entries(el.variableBindings).filter(([, vid]) => vid !== variableId);
      if (entries.length === Object.keys(el.variableBindings).length) return el;
      return {
        ...el,
        variableBindings: entries.length > 0 ? Object.fromEntries(entries) : undefined,
      };
    }),
  }));

  const nextConnections = (project.prototypeConnections || []).map((conn) => ({
    ...conn,
    actions: conn.actions.map((act) =>
      act.variableId === variableId ? { ...act, variableId: undefined } : act
    ),
  }));

  return {
    ...project,
    variables: nextVariables,
    pages: nextPages,
    prototypeConnections: nextConnections,
  };
}

export function deleteVariableCollectionSafe(project: ProjectState, collectionId: string): ProjectState {
  const varsInCol = (project.variables || []).filter((v) => v.collectionId === collectionId);
  let working = project;
  for (const v of varsInCol) {
    working = deleteVariableSafe(working, v.id);
  }
  const nextActive = { ...(working.activeVariableModes || {}) };
  delete nextActive[collectionId];
  return {
    ...working,
    variableCollections: (working.variableCollections || []).filter((c) => c.id !== collectionId),
    activeVariableModes: nextActive,
  };
}

export function searchVariables(
  project: ProjectState,
  options: {
    query?: string;
    type?: VariableType | 'all';
    collectionId?: string | 'all';
    scope?: VariableScope;
  } = {}
): DesignVariable[] {
  const q = (options.query || '').trim().toLowerCase();
  return (project.variables || []).filter((v) => {
    if (options.type && options.type !== 'all' && v.type !== options.type) return false;
    if (options.collectionId && options.collectionId !== 'all' && v.collectionId !== options.collectionId) {
      return false;
    }
    if (options.scope && !v.scopes.includes('ALL_SCOPES') && !v.scopes.includes(options.scope)) {
      return false;
    }
    if (!q) return true;
    return (
      v.name.toLowerCase().includes(q) ||
      (v.description || '').toLowerCase().includes(q) ||
      v.type.toLowerCase().includes(q)
    );
  });
}

/** Sync the default Colors collection's active mode when DesignSystem themeMode flips. */
export function syncThemeModeToActiveVariableModes(
  collections: readonly VariableCollection[],
  currentActiveModes: Record<string, string> | undefined,
  themeMode: 'light' | 'dark'
): Record<string, string> {
  const next = { ...(currentActiveModes || {}) };
  const colorsCol = collections.find((c) => c.id === DEFAULT_COLORS_COLLECTION_ID);
  if (colorsCol) {
    const targetName = themeMode === 'dark' ? 'dark' : 'light';
    const match = colorsCol.modes.find((m) => m.name.toLowerCase() === targetName);
    if (match) next[colorsCol.id] = match.id;
  }
  return next;
}
