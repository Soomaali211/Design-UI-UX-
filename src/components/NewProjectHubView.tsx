import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Code2,
  Compass,
  FileArchive,
  FileCode2,
  FolderOpen,
  FolderUp,
  GitBranch,
  Globe2,
  Layers,
  Layout,
  Loader2,
  MapPin,
  Monitor,
  Moon,
  Plus,
  RectangleHorizontal,
  RectangleVertical,
  Settings,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BaseDesignSystem,
  CodeFileEntry,
  CodeProjectConfig,
  GISApplicationType,
  GISBasemapStyle,
  GISCapabilityId,
  GISCoordinateSystem,
  GISMapLayout,
  GISMapProvider,
  ProjectState,
  ResponsiveStrategy,
  SavedProjectSummary,
  ScreenOrientation,
  StartingPointMode,
  TargetPlatform,
} from '../types/studio';
import { CreateStarterOptions, DESIGN_SYSTEM_PRESETS, StarterProjectTemplate } from '../utils/defaults';
import {
  buildCodeProjectConfig,
  importFileList,
  importGitRepository,
  importZipArchive,
  SAMPLE_CODE_PROJECTS,
} from '../utils/codeProjectImporter';
import {
  DEFAULT_GIS_CAPABILITIES,
  GIS_APPLICATION_TYPES,
  GIS_BASEMAP_STYLES,
  GIS_CAPABILITIES,
  GIS_CRS_OPTIONS,
  GIS_MAP_LAYOUTS,
  GIS_MAP_PROVIDERS,
} from '../utils/gisDefaults';
import { importCrossPlatformProjectFile } from '../utils/projectStorage';
import { SOMALI_ERROR_MESSAGES } from '../utils/validationMessages';
import { HelpHint } from './HelpHint';

interface NewProjectHubViewProps {
  activeProjectId: string;
  savedProjects: SavedProjectSummary[];
  onCreateProject: (options: CreateStarterOptions) => void;
  onOpenExistingProject: (id: string) => void;
  onResumeCurrentCanvas: () => void;
  onDeleteSavedProject: (id: string) => void;
  onOpenSettings?: (tab?: 'application' | 'updates' | 'storage' | 'about') => void;
  onImportCrossPlatformBundle?: (loaded: ProjectState) => Promise<void>;
}

const PROJECT_TYPES: {
  id: StarterProjectTemplate;
  name: string;
  desc: string;
  pages: string[];
  layoutLabel: string;
  layoutSummary: string;
}[] = [
  {
    id: 'saas_landing',
    name: 'SaaS Web App',
    desc: 'Bog soo dhawayn, Analytics, Pricing, iyo Settings.',
    pages: ['Home', 'Analytics', 'Pricing', 'Settings'],
    layoutLabel: 'SaaS Multi-Page',
    layoutSummary: 'Header · Hero Banner · Feature Grid · Pricing · Footer',
  },
  {
    id: 'dashboard',
    name: 'Analytics Dashboard',
    desc: 'Xog-maamul leh KPI Cards, Jaantusyo, iyo Jadwal.',
    pages: ['Overview', 'Reports'],
    layoutLabel: 'Sidebar + KPI Grid',
    layoutSummary: 'Topbar · Sidebar Rail · 3 KPI Cards · Chart · Table',
  },
  {
    id: 'storefront',
    name: 'E-Commerce Storefront',
    desc: 'Dukaan internet oo leh bandhig alaab iyo foom dalab.',
    pages: ['Shop', 'Contact & Order'],
    layoutLabel: 'Storefront Catalog',
    layoutSummary: 'Navbar · Collection Hero · Product Grid · Footer',
  },
  {
    id: 'portfolio',
    name: 'Portfolio & Editorial',
    desc: 'Bandhig shaqo, mashaariic xul ah, iyo xiriir.',
    pages: ['Work & Bio', 'Contact'],
    layoutLabel: 'Editorial Showcase',
    layoutSummary: 'Navbar · Editorial Intro · Case Grid · Inquiry Form',
  },
  {
    id: 'gis',
    name: 'GIS & Mapping Application',
    desc: 'Map-first applications for geospatial data, spatial analysis, land management, field surveys, mapping and location-based services.',
    pages: ['Interactive Map', 'Attribute Explorer'],
    layoutLabel: 'Map-First Workspace',
    layoutSummary: 'Interactive Map · Layer Tree · GIS Tools · Attribute Table',
  },
  {
    id: 'code',
    name: 'Import Existing Code',
    desc: 'Read existing HTML/CSS/JS, React, TypeScript, Next.js, or Vue projects from ZIP, folders, files, or Git and render the real live app inside Canvas.',
    pages: ['Live App'],
    layoutLabel: 'Code + Live Canvas',
    layoutSummary: 'File Explorer · Code Editor · Live Runtime · Source Sync',
  },
];

const PLATFORM_OPTIONS: { id: TargetPlatform; label: string }[] = [
  { id: 'web', label: 'Web App' },
  { id: 'desktop', label: 'Desktop' },
  { id: 'mobile', label: 'Mobile' },
  { id: 'cross-platform', label: 'Cross-Platform' },
];

const ACCENT_SWATCHES = [
  { label: 'Cobalt Blue', color: '#2563EB' },
  { label: 'Emerald Teal', color: '#0F766E' },
  { label: 'Royal Violet', color: '#7C3AED' },
  { label: 'Crimson Red', color: '#DC2626' },
  { label: 'Obsidian', color: '#0F172A' },
];

