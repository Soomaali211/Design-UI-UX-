# Phase 1 — Figma Desktop-Grade Workspace Specification

## Product boundary

- Product: Forma Design Studio.
- Target: Android APK only.
- Scope: UI design and prototyping only.
- Experience: Full Figma Desktop-style editor capability adapted to Android, not a reduced mobile editor.
- Preserve existing UI design project documents and their persisted identifiers.
- Do not delete, rewrite, or auto-convert legacy records as part of workspace work.

## Current implementation baseline

The current canvas is composed from:
- `StudioTopToolbar` — tool commands, viewport controls, panel toggles.
- `LeftNavigationPanel` — tool selection, layers, components, assets and related navigation.
- `VisualCanvasEditor` — canvas viewport, artboard, object interaction and editing.
- `PropertiesInspector` — selection and design-system properties.
- `BottomWorkspacePanel` — pages, wireframes and user-flow views.
- `workspaceState.ts` — persisted panel visibility, dimensions, active tool, zoom and viewport state.

The Phase 1 work should evolve these existing components rather than replace the editor or rewrite the dashboard.

## Target desktop workspace

1. **Top command bar**
   - Project name and document menu.
   - Main editing commands: undo, redo, save status.
   - Selection and drawing tools, zoom and view controls.
   - Share/export entry points only when their existing actions are supported.
2. **Left navigation rail and contextual panel**
   - Tool rail remains quickly accessible.
   - Contextual tabs: Layers, Assets, Components, Pages.
   - Layer tree supports hierarchy, visibility, lock and reorder affordances where implemented.
3. **Central infinite canvas**
   - Receives the largest available area.
   - Keeps current element model and editing behavior.
   - Supports pan, zoom, selection, transform handles, grid and guides.
   - Artboards remain separate from the viewport coordinate system in future engine work.
4. **Right properties inspector**
   - Context-sensitive properties for canvas, page, one selected element, or multiple selected elements.
   - Existing property editing remains functional.
5. **Bottom contextual area**
   - Pages, assets/library extensions, prototype timeline or other design-only panels.
   - Can collapse to maximize canvas space.

## Android adaptation

The same editor capabilities remain available. Only panel presentation changes:
- Canvas is the default and occupies the available screen.
- Left and right panels become overlay drawers or bottom sheets on compact viewports; they must not permanently squeeze the canvas.
- Tool access uses floating or compact toolbars with touch targets of at least 44 CSS px.
- Panels open on demand and close after a deliberate selection where appropriate.
- Bottom panels become sheets with a clear drag handle and close action.
- Support portrait and landscape orientations.
- Do not rely on hover; every action must work with touch.
- Prevent accidental canvas gestures while the user interacts with panel controls.
- Respect Android safe areas and the on-screen keyboard.

## Responsive behavior rules

- Wide viewport (>= 1200 CSS px): left panel + canvas + right inspector, optional bottom dock.
- Medium viewport (768–1199 CSS px): collapsible left/right panels; canvas remains primary.
- Compact viewport (< 768 CSS px): canvas-first mode; panels open as overlays/sheets; floating tool access.
- Do not change project document geometry when the viewport changes.
- Persist panel preferences without persisting transient overlays as permanently open after a restart.
- Preserve current workspace preferences where safe; add a versioned workspace-state migration before changing stored keys or meanings.

## Implementation sequence

### 1A — Workspace shell and viewport behavior
- Introduce a small, typed viewport-layout resolver with deterministic breakpoints.
- Keep project/document state separate from transient panel presentation.
- Add compact panel presentation without changing project schema.
- Keep existing desktop layout behavior as the wide-screen fallback.
- Add unit tests for breakpoint resolution and state normalization.

### 1B — Touch interaction and panel ergonomics
- Audit pointer handlers and add touch-safe gesture boundaries.
- Add accessible labels, focus handling, Escape/backdrop close behavior and minimum target sizes.
- Verify panel resize controls have touch alternatives.
- Ensure canvas pan/zoom and object move/resize remain distinct and do not conflict with browser scrolling.

### 1C — Workspace visual refinement
- Refine command hierarchy, tool rail, contextual tabs and inspector grouping.
- Keep professional English UI labels and concise Somali contextual help.
- Avoid decorative controls that do not perform a real action.

## Safety and compatibility gates

- No changes to IndexedDB project schema, project IDs, application ID, signing configuration, or release assets in Phase 1.
- Do not remove GIS/code records or routes in this phase; product-boundary removal requires a separate import/reference audit and an explicit safe migration plan.
- Do not run migrations against a user's real project store.
- Use copied fixtures for migration and round-trip tests.
- Existing UI project documents must open and save without loss.
- Validate typecheck, unit tests, web bundle, Capacitor sync, Android debug APK, then signed release only after all checks pass.
- No release APK should be published from this phase until the user approves the release candidate.

## Phase 1 acceptance criteria

- Wide-screen editor remains functional with the existing left/canvas/right/bottom arrangement.
- Compact Android view gives the canvas the majority of the screen and opens panels as overlays/sheets.
- All existing editing actions remain available by touch.
- Panel visibility and layout preferences restore predictably.
- Project JSON before and after opening/saving remains structurally compatible.
- Automated tests pass and an Android debug APK compiles.
- A real Android device test confirms portrait, landscape, touch, keyboard, and gesture behavior.

## Phase 1C implementation notes

- The HTML viewport opts into safe-area-aware rendering with `viewport-fit=cover`.
- The shared application shell uses the dynamic viewport height (`100dvh), with a `100vh` fallback.
- The shell applies CSS environment insets on all four edges so edge-to-edge Android system bars do not cover workspace controls.
- The app root remains a flex column with a min-height-zero content region; project/canvas coordinates and stored workspace preferences are unchanged.
- Android keyboard resize behavior and real-device portrait/landscape behavior remain acceptance checks; no native soft-input flags or keyboard dependencies were changed.
