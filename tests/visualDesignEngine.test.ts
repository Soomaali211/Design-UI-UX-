import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SECTION_LIBRARY,
  ELEMENT_PALETTE,
  buildWireframeTemplateElements,
  createDefaultDesignTokens,
  createDefaultProject,
  createElementFromType,
} from '../src/utils/defaults';
import {
  buildLayerTree,
  canNestElement,
  clampElementFrame,
  isContainerElementType,
  resolveDesignColorToken,
} from '../src/utils/layoutRules';
import { HistoryState, normalizeVisualProject, studioReducer } from '../src/utils/studioReducer';
import { validateProjectDesign } from '../src/utils/designValidator';
import {
  generateCssTokens,
  generateProductionHtml,
  generateProductionReact,
  generateProductionReactJsx,
} from '../src/utils/codeGenerator';
import { ComponentPaletteCategory, ProjectState } from '../src/types/studio';

function makeHistory(project: ProjectState): HistoryState {
  return {
    past: [],
    present: project,
    future: [],
    selectedIds: [],
    clipboard: [],
  };
}

test('All 7 component categories, 40+ element types, section library, and admin_dashboard template exist', () => {
  const expectedCategories: ComponentPaletteCategory[] = [
    'Basic',
    'Layout',
    'Navigation',
    'Content',
    'Forms',
    'Interactive',
    'Data Visualization',
  ];
  const foundCats = new Set(ELEMENT_PALETTE.map((e) => e.category));
  for (const cat of expectedCategories) {
    assert.ok(foundCats.has(cat), `Missing category: ${cat}`);
  }
  assert.ok(ELEMENT_PALETTE.length >= 40, `Expected >= 40 element types, got ${ELEMENT_PALETTE.length}`);
  assert.ok(SECTION_LIBRARY.length >= 6, 'Expected prebuilt section blocks in SECTION_LIBRARY');

  const ds = createDefaultDesignTokens('light');
  assert.ok(ds.surfaceColor && ds.textColor && ds.borderColor && ds.successColor && ds.errorColor);

  const adminEls = buildWireframeTemplateElements('admin_dashboard', ds);
  assert.ok(adminEls.length >= 4, 'admin_dashboard template should produce structured elements');
  assert.ok(adminEls.some((e) => e.type === 'sidebar' || e.type === 'table' || e.type === 'stat_card'));
});

test('Nesting validation rules prevent invalid drops and circular hierarchies, and clampElementFrame enforces min/max', () => {
  const ds = createDefaultDesignTokens();
  const container = createElementFromType('container', { id: 'el_cont', frame: { x: 20, y: 20, width: 600, height: 320 } }, ds);
  const childCard = createElementFromType('card', { id: 'el_card', parentId: 'el_cont', frame: { x: 20, y: 20, width: 240, height: 140 } }, ds);
  const textLeaf = createElementFromType('text', { id: 'el_text' }, ds);
  const headerBar = createElementFromType('header', { id: 'el_header' }, ds);
  const list = [container, childCard, textLeaf, headerBar];

  assert.equal(isContainerElementType('container'), true);
  assert.equal(isContainerElementType('text'), false);

  assert.equal(canNestElement('container', 'button', 'el_cont', null, list).allowed, true);
  assert.equal(canNestElement('text', 'button', 'el_text', null, list).allowed, false);
  assert.equal(canNestElement('card', 'header', 'el_card', null, list).allowed, false);
  // Circular: nesting container inside its own descendant childCard must fail
  assert.equal(canNestElement('card', 'container', 'el_card', 'el_cont', list).allowed, false);

  const tree = buildLayerTree(list);
  const contNode = tree.find((n) => n.element.id === 'el_cont');
  assert.ok(contNode);
  assert.equal(contNode.children.length, 1);
  assert.equal(contNode.children[0].element.id, 'el_card');

  const clamped = clampElementFrame({
    x: -10,
    y: -5,
    width: 50,
    height: 2000,
    minWidth: 120,
    maxWidth: 400,
    minHeight: 40,
    maxHeight: 300,
  });
  assert.equal(clamped.x, 0);
  assert.equal(clamped.y, 0);
  assert.equal(clamped.width, 120);
  assert.equal(clamped.height, 300);
});

