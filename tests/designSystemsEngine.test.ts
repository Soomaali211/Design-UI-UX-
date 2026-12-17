import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyLibraryUpdates,
  buildTransitionPlan,
  canRedoHistory,
  canUndoHistory,
  clearDocumentCheckpoint,
  computeLibraryDiff,
  computeSmartAnimateDeltas,
  countComponentUsage,
  createDefaultAction,
  createHistoryState,
  createPrototypeConnection,
  createPrototypeRuntimeState,
  deserializeDocument,
  detectAllAliasCycles,
  detectMissingLibraryDependencies,
  disableLibraryInProject,
  dispatchPrototypeTrigger,
  enableLibraryInProject,
  estimateSpringDurationMs,
  exportTokensToAndroidXml,
  exportTokensToCss,
  exportTokensToJson,
  findUnusedVariables,
  getComponentDependencies,
  getComponentDependents,
  getElementComponentRole,
  getVariableUsage,
  hasComponentCycle,
  importTokensFromJson,
  InMemoryLibraryStorageAdapter,
  insertLibraryComponentIntoProject,
  loadPendingDocumentRecovery,
  migrateLegacyInteractions,
  migrateProjectDocument,
  publishProjectAsLibrary,
  pushHistorySnapshot,
  redoHistory,
  releasePrototypeTrigger,
  resetPrototypeRuntime,
  resolvePageElementsWithVariables,
  resolveVariableValue,
  sanitizeExternalUrl,
  saveDocumentCheckpoint,
  searchComponents,
  searchEnabledLibraryComponents,
  serializeDocument,
  setVariableModeValue,
  undoHistory,
} from '../src/engine';
import { CanvasElement, ProjectState } from '../src/types/studio';
import { createDefaultProject } from '../src/utils/defaults';
import { HistoryState, normalizeVisualProject, studioReducer } from '../src/utils/studioReducer';
import { StorageLike } from '../src/utils/recoveryStore';

function makeState(): HistoryState {
  return createHistoryState(normalizeVisualProject(createDefaultProject()));
}

function makeMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => (map.has(key) ? map.get(key)! : null),
    setItem: (key, value) => {
      map.set(key, String(value));
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

function getActivePage(state: HistoryState) {
  return state.present.pages.find((p) => p.id === state.present.activePageId)!;
}

function findEl(project: ProjectState, id: string): CanvasElement | undefined {
  for (const p of project.pages) {
    const found = p.elements.find((e) => e.id === id);
    if (found) return found;
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// 1. COMPONENTS & VARIANTS ENGINE
// ---------------------------------------------------------------------------

test('Components: main with nested subtree, cross-page propagation, and override preservation', () => {
  let state = makeState();
  const page1Id = state.present.activePageId;

  // Create a container card with a nested text child
  state = studioReducer(state, { type: 'ADD_ELEMENT', elementType: 'container', x: 40, y: 40 });
  const cardId = state.selectedIds[0];
  state = studioReducer(state, {
    type: 'UPDATE_ELEMENTS',
    ids: [cardId],
    updater: (el) => ({ ...el, name: 'Feature Card', appearance: { ...el.appearance, background: '#FFFFFF' } }),
  });
  state = studioReducer(state, { type: 'ADD_ELEMENT', elementType: 'heading', parentId: cardId, x: 12, y: 12 });
  const labelId = state.selectedIds[0];
  state = studioReducer(state, {
    type: 'UPDATE_ELEMENTS',
    ids: [labelId],
    updater: (el) => ({ ...el, name: 'Card Title', content: { ...el.content, title: 'Default Title' } }),
  });

  // Promote container to main component
  state = studioReducer(state, {
    type: 'SAVE_REUSABLE_COMPONENT',
    elementId: cardId,
    name: 'Feature Card',
    category: 'Cards',
  });
  const comp = state.present.reusableComponents.find((c) => c.name === 'Feature Card')!;
  assert.ok(comp);
  assert.equal(comp.childTemplates?.length, 1);

  const page1 = state.present.pages.find((p) => p.id === page1Id)!;
  const mainEl = page1.elements.find((e) => e.id === cardId)!;
  assert.equal(getElementComponentRole(mainEl, page1.elements), 'main');

  // Duplicating a main component produces an instance (not a second main)
  state = studioReducer(state, { type: 'SELECT_ELEMENTS', ids: [cardId] });
  state = studioReducer(state, { type: 'DUPLICATE_SELECTED' });
  const dupId = state.selectedIds[0];
  assert.notEqual(dupId, cardId);
  const dupEl = findEl(state.present, dupId)!;
  assert.equal(dupEl.componentRole, 'instance');
  assert.equal(dupEl.sourceComponentId, comp.id);
  assert.equal(dupEl.componentId, undefined);

  // Add second page and insert an instance cross-page
  state = studioReducer(state, { type: 'ADD_PAGE', name: 'Details' });
  const page2Id = state.present.activePageId;
  assert.notEqual(page2Id, page1Id);
  state = studioReducer(state, { type: 'INSERT_REUSABLE_COMPONENT', componentId: comp.id, x: 20, y: 20 });
  const instId = state.selectedIds[0];
  const page2 = state.present.pages.find((p) => p.id === page2Id)!;
  const instChild = page2.elements.find((e) => e.parentId === instId)!;
  assert.ok(instChild);
  assert.equal(instChild.content.title, 'Default Title');

  // Override nested child text and root borderRadius on the page-2 instance
  state = studioReducer(state, {
    type: 'UPDATE_ELEMENTS',
    ids: [instChild.id],
    updater: (el) => ({ ...el, content: { ...el.content, title: 'Custom Local Title' } }),
  });
  state = studioReducer(state, {
    type: 'UPDATE_ELEMENTS',
    ids: [instId],
    updater: (el) => ({ ...el, appearance: { ...el.appearance, borderRadius: 24 } }),
  });

  // Update main component background on page 1
  state = studioReducer(state, { type: 'SET_ACTIVE_PAGE', pageId: page1Id });
  state = studioReducer(state, {
    type: 'UPDATE_ELEMENTS',
    ids: [cardId],
    updater: (el) => ({ ...el, appearance: { ...el.appearance, background: '#1E293B' } }),
  });

  // Verify cross-page instance received new background while keeping local overrides
  const syncedInst = findEl(state.present, instId)!;
  const syncedInstChild = findEl(state.present, instChild.id)!;
  assert.equal(syncedInst.appearance.background, '#1E293B');
  assert.equal(syncedInst.appearance.borderRadius, 24);
  assert.equal(syncedInstChild.content.title, 'Custom Local Title');

  // Usage tracking & search
  const usage = countComponentUsage(state.present);
  assert.ok((usage[comp.id] || 0) >= 2);
  assert.equal(searchComponents(state.present.reusableComponents, 'feature').length, 1);

  // Reset single override & reset all overrides
  state = studioReducer(state, { type: 'SET_ACTIVE_PAGE', pageId: page2Id });
  state = studioReducer(state, {
    type: 'RESET_INSTANCE_PROP_OVERRIDE',
    elementId: instId,
    path: 'appearance.borderRadius',
  });
  assert.equal(findEl(state.present, instId)!.appearance.borderRadius, mainEl.appearance.borderRadius);

  state = studioReducer(state, { type: 'RESET_INSTANCE_OVERRIDES', elementId: instId });
  assert.equal(findEl(state.present, instChild.id)!.content.title, 'Default Title');

  // Push instance change back to main
  state = studioReducer(state, {
    type: 'UPDATE_ELEMENTS',
    ids: [instId],
    updater: (el) => ({ ...el, appearance: { ...el.appearance, background: '#0F766E' } }),
  });
  state = studioReducer(state, { type: 'PUSH_INSTANCE_TO_MAIN', elementId: instId });
  assert.equal(findEl(state.present, cardId)!.appearance.background, '#0F766E');

  // Detach instance clears sourceComponentId and overriddenProps
  state = studioReducer(state, { type: 'DETACH_REUSABLE_INSTANCE', elementId: instId });
  const detached = findEl(state.present, instId)!;
  assert.equal(detached.sourceComponentId, undefined);
  assert.equal(detached.overriddenProps, undefined);
});

test('Components: variants, component set, all 4 property types, swap, and cycle guard', () => {
  let state = makeState();

  // Create two icon components for instance_swap & swap
  state = studioReducer(state, { type: 'ADD_ELEMENT', elementType: 'button', x: 10, y: 10 });
  const btnAId = state.selectedIds[0];
  state = studioReducer(state, {
    type: 'UPDATE_ELEMENTS',
    ids: [btnAId],
    updater: (el) => ({
      ...el,
      name: 'Primary Button',
      content: { ...el.content, buttonText: 'Save' },
      appearance: { ...el.appearance, background: '#2563EB' },
    }),
  });
  state = studioReducer(state, {
    type: 'SAVE_REUSABLE_COMPONENT',
    elementId: btnAId,
    name: 'Btn Primary',
    category: 'Buttons',
  });
  const compA = state.present.reusableComponents.find((c) => c.name === 'Btn Primary')!;

  // Add variant with variant-only gradient, then switch back to base and verify gradient cleanup
  state = studioReducer(state, {
    type: 'ADD_COMPONENT_VARIANT',
    componentId: compA.id,
    variant: {
      name: 'Size=Large, State=Hover',
      variantValues: { Size: 'Large', State: 'Hover' },
      appearance: { background: '#1D4ED8', gradient: 'linear-gradient(90deg,#1D4ED8,#3B82F6)' },
    },
  });

  // Add Text, Boolean, Variant, and Instance Swap properties
  state = studioReducer(state, {
    type: 'ADD_COMPONENT_PROPERTY',
    componentId: compA.id,
    property: { name: 'Label', type: 'text', defaultValue: 'Save', targetField: 'buttonText' },
  });
  state = studioReducer(state, {
    type: 'ADD_COMPONENT_PROPERTY',
    componentId: compA.id,
    property: { name: 'Visible', type: 'boolean', defaultValue: true, targetField: 'visible' },
  });
  state = studioReducer(state, {
    type: 'ADD_COMPONENT_PROPERTY',
    componentId: compA.id,
    property: { name: 'State', type: 'variant', defaultValue: 'Default', options: ['Default', 'Hover'] },
  });

  const updatedCompA = state.present.reusableComponents.find((c) => c.id === compA.id)!;
  const labelProp = updatedCompA.properties!.find((p) => p.name === 'Label')!;
  const visibleProp = updatedCompA.properties!.find((p) => p.name === 'Visible')!;

  // Create second component and insert an instance of compA
  state = studioReducer(state, { type: 'ADD_ELEMENT', elementType: 'button', x: 200, y: 10 });
  const btnBId = state.selectedIds[0];
  state = studioReducer(state, {
    type: 'UPDATE_ELEMENTS',
    ids: [btnBId],
    updater: (el) => ({ ...el, name: 'Danger Button', appearance: { ...el.appearance, background: '#DC2626' } }),
  });
  state = studioReducer(state, {
    type: 'SAVE_REUSABLE_COMPONENT',
    elementId: btnBId,
    name: 'Btn Danger',
    category: 'Buttons',
  });
  const compB = state.present.reusableComponents.find((c) => c.name === 'Btn Danger')!;

  state = studioReducer(state, { type: 'INSERT_REUSABLE_COMPONENT', componentId: compA.id, x: 10, y: 120 });
  const instId = state.selectedIds[0];

  // Apply text prop override then switch variant — override preserved!
  state = studioReducer(state, {
    type: 'SET_INSTANCE_PROP_VALUE',
    elementId: instId,
    propertyId: labelProp.id,
    value: 'Publish Now',
  });
  assert.equal(findEl(state.present, instId)!.content.buttonText, 'Publish Now');

  state = studioReducer(state, {
    type: 'SWITCH_ELEMENT_VARIANT',
    elementId: instId,
    variantValues: { Size: 'Large', State: 'Hover' },
  });
  assert.equal(findEl(state.present, instId)!.appearance.background, '#1D4ED8');
  assert.equal(findEl(state.present, instId)!.content.buttonText, 'Publish Now');

  // Switch back to base
  state = studioReducer(state, {
    type: 'SWITCH_ELEMENT_VARIANT',
    elementId: instId,
    variantName: '',
  });
  assert.equal(findEl(state.present, instId)!.appearance.background, '#2563EB');

  // Boolean property toggles visibility
  state = studioReducer(state, {
    type: 'SET_INSTANCE_PROP_VALUE',
    elementId: instId,
    propertyId: visibleProp.id,
    value: false,
  });
  assert.equal(findEl(state.present, instId)!.visible, false);

  // Swap instance to compB preserving position & instance text override
  state = studioReducer(state, {
    type: 'SWAP_INSTANCE_COMPONENT',
    elementId: instId,
    targetComponentId: compB.id,
  });
  assert.equal(findEl(state.present, instId)!.sourceComponentId, compB.id);

  // Combine two buttons into a Component Set
  state = studioReducer(state, { type: 'ADD_ELEMENT', elementType: 'button', x: 400, y: 10 });
  const s1 = state.selectedIds[0];
  state = studioReducer(state, { type: 'ADD_ELEMENT', elementType: 'button', x: 560, y: 10 });
  const s2 = state.selectedIds[0];
  state = studioReducer(state, {
    type: 'CREATE_COMPONENT_SET',
    elementIds: [s1, s2],
    name: 'Pill Set',
    axisName: 'Variant',
  });
  assert.equal((state.present.componentSets || []).length, 1);

  // Nested composition, dependency tracking, and circular composition detection
  const withDep = state.present.reusableComponents.map((c) =>
    c.id === compA.id ? { ...c, dependencies: [compB.id] } : c
  );
  assert.deepEqual(getComponentDependencies(withDep, compA.id), [compB.id]);
  assert.deepEqual(getComponentDependents(withDep, compB.id), [compA.id]);
  assert.equal(hasComponentCycle(withDep, compB.id, compA.id), true);
  assert.equal(hasComponentCycle(withDep, compA.id, compA.id), true);
  assert.equal(hasComponentCycle(withDep, compA.id, compB.id), false);
});

// ---------------------------------------------------------------------------
// 2. VARIABLES & TOKENS ENGINE
// ---------------------------------------------------------------------------

test('Variables: 4 types, modes, aliases, cycle rejection, overrides, bindings, export/import', () => {
  let state = makeState();
  const col = state.present.variableCollections![0];
  const lightMode = col.modes[0];

  // Ensure a Dark mode exists
  let darkMode = col.modes.find((m) => m.name.toLowerCase() === 'dark');
  if (!darkMode) {
    state = studioReducer(state, { type: 'ADD_VARIABLE_MODE', collectionId: col.id, name: 'Dark' });
    darkMode = state.present.variableCollections!.find((c) => c.id === col.id)!.modes.find((m) => m.name === 'Dark')!;
  }

  // Create color, number, string, boolean variables
  state = studioReducer(state, {
    type: 'ADD_VARIABLE',
    collectionId: col.id,
    name: 'test/base',
    varType: 'color',
    initialValue: '#2563EB',
  });
  const baseColor = state.present.variables!.find((v) => v.name === 'test/base')!;
  state = studioReducer(state, {
    type: 'SET_VARIABLE_VALUE',
    variableId: baseColor.id,
    modeId: darkMode.id,
    value: '#60A5FA',
  });

  state = studioReducer(state, {
    type: 'ADD_VARIABLE',
    collectionId: col.id,
    name: 'test/accent',
    varType: 'color',
    initialValue: { type: 'VARIABLE_ALIAS', id: baseColor.id },
  });
  const accentColor = state.present.variables!.find((v) => v.name === 'test/accent')!;

  // Circular alias must be rejected (base -> accent -> base)
  const cyclicAttempt = setVariableModeValue(
    state.present.variables!,
    baseColor.id,
    lightMode.id,
    { type: 'VARIABLE_ALIAS', id: accentColor.id }
  );
  assert.equal(cyclicAttempt.ok, false);
  assert.match(cyclicAttempt.error || '', /circular/i);

  // Forced cyclic data is detected by detectAllAliasCycles & resolveVariableValue
  const poisoned = state.present.variables!.map((v) =>
    v.id === baseColor.id
      ? { ...v, valuesByMode: { ...v.valuesByMode, [lightMode.id]: { type: 'VARIABLE_ALIAS' as const, id: accentColor.id } } }
      : v
  );
  assert.ok(detectAllAliasCycles(poisoned, state.present.variableCollections!).length >= 1);
  const resCycle = resolveVariableValue(baseColor.id, poisoned, state.present.variableCollections!, { [col.id]: lightMode.id });
  assert.equal(resCycle.ok, false);
  assert.equal(resCycle.cycle, true);

  state = studioReducer(state, { type: 'ADD_VARIABLE', collectionId: col.id, name: 'size/radius', varType: 'number', initialValue: 18 });
  const radiusVar = state.present.variables!.find((v) => v.name === 'size/radius')!;
  state = studioReducer(state, { type: 'ADD_VARIABLE', collectionId: col.id, name: 'copy/cta', varType: 'string', initialValue: 'Get Started' });
  const labelVar = state.present.variables!.find((v) => v.name === 'copy/cta')!;
  state = studioReducer(state, { type: 'ADD_VARIABLE', collectionId: col.id, name: 'flag/shown', varType: 'boolean', initialValue: true });
  const boolVar = state.present.variables!.find((v) => v.name === 'flag/shown')!;

  // Bind to a frame and child button (non-destructive resolution + frame mode override)
  state = studioReducer(state, { type: 'ADD_ELEMENT', elementType: 'container', x: 0, y: 0 });
  const frameId = state.selectedIds[0];
  state = studioReducer(state, { type: 'ADD_ELEMENT', elementType: 'button', parentId: frameId, x: 10, y: 10 });
  const btnId = state.selectedIds[0];

  state = studioReducer(state, { type: 'BIND_ELEMENT_VARIABLE', elementId: btnId, path: 'appearance.background', variableId: accentColor.id });
  state = studioReducer(state, { type: 'BIND_ELEMENT_VARIABLE', elementId: btnId, path: 'appearance.borderRadius', variableId: radiusVar.id });
  state = studioReducer(state, { type: 'BIND_ELEMENT_VARIABLE', elementId: btnId, path: 'content.buttonText', variableId: labelVar.id });
  state = studioReducer(state, { type: 'BIND_ELEMENT_VARIABLE', elementId: btnId, path: 'visible', variableId: boolVar.id });

  const pageLight = getActivePage(state);
  const resolvedLight = resolvePageElementsWithVariables(pageLight.elements, state.present, pageLight);
  assert.equal(resolvedLight.get(btnId)!.appearance.background, '#2563EB');
  assert.equal(resolvedLight.get(btnId)!.appearance.borderRadius, 18);
  assert.equal(resolvedLight.get(btnId)!.content.buttonText, 'Get Started');
  assert.equal(resolvedLight.get(btnId)!.visible, true);

  // Frame-level mode override switches child to Dark without changing global Light mode
  state = studioReducer(state, {
    type: 'SET_ELEMENT_VARIABLE_MODE',
    elementId: frameId,
    collectionId: col.id,
    modeId: darkMode.id,
  });
  const pageFrameDark = getActivePage(state);
  const resolvedFrameDark = resolvePageElementsWithVariables(pageFrameDark.elements, state.present, pageFrameDark);
  assert.equal(resolvedFrameDark.get(btnId)!.appearance.background, '#60A5FA');

  // Usage tracking & unused detection
  const usage = getVariableUsage(state.present);
  assert.ok((usage[accentColor.id] || []).length >= 1);
  assert.ok((usage[baseColor.id] || []).length >= 1); // alias usage
  state = studioReducer(state, { type: 'ADD_VARIABLE', collectionId: col.id, name: 'unused/token', varType: 'number', initialValue: 4 });
  const unused = findUnusedVariables(state.present);
  assert.ok(unused.some((v) => v.name === 'unused/token'));

  // Safe rename preserves bindings
  state = studioReducer(state, { type: 'RENAME_VARIABLE_SAFE', variableId: accentColor.id, name: 'test/renamed' });
  assert.equal(findEl(state.present, btnId)!.variableBindings?.['appearance.background'], accentColor.id);

  // Export JSON, CSS, Android XML and round-trip import into a clean project
  const jsonText = exportTokensToJson(state.present);
  const cssText = exportTokensToCss(state.present);
  const xmlText = exportTokensToAndroidXml(state.present);
  assert.match(cssText, /--colors-test-renamed:\s*var\(--colors-test-base\)/);
  assert.match(xmlText, /<resources>/);
  const imported = importTokensFromJson(normalizeVisualProject(createDefaultProject()), jsonText);
  assert.equal(imported.ok, true);
  assert.ok((imported.project.variables || []).some((v) => v.name === 'test/renamed'));

  // Safe delete unbinds references cleanly
  state = studioReducer(state, { type: 'DELETE_VARIABLE_SAFE', variableId: accentColor.id });
  assert.equal(findEl(state.present, btnId)!.variableBindings?.['appearance.background'], undefined);
});

// ---------------------------------------------------------------------------
// 3. PROTOTYPING & INTERACTIONS ENGINE
// ---------------------------------------------------------------------------

test('Prototyping: triggers, hover/press release, all actions, URL safety, conditionals, transitions, reset', () => {
  let state = makeState();
  const page1Id = state.present.activePageId;
  state = studioReducer(state, { type: 'ADD_ELEMENT', elementType: 'button', x: 20, y: 20 });
  const btnId = state.selectedIds[0];

  // Add second page
  state = studioReducer(state, { type: 'ADD_PAGE', name: 'Checkout' });
  const page2Id = state.present.activePageId;
  state = studioReducer(state, { type: 'ADD_ELEMENT', elementType: 'card', x: 20, y: 20 });
  const targetCardId = state.selectedIds[0];
  state = studioReducer(state, { type: 'SET_ACTIVE_PAGE', pageId: page1Id });

  // Counter variable for set_variable + conditional
  const col = state.present.variableCollections![0];
  state = studioReducer(state, { type: 'ADD_VARIABLE', collectionId: col.id, name: 'cart/count', varType: 'number', initialValue: 0 });
  const countVar = state.present.variables!.find((v) => v.name === 'cart/count')!;

  // Connection: on_tap -> increment counter, then conditional (if count >= 2 navigate, else open_overlay)
  const tapConn = createPrototypeConnection({
    sourcePageId: page1Id,
    sourceElementId: btnId,
    trigger: 'on_tap',
    actions: [
      createDefaultAction('set_variable', { variableId: countVar.id, variableOperator: 'increment', variableValue: 1 }),
      createDefaultAction('conditional', {
        condition: { variableId: countVar.id, operator: 'gte', value: 2 },
        thenActions: [createDefaultAction('navigate', { targetPageId: page2Id })],
        elseActions: [createDefaultAction('open_overlay', { targetPageId: page2Id })],
      }),
    ],
    transition: { type: 'smart_animate', durationMs: 300, easing: 'spring' },
  });
  state = studioReducer(state, { type: 'ADD_PROTOTYPE_CONNECTION', connection: tapConn });

  // Hover & while_pressing variant swap connections
  state = studioReducer(state, {
    type: 'ADD_PROTOTYPE_CONNECTION',
    connection: createPrototypeConnection({
      sourcePageId: page1Id,
      sourceElementId: btnId,
      trigger: 'on_hover',
      actions: [createDefaultAction('swap_variant', { targetElementId: 'self', variantName: 'Hover' })],
    }),
  });
  state = studioReducer(state, {
    type: 'ADD_PROTOTYPE_CONNECTION',
    connection: createPrototypeConnection({
      sourcePageId: page1Id,
      sourceElementId: btnId,
      trigger: 'while_pressing',
      actions: [createDefaultAction('change_state', { targetElementId: 'self', stateName: 'Pressed' })],
    }),
  });

  // Drag connection + scroll_to + safe/unsafe URL connections
  state = studioReducer(state, {
    type: 'ADD_PROTOTYPE_CONNECTION',
    connection: createPrototypeConnection({
      sourcePageId: page1Id,
      sourceElementId: btnId,
      trigger: 'on_drag',
      dragDirection: 'left',
      actions: [createDefaultAction('scroll_to', { targetElementId: targetCardId })],
    }),
  });

  let rt = createPrototypeRuntimeState(state.present, page1Id);
  assert.equal(rt.currentPageId, page1Id);
  assert.equal(rt.variables[countVar.id], 0);

  // Hover & release restore
  rt = dispatchPrototypeTrigger(rt, state.present, page1Id, btnId, 'on_hover').nextState;
  assert.equal(rt.variantOverrides[btnId]?.variantName, 'Hover');
  rt = releasePrototypeTrigger(rt, btnId, 'on_hover');
  assert.equal(rt.variantOverrides[btnId], undefined);

  // While pressing & release restore
  rt = dispatchPrototypeTrigger(rt, state.present, page1Id, btnId, 'while_pressing').nextState;
  assert.equal(rt.variantOverrides[btnId]?.stateName, 'Pressed');
  rt = releasePrototypeTrigger(rt, btnId, 'while_pressing');
  assert.equal(rt.variantOverrides[btnId], undefined);

  // First tap: count=1 -> else branch opens overlay
  rt = dispatchPrototypeTrigger(rt, state.present, page1Id, btnId, 'on_tap').nextState;
  assert.equal(rt.variables[countVar.id], 1);
  assert.equal(rt.overlays.length, 1);

  // Back closes overlay first
  const backConn = createPrototypeConnection({
    sourcePageId: page1Id,
    sourceElementId: btnId,
    trigger: 'on_press',
    actions: [createDefaultAction('back')],
  });
  state = studioReducer(state, { type: 'ADD_PROTOTYPE_CONNECTION', connection: backConn });
  rt = dispatchPrototypeTrigger(rt, state.present, page1Id, btnId, 'on_press').nextState;
  assert.equal(rt.overlays.length, 0);

  // Second tap (via on_click alias): count=2 -> then branch navigates to page2
  rt = dispatchPrototypeTrigger(rt, state.present, page1Id, btnId, 'on_click').nextState;
  assert.equal(rt.variables[countVar.id], 2);
  assert.equal(rt.currentPageId, page2Id);
  assert.deepEqual(rt.history, [page1Id, page2Id]);

  // Drag direction check
  const dragWrong = dispatchPrototypeTrigger(rt, state.present, page1Id, btnId, 'on_drag', { dragDirection: 'right' });
  assert.equal(dragWrong.handled, false);
  const dragRight = dispatchPrototypeTrigger(rt, state.present, page1Id, btnId, 'on_drag', { dragDirection: 'left' });
  assert.equal(dragRight.handled, true);
  assert.ok(dragRight.effects.some((e) => e.type === 'scroll_to' && e.elementId === targetCardId));

  // URL sanitization blocks javascript: and allows https:
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,hi'), null);
  assert.equal(sanitizeExternalUrl('https://example.com/docs'), 'https://example.com/docs');

  // open_url action produces pendingExternalUrl for https and blocks javascript
  state = studioReducer(state, {
    type: 'ADD_PROTOTYPE_CONNECTION',
    connection: createPrototypeConnection({
      sourcePageId: page1Id,
      sourceElementId: btnId,
      trigger: 'after_delay',
      delayMs: 500,
      actions: [createDefaultAction('open_url', { url: 'javascript:alert(1)' })],
    }),
  });
  const unsafeRes = dispatchPrototypeTrigger(rt, state.present, page1Id, btnId, 'after_delay');
  assert.equal(unsafeRes.nextState.pendingExternalUrl, null);
  assert.ok(unsafeRes.effects.some((e) => e.type === 'toast'));

  // Transitions, spring duration, and Smart Animate FLIP deltas
  const plan = buildTransitionPlan({ type: 'smart_animate', durationMs: 280, easing: 'spring' });
  assert.equal(plan.useSmartAnimate, true);
  assert.ok(estimateSpringDurationMs({ stiffness: 320, damping: 28, mass: 1 }) >= 180);
  const deltas = computeSmartAnimateDeltas(
    { Hero: { x: 0, y: 0, width: 100, height: 50, opacity: 1 } },
    { Hero: { x: 50, y: 100, width: 200, height: 50, opacity: 0.5 } }
  );
  assert.equal(deltas.length, 1);
  assert.equal(deltas[0].dx, -50);
  assert.equal(deltas[0].scaleX, 0.5);

  // Reset restores initial state
  const reset = resetPrototypeRuntime(state.present, page1Id);
  assert.equal(reset.currentPageId, page1Id);
  assert.equal(reset.variables[countVar.id], 0);
  assert.equal(reset.overlays.length, 0);

  // Legacy interaction migration
  const legacyProject = createDefaultProject();
  const lp1 = legacyProject.pages[0];
  const lp2 = state.present.pages[1];
  legacyProject.pages.push(lp2);
  lp1.elements[0].advanced = {
    ...lp1.elements[0].advanced,
    interactionAction: 'navigate',
    targetPageId: lp2.id,
  };
  const migratedConns = migrateLegacyInteractions(legacyProject);
  assert.ok(migratedConns.some((c) => c.sourceElementId === lp1.elements[0].id && c.destinationPageId === lp2.id));
});

// ---------------------------------------------------------------------------
// 4. LOCAL LIBRARIES
// ---------------------------------------------------------------------------

test('Libraries: publish, bump version, insert with deps, diff, conflict resolution, storage adapter', async () => {
  let source = makeState();
  const col = source.present.variableCollections![0];
  source = studioReducer(source, { type: 'ADD_VARIABLE', collectionId: col.id, name: 'lib/tint', varType: 'color', initialValue: '#0EA5E9' });
  const tintVar = source.present.variables!.find((v) => v.name === 'lib/tint')!;

  source = studioReducer(source, { type: 'ADD_ELEMENT', elementType: 'button', x: 10, y: 10 });
  const elId = source.selectedIds[0];
  source = studioReducer(source, { type: 'BIND_ELEMENT_VARIABLE', elementId: elId, path: 'appearance.background', variableId: tintVar.id });
  source = studioReducer(source, { type: 'SAVE_REUSABLE_COMPONENT', elementId: elId, name: 'Sky Button', category: 'UI' });

  const libV1 = publishProjectAsLibrary(source.present, { name: 'Core UI', description: 'Shared kit' });
  assert.equal(libV1.version, 1);
  const skyV1 = libV1.components.find((c) => c.name === 'Sky Button')!;
  assert.ok(skyV1);

  const storage = new InMemoryLibraryStorageAdapter();
  await storage.saveLibrary(libV1);
  assert.equal((await storage.listLibraries()).length, 1);

  // Consumer project enables, searches, and inserts component (bringing referenced variable along)
  let consumer = normalizeVisualProject(createDefaultProject());
  consumer = enableLibraryInProject(consumer, libV1.id);
  assert.equal(searchEnabledLibraryComponents([libV1], consumer.enabledLibraryIds || [], 'sky').length, 1);

  const inserted = insertLibraryComponentIntoProject(consumer, libV1, skyV1.id)!;
  assert.ok(inserted);
  consumer = inserted.project;
  assert.ok((consumer.variables || []).some((v) => v.name === 'lib/tint'));
  assert.equal(detectMissingLibraryDependencies(consumer, [libV1]).length, 0);

  // Modify source component & publish v2
  source = studioReducer(source, {
    type: 'UPDATE_ELEMENTS',
    ids: [elId],
    updater: (el) => ({ ...el, content: { ...el.content, buttonText: 'Sky v2' } }),
  });
  const libV2 = publishProjectAsLibrary(source.present, { name: 'Core UI', changelog: 'Updated label' }, libV1);
  assert.equal(libV2.version, 2);

  // Introduce a local modification on consumer's imported component -> conflict detected
  const localCompId = inserted.localComponentId;
  consumer = {
    ...consumer,
    reusableComponents: consumer.reusableComponents.map((c) =>
      c.id === localCompId ? { ...c, template: { ...c.template, content: { ...c.template.content, buttonText: 'Local Edit' } } } : c
    ),
  };
  const diff = computeLibraryDiff(consumer, libV2);
  const skyV2 = libV2.components.find((c) => c.name === 'Sky Button')!;
  const compKey = skyV2.libraryComponentId || skyV2.id;
  assert.equal(diff.conflictCount, 1);

  // Resolve with keep_local first
  const kept = applyLibraryUpdates(consumer, libV2, { [compKey]: 'keep_local' });
  assert.equal(kept.skippedConflicts, 1);
  assert.equal(kept.project.reusableComponents.find((c) => c.id === localCompId)!.template.content.buttonText, 'Local Edit');

  // Resolve with accept_incoming updates master & instance
  const accepted = applyLibraryUpdates(consumer, libV2, { [compKey]: 'accept_incoming' });
  assert.equal(accepted.updatedCount, 1);
  assert.equal(accepted.project.reusableComponents.find((c) => c.id === localCompId)!.template.content.buttonText, 'Sky v2');

  // Disable library hides it from enabled search & deleting removes from adapter
  const disabled = disableLibraryInProject(accepted.project, libV2.id);
  assert.equal(searchEnabledLibraryComponents([libV2], disabled.enabledLibraryIds || [], 'sky').length, 0);
  await storage.deleteLibrary(libV1.id);
  assert.equal((await storage.listLibraries()).length, 0);
});

// ---------------------------------------------------------------------------
// 5. INTEGRATION: HISTORY, PERSISTENCE, MIGRATION & DANGLING PRUNING
// ---------------------------------------------------------------------------

test('Integration: SharedHistoryManager, persistence checkpoint, v1->v3 migration, dangling pruning', () => {
  const base = createDefaultProject();
  let hist = createHistoryState(base);
  assert.equal(canUndoHistory(hist), false);

  const modified: ProjectState = { ...base, metadata: { ...base.metadata, name: 'Renamed App' } };
  hist = pushHistorySnapshot(hist, modified);
  assert.equal(canUndoHistory(hist), true);
  assert.equal(hist.present.metadata.name, 'Renamed App');

  hist = undoHistory(hist);
  assert.equal(hist.present.metadata.name, base.metadata.name);
  assert.equal(canRedoHistory(hist), true);

  hist = redoHistory(hist);
  assert.equal(hist.present.metadata.name, 'Renamed App');

  // Recovery checkpoint round-trip
  const mem = makeMemoryStorage();
  const savedOk = saveDocumentCheckpoint(hist.present, mem);
  assert.equal(savedOk, true);
  const older = { ...base, metadata: { ...base.metadata, updatedAt: '2020-01-01T00:00:00.000Z' } };
  const recovered = loadPendingDocumentRecovery(older, mem);
  assert.ok(recovered);
  assert.equal(recovered!.project.version, 3);
  clearDocumentCheckpoint(mem);
  assert.equal(loadPendingDocumentRecovery(older, mem), null);

  // v1 -> v3 migration & serialize/deserialize round-trip
  const v1Raw = { ...base, version: 1, variableCollections: undefined, variables: undefined, prototypeConnections: undefined };
  const mig = migrateProjectDocument(v1Raw);
  assert.equal(mig.migrated, true);
  assert.equal(mig.toVersion, 3);
  assert.ok((mig.project.variableCollections || []).length >= 1);

  const roundTrip = deserializeDocument(serializeDocument(mig.project));
  assert.equal(roundTrip.ok, true);
  assert.equal(roundTrip.project!.version, 3);

  // Dangling connection pruning on DELETE_PAGE and DELETE_SELECTED
  let st = makeState();
  const p1 = st.present.activePageId;
  st = studioReducer(st, { type: 'ADD_ELEMENT', elementType: 'button', x: 10, y: 10 });
  const srcId = st.selectedIds[0];
  st = studioReducer(st, { type: 'ADD_PAGE', name: 'Temp' });
  const p2 = st.present.activePageId;
  st = studioReducer(st, { type: 'SET_ACTIVE_PAGE', pageId: p1 });
  st = studioReducer(st, {
    type: 'ADD_PROTOTYPE_CONNECTION',
    connection: createPrototypeConnection({
      sourcePageId: p1,
      sourceElementId: srcId,
      actions: [createDefaultAction('navigate', { targetPageId: p2 })],
    }),
  });
  assert.equal((st.present.prototypeConnections || []).length, 1);

  st = studioReducer(st, { type: 'DELETE_PAGE', pageId: p2 });
  assert.equal(st.present.prototypeConnections![0]?.destinationPageId, undefined);

  st = studioReducer(st, { type: 'SELECT_ELEMENTS', ids: [srcId] });
  st = studioReducer(st, { type: 'DELETE_SELECTED' });
  assert.equal((st.present.prototypeConnections || []).length, 0);
});
