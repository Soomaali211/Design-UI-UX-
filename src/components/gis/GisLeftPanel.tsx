import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Compass,
  Database,
  Eye,
  EyeOff,
  FolderTree,
  Globe,
  Hexagon,
  Layers,
  ListTree,
  Map as MapIcon,
  MapPin,
  Palette,
  Plus,
  Ruler,
  Spline,
  SquareDashed,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import {
  GISApplicationType,
  GISCapabilityId,
  GISCoordinateSystem,
  GISGeometryType,
  GISLayer,
  GISLeftSection,
  GISMapLayout,
  GISProjectConfig,
  GISWorkspaceState,
  GISWorkspaceTool,
  ProjectState,
} from '../../types/studio';
import {
  GIS_APPLICATION_TYPES,
  GIS_BASEMAP_STYLES,
  GIS_CAPABILITIES,
  GIS_CRS_OPTIONS,
  GIS_MAP_LAYOUTS,
  GIS_MAP_PROVIDERS,
  gid,
} from '../../utils/gisDefaults';
import { StudioAction } from '../../utils/studioReducer';

interface Props {
  project: ProjectState;
  gis: GISProjectConfig;
  workspace: GISWorkspaceState;
  dispatch: React.Dispatch<StudioAction>;
  onUpdateWorkspace: (patch: Partial<GISWorkspaceState>) => void;
  onSetTool: (tool: GISWorkspaceTool) => void;
  onOpenImportModal: () => void;
  onZoomToLayer: (layer: GISLayer) => void;
}

const STYLE_PALETTES = [
  { name: 'Emerald Survey', fill: '#0D9488', stroke: '#0F766E' },
  { name: 'Cobalt Transit', fill: '#2563EB', stroke: '#1D4ED8' },
  { name: 'Amber Signal', fill: '#F59E0B', stroke: '#FFFFFF' },
  { name: 'Crimson Hazard', fill: '#EF4444', stroke: '#991B1B' },
  { name: 'Violet Parcel', fill: '#7C3AED', stroke: '#5B21B6' },
  { name: 'Slate Infra', fill: '#475569', stroke: '#1E293B' },
];

