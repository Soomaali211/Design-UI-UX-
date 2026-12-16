# Phase 1 — Figma Desktop-Grade Android Workspace & Defect Remediation

## Product intent

- Product: Forma Design Studio.
- Target: Android APK only.
- Experience: Figma Desktop-grade design and prototyping workspace adapted to Android touch, not a reduced mobile editor.
- Continue the current branch and existing implementation; do not restart the repository or rewrite the dashboard.
- Remove defects and inconsistent behavior inherited from the previous system. Preserve sound functionality and data paths unless a verified defect requires a focused change.

## Workspace composition

The current editor surfaces remain the implementation foundation:

- `StudioTopToolbar` — document commands, tools, zoom and panel toggles.
- `LeftNavigationPanel` — contextual navigation for Layers, Assets, Components and Pages.
- `VisualCanvasEditor` — primary canvas viewport, artboards and direct manipulation.
- `PropertiesInspector` — context-sensitive design and layout properties.
- `BottomWorkspacePanel` — pages, wireframes, prototype and contextual workspace views.
- `workspaceState.ts` — workspace presentation preferences, kept separate from document content.

Refine or replace individual surfaces only where the defect audit identifies a concrete reason. Avoid parallel implementations of the same feature.

## Target interaction model

### 1. Top command bar
- Project/document identity and document commands.
- Undo, redo and clear save status.
- Selection, drawing and editing tools.
- Zoom and viewport controls.
- Every visible command must perform a real supported action.

### 2. Left navigation
- Contextual access to Layers, Assets, Components and Pages.
- Layer hierarchy, selection synchronization, visibility, lock and reorder behavior.
- Clear active-tab and panel open/close states.

### 3. Central canvas
- Canvas receives the largest available area and is the default workspace.
- Stable document coordinate system independent of screen size and viewport zoom.
- Reliable pan, zoom, selection, multi-selection, move, resize, snapping, guides and marquee selection.
- Artboard and element geometry must not drift when panels open, orientation changes, or zoom changes.
- Touch gestures must not conflict with browser scrolling or panel interaction.

### 4. Right inspector
- Context-sensitive properties for canvas, page, one selected object, or multiple selected objects.
- Inspector values and canvas rendering remain synchronized.
- Invalid or unsupported values must be handled safely.

### 5. Bottom contextual workspace
- Pages, wireframes, prototype and future design-only panels.
- Collapsible or sheet-based presentation to maximize canvas space.
- Opening a contextual view must not corrupt document selection or canvas geometry.

## Android adaptation

- Compact screens prioritize the canvas; panels open as overlays or sheets rather than permanently squeezing the canvas.
- Floating controls and toolbars use at least 44 CSS px touch targets.
- Support portrait and landscape.
- Respect system safe areas and the on-screen keyboard.
- Provide predictable Android Back and Escape behavior.
- Do not depend on hover for any essential action.
- Panel controls must not accidentally trigger canvas gestures.
- Closing a panel must restore the previous canvas interaction state.

## Responsive behavior

- Wide (>= 1200 CSS px): docked left navigation, canvas, right inspector and optional bottom panel.
- Medium (768–1199 CSS px): collapsible/overlay side panels with canvas priority.
- Compact (< 768 CSS px): canvas-first presentation, floating tool access and sheets/drawers.
- Viewport changes must never alter saved document geometry.
- Persist stable workspace preferences; do not restore transient overlays as unexpectedly open.

## Defect-remediation sequence

### 1A — Workspace shell and viewport
- Continue the existing typed layout resolver and responsive panel integration.
- Test breakpoint edges, safe-area insets, dynamic viewport height and panel dismissal.
- Fix layout defects at their source rather than layering CSS workarounds.

### 1B — Canvas and touch interactions
- Audit pointer capture/cancel, pan/zoom, selection, move/resize, marquee and gesture boundaries.
- Ensure one gesture produces one undoable transaction.
- Verify coordinates remain stable across zoom, panels and orientation.
- Add regression tests for every corrected defect.

### 1C — Layers, pages, components and inspector
- Keep selection, z-order and layer tree synchronized.
- Ensure reorder preserves element geometry.
- Ensure page deletion/reorder/navigation cannot leave dangling references.
- Ensure reusable component insertion preserves source templates and places content without overlap.
- Ensure inspector edits update the correct selection and document state.

### 1D — Persistence, history and prototype
- Verify autosave and reload round trips.
- Ensure undo/redo does not unexpectedly change active page or selection context.
- Ensure prototype history handles back/forward, deleted pages and empty projects safely.
- Add defensive empty states rather than allowing missing records to crash the view.

### 1E — Visual consistency and Android ergonomics
- Refine typography, spacing, hierarchy, panel density and floating controls.
- Use professional English UI labels with concise Somali contextual help.
- Remove dead controls, misleading affordances, duplicated actions and stale UI states.
- Keep every interactive target usable by touch.

## Regression-test policy

For each confirmed defect, add a focused regression test and implement the smallest reliable fix. Batch related changes across the full audit rather than opening a separate pull request for each defect.

At the consolidated checkpoint, run one complete verification pass:
1. All focused regression tests and the full unit suite.
2. TypeScript typecheck and synchronized-version check.
3. Production web and Electron builds.
4. Capacitor Android sync and Android debug APK compilation.
5. Review all changed files and neighboring workflows together.

Do not treat a passing build as proof of correct touch behavior; real Android device verification remains mandatory before release.

## Safety and compatibility

- No broad repository reset or destructive cleanup.
- Do not silently delete or migrate project records.
- Keep application ID `com.formastudio.app` and existing signing identity stable.
- Audit all imports and runtime references before removing legacy modules or dependencies.
- PR #6 was explicitly approved and merged into `main` on 2026-12-16. Continue follow-up work on a new branch and submit a new pull request for review.
- Do not publish a release APK without explicit approval.

## Acceptance criteria

- The editor opens into a canvas-first workspace.
- Panels open and close predictably without corrupting canvas geometry or state.
- Core editing workflows work by touch in portrait and landscape.
- Layers, pages, components, inspector, prototype and history remain synchronized.
- Known defects from the previous system have reproducible regression tests and verified fixes.
- Typecheck, unit tests, production build, Capacitor sync and Android debug APK compilation pass.
- Real Android device testing confirms touch, keyboard, Back navigation, safe areas and persistence.