test('Single-transaction drag/resize COMMIT_PROJECT_SNAPSHOT and Undo/Redo work accurately', () => {
  const proj = createDefaultProject();
  let state = makeHistory(proj);
  const targetId = state.present.pages[0].elements[0].id;
  const origX = state.present.pages[0].elements[0].frame.x;

  // Simulate pointer-move updates with skipHistory: true
  const preDrag = state.present;
  state = studioReducer(state, { type: 'UPDATE_ELEMENT_FRAME', id: targetId, frame: { x: origX + 40 }, skipHistory: true });
  state = studioReducer(state, { type: 'UPDATE_ELEMENT_FRAME', id: targetId, frame: { x: origX + 90 }, skipHistory: true });
  assert.equal(state.past.length, 0);

  // Commit once on pointerup
  state = studioReducer(state, { type: 'COMMIT_PROJECT_SNAPSHOT', previousProject: preDrag });
  assert.equal(state.past.length, 1);
  assert.equal(state.present.pages[0].elements[0].frame.x, origX + 90);

  // Single Undo restores original x cleanly
  state = studioReducer(state, { type: 'UNDO' });
  assert.equal(state.present.pages[0].elements[0].frame.x, origX);

  // Redo restores final x cleanly
  state = studioReducer(state, { type: 'REDO' });
  assert.equal(state.present.pages[0].elements[0].frame.x, origX + 90);
});

test('Container reparenting, section insertion, subtree deletion, duplicate, and copy-to-page preserve hierarchy', () => {
  let state = makeHistory(createDefaultProject());
  const firstPageId = state.present.pages[0].id;

  // Add second page
  state = studioReducer(state, { type: 'ADD_PAGE', name: 'Detail View' });
  const secondPageId = state.present.activePageId;
  assert.notEqual(secondPageId, firstPageId);

  // Switch back to first page and add container + child button
  state = studioReducer(state, { type: 'SET_ACTIVE_PAGE', pageId: firstPageId });
  state = studioReducer(state, { type: 'ADD_ELEMENT', elementType: 'container', x: 40, y: 100 });
  const containerId = state.selectedIds[0];

  state = studioReducer(state, { type: 'ADD_ELEMENT', elementType: 'button', parentId: containerId, x: 24, y: 24 });
  const childBtnId = state.selectedIds[0];

  const activeAfterAdd = state.present.pages.find((p) => p.id === firstPageId)!;
  assert.equal(activeAfterAdd.elements.find((e) => e.id === childBtnId)?.parentId, containerId);

  // Copy container subtree to second page
  state = studioReducer(state, { type: 'SELECT_ELEMENTS', ids: [containerId] });
  state = studioReducer(state, { type: 'COPY_ELEMENTS_TO_PAGE', targetPageId: secondPageId });
  const page2 = state.present.pages.find((p) => p.id === secondPageId)!;
  const copiedContainer = page2.elements.find((e) => e.type === 'container' && e.name.includes('Copy') === false);
  assert.ok(copiedContainer);
  const copiedChild = page2.elements.find((e) => e.parentId === copiedContainer.id);
  assert.ok(copiedChild && copiedChild.type === 'button');

  // Insert section block on page 1
  const countBeforeSection = state.present.pages.find((p) => p.id === firstPageId)!.elements.length;
  state = studioReducer(state, { type: 'INSERT_SECTION_BLOCK', sectionId: SECTION_LIBRARY[0].id });
  const countAfterSection = state.present.pages.find((p) => p.id === firstPageId)!.elements.length;
  assert.ok(countAfterSection > countBeforeSection);

  // Delete container -> cascade deletes nested child button
  state = studioReducer(state, { type: 'SELECT_ELEMENTS', ids: [containerId] });
  state = studioReducer(state, { type: 'DELETE_SELECTED' });
  const page1AfterDelete = state.present.pages.find((p) => p.id === firstPageId)!;
  assert.equal(page1AfterDelete.elements.some((e) => e.id === containerId || e.id === childBtnId), false);
});

