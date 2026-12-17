import {
  CanvasElement,
  ComponentChildTemplate,
  ComponentSetDef,
  ComponentVariantDef,
  ProjectState,
  ReusableComponent,
  SitemapPage,
} from '../types/studio';
import { uid } from '../utils/defaults';
import { getDescendantIds } from '../utils/layoutRules';
import {
  computeDirectDependencies,
  findEnclosingMainComponent,
  getComponentById,
  getComponentSetById,
  hasComponentCycle,
  isInstanceElement,
  isMainComponentElement,
  MAX_COMPONENT_DEPTH,
} from './ComponentRegistry';
import {
  applyComponentPropertiesToElements,
  mergeSectionPreservingOverrides,
  resetElementSingleOverride,
} from './InstanceOverrideManager';
import {
  formatVariantLabel,
  parseVariantLabel,
  resolveComponentSetMember,
  resolveComponentVariant,
} from './VariantResolver';

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

const IGNORED_INSTANCE_FRAME_KEYS = new Set(['x', 'y']);

function stripElementToTemplate(
  el: CanvasElement
): Omit<CanvasElement, 'id' | 'zIndex' | 'groupId' | 'parentId'> {
  const { id: _id, zIndex: _z, groupId: _g, parentId: _p, ...rest } = deepClone(el);
  return rest;
}

/** Merge a variant definition on top of a component's base template without mutating either. */
export function buildEffectiveVariantTemplate(
  component: ReusableComponent,
  variantName?: string,
  variantValues?: Record<string, string>
): {
  template: Omit<CanvasElement, 'id' | 'zIndex' | 'groupId' | 'parentId'>;
  matchedVariant?: ComponentVariantDef;
} {
  const base = deepClone(component.template);
  const matchedVariant = resolveComponentVariant(component, variantName, variantValues);
  if (!matchedVariant) return { template: base };
  return {
    matchedVariant,
    template: {
      ...base,
      appearance: matchedVariant.appearance
        ? { ...base.appearance, ...deepClone(matchedVariant.appearance) }
        : base.appearance,
      content: matchedVariant.content
        ? { ...base.content, ...deepClone(matchedVariant.content) }
        : base.content,
      layout: matchedVariant.layout
        ? { ...base.layout, ...deepClone(matchedVariant.layout) }
        : base.layout,
      frame: matchedVariant.frame
        ? { ...base.frame, ...deepClone(matchedVariant.frame) }
        : base.frame,
    },
  };
}

/** Capture all descendant elements of `rootId` as ordered `ComponentChildTemplate[]` and stamp stable `templateChildId`s. */
function captureChildTemplates(
  pageElements: CanvasElement[],
  rootId: string
): { childTemplates: ComponentChildTemplate[]; updatedElements: CanvasElement[] } {
  const descendantIds = getDescendantIds(pageElements, rootId);
  if (descendantIds.size === 0) {
    return { childTemplates: [], updatedElements: pageElements };
  }

  const assignedTemplateId = new Map<string, string>();
  for (const el of pageElements) {
    if (descendantIds.has(el.id)) {
      assignedTemplateId.set(el.id, el.templateChildId || uid('tc'));
    }
  }

  const updatedElements = pageElements.map((el) => {
    const tcid = assignedTemplateId.get(el.id);
    if (!tcid || el.templateChildId === tcid) return el;
    return { ...el, templateChildId: tcid };
  });

  // Sort parent-before-child via BFS from rootId
  const childrenByParent = new Map<string, CanvasElement[]>();
  for (const el of updatedElements) {
    if (!descendantIds.has(el.id) || !el.parentId) continue;
    const list = childrenByParent.get(el.parentId) || [];
    list.push(el);
    childrenByParent.set(el.parentId, list);
  }
  for (const list of childrenByParent.values()) {
    list.sort((a, b) => a.zIndex - b.zIndex);
  }

  const childTemplates: ComponentChildTemplate[] = [];
  const queue: string[] = [rootId];
  while (queue.length > 0) {
    const parentId = queue.shift()!;
    const kids = childrenByParent.get(parentId) || [];
    for (const kid of kids) {
      const tcid = assignedTemplateId.get(kid.id)!;
      const parentTcid = parentId === rootId ? null : assignedTemplateId.get(parentId) || null;
      const tpl = stripElementToTemplate(kid);
      tpl.templateChildId = tcid;
      childTemplates.push({
        templateChildId: tcid,
        parentTemplateChildId: parentTcid,
        element: tpl,
      });
      queue.push(kid.id);
    }
  }

  return { childTemplates, updatedElements };
}

