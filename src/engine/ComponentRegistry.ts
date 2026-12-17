import {
  CanvasElement,
  ComponentSetDef,
  ProjectState,
  ResolvedComponentRole,
  ReusableComponent,
} from '../types/studio';

export const MAX_COMPONENT_DEPTH = 16;

export interface ComponentInstanceRef {
  pageId: string;
  pageName: string;
  elementId: string;
  elementName: string;
  isNested: boolean;
  variant?: string;
}

export interface MissingComponentRef {
  pageId: string;
  elementId: string;
  elementName: string;
  missingComponentId: string;
}

export function getComponentById(
  project: ProjectState,
  componentId: string | undefined
): ReusableComponent | undefined {
  if (!componentId) return undefined;
  return project.reusableComponents.find((c) => c.id === componentId);
}

export function getComponentSetById(
  project: ProjectState,
  setId: string | undefined
): ComponentSetDef | undefined {
  if (!setId) return undefined;
  return (project.componentSets || []).find((s) => s.id === setId);
}

export function getComponentsInSet(
  project: ProjectState,
  setId: string
): ReusableComponent[] {
  const set = getComponentSetById(project, setId);
  if (!set) {
    return project.reusableComponents.filter((c) => c.componentSetId === setId);
  }
  const byId = new Map(project.reusableComponents.map((c) => [c.id, c]));
  const ordered: ReusableComponent[] = [];
  for (const cid of set.componentIds) {
    const found = byId.get(cid);
    if (found) ordered.push(found);
  }
  return ordered;
}

export function getElementComponentRole(
  element: CanvasElement,
  pageElements: readonly CanvasElement[]
): ResolvedComponentRole {
  if (element.componentRole === 'component_set') return 'component_set';
  if (element.componentRole === 'main') return 'main';
  if (element.componentRole === 'detached') return 'detached';
  const isInstance = element.componentRole === 'instance' || Boolean(element.sourceComponentId);
  if (!isInstance) return 'none';

  const byId = new Map(pageElements.map((e) => [e.id, e]));
  const visited = new Set<string>([element.id]);
  let cursor = element.parentId ? byId.get(element.parentId) : undefined;
  while (cursor && !visited.has(cursor.id)) {
    visited.add(cursor.id);
    if (
      cursor.componentRole === 'main' ||
      cursor.componentRole === 'instance' ||
      cursor.componentRole === 'component_set' ||
      Boolean(cursor.sourceComponentId)
    ) {
      return 'nested_instance';
    }
    cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
  }
  return 'instance';
}

export function isMainComponentElement(element: CanvasElement): boolean {
  return element.componentRole === 'main';
}

export function isInstanceElement(element: CanvasElement): boolean {
  if (element.componentRole === 'main' || element.componentRole === 'component_set') return false;
  if (element.componentRole === 'detached') return false;
  return element.componentRole === 'instance' || Boolean(element.sourceComponentId);
}

/** Find the nearest enclosing main component element for a given element, if any. */
export function findEnclosingMainComponent(
  elementId: string,
  pageElements: readonly CanvasElement[]
): CanvasElement | null {
  const byId = new Map(pageElements.map((e) => [e.id, e]));
  const start = byId.get(elementId);
  if (!start) return null;
  const visited = new Set<string>([start.id]);
  let cursor = start.parentId ? byId.get(start.parentId) : undefined;
  while (cursor && !visited.has(cursor.id)) {
    visited.add(cursor.id);
    if (cursor.componentRole === 'main') return cursor;
    cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
  }
  return null;
}

/** Extract direct nested component dependencies from a component definition. */
export function computeDirectDependencies(component: ReusableComponent): string[] {
  const deps = new Set<string>();
  for (const child of component.childTemplates || []) {
    const ref = child.element.sourceComponentId;
    if (ref && ref !== component.id && child.element.componentRole !== 'detached') {
      deps.add(ref);
    }
  }
  for (const prop of component.properties || []) {
    if (prop.type === 'instance_swap') {
      if (typeof prop.defaultValue === 'string' && prop.defaultValue && prop.defaultValue !== component.id) {
        deps.add(prop.defaultValue);
      }
      for (const opt of prop.options || []) {
        if (opt && opt !== component.id) deps.add(opt);
      }
    }
  }
  return Array.from(deps);
}

