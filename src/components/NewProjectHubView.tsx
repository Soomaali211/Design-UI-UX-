import React, { useMemo, useRef, useState } from 'react';
import { SomaliHelpText } from './SomaliHelpText';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Briefcase,
  Copy,
  Code2,
  FilePlus2,
  FolderOpen,
  Globe,
  Layers,
  LayoutDashboard,
  Map as MapIcon,
  Monitor,
  Palette,
  Search,
  Settings,
  ShoppingBag,
  Smartphone,
  Sparkles,
  TabletSmartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BaseDesignSystem,
  ProjectState,
  SavedProjectSummary,
  ScreenOrientation,
  StartingPointMode,
  TargetPlatform,
} from '../types/studio';
import {
  CreateStarterOptions,
  DESIGN_SYSTEM_PRESETS,
  StarterProjectTemplate,
} from '../utils/defaults';
import { importCrossPlatformProjectFile } from '../utils/projectStorage';
import { GIS_MAP_DARK_SVG, GIS_MAP_LIGHT_SVG } from '../utils/studioAssets';
import { SettingsModalTab } from './SettingsModal';

interface NewProjectHubViewProps {
  activeProjectId: string;
  savedProjects: SavedProjectSummary[];
  onCreateProject: (options: CreateStarterOptions) => void;
  onOpenExistingProject: (id: string) => void;
  onResumeCurrentCanvas: () => void;
  onDeleteSavedProject: (id: string) => void;
  onDuplicateSavedProject?: (id: string) => void;
  onOpenSettings: (tab?: SettingsModalTab) => void;
  onImportCrossPlatformBundle: (loaded: ProjectState) => Promise<void>;
  onImportCodeProject: (file: File) => Promise<void>;
  onCreateGisWorkspace: () => void;
  migrationPendingCount?: number;
}

interface TemplateOption {
  id: StarterProjectTemplate;
  title: string;
  description: string;
  category: string;
  icon: React.ComponentType<{ className?: string }>;
  isMapPreview?: boolean;
}

const TEMPLATE_OPTIONS: TemplateOption[] = [
  {
    id: 'saas_landing',
    title: 'Product & App Landing',
    description: 'Hero banner, feature grid, pricing, and conversion flow.',
    category: 'Marketing',
    icon: Globe,
  },
  {
    id: 'dashboard',
    title: 'Analytics Dashboard',
    description: 'KPI cards, trend chart, and structured data table.',
    category: 'Analytics',
    icon: BarChart3,
  },
  {
    id: 'admin_dashboard',
    title: 'Admin Console',
    description: 'Sidebar navigation, user records, and control actions.',
    category: 'Operations',
    icon: LayoutDashboard,
  },
  {
    id: 'business_ops',
    title: 'Business Operations',
    description: 'Workflow overview, metrics strip, and task tracker.',
    category: 'Enterprise',
    icon: Briefcase,
  },
  {
    id: 'gis_map_ui',
    title: 'GIS & Map Interface UI',
    description: 'Map canvas mockup, layer panel, and field survey form.',
    category: 'Spatial UI',
    icon: MapIcon,
    isMapPreview: true,
  },
  {
    id: 'storefront',
    title: 'Commerce Storefront',
    description: 'Catalog showcase, product cards, and checkout CTA.',
    category: 'Commerce',
    icon: ShoppingBag,
  },
  {
    id: 'portfolio',
    title: 'Creative Portfolio',
    description: 'Editorial intro, project gallery, and contact inquiry.',
    category: 'Editorial',
    icon: Palette,
  },
  {
    id: 'custom',
    title: 'Custom Starter',
    description: 'Header, flexible section container, and footer frame.',
    category: 'Wireframe',
    icon: Layers,
  },
  {
    id: 'blank',
    title: 'Blank Canvas',
    description: 'Empty artboard ready for freeform frames and flows.',
    category: 'Minimal',
    icon: FilePlus2,
  },
];

const PLATFORM_OPTIONS: {
  id: TargetPlatform;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'mobile', label: 'Mobile', hint: 'Portrait', icon: Smartphone },
  { id: 'web', label: 'Web', hint: 'Landscape', icon: Globe },
  { id: 'desktop', label: 'Desktop', hint: 'Landscape', icon: Monitor },
  { id: 'cross-platform', label: 'Responsive', hint: 'Adaptive', icon: TabletSmartphone },
];