/** Promote an existing on-canvas element (and its full nested subtree) into a Main Component. */
export function createMainComponentFromElement(
  project: ProjectState,
  pageId: string,
  elementId: string,
  name: string,
  category: string,
  description?: string
): { project: ProjectState; component: ReusableComponent } | null {
  const page = project.pages.find((p) => p.id === pageId);
  if (!page) return null;
  const source = page.elements.find((el) => el.id === elementId);
  if (!source) return null;

  const { childTemplates, updatedElements } = captureChildTemplates(page.elements, source.id);
  const compId = uid('rc');
  const now = new Date().toISOString();
  const tpl = stripElementToTemplate(source);
  delete tpl.componentRole;
  delete tpl.componentId;
  delete tpl.sourceComponentId;
  delete tpl.overriddenProps;
  delete tpl.detachedFromComponentId;

  const newComp: ReusableComponent = {
    id: compId,
    name: name.trim() || source.name,
    category: category || 'Custom',
    description: description?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
    version: 1,
    mainElementId: source.id,
    mainPageId: page.id,
    properties: [],
    variants: [],
    interactions: [],
    childTemplates: childTemplates.length > 0 ? childTemplates : undefined,
    template: tpl,
  };
  newComp.dependencies = computeDirectDependencies(newComp);

  const nextElements = updatedElements.map((el) =>
    el.id === source.id
      ? {
          ...el,
          sourceComponentId: compId,
          componentId: compId,
          componentRole: 'main' as const,
          detachedFromComponentId: undefined,
          overriddenProps: [],
        }
      : el
  );

  return {
    component: newComp,
    project: {
      ...project,
      reusableComponents: [newComp, ...project.reusableComponents],
      pages: project.pages.map((p) => (p.id === page.id ? { ...p, elements: nextElements } : p)),
    },
  };
}

export interface CreateInstanceOptions {
  x?: number;
  y?: number;
  parentId?: string | null;
  startZIndex?: number;
  variantName?: string;
  variantValues?: Record<string, string>;
  propValues?: Record<string, string | boolean>;
  ancestorComponentIds?: ReadonlySet<string>;
  depth?: number;
}

/** Spawn a new instance element plus all cloned child template elements (with cycle protection). */
export function createInstanceElements(
  project: ProjectState,
  componentId: string,
  options: CreateInstanceOptions = {}
): { root: CanvasElement; elements: CanvasElement[] } | null {
  const depth = options.depth ?? 0;
  if (depth >= MAX_COMPONENT_DEPTH) return null;
  if (options.ancestorComponentIds?.has(componentId)) return null;

  const comp = getComponentById(project, componentId);
  if (!comp) return null;

  const { template, matchedVariant } = buildEffectiveVariantTemplate(
    comp,
    options.variantName,
    options.variantValues
  );

  const defaultProps: Record<string, string | boolean> = {};
  for (const prop of comp.properties || []) {
    if (prop.type === 'boolean' || prop.type === 'text' || prop.type === 'instance_swap') {
      defaultProps[prop.id] = prop.defaultValue;
    }
  }
  const mergedProps = { ...defaultProps, ...(options.propValues || {}) };
  let z = options.startZIndex ?? 1;
  const rootId = uid('el');
  const root: CanvasElement = {
    ...template,
    id: rootId,
    parentId: options.parentId ?? null,
    sourceComponentId: comp.id,
    componentId: undefined,
    componentSetId: comp.componentSetId,
    componentRole: 'instance',
    detachedFromComponentId: undefined,
    componentVariant: matchedVariant ? matchedVariant.name : undefined,
    variantValues: matchedVariant?.variantValues
      ? deepClone(matchedVariant.variantValues)
      : comp.variantValues
      ? deepClone(comp.variantValues)
      : undefined,
    componentPropValues: Object.keys(mergedProps).length > 0 ? mergedProps : undefined,
    overriddenProps: [],
    zIndex: z++,
    frame: {
      ...deepClone(template.frame),
      x: options.x !== undefined ? options.x : template.frame.x,
      y: options.y !== undefined ? options.y : template.frame.y,
    },
  };

  const spawned: CanvasElement[] = [root];
  const tcidToNewId = new Map<string, string>();
  const nextAncestors = new Set(options.ancestorComponentIds || []);
  nextAncestors.add(comp.id);

  for (const childTpl of comp.childTemplates || []) {
    const parentId =
      childTpl.parentTemplateChildId === null
        ? rootId
        : tcidToNewId.get(childTpl.parentTemplateChildId) || rootId;

    const childSourceCompId = childTpl.element.sourceComponentId;
    if (
      childSourceCompId &&
      childTpl.element.componentRole !== 'detached' &&
      !nextAncestors.has(childSourceCompId) &&
      getComponentById(project, childSourceCompId)
    ) {
      // Instantiate nested child cleanly preserving stored template overrides.
      const nestedId = uid('el');
      tcidToNewId.set(childTpl.templateChildId, nestedId);
      const childEl: CanvasElement = {
        ...deepClone(childTpl.element),
        id: nestedId,
        parentId,
        templateChildId: childTpl.templateChildId,
        componentRole: 'instance',
        componentId: undefined,
        zIndex: z++,
      };
      spawned.push(childEl);
    } else {
      const childId = uid('el');
      tcidToNewId.set(childTpl.templateChildId, childId);
      const childEl: CanvasElement = {
        ...deepClone(childTpl.element),
        id: childId,
        parentId,
        templateChildId: childTpl.templateChildId,
        componentRole: childTpl.element.componentRole === 'main' ? 'instance' : childTpl.element.componentRole,
        componentId: undefined,
        overriddenProps: childTpl.element.overriddenProps ? [...childTpl.element.overriddenProps] : [],
        zIndex: z++,
      };
      spawned.push(childEl);
    }
  }

  if (Object.keys(mergedProps).length > 0) {
    const applied = applyComponentPropertiesToElements(root, spawned, comp, mergedProps);
    spawned[0] = applied.root;
    for (let i = 1; i < spawned.length; i++) {
      const repl = applied.updatedChildren.get(spawned[i].id);
      if (repl) spawned[i] = repl;
    }
  }

  return { root: spawned[0], elements: spawned };
}