export function GisLeftPanel({
  project,
  gis,
  workspace,
  dispatch,
  onUpdateWorkspace,
  onSetTool,
  onOpenImportModal,
  onZoomToLayer,
}: Props) {
  const [newLayerName, setNewLayerName] = useState('');
  const [newLayerType, setNewLayerType] = useState<GISGeometryType>('Point');
  const draggingRef = useRef(false);

  const sections: { id: GISLeftSection; label: string; icon: typeof Layers }[] = [
    { id: 'layers', label: 'Layers', icon: Layers },
    { id: 'basemaps', label: 'Basemaps', icon: Globe },
    { id: 'data_sources', label: 'Data', icon: Database },
    { id: 'legend', label: 'Legend', icon: ListTree },
    { id: 'tools', label: 'Tools', icon: Wrench },
    { id: 'assets', label: 'Styles', icon: Palette },
    { id: 'structure', label: 'Config', icon: FolderTree },
  ];

  const sortedLayers = [...gis.layers].sort((a, b) => b.zIndex - a.zIndex);
  const selectedLayer =
    gis.layers.find((l) => l.id === workspace.selectedLayerId) || gis.layers[0] || null;

  const handleSelectSection = (id: GISLeftSection) => {
    if (workspace.leftOpen && workspace.leftSection === id) {
      onUpdateWorkspace({ leftOpen: false });
    } else {
      onUpdateWorkspace({ leftOpen: true, leftSection: id });
    }
  };

  const handleStartResize = (e: React.MouseEvent) => {
    e.preventDefault();
    draggingRef.current = true;
    const startX = e.clientX;
    const startW = workspace.leftWidth;

    const onMove = (ev: MouseEvent) => {
      if (!draggingRef.current) return;
      const nextW = Math.max(220, Math.min(380, startW + (ev.clientX - startX)));
      onUpdateWorkspace({ leftWidth: nextW });
    };
    const onUp = () => {
      draggingRef.current = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleAddLayer = () => {
    const maxZ = gis.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    const color =
      newLayerType === 'Polygon' ? '#0D9488' : newLayerType === 'LineString' ? '#2563EB' : '#F59E0B';
    const layer: GISLayer = {
      id: gid('layer'),
      name: newLayerName.trim() || `${newLayerType} Layer ${gis.layers.length + 1}`,
      description: `Editable ${newLayerType} vector layer`,
      geometryType: newLayerType,
      visible: true,
      opacity: newLayerType === 'Polygon' ? 0.72 : 1,
      zIndex: maxZ + 1,
      style: {
        fillColor: color,
        strokeColor: newLayerType === 'Point' ? '#FFFFFF' : color,
        strokeWidth: newLayerType === 'LineString' ? 3 : 2,
        radius: 7,
      },
      features: [],
    };
    dispatch({ type: 'ADD_GIS_LAYER', layer });
    onUpdateWorkspace({ selectedLayerId: layer.id, selectedFeatureId: null });
    setNewLayerName('');
  };

  const handleAddSampleLayer = (sample: 'hydro' | 'roads') => {
    const maxZ = gis.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    if (sample === 'hydro') {
      const layer: GISLayer = {
        id: gid('layer'),
        name: 'Hydro Monitoring Stations',
        description: 'Coastal hydrology & water table sensors',
        geometryType: 'Point',
        visible: true,
        opacity: 1,
        zIndex: maxZ + 1,
        style: { fillColor: '#0EA5E9', strokeColor: '#FFFFFF', strokeWidth: 2, radius: 7 },
        features: [
          {
            id: gid('feat'),
            geometryType: 'Point',
            coordinates: [gis.center[1] - 0.008, gis.center[0] + 0.006],
            properties: { name: 'Hydro Gauge North', flowRate: '18.4 L/s', status: 'Active' },
          },
          {
            id: gid('feat'),
            geometryType: 'Point',
            coordinates: [gis.center[1] + 0.009, gis.center[0] - 0.004],
            properties: { name: 'Tidal Salinity Buoy', salinityPpt: 34.8, status: 'Active' },
          },
        ],
      };
      dispatch({ type: 'ADD_GIS_LAYER', layer });
      onUpdateWorkspace({ selectedLayerId: layer.id });
    } else {
      const layer: GISLayer = {
        id: gid('layer'),
        name: 'Emergency Access Routes',
        description: 'Priority response & logistics corridors',
        geometryType: 'LineString',
        visible: true,
        opacity: 0.92,
        zIndex: maxZ + 1,
        style: { fillColor: '#EF4444', strokeColor: '#EF4444', strokeWidth: 3.5, radius: 5, dashed: true },
        features: [
          {
            id: gid('feat'),
            geometryType: 'LineString',
            coordinates: [
              [gis.center[1] - 0.012, gis.center[0] - 0.006],
              [gis.center[1], gis.center[0] + 0.002],
              [gis.center[1] + 0.014, gis.center[0] + 0.005],
            ],
            properties: { name: 'Priority Evacuation Spine', class: 'Primary', status: 'Cleared' },
          },
        ],
      };
      dispatch({ type: 'ADD_GIS_LAYER', layer });
      onUpdateWorkspace({ selectedLayerId: layer.id });
    }
  };

  const toggleCapability = (cap: GISCapabilityId) => {
    const exists = gis.enabledGISFeatures.includes(cap);
    const next = exists
      ? gis.enabledGISFeatures.filter((c) => c !== cap)
      : [...gis.enabledGISFeatures, cap];
    dispatch({
      type: 'UPDATE_GIS_CONFIG',
      patch: {
        enabledGISFeatures: next,
        offlineSupport: next.includes('offline_maps'),
        gpsSupport: next.includes('gps_geolocation'),
      },
    });
  };

  const hasCap = (cap: GISCapabilityId) => gis.enabledGISFeatures.includes(cap);

  return (
    <aside className="flex h-full shrink-0 bg-white border-r border-slate-200 z-20 relative">
      {/* Slim 48px Icon Rail */}
      <nav
        aria-label="GIS Navigation"
        className="w-12 bg-slate-950 border-r border-slate-800 flex flex-col items-center py-2 gap-1 shrink-0"
      >
        {sections.map((sec) => {
          const Icon = sec.icon;
          const active = workspace.leftOpen && workspace.leftSection === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => handleSelectSection(sec.id)}
              title={sec.label}
              className={`w-9 h-9 rounded-lg flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[9px] font-medium leading-none">{sec.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Expandable Drawer */}
      {workspace.leftOpen && (
        <div
          style={{ width: workspace.leftWidth }}
          className="h-full flex flex-col bg-white overflow-hidden relative"
        >
          <div className="h-9 px-3 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50/70">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
              {sections.find((s) => s.id === workspace.leftSection)?.label}
            </span>
            <span className="text-[11px] text-slate-500 tabular-nums">
              {gis.layers.length} layers
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {/* 1. LAYERS */}
            {workspace.leftSection === 'layers' && (
              <>
                <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2">
                  <div className="text-[11px] font-semibold text-slate-700">Add Spatial Layer</div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={newLayerName}
                      onChange={(e) => setNewLayerName(e.target.value)}
                      placeholder="New layer name..."
                      className="flex-1 min-w-0 px-2 py-1 text-xs rounded border border-slate-300 bg-white focus:outline-none focus:border-emerald-500"
                    />
                    <select
                      value={newLayerType}
                      onChange={(e) => setNewLayerType(e.target.value as GISGeometryType)}
                      className="px-1.5 py-1 text-xs rounded border border-slate-300 bg-white"
                    >
                      <option value="Point">Point</option>
                      <option value="LineString">Line</option>
                      <option value="Polygon">Polygon</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddLayer}
                    className="w-full py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create Layer</span>
                  </button>
                </div>

                <div className="space-y-1.5">
                  {sortedLayers.map((layer) => {
                    const isSelected = workspace.selectedLayerId === layer.id;
                    return (
                      <div
                        key={layer.id}
                        onClick={() =>
                          onUpdateWorkspace({ selectedLayerId: layer.id, selectedFeatureId: null })
                        }
                        className={`p-2 rounded-lg border cursor-pointer transition-colors ${
                          isSelected
                            ? 'border-emerald-500 bg-emerald-50/50'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-3 h-3 rounded-xs shrink-0 border border-slate-400/50"
                              style={{ backgroundColor: layer.style.fillColor }}
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 truncate">
                                {layer.name}
                              </div>
                              <div className="text-[10px] text-slate-500 tabular-nums">
                                {layer.geometryType} · {layer.features.length} features
                              </div>
                            </div>
                          </div>

                          <div
                            className="flex items-center gap-0.5 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              title={layer.visible ? 'Hide layer' : 'Show layer'}
                              onClick={() =>
                                dispatch({
                                  type: 'UPDATE_GIS_LAYER',
                                  layerId: layer.id,
                                  patch: { visible: !layer.visible },
                                })
                              }
                              className="p-1 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                            >
                              {layer.visible ? (
                                <Eye className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                              )}
                            </button>
                            <button
                              type="button"
                              title="Zoom to layer"
                              onClick={() => onZoomToLayer(layer)}
                              className="p-1 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                            >
                              <Compass className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Move layer up"
                              onClick={() =>
                                dispatch({
                                  type: 'REORDER_GIS_LAYER',
                                  layerId: layer.id,
                                  direction: 'up',
                                })
                              }
                              className="p-1 rounded text-slate-400 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              title="Move layer down"
                              onClick={() =>
                                dispatch({
                                  type: 'REORDER_GIS_LAYER',
                                  layerId: layer.id,
                                  direction: 'down',
                                })
                              }
                              className="p-1 rounded text-slate-400 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            {gis.layers.length > 1 && (
                              <button
                                type="button"
                                title="Delete layer"
                                onClick={() => dispatch({ type: 'DELETE_GIS_LAYER', layerId: layer.id })}
                                className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div
                          className="mt-2 flex items-center gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="text-[10px] text-slate-500 w-11">Opacity</span>
                          <input
                            type="range"
                            min={0.1}
                            max={1}
                            step={0.05}
                            value={layer.opacity}
                            onChange={(e) =>
                              dispatch({
                                type: 'UPDATE_GIS_LAYER',
                                layerId: layer.id,
                                patch: { opacity: parseFloat(e.target.value) },
                              })
                            }
                            className="flex-1 accent-emerald-600 h-1"
                          />
                          <span className="text-[10px] text-slate-600 tabular-nums w-8 text-right">
                            {Math.round(layer.opacity * 100)}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* 2. BASEMAPS */}
            {workspace.leftSection === 'basemaps' && (
              <div className="space-y-3">
                <div>
                  <div className="text-[11px] font-semibold text-slate-700 mb-1.5">
                    Map Provider
                  </div>
                  <div className="space-y-1.5">
                    {GIS_MAP_PROVIDERS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          dispatch({ type: 'UPDATE_GIS_CONFIG', patch: { mapProvider: p.id } })
                        }
                        className={`w-full text-left p-2 rounded-lg border cursor-pointer ${
                          gis.mapProvider === p.id
                            ? 'border-emerald-500 bg-emerald-50/50'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="text-xs font-semibold text-slate-900">{p.label}</div>
                        <div className="text-[10px] text-slate-500">{p.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {(gis.mapProvider === 'custom' || gis.basemapStyle === 'custom') && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Custom Tile URL ({'{z}/{x}/{y}'})
                    </label>
                    <input
                      type="text"
                      value={gis.customTileUrl || ''}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_GIS_CONFIG',
                          patch: { customTileUrl: e.target.value },
                        })
                      }
                      placeholder="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                      className="w-full px-2 py-1.5 text-xs rounded border border-slate-300 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                )}

                <div>
                  <div className="text-[11px] font-semibold text-slate-700 mb-1.5">
                    Basemap Style
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {GIS_BASEMAP_STYLES.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() =>
                          dispatch({ type: 'UPDATE_GIS_CONFIG', patch: { basemapStyle: b.id } })
                        }
                        className={`p-2 rounded-lg border text-left flex items-center gap-2 cursor-pointer ${
                          gis.basemapStyle === b.id
                            ? 'border-emerald-500 bg-emerald-50/50'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded border border-slate-300 shrink-0"
                          style={{ backgroundColor: b.swatch }}
                        />
                        <span className="text-xs font-medium text-slate-800 truncate">
                          {b.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 3. DATA SOURCES */}
            {workspace.leftSection === 'data_sources' && (
              <div className="space-y-3">
                {hasCap('geospatial_data_import') && (
                  <button
                    type="button"
                    onClick={onOpenImportModal}
                    className="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Import GeoJSON Dataset</span>
                  </button>
                )}

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-700">
                    Load Sample Geospatial Layers
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddSampleLayer('hydro')}
                    className="w-full text-left p-2.5 rounded-lg border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/30 cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-slate-900">
                      + Hydro Monitoring Stations
                    </div>
                    <div className="text-[10px] text-slate-500">
                      2 Point telemetry stations near current map center
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddSampleLayer('roads')}
                    className="w-full text-left p-2.5 rounded-lg border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/30 cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-slate-900">
                      + Emergency Access Routes
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Dashed LineString corridor across active extent
                    </div>
                  </button>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1 text-xs">
                  <div className="font-semibold text-slate-800">Active Spatial Dataset</div>
                  <div className="text-[11px] text-slate-600 tabular-nums">
                    CRS: {gis.coordinateReferenceSystem}
                    {gis.coordinateReferenceSystem === 'custom' && gis.customCrsCode
                      ? ` (${gis.customCrsCode})`
                      : ''}
                  </div>
                  <div className="text-[11px] text-slate-600 tabular-nums">
                    Total Features:{' '}
                    {gis.layers.reduce((sum, l) => sum + l.features.length, 0)}
                  </div>
                </div>
              </div>
            )}

            {/* 4. MAP LEGEND */}
            {workspace.leftSection === 'legend' && (
              <div className="space-y-2">
                <div className="text-[11px] text-slate-500">
                  Live cartographic legend of visible layers.
                </div>
                {sortedLayers
                  .filter((l) => l.visible)
                  .map((layer) => (
                    <div
                      key={layer.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-200"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {layer.geometryType === 'Point' && (
                          <span
                            className="w-3.5 h-3.5 rounded-full border-2 shrink-0"
                            style={{
                              backgroundColor: layer.style.fillColor,
                              borderColor: layer.style.strokeColor,
                            }}
                          />
                        )}
                        {layer.geometryType === 'LineString' && (
                          <span
                            className="w-5 h-1 rounded-full shrink-0"
                            style={{ backgroundColor: layer.style.strokeColor }}
                          />
                        )}
                        {layer.geometryType === 'Polygon' && (
                          <span
                            className="w-4 h-3.5 rounded-xs border-2 shrink-0"
                            style={{
                              backgroundColor: `${layer.style.fillColor}66`,
                              borderColor: layer.style.strokeColor,
                            }}
                          />
                        )}
                        <span className="text-xs font-medium text-slate-800 truncate">
                          {layer.name}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                        {layer.features.length}
                      </span>
                    </div>
                  ))}
              </div>
            )}

            {/* 5. GIS TOOLS */}
            {workspace.leftSection === 'tools' && (
              <div className="space-y-2.5">
                <div className="text-[11px] text-slate-500">
                  Select an interactive map tool. Drawings save into the selected layer or create
                  a matching layer automatically.
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {hasCap('point_drawing') && (
                    <button
                      type="button"
                      onClick={() => onSetTool('draw_point')}
                      className={`p-2.5 rounded-lg border text-left flex items-center gap-2.5 cursor-pointer ${
                        workspace.activeTool === 'draw_point'
                          ? 'border-emerald-500 bg-emerald-50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-slate-900">Draw Point</div>
                        <div className="text-[10px] text-slate-500">Click map to place marker</div>
                      </div>
                    </button>
                  )}
                  {hasCap('line_drawing') && (
                    <button
                      type="button"
                      onClick={() => onSetTool('draw_line')}
                      className={`p-2.5 rounded-lg border text-left flex items-center gap-2.5 cursor-pointer ${
                        workspace.activeTool === 'draw_line'
                          ? 'border-emerald-500 bg-emerald-50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <Spline className="w-4 h-4 text-blue-600 shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-slate-900">Draw LineString</div>
                        <div className="text-[10px] text-slate-500">Click vertices, finish sketch</div>
                      </div>
                    </button>
                  )}
                  {hasCap('polygon_drawing') && (
                    <button
                      type="button"
                      onClick={() => onSetTool('draw_polygon')}
                      className={`p-2.5 rounded-lg border text-left flex items-center gap-2.5 cursor-pointer ${
                        workspace.activeTool === 'draw_polygon'
                          ? 'border-emerald-500 bg-emerald-50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <Hexagon className="w-4 h-4 text-teal-600 shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-slate-900">Draw Polygon</div>
                        <div className="text-[10px] text-slate-500">Trace boundary &amp; close</div>
                      </div>
                    </button>
                  )}
                  {hasCap('distance_measurement') && (
                    <button
                      type="button"
                      onClick={() => onSetTool('measure_distance')}
                      className={`p-2.5 rounded-lg border text-left flex items-center gap-2.5 cursor-pointer ${
                        workspace.activeTool === 'measure_distance'
                          ? 'border-emerald-500 bg-emerald-50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <Ruler className="w-4 h-4 text-amber-600 shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-slate-900">
                          Measure Distance
                        </div>
                        <div className="text-[10px] text-slate-500">Geodesic m / km path</div>
                      </div>
                    </button>
                  )}
                  {hasCap('area_measurement') && (
                    <button
                      type="button"
                      onClick={() => onSetTool('measure_area')}
                      className={`p-2.5 rounded-lg border text-left flex items-center gap-2.5 cursor-pointer ${
                        workspace.activeTool === 'measure_area'
                          ? 'border-emerald-500 bg-emerald-50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <SquareDashed className="w-4 h-4 text-violet-600 shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-slate-900">Measure Area</div>
                        <div className="text-[10px] text-slate-500">Calculate m² / ha / km²</div>
                      </div>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* 6. ASSETS / SYMBOLOGY */}
            {workspace.leftSection === 'assets' && (
              <div className="space-y-3">
                <div className="text-[11px] text-slate-500">
                  Apply a cartographic color palette to{' '}
                  <span className="font-semibold text-slate-800">
                    {selectedLayer?.name || 'selected layer'}
                  </span>
                  .
                </div>
                <div className="space-y-1.5">
                  {STYLE_PALETTES.map((pal) => (
                    <button
                      key={pal.name}
                      type="button"
                      disabled={!selectedLayer}
                      onClick={() => {
                        if (!selectedLayer) return;
                        dispatch({
                          type: 'UPDATE_GIS_LAYER',
                          layerId: selectedLayer.id,
                          patch: {
                            style: {
                              ...selectedLayer.style,
                              fillColor: pal.fill,
                              strokeColor:
                                selectedLayer.geometryType === 'Point' ? '#FFFFFF' : pal.stroke,
                            },
                          },
                        });
                      }}
                      className="w-full p-2 rounded-lg border border-slate-200 hover:border-emerald-400 flex items-center justify-between cursor-pointer disabled:opacity-40"
                    >
                      <span className="text-xs font-medium text-slate-800">{pal.name}</span>
                      <div className="flex items-center gap-1">
                        <span
                          className="w-4 h-4 rounded-full border border-slate-300"
                          style={{ backgroundColor: pal.fill }}
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-slate-300"
                          style={{ backgroundColor: pal.stroke }}
                        />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 7. PROJECT STRUCTURE & GIS CONFIG */}
            {workspace.leftSection === 'structure' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Project Name
                  </label>
                  <input
                    type="text"
                    value={project.metadata.name}
                    onChange={(e) =>
                      dispatch({ type: 'UPDATE_METADATA', patch: { name: e.target.value } })
                    }
                    className="w-full px-2 py-1.5 text-xs rounded border border-slate-300 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    GIS Application Type
                  </label>
                  <select
                    value={gis.gisApplicationType}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_GIS_CONFIG',
                        patch: { gisApplicationType: e.target.value as GISApplicationType },
                      })
                    }
                    className="w-full px-2 py-1.5 text-xs rounded border border-slate-300 bg-white"
                  >
                    {GIS_APPLICATION_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Map Workspace Layout
                  </label>
                  <select
                    value={gis.mapLayout}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_GIS_CONFIG',
                        patch: { mapLayout: e.target.value as GISMapLayout },
                      })
                    }
                    className="w-full px-2 py-1.5 text-xs rounded border border-slate-300 bg-white"
                  >
                    {GIS_MAP_LAYOUTS.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Coordinate Reference System
                  </label>
                  <select
                    value={gis.coordinateReferenceSystem}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_GIS_CONFIG',
                        patch: {
                          coordinateReferenceSystem: e.target.value as GISCoordinateSystem,
                        },
                      })
                    }
                    className="w-full px-2 py-1.5 text-xs rounded border border-slate-300 bg-white"
                  >
                    {GIS_CRS_OPTIONS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-slate-700 mb-1.5">
                    Enabled GIS Capabilities
                  </div>
                  <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
                    {GIS_CAPABILITIES.map((cap) => {
                      const active = hasCap(cap.id);
                      return (
                        <label
                          key={cap.id}
                          className="flex items-center gap-2 text-xs text-slate-700 py-0.5 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={() => toggleCapability(cap.id)}
                            className="accent-emerald-600 rounded"
                          />
                          <span>{cap.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Drag-to-resize handle */}
          <div
            onMouseDown={handleStartResize}
            title="Resize left panel"
            className="absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-emerald-500/60 transition-colors"
          />
        </div>
      )}
    </aside>
  );
}