const COLOR_SWATCHES: { hex: string; label: string; bgClass: string }[] = [
  { hex: '#2563EB', label: 'Cobalt Blue', bgClass: 'bg-[#2563EB]' },
  { hex: '#0D9488', label: 'Teal', bgClass: 'bg-[#0D9488]' },
  { hex: '#4F46E5', label: 'Indigo', bgClass: 'bg-[#4F46E5]' },
  { hex: '#0F172A', label: 'Slate Ink', bgClass: 'bg-[#0F172A]' },
  { hex: '#DC2626', label: 'Crimson', bgClass: 'bg-[#DC2626]' },
  { hex: '#D97706', label: 'Amber', bgClass: 'bg-[#D97706]' },
];

const STARTING_POINTS: { id: StartingPointMode; label: string; detail: string }[] = [
  { id: 'template', label: 'Starter Layout', detail: 'Pre-built sections' },
  { id: 'blank', label: 'Blank Frame', detail: 'Start from zero' },
  { id: 'ai', label: 'Brief & Prompt', detail: 'Describe your UI' },
];

export const NewProjectHubView: React.FC<NewProjectHubViewProps> = ({
  activeProjectId,
  savedProjects,
  onCreateProject,
  onOpenExistingProject,
  onResumeCurrentCanvas,
  onDeleteSavedProject,
  onDuplicateSavedProject,
  onOpenSettings,
  onImportCrossPlatformBundle,
  onImportCodeProject,
  onCreateGisWorkspace,
  migrationPendingCount = 0,
}) => {
  const [mobileTab, setMobileTab] = useState<'create' | 'projects'>('create');
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [codeImporting, setCodeImporting] = useState(false);
  const [codeImportError, setCodeImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const codeFileInputRef = useRef<HTMLInputElement | null>(null);

  const [projectName, setProjectName] = useState('');
  const [description, setDescription] = useState('');
  const [template, setTemplate] = useState<StarterProjectTemplate>('saas_landing');
  const [targetPlatform, setTargetPlatform] = useState<TargetPlatform>('mobile');
  const [orientation, setOrientation] = useState<ScreenOrientation>('portrait');
  const [baseSystem, setBaseSystem] = useState<BaseDesignSystem>('material3');
  const [themeMode, setThemeMode] = useState<'light' | 'dark'>('light');
  const [primaryColor, setPrimaryColor] = useState('#2563EB');
  const [startingPoint, setStartingPoint] = useState<StartingPointMode>('template');
  const [aiPrompt, setAiPrompt] = useState('');

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return savedProjects;
    return savedProjects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }, [savedProjects, searchQuery]);

  const handleSelectPlatform = (next: TargetPlatform) => {
    setTargetPlatform(next);
    if (next === 'mobile') {
      setOrientation('portrait');
    } else if (next === 'web' || next === 'desktop') {
      setOrientation('landscape');
    }
  };

  const handleSelectTemplate = (next: StarterProjectTemplate) => {
    setTemplate(next);
    if (next === 'blank') {
      setStartingPoint('blank');
    } else if (startingPoint === 'blank') {
      setStartingPoint('template');
    }
  };

  const handleImportFile = async (file?: File | null) => {
    if (!file) return;
    setImportError(null);
    setImporting(true);
    try {
      const loaded = await importCrossPlatformProjectFile(file);
      await onImportCrossPlatformBundle(loaded);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Could not import project file.');
    } finally {
      setImporting(false);
    }
  };

  const handleImportCodeFile = async (file?: File | null) => {
    if (!file) return;
    setCodeImportError(null);
    setCodeImporting(true);
    try {
      await onImportCodeProject(file);
    } catch (err) {
      setCodeImportError(err instanceof Error ? err.message : 'Could not import code project ZIP.');
    } finally {
      setCodeImporting(false);
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveTemplate: StarterProjectTemplate =
      startingPoint === 'blank' ? 'blank' : template;
    onCreateProject({
      template: effectiveTemplate,
      name: projectName.trim() || undefined,
      description: description.trim() || undefined,
      baseSystem,
      themeMode,
      primaryColor,
      targetPlatform,
      orientation,
      strategy:
        targetPlatform === 'mobile'
          ? 'mobile-first'
          : targetPlatform === 'desktop'
          ? 'desktop-first'
          : 'responsive',
      startingPoint,
      aiPrompt: startingPoint === 'ai' ? aiPrompt.trim() || undefined : undefined,
    });
  };

  const mapThumb = themeMode === 'dark' ? GIS_MAP_DARK_SVG : GIS_MAP_LIGHT_SVG;

  return (
    <div className="h-full flex flex-col bg-[#F1F3F5] text-slate-900 overflow-hidden">
      <SomaliHelpText helpId="project_hub" className="px-4 pt-2"/>
      {/* Studio Top Bar */}
      <header className="min-h-[56px] px-3 sm:px-5 bg-[#181A1F] text-white border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center font-display font-bold text-sm text-white shrink-0">
            F
          </div>
          <div className="min-w-0">
            <h1 className="font-display font-bold text-sm leading-tight truncate">
              Forma Design Studio
            </h1>
            <p className="text-[11px] text-slate-400 leading-tight truncate">
              Android Visual Design Workspace
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            data-touch-target
            type="button"
            onClick={onResumeCurrentCanvas}
            className="min-h-[40px] px-3 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <span>Resume Canvas</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            data-touch-target
            type="button"
            onClick={() => onOpenSettings('application')}
            aria-label="Open settings"
            className="min-h-[40px] min-w-[40px] rounded-lg border border-white/15 hover:bg-white/10 text-slate-200 inline-flex items-center justify-center cursor-pointer transition-colors"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Mobile Tab Switcher */}
      <div className="lg:hidden px-3 py-2 bg-white border-b border-slate-200 flex items-center gap-1.5 shrink-0">
        <button
          data-touch-target
          type="button"
          onClick={() => setMobileTab('create')}
          className={`flex-1 min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            mobileTab === 'create'
              ? 'bg-[#181A1F] text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          New Project
        </button>
        <button
          data-touch-target
          type="button"
          onClick={() => setMobileTab('projects')}
          className={`flex-1 min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
            mobileTab === 'projects'
              ? 'bg-[#181A1F] text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          Projects ({savedProjects.length})
        </button>
      </div>

      {/* Scrollable Workspace Body */}
      <div className="flex-1 min-h-0 overflow-y-auto studio-scroll safe-bottom-pad">
        <div className="max-w-7xl mx-auto p-3 sm:p-5 lg:p-6 space-y-4">
          {migrationPendingCount > 0 && (
            <div
              role="status"
              className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-950 leading-relaxed">
                  <strong className="tabular-nums">{migrationPendingCount}</strong>{' '}
                  {migrationPendingCount === 1 ? 'legacy record' : 'legacy records'} found in local
                  storage. All original files remain preserved untouched until you create a backup
                  and review migration.
                </p>
              </div>
              <button
                data-touch-target
                type="button"
                onClick={() => onOpenSettings('storage')}
                className="min-h-[38px] px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                Review in Storage
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Projects Column */}
            <section
              className={`lg:col-span-5 bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4 ${
                mobileTab === 'projects' ? 'block' : 'hidden lg:block'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display font-bold text-base text-slate-900">
                    Saved Projects
                  </h2>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {savedProjects.length} stored locally on this device
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".zip,.json,.forma.json"
                    onChange={(e) => {
                      void handleImportFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                  <input
                    ref={codeFileInputRef}
                    type="file"
                    accept=".zip,application/zip"
                    onChange={(e) => {
                      void handleImportCodeFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                  <button
                    data-touch-target
                    type="button"
                    disabled={importing}
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5 text-blue-600" />
                    <span>{importing ? 'Importing...' : 'Import Forma'}</span>
                  </button>
                  <button
                    data-touch-target
                    type="button"
                    disabled={codeImporting}
                    onClick={() => codeFileInputRef.current?.click()}
                    className="min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Code2 className="w-3.5 h-3.5 text-violet-600" />
                    <span>{codeImporting ? 'Importing...' : 'Code ZIP'}</span>
                  </button>
                  <button
                    data-touch-target
                    type="button"
                    onClick={onCreateGisWorkspace}
                    className="min-h-[40px] px-3 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MapIcon className="w-3.5 h-3.5" />
                    <span>GIS Workspace</span>
                  </button>
                </div>
              </div>

              {importError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
                >
                  {importError}
                </div>
              )}
              {codeImportError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
                >
                  {codeImportError}
                </div>
              )}

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search projects..."
                  className="w-full min-h-[40px] pl-9 pr-3 rounded-lg border border-slate-300 bg-slate-50 focus:bg-white text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-600"
                />
              </div>

              <div className="space-y-2.5 max-h-[60vh] lg:max-h-[calc(100dvh-280px)] overflow-y-auto studio-scroll pr-0.5">
                {filteredProjects.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500">
                    {searchQuery.trim()
                      ? 'No saved projects match that search.'
                      : 'No saved UI projects yet. Create one to open the canvas.'}
                  </div>
                ) : (
                  filteredProjects.map((sp) => {
                    const isActive = sp.id === activeProjectId;
                    const canDelete = savedProjects.length > 1 && !isActive;
                    const confirmingDelete = pendingDeleteId === sp.id;
                    return (
                      <div
                        key={sp.id}
                        className={`rounded-xl border p-3.5 space-y-3 transition-colors ${
                          isActive
                            ? 'border-blue-600 bg-blue-50/40'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-semibold text-sm text-slate-900 truncate">
                              {sp.name}
                            </span>
                            {isActive && (
                              <span className="text-[10px] font-mono font-semibold text-blue-700 bg-blue-100 border border-blue-200 px-1.5 py-0.5 rounded shrink-0">
                                Active
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums truncate">
                            {sp.category} · {sp.pageCount}{' '}
                            {sp.pageCount === 1 ? 'page' : 'pages'} · Updated{' '}
                            {new Date(sp.updatedAt).toLocaleDateString()}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            data-touch-target
                            type="button"
                            onClick={() => onOpenExistingProject(sp.id)}
                            className="min-h-[38px] px-3 rounded-lg bg-[#181A1F] hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <FolderOpen className="w-3.5 h-3.5" />
                            <span>Open</span>
                          </button>

                          {onDuplicateSavedProject && (
                            <button
                              data-touch-target
                              type="button"
                              onClick={() => onDuplicateSavedProject(sp.id)}
                              className="min-h-[38px] px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              <span>Duplicate</span>
                            </button>
                          )}

                          {canDelete && !confirmingDelete && (
                            <button
                              data-touch-target
                              type="button"
                              onClick={() => setPendingDeleteId(sp.id)}
                              aria-label={`Delete ${sp.name}`}
                              className="min-h-[38px] px-2.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ml-auto"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          )}

                          {canDelete && confirmingDelete && (
                            <div className="flex items-center gap-1.5 ml-auto">
                              <button
                                data-touch-target
                                type="button"
                                onClick={() => setPendingDeleteId(null)}
                                className="min-h-[38px] px-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                data-touch-target
                                type="button"
                                onClick={() => {
                                  setPendingDeleteId(null);
                                  onDeleteSavedProject(sp.id);
                                }}
                                className="min-h-[38px] px-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                              >
                                Confirm
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {/* Create New Project Column */}
            <form
              onSubmit={handleCreateSubmit}
              className={`lg:col-span-7 bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-5 ${
                mobileTab === 'create' ? 'block' : 'hidden lg:block'
              }`}
            >
              <div>
                <h2 className="font-display font-bold text-base text-slate-900">
                  Create New Design Project
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure your frame, system, and starter screens — opens directly in the canvas.
                </p>
              </div>

              {/* Project Name & Description */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block text-xs font-semibold text-slate-700">
                  Project Name
                  <input
                    type="text"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder={`Project ${savedProjects.length + 1}`}
                    className="mt-1 w-full min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 outline-none focus:border-blue-600"
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-700">
                  Description (Optional)
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Short goal or product summary"
                    className="mt-1 w-full min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 outline-none focus:border-blue-600"
                  />
                </label>
              </div>

              {/* Starter Template Grid */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700">
                  Application Type &amp; Starter Layout
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {TEMPLATE_OPTIONS.map((item) => {
                    const Icon = item.icon;
                    const selected = template === item.id;
                    return (
                      <button
                        data-touch-target
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectTemplate(item.id)}
                        className={`text-left rounded-xl border p-3 transition-colors cursor-pointer flex flex-col gap-2 ${
                          selected
                            ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                        }`}
                      >
                        {item.isMapPreview ? (
                          <div className="w-full h-16 rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                            <img
                              src={mapThumb}
                              alt="GIS and map interface layout preview"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                                selected
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                            </span>
                            <span className="text-[10px] font-medium text-slate-500">
                              {item.category}
                            </span>
                          </div>
                        )}
                        <div>
                          <div className="text-xs font-semibold text-slate-900 leading-snug">
                            {item.title}
                          </div>
                          <div className="text-[11px] text-slate-500 leading-snug mt-0.5">
                            {item.description}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Target Platform & Orientation */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-8 space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700">Target Platform</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {PLATFORM_OPTIONS.map((p) => {
                      const Icon = p.icon;
                      const active = targetPlatform === p.id;
                      return (
                        <button
                          data-touch-target
                          key={p.id}
                          type="button"
                          onClick={() => handleSelectPlatform(p.id)}
                          className={`min-h-[44px] px-2.5 py-2 rounded-lg border text-xs font-semibold flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                            active
                              ? 'border-blue-600 bg-blue-50 text-blue-700'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{p.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="sm:col-span-4 space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700">Orientation</div>
                  <div className="grid grid-cols-2 gap-2">
                    {(['portrait', 'landscape'] as const).map((dir) => {
                      const active = orientation === dir;
                      return (
                        <button
                          data-touch-target
                          key={dir}
                          type="button"
                          onClick={() => setOrientation(dir)}
                          className={`min-h-[44px] px-2.5 rounded-lg border text-xs font-semibold capitalize cursor-pointer transition-colors ${
                            active
                              ? 'border-blue-600 bg-blue-50 text-blue-700'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {dir}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Design System, Theme, Accent */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                <label className="sm:col-span-5 block text-xs font-semibold text-slate-700">
                  Base Design System
                  <select
                    value={baseSystem}
                    onChange={(e) => setBaseSystem(e.target.value as BaseDesignSystem)}
                    className="mt-1 w-full min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 outline-none focus:border-blue-600"
                  >
                    {(Object.keys(DESIGN_SYSTEM_PRESETS) as BaseDesignSystem[]).map((key) => (
                      <option key={key} value={key}>
                        {DESIGN_SYSTEM_PRESETS[key].name}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="sm:col-span-3 space-y-1">
                  <div className="text-xs font-semibold text-slate-700">Theme</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['light', 'dark'] as const).map((mode) => (
                      <button
                        data-touch-target
                        key={mode}
                        type="button"
                        onClick={() => setThemeMode(mode)}
                        className={`min-h-[40px] rounded-lg border text-xs font-semibold capitalize cursor-pointer transition-colors ${
                          themeMode === mode
                            ? 'border-blue-600 bg-blue-50 text-blue-700'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="sm:col-span-4 space-y-1">
                  <div className="text-xs font-semibold text-slate-700">Primary Color</div>
                  <div className="flex items-center gap-2 min-h-[40px] flex-wrap">
                    {COLOR_SWATCHES.map((swatch) => {
                      const active = primaryColor === swatch.hex;
                      return (
                        <button
                          key={swatch.hex}
                          type="button"
                          onClick={() => setPrimaryColor(swatch.hex)}
                          aria-label={swatch.label}
                          title={swatch.label}
                          className={`w-7 h-7 rounded-md cursor-pointer transition-transform ${swatch.bgClass} ${
                            active
                              ? 'ring-2 ring-offset-2 ring-slate-900 scale-105'
                              : 'border border-black/10 hover:scale-105'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Starting Point */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700">Starting Point</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {STARTING_POINTS.map((sp) => {
                    const active = startingPoint === sp.id;
                    return (
                      <button
                        data-touch-target
                        key={sp.id}
                        type="button"
                        onClick={() => setStartingPoint(sp.id)}
                        className={`min-h-[44px] px-3 py-2 rounded-lg border text-left cursor-pointer transition-colors ${
                          active
                            ? 'border-blue-600 bg-blue-50 text-blue-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-xs font-semibold flex items-center gap-1.5">
                          {sp.id === 'ai' && <Sparkles className="w-3.5 h-3.5 text-blue-600" />}
                          <span>{sp.label}</span>
                        </div>
                        <div className="text-[11px] text-slate-500">{sp.detail}</div>
                      </button>
                    );
                  })}
                </div>

                {startingPoint === 'ai' && (
                  <textarea
                    rows={3}
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Describe the screens, audience, or layout goals to save with your project brief..."
                    className="w-full p-3 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 outline-none focus:border-blue-600"
                  />
                )}
              </div>

              {/* Primary CTA */}
              <div className="pt-2 border-t border-slate-200 flex items-center justify-end">
                <button
                  data-touch-target
                  type="submit"
                  className="w-full sm:w-auto min-h-[44px] px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <span>Create &amp; Open Canvas</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