/** Synchronize an on-canvas Main Component's latest state back into its `ReusableComponent` definition. */
export function captureMainElementIntoComponent(
  project: ProjectState,
  pageId: string,
  mainElementId: string
): { project: ProjectState; componentId: string } | null {
  const page = project.pages.find((p) => p.id === pageId);
  if (!page) return null;
  const mainEl = page.elements.find((e) => e.id === mainElementId && isMainComponentElement(e));
  if (!mainEl) return null;
  const compId = mainEl.componentId || mainEl.sourceComponentId;
  const comp = getComponentById(project, compId);
  if (!comp) return null;

  const { childTemplates, updatedElements } = captureChildTemplates(page.elements, mainEl.id);
  const nextTemplate = stripElementToTemplate(mainEl);
  delete nextTemplate.componentRole;
  delete nextTemplate.componentId;
  delete nextTemplate.sourceComponentId;
  delete nextTemplate.overriddenProps;

  const updatedComp: ReusableComponent = {
    ...comp,
    template: nextTemplate,
    childTemplates: childTemplates.length > 0 ? childTemplates : undefined,
    updatedAt: new Date().toISOString(),
    version: (comp.version || 1) + 1,
  };
  updatedComp.dependencies = computeDirectDependencies(updatedComp);

  return {
    componentId: comp.id,
    project: {
      ...project,
      reusableComponents: project.reusableComponents.map((c) => (c.id === comp.id ? updatedComp : c)),
      pages: project.pages.map((p) => (p.id === page.id ? { ...p, elements: updatedElements } : p)),
    },
  };
}

function syncChildrenForInstance(
  pageElements: CanvasElement[],
  instanceRoot: CanvasElement,
  comp: ReusableComponent
): CanvasElement[] {
  const templates = comp.childTemplates;
  if (!templates) return pageElements;

  const descendantIds = getDescendantIds(pageElements, instanceRoot.id);
  const existingByTcid = new Map<string, CanvasElement>();
  const removedIds = new Set<string>();
  const validTcids = new Set(templates.map((t) => t.templateChildId));

  for (const el of pageElements) {
    if (!descendantIds.has(el.id)) continue;
    if (el.templateChildId) {
      if (validTcids.has(el.templateChildId)) {
        existingByTcid.set(el.templateChildId, el);
      } else {
        removedIds.add(el.id);
        for (const sub of getDescendantIds(pageElements, el.id)) removedIds.add(sub);
      }
    }
  }

  let nextElements = removedIds.size > 0
    ? pageElements.filter((el) => !removedIds.has(el.id))
    : [...pageElements];

  let maxZ = nextElements.reduce((m, e) => Math.max(m, e.zIndex), 0);
  const tcidToElId = new Map<string, string>();
  for (const [tcid, el] of existingByTcid.entries()) {
    tcidToElId.set(tcid, el.id);
  }

  const additions: CanvasElement[] = [];
  const updates = new Map<string, CanvasElement>();

  for (const childTpl of templates) {
    const existing = existingByTcid.get(childTpl.templateChildId);
    if (existing) {
      const overridden = new Set(existing.overriddenProps || []);
      const merged: CanvasElement = {
        ...existing,
        name: overridden.has('name') ? existing.name : childTpl.element.name,
        visible: overridden.has('visible') ? existing.visible : childTpl.element.visible,
        frame: mergeSectionPreservingOverrides(
          existing.frame,
          childTpl.element.frame,
          'frame',
          overridden
        ),
        content: mergeSectionPreservingOverrides(existing.content, childTpl.element.content, 'content', overridden),
        appearance: mergeSectionPreservingOverrides(existing.appearance, childTpl.element.appearance, 'appearance', overridden),
        layout: mergeSectionPreservingOverrides(existing.layout, childTpl.element.layout, 'layout', overridden),
        advanced: mergeSectionPreservingOverrides(existing.advanced, childTpl.element.advanced, 'advanced', overridden),
      };
      updates.set(existing.id, merged);
    } else {
      const newId = uid('el');
      tcidToElId.set(childTpl.templateChildId, newId);
      const parentId =
        childTpl.parentTemplateChildId === null
          ? instanceRoot.id
          : tcidToElId.get(childTpl.parentTemplateChildId) || instanceRoot.id;
      additions.push({
        ...deepClone(childTpl.element),
        id: newId,
        parentId,
        templateChildId: childTpl.templateChildId,
        componentRole: childTpl.element.componentRole === 'main' ? 'instance' : childTpl.element.componentRole,
        componentId: undefined,
        overriddenProps: [],
        zIndex: ++maxZ,
      });
    }
  }

  if (updates.size > 0) {
    nextElements = nextElements.map((el) => updates.get(el.id) || el);
  }
  if (additions.length > 0) {
    nextElements = [...nextElements, ...additions];
  }
  return nextElements;
}

