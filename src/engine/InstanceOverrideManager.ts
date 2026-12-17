import {
  CanvasElement,
  ComponentPropertyDef,
  ReusableComponent,
} from '../types/studio';

function cloneValue<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (typeof a === 'object') {
    return JSON.stringify(a) === JSON.stringify(b);
  }
  return false;
}

const TRACKED_SECTIONS = ['content', 'appearance', 'layout', 'advanced'] as const;
const IGNORED_FRAME_KEYS = new Set(['x', 'y']);

/**
 * Compute newly changed override paths between `before` and `after` for an instance element.
 * Position (`frame.x`, `frame.y`), `zIndex`, hierarchy, and metadata are never treated as style overrides.
 */
export function computeChangedOverridePaths(
  before: CanvasElement,
  after: CanvasElement
): string[] {
  const changed: string[] = [];

  if (before.name !== after.name) changed.push('name');
  if (before.visible !== after.visible) changed.push('visible');
  if (before.overflowScrolling !== after.overflowScrolling) changed.push('overflowScrolling');

  const frameKeys = new Set([
    ...Object.keys(before.frame || {}),
    ...Object.keys(after.frame || {}),
  ]);
  for (const key of frameKeys) {
    if (IGNORED_FRAME_KEYS.has(key)) continue;
    const bv = (before.frame as unknown as Record<string, unknown>)[key];
    const av = (after.frame as unknown as Record<string, unknown>)[key];
    if (!valuesEqual(bv, av)) {
      changed.push(`frame.${key}`);
    }
  }

  for (const section of TRACKED_SECTIONS) {
    const bSec = (before[section] || {}) as unknown as Record<string, unknown>;
    const aSec = (after[section] || {}) as unknown as Record<string, unknown>;
    const keys = new Set([...Object.keys(bSec), ...Object.keys(aSec)]);
    for (const key of keys) {
      if (!valuesEqual(bSec[key], aSec[key])) {
        changed.push(`${section}.${key}`);
      }
    }
  }

  return changed;
}

/**
 * Record local overrides on an edited instance (or child inside an instance).
 * If the caller explicitly shrunk/replaced `overriddenProps`, respect that explicit edit.
 */
export function recordInstanceOverrides(
  before: CanvasElement,
  after: CanvasElement
): CanvasElement {
  const callerExplicitlyReplaced = after.overriddenProps !== before.overriddenProps;
  const changed = computeChangedOverridePaths(before, after);
  if (callerExplicitlyReplaced) {
    const base = new Set(after.overriddenProps || []);
    // Only auto-append if caller added or kept overrides alongside mutations (not when clearing to []).
    if ((after.overriddenProps || []).length >= (before.overriddenProps || []).length) {
      for (const path of changed) base.add(path);
    }
    return { ...after, overriddenProps: Array.from(base) };
  }
  if (changed.length === 0) return after;
  const next = new Set(before.overriddenProps || []);
  for (const path of changed) next.add(path);
  return { ...after, overriddenProps: Array.from(next) };
}

export function isPathOverridden(
  overridden: ReadonlySet<string>,
  section: string,
  key: string
): boolean {
  return overridden.has(`${section}.${key}`) || overridden.has(key) || overridden.has(section);
}

/** Merge a section from an incoming template into a current instance section while preserving overrides. */
export function mergeSectionPreservingOverrides<T extends object>(
  current: T,
  incoming: Partial<T> | undefined,
  sectionName: string,
  overridden: ReadonlySet<string>,
  ignoredKeys?: ReadonlySet<string>
): T {
  if (!incoming) return current;
  const next = { ...current };
  for (const key of Object.keys(incoming) as (keyof T)[]) {
    const keyStr = String(key);
    if (ignoredKeys?.has(keyStr)) continue;
    const val = incoming[key];
    if (val === undefined) continue;
    if (isPathOverridden(overridden, sectionName, keyStr)) continue;
    next[key] = cloneValue(val);
  }
  return next;
}

/** Return a human-readable label for a recorded override path. */
export function formatOverridePathLabel(path: string): string {
  const map: Record<string, string> = {
    name: 'Layer name',
    visible: 'Visibility',
    'content.title': 'Title',
    'content.subtitle': 'Subtitle',
    'content.body': 'Body text',
    'content.buttonText': 'Button label',
    'content.placeholder': 'Placeholder',
    'content.imageUrl': 'Image',
    'content.checked': 'Checked state',
    'content.iconName': 'Icon',
    'appearance.background': 'Fill color',
    'appearance.textColor': 'Text color',
    'appearance.borderColor': 'Stroke color',
    'appearance.borderWidth': 'Stroke width',
    'appearance.borderRadius': 'Corner radius',
    'appearance.opacity': 'Opacity',
    'appearance.fontSize': 'Font size',
    'appearance.fontWeight': 'Font weight',
    'appearance.fontFamilyOverride': 'Font family',
    'appearance.shadow': 'Shadow',
    'layout.padding': 'Padding',
    'layout.gap': 'Gap',
    'frame.width': 'Width',
    'frame.height': 'Height',
    'frame.rotation': 'Rotation',
  };
  return map[path] || path;
}