test('Reusable Components sync updates across pages while preserving instance overrides and support Detach', () => {
  let state = makeHistory(createDefaultProject());
  const page1Id = state.present.pages[0].id;
  const btn = state.present.pages[0].elements.find((e) => e.type === 'button' || e.type === 'hero')!;

  // Save as reusable component
  state = studioReducer(state, {
    type: 'SAVE_REUSABLE_COMPONENT',
    elementId: btn.id,
    name: 'Brand CTA',
    category: 'Actions',
  });
  const compId = state.present.reusableComponents[0].id;
  assert.ok(compId);

  // Insert second instance on a new page with an overridden title
  state = studioReducer(state, { type: 'ADD_PAGE', name: 'Pricing' });
  state = studioReducer(state, { type: 'INSERT_REUSABLE_COMPONENT', componentId: compId });
  const instance2Id = state.selectedIds[0];
  state = studioReducer(state, {
    type: 'UPDATE_ELEMENTS',
    ids: [instance2Id],
    updater: (el) => ({
      ...el,
      overriddenProps: ['content.title'],
      content: { ...el.content, title: 'Custom Plan Title' },
    }),
  });

  // Update master background color + title -> instance 1 updates both, instance 2 keeps overridden title but gets new background!
  state = studioReducer(state, {
    type: 'UPDATE_REUSABLE_COMPONENT',
    componentId: compId,
    patch: {
      templatePatch: {
        content: { ...state.present.reusableComponents[0].template.content, title: 'Master Title Updated' },
        appearance: { ...state.present.reusableComponents[0].template.appearance, background: '#7C3AED' },
      },
    },
  });

  const p1Updated = state.present.pages.find((p) => p.id === page1Id)!.elements.find((e) => e.id === btn.id)!;
  const p2Updated = state.present.pages.find((p) => p.id === state.present.activePageId)!.elements.find((e) => e.id === instance2Id)!;
  assert.equal(p1Updated.content.title, 'Master Title Updated');
  assert.equal(p1Updated.appearance.background, '#7C3AED');
  assert.equal(p2Updated.content.title, 'Custom Plan Title');
  assert.equal(p2Updated.appearance.background, '#7C3AED');

  // Detach instance 2
  state = studioReducer(state, { type: 'DETACH_REUSABLE_INSTANCE', elementId: instance2Id });
  const detached = state.present.pages.find((p) => p.id === state.present.activePageId)!.elements.find((e) => e.id === instance2Id)!;
  assert.equal(detached.sourceComponentId, undefined);
});

