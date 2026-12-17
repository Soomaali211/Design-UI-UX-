import {
  ComponentPropertyDef,
  ComponentSetDef,
  ComponentVariantDef,
  ProjectState,
  ReusableComponent,
} from '../types/studio';
import { uid } from '../utils/defaults';
import { getComponentsInSet } from './ComponentRegistry';

/** Parse Figma-style variant labels such as "Size=lg, State=hover" into key/value pairs. */
export function parseVariantLabel(label: string | undefined): Record<string, string> {
  if (!label || !label.trim()) return {};
  const trimmed = label.trim();
  if (!trimmed.includes('=')) {
    return { Variant: trimmed };
  }
  const result: Record<string, string> = {};
  for (const part of trimmed.split(',')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key && val) result[key] = val;
  }
  return result;
}

/** Format variant values deterministically into a readable combination string. */
export function formatVariantLabel(
  values: Record<string, string> | undefined,
  axisOrder?: readonly string[]
): string {
  if (!values) return '';
  const keys = axisOrder
    ? [...axisOrder.filter((k) => values[k] !== undefined), ...Object.keys(values).filter((k) => !axisOrder.includes(k)).sort()]
    : Object.keys(values).sort();
  if (keys.length === 0) return '';
  if (keys.length === 1 && keys[0] === 'Variant' && !axisOrder?.includes('Variant')) {
    return values[keys[0]];
  }
  return keys.map((k) => `${k}=${values[k]}`).join(', ');
}

export interface VariantAxis {
  name: string;
  options: string[];
  propertyId?: string;
}

/** Collect all variant property axes and options for a single component (using its `variants` & `variant` properties). */
export function getComponentVariantAxes(component: ReusableComponent): VariantAxis[] {
  const axisMap = new Map<string, Set<string>>();
  const propIds = new Map<string, string>();

  for (const prop of component.properties || []) {
    if (prop.type !== 'variant') continue;
    propIds.set(prop.name, prop.id);
    const set = axisMap.get(prop.name) || new Set<string>();
    if (typeof prop.defaultValue === 'string' && prop.defaultValue.trim()) {
      set.add(prop.defaultValue.trim());
    }
    for (const opt of prop.options || []) {
      if (opt.trim()) set.add(opt.trim());
    }
    axisMap.set(prop.name, set);
  }

  for (const variant of component.variants || []) {
    const vals = variant.variantValues && Object.keys(variant.variantValues).length > 0
      ? variant.variantValues
      : parseVariantLabel(variant.name);
    for (const [k, v] of Object.entries(vals)) {
      const set = axisMap.get(k) || new Set<string>();
      set.add(v);
      axisMap.set(k, set);
    }
  }

  if (component.variantValues) {
    for (const [k, v] of Object.entries(component.variantValues)) {
      const set = axisMap.get(k) || new Set<string>();
      set.add(v);
      axisMap.set(k, set);
    }
  }

  return Array.from(axisMap.entries()).map(([name, set]) => ({
    name,
    options: Array.from(set),
    propertyId: propIds.get(name),
  }));
}

/** Collect variant axes for a ComponentSetDef across its member components. */
export function getComponentSetAxes(
  project: ProjectState,
  componentSet: ComponentSetDef
): VariantAxis[] {
  const members = getComponentsInSet(project, componentSet.id);
  const axisOrder = new Set<string>(componentSet.variantPropertyNames);
  const optionsMap = new Map<string, Set<string>>();

  for (const axis of componentSet.variantPropertyNames) {
    optionsMap.set(axis, new Set(componentSet.variantOptions[axis] || []));
  }
  for (const member of members) {
    const vals = member.variantValues || parseVariantLabel(member.variant || member.name);
    for (const [k, v] of Object.entries(vals)) {
      axisOrder.add(k);
      const set = optionsMap.get(k) || new Set<string>();
      set.add(v);
      optionsMap.set(k, set);
    }
  }

  return Array.from(axisOrder).map((name) => ({
    name,
    options: Array.from(optionsMap.get(name) || []),
  }));
}

/** Match the closest `ComponentVariantDef` inside a single component by name or axis values. */
export function resolveComponentVariant(
  component: ReusableComponent,
  variantName?: string,
  variantValues?: Record<string, string>
): ComponentVariantDef | undefined {
  const variants = component.variants || [];
  if (variants.length === 0) return undefined;

  if (variantName !== undefined && variantName !== '') {
    const exact = variants.find((v) => v.name.toLowerCase() === variantName.toLowerCase());
    if (exact) return exact;
  }

  const targetVals =
    variantValues && Object.keys(variantValues).length > 0
      ? variantValues
      : variantName
      ? parseVariantLabel(variantName)
      : {};
  const targetKeys = Object.keys(targetVals);
  if (targetKeys.length === 0) return undefined;

  let best: ComponentVariantDef | undefined;
  let bestScore = -1;
  let exactMatch: ComponentVariantDef | undefined;

  for (const variant of variants) {
    const vals =
      variant.variantValues && Object.keys(variant.variantValues).length > 0
        ? variant.variantValues
        : parseVariantLabel(variant.name);
    let score = 0;
    let allMatch = true;
    for (const key of targetKeys) {
      if (vals[key]?.toLowerCase() === targetVals[key].toLowerCase()) {
        score += 2;
      } else {
        allMatch = false;
      }
    }
    if (allMatch && Object.keys(vals).length === targetKeys.length) {
      exactMatch = variant;
      break;
    }
    if (score > bestScore && score > 0) {
      bestScore = score;
      best = variant;
    }
  }

  return exactMatch || best;
}

/** Match the best member component inside a `ComponentSetDef` for the requested variant values. */
export function resolveComponentSetMember(
  project: ProjectState,
  componentSet: ComponentSetDef,
  desiredValues: Record<string, string>
): ReusableComponent | undefined {
  const members = getComponentsInSet(project, componentSet.id);
  if (members.length === 0) return undefined;

  const keys = Object.keys(desiredValues);
  if (keys.length === 0) {
    return members.find((m) => m.id === componentSet.defaultComponentId) || members[0];
  }

  let best = members.find((m) => m.id === componentSet.defaultComponentId) || members[0];
  let bestScore = -1;

  for (const member of members) {
    const vals = member.variantValues || parseVariantLabel(member.variant || member.name);
    let score = 0;
    let mismatches = 0;
    for (const key of keys) {
      if (vals[key]?.toLowerCase() === desiredValues[key].toLowerCase()) {
        score += 10;
      } else if (vals[key] !== undefined) {
        mismatches += 1;
      }
    }
    const net = score - mismatches;
    if (net > bestScore) {
      bestScore = net;
      best = member;
    }
  }
  return best;
}

/** Normalize a new or updated component property definition. */
export function createComponentPropertyDef(
  input: Omit<ComponentPropertyDef, 'id'> & { id?: string }
): ComponentPropertyDef {
  return {
    id: input.id || uid('cprop'),
    name: input.name.trim() || 'Property',
    type: input.type,
    defaultValue:
      input.type === 'boolean'
        ? Boolean(input.defaultValue)
        : typeof input.defaultValue === 'string'
        ? input.defaultValue
        : '',
    options: input.options ? [...input.options] : input.type === 'variant' ? ['Default'] : undefined,
    targetTemplateChildId: input.targetTemplateChildId ?? null,
    targetField: input.targetField,
  };
}
