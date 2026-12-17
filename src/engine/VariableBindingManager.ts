import {
  BindablePropertyPath,
  CanvasElement,
  CoreBindablePropertyPath,
  DesignVariable,
  FontFamilyOption,
  ProjectState,
  SitemapPage,
  VariableScope,
  VariableType,
  VariableValue,
} from '../types/studio';
import { isVariableAlias } from './VariableRegistry';
import { resolveActiveModes, resolveVariableValue } from './VariableResolver';

export interface BindablePropertyMeta {
  path: CoreBindablePropertyPath;
  label: string;
  type: VariableType;
  scope: VariableScope;
}

export const BINDABLE_PROPERTIES: readonly BindablePropertyMeta[] = [
  { path: 'appearance.background', label: 'Fill', type: 'color', scope: 'ALL_FILLS' },
  { path: 'appearance.textColor', label: 'Text Color', type: 'color', scope: 'TEXT_FILL' },
  { path: 'appearance.borderColor', label: 'Stroke', type: 'color', scope: 'STROKE_COLOR' },
  { path: 'appearance.borderWidth', label: 'Stroke Width', type: 'number', scope: 'STROKE_WIDTH' },
  { path: 'appearance.borderRadius', label: 'Corner Radius', type: 'number', scope: 'CORNER_RADIUS' },
  { path: 'appearance.opacity', label: 'Opacity', type: 'number', scope: 'OPACITY' },
  { path: 'appearance.fontSize', label: 'Font Size', type: 'number', scope: 'FONT_SIZE' },
  { path: 'appearance.fontWeight', label: 'Font Weight', type: 'string', scope: 'FONT_WEIGHT' },
  { path: 'appearance.fontFamilyOverride', label: 'Font Family', type: 'string', scope: 'FONT_FAMILY' },
  { path: 'appearance.lineHeight', label: 'Line Height', type: 'number', scope: 'LINE_HEIGHT' },
  { path: 'appearance.letterSpacing', label: 'Letter Spacing', type: 'number', scope: 'LETTER_SPACING' },
  { path: 'frame.width', label: 'Width', type: 'number', scope: 'WIDTH_HEIGHT' },
  { path: 'frame.height', label: 'Height', type: 'number', scope: 'WIDTH_HEIGHT' },
  { path: 'layout.padding', label: 'Padding', type: 'number', scope: 'PADDING' },
  { path: 'layout.gap', label: 'Gap', type: 'number', scope: 'GAP' },
  { path: 'visible', label: 'Visibility', type: 'boolean', scope: 'VISIBILITY' },
  { path: 'content.title', label: 'Title', type: 'string', scope: 'TEXT_CONTENT' },
  { path: 'content.subtitle', label: 'Subtitle', type: 'string', scope: 'TEXT_CONTENT' },
  { path: 'content.body', label: 'Body', type: 'string', scope: 'TEXT_CONTENT' },
  { path: 'content.buttonText', label: 'Button Label', type: 'string', scope: 'TEXT_CONTENT' },
];

const BINDABLE_META_MAP = new Map<string, BindablePropertyMeta>(
  BINDABLE_PROPERTIES.map((m) => [m.path, m])
);

const ALLOWED_FONT_WEIGHTS = new Set(['400', '500', '600', '700']);
const ALLOWED_FONTS = new Set<string>([
  'Plus Jakarta Sans',
  'Inter',
  'Roboto',
  'JetBrains Mono',
  'Playfair Display',
  'System UI',
]);

export function getBindablePropertyMeta(path: BindablePropertyPath): BindablePropertyMeta | undefined {
  return BINDABLE_META_MAP.get(path);
}

export function isVariableCompatibleWithProperty(
  variable: DesignVariable,
  path: BindablePropertyPath,
  expectedTypeOverride?: VariableType
): boolean {
  if (path.startsWith('prop.')) {
    if (expectedTypeOverride && variable.type !== expectedTypeOverride) return false;
    return variable.scopes.includes('ALL_SCOPES') || variable.scopes.includes('COMPONENT_PROP');
  }
  const meta = BINDABLE_META_MAP.get(path);
  if (!meta) return false;
  // Allow numeric fontWeight variables (e.g. 600) to bind to appearance.fontWeight as well as string.
  const typeMatches =
    variable.type === meta.type ||
    (path === 'appearance.fontWeight' && variable.type === 'number') ||
    ((path === 'content.title' || path === 'content.body' || path === 'content.buttonText' || path === 'content.subtitle') &&
      (variable.type === 'number' || variable.type === 'boolean'));
  if (!typeMatches) return false;
  return variable.scopes.includes('ALL_SCOPES') || variable.scopes.includes(meta.scope);
}

