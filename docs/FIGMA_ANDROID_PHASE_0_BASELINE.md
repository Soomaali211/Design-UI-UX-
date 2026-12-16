# Phase 0 — Android Workspace Baseline & Defect-Removal Plan

Date: 2026-12-16
Repository: `Soomaali211/Design-UI-UX-`
Baseline branch: `main`
Baseline commit: `61cb5847c21ea5f3a469cb69c4727311b462767c`
Work branch: `refactor/figma-android-phase-0`

## Confirmed product direction

- Product: Forma Design Studio.
- Target: Android APK only.
- UX direction: Figma Desktop-grade design workspace adapted for Android touch.
- Continue from the existing implementation and the current PR; this is not a repository reset or a rewrite from zero.
- Primary engineering objective: identify, correct, and remove defects and inconsistent behavior inherited from the previous system.
- Keep working, verified functionality where it is sound; refactor or replace a component only when evidence shows it is the source of a defect or blocks the approved workspace.
- Do not perform broad destructive cleanup or delete user project data as a shortcut to fixing defects.

## Verified repository and release baseline

The default branch is `main`; the implementation branch is `refactor/figma-android-phase-0`, created from baseline commit `61cb5847c21ea5f3a469cb69c4727311b462767c`.

Existing Android identity:
- App name: `Forma Design Studio`
- Application ID: `com.formastudio.app`
- Existing release tag: `v1.0.0`
- Existing artifact: `FormaDesignStudio-v1.0.0.apk`

Do not change the application ID or replace the signing key without explicit approval. Future releases should remain installable as updates where signing and Android version rules permit.

## Architecture observed at baseline

- React 19, TypeScript, Vite 8, Capacitor Android 9, IndexedDB, and Capacitor Filesystem.
- Main editor surfaces: `StudioTopToolbar`, `LeftNavigationPanel`, `VisualCanvasEditor`, `PropertiesInspector`, and `BottomWorkspacePanel`.
- Existing capabilities include pages, layers, components, assets, design system, wireframes, responsive preview, prototype, selection, move/resize, guides, grid snapping, and undo/redo.
- Project persistence uses IndexedDB database `forma_design_studio_db`, localStorage cache/fallback, and Capacitor Filesystem paths under `FormaStudio/projects`.
- Legacy Code Studio/GIS routes and related dependencies exist and require a reference/import audit before any removal.
- The current editor uses DOM/CSS positioning and pointer interactions; any renderer replacement requires measured parity and Android WebView validation.

## Defect-removal policy

The previous system's defects must be removed, not carried into the finished workspace. Work must be evidence-led:

1. Reproduce each reported or discovered defect and record its affected component, conditions, and expected behavior.
2. Identify the actual root cause; distinguish a defect from an intentional existing feature.
3. Add a focused regression test before or alongside the fix.
4. Fix the smallest responsible layer; avoid unrelated rewrites.
5. Verify adjacent workflows so a fix does not introduce regressions.
6. Remove obsolete or faulty code only after repository-wide references and runtime paths have been checked.
7. Record unresolved issues explicitly rather than hiding them behind UI changes.

Priority defect areas:
- canvas coordinate, zoom, pan, selection, move and resize consistency;
- layer ordering, hierarchy, visibility, lock and selection synchronization;
- panel state, responsive breakpoints, safe areas, Android Back/Escape and keyboard behavior;
- page navigation, prototype history, empty states and deleted-page references;
- component insertion, reusable templates, assets and property inspector synchronization;
- undo/redo transaction boundaries and autosave/persistence consistency;
- touch target sizing, gesture conflicts, overflow and portrait/landscape behavior.

## Data and repository safeguards

- Do not reset the repository or replace the working branch.
- Do not silently delete, filter, overwrite, or migrate saved projects.
- Do not change IndexedDB schema, project IDs, application ID, signing configuration, release assets, or `main` as part of defect fixes unless a separately reviewed change proves it necessary.
- When a persistence defect requires a schema or migration change, first build copied fixtures, deterministic migration tests, and a verified backup/restore path.
- Do not remove Code/GIS/Electron-related files or dependencies until a repository-wide import, build-script, workflow, and runtime reference audit proves they are unused and the removal is scoped to the Android-only product.
- PR #6 was explicitly approved and merged into `main` on 2026-12-16. Continue remediation on a new branch and submit one consolidated PR for review. No APK publication without explicit approval.

## Quality gates

For each meaningful change:
- TypeScript typecheck;
- focused regression tests and full unit suite;
- production web build;
- Capacitor Android sync;
- Android debug APK compilation;
- review of changed files and adjacent workflows.

Before release:
- signed APK verification;
- real-device Android portrait/landscape, touch, keyboard, Back navigation, and persistence checks;
- explicit user approval.

## Current verified checkpoint — post-merge (2026-12-16)

PR #6 was explicitly approved and merged into `main`.
- Merge commit: `4c22b657bdc005eac6a0c610162fcc66a34786bc`
- PR head: `dd4a5c72aa3656e27742b373652e7d7715643e12`
- GitHub Actions run: `49898787923` — completed successfully.
- TypeScript, unit tests, web/Electron bundle: PASS.
- Capacitor Android sync and Android debug APK compilation: PASS.

The successful automated build is not a substitute for real-device Android verification. Portrait/landscape, touch gestures, keyboard, system Back, safe areas and storage round trips remain device-QA acceptance checks. No new signed Release APK has been published. Application ID `com.formastudio.app`, existing signing identity and user project data remain protected.

The consolidated defect-remediation branch is `fix/consolidated-defect-remediation`. All verified fixes and regression tests will be grouped into one review PR. Do not merge or publish a Release APK without the required approval.