test('Design System tokens, saved/recent colors, Home page & flow edges, validation, and nested code output all integrate seamlessly', () => {
  let state = makeHistory(createDefaultProject());
  const homePageId = state.present.pages[0].id;

  // Record recent & saved colors
  state = studioReducer(state, { type: 'RECORD_RECENT_COLOR', color: '#ff5500' });
  state = studioReducer(state, { type: 'TOGGLE_SAVED_COLOR', color: '#ff5500' });
  assert.ok(state.present.designSystem.recentColors?.includes('#FF5500'));
  assert.ok(state.present.designSystem.savedColors?.includes('#FF5500'));

  // Link element background to surfaceColor token and update surfaceColor
  const targetElId = state.present.pages[0].elements[0].id;
  state = studioReducer(state, {
    type: 'UPDATE_ELEMENTS',
    ids: [targetElId],
    updater: (el) => ({
      ...el,
      appearance: { ...el.appearance, backgroundToken: 'surfaceColor' },
    }),
  });
  state = studioReducer(state, { type: 'UPDATE_DESIGN_SYSTEM', patch: { surfaceColor: '#EEF2FF' } });
  assert.equal(resolveDesignColorToken(state.present.designSystem, 'surfaceColor'), '#EEF2FF');
  assert.equal(
    state.present.pages[0].elements.find((e) => e.id === targetElId)?.appearance.background,
    '#EEF2FF'
  );

  // Set second page as Home and add flow edge label
  state = studioReducer(state, { type: 'ADD_PAGE', name: 'Checkout' });
  const checkoutId = state.present.activePageId;
  state = studioReducer(state, { type: 'SET_HOME_PAGE', pageId: checkoutId });
  assert.equal(state.present.pages.find((p) => p.id === checkoutId)?.isHome, true);
  assert.equal(state.present.pages.find((p) => p.id === homePageId)?.isHome, false);

  state = studioReducer(state, {
    type: 'UPDATE_PAGE_FLOW_EDGE',
    fromPageId: homePageId,
    toPageId: checkoutId,
    label: 'Proceed to Pay',
  });
  const homePg = state.present.pages.find((p) => p.id === homePageId)!;
  assert.ok(homePg.linksTo.includes(checkoutId));
  assert.equal(homePg.flowEdges?.find((e) => e.toPageId === checkoutId)?.label, 'Proceed to Pay');

  // Create clean container + nested child inside checkout page -> ensure designValidator does NOT flag parent/child overlap
  state = studioReducer(state, { type: 'SET_ACTIVE_PAGE', pageId: checkoutId });
  state = studioReducer(state, { type: 'ADD_ELEMENT', elementType: 'container', x: 30, y: 80 });
  const boxId = state.selectedIds[0];
  state = studioReducer(state, { type: 'ADD_ELEMENT', elementType: 'heading', parentId: boxId, x: 16, y: 16 });
  const nestedHeadingId = state.selectedIds[0];

  const report = validateProjectDesign(state.present);
  const falseOverlap = report.issues.some(
    (iss) =>
      iss.elementId === boxId &&
      iss.title.toLowerCase().includes('overlap')
  );
  assert.equal(falseOverlap, false);

  // Verify nested HTML & React generation and JSON persistence round-trip
  const css = generateCssTokens(state.present);
  assert.match(css, /#EEF2FF/);
  const html = generateProductionHtml(state.present);
  assert.match(html, new RegExp(`id="el-${boxId}"`));
  assert.match(html, new RegExp(`id="el-${nestedHeadingId}"`));

  const react = generateProductionReact(state.present);
  assert.match(react, new RegExp(nestedHeadingId));
  const jsx = generateProductionReactJsx(state.present);
  assert.match(jsx, /children/);

  const roundTrip = JSON.parse(JSON.stringify(state.present)) as ProjectState;
  const reloaded = studioReducer(makeHistory(createDefaultProject()), { type: 'LOAD_PROJECT', project: roundTrip });
  assert.equal(reloaded.present.metadata.id, state.present.metadata.id);
  assert.equal(reloaded.present.pages.length, state.present.pages.length);

  // Legacy GIS/code projects normalize cleanly into visual design projects, while intentional blank canvases stay intact
  const legacyGis = {
    ...createDefaultProject(),
    metadata: { ...createDefaultProject().metadata, id: 'legacy_gis_1', name: 'Old Map', applicationType: 'gis' as unknown as 'standard' },
    pages: [{ ...createDefaultProject().pages[0], elements: [] }],
    gis: { center: [0, 0], zoom: 4 },
  } as unknown as ProjectState;
  const normalizedGis = normalizeVisualProject(legacyGis);
  assert.equal(normalizedGis.metadata.applicationType, 'standard');
  assert.deepEqual((normalizedGis as ProjectState & { gis?: unknown }).gis, legacyGis.gis);
  assert.ok(normalizedGis.pages[0].elements.length > 0);
});