/**
 * Propagate a component definition's template, variants, and child templates to all linked
 * instances (and optionally its main element) across every page while preserving overrides.
 */
export function syncMainComponentToInstances(
  project: ProjectState,
  componentId: string,
  options: { skipElementId?: string; syncFrameSize?: boolean; visited?: Set<string> } = {}
): ProjectState {
  const visited = options.visited || new Set<string>();
  if (visited.has(componentId)) return project;
  visited.add(componentId);

  const comp = getComponentById(project, componentId);
  if (!comp) return project;

  const affectedMainComponents: Array<{ pageId: string; elementId: string }> = [];

  const nextPages: SitemapPage[] = project.pages.map((page) => {
    const matching = page.elements.filter(
      (el) =>
        el.id !== options.skipElementId &&
        el.componentRole !== 'detached' &&
        (el.sourceComponentId === componentId || el.componentId === componentId)
    );
    if (matching.length === 0) return page;

    let elements = page.elements.map((el) => {
      if (el.id === options.skipElementId || el.componentRole === 'detached') return el;
      const isMain = el.componentRole === 'main' && (el.componentId === componentId || el.sourceComponentId === componentId);
      const isInst = isInstanceElement(el) && el.sourceComponentId === componentId;
      if (!isMain && !isInst) return el;

      if (isMain) {
        return {
          ...el,
          name: comp.template.name,
          visible: comp.template.visible,
          frame: options.syncFrameSize
            ? { ...el.frame, width: comp.template.frame.width, height: comp.template.frame.height }
            : el.frame,
          content: deepClone(comp.template.content),
          appearance: deepClone(comp.template.appearance),
          layout: deepClone(comp.template.layout),
          advanced: deepClone(comp.template.advanced),
        };
      }

      const { template } = buildEffectiveVariantTemplate(comp, el.componentVariant, el.variantValues);
      const overridden = new Set(el.overriddenProps || []);
      const nextEl: CanvasElement = {
        ...el,
        visible: overridden.has('visible') ? el.visible : template.visible,
        frame: options.syncFrameSize
          ? mergeSectionPreservingOverrides(el.frame, template.frame, 'frame', overridden, IGNORED_INSTANCE_FRAME_KEYS)
          : el.frame,
        content: mergeSectionPreservingOverrides(el.content, template.content, 'content', overridden),
        appearance: mergeSectionPreservingOverrides(el.appearance, template.appearance, 'appearance', overridden),
        layout: mergeSectionPreservingOverrides(el.layout, template.layout, 'layout', overridden),
        advanced: mergeSectionPreservingOverrides(el.advanced, template.advanced, 'advanced', overridden),
      };

      const enclosingMain = findEnclosingMainComponent(el.id, page.elements);
      if (enclosingMain) {
        affectedMainComponents.push({ pageId: page.id, elementId: enclosingMain.id });
      }
      return nextEl;
    });

    for (const target of matching) {
      if (isInstanceElement(target) && target.sourceComponentId === componentId) {
        const latestRoot = elements.find((e) => e.id === target.id);
        if (!latestRoot) continue;
        elements = syncChildrenForInstance(elements, latestRoot, comp);
        if (latestRoot.componentPropValues && Object.keys(latestRoot.componentPropValues).length > 0) {
          const applied = applyComponentPropertiesToElements(latestRoot, elements, comp, latestRoot.componentPropValues);
          elements = elements.map((e) =>
            e.id === latestRoot.id ? applied.root : applied.updatedChildren.get(e.id) || e
          );
        }
      }
    }

    return { ...page, elements };
  });

  let nextProject: ProjectState = { ...project, pages: nextPages };

  // Cascade updates when an instance nested inside another main component changed.
  for (const ref of affectedMainComponents) {
    const captured = captureMainElementIntoComponent(nextProject, ref.pageId, ref.elementId);
    if (captured && !visited.has(captured.componentId)) {
      nextProject = syncMainComponentToInstances(captured.project, captured.componentId, {
        skipElementId: ref.elementId,
        syncFrameSize: options.syncFrameSize,
        visited,
      });
    }
  }

  return nextProject;
}

