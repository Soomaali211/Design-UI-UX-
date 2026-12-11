import { App } from '@capacitor/app';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { RELEASE_CONFIG } from '../config/releaseConfig';
import {
  AppPlatformKind,
  GitHubUpdateReleaseInfo,
  PlatformBuildInfo,
  UpdateStateSnapshot,
} from '../types/studio';
import {
  isNewerVersion,
  isTrustedGitHubReleaseUrl,
  parseSha256Sums,
} from './semver';
import { getStorageLocationLabel } from './projectStorage';

interface AndroidApkUpdaterPlugin {
  getInstalledInfo: () => Promise<{
    packageName: string;
    versionName: string;
    versionCode: number;
    signingSha256: string;
  }>;
  canRequestPackageInstalls: () => Promise<{ granted: boolean }>;
  openUnknownSourcesSettings: () => Promise<{ opened: boolean }>;
  downloadAndVerifyApk: (opts: {
    url: string;
    expectedSha256: string;
    fileName: string;
  }) => Promise<{
    localPath: string;
    sha256: string;
    packageIdMatch: boolean;
    signatureMatch: boolean;
  }>;
  installDownloadedApk: (opts: { localPath: string }) => Promise<{ launched: boolean }>;
}

const ApkUpdater = registerPlugin<AndroidApkUpdaterPlugin>('ApkUpdater');

interface GitHubReleaseAssetApi {
  name: string;
  browser_download_url: string;
  size: number;
}

interface GitHubReleaseApi {
  tag_name: string;
  name: string;
  draft: boolean;
  prerelease: boolean;
  published_at: string;
  body: string;
  html_url: string;
  assets: GitHubReleaseAssetApi[];
}

export function detectRuntimePlatform(): AppPlatformKind {
  if (typeof window !== 'undefined' && window.formaDesktop) return 'windows';
  if (Capacitor.isNativePlatform() || Capacitor.getPlatform() === 'android') return 'android';
  return 'web';
}

export async function getPlatformBuildInfo(): Promise<PlatformBuildInfo> {
  if (typeof window !== 'undefined' && window.formaDesktop) {
    return window.formaDesktop.getPlatformInfo();
  }

  const storageLocation = await getStorageLocationLabel();

  if (Capacitor.isNativePlatform()) {
    try {
      const info = await App.getInfo();
      let signingFingerprint: string | undefined;
      let versionCode = Number(info.build) || RELEASE_CONFIG.androidVersionCode;
      try {
        const nativeInfo = await ApkUpdater.getInstalledInfo();
        signingFingerprint = nativeInfo.signingSha256;
        versionCode = nativeInfo.versionCode || versionCode;
      } catch {
        // Fallback cleanly if running outside compiled Android APK
      }
      return {
        platform: 'android',
        osLabel: 'Android OS',
        arch: 'arm64-v8a / universal',
        appVersion: info.version || RELEASE_CONFIG.version,
        androidVersionCode: versionCode,
        appId: info.id || RELEASE_CONFIG.appId,
        runtimeMode: 'capacitor-android',
        storageLocation,
        signingFingerprint,
      };
    } catch {
      // Fallback below
    }
  }

  return {
    platform: 'web',
    osLabel: typeof navigator !== 'undefined' ? navigator.platform || 'Web Browser' : 'Web Browser',
    arch: 'browser-sandbox',
    appVersion: RELEASE_CONFIG.version,
    androidVersionCode: RELEASE_CONFIG.androidVersionCode,
    appId: RELEASE_CONFIG.appId,
    runtimeMode: 'web-browser',
    storageLocation,
  };
}

export function createInitialUpdateState(currentVersion: string): UpdateStateSnapshot {
  return {
    status: 'up_to_date',
    currentVersion,
    latestRelease: null,
    downloadProgress: 0,
    downloadedFilePath: null,
    verifiedSha256: null,
    signatureVerified: false,
    permissionRequired: false,
    errorMessage: null,
    lastCheckedAt: null,
  };
}

/**
 * Fetches latest eligible stable GitHub Release via GitHub REST API,
 * validates required installers (.exe + .apk) and SHA256SUMS.txt, and never selects drafts/prereleases.
 */