export function bindVariableToElement(
  element: CanvasElement,
  path: BindablePropertyPath,
  variable: DesignVariable,
  expectedTypeOverride?: VariableType
): CanvasElement | null {
  if (!isVariableCompatibleWithProperty(variable, path, expectedTypeOverride)) return null;
  return {
    ...element,
    variableBindings: {
      ...(element.variableBindings || {}),
      [path]: variable.id,
    },
  };
}

export function unbindVariableFromElement(
  element: CanvasElement,
  path: BindablePropertyPath
): CanvasElement {
  if (!element.variableBindings || !(path in element.variableBindings)) return element;
  const next = { ...element.variableBindings };
  delete next[path];
  return {
    ...element,
    variableBindings: Object.keys(next).length > 0 ? next : undefined,
  };
}

export interface VariableUsageEntry {
  kind: 'element' | 'alias' | 'prototype';
  pageId?: string;
  pageName?: string;
  elementId?: string;
  elementName?: string;
  property?: BindablePropertyPath;
  fromVariableId?: string;
  fromVariableName?: string;
  connectionId?: string;
}

/** Collect every reference to each variable across canvas bindings, aliases, and prototype actions/conditions. */
export function getVariableUsage(project: ProjectState): Record<string, VariableUsageEntry[]> {
  const usage: Record<string, VariableUsageEntry[]> = {};
  const push = (varId: string | undefined, entry: VariableUsageEntry) => {
    if (!varId) return;
    if (!usage[varId]) usage[varId] = [];
    usage[varId].push(entry);
  };

  for (const v of project.variables || []) {
    usage[v.id] = [];
  }

  for (const page of project.pages) {
    for (const el of page.elements) {
      if (!el.variableBindings) continue;
      for (const [prop, vid] of Object.entries(el.variableBindings)) {
        push(vid, {
          kind: 'element',
          pageId: page.id,
          pageName: page.name,
          elementId: el.id,
          elementName: el.name,
          property: prop as BindablePropertyPath,
        });
      }
    }
  }

  for (const v of project.variables || []) {
    const seenTargets = new Set<string>();
    for (const val of Object.values(v.valuesByMode)) {
      if (isVariableAlias(val) && !seenTargets.has(val.id)) {
        seenTargets.add(val.id);
        push(val.id, {
          kind: 'alias',
          fromVariableId: v.id,
          fromVariableName: v.name,
        });
      }
    }
  }

  const visitActions = (actions: NonNullable<ProjectState['prototypeConnections']>[number]['actions'], connectionId: string) => {
    for (const act of actions) {
      if (act.variableId) push(act.variableId, { kind: 'prototype', connectionId });
      if (act.sourceVariableId) push(act.sourceVariableId, { kind: 'prototype', connectionId });
      if (act.condition?.variableId) push(act.condition.variableId, { kind: 'prototype', connectionId });
      if (act.condition?.compareVariableId) push(act.condition.compareVariableId, { kind: 'prototype', connectionId });
      if (act.thenActions) visitActions(act.thenActions, connectionId);
      if (act.elseActions) visitActions(act.elseActions, connectionId);
    }
  };

  for (const conn of project.prototypeConnections || []) {
    if (conn.condition?.variableId) push(conn.condition.variableId, { kind: 'prototype', connectionId: conn.id });
    if (conn.condition?.compareVariableId) push(conn.condition.compareVariableId, { kind: 'prototype', connectionId: conn.id });
    visitActions(conn.actions, conn.id);
  }
  for (const comp of project.reusableComponents) {
    for (const conn of comp.interactions || []) {
      if (conn.condition?.variableId) push(conn.condition.variableId, { kind: 'prototype', connectionId: conn.id });
      visitActions(conn.actions, conn.id);
    }
  }

  return usage;
}