/** Switch an instance's variant (either in-component variant or sibling member inside a Component Set) while preserving local overrides. */
export function switchInstanceVariant(
  project: ProjectState,
  pageId: string,
  elementId: string,
  input: { variantName?: string; variantValues?: Record<string, string> }
): ProjectState | null {
  const page = project.pages.find((p) => p.id === pageId);
  if (!page) return null;
  const target = page.elements.find((e) => e.id === elementId);
  if (!target || !target.sourceComponentId) return null;
  const comp = getComponentById(project, target.sourceComponentId);
  if (!comp) return null;

  // Component Set member switching when a component belongs to a set and variantValues are supplied.
  if (comp.componentSetId && input.variantValues && Object.keys(input.variantValues).length > 0) {
    const set = getComponentSetById(project, comp.componentSetId);
    if (set) {
      const mergedAxisValues = {
        ...(target.variantValues || comp.variantValues || {}),
        ...input.variantValues,
      };
      const nextMember = resolveComponentSetMember(project, set, mergedAxisValues);
      if (nextMember && nextMember.id !== comp.id) {
        const swapped = swapInstanceComponent(project, pageId, elementId, nextMember.id);
        if (!swapped) return null;
        return {
          ...swapped,
          pages: swapped.pages.map((p) =>
            p.id !== pageId
              ? p
              : {
                  ...p,
                  elements: p.elements.map((el) =>
                    el.id === elementId
                      ? {
                          ...el,
                          variantValues: nextMember.variantValues || mergedAxisValues,
                          componentVariant: formatVariantLabel(
                            nextMember.variantValues || mergedAxisValues,
                            set.variantPropertyNames
                          ),
                        }
                      : el
                  ),
                }
          ),
        };
      }
    }
  }

  // In-component variant switch
  const clearingToBase = input.variantName === '' && !input.variantValues;
  const mergedVals = input.variantValues
    ? { ...(target.variantValues || parseVariantLabel(target.componentVariant)), ...input.variantValues }
    : undefined;
  const matched = clearingToBase
    ? undefined
    : resolveComponentVariant(comp, input.variantName, mergedVals);

  if (!clearingToBase && input.variantName && !matched) return null;

  const { template } = buildEffectiveVariantTemplate(
    comp,
    matched ? matched.name : undefined,
    matched ? matched.variantValues : undefined
  );
  const overridden = new Set(target.overriddenProps || []);

  const applyOverridesOnto = <T extends object>(
    base: T,
    source: T,
    section: string,
    ignoredKeys?: ReadonlySet<string>
  ): T => {
    const out = { ...base } as unknown as Record<string, unknown>;
    const src = source as unknown as Record<string, unknown>;
    for (const path of overridden) {
      if (!path.startsWith(`${section}.`)) continue;
      const key = path.slice(section.length + 1);
      if (ignoredKeys?.has(key)) continue;
      if (key in src) out[key] = deepClone(src[key]);
    }
    return out as unknown as T;
  };

  return {
    ...project,
    pages: project.pages.map((p) => {
      if (p.id !== pageId) return p;
      let nextElements = p.elements.map((el) => {
        if (el.id !== elementId) return el;
        const nextFrame = applyOverridesOnto(
          { ...deepClone(template.frame), x: el.frame.x, y: el.frame.y },
          target.frame,
          'frame',
          IGNORED_INSTANCE_FRAME_KEYS
        );
        return {
          ...el,
          componentVariant: matched ? matched.name : undefined,
          variantValues: matched
            ? matched.variantValues || parseVariantLabel(matched.name)
            : undefined,
          appearance: applyOverridesOnto(deepClone(template.appearance), target.appearance, 'appearance'),
          content: applyOverridesOnto(deepClone(template.content), target.content, 'content'),
          layout: applyOverridesOnto(deepClone(template.layout), target.layout, 'layout'),
          frame: nextFrame,
        };
      });
      if (target.componentPropValues && Object.keys(target.componentPropValues).length > 0) {
        const updatedRoot = nextElements.find((e) => e.id === elementId);
        if (updatedRoot) {
          const applied = applyComponentPropertiesToElements(
            updatedRoot,
            nextElements,
            comp,
            target.componentPropValues
          );
          nextElements = nextElements.map((e) =>
            e.id === elementId ? applied.root : applied.updatedChildren.get(e.id) || e
          );
        }
      }
      return { ...p, elements: nextElements };
    }),
  };
}

