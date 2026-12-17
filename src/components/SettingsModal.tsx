import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SomaliHelpText } from './SomaliHelpText';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  HardDrive,
  Info,
  Loader2,
  Pencil,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { RELEASE_CONFIG } from '../config/releaseConfig';
import {
  AppSettingsConfig,
  PlatformBuildInfo,
  ProjectState,
  SavedProjectSummary,
  UpdateStateSnapshot,
} from '../types/studio';
import {
  createMigrationBackupBundle,
  exportMigrationBackupZip,
  MigrationAuditReport,
  verifyMigrationBackupBundle,
} from '../utils/projectMigration';
import {
  exportAllProjectsBackupZip,
  exportCrossPlatformProjectZip,
  importCrossPlatformProjectFile,
  listQuarantinedRecords,
  listRawStoredRecords,
  loadProjectPersistent,
  migrateStoredUiProjectsSafe,
  restoreFromLocalMigrationBackup,
  runStorageMigrationAudit,
  saveLocalMigrationBackup,
  triggerFileDownload,
} from '../utils/projectStorage';
import {
  checkForUpdatesUnified,
  createInitialUpdateState,
  detectRuntimePlatform,
  downloadVerifiedUpdate,
  getPlatformBuildInfo,
  installVerifiedUpdate,
} from '../utils/updateManager';

export type SettingsModalTab = 'application' | 'updates' | 'storage' | 'about';

interface Props {
  open: boolean;
  initialTab?: SettingsModalTab;
  activeProjectId: string;
  savedProjects: SavedProjectSummary[];
  settings: AppSettingsConfig;
  updateState: UpdateStateSnapshot;
  onUpdateSettings: (next: AppSettingsConfig) => void;
  onUpdateStateChange: (next: UpdateStateSnapshot) => void;
  onOpenProject: (id: string) => void;
  onRenameProject: (id: string, nextName: string) => Promise<void>;
  onDuplicateProject: (id: string) => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
  onImportProjectState: (loaded: ProjectState) => Promise<void>;
  onRefreshProjects?: () => Promise<void>;
  onClose: () => void;
}

interface MigrationPanelState {
  audit: MigrationAuditReport | null;
  hasBackup: boolean;
  lastBackupAt: string | null;
  quarantinedCount: number;
  scanning: boolean;
}

const STATUS_BADGE_MAP: Record<
  UpdateStateSnapshot['status'],
  { label: string; className: string }
