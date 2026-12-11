# Forma Design Studio — Cross-Platform Build, Release & User Guide

**Application ID:** `com.formastudio.app`  
**Shared Architecture:** React + TypeScript + Vite + Monaco Editor + Electron (Windows `.exe`) + Capacitor (Android `.apk`)

---

## 1. Architecture Overview

| Layer | Purpose | Key Files |
| :--- | :--- | :--- |
| **Shared Application Core** | Visual Canvas, GIS Workspace, Code Importer, Monaco Editor, Persistent Storage, Update Client | `src/`, `version.json` |
| **Windows Desktop** | Isolated Chromium `BrowserWindow`, native open/save dialogs, local `esbuild` bundler IPC, `electron-updater` | `electron/main.ts`, `electron/preload.ts`, `electron-builder.yml` |
| **Android Mobile** | Capacitor Android shell, touch workspace dock, `FileProvider` package installer, SHA-256 + cert verifier | `capacitor.config.ts`, `android/app/src/main/java/com/formastudio/app/` |
| **Automation** | Centralized version sync, CI checks, dual-platform `.exe` + `.apk` GitHub Releases | `scripts/sync-versions.mjs`, `.github/workflows/` |

---

## 2. Installing End-User Builds

### Windows Desktop (`.exe`)
1. Download `FormaDesignStudio-Setup-<version>.exe` and `SHA256SUMS.txt` from the GitHub Releases page.
2. Verify checksum in PowerShell:
   ```powershell
   Get-FileHash .\FormaDesignStudio-Setup-1.0.0.exe -Algorithm SHA256
   ```
3. Run the installer. Your saved projects are stored in `%APPDATA%\Forma Design Studio\projects\` outside the installation binary folder so upgrades and uninstalls preserve your work.

### Android Mobile (`.apk`)
1. Download `FormaDesignStudio-v<version>.apk` and verify its SHA-256 hash against `SHA256SUMS.txt`.
2. Open the `.apk` on Android and allow installation from your browser or file manager if prompted (`REQUEST_INSTALL_PACKAGES`).
3. When updating in-app via **Settings → Updates**, the app downloads over HTTPS from GitHub Releases, verifies SHA-256 + matching signing certificate, and hands off to the standard Android Package Installer. Your projects live in Android app-private storage (`Directory.Data/FormaStudio/projects`).

---

## 3. Code Execution Support Boundaries

- **Windows Desktop (.exe):** Ships with `esbuild` unpacked inside the app bundle. Supports full offline execution for HTML/CSS/JS, TypeScript, React JSX/TSX, Next.js pages, and Vue templates.
- **Android (.apk):** Supports Visual UI projects, Map-First GIS apps, and browser-compatible HTML/CSS/JavaScript/SVG projects offline. Projects requiring external Node compilers (`.tsx`, `.vue`, Next.js) show an explicit build diagnostic banner advising Windows Desktop or a build host.

---

## 4. Configuring GitHub Secrets for Signed Production Releases

Add the following Repository Secrets under **GitHub → Settings → Secrets and variables → Actions** before publishing public updates:

### Android Signing (Required for seamless in-place APK upgrades)
1. Generate a persistent upload/release keystore (once):
   ```bash
   keytool -genkeypair -v -keystore forma-release.keystore -alias forma -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Base64-encode it:
   ```bash
   base64 -w 0 forma-release.keystore
   ```
3. Set GitHub Secrets:
   - `ANDROID_KEYSTORE_BASE64`: base64 contents of `forma-release.keystore`
   - `ANDROID_KEYSTORE_PASSWORD`: keystore password
   - `ANDROID_KEY_ALIAS`: `forma`
   - `ANDROID_KEY_PASSWORD`: key password

### Windows Code Signing (Optional, eliminates SmartScreen warnings)
- `CSC_LINK`: Base64-encoded `.pfx` Authenticode certificate
- `CSC_KEY_PASSWORD`: Password for the `.pfx` certificate

---

## 5. Releasing a New Version

1. Update `"version"` and increment `"androidVersionCode"` in `version.json`.
2. Run synchronization and verification locally:
   ```bash
   npm run version:sync
   npm run version:check
   npm test
   npm run lint
   npm run build
   ```
3. Commit and push an annotated matching SemVer tag:
   ```bash
   git add -A
   git commit -m "Release v1.0.1"
   git tag v1.0.1
   git push origin main --tags
   ```
4. GitHub Actions automatically builds both `FormaDesignStudio-Setup-<version>.exe` (on `windows-latest`) and `FormaDesignStudio-v<version>.apk` (on `ubuntu-latest`), verifies both files exist, computes `SHA256SUMS.txt`, and publishes a single GitHub Release.