/** Swap an instance's referenced component for another component while preserving position & matching overrides. */
export function swapInstanceComponent(
  project: ProjectState,
  pageId: string,
  elementId: string,
  targetComponentId: string
): ProjectState | null {
  const page = project.pages.find((p) => p.id === pageId);
  if (!page) return null;
  const target = page.elements.find((e) => e.id === elementId);
  if (!target || target.componentRole === 'main') return null;
  const nextComp = getComponentById(project, targetComponentId);
  if (!nextComp) return null;

  // Prevent circular composition when swapping inside a main component.
  const enclosingMain = findEnclosingMainComponent(elementId, page.elements);
  if (enclosingMain) {
    const parentCompId = enclosingMain.componentId || enclosingMain.sourceComponentId;
    if (parentCompId && hasComponentCycle(project.reusableComponents, parentCompId, targetComponentId)) {
      return null;
    }
  }

  const overridden = new Set(target.overriddenProps || []);
  const oldDescendants = getDescendantIds(page.elements, elementId);
  const retained = page.elements.filter((el) => !oldDescendants.has(el.id));
  const maxZ = retained.reduce((m, e) => Math.max(m, e.zIndex), 0);

  const spawned = createInstanceElements(project, targetComponentId, {
    x: target.frame.x,
    y: target.frame.y,
    parentId: target.parentId ?? null,
    startZIndex: maxZ + 1,
  });
  if (!spawned) return null;

  const replacementRoot: CanvasElement = {
    ...spawned.root,
    id: target.id,
    zIndex: target.zIndex,
    templateChildId: target.templateChildId,
    variableBindings: target.variableBindings ? deepClone(target.variableBindings) : undefined,
    overriddenProps: target.overriddenProps ? [...target.overriddenProps] : [],
    name: overridden.has('name') ? target.name : spawned.root.name,
    visible: overridden.has('visible') ? target.visible : spawned.root.visible,
    content: mergeSectionPreservingOverrides(target.content, spawned.root.content, 'content', overridden),
    appearance: mergeSectionPreservingOverrides(target.appearance, spawned.root.appearance, 'appearance', overridden),
    layout: mergeSectionPreservingOverrides(target.layout, spawned.root.layout, 'layout', overridden),
    frame: mergeSectionPreservingOverrides(
      target.frame,
      spawned.root.frame,
      'frame',
      overridden,
      IGNORED_INSTANCE_FRAME_KEYS
    ),
  };

  const replacementChildren = spawned.elements.slice(1).map((child) => ({
    ...child,
    parentId: child.parentId === spawned.root.id ? target.id : child.parentId,
  }));

  const nextElements = [
    ...retained.map((el) => (el.id === target.id ? replacementRoot : el)),
    ...replacementChildren,
  ];

  return {
    ...project,
    pages: project.pages.map((p) => (p.id === pageId ? { ...p, elements: nextElements } : p)),
  };
}

/** Reset all overrides on an instance (including its cloned nested children) back to the main component. */
export function resetAllInstanceOverrides(
  project: ProjectState,
  pageId: string,
  elementId: string
): ProjectState | null {
  const page = project.pages.find((p) => p.id === pageId);
  if (!page) return null;
  const target = page.elements.find((e) => e.id === elementId);
  if (!target || !target.sourceComponentId) return null;
  const comp = getComponentById(project, target.sourceComponentId);
  if (!comp) return null;

  const { template } = buildEffectiveVariantTemplate(comp, target.componentVariant, target.variantValues);
  const childTplById = new Map((comp.childTemplates || []).map((c) => [c.templateChildId, c]));
  const descendantIds = getDescendantIds(page.elements, elementId);

  const defaultProps: Record<string, string | boolean> = {};
  for (const prop of comp.properties || []) {
    if (prop.type === 'boolean' || prop.type === 'text' || prop.type === 'instance_swap') {
      defaultProps[prop.id] = prop.defaultValue;
    }
  }

  let nextElements = page.elements.map((el) => {
    if (el.id === elementId) {
      return {
        ...el,
        name: template.name,
        visible: template.visible,
        overriddenProps: [],
        nestedOverrides: undefined,
        componentPropValues: Object.keys(defaultProps).length > 0 ? defaultProps : undefined,
        frame: {
          ...deepClone(template.frame),
          x: el.frame.x,
          y: el.frame.y,
        },
        content: deepClone(template.content),
        appearance: deepClone(template.appearance),
        layout: deepClone(template.layout),
        advanced: deepClone(template.advanced),
      };
    }
    if (descendantIds.has(el.id) && el.templateChildId) {
      const tpl = childTplById.get(el.templateChildId);
      if (tpl) {
        return {
          ...el,
          name: tpl.element.name,
          visible: tpl.element.visible,
          overriddenProps: [],
          frame: deepClone(tpl.element.frame),
          content: deepClone(tpl.element.content),
          appearance: deepClone(tpl.element.appearance),
          layout: deepClone(tpl.element.layout),
          advanced: deepClone(tpl.element.advanced),
        };
      }
    }
    return el;
  });

  const refreshedRoot = nextElements.find((e) => e.id === elementId)!;
  nextElements = syncChildrenForInstance(nextElements, refreshedRoot, comp);
  if (Object.keys(defaultProps).length > 0) {
    const applied = applyComponentPropertiesToElements(refreshedRoot, nextElements, comp, defaultProps);
    nextElements = nextElements.map((e) =>
      e.id === elementId ? applied.root : applied.updatedChildren.get(e.id) || e
    );
  }

  return {
    ...project,
    pages: project.pages.map((p) => (p.id === pageId ? { ...p, elements: nextElements } : p)),
  };
}

/** Reset a single overridden property path on an instance back to its effective template value. */
export function resetSingleInstanceOverride(
  project: ProjectState,
  pageId: string,
  elementId: string,
  path: string
): ProjectState | null {
  const page = project.pages.find((p) => p.id === pageId);
  if (!page) return null;
  const target = page.elements.find((e) => e.id === elementId);
  if (!target || !target.sourceComponentId) return null;
  const comp = getComponentById(project, target.sourceComponentId);
  if (!comp) return null;

  const { template } = buildEffectiveVariantTemplate(comp, target.componentVariant, target.variantValues);
  return {
    ...project,
    pages: project.pages.map((p) =>
      p.id !== pageId
        ? p
        : {
            ...p,
            elements: p.elements.map((el) =>
              el.id === elementId ? resetElementSingleOverride(el, template, path) : el
            ),
          }
    ),
  };
}