> = {
  up_to_date: {
    label: 'Up to Date',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  checking: {
    label: 'Checking Releases...',
    className: 'bg-blue-50 text-blue-800 border-blue-200',
  },
  update_available: {
    label: 'Update Available',
    className: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  downloading: {
    label: 'Downloading',
    className: 'bg-blue-50 text-blue-800 border-blue-200',
  },
  download_completed: {
    label: 'Download Completed',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  installation_required: {
    label: 'Installation Required',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  update_failed: {
    label: 'Update Failed',
    className: 'bg-rose-50 text-rose-800 border-rose-200',
  },
};

function formatBytes(bytes: number | null): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const SettingsModal: React.FC<Props> = ({
  open,
  initialTab = 'application',
  activeProjectId,
  savedProjects,
  settings,
  updateState,
  onUpdateSettings,
  onUpdateStateChange,
  onOpenProject,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
  onImportProjectState,
  onRefreshProjects,
  onClose,
}) => {
  const [tab, setTab] = useState<SettingsModalTab>(initialTab);
  const [buildInfo, setBuildInfo] = useState<PlatformBuildInfo | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [confirmDeleteProject, setConfirmDeleteProject] = useState<SavedProjectSummary | null>(null);
  const [confirmRestoreBackup, setConfirmRestoreBackup] = useState(false);
  const [storageBusyMsg, setStorageBusyMsg] = useState<string | null>(null);
  const [storageInfoMsg, setStorageInfoMsg] = useState<string | null>(null);
  const [storageErr, setStorageErr] = useState<string | null>(null);
  const [migrationState, setMigrationState] = useState<MigrationPanelState>({
    audit: null,
    hasBackup: false,
    lastBackupAt: null,
    quarantinedCount: 0,
    scanning: false,
  });
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const platform = detectRuntimePlatform();

  const refreshMigrationPanel = useCallback(async () => {
    setMigrationState((prev) => ({ ...prev, scanning: true }));
    try {
      const [scan, quarantined] = await Promise.all([
        runStorageMigrationAudit(),
        listQuarantinedRecords(),
      ]);
      setMigrationState({
        audit: scan.audit,
        hasBackup: scan.hasBackup,
        lastBackupAt: scan.lastBackupAt,
        quarantinedCount: quarantined.length,
        scanning: false,
      });
    } catch {
      setMigrationState((prev) => ({ ...prev, scanning: false }));
    }
  }, []);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setConfirmRestoreBackup(false);
      void getPlatformBuildInfo().then(setBuildInfo);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (open && tab === 'storage') {
      void refreshMigrationPanel();
    }
  }, [open, tab, refreshMigrationPanel]);

  if (!open) return null;

  const badge = STATUS_BADGE_MAP[updateState.status] || STATUS_BADGE_MAP.up_to_date;
  const repoUrl = `https://github.com/${settings.githubOwner}/${settings.githubRepo}`;
  const releasesUrl = `${repoUrl}/releases`;
  const nonUiEntries = (migrationState.audit?.entries || []).filter((e) => e.kind !== 'ui');
  const needsReviewCount = migrationState.audit?.needsReviewCount ?? 0;

  const handleCheckUpdates = async () => {
    onUpdateStateChange({
      ...updateState,
      status: 'checking',
      errorMessage: null,
    });
    const currentVer = buildInfo?.appVersion || RELEASE_CONFIG.version;
    const next = await checkForUpdatesUnified(
      currentVer,
      settings.githubOwner,
      settings.githubRepo,
      platform
    );
    onUpdateStateChange(next);
  };

  const handleDownloadUpdate = async () => {
    onUpdateStateChange({
      ...updateState,
      status: 'downloading',
      downloadProgress: 25,
      errorMessage: null,
    });
    const next = await downloadVerifiedUpdate(updateState, platform);
    onUpdateStateChange(next);
  };

  const handleInstallUpdate = async () => {
    const next = await installVerifiedUpdate(updateState, platform);
    onUpdateStateChange(next);
  };

  const handleExportProjectZip = async (id: string) => {
    setStorageErr(null);
    setStorageInfoMsg(null);
    setStorageBusyMsg('Exporting project bundle...');
    try {
      const full = await loadProjectPersistent(id);
      if (!full) throw new Error('Project data could not be loaded.');
      const res = await exportCrossPlatformProjectZip(full);
      triggerFileDownload(res.blob, res.filename, res.base64);
    } catch (err) {
      setStorageErr(err instanceof Error ? err.message : 'Project export failed.');
    } finally {
      setStorageBusyMsg(null);
    }
  };

  const handleBackupAll = async () => {
    setStorageErr(null);
    setStorageInfoMsg(null);
    setStorageBusyMsg('Packaging all saved projects...');
    try {
      const res = await exportAllProjectsBackupZip();
      triggerFileDownload(res.blob, res.filename, res.base64);
      setStorageInfoMsg(`Exported ${res.count} project(s) to ${res.filename}.`);
    } catch (err) {
      setStorageErr(err instanceof Error ? err.message : 'Full backup export failed.');
    } finally {
      setStorageBusyMsg(null);
    }
  };

  const handleCreateBaselineBackup = async () => {
    setStorageErr(null);
    setStorageInfoMsg(null);
    setStorageBusyMsg('Creating and verifying baseline backup...');
    try {
      const rawRecords = await listRawStoredRecords();
      const bundle = await createMigrationBackupBundle(
        rawRecords,
        buildInfo?.appVersion || RELEASE_CONFIG.version
      );
      const valid = await verifyMigrationBackupBundle(bundle);
      if (!valid) {
        throw new Error('Backup checksum verification failed.');
      }
      await saveLocalMigrationBackup(bundle);
      const archive = await exportMigrationBackupZip(bundle);
      triggerFileDownload(archive.blob, archive.filename, archive.base64);
      setStorageInfoMsg(
        `Verified baseline backup saved locally and downloaded (${bundle.recordCount} raw record(s)).`
      );
      await refreshMigrationPanel();
    } catch (err) {
      setStorageErr(err instanceof Error ? err.message : 'Baseline backup failed.');
    } finally {
      setStorageBusyMsg(null);
    }
  };

  const handleMigrateVerifiedUi = async () => {
    setStorageErr(null);
    setStorageInfoMsg(null);
    setStorageBusyMsg('Backing up and safely migrating UI projects...');
    try {
      const result = await migrateStoredUiProjectsSafe();
      setStorageInfoMsg(
        `Migration complete: ${result.migrated} mixed project(s) migrated, ${result.quarantined} original record(s) preserved in quarantine, ${result.unchangedUi} UI project(s) unchanged.`
      );
      await refreshMigrationPanel();
      await onRefreshProjects?.();
    } catch (err) {
      setStorageErr(err instanceof Error ? err.message : 'Safe migration failed.');
    } finally {
      setStorageBusyMsg(null);
    }
  };

  const handleRestoreLastBackup = async () => {
    setConfirmRestoreBackup(false);
    setStorageErr(null);
    setStorageInfoMsg(null);
    setStorageBusyMsg('Verifying checksum and restoring baseline backup...');
    try {
      const result = await restoreFromLocalMigrationBackup();
      setStorageInfoMsg(`Restored ${result.restored} record(s) from the last verified backup.`);
      await refreshMigrationPanel();
      await onRefreshProjects?.();
    } catch (err) {
      setStorageErr(err instanceof Error ? err.message : 'Backup restore failed.');
    } finally {
      setStorageBusyMsg(null);
    }
  };

  const handleImportProjectFile = async (file?: File | null) => {
    if (!file) return;
    setStorageErr(null);
    setStorageInfoMsg(null);
    setStorageBusyMsg('Importing project bundle...');
    try {
      const loaded = await importCrossPlatformProjectFile(file);
      await onImportProjectState(loaded);
      onClose();
    } catch (err) {
      setStorageErr(err instanceof Error ? err.message : 'Failed to import project file.');
    } finally {
      setStorageBusyMsg(null);
    }
  };

  const busy = Boolean(storageBusyMsg);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      className="fixed inset-0 z-[1200] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-6"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[92dvh] flex flex-col overflow-hidden">
        <SomaliHelpText helpId="settings_modal" className="px-4 sm:px-6 pt-2 pb-1"/>
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#181A1F] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display font-bold text-sm sm:text-base truncate">
              {RELEASE_CONFIG.productName} · Settings
            </h2>
            <p className="text-[11px] text-slate-400 tabular-nums truncate">
              v{buildInfo?.appVersion || RELEASE_CONFIG.version} (code{' '}
              {buildInfo?.androidVersionCode ?? RELEASE_CONFIG.androidVersionCode}) ·{' '}
              {buildInfo?.appId || RELEASE_CONFIG.appId}
            </p>
          </div>
          <button
            data-touch-target
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 cursor-pointer shrink-0"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-3 sm:px-6 bg-slate-100 border-b border-slate-200 flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
          {(
            [
              { id: 'application', label: 'Application', icon: Smartphone },
              { id: 'updates', label: 'Updates', icon: RefreshCw },
              { id: 'storage', label: 'Storage', icon: HardDrive },
              { id: 'about', label: 'About', icon: Info },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                data-touch-target
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`min-h-[44px] px-3.5 py-2 text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-blue-600 text-blue-700 bg-white'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-4 sm:p-6 space-y-5 text-xs">
          {/* TAB 1: APPLICATION */}
          {tab === 'application' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                  <div className="text-[11px] text-slate-500">Installed Version</div>
                  <div className="font-mono font-bold text-base text-slate-900 mt-0.5 tabular-nums">
                    v{buildInfo?.appVersion || RELEASE_CONFIG.version}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                  <div className="text-[11px] text-slate-500">Platform &amp; Runtime</div>
                  <div className="font-semibold text-sm text-slate-900 mt-0.5">
                    {buildInfo?.osLabel || platform} ({buildInfo?.arch || 'universal'})
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                    {buildInfo?.runtimeMode || 'web-browser'}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                  <div className="text-[11px] text-slate-500">Application ID</div>
                  <div className="font-mono font-semibold text-sm text-slate-900 mt-0.5">
                    {buildInfo?.appId || RELEASE_CONFIG.appId}
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 mt-0.5 tabular-nums">
                    versionCode: {buildInfo?.androidVersionCode ?? RELEASE_CONFIG.androidVersionCode}
                  </div>
                </div>
              </div>

              {buildInfo?.signingFingerprint && (
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
                  <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Installed Signing Certificate SHA-256</span>
                  </div>
                  <div className="font-mono text-[11px] text-slate-600 break-all">
                    {buildInfo.signingFingerprint}
                  </div>
                </div>
              )}

              <div className="p-4 rounded-xl border border-slate-200 space-y-3">
                <h3 className="font-display font-bold text-sm text-slate-900">
                  Android Release Update Channel
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block font-semibold text-slate-700">
                    GitHub Owner / Organization
                    <input
                      type="text"
                      value={settings.githubOwner}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, githubOwner: e.target.value.trim() })
                      }
                      className="mt-1 w-full min-h-[38px] px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs"
                    />
                  </label>
                  <label className="block font-semibold text-slate-700">
                    GitHub Repository Name
                    <input
                      type="text"
                      value={settings.githubRepo}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, githubRepo: e.target.value.trim() })
                      }
                      className="mt-1 w-full min-h-[38px] px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs"
                    />
                  </label>
                </div>

                <label className="flex items-center gap-2 cursor-pointer text-slate-800 pt-1">
                  <input
                    type="checkbox"
                    checked={settings.autoCheckUpdates}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, autoCheckUpdates: e.target.checked })
                    }
                    className="accent-blue-600 w-4 h-4"
                  />
                  <span>Check GitHub Releases automatically on launch</span>
                </label>
              </div>
            </div>
          )}

          {/* TAB 2: UPDATES */}
          {tab === 'updates' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-display font-bold text-sm text-slate-900">
                      Android APK Release Status
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-md border text-[11px] font-semibold ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 tabular-nums">
                    Installed: <strong className="font-mono">v{updateState.currentVersion}</strong>
                    {updateState.latestRelease
                      ? ` · Latest Stable: v${updateState.latestRelease.version} (${updateState.latestRelease.tagName})`
                      : ' · No newer release fetched yet'}
                  </p>
                  {updateState.lastCheckedAt && (
                    <p className="text-[10px] text-slate-400">
                      Last checked: {new Date(updateState.lastCheckedAt).toLocaleString()}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    data-touch-target
                    type="button"
                    disabled={
                      updateState.status === 'checking' || updateState.status === 'downloading'
                    }
                    onClick={() => void handleCheckUpdates()}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#181A1F] hover:bg-slate-800 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {updateState.status === 'checking' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    <span>Check for Updates</span>
                  </button>

                  {updateState.status === 'update_available' && (
                    <button
                      data-touch-target
                      type="button"
                      onClick={() => void handleDownloadUpdate()}
                      className="min-h-[40px] px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Update</span>
                    </button>
                  )}

                  {(updateState.status === 'download_completed' ||
                    updateState.status === 'installation_required') && (
                    <button
                      data-touch-target
                      type="button"
                      onClick={() => void handleInstallUpdate()}
                      className="min-h-[40px] px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {updateState.permissionRequired
                          ? 'Grant Install Permission & Install'
                          : 'Install Update'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {updateState.status === 'downloading' && (
                <div className="p-3 rounded-xl border border-blue-200 bg-blue-50 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-blue-900">
                    <span>Downloading verified Android APK from GitHub Releases...</span>
                    <span className="font-mono tabular-nums">{updateState.downloadProgress}%</span>
                  </div>
                  <progress
                    value={Math.max(8, updateState.downloadProgress)}
                    max={100}
                    className="w-full h-2 rounded-full overflow-hidden accent-blue-600"
                  />
                </div>
              )}

              {updateState.errorMessage && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-900 flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-semibold">{updateState.errorMessage}</div>
                    <div className="text-[11px] text-rose-700">
                      Your saved projects remain preserved in{' '}
                      {buildInfo?.storageLocation || 'local storage'}.
                    </div>
                  </div>
                </div>
              )}

              {updateState.latestRelease && (
                <div className="p-4 rounded-xl border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <div>
                      <h4 className="font-display font-bold text-sm text-slate-900">
                        {updateState.latestRelease.releaseName}
                      </h4>
                      <div className="text-[11px] text-slate-500">
                        Published{' '}
                        {new Date(updateState.latestRelease.publishedAt).toLocaleDateString()} ·{' '}
                        {updateState.latestRelease.supportedPlatforms.join(' · ') || 'Android APK'}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      {updateState.latestRelease.assetDownloadUrl && (
                        <a
                          href={updateState.latestRelease.assetDownloadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1"
                        >
                          <Download className="w-3 h-3" />
                          <span>Download APK</span>
                        </a>
                      )}
                      <a
                        href={updateState.latestRelease.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
                      >
                        <span>View on GitHub</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">APK Asset</div>
                      <div className="font-mono font-semibold text-slate-900 truncate">
                        {updateState.latestRelease.assetName || 'No APK found'}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Package Size</div>
                      <div className="font-mono font-semibold text-slate-900 tabular-nums">
                        {formatBytes(updateState.latestRelease.assetSizeBytes)}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">SHA-256 Checksum</div>
                      <div className="font-mono font-semibold text-slate-900 truncate">
                        {updateState.verifiedSha256 ||
                          updateState.latestRelease.expectedSha256 ||
                          'Verified on Android'}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="font-semibold text-slate-800">Release Notes</div>
                    <pre className="p-3 rounded-lg bg-slate-950 text-slate-200 font-mono text-[11px] whitespace-pre-wrap max-h-48 overflow-y-auto studio-scroll">
                      {updateState.latestRelease.releaseNotes}
                    </pre>
                  </div>
                </div>
              )}

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-3">
                <div className="text-[11px] text-slate-600">
                  Updates check HTTPS Android APK releases from{' '}
                  <strong className="font-mono">{repoUrl}</strong> and verify both SHA-256 checksum
                  and matching signing certificate before installing.
                </div>
                <button
                  data-touch-target
                  type="button"
                  onClick={() => {
                    onUpdateStateChange(
                      createInitialUpdateState(buildInfo?.appVersion || RELEASE_CONFIG.version)
                    );
                  }}
                  className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 shrink-0 cursor-pointer"
                >
                  Reset State
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: STORAGE */}
          {tab === 'storage' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900">Active Project Storage</div>
                    <div className="font-mono text-[11px] text-slate-600 break-all mt-0.5">
                      {buildInfo?.storageLocation || 'Initializing storage path...'}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={importInputRef}
                      type="file"
                      accept=".zip,.json,.forma.json"
                      onChange={(e) => {
                        void handleImportProjectFile(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                    <button
                      data-touch-target
                      type="button"
                      disabled={busy}
                      onClick={() => importInputRef.current?.click()}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-semibold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5 text-blue-600" />
                      <span>Import .zip / .forma.json</span>
                    </button>
                    <button
                      data-touch-target
                      type="button"
                      disabled={busy}
                      onClick={() => void handleBackupAll()}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#181A1F] hover:bg-slate-800 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Archive className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Backup All Projects</span>
                    </button>
                  </div>
                </div>
                {storageBusyMsg && (
                  <div className="text-[11px] text-blue-700 font-medium flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{storageBusyMsg}</span>
                  </div>
                )}
                {storageInfoMsg && (
                  <div className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 font-medium">
                    {storageInfoMsg}
                  </div>
                )}
                {storageErr && (
                  <div
                    role="alert"
                    className="text-[11px] text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 font-medium"
                  >
                    {storageErr}
                  </div>
                )}
              </div>

              {/* Data Migration & Safety Card */}
              <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-blue-600" />
                    <div>
                      <h3 className="font-display font-bold text-sm text-slate-900">
                        Data Migration &amp; Safety
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Audits stored records non-destructively. Originals are backed up and
                        quarantined before any UI extraction.
                      </p>
                    </div>
                  </div>
                  <button
                    data-touch-target
                    type="button"
                    disabled={migrationState.scanning || busy}
                    onClick={() => void refreshMigrationPanel()}
                    className="min-h-[36px] px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${migrationState.scanning ? 'animate-spin' : ''}`}
                    />
                    <span>Re-scan</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  {[
                    { label: 'Pure UI', value: String(migrationState.audit?.counts.ui ?? 0) },
                    { label: 'Mixed', value: String(migrationState.audit?.counts.mixed ?? 0) },
                    { label: 'GIS-only', value: String(migrationState.audit?.counts.gis ?? 0) },
                    { label: 'Code-only', value: String(migrationState.audit?.counts.code ?? 0) },
                    {
                      label: 'Unclassified',
                      value: String(migrationState.audit?.counts.unclassified ?? 0),
                    },
                    {
                      label: 'Assets',
                      value: String(migrationState.audit?.referencedAssetCount ?? 0),
                    },
                    { label: 'Quarantined', value: String(migrationState.quarantinedCount) },
                    {
                      label: 'Last Backup',
                      value: migrationState.lastBackupAt
                        ? new Date(migrationState.lastBackupAt).toLocaleDateString()
                        : 'None',
                    },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2"
                    >
                      <div className="text-[10px] text-slate-500">{stat.label}</div>
                      <div className="font-mono font-bold text-slate-900 tabular-nums truncate">
                        {stat.value}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    data-touch-target
                    type="button"
                    disabled={busy}
                    onClick={() => void handleCreateBaselineBackup()}
                    className="min-h-[38px] px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5 text-blue-600" />
                    <span>Create &amp; Download Baseline Backup</span>
                  </button>

                  <button
                    data-touch-target
                    type="button"
                    disabled={busy || needsReviewCount === 0}
                    onClick={() => void handleMigrateVerifiedUi()}
                    className="min-h-[38px] px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Migrate Verified UI Projects</span>
                  </button>

                  {migrationState.hasBackup && !confirmRestoreBackup && (
                    <button
                      data-touch-target
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmRestoreBackup(true)}
                      className="min-h-[38px] px-3 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Restore Last Backup</span>
                    </button>
                  )}

                  {migrationState.hasBackup && confirmRestoreBackup && (
                    <div className="flex items-center gap-1.5">
                      <button
                        data-touch-target
                        type="button"
                        onClick={() => setConfirmRestoreBackup(false)}
                        className="min-h-[38px] px-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        data-touch-target
                        type="button"
                        onClick={() => void handleRestoreLastBackup()}
                        className="min-h-[38px] px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer"
                      >
                        Confirm Restore
                      </button>
                    </div>
                  )}
                </div>

                {nonUiEntries.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-slate-100">
                    <div className="text-[11px] font-semibold text-slate-700">
                      Records Requiring Review ({nonUiEntries.length})
                    </div>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto studio-scroll">
                      {nonUiEntries.map((entry) => (
                        <div
                          key={`${entry.source}-${entry.id}`}
                          className="rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-900">{entry.name}</span>
                            <span className="text-slate-500 ml-2">
                              Preserved untouched — never auto-deleted.
                            </span>
                          </div>
                          <span className="font-mono uppercase text-[10px] font-semibold px-2 py-0.5 rounded bg-white border border-amber-300 text-amber-900 shrink-0">
                            {entry.kind}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Saved Projects Manager */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-bold text-sm text-slate-900">
                    Saved Projects Manager ({savedProjects.length})
                  </h3>
                  <span className="text-[11px] text-slate-500">Stored locally in Android app data</span>
                </div>

                <div className="space-y-2">
                  {savedProjects.map((sp) => {
                    const isEditing = editingId === sp.id;
                    const isActive = sp.id === activeProjectId;
                    return (
                      <div
                        key={sp.id}
                        className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                          isActive ? 'border-blue-600 bg-blue-50/40' : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          {isEditing ? (
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                autoFocus
                                value={editingName}
                                onChange={(e) => setEditingName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' && editingName.trim()) {
                                    void onRenameProject(sp.id, editingName.trim());
                                    setEditingId(null);
                                  } else if (e.key === 'Escape') {
                                    setEditingId(null);
                                  }
                                }}
                                className="flex-1 min-h-[36px] px-2.5 py-1 rounded border border-blue-500 text-xs font-semibold bg-white"
                              />
                              <button
                                data-touch-target
                                type="button"
                                onClick={() => {
                                  if (editingName.trim()) {
                                    void onRenameProject(sp.id, editingName.trim());
                                  }
                                  setEditingId(null);
                                }}
                                className="min-h-[36px] px-2.5 py-1 rounded bg-blue-600 text-white font-semibold cursor-pointer"
                              >
                                Save
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="font-semibold text-slate-900 truncate">
                                {sp.name}{' '}
                                {isActive && (
                                  <span className="text-[10px] font-mono text-blue-700 ml-1">
                                    [Active]
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 tabular-nums">
                                {sp.category} · {sp.pageCount} pages · Updated{' '}
                                {new Date(sp.updatedAt).toLocaleDateString()}
                              </div>
                            </>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            data-touch-target
                            type="button"
                            onClick={() => {
                              onOpenProject(sp.id);
                              onClose();
                            }}
                            className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#181A1F] hover:bg-slate-800 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <FolderOpen className="w-3 h-3" />
                            <span>Open</span>
                          </button>
                          <button
                            data-touch-target
                            type="button"
                            onClick={() => {
                              setEditingId(sp.id);
                              setEditingName(sp.name);
                            }}
                            title="Rename project"
                            className="min-h-[36px] px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Rename</span>
                          </button>
                          <button
                            data-touch-target
                            type="button"
                            onClick={() => void onDuplicateProject(sp.id)}
                            title="Duplicate project"
                            className="min-h-[36px] px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                            <span>Duplicate</span>
                          </button>
                          <button
                            data-touch-target
                            type="button"
                            onClick={() => void handleExportProjectZip(sp.id)}
                            title="Export project ZIP"
                            className="min-h-[36px] px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Archive className="w-3 h-3 text-emerald-600" />
                            <span>ZIP</span>
                          </button>
                          {savedProjects.length > 1 && sp.id !== activeProjectId && (
                            <button
                              data-touch-target
                              type="button"
                              onClick={() => setConfirmDeleteProject(sp)}
                              title="Delete project"
                              className="min-h-[36px] px-2 py-1 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: ABOUT */}
          {tab === 'about' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                <h3 className="font-display font-bold text-sm text-slate-900">
                  {RELEASE_CONFIG.productName} · Android APK Edition (v{RELEASE_CONFIG.version})
                </h3>
                <p className="text-slate-600 leading-relaxed">
                  Figma-inspired visual UI/UX design and prototyping workspace engineered for
                  Android touch devices. Design mobile apps, web interfaces, dashboards, wireframes,
                  interactive prototypes, and map-based UI mockups, with signed Android APK releases
                  distributed through GitHub Releases.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href={repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-semibold text-slate-800 inline-flex items-center gap-1.5"
                  >
                    <span>GitHub Repository</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <a
                    href={releasesUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-semibold text-slate-800 inline-flex items-center gap-1.5"
                  >
                    <span>Releases &amp; Checksums</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 space-y-2.5">
                <h4 className="font-display font-bold text-xs uppercase tracking-wider text-slate-500">
                  Android APK Capabilities
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                    <div className="font-bold text-slate-900">Offline Visual UI Canvas</div>
                    <p className="text-[11px] text-slate-600 leading-snug">
                      Touch-ready pan, pinch-to-zoom, nested layers, reusable components, design
                      tokens, and bundled offline media work without a network connection.
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                    <div className="font-bold text-slate-900">
                      Prototype &amp; Responsive Testing
                    </div>
                    <p className="text-[11px] text-slate-600 leading-snug">
                      Inspect mobile, tablet, and desktop layouts, run multi-screen prototypes with
                      transitions, validate accessibility, and export HTML, React, or ZIP handoffs.
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                    <div className="font-bold text-slate-900">Verified Signed APK Updates</div>
                    <p className="text-[11px] text-slate-600 leading-snug">
                      Checks GitHub Releases over HTTPS and verifies SHA-256 digests and signing
                      certificate identity before opening the Android Package Installer.
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                    <div className="font-bold text-slate-900">Non-Destructive Local Storage</div>
                    <p className="text-[11px] text-slate-600 leading-snug">
                      Projects persist in Android app storage and IndexedDB with checksummed
                      baseline backups, safe migration, quarantine preservation, and ZIP export.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Explicit Delete Confirmation Modal */}
      {confirmDeleteProject && (
        <div className="fixed inset-0 z-[1300] bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl max-w-sm w-full p-5 space-y-4">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="font-display font-bold text-sm text-slate-900">
                  Delete Saved Project?
                </h3>
                <p className="text-xs text-slate-600">
                  Permanently remove <strong>{confirmDeleteProject.name}</strong> from persistent
                  storage? Export a ZIP bundle first if you need a backup.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                data-touch-target
                type="button"
                onClick={() => setConfirmDeleteProject(null)}
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                data-touch-target
                type="button"
                onClick={() => {
                  const target = confirmDeleteProject.id;
                  setConfirmDeleteProject(null);
                  void onDeleteProject(target);
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
              >
                Delete Project
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