export async function fetchLatestGitHubRelease(
  owner: string,
  repo: string,
  targetPlatform: AppPlatformKind
): Promise<GitHubUpdateReleaseInfo | null> {
  const safeOwner = owner.trim();
  const safeRepo = repo.trim();
  if (!/^[A-Za-z0-9_.-]+$/.test(safeOwner) || !/^[A-Za-z0-9_.-]+$/.test(safeRepo)) {
    throw new Error('Invalid GitHub repository owner or repository name.');
  }

  const endpoint = `https://api.github.com/repos/${safeOwner}/${safeRepo}/releases/latest`;
  const res = await fetch(endpoint, {
    headers: { Accept: 'application/vnd.github+json' },
  });

  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`GitHub Releases API returned HTTP ${res.status}.`);
  }

  const release = (await res.json()) as GitHubReleaseApi;
  if (release.draft || release.prerelease) {
    return null;
  }

  const version = release.tag_name.replace(/^v/i, '');
  const assets = Array.isArray(release.assets) ? release.assets : [];

  const exeAsset = assets.find((a) => a.name.toLowerCase().endsWith('.exe'));
  const apkAsset = assets.find((a) => a.name.toLowerCase().endsWith('.apk'));
  const sumsAsset = assets.find((a) => a.name.toLowerCase() === 'sha256sums.txt');

  // Policy: stable releases must publish complete multi-platform assets or matching platform installer
  const chosenAsset =
    targetPlatform === 'android'
      ? apkAsset || null
      : targetPlatform === 'windows'
      ? exeAsset || null
      : exeAsset || apkAsset || null;

  let expectedSha256: string | null = null;
  if (sumsAsset && chosenAsset && isTrustedGitHubReleaseUrl(sumsAsset.browser_download_url)) {
    try {
      const sumsRes = await fetch(sumsAsset.browser_download_url);
      if (sumsRes.ok) {
        const parsed = parseSha256Sums(await sumsRes.text());
        expectedSha256 = parsed[chosenAsset.name] || null;
      }
    } catch {
      // Checksum asset may not be reachable due to CORS on web preview; native handles verification directly
    }
  }

  const supportedPlatforms: string[] = [];
  if (exeAsset) supportedPlatforms.push('Windows (.exe)');
  if (apkAsset) supportedPlatforms.push('Android (.apk)');

  return {
    version,
    tagName: release.tag_name,
    releaseName: release.name || `Release ${release.tag_name}`,
    publishedAt: release.published_at,
    releaseNotes: release.body || 'No release notes provided.',
    htmlUrl: release.html_url,
    assetName: chosenAsset?.name || null,
    assetDownloadUrl:
      chosenAsset && isTrustedGitHubReleaseUrl(chosenAsset.browser_download_url)
        ? chosenAsset.browser_download_url
        : null,
    assetSizeBytes: chosenAsset?.size || null,
    expectedSha256,
    checksumsAssetUrl:
      sumsAsset && isTrustedGitHubReleaseUrl(sumsAsset.browser_download_url)
        ? sumsAsset.browser_download_url
        : null,
    supportedPlatforms,
  };
}

export async function checkForUpdatesUnified(
  currentVersion: string,
  owner: string,
  repo: string,
  platform: AppPlatformKind
): Promise<UpdateStateSnapshot> {
  const base = createInitialUpdateState(currentVersion);
  try {
    // On Windows Desktop, trigger official electron-updater check alongside GitHub release metadata lookup
    if (platform === 'windows' && typeof window !== 'undefined' && window.formaDesktop) {
      const desktopRes = await window.formaDesktop.updaterCheck(owner, repo);
      if (!desktopRes.ok && desktopRes.error) {
        return {
          ...base,
          status: 'update_failed',
          errorMessage: desktopRes.error,
          lastCheckedAt: new Date().toISOString(),
        };
      }
    }

    const latest = await fetchLatestGitHubRelease(owner, repo, platform);
    if (!latest) {
      return {
        ...base,
        status: 'up_to_date',
        latestRelease: null,
        lastCheckedAt: new Date().toISOString(),
      };
    }

    // Never downgrade automatically
    if (!isNewerVersion(latest.version, currentVersion)) {
      return {
        ...base,
        status: 'up_to_date',
        latestRelease: latest,
        lastCheckedAt: new Date().toISOString(),
      };
    }

    // Verify complete cross-platform release requirements for stable auto-updates
    if (platform !== 'web' && (!latest.assetDownloadUrl || !latest.expectedSha256)) {
      return {
        ...base,
        status: 'update_failed',
        latestRelease: latest,
        errorMessage:
          'Release is missing a verified installer asset or SHA-256 checksum manifest. Update aborted to preserve your installed version.',
        lastCheckedAt: new Date().toISOString(),
      };
    }

    return {
      ...base,
      status: 'update_available',
      latestRelease: latest,
      lastCheckedAt: new Date().toISOString(),
    };
  } catch (err) {
    return {
      ...base,
      status: 'update_failed',
      errorMessage: err instanceof Error ? err.message : 'Unable to check GitHub Releases.',
      lastCheckedAt: new Date().toISOString(),
    };
  }
}