/** Detach an instance (leaving all concrete elements & styles intact while breaking its live link). */
export function detachInstance(
  project: ProjectState,
  pageId: string,
  elementId: string
): ProjectState {
  return {
    ...project,
    pages: project.pages.map((p) => {
      if (p.id !== pageId) return p;
      const descendantIds = getDescendantIds(p.elements, elementId);
      return {
        ...p,
        elements: p.elements.map((el) => {
          if (el.id === elementId) {
            return {
              ...el,
              sourceComponentId: undefined,
              componentId: undefined,
              componentSetId: undefined,
              componentVariant: undefined,
              variantValues: undefined,
              componentPropValues: undefined,
              overriddenProps: undefined,
              nestedOverrides: undefined,
              templateChildId: undefined,
              componentRole: 'detached' as const,
              detachedFromComponentId: el.sourceComponentId || el.componentId,
            };
          }
          if (descendantIds.has(el.id)) {
            return { ...el, templateChildId: undefined };
          }
          return el;
        }),
      };
    }),
  };
}

/** Push an instance's overrides up to its Main Component and synchronize all sibling instances. */
export function pushInstanceChangesToMain(
  project: ProjectState,
  pageId: string,
  elementId: string
): ProjectState | null {
  const page = project.pages.find((p) => p.id === pageId);
  if (!page) return null;
  const target = page.elements.find((e) => e.id === elementId);
  if (!target || !target.sourceComponentId) return null;
  const comp = getComponentById(project, target.sourceComponentId);
  if (!comp) return null;

  const { childTemplates } = captureChildTemplates(page.elements, target.id);
  const nextTemplate = stripElementToTemplate(target);
  delete nextTemplate.componentRole;
  delete nextTemplate.componentId;
  delete nextTemplate.sourceComponentId;
  delete nextTemplate.overriddenProps;
  delete nextTemplate.componentPropValues;

  const updatedComp: ReusableComponent = {
    ...comp,
    template: nextTemplate,
    childTemplates: childTemplates.length > 0 ? childTemplates : comp.childTemplates,
    updatedAt: new Date().toISOString(),
    version: (comp.version || 1) + 1,
  };
  updatedComp.dependencies = computeDirectDependencies(updatedComp);

  const clearedProject: ProjectState = {
    ...project,
    reusableComponents: project.reusableComponents.map((c) => (c.id === comp.id ? updatedComp : c)),
    pages: project.pages.map((p) =>
      p.id !== pageId
        ? p
        : {
            ...p,
            elements: p.elements.map((el) =>
              el.id === elementId ? { ...el, overriddenProps: [] } : el
            ),
          }
    ),
  };

  return syncMainComponentToInstances(clearedProject, comp.id, { syncFrameSize: true });
}

/** Update a single component property value (`boolean`, `text`, `instance_swap`, or `variant`) on an instance. */
export function setInstancePropertyValue(
  project: ProjectState,
  pageId: string,
  elementId: string,
  propertyId: string,
  value: string | boolean
): ProjectState | null {
  const page = project.pages.find((p) => p.id === pageId);
  if (!page) return null;
  const target = page.elements.find((e) => e.id === elementId);
  if (!target || !target.sourceComponentId) return null;
  const comp = getComponentById(project, target.sourceComponentId);
  if (!comp) return null;
  const prop = (comp.properties || []).find((p) => p.id === propertyId);
  if (!prop) return null;

  if (prop.type === 'variant') {
    const switched = switchInstanceVariant(project, pageId, elementId, {
      variantValues: { [prop.name]: String(value) },
    });
    if (!switched) return null;
    return {
      ...switched,
      pages: switched.pages.map((p) =>
        p.id !== pageId
          ? p
          : {
              ...p,
              elements: p.elements.map((el) =>
                el.id === elementId
                  ? { ...el, componentPropValues: { ...(el.componentPropValues || {}), [propertyId]: String(value) } }
                  : el
              ),
            }
      ),
    };
  }

  if (prop.type === 'instance_swap') {
    const swapTargetCompId = String(value);
    if (!swapTargetCompId) return null;
    let swapElementId = elementId;
    if (prop.targetTemplateChildId) {
      const descendants = getDescendantIds(page.elements, elementId);
      const child = page.elements.find(
        (e) => descendants.has(e.id) && e.templateChildId === prop.targetTemplateChildId
      );
      if (!child) return null;
      swapElementId = child.id;
    }
    const swapped = swapInstanceComponent(project, pageId, swapElementId, swapTargetCompId);
    if (!swapped) return null;
    return {
      ...swapped,
      pages: swapped.pages.map((p) =>
        p.id !== pageId
          ? p
          : {
              ...p,
              elements: p.elements.map((el) =>
                el.id === elementId
                  ? { ...el, componentPropValues: { ...(el.componentPropValues || {}), [propertyId]: swapTargetCompId } }
                  : el
              ),
            }
      ),
    };
  }

  const nextPropValues = {
    ...(target.componentPropValues || {}),
    [propertyId]: prop.type === 'boolean' ? Boolean(value) : String(value),
  };

  return {
    ...project,
    pages: project.pages.map((p) => {
      if (p.id !== pageId) return p;
      const withProps = p.elements.map((el) =>
        el.id === elementId ? { ...el, componentPropValues: nextPropValues } : el
      );
      const updatedRoot = withProps.find((e) => e.id === elementId)!;
      const applied = applyComponentPropertiesToElements(updatedRoot, withProps, comp, nextPropValues);
      return {
        ...p,
        elements: withProps.map((e) =>
          e.id === elementId ? applied.root : applied.updatedChildren.get(e.id) || e
        ),
      };
    }),
  };
}

