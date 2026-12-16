# Phase 0 — Figma Desktop-Grade Android Baseline

Date: 2026-12-16
Repository: `Soomaali211/Design-UI-UX-`
Baseline branch: `main`
Baseline commit: `61cb5847c21ea5f3a469cb69c4727311b462767c`
Work branch: `refactor/figma-android-phase-0`

## Approved product direction

- Product: Forma Design Studio
- Scope: UI design only
- Target: Android APK only
- UX direction: Full Figma Desktop-style editor capabilities adapted to Android
- Data migration: preserve UI design projects only
- Safety rule: do not delete or overwrite existing repository content, project data, signing configuration, or releases during Phase 0.

## Baseline verification

The GitHub repository is public and writable by the connected account. The default branch is `main`. The baseline commit is `61cb5847c21ea5f3a469cb69c4727311b462767c`.

The latest observed CI run for this commit completed successfully. Its workflow verifies dependency installation, synchronized versions, TypeScript, automated tests, Vite build, Electron bundle, and Android debug Gradle compilation.

The latest observed release workflow for this commit completed successfully. It validated version metadata, ran lint and tests, built Windows and Android artifacts, validated the persistent Android keystore secrets, assembled the Android release APK, verified its APK signature, and published release `v1.0.0`.

Existing release:
- Tag: `v1.0.0`
- Android artifact: `FormaDesignStudio-v1.0.0.apk`
- Android application ID: `com.formastudio.app`
- Android version code: `1`
- Capacitor app name: `Forma Design Studio`

Do not change the application ID or replace the signing key. Future APKs must remain eligible as in-place updates to the installed app.

## Current architecture observations

- React 19, TypeScript, Vite 8, Capacitor Android 9, IndexedDB, and Capacitor Filesystem are present.
- The current editor uses DOM/CSS positioning and pointer interactions in `VisualCanvasEditor.tsx` and renders design elements through `CanvasElementRenderer.tsx`.
- Existing workspace functionality includes pages, layers, components, assets, design system, wireframe, responsive preview, prototype, selection, move/resize, guides, grid snapping, and undo/redo.
- `ProjectState` already has a design-oriented document shape: metadata, designSystem, pages, activePageId, reusableComponents, and approval. It also has optional GIS and code project fields.
- Project persistence uses IndexedDB database `forma_design_studio_db`, localStorage fallback/cache, and Capacitor Filesystem paths under `FormaStudio/projects`.
- `App.tsx` still routes to Code Studio and GIS Studio.
- `package.json` still includes Electron, Express, Monaco, Leaflet, and code-runtime related dependencies/scripts.
- `version.json` still describes a cross-platform product including GIS and live code workspace.
- Current automated tests are concentrated in `tests/crossPlatform.test.ts`; they cover version/release checks, Electron security, and code bundling, but do not yet establish adequate coverage for vector editing, layout constraints, document migration, or Android touch gestures.
- The current release workflow builds both Windows and Android. The approved target is Android APK only.

## Phase 0 scope and safeguards

Phase 0 is an audit and planning phase. No application source files, dependencies, project records, release assets, secrets, signing files, or `main` branch content are to be deleted or modified.

A dedicated work branch has been created from the exact baseline commit:
`refactor/figma-android-phase-0`

Phase 0 additions on this branch are limited to baseline documentation, a pure read-only project classifier, and unit tests. No application routing, persistence, or project data has been changed.

## UI-project migration policy

The target application will preserve UI design projects, including their:
- project metadata and names;
- pages and page hierarchy;
- canvas elements, geometry and z-order;
- reusable components;
- design-system values;
- responsive overrides and page settings;
- comments and approval metadata where supported.

Projects identified as GIS-only or code-only are outside the target product scope. However, they must not be silently deleted during migration. Before any filtering or removal is implemented:
1. classify records using explicit project metadata and payload structure;
2. create a complete, restorable backup/export of the original project store;
3. provide a migration report with counts of UI, GIS, code, mixed, and unclassified projects;
4. preserve mixed projects' UI design portions where safely separable;
5. quarantine or leave unsupported records untouched until the owner explicitly confirms the migration result;
6. test migration on copied fixtures before running it against user data.

The current optional fields `gis` and `codeProject` are not sufficient on their own to safely classify every legacy record. Classification must also inspect `metadata.applicationType` and validate the presence and integrity of UI pages. A pure read-only classifier now exists at `src/utils/projectClassification.ts`, with focused tests at `tests/projectClassification.test.ts`. It distinguishes pure UI, GIS, code, mixed, and unclassified records. Mixed records containing UI data are flagged for manual migration review; they are not considered pure UI projects and are never modified by the classifier.

## Proposed repository change plan

### Workstream A — Android-only product boundary
- Keep React/Vite/TypeScript and Capacitor Android as the product runtime.
- Remove Code Studio and GIS Studio from the user-facing application flow only after the UI-only route is verified.
- Remove Electron, Windows packaging, server runtime, GIS, and code-editor dependencies only after a repository-wide import/reference audit proves they are unused by the retained UI design product.
- Convert CI and release workflows to Android-focused checks and signed APK publishing.
- Preserve `com.formastudio.app`, the existing signing key, version synchronization, and GitHub release history.

### Workstream B — Figma-style editor shell
- Rework the workspace into a desktop-grade editor model: top command bar, left navigation/tools, central infinite canvas, right properties inspector, and contextual panels.
- On Android, adapt the desktop editor through responsive/collapsible panels, floating controls, sheets, touch-friendly targets, and portrait/landscape layouts.
- Keep the canvas central and maximize its available area.

### Workstream C — Design engine
- Introduce a renderer/engine abstraction before replacing the current DOM renderer.
- Evaluate a canvas/vector renderer (Konva as an initial candidate) against SVG/DOM text-editing needs and Android WebView performance.
- Separate document model, renderer, viewport, selection, transforms, snapping, layout, text editing, assets, and history.
- Implement geometry and rendering parity before migrating all existing tools.

### Workstream D — Document and persistence safety
- Version the document schema and add deterministic migrations.
- Preserve current IndexedDB and Capacitor storage compatibility during transition.
- Store large assets separately as blobs with stable references.
- Add autosave status, crash recovery, import/export validation, and backup/restore.
- Replace full-document history snapshots with command/transaction history only after parity tests.

### Workstream E — Quality gates
Each phase must pass:
- TypeScript typecheck;
- unit tests;
- Vite production build;
- Capacitor Android sync;
- Android debug APK build;
- migration tests against copied legacy fixtures;
- manual Android touch tests on real devices;
- signed release APK verification before publication.

## Phase exit criteria

Phase 0 is complete when the baseline commit, latest successful CI/release evidence, current architecture, data classification rules, protected Android identity/signing constraints, and non-destructive implementation branch are documented.

The classifier foundation is implemented on the work branch but has not yet been executed in CI. No migration, filtering, deletion, or persistence change has been run. Before Phase 1 workspace implementation, obtain representative UI project fixtures and agree the desktop-style editor shell specification. Before any migration execution, export and verify a complete backup of the original store.
