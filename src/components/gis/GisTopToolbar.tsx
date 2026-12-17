import { useState } from 'react';
import {
  Check,
  Compass,
  Crosshair,
  Download,
  FolderOpen,
  Hand,
  Hexagon,
  Info,
  Layers,
  MapPin,
  Maximize2,
  MousePointer,
  PanelBottom,
  PanelLeft,
  PanelRight,
  Plus,
  Redo2,
  RotateCcw,
  Ruler,
  Save,
  Search,
  Settings,
  Spline,
  SquareDashed,
  Trash2,
  Undo2,
  Upload,
  WifiOff,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  GISProjectConfig,
  GISWorkspaceState,
  GISWorkspaceTool,
  ProjectState,
  SavedProjectSummary,
} from '../../types/studio';
import { GIS_BASEMAP_STYLES, GIS_MAP_LAYOUTS } from '../../utils/gisDefaults';
import { SomaliHelpText } from '../SomaliHelpText';

interface Props {
  project: ProjectState;
  gis: GISProjectConfig;
  workspace: GISWorkspaceState;
  savedProjects: SavedProjectSummary[];
  canUndo: boolean;
  canRedo: boolean;
  saveFlash: boolean;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  onSearchSubmit: () => void;
  onUpdateWorkspace: (patch: Partial<GISWorkspaceState>) => void;
  onResetWorkspaceLayout: () => void;
  onSetTool: (tool: GISWorkspaceTool) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFullExtent: () => void;
  onTriggerGps: () => void;
  onOpenImportModal: () => void;
  onOpenExportModal: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onSaveProject: () => void;
  onOpenNewProjectHub: () => void;
  onLoadProject: (id: string) => void;
  onDeleteSavedProject: (id: string) => void;
  onOpenHandoff: () => void;
  onOpenSettings?: () => void;
}