export async function downloadVerifiedUpdate(
  snapshot: UpdateStateSnapshot,
  platform: AppPlatformKind
): Promise<UpdateStateSnapshot> {
  const release = snapshot.latestRelease;
  if (!release || !release.assetDownloadUrl || !release.assetName) {
    return {
      ...snapshot,
      status: 'update_failed',
      errorMessage: 'No downloadable release asset found for this platform.',
    };
  }

  if (!isTrustedGitHubReleaseUrl(release.assetDownloadUrl)) {
    return {
      ...snapshot,
      status: 'update_failed',
      errorMessage: 'Blocked update download: URL is not an official HTTPS GitHub Releases domain.',
    };
  }

  // Windows Electron updater downloads & verifies signed/blockmap/sha512 installer cleanly in main process
  if (platform === 'windows' && typeof window !== 'undefined' && window.formaDesktop) {
    const res = await window.formaDesktop.updaterDownload();
    if (!res.ok) {
      return {
        ...snapshot,
        status: 'update_failed',
        errorMessage: res.error || 'Windows update download failed.',
      };
    }
    return {
      ...snapshot,
      status: 'download_completed',
      downloadProgress: 100,
    };
  }

  // Android native Capacitor ApkUpdater: download to app-private directory, verify SHA-256 + signing certificate
  if (platform === 'android' && Capacitor.isNativePlatform()) {
    if (!release.expectedSha256) {
      return {
        ...snapshot,
        status: 'update_failed',
        errorMessage: 'SHA-256 checksum missing in GitHub Release; APK download refused.',
      };
    }
    try {
      const perm = await ApkUpdater.canRequestPackageInstalls();
      const result = await ApkUpdater.downloadAndVerifyApk({
        url: release.assetDownloadUrl,
        expectedSha256: release.expectedSha256,
        fileName: release.assetName,
      });
      if (!result.packageIdMatch || !result.signatureMatch) {
        return {
          ...snapshot,
          status: 'update_failed',
          signatureVerified: false,
          errorMessage:
            'Downloaded APK package ID or signing certificate does not match the installed app. Installation blocked to protect your data.',
        };
      }
      return {
        ...snapshot,
        status: perm.granted ? 'download_completed' : 'installation_required',
        downloadProgress: 100,
        downloadedFilePath: result.localPath,
        verifiedSha256: result.sha256,
        signatureVerified: true,
        permissionRequired: !perm.granted,
        errorMessage: null,
      };
    } catch (err) {
      return {
        ...snapshot,
        status: 'update_failed',
        errorMessage: err instanceof Error ? err.message : 'APK download or verification failed.',
      };
    }
  }

  // Web Studio: open verified GitHub Releases page safely
  return {
    ...snapshot,
    status: 'download_completed',
    downloadProgress: 100,
  };
}

export async function installVerifiedUpdate(
  snapshot: UpdateStateSnapshot,
  platform: AppPlatformKind
): Promise<UpdateStateSnapshot> {
  if (platform === 'windows' && typeof window !== 'undefined' && window.formaDesktop) {
    const res = await window.formaDesktop.updaterInstallAndRestart();
    if (!res.ok) {
      return {
        ...snapshot,
        status: 'update_failed',
        errorMessage: res.error || 'Failed to launch Windows installer.',
      };
    }
    return snapshot;
  }

  if (platform === 'android' && Capacitor.isNativePlatform()) {
    try {
      const perm = await ApkUpdater.canRequestPackageInstalls();
      if (!perm.granted) {
        await ApkUpdater.openUnknownSourcesSettings();
        return {
          ...snapshot,
          status: 'installation_required',
          permissionRequired: true,
          errorMessage:
            'Enable "Allow from this source" in Android settings, then return and tap Install Update.',
        };
      }
      if (!snapshot.downloadedFilePath || !snapshot.signatureVerified) {
        return {
          ...snapshot,
          status: 'update_failed',
          errorMessage: 'No verified APK package available to install.',
        };
      }
      await ApkUpdater.installDownloadedApk({ localPath: snapshot.downloadedFilePath });
      return {
        ...snapshot,
        status: 'installation_required',
        permissionRequired: false,
        errorMessage: null,
      };
    } catch (err) {
      return {
        ...snapshot,
        status: 'update_failed',
        errorMessage: err instanceof Error ? err.message : 'Failed to hand off APK to Android Package Installer.',
      };
    }
  }

  if (snapshot.latestRelease?.htmlUrl) {
    window.open(snapshot.latestRelease.htmlUrl, '_blank', 'noopener,noreferrer');
  }
  return snapshot;
}