export function findUnusedVariables(project: ProjectState): DesignVariable[] {
  const usage = getVariableUsage(project);
  return (project.variables || []).filter((v) => (usage[v.id] || []).length === 0);
}

/** Non-destructively apply resolved variable bindings onto a single element. Returns the original ref if unchanged. */
export function resolveElementWithVariables(
  element: CanvasElement,
  project: ProjectState,
  activeModes: Record<string, string>,
  runtimeOverrides?: Record<string, VariableValue>,
  varMap?: ReadonlyMap<string, DesignVariable>,
  colMap?: ReadonlyMap<string, NonNullable<ProjectState['variableCollections']>[number]>
): CanvasElement {
  const bindings = element.variableBindings;
  if (!bindings) return element;
  const entries = Object.entries(bindings).filter((e): e is [BindablePropertyPath, string] => Boolean(e[1]));
  if (entries.length === 0) return element;

  const vMap = varMap || new Map((project.variables || []).map((v) => [v.id, v]));
  const cMap = colMap || new Map((project.variableCollections || []).map((c) => [c.id, c]));

  let appearance = element.appearance;
  let frame = element.frame;
  let layout = element.layout;
  let content = element.content;
  let visible = element.visible;
  let propValues = element.componentPropValues;
  let mutated = false;

  const ensureAppearance = () => {
    if (appearance === element.appearance) appearance = { ...element.appearance };
    mutated = true;
    return appearance;
  };
  const ensureFrame = () => {
    if (frame === element.frame) frame = { ...element.frame };
    mutated = true;
    return frame;
  };
  const ensureLayout = () => {
    if (layout === element.layout) layout = { ...element.layout };
    mutated = true;
    return layout;
  };
  const ensureContent = () => {
    if (content === element.content) content = { ...element.content };
    mutated = true;
    return content;
  };

  for (const [path, varId] of entries) {
    const res = resolveVariableValue(varId, vMap, cMap, activeModes, runtimeOverrides);
    if (!res.ok) continue;
    const val = res.value;

    if (path.startsWith('prop.')) {
      const propId = path.slice('prop.'.length);
      if (propValues === element.componentPropValues) propValues = { ...(element.componentPropValues || {}) };
      propValues![propId] = typeof val === 'boolean' ? val : String(val);
      mutated = true;
      // Also mirror onto the component root's bound targetField when applicable.
      const comp = element.sourceComponentId
        ? project.reusableComponents.find((c) => c.id === element.sourceComponentId)
        : undefined;
      const propDef = comp?.properties?.find((p) => p.id === propId);
      if (propDef && !propDef.targetTemplateChildId) {
        if (propDef.type === 'boolean') {
          if (propDef.targetField === 'checked') ensureContent().checked = Boolean(val);
          else visible = Boolean(val);
        } else if (propDef.type === 'text') {
          const field =
            propDef.targetField && propDef.targetField !== 'visible' && propDef.targetField !== 'checked'
              ? propDef.targetField
              : element.type === 'button' || element.type === 'modal_trigger'
              ? 'buttonText'
              : element.type === 'text'
              ? 'body'
              : 'title';
          ensureContent()[field] = String(val);
        }
      }
      continue;
    }

    switch (path) {
      case 'appearance.background':
        if (typeof val === 'string') {
          const app = ensureAppearance();
          app.background = val;
          app.gradient = '';
        }
        break;
      case 'appearance.textColor':
        if (typeof val === 'string') ensureAppearance().textColor = val;
        break;
      case 'appearance.borderColor':
        if (typeof val === 'string') ensureAppearance().borderColor = val;
        break;
      case 'appearance.borderWidth':
        if (typeof val === 'number') ensureAppearance().borderWidth = Math.max(0, Math.min(32, val));
        break;
      case 'appearance.borderRadius':
        if (typeof val === 'number') ensureAppearance().borderRadius = Math.max(0, val);
        break;
      case 'appearance.opacity':
        if (typeof val === 'number') {
          // Support both 0..1 and 0..100 opacity variables cleanly
          ensureAppearance().opacity = val > 1 ? Math.max(0, Math.min(1, val / 100)) : Math.max(0, Math.min(1, val));
        }
        break;
      case 'appearance.fontSize':
        if (typeof val === 'number') ensureAppearance().fontSize = Math.max(8, Math.min(160, val));
        break;
      case 'appearance.fontWeight': {
        const str = String(val);
        if (ALLOWED_FONT_WEIGHTS.has(str)) {
          ensureAppearance().fontWeight = str as CanvasElement['appearance']['fontWeight'];
        }
        break;
      }
      case 'appearance.fontFamilyOverride':
        if (typeof val === 'string' && ALLOWED_FONTS.has(val)) {
          ensureAppearance().fontFamilyOverride = val as FontFamilyOption;
        }
        break;
      case 'appearance.lineHeight':
        if (typeof val === 'number') ensureAppearance().lineHeight = Math.max(0.8, Math.min(4, val));
        break;
      case 'appearance.letterSpacing':
        if (typeof val === 'number') ensureAppearance().letterSpacing = Math.max(-0.2, Math.min(1, val));
        break;
      case 'frame.width':
        if (typeof val === 'number' && val >= 4) ensureFrame().width = Math.round(val);
        break;
      case 'frame.height':
        if (typeof val === 'number' && val >= 4) ensureFrame().height = Math.round(val);
        break;
      case 'layout.padding':
        if (typeof val === 'number') ensureLayout().padding = Math.max(0, Math.round(val));
        break;
      case 'layout.gap':
        if (typeof val === 'number') ensureLayout().gap = Math.max(0, Math.round(val));
        break;
      case 'visible':
        visible = Boolean(val);
        mutated = true;
        break;
      case 'content.title':
        ensureContent().title = String(val);
        break;
      case 'content.subtitle':
        ensureContent().subtitle = String(val);
        break;
      case 'content.body':
        ensureContent().body = String(val);
        break;
      case 'content.buttonText':
        ensureContent().buttonText = String(val);
        break;
    }
  }

  if (!mutated) return element;
  return {
    ...element,
    visible,
    frame,
    layout,
    appearance,
    content,
    componentPropValues: propValues,
  };
}