/** Combine 2+ selected canvas elements (promoting non-components automatically) into a single `ComponentSetDef`. */
export function combineElementsIntoComponentSet(
  project: ProjectState,
  pageId: string,
  elementIds: readonly string[],
  setName?: string,
  axisName = 'Variant'
): { project: ProjectState; componentSet: ComponentSetDef } | null {
  if (elementIds.length < 2) return null;
  let working = project;
  const memberComponentIds: string[] = [];

  for (const elId of elementIds) {
    const page = working.pages.find((p) => p.id === pageId);
    const el = page?.elements.find((e) => e.id === elId);
    if (!el) continue;
    if (el.componentRole === 'main' && (el.componentId || el.sourceComponentId)) {
      memberComponentIds.push(el.componentId || el.sourceComponentId!);
    } else if (!isInstanceElement(el)) {
      const created = createMainComponentFromElement(working, pageId, el.id, el.name, 'Components');
      if (created) {
        working = created.project;
        memberComponentIds.push(created.component.id);
      }
    } else {
      // Promote detached copy or new main from element
      const created = createMainComponentFromElement(working, pageId, el.id, el.name, 'Components');
      if (created) {
        working = created.project;
        memberComponentIds.push(created.component.id);
      }
    }
  }

  const uniqueMemberIds = Array.from(new Set(memberComponentIds));
  if (uniqueMemberIds.length < 2) return null;

  const setId = uid('cset');
  const now = new Date().toISOString();
  const options: string[] = [];
  const axisSet = new Set<string>([axisName]);
  const memberVariantValues = new Map<string, Record<string, string>>();

  uniqueMemberIds.forEach((cid, idx) => {
    const comp = getComponentById(working, cid);
    const rawName = comp?.name || `Option ${idx + 1}`;
    const parsed = rawName.includes('=')
      ? parseVariantLabel(rawName)
      : { [axisName]: rawName.includes('/') ? rawName.split('/').pop()!.trim() : rawName };
    for (const k of Object.keys(parsed)) axisSet.add(k);
    const val = parsed[axisName] || `Option ${idx + 1}`;
    if (!options.includes(val)) options.push(val);
    memberVariantValues.set(cid, parsed);
  });

  const variantOptions: Record<string, string[]> = {};
  for (const ax of axisSet) {
    const vals = new Set<string>();
    for (const map of memberVariantValues.values()) {
      if (map[ax]) vals.add(map[ax]);
    }
    variantOptions[ax] = Array.from(vals);
  }

  const firstComp = getComponentById(working, uniqueMemberIds[0]);
  const componentSet: ComponentSetDef = {
    id: setId,
    name: setName?.trim() || `${firstComp?.name.split('/')[0].trim() || 'Component'} Set`,
    category: firstComp?.category || 'Components',
    variantPropertyNames: Array.from(axisSet),
    variantOptions,
    defaultComponentId: uniqueMemberIds[0],
    componentIds: uniqueMemberIds,
    setPageId: pageId,
    createdAt: now,
    updatedAt: now,
  };

  const nextComponents = working.reusableComponents.map((c) => {
    const vvals = memberVariantValues.get(c.id);
    if (!vvals) return c;
    return {
      ...c,
      componentSetId: setId,
      variantValues: vvals,
      variant: formatVariantLabel(vvals, componentSet.variantPropertyNames),
      updatedAt: now,
    };
  });

  const nextPages = working.pages.map((p) => ({
    ...p,
    elements: p.elements.map((el) => {
      const cid = el.componentId || el.sourceComponentId;
      if (!cid) return el;
      const vvals = memberVariantValues.get(cid);
      if (!vvals) return el;
      return {
        ...el,
        componentSetId: setId,
        variantValues: vvals,
        componentVariant: formatVariantLabel(vvals, componentSet.variantPropertyNames),
      };
    }),
  }));

  return {
    componentSet,
    project: {
      ...working,
      reusableComponents: nextComponents,
      componentSets: [componentSet, ...(working.componentSets || [])],
      pages: nextPages,
    },
  };
}