/** Return all transitive component IDs that `componentId` depends on. */
export function getComponentDependencies(
  components: readonly ReusableComponent[],
  componentId: string
): string[] {
  const byId = new Map(components.map((c) => [c.id, c]));
  const result = new Set<string>();
  const stack = [componentId];
  const visited = new Set<string>([componentId]);

  while (stack.length > 0) {
    const curId = stack.pop()!;
    const comp = byId.get(curId);
    if (!comp) continue;
    const direct = new Set<string>([
      ...(comp.dependencies || []),
      ...computeDirectDependencies(comp),
    ]);
    for (const depId of direct) {
      if (depId === componentId) continue;
      result.add(depId);
      if (!visited.has(depId)) {
        visited.add(depId);
        stack.push(depId);
      }
    }
  }
  return Array.from(result);
}

/** Return all component IDs that directly or transitively embed `targetComponentId`. */
export function getComponentDependents(
  components: readonly ReusableComponent[],
  targetComponentId: string
): string[] {
  const dependents: string[] = [];
  for (const comp of components) {
    if (comp.id === targetComponentId) continue;
    if (getComponentDependencies(components, comp.id).includes(targetComponentId)) {
      dependents.push(comp.id);
    }
  }
  return dependents;
}

/** Returns true if nesting `childComponentId` inside `parentComponentId` would form a cycle. */
export function hasComponentCycle(
  components: readonly ReusableComponent[],
  parentComponentId: string,
  childComponentId: string
): boolean {
  if (parentComponentId === childComponentId) return true;
  const childDeps = getComponentDependencies(components, childComponentId);
  return childDeps.includes(parentComponentId);
}

/** Locate all live instances (excluding main definition frames) across all pages. */
export function findComponentInstances(
  project: ProjectState,
  componentId: string
): ComponentInstanceRef[] {
  const refs: ComponentInstanceRef[] = [];
  for (const page of project.pages) {
    for (const el of page.elements) {
      if (!isInstanceElement(el)) continue;
      if (el.sourceComponentId !== componentId) continue;
      const role = getElementComponentRole(el, page.elements);
      refs.push({
        pageId: page.id,
        pageName: page.name,
        elementId: el.id,
        elementName: el.name,
        isNested: role === 'nested_instance',
        variant: el.componentVariant,
      });
    }
  }
  return refs;
}

/** Locate the on-canvas main element for a component, if still present. */
export function findMainComponentElement(
  project: ProjectState,
  componentId: string
): { pageId: string; element: CanvasElement } | null {
  for (const page of project.pages) {
    const found = page.elements.find(
      (el) => el.componentRole === 'main' && (el.componentId === componentId || el.sourceComponentId === componentId)
    );
    if (found) return { pageId: page.id, element: found };
  }
  return null;
}

/** Count live instances per component ID across all pages. */
export function countComponentUsage(project: ProjectState): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const comp of project.reusableComponents) {
    counts[comp.id] = 0;
  }
  for (const page of project.pages) {
    for (const el of page.elements) {
      if (!isInstanceElement(el) || !el.sourceComponentId) continue;
      counts[el.sourceComponentId] = (counts[el.sourceComponentId] || 0) + 1;
    }
  }
  return counts;
}

/** Search components by name, category, description, variant names, or property names. */
export function searchComponents(
  components: readonly ReusableComponent[],
  query: string,
  category?: string
): ReusableComponent[] {
  const q = query.trim().toLowerCase();
  const cat = category?.trim().toLowerCase();
  return components.filter((comp) => {
    if (cat && cat !== 'all' && comp.category.toLowerCase() !== cat) return false;
    if (!q) return true;
    if (comp.name.toLowerCase().includes(q)) return true;
    if (comp.category.toLowerCase().includes(q)) return true;
    if (comp.description?.toLowerCase().includes(q)) return true;
    if (comp.variants?.some((v) => v.name.toLowerCase().includes(q))) return true;
    if (comp.variantValues && Object.values(comp.variantValues).some((v) => v.toLowerCase().includes(q))) {
      return true;
    }
    if (comp.properties?.some((p) => p.name.toLowerCase().includes(q))) return true;
    return false;
  });
}

/** Find canvas instances whose referenced component definition no longer exists. */
export function detectMissingComponentReferences(project: ProjectState): MissingComponentRef[] {
  const known = new Set(project.reusableComponents.map((c) => c.id));
  const missing: MissingComponentRef[] = [];
  for (const page of project.pages) {
    for (const el of page.elements) {
      if (!isInstanceElement(el) || !el.sourceComponentId) continue;
      if (!known.has(el.sourceComponentId)) {
        missing.push({
          pageId: page.id,
          elementId: el.id,
          elementName: el.name,
          missingComponentId: el.sourceComponentId,
        });
      }
    }
  }
  return missing;
}