export function GisTopToolbar({
  project,
  gis,
  workspace,
  savedProjects,
  canUndo,
  canRedo,
  saveFlash,
  searchQuery,
  onSearchQueryChange,
  onSearchSubmit,
  onUpdateWorkspace,
  onResetWorkspaceLayout,
  onSetTool,
  onZoomIn,
  onZoomOut,
  onFullExtent,
  onTriggerGps,
  onOpenImportModal,
  onOpenExportModal,
  onUndo,
  onRedo,
  onSaveProject,
  onOpenNewProjectHub,
  onLoadProject,
  onDeleteSavedProject,
  onOpenHandoff,
  onOpenSettings,
}: Props) {
  const [projectsMenuOpen, setProjectsMenuOpen] = useState(false);

  const hasCap = (cap: GISProjectConfig['enabledGISFeatures'][number]) =>
    gis.enabledGISFeatures.includes(cap);

  const isMobileGis = gis.gisApplicationType === 'mobile_gis';
  const btnMinH = isMobileGis ? 'min-h-[40px]' : 'h-7';

  const basemapLabel =
    GIS_BASEMAP_STYLES.find((b) => b.id === gis.basemapStyle)?.label || gis.basemapStyle;
  const layoutLabel =
    GIS_MAP_LAYOUTS.find((l) => l.id === gis.mapLayout)?.label || gis.mapLayout;

  const toolItems: {
    id: GISWorkspaceTool;
    label: string;
    icon: typeof MousePointer;
    enabled: boolean;
  }[] = [
    { id: 'select', label: 'Select', icon: MousePointer, enabled: true },
    { id: 'pan', label: 'Pan', icon: Hand, enabled: true },
    { id: 'identify', label: 'Identify', icon: Info, enabled: true },
    { id: 'draw_point', label: 'Point', icon: MapPin, enabled: hasCap('point_drawing') },
    { id: 'draw_line', label: 'Line', icon: Spline, enabled: hasCap('line_drawing') },
    { id: 'draw_polygon', label: 'Polygon', icon: Hexagon, enabled: hasCap('polygon_drawing') },
    {
      id: 'measure_distance',
      label: 'Distance',
      icon: Ruler,
      enabled: hasCap('distance_measurement'),
    },
    {
      id: 'measure_area',
      label: 'Area',
      icon: SquareDashed,
      enabled: hasCap('area_measurement'),
    },
  ];

  return (
    <header className="bg-slate-950 text-slate-100 border-b border-slate-800 shrink-0 select-none z-30">
      {/* Row 1: Studio Brand, Project Switcher, Spatial Search, Status & Export */}
      <div className="min-h-11 px-2.5 sm:px-3 py-1 flex items-center justify-between gap-2 border-b border-slate-800/80 overflow-x-auto studio-scroll">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-emerald-600 flex items-center justify-center shrink-0">
            <Compass className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0 flex items-center gap-2">
            <span className="font-display font-bold text-xs tracking-tight text-white whitespace-nowrap">
              {project.metadata.name}
            </span>
            <span className="hidden md:inline text-[11px] text-slate-400 truncate">
              {layoutLabel} · {basemapLabel} · {gis.coordinateReferenceSystem}
            </span>
          </div>

          <div className="relative ml-1 shrink-0">
            <button
              type="button"
              onClick={() => setProjectsMenuOpen((v) => !v)}
              className="px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-[11px] font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Projects</span>
            </button>

            {projectsMenuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setProjectsMenuOpen(false)} />
                <div className="absolute left-0 top-9 w-72 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-2 z-50">
                  <div className="flex items-center justify-between px-2 py-1.5 border-b border-slate-800 mb-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Saved Projects
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setProjectsMenuOpen(false);
                        onOpenNewProjectHub();
                      }}
                      className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>New Project</span>
                    </button>
                  </div>

                  <div className="max-h-56 overflow-y-auto space-y-1">
                    {savedProjects.map((sp) => (
                      <div
                        key={sp.id}
                        className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-xs ${
                          sp.id === project.metadata.id
                            ? 'bg-emerald-950/70 border border-emerald-700/60 text-emerald-100'
                            : 'hover:bg-slate-800 text-slate-200'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onLoadProject(sp.id);
                            setProjectsMenuOpen(false);
                          }}
                          className="flex-1 text-left min-w-0 cursor-pointer"
                        >
                          <div className="font-semibold truncate">{sp.name}</div>
                          <div className="text-[10px] text-slate-400 truncate">{sp.category}</div>
                        </button>
                        {savedProjects.length > 1 && sp.id !== project.metadata.id && (
                          <button
                            type="button"
                            onClick={() => onDeleteSavedProject(sp.id)}
                            title="Delete project"
                            className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenNewProjectHub}
            className="hidden sm:flex px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-[11px] font-medium text-slate-200 items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3 h-3 text-emerald-400" />
            <span>New</span>
          </button>
        </div>

        {/* Spatial Search */}
        {hasCap('spatial_search') && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchSubmit();
            }}
            className="hidden lg:flex items-center flex-1 max-w-xs bg-slate-900 border border-slate-700/80 rounded-lg px-2.5 h-7 focus-within:border-emerald-500"
          >
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0 mr-2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Search feature, parcel, or lat,lng..."
              className="w-full bg-transparent text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchQueryChange('')}
                className="text-[10px] text-slate-400 hover:text-slate-200 ml-1 cursor-pointer"
              >
                Clear
              </button>
            )}
          </form>
        )}

        {/* Right Primary Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo"
            className="p-1.5 rounded-md text-slate-300 hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo"
            className="p-1.5 rounded-md text-slate-300 hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          {hasCap('offline_maps') && (
            <button
              type="button"
              onClick={() => onUpdateWorkspace({ offlinePreview: !workspace.offlinePreview })}
              title="Show a vector-only preview; map tiles are not downloaded or cached."
              className={`px-2 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer border ${
                workspace.offlinePreview
                  ? 'bg-amber-950/70 border-amber-600/70 text-amber-200'
                  : 'bg-slate-900 border-slate-700/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <WifiOff className="w-3 h-3" />
              <span className="hidden md:inline">
                {workspace.offlinePreview ? 'Vector Preview' : 'Basemap On'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onSaveProject}
            className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-[11px] font-semibold text-slate-100 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {saveFlash ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300">Saved</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5 text-slate-300" />
                <span className="hidden sm:inline">Save</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenHandoff}
            className="min-h-[36px] sm:min-h-0 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Export &amp; Specs
          </button>

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              title="Settings, Storage & Updates"
              className="min-h-[36px] sm:min-h-0 p-1.5 sm:px-2 sm:py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-slate-300" />
              <span className="hidden lg:inline text-[11px] font-medium">Settings</span>
            </button>
          )}
        </div>
      </div>

      <div className="px-3 py-1 bg-slate-900/90 border-b border-slate-800">
        <SomaliHelpText helpId="gis_workspace" className="text-slate-400" />
      </div>
      {/* Row 2: GIS Tools, Map Navigation, Data Actions & Panel Toggles */}
      <div className="min-h-9 px-3 py-1 flex items-center justify-between gap-2 overflow-x-auto bg-slate-900/90">
        {/* Interactive GIS Tool Strip */}
        <div className="flex items-center gap-1 shrink-0">
          {toolItems
            .filter((t) => t.enabled)
            .map((tool) => {
              const Icon = tool.icon;
              const active = workspace.activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onSetTool(tool.id)}
                  title={tool.label}
                  className={`${btnMinH} px-2 rounded-md text-[11px] font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tool.label}</span>
                </button>
              );
            })}

          <div className="w-px h-4 bg-slate-700 mx-1 shrink-0" />

          {/* Map Navigation Controls */}
          <button
            type="button"
            onClick={onZoomIn}
            title="Zoom In"
            className={`${btnMinH} px-2 rounded-md text-slate-300 hover:bg-slate-800 hover:text-white flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer`}
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onZoomOut}
            title="Zoom Out"
            className={`${btnMinH} px-2 rounded-md text-slate-300 hover:bg-slate-800 hover:text-white flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer`}
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onFullExtent}
            title="Full Extent"
            className={`${btnMinH} px-2 rounded-md text-[11px] font-medium text-slate-300 hover:bg-slate-800 hover:text-white flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Full Extent</span>
          </button>

          {hasCap('gps_geolocation') && (
            <button
              type="button"
              onClick={onTriggerGps}
              title="Locate GPS Position"
              className={`${btnMinH} px-2 rounded-md text-[11px] font-medium text-emerald-300 hover:bg-emerald-950/60 border border-emerald-700/50 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>GPS</span>
            </button>
          )}
        </div>

        {/* Data & Workspace Controls */}
        <div className="flex items-center gap-1 shrink-0">
          {hasCap('geospatial_data_import') && (
            <button
              type="button"
              onClick={onOpenImportModal}
              className={`${btnMinH} px-2 rounded-md text-[11px] font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-700 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer`}
            >
              <Upload className="w-3.5 h-3.5 text-emerald-400" />
              <span>Import</span>
            </button>
          )}

          {hasCap('map_export') && (
            <button
              type="button"
              onClick={onOpenExportModal}
              className={`${btnMinH} px-2 rounded-md text-[11px] font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-700 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer`}
            >
              <Download className="w-3.5 h-3.5 text-sky-400" />
              <span>Export Map</span>
            </button>
          )}

          <div className="w-px h-4 bg-slate-700 mx-1 shrink-0" />

          <button
            type="button"
            onClick={() => onUpdateWorkspace({ leftOpen: !workspace.leftOpen })}
            title="Toggle Left Layers & Tools Panel"
            className={`${btnMinH} px-2 rounded-md text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
              workspace.leftOpen
                ? 'bg-slate-800 text-emerald-300'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <PanelLeft className="w-3.5 h-3.5" />
            <Layers className="w-3 h-3 hidden xl:inline" />
          </button>

          <button
            type="button"
            onClick={() => onUpdateWorkspace({ bottomOpen: !workspace.bottomOpen })}
            title="Toggle Bottom Attribute & Data Panel"
            className={`${btnMinH} px-2 rounded-md text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
              workspace.bottomOpen
                ? 'bg-slate-800 text-emerald-300'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <PanelBottom className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onUpdateWorkspace({ rightOpen: !workspace.rightOpen })}
            title="Toggle Right Properties Inspector"
            className={`${btnMinH} px-2 rounded-md text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
              workspace.rightOpen
                ? 'bg-slate-800 text-emerald-300'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <PanelRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onResetWorkspaceLayout}
            title="Reset Panel Layout"
            className={`${btnMinH} px-1.5 rounded-md text-slate-400 hover:bg-slate-800 hover:text-slate-200 flex items-center shrink-0 cursor-pointer`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