/** Reset a single overridden property path on an element back to its base template value. */
export function resetElementSingleOverride(
  element: CanvasElement,
  baseTemplate: Omit<CanvasElement, 'id' | 'zIndex' | 'groupId' | 'parentId'>,
  path: string
): CanvasElement {
  const nextOverrides = (element.overriddenProps || []).filter((p) => p !== path);
  const updated: CanvasElement = { ...element, overriddenProps: nextOverrides };

  if (path === 'name') {
    updated.name = baseTemplate.name;
    return updated;
  }
  if (path === 'visible') {
    updated.visible = baseTemplate.visible;
    return updated;
  }
  if (path === 'overflowScrolling') {
    updated.overflowScrolling = baseTemplate.overflowScrolling;
    return updated;
  }

  const [section, key] = path.split('.');
  if (!key) return updated;

  if (section === 'frame' && !IGNORED_FRAME_KEYS.has(key)) {
    const val = (baseTemplate.frame as unknown as Record<string, unknown>)[key];
    updated.frame = { ...element.frame, [key]: val !== undefined ? cloneValue(val) : undefined };
    return updated;
  }

  if (section === 'content' || section === 'appearance' || section === 'layout' || section === 'advanced') {
    const baseSec = baseTemplate[section] as unknown as Record<string, unknown>;
    const curSec = { ...(element[section] as unknown as Record<string, unknown>) };
    if (key in baseSec) {
      curSec[key] = baseSec[key] !== undefined ? cloneValue(baseSec[key]) : undefined;
    } else {
      delete curSec[key];
    }
    return { ...updated, [section]: curSec } as CanvasElement;
  }

  return updated;
}

/** Apply `boolean` and `text` component property values non-destructively to an element and its cloned children. */
export function applyComponentPropertiesToElements(
  root: CanvasElement,
  allElements: readonly CanvasElement[],
  component: ReusableComponent,
  propValues: Record<string, string | boolean>
): { root: CanvasElement; updatedChildren: Map<string, CanvasElement> } {
  const props = component.properties || [];
  let nextRoot = root;
  const updatedChildren = new Map<string, CanvasElement>();

  if (props.length === 0) return { root: nextRoot, updatedChildren };

  // Build lookup of descendants belonging to this instance by templateChildId.
  const childByTemplateId = new Map<string, CanvasElement>();
  const childrenByParent = new Map<string, CanvasElement[]>();
  for (const el of allElements) {
    if (!el.parentId) continue;
    const list = childrenByParent.get(el.parentId) || [];
    list.push(el);
    childrenByParent.set(el.parentId, list);
  }
  const queue = [...(childrenByParent.get(root.id) || [])];
  const seen = new Set<string>([root.id]);
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (seen.has(cur.id)) continue;
    seen.add(cur.id);
    if (cur.templateChildId) childByTemplateId.set(cur.templateChildId, cur);
    for (const next of childrenByParent.get(cur.id) || []) queue.push(next);
  }

  const applyOne = (target: CanvasElement, prop: ComponentPropertyDef, rawVal: string | boolean): CanvasElement => {
    if (prop.type === 'boolean') {
      const boolVal = Boolean(rawVal);
      if (prop.targetField === 'checked' || target.type === 'checkbox' || target.type === 'toggle') {
        return { ...target, content: { ...target.content, checked: boolVal } };
      }
      return { ...target, visible: boolVal };
    }
    if (prop.type === 'text') {
      const strVal = String(rawVal ?? '');
      const field =
        prop.targetField && prop.targetField !== 'visible' && prop.targetField !== 'checked'
          ? prop.targetField
          : target.type === 'button' || target.type === 'modal_trigger'
          ? 'buttonText'
          : target.type === 'text'
          ? 'body'
          : 'title';
      return { ...target, content: { ...target.content, [field]: strVal } };
    }
    return target;
  };

  for (const prop of props) {
    if (prop.type !== 'boolean' && prop.type !== 'text') continue;
    if (!(prop.id in propValues)) continue;
    const val = propValues[prop.id];
    if (!prop.targetTemplateChildId) {
      nextRoot = applyOne(nextRoot, prop, val);
    } else {
      const existingChild = updatedChildren.get(prop.targetTemplateChildId) || childByTemplateId.get(prop.targetTemplateChildId);
      if (existingChild) {
        const modified = applyOne(existingChild, prop, val);
        updatedChildren.set(modified.id, modified);
        childByTemplateId.set(prop.targetTemplateChildId, modified);
      }
    }
  }

  return { root: nextRoot, updatedChildren };
}