export const NewProjectHubView: React.FC<NewProjectHubViewProps> = ({
  activeProjectId,
  savedProjects,
  onCreateProject,
  onOpenExistingProject,
  onResumeCurrentCanvas,
  onDeleteSavedProject,
  onOpenSettings,
  onImportCrossPlatformBundle,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [template, setTemplate] = useState<StarterProjectTemplate>('saas_landing');
  const [targetPlatform, setTargetPlatform] = useState<TargetPlatform>('web');
  const [orientation, setOrientation] = useState<ScreenOrientation>('landscape');
  const [startingPoint, setStartingPoint] = useState<StartingPointMode>('template');
  const [aiPrompt, setAiPrompt] = useState('');
  const [baseSystem, setBaseSystem] = useState<BaseDesignSystem>('material3');
  const [themeMode, setThemeMode] = useState<'light' | 'dark'>('light');
  const [primaryColor, setPrimaryColor] = useState('#2563EB');
  const [strategy, setStrategy] = useState<ResponsiveStrategy>('responsive');
  const [formError, setFormError] = useState<string | null>(null);

  // Dynamic GIS Configuration State (only exposed and applied when template === 'gis')
  const [gisApplicationType, setGisApplicationType] = useState<GISApplicationType>('web_gis');
  const [mapLayout, setMapLayout] = useState<GISMapLayout>('map_first');
  const [mapProvider, setMapProvider] = useState<GISMapProvider>('osm');
  const [customTileUrl, setCustomTileUrl] = useState('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png');
  const [basemapStyle, setBasemapStyle] = useState<GISBasemapStyle>('streets');
  const [coordinateReferenceSystem, setCoordinateReferenceSystem] = useState<GISCoordinateSystem>('EPSG:4326');
  const [customCrsCode, setCustomCrsCode] = useState('EPSG:32638');
  const [enabledGISFeatures, setEnabledGISFeatures] = useState<GISCapabilityId[]>([...DEFAULT_GIS_CAPABILITIES]);

  // Code Import State (only exposed when template === 'code')
  const [importedCodeConfig, setImportedCodeConfig] = useState<CodeProjectConfig | null>(null);
  const [gitRepoUrl, setGitRepoUrl] = useState('');
  const [importingCode, setImportingCode] = useState(false);
  const [codeImportError, setCodeImportError] = useState<string | null>(null);
  const zipInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const filesInputRef = useRef<HTMLInputElement | null>(null);
  const crossPlatformImportRef = useRef<HTMLInputElement | null>(null);

  const isGisSelected = template === 'gis';
  const isCodeSelected = template === 'code';
  const selectedType = PROJECT_TYPES.find((t) => t.id === template) || PROJECT_TYPES[0];
  const dsPreset = DESIGN_SYSTEM_PRESETS[baseSystem];
  const previewRadius = dsPreset?.defaults?.radius ?? 12;
  const isDarkPreview = themeMode === 'dark';

  const applyImportedConfig = (cfg: CodeProjectConfig, suggestedTitle?: string) => {
    setImportedCodeConfig(cfg);
    setCodeImportError(null);
    setFormError(null);
    if (!name.trim()) {
      const pkgRaw = cfg.files['package.json']?.content;
      let pkgName = '';
      if (pkgRaw) {
        try {
          const parsed = JSON.parse(pkgRaw) as { name?: string };
          if (parsed.name) pkgName = parsed.name;
        } catch {
          // ignore
        }
      }
      const originClean = (suggestedTitle || pkgName || cfg.sourceOrigin || 'Imported App')
        .replace(/\.zip$/i, '')
        .replace(/^https?:\/\/[^/]+\//i, '')
        .replace(/\.git$/i, '');
      setName(originClean);
    }
  };

  const handleZipButtonClick = async () => {
    if (window.formaDesktop) {
      setImportingCode(true);
      setCodeImportError(null);
      try {
        const res = await window.formaDesktop.dialogOpenZip();
        if (res.canceled || !res.base64) return;
        const binStr = atob(res.base64);
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
        const file = new File([bytes], res.name || 'imported.zip', { type: 'application/zip' });
        const cfg = await importZipArchive(file);
        applyImportedConfig(cfg, file.name);
      } catch (err) {
        setCodeImportError(err instanceof Error ? err.message : 'Failed to extract ZIP archive.');
      } finally {
        setImportingCode(false);
      }
      return;
    }
    zipInputRef.current?.click();
  };

  const handleFolderButtonClick = async () => {
    if (window.formaDesktop) {
      setImportingCode(true);
      setCodeImportError(null);
      try {
        const res = await window.formaDesktop.dialogOpenDirectory();
        if (res.canceled || !res.files || res.files.length === 0) return;
        const map: Record<string, CodeFileEntry> = {};
        for (const entry of res.files) {
          map[entry.path] = entry;
        }
        const cfg = buildCodeProjectConfig(map, 'folder', res.folderName || 'Desktop Folder');
        applyImportedConfig(cfg, res.folderName);
      } catch (err) {
        setCodeImportError(err instanceof Error ? err.message : 'Failed to read selected folder.');
      } finally {
        setImportingCode(false);
      }
      return;
    }
    folderInputRef.current?.click();
  };

  const handleZipUpload = async (file?: File | null) => {
    if (!file) return;
    setImportingCode(true);
    setCodeImportError(null);
    try {
      const cfg = await importZipArchive(file);
      applyImportedConfig(cfg, file.name);
    } catch (err) {
      setCodeImportError(err instanceof Error ? err.message : 'Failed to extract ZIP archive.');
    } finally {
      setImportingCode(false);
    }
  };

  const handleFolderOrFilesUpload = async (list: FileList | null, mode: 'folder' | 'files') => {
    if (!list || list.length === 0) return;
    setImportingCode(true);
    setCodeImportError(null);
    try {
      const cfg = await importFileList(list, mode);
      const firstRel = (list[0] as File & { webkitRelativePath?: string }).webkitRelativePath || list[0].name;
      const rootFolder = firstRel.includes('/') ? firstRel.split('/')[0] : list[0].name;
      applyImportedConfig(cfg, rootFolder);
    } catch (err) {
      setCodeImportError(err instanceof Error ? err.message : 'Failed to read selected files.');
    } finally {
      setImportingCode(false);
    }
  };

  const handleGitCloneImport = async () => {
    if (!gitRepoUrl.trim()) {
      setCodeImportError('Enter a public HTTPS Git repository URL to import.');
      return;
    }
    setImportingCode(true);
    setCodeImportError(null);
    try {
      const cfg = await importGitRepository(gitRepoUrl.trim());
      applyImportedConfig(cfg, gitRepoUrl.trim().split('/').pop());
    } catch (err) {
      setCodeImportError(err instanceof Error ? err.message : 'Failed to clone Git repository.');
    } finally {
      setImportingCode(false);
    }
  };

  const handleLoadSampleCodebase = (sampleId: (typeof SAMPLE_CODE_PROJECTS)[number]['id']) => {
    const sample = SAMPLE_CODE_PROJECTS.find((s) => s.id === sampleId);
    if (!sample) return;
    setCodeImportError(null);
    const cfg = sample.build();
    applyImportedConfig(cfg, sample.name.split('(')[0].trim());
  };

  const handlePlatformSelect = (platform: TargetPlatform) => {
    setTargetPlatform(platform);
    if (platform === 'mobile') {
      setOrientation('portrait');
      setStrategy('mobile-first');
    } else if (platform === 'desktop') {
      setOrientation('landscape');
      setStrategy('desktop-first');
    } else {
      setOrientation('landscape');
      setStrategy('responsive');
    }
  };

  const handleGisTypeSelect = (nextType: GISApplicationType) => {
    setGisApplicationType(nextType);
    if (nextType === 'mobile_gis') {
      setTargetPlatform('mobile');
      setOrientation('portrait');
      setStrategy('mobile-first');
    } else if (nextType === 'desktop_gis') {
      setTargetPlatform('desktop');
      setOrientation('landscape');
      setStrategy('desktop-first');
    } else if (nextType === 'cross_platform_gis') {
      setTargetPlatform('cross-platform');
      setOrientation('landscape');
      setStrategy('responsive');
    } else {
      setTargetPlatform('web');
      setOrientation('landscape');
      setStrategy('responsive');
    }
  };

  const toggleGisCapability = (cap: GISCapabilityId) => {
    setEnabledGISFeatures((prev) =>
      prev.includes(cap) ? prev.filter((item) => item !== cap) : [...prev, cap]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isCodeSelected && !importedCodeConfig) {
      setFormError('Import a ZIP archive, folder, source files, Git repository, or sample codebase first.');
      return;
    }

    const fallbackName = isCodeSelected
      ? `Imported App ${savedProjects.length + 1}`
      : isGisSelected
      ? `GIS Map App ${savedProjects.length + 1}`
      : startingPoint === 'blank'
      ? `Blank App ${savedProjects.length + 1}`
      : `${selectedType.name} ${savedProjects.length + 1}`;
    const resolvedName = name.trim() || fallbackName;
    if (!resolvedName) {
      setFormError(SOMALI_ERROR_MESSAGES.missingRequiredField('Project Name').message);
      return;
    }
    setFormError(null);
    onCreateProject({
      template: isCodeSelected ? 'code' : isGisSelected ? 'gis' : startingPoint === 'blank' ? 'blank' : template,
      projectNumber: savedProjects.length + 1,
      name: resolvedName,
      description:
        description.trim() ||
        (isCodeSelected && importedCodeConfig
          ? `${importedCodeConfig.analysis.frameworkLabel} · ${importedCodeConfig.analysis.fileCount} source files`
          : selectedType.desc),
      baseSystem,
      themeMode,
      primaryColor: isGisSelected && primaryColor === '#2563EB' ? '#0F766E' : primaryColor,
      strategy,
      targetPlatform: isCodeSelected ? 'web' : targetPlatform,
      orientation: isCodeSelected ? 'landscape' : orientation,
      selectedLayout: isCodeSelected
        ? `${importedCodeConfig?.analysis.frameworkLabel || 'Code'} Runtime`
        : isGisSelected
        ? GIS_MAP_LAYOUTS.find((l) => l.id === mapLayout)?.label || 'Map-First'
        : startingPoint === 'blank'
        ? 'Blank Canvas'
        : selectedType.layoutLabel,
      startingPoint,
      aiPrompt: startingPoint === 'ai' ? aiPrompt : undefined,
      codeProjectConfig: isCodeSelected ? importedCodeConfig || undefined : undefined,
      gisOptions: isGisSelected
        ? {
            gisApplicationType,
            mapLayout,
            mapProvider,
            customTileUrl: mapProvider === 'custom' ? customTileUrl : undefined,
            basemapStyle,
            coordinateReferenceSystem,
            customCrsCode: coordinateReferenceSystem === 'custom' ? customCrsCode : undefined,
            enabledGISFeatures,
            offlineSupport: enabledGISFeatures.includes('offline_maps'),
            gpsSupport: enabledGISFeatures.includes('gps_geolocation'),
          }
        : undefined,
    });
  };

  const basemapSwatch = GIS_BASEMAP_STYLES.find((b) => b.id === basemapStyle)?.swatch || '#E2E8F0';
  const isDarkMapPreview = basemapStyle === 'dark' || basemapStyle === 'satellite';

  return (
    <div className="h-full overflow-y-auto studio-scroll bg-slate-100 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Project Setup -> Direct to Canvas */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display font-bold text-xl text-slate-900">New Project Setup</h1>
                <HelpHint helpId="workflow_project_plan" />
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Configure your project once and launch straight into the interactive Canvas workspace.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button data-touch-target
                type="button"
                onClick={() => {
                  setTemplate('code');
                  setFormError(null);
                }}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  isCodeSelected
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>Import Existing Code</span>
              </button>
              {savedProjects.length > 0 && (
                <button data-touch-target
                  type="button"
                  onClick={onResumeCurrentCanvas}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 whitespace-nowrap cursor-pointer"
                >
                  Return to Active Canvas →
                </button>
              )}
              {onOpenSettings && (
                <button data-touch-target
                  type="button"
                  onClick={() => onOpenSettings('application')}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 text-slate-500" />
                  <span>Settings</span>
                </button>
              )}
            </div>
          </div>

          {formError && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-900 text-xs">
              {formError}
            </div>
          )}

          {/* 1. Identity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block text-xs font-semibold text-slate-800">
              Project Name
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setFormError(null);
                }}
                placeholder={`e.g., ${selectedType.name}`}
                className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-800">
              Description (Optional)
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Goals, audience, or regional focus..."
                className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>
          </div>

          {/* 2. Application Type & Starter Layout */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <span className="text-xs font-semibold text-slate-800 block">
              Application Type &amp; Starter Layout
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {PROJECT_TYPES.map((item) => {
                const active = template === item.id;
                const isGisCard = item.id === 'gis';
                const isCodeCard = item.id === 'code';
                return (
                  <button data-touch-target
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTemplate(item.id);
                      setFormError(null);
                      if (isGisCard && primaryColor === '#2563EB') {
                        setPrimaryColor('#0F766E');
                      }
                    }}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      isGisCard || isCodeCard ? 'sm:col-span-2' : ''
                    } ${
                      active
                        ? isCodeCard
                          ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600'
                          : 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 inline-flex items-center gap-1.5">
                        {isGisCard && <Globe2 className="w-3.5 h-3.5 text-teal-700" />}
                        {isCodeCard && <Code2 className="w-3.5 h-3.5 text-indigo-700" />}
                        <span>{item.name}</span>
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                        {isCodeCard
                          ? 'ZIP · Folder · Files · Git'
                          : isGisCard
                          ? 'Map-First GIS'
                          : `${item.pages.length} pages`}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1 leading-snug">{item.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* DYNAMIC CODE IMPORT & ANALYSIS — Shown ONLY when Import Existing Code is selected */}
          {isCodeSelected && (
            <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/40 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-200/70 pb-2.5">
                <div>
                  <h2 className="font-display font-bold text-xs text-slate-900">
                    Code Source Importer &amp; Project Analyzer
                  </h2>
                  <p className="text-[11px] text-slate-600">
                    Preserves your original directory structure, source code, and assets without rewriting your app.
                  </p>
                </div>
                {importedCodeConfig && (
                  <span className="text-[11px] font-mono font-semibold text-indigo-700 tabular-nums">
                    {importedCodeConfig.analysis.fileCount} files analyzed
                  </span>
                )}
              </div>

              {/* Hidden file inputs */}
              <input
                ref={zipInputRef}
                type="file"
                accept=".zip,application/zip"
                onChange={(e) => {
                  void handleZipUpload(e.target.files?.[0]);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <input
                ref={folderInputRef}
                type="file"
                multiple
                {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
                onChange={(e) => {
                  void handleFolderOrFilesUpload(e.target.files, 'folder');
                  e.target.value = '';
                }}
                className="hidden"
              />
              <input
                ref={filesInputRef}
                type="file"
                multiple
                accept=".html,.htm,.css,.scss,.js,.jsx,.ts,.tsx,.vue,.json,.md,.svg,.png,.jpg,.jpeg,.webp,.gif,.ico,.env"
                onChange={(e) => {
                  void handleFolderOrFilesUpload(e.target.files, 'files');
                  e.target.value = '';
                }}
                className="hidden"
              />

              {/* Primary Upload Actions */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button data-touch-target
                  type="button"
                  disabled={importingCode}
                  onClick={() => void handleZipButtonClick()}
                  className="p-3 rounded-xl border border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50/30 text-left transition-colors cursor-pointer disabled:opacity-60"
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <FileArchive className="w-4 h-4 text-indigo-600" />
                    <span>Upload ZIP</span>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1">Extract full repository archive</p>
                </button>

                <button data-touch-target
                  type="button"
                  disabled={importingCode}
                  onClick={() => void handleFolderButtonClick()}
                  className="p-3 rounded-xl border border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50/30 text-left transition-colors cursor-pointer disabled:opacity-60"
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <FolderUp className="w-4 h-4 text-indigo-600" />
                    <span>Select Folder</span>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1">Keep full nested subdirectories</p>
                </button>

                <button data-touch-target
                  type="button"
                  disabled={importingCode}
                  onClick={() => filesInputRef.current?.click()}
                  className="p-3 rounded-xl border border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50/30 text-left transition-colors cursor-pointer disabled:opacity-60"
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <Upload className="w-4 h-4 text-indigo-600" />
                    <span>Source Files</span>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1">HTML, CSS, JS, React, TSX, Vue</p>
                </button>
              </div>

              {/* Public Git URL Importer */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-slate-800 flex items-center gap-1.5">
                  <GitBranch className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Import from Public Git Repository (HTTPS)</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={gitRepoUrl}
                    onChange={(e) => setGitRepoUrl(e.target.value)}
                    placeholder="https://github.com/owner/repository"
                    className="flex-1 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button data-touch-target
                    type="button"
                    disabled={importingCode}
                    onClick={() => void handleGitCloneImport()}
                    className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
                  >
                    {importingCode ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <GitBranch className="w-3.5 h-3.5" />}
                    <span>Clone &amp; Analyze</span>
                  </button>
                </div>
              </div>

              {/* Quick Sample Codebases */}
              <div className="space-y-1.5 pt-1 border-t border-indigo-200/70">
                <span className="text-[11px] font-semibold text-slate-800 block">
                  Or Load a Sample Multi-File Codebase
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {SAMPLE_CODE_PROJECTS.map((sample) => (
                    <button data-touch-target
                      key={sample.id}
                      type="button"
                      onClick={() => handleLoadSampleCodebase(sample.id)}
                      className="p-2 rounded-lg border border-slate-200 bg-white hover:border-indigo-400 text-left transition-colors cursor-pointer"
                    >
                      <div className="text-[11px] font-bold text-slate-900 truncate">{sample.name}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5 line-clamp-2">{sample.subtitle}</div>
                    </button>
                  ))}
                </div>
              </div>

              {importingCode && (
                <div className="p-2.5 rounded-lg bg-white border border-indigo-200 text-indigo-800 text-xs flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>Scanning files, resolving imports, and building analysis report...</span>
                </div>
              )}

              {codeImportError && (
                <div role="alert" className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-900 text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{codeImportError}</span>
                </div>
              )}

              {importedCodeConfig && (
                <div className="p-3 rounded-lg bg-white border border-emerald-200 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-emerald-800 inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Analysis Report Ready · {importedCodeConfig.analysis.frameworkLabel}</span>
                    </span>
                    <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                      Entry: {importedCodeConfig.analysis.entryFile || 'None detected'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                    <div className="p-2 rounded bg-slate-50 border border-slate-200">
                      <div className="text-slate-500 text-[10px]">Build Tool</div>
                      <div className="font-semibold text-slate-900 truncate">{importedCodeConfig.analysis.buildTool}</div>
                    </div>
                    <div className="p-2 rounded bg-slate-50 border border-slate-200">
                      <div className="text-slate-500 text-[10px]">Components</div>
                      <div className="font-semibold text-slate-900 tabular-nums">{importedCodeConfig.analysis.components.length}</div>
                    </div>
                    <div className="p-2 rounded bg-slate-50 border border-slate-200">
                      <div className="text-slate-500 text-[10px]">Routes</div>
                      <div className="font-semibold text-slate-900 tabular-nums">{importedCodeConfig.analysis.routes.length}</div>
                    </div>
                    <div className="p-2 rounded bg-slate-50 border border-slate-200">
                      <div className="text-slate-500 text-[10px]">Diagnostics</div>
                      <div className="font-semibold text-slate-900 tabular-nums">{importedCodeConfig.analysis.diagnostics.length}</div>
                    </div>
                  </div>
                  {importedCodeConfig.analysis.unsupportedServerDeps.length > 0 && (
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5">
                      Server/backend packages flagged for browser sandbox:{' '}
                      <span className="font-mono">{importedCodeConfig.analysis.unsupportedServerDeps.join(', ')}</span>
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* DYNAMIC GIS CONFIGURATION — Shown ONLY when GIS & Mapping Application is selected */}
          {isGisSelected && (
            <div className="p-4 rounded-xl border border-teal-200 bg-teal-50/40 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-teal-200/70 pb-2.5">
                <div>
                  <h2 className="font-display font-bold text-xs text-slate-900">
                    GIS &amp; Spatial Workspace Configuration
                  </h2>
                  <p className="text-[11px] text-slate-600">
                    Tailors the Map-First canvas, basemap tiles, CRS readout, and active geospatial tools.
                  </p>
                </div>
                <span className="text-[11px] font-mono text-teal-800 tabular-nums">
                  {enabledGISFeatures.length} capabilities active
                </span>
              </div>

              {/* GIS Application Type */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-800 block">GIS Application Type</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {GIS_APPLICATION_TYPES.map((gt) => (
                    <button data-touch-target
                      key={gt.id}
                      type="button"
                      onClick={() => handleGisTypeSelect(gt.id)}
                      className={`p-2 rounded-lg border text-left transition-colors ${
                        gisApplicationType === gt.id
                          ? 'border-teal-700 bg-white ring-1 ring-teal-700 text-slate-900'
                          : 'border-slate-200 bg-white/80 text-slate-700 hover:bg-white'
                      }`}
                    >
                      <div className="text-[11px] font-bold">{gt.label}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5 leading-tight">{gt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Map Workspace Layout */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-800 block">Map Workspace Layout</span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {GIS_MAP_LAYOUTS.map((ly) => (
                    <button data-touch-target
                      key={ly.id}
                      type="button"
                      onClick={() => setMapLayout(ly.id)}
                      className={`p-2 rounded-lg border text-left transition-colors ${
                        mapLayout === ly.id
                          ? 'border-teal-700 bg-white ring-1 ring-teal-700'
                          : 'border-slate-200 bg-white/80 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold text-slate-900">{ly.label}</span>
                        {ly.recommended && (
                          <span className="text-[10px] font-medium text-teal-700">Default</span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5 leading-tight">{ly.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Map Provider + Basemap Style + CRS */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block text-[11px] font-semibold text-slate-800">
                  Map Provider
                  <select
                    value={mapProvider}
                    onChange={(e) => setMapProvider(e.target.value as GISMapProvider)}
                    className="mt-1 w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {GIS_MAP_PROVIDERS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-[11px] font-semibold text-slate-800">
                  Basemap Style
                  <select
                    value={basemapStyle}
                    onChange={(e) => setBasemapStyle(e.target.value as GISBasemapStyle)}
                    className="mt-1 w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {GIS_BASEMAP_STYLES.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-[11px] font-semibold text-slate-800">
                  Coordinate Reference System
                  <select
                    value={coordinateReferenceSystem}
                    onChange={(e) => setCoordinateReferenceSystem(e.target.value as GISCoordinateSystem)}
                    className="mt-1 w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {GIS_CRS_OPTIONS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {mapProvider === 'custom' && (
                <label className="block text-[11px] font-semibold text-slate-800">
                  Custom XYZ Tile Server URL
                  <input
                    type="text"
                    value={customTileUrl}
                    onChange={(e) => setCustomTileUrl(e.target.value)}
                    placeholder="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    className="mt-1 w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-mono"
                  />
                </label>
              )}

              {coordinateReferenceSystem === 'custom' && (
                <label className="block text-[11px] font-semibold text-slate-800">
                  Custom CRS Code / Projection
                  <input
                    type="text"
                    value={customCrsCode}
                    onChange={(e) => setCustomCrsCode(e.target.value)}
                    placeholder="e.g., EPSG:32638"
                    className="mt-1 w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-mono"
                  />
                </label>
              )}

              {/* GIS Capabilities Checklist */}
              <div className="space-y-2 pt-1 border-t border-teal-200/70">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-800">GIS Capabilities</span>
                  <div className="flex items-center gap-2 text-[10px]">
                    <button data-touch-target
                      type="button"
                      onClick={() => setEnabledGISFeatures([...DEFAULT_GIS_CAPABILITIES])}
                      className="font-semibold text-teal-700 hover:underline"
                    >
                      Enable All
                    </button>
                    <button data-touch-target
                      type="button"
                      onClick={() =>
                        setEnabledGISFeatures(['layer_management', 'spatial_search', 'attribute_tables'])
                      }
                      className="font-semibold text-slate-600 hover:underline"
                    >
                      Minimal Viewer
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {GIS_CAPABILITIES.map((cap) => {
                    const checked = enabledGISFeatures.includes(cap.id);
                    return (
                      <label
                        key={cap.id}
                        className={`px-2 py-1.5 rounded-lg border text-[11px] flex items-center gap-2 cursor-pointer transition-colors ${
                          checked
                            ? 'border-teal-600 bg-white text-slate-900 font-medium'
                            : 'border-slate-200 bg-white/60 text-slate-500'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleGisCapability(cap.id)}
                          className="accent-teal-700"
                        />
                        <span className="truncate">{cap.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 3. Target Platform & Orientation (hidden for GIS or Imported Code) */}
          {!isGisSelected && !isCodeSelected && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 pt-2 border-t border-slate-100">
              <div className="sm:col-span-7 space-y-1.5">
                <span className="text-xs font-semibold text-slate-800 block">Target Platform</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {PLATFORM_OPTIONS.map((p) => (
                    <button data-touch-target
                      key={p.id}
                      type="button"
                      onClick={() => handlePlatformSelect(p.id)}
                      className={`py-2 px-2 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        targetPlatform === p.id
                          ? 'border-blue-600 bg-blue-50 text-blue-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-5 space-y-1.5">
                <span className="text-xs font-semibold text-slate-800 block">Screen Orientation</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button data-touch-target
                    type="button"
                    onClick={() => setOrientation('landscape')}
                    className={`py-2 px-2.5 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1.5 ${
                      orientation === 'landscape'
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <RectangleHorizontal className="w-3.5 h-3.5" />
                    <span>Landscape</span>
                  </button>
                  <button data-touch-target
                    type="button"
                    onClick={() => setOrientation('portrait')}
                    className={`py-2 px-2.5 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1.5 ${
                      orientation === 'portrait'
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <RectangleVertical className="w-3.5 h-3.5" />
                    <span>Portrait</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 4. Starting Point Selector (hidden for Imported Code) */}
          {!isCodeSelected && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <span className="text-xs font-semibold text-slate-800 block">Starting Point</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: 'template',
                      label: 'Template',
                      desc: isGisSelected ? 'Seeded geospatial layers & features' : 'Pre-built multi-page structure',
                    },
                    {
                      id: 'blank',
                      label: 'Blank Canvas',
                      desc: isGisSelected ? 'Clean basemap ready to draw features' : 'Empty artboard built from scratch',
                    },
                    {
                      id: 'ai',
                      label: 'AI Generated Design',
                      desc: isGisSelected ? 'Configure GIS layers from brief' : 'Generate layout from your brief',
                    },
                  ] as const
                ).map((sp) => (
                  <button data-touch-target
                    key={sp.id}
                    type="button"
                    onClick={() => setStartingPoint(sp.id)}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      startingPoint === sp.id
                        ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      {sp.id === 'ai' && <Sparkles className="w-3.5 h-3.5 text-indigo-600" />}
                      <span>{sp.label}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">{sp.desc}</p>
                  </button>
                ))}
              </div>

              {startingPoint === 'ai' && (
                <label className="block pt-1 text-[11px] font-semibold text-slate-700">
                  Design Brief for AI Layout Generator
                  <input
                    type="text"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder={
                      isGisSelected
                        ? 'e.g., Land parcel survey map with utility lines and inspection stations...'
                        : 'e.g., Modern clinic analytics console with KPI cards and booking table...'
                    }
                    className="mt-1 w-full px-3 py-2 text-xs border border-indigo-200 rounded-lg bg-indigo-50/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </label>
              )}
            </div>
          )}

          {/* 5. Theme, Design System & Primary Color (hidden for Imported Code) */}
          {!isCodeSelected && (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-800">Design System &amp; Theme</span>
                <HelpHint helpId="design_system" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Base System
                  <select
                    value={baseSystem}
                    onChange={(e) => setBaseSystem(e.target.value as BaseDesignSystem)}
                    className="mt-1 w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {Object.entries(DESIGN_SYSTEM_PRESETS).map(([id, meta]) => (
                      <option key={id} value={id}>
                        {meta.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-[11px] font-semibold text-slate-700">
                  Responsive Strategy
                  <select
                    value={strategy}
                    onChange={(e) => setStrategy(e.target.value as ResponsiveStrategy)}
                    className="mt-1 w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="responsive">Balanced Responsive</option>
                    <option value="desktop-first">Desktop-First</option>
                    <option value="mobile-first">Mobile-First</option>
                  </select>
                </label>

                <div>
                  <span className="block text-[11px] font-semibold text-slate-700 mb-1">Theme</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button data-touch-target
                      type="button"
                      onClick={() => setThemeMode('light')}
                      className={`py-2 px-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1 ${
                        themeMode === 'light'
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Sun className="w-3.5 h-3.5" />
                      <span>Light</span>
                    </button>
                    <button data-touch-target
                      type="button"
                      onClick={() => setThemeMode('dark')}
                      className={`py-2 px-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1 ${
                        themeMode === 'dark'
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Moon className="w-3.5 h-3.5" />
                      <span>Dark</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-[11px] font-semibold text-slate-700 mr-1">Primary Color:</span>
                {ACCENT_SWATCHES.map((sw) => (
                  <button data-touch-target
                    key={sw.color}
                    type="button"
                    onClick={() => setPrimaryColor(sw.color)}
                    title={sw.label}
                    style={{ backgroundColor: sw.color }}
                    className={`w-6 h-6 rounded-full border-2 transition-transform ${
                      primaryColor.toUpperCase() === sw.color ? 'border-slate-900 scale-110' : 'border-white shadow-xs'
                    }`}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Custom primary color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value.toUpperCase())}
                  className="w-7 h-7 rounded border border-slate-300 cursor-pointer"
                />
              </div>
            </div>
          )}

          {/* Launch Directly into Canvas */}
          <div className="pt-3 border-t border-slate-200">
            <button data-touch-target
              type="submit"
              className={`w-full py-3 px-5 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer ${
                isCodeSelected ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {isCodeSelected ? <Code2 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>
                {isCodeSelected
                  ? 'Compile & Render Imported Code in Live Canvas'
                  : isGisSelected
                  ? 'Create GIS Project & Open Map Canvas'
                  : 'Create Project & Open Canvas'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <p className="text-[11px] text-slate-500 text-center mt-2">
              {isCodeSelected
                ? 'Executes the real source files inside an isolated runtime and links rendered elements back to source code.'
                : isGisSelected
                ? 'Initializes the interactive Map-First GIS workspace with layers, basemap, CRS, and spatial tools.'
                : 'Waxay si toos ah u furaysaa Canvas-ka oo leh daaqadaha bidix, midig, sare, iyo hoose.'}
            </p>
          </div>
        </form>

        {/* Right Column: Live Artboard / Map Preview + Saved Projects */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <div className="text-[11px] font-medium text-blue-600">
                  {isCodeSelected
                    ? 'Automatic Project Analysis Report'
                    : isGisSelected
                    ? 'GIS Map-First Workspace Preview'
                    : 'Canvas Artboard Preview'}
                </div>
                <h2 className="font-display font-bold text-sm text-slate-900">
                  {name.trim() ||
                    (isCodeSelected
                      ? importedCodeConfig?.analysis.frameworkLabel || 'Awaiting Code Import'
                      : isGisSelected
                      ? 'GIS Map App'
                      : startingPoint === 'blank'
                      ? 'Blank App'
                      : selectedType.name)}
                </h2>
              </div>
              <span className="text-[11px] font-mono text-slate-500">
                {isCodeSelected
                  ? importedCodeConfig
                    ? `${importedCodeConfig.analysis.fileCount} files · ${importedCodeConfig.analysis.buildTool}`
                    : 'No project loaded'
                  : isGisSelected
                  ? `${gisApplicationType.replace(/_/g, ' ')} · ${coordinateReferenceSystem}`
                  : `${targetPlatform} · ${orientation}`}
              </span>
            </div>

            {isCodeSelected ? (
              importedCodeConfig ? (
                <div className="space-y-3 text-xs">
                  <div className="rounded-xl border border-slate-200 bg-slate-950 text-slate-100 p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="font-mono">entry: {importedCodeConfig.analysis.entryFile || '—'}</span>
                      <span className="font-mono text-emerald-400">
                        {importedCodeConfig.analysis.lockfile || 'no lockfile'}
                      </span>
                    </div>
                    <div className="space-y-1 max-h-36 overflow-y-auto studio-scroll font-mono text-[11px]">
                      {Object.keys(importedCodeConfig.files)
                        .sort()
                        .slice(0, 14)
                        .map((filePath) => (
                          <div key={filePath} className="flex items-center justify-between gap-2 text-slate-300">
                            <span className="inline-flex items-center gap-1.5 truncate">
                              <FileCode2 className="w-3 h-3 text-indigo-400 shrink-0" />
                              <span className="truncate">{filePath}</span>
                            </span>
                            <span className="text-slate-500 text-[10px] tabular-nums shrink-0">
                              {importedCodeConfig.files[filePath].size} B
                            </span>
                          </div>
                        ))}
                      {Object.keys(importedCodeConfig.files).length > 14 && (
                        <div className="text-[10px] text-slate-500 pt-1">
                          +{Object.keys(importedCodeConfig.files).length - 14} more files preserved
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50">
                      <div className="text-[10px] text-slate-500">CSS Frameworks</div>
                      <div className="font-semibold text-slate-900 mt-0.5 truncate">
                        {importedCodeConfig.analysis.cssFrameworks.join(', ') || 'Plain CSS'}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50">
                      <div className="text-[10px] text-slate-500">Dependencies</div>
                      <div className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                        {Object.keys(importedCodeConfig.analysis.dependencies).length} runtime ·{' '}
                        {Object.keys(importedCodeConfig.analysis.devDependencies).length} dev
                      </div>
                    </div>
                  </div>

                  {importedCodeConfig.analysis.routes.length > 0 && (
                    <div className="text-[11px] text-slate-700">
                      <span className="font-semibold text-slate-900">Detected Routes: </span>
                      <span className="font-mono text-slate-600">
                        {importedCodeConfig.analysis.routes.map((r) => r.path).join(', ')}
                      </span>
                    </div>
                  )}

                  {importedCodeConfig.analysis.diagnostics.length > 0 && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 space-y-1">
                      <div className="text-[11px] font-semibold text-amber-900">
                        Pre-Launch Diagnostics ({importedCodeConfig.analysis.diagnostics.length})
                      </div>
                      {importedCodeConfig.analysis.diagnostics.slice(0, 3).map((d) => (
                        <div key={d.id} className="text-[10px] text-amber-800 truncate">
                          [{d.severity}] {d.message}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="h-52 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-center p-5 space-y-2">
                  <Code2 className="w-7 h-7 text-indigo-600 opacity-80" />
                  <div className="text-xs font-semibold text-slate-800">
                    Import a ZIP, Folder, Source Files, Git Repo, or Sample
                  </div>
                  <p className="text-[11px] text-slate-500 max-w-xs">
                    The analyzer will inspect your framework, dependencies, components, routes, assets, and configuration before launching the live canvas.
                  </p>
                </div>
              )
            ) : isGisSelected ? (
              /* Map-First Schematic Preview */
              <div className="flex justify-center">
                <div
                  style={{
                    width: gisApplicationType === 'mobile_gis' ? '260px' : '100%',
                    borderRadius: Math.max(8, previewRadius),
                    backgroundColor: basemapSwatch,
                  }}
                  className={`border overflow-hidden transition-all ${
                    isDarkMapPreview ? 'border-slate-700 text-slate-100' : 'border-slate-300 text-slate-900'
                  }`}
                >
                  {/* Map Top Bar */}
                  <div className="px-3 py-2 bg-slate-950/90 text-white flex items-center justify-between text-[10px]">
                    <span className="font-semibold truncate">{name.trim() || 'GIS Map Workspace'}</span>
                    <span className="font-mono opacity-75">{basemapStyle} · {mapProvider.toUpperCase()}</span>
                  </div>

                  {/* Map Viewport Area */}
                  <div className="relative h-52 p-2.5 flex">
                    {/* Coordinate Graticule SVG */}
                    <svg className="absolute inset-0 w-full h-full opacity-35 pointer-events-none" viewBox="0 0 400 200">
                      <path d="M0 50 H400 M0 100 H400 M0 150 H400 M80 0 V200 M160 0 V200 M240 0 V200 M320 0 V200" stroke={isDarkMapPreview ? '#94A3B8' : '#64748B'} strokeWidth="0.6" strokeDasharray="3 3" />
                      <polygon points="120,65 205,58 220,120 135,135" fill="#0D9488" fillOpacity="0.35" stroke="#0F766E" strokeWidth="2" />
                      <polyline points="40,160 140,115 245,95 360,55" fill="none" stroke="#2563EB" strokeWidth="3" />
                      <circle cx="170" cy="95" r="5" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="1.5" />
                      <circle cx="265" cy="90" r="5" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="1.5" />
                    </svg>

                    {mapLayout === 'map_sidebar' && (
                      <div className="relative z-10 w-24 bg-white/95 text-slate-900 rounded-lg border border-slate-200 p-2 mr-2 space-y-1.5 text-[10px] shadow-xs">
                        <div className="font-bold flex items-center gap-1">
                          <Layers className="w-3 h-3 text-teal-700" />
                          <span>Layers</span>
                        </div>
                        <div className="h-1.5 w-full rounded bg-teal-600/70" />
                        <div className="h-1.5 w-4/5 rounded bg-blue-600/70" />
                        <div className="h-1.5 w-3/4 rounded bg-amber-500/80" />
                      </div>
                    )}

                    <div className="relative z-10 flex-1 flex flex-col justify-between">
                      {mapLayout === 'map_dashboard' && (
                        <div className="grid grid-cols-3 gap-1.5">
                          {['3 Layers', '7 Features', '206 ha'].map((m) => (
                            <div key={m} className="bg-white/90 text-slate-900 rounded px-2 py-1 text-[10px] font-mono font-semibold border border-slate-200">
                              {m}
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="mt-auto flex items-center justify-between text-[10px]">
                        <span className="px-2 py-1 rounded bg-slate-950/80 text-white font-mono inline-flex items-center gap-1">
                          <Compass className="w-3 h-3 text-teal-400" />
                          <span>{coordinateReferenceSystem}</span>
                        </span>
                        <span className="px-2 py-1 rounded bg-white/90 text-slate-900 font-semibold inline-flex items-center gap-1 border border-slate-200">
                          <MapPin className="w-3 h-3 text-amber-600" />
                          <span>{GIS_MAP_LAYOUTS.find((l) => l.id === mapLayout)?.label}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {mapLayout === 'map_attribute_table' && (
                    <div className="bg-white text-slate-800 border-t border-slate-200 px-3 py-2 text-[10px] font-mono space-y-1">
                      <div className="font-bold text-slate-900">Attribute Table</div>
                      <div className="flex justify-between text-slate-500">
                        <span>PAR-104 · Sector A-12</span>
                        <span>98.4 ha</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* Existing Standard App Schematic Preview */
              <div className="flex justify-center">
                <div
                  style={{
                    backgroundColor: isDarkPreview ? '#0B1120' : '#F8FAFC',
                    borderRadius: Math.max(8, previewRadius),
                    width: orientation === 'portrait' ? '260px' : '100%',
                  }}
                  className={`border p-3.5 space-y-2.5 transition-all ${
                    isDarkPreview ? 'border-slate-800 text-slate-100' : 'border-slate-200 text-slate-900'
                  }`}
                >
                  <div
                    style={{ borderRadius: Math.min(8, previewRadius) }}
                    className={`px-3 py-2 flex items-center justify-between border ${
                      isDarkPreview ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                    }`}
                  >
                    <span className="text-[11px] font-bold truncate">
                      {name.trim() || (startingPoint === 'blank' ? 'Blank App' : selectedType.name)}
                    </span>
                    <span
                      style={{ backgroundColor: primaryColor, borderRadius: Math.max(4, previewRadius - 4) }}
                      className="px-2 py-0.5 text-[10px] font-semibold text-white shrink-0"
                    >
                      Action
                    </span>
                  </div>

                  {startingPoint === 'blank' ? (
                    <div
                      style={{ borderRadius: Math.min(8, previewRadius) }}
                      className={`h-32 border-2 border-dashed flex flex-col items-center justify-center text-center p-3 ${
                        isDarkPreview ? 'border-slate-700 text-slate-400' : 'border-slate-300 text-slate-500'
                      }`}
                    >
                      <Layout className="w-5 h-5 mb-1 opacity-60" />
                      <span className="text-[11px] font-medium">Blank Canvas · Ready to build</span>
                    </div>
                  ) : template === 'dashboard' && orientation === 'landscape' ? (
                    <div className="grid grid-cols-12 gap-2">
                      <div
                        style={{ borderRadius: Math.min(8, previewRadius) }}
                        className={`col-span-3 p-2 border space-y-1.5 ${
                          isDarkPreview ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="h-2 w-full rounded bg-slate-400/30" />
                        <div className="h-2 w-4/5 rounded bg-slate-400/20" />
                        <div className="h-2 w-3/4 rounded bg-slate-400/20" />
                      </div>
                      <div className="col-span-9 space-y-2">
                        <div className="grid grid-cols-3 gap-1.5">
                          {[1, 2, 3].map((n) => (
                            <div
                              key={n}
                              style={{ borderRadius: Math.min(8, previewRadius) }}
                              className={`p-2 border ${
                                isDarkPreview ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                              }`}
                            >
                              <div className="h-1.5 w-8 rounded bg-slate-400/30 mb-1" />
                              <div className="h-2.5 w-10 rounded" style={{ backgroundColor: primaryColor }} />
                            </div>
                          ))}
                        </div>
                        <div
                          style={{ borderRadius: Math.min(8, previewRadius) }}
                          className={`h-14 border p-2 flex items-end gap-1 ${
                            isDarkPreview ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                          }`}
                        >
                          {[45, 75, 55, 90, 70, 82].map((h, i) => (
                            <div
                              key={i}
                              className="flex-1 rounded-t"
                              style={{ height: `${h}%`, backgroundColor: primaryColor, opacity: 0.75 }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div
                        style={{ borderRadius: Math.min(8, previewRadius) }}
                        className={`p-3 border space-y-1.5 ${
                          isDarkPreview ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="text-xs font-bold">
                          {startingPoint === 'ai' ? 'AI Generated Hero' : `${selectedType.name} Hero`}
                        </div>
                        <div className="h-2 w-4/5 rounded bg-slate-400/25" />
                        <div className="pt-1">
                          <span
                            style={{ backgroundColor: primaryColor, borderRadius: Math.max(4, previewRadius - 4) }}
                            className="inline-block px-2.5 py-1 text-[10px] font-semibold text-white"
                          >
                            Get Started
                          </span>
                        </div>
                      </div>
                      <div className={`grid gap-2 ${orientation === 'portrait' ? 'grid-cols-1' : 'grid-cols-3'}`}>
                        {[1, 2, 3].map((n) => (
                          <div
                            key={n}
                            style={{ borderRadius: Math.min(8, previewRadius) }}
                            className={`p-2 border space-y-1 ${
                              isDarkPreview ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                            }`}
                          >
                            <div className="h-2 w-2/3 rounded bg-slate-400/40" />
                            <div className="h-1.5 w-full rounded bg-slate-400/20" />
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            <div className="text-[11px] text-slate-600 space-y-1 pt-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800">Workspace Layout:</span>
                <span className="truncate max-w-[230px]">
                  {isCodeSelected
                    ? 'File Explorer + Code + Live Canvas'
                    : isGisSelected
                    ? GIS_MAP_LAYOUTS.find((l) => l.id === mapLayout)?.label
                    : startingPoint === 'blank'
                    ? 'Blank Artboard'
                    : selectedType.layoutLabel}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800">
                  {isCodeSelected ? 'Source Type:' : 'Design System:'}
                </span>
                <span>
                  {isCodeSelected
                    ? importedCodeConfig?.sourceType.toUpperCase() || 'Pending'
                    : `${dsPreset.name} · ${themeMode === 'dark' ? 'Dark' : 'Light'}`}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800">
                  {isCodeSelected ? 'Runtime Sandbox:' : isGisSelected ? 'Spatial Engine:' : 'Canvas Frame:'}
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  {orientation === 'portrait' && !isCodeSelected ? (
                    <Smartphone className="w-3 h-3" />
                  ) : (
                    <Monitor className="w-3 h-3" />
                  )}
                  <span>
                    {isCodeSelected
                      ? 'Isolated iframe · Live Sync'
                      : isGisSelected
                      ? `${mapProvider.toUpperCase()} · ${basemapStyle}`
                      : orientation === 'portrait'
                      ? '480px Portrait'
                      : '1120px Landscape'}
                  </span>
                </span>
              </div>
            </div>
          </div>

          {/* Saved Projects Quick Open */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <FolderOpen className="w-4 h-4 text-slate-500" />
                <h2 className="font-display font-bold text-sm text-slate-900">Saved Projects</h2>
              </div>
              <div className="flex items-center gap-2">
                {onImportCrossPlatformBundle && (
                  <>
                    <input
                      ref={crossPlatformImportRef}
                      type="file"
                      accept=".zip,.json,.forma.json"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        try {
                          const loaded = await importCrossPlatformProjectFile(file);
                          await onImportCrossPlatformBundle(loaded);
                        } catch (err) {
                          setFormError(
                            err instanceof Error ? err.message : 'Failed to import project bundle.'
                          );
                        }
                      }}
                      className="hidden"
                    />
                    <button data-touch-target
                      type="button"
                      onClick={() => crossPlatformImportRef.current?.click()}
                      className="px-2 py-1 rounded border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                    >
                      Import Bundle
                    </button>
                  </>
                )}
                {onOpenSettings && (
                  <button data-touch-target
                    type="button"
                    onClick={() => onOpenSettings('storage')}
                    className="px-2 py-1 rounded border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-blue-600 cursor-pointer"
                  >
                    Manage All
                  </button>
                )}
                <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                  {savedProjects.length} saved
                </span>
              </div>
            </div>

            <div className="space-y-1.5 max-h-56 overflow-y-auto studio-scroll">
              {savedProjects.length === 0 ? (
                <div className="text-xs text-slate-500 py-4 text-center">
                  No saved projects yet. Create your first project on the left.
                </div>
              ) : (
                savedProjects.map((p) => (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border transition-colors ${
                      p.id === activeProjectId ? 'border-blue-500 bg-blue-50/60' : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <button data-touch-target
                      type="button"
                      onClick={() => onOpenExistingProject(p.id)}
                      className="flex-1 text-left min-w-0"
                    >
                      <div className="text-xs font-semibold text-slate-900 truncate">{p.name}</div>
                      <div className="text-[11px] text-slate-500 tabular-nums truncate">
                        {p.category} · {p.pageCount} pages · {p.approvalStatus === 'approved' ? 'Approved' : 'Draft'}
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button data-touch-target
                        type="button"
                        onClick={() => onOpenExistingProject(p.id)}
                        className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold"
                      >
                        Open
                      </button>
                      {savedProjects.length > 1 && p.id !== activeProjectId && (
                        <button data-touch-target
                          type="button"
                          onClick={() => onDeleteSavedProject(p.id)}
                          title="Delete project"
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