/** Resolve variable bindings for all elements on a page, honoring page and ancestor frame mode overrides. */
export function resolvePageElementsWithVariables(
  elements: readonly CanvasElement[],
  project: ProjectState,
  page?: SitemapPage,
  runtimeOverrides?: Record<string, VariableValue>,
  runtimeModeOverrides?: Record<string, string>
): Map<string, CanvasElement> {
  const result = new Map<string, CanvasElement>();
  const variables = project.variables || [];
  const collections = project.variableCollections || [];
  if (variables.length === 0) {
    for (const el of elements) result.set(el.id, el);
    return result;
  }

  const varMap = new Map(variables.map((v) => [v.id, v]));
  const colMap = new Map(collections.map((c) => [c.id, c]));
  const byId = new Map(elements.map((e) => [e.id, e]));
  const baseModes = resolveActiveModes(project, page, undefined, runtimeModeOverrides);
  const modesCache = new Map<string, Record<string, string>>();

  const getModesForElement = (el: CanvasElement): Record<string, string> => {
    const cached = modesCache.get(el.id);
    if (cached) return cached;
    if (!el.parentId && !el.variableModeOverrides) {
      modesCache.set(el.id, baseModes);
      return baseModes;
    }
    const chain: CanvasElement[] = [];
    const seen = new Set<string>();
    let cur: CanvasElement | undefined = el;
    let hasOverride = false;
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      if (cur.variableModeOverrides && Object.keys(cur.variableModeOverrides).length > 0) {
        hasOverride = true;
      }
      chain.unshift(cur);
      cur = cur.parentId ? byId.get(cur.parentId) : undefined;
    }
    const resolved = hasOverride
      ? resolveActiveModes(project, page, chain, runtimeModeOverrides)
      : baseModes;
    modesCache.set(el.id, resolved);
    return resolved;
  };

  for (const el of elements) {
    if (!el.variableBindings || Object.keys(el.variableBindings).length === 0) {
      result.set(el.id, el);
      continue;
    }
    const modes = getModesForElement(el);
    result.set(el.id, resolveElementWithVariables(el, project, modes, runtimeOverrides, varMap, colMap));
  }
  return result;
}
