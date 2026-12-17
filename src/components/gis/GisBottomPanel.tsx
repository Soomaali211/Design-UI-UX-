import { useMemo, useRef, useState } from 'react';
import { SomaliHelpText } from '../SomaliHelpText';
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  Download,
  GitBranch,
  Layers,
  MapPin,
  Search,
  Table2,
  X,
} from 'lucide-react';
import {
  GISBottomTab,
  GISLayer,
  GISProjectConfig,
  GISWorkspaceState,
  ProjectState,
} from '../../types/studio';
import {
  exportLayersAsGeoJSON,
  getFeatureCentroid,
  getFeatureMetrics,
  GIS_APPLICATION_TYPES,
  GIS_MAP_LAYOUTS,
  toUTM,
  toWebMercator,
} from '../../utils/gisDefaults';
import { StudioAction } from '../../utils/studioReducer';

interface Props {
  project: ProjectState;
  gis: GISProjectConfig;
  workspace: GISWorkspaceState;
  dispatch: React.Dispatch<StudioAction>;
  onUpdateWorkspace: (patch: Partial<GISWorkspaceState>) => void;
  onFlyTo: (lat: number, lng: number, zoom?: number) => void;
}

export function GisBottomPanel({
  project,
  gis,
  workspace,
  dispatch,
  onUpdateWorkspace,
  onFlyTo,
}: Props) {
  const [tableFilter, setTableFilter] = useState('');
  const [layerFilterId, setLayerFilterId] = useState<string>('all');
  const draggingRef = useRef(false);

  const hasAttributeTable = gis.enabledGISFeatures.includes('attribute_tables');

  const tabs: { id: GISBottomTab; label: string; icon: typeof Table2; visible: boolean }[] = [
    { id: 'attribute_table', label: 'Attribute Table', icon: Table2, visible: hasAttributeTable },
    { id: 'coordinates', label: 'Coordinates', icon: MapPin, visible: true },
    { id: 'layer_info', label: 'Layer Information', icon: Layers, visible: true },
    { id: 'validation', label: 'Validation', icon: CheckCircle2, visible: true },
    { id: 'user_flow', label: 'User Flow', icon: GitBranch, visible: true },
  ];

  const rows = useMemo(() => {
    const q = tableFilter.trim().toLowerCase();
    const list: {
      layer: GISLayer;
      featureId: string;
      name: string;
      status: string;
      geometryType: string;
      metrics: string;
      centroid: [number, number];
    }[] = [];

    for (const layer of gis.layers) {
      if (layerFilterId !== 'all' && layer.id !== layerFilterId) continue;
      for (const feat of layer.features) {
        const name = String(feat.properties.name || feat.id);
        const status = String(feat.properties.status || 'Active');
        const serialized = `${layer.name} ${name} ${status} ${JSON.stringify(feat.properties)}`.toLowerCase();
        if (q && !serialized.includes(q)) continue;
        list.push({
          layer,
          featureId: feat.id,
          name,
          status,
          geometryType: feat.geometryType,
          metrics: getFeatureMetrics(feat).summary,
          centroid: getFeatureCentroid(feat),
        });
      }
    }
    return list;
  }, [gis.layers, layerFilterId, tableFilter]);

  const validationChecks = useMemo(() => {
    const totalFeatures = gis.layers.reduce((sum, l) => sum + l.features.length, 0);
    const visibleLayers = gis.layers.filter((l) => l.visible).length;
    return [
      {
        label: 'Coordinate Reference System Configured',
        ok: Boolean(gis.coordinateReferenceSystem),
        detail: `${gis.coordinateReferenceSystem}${gis.customCrsCode ? ` (${gis.customCrsCode})` : ''}`,
      },
      {
        label: 'At Least One Visible Vector Layer',
        ok: visibleLayers > 0,
        detail: `${visibleLayers} of ${gis.layers.length} layers active`,
      },
      {
        label: 'Geospatial Features Populated',
        ok: totalFeatures > 0,
        detail: `${totalFeatures} mapped feature(s)`,
      },
      {
        label: 'Basemap Tile Configuration Valid',
        ok:
          gis.mapProvider !== 'custom' ||
          Boolean(gis.customTileUrl && gis.customTileUrl.includes('{z}')),
        detail:
          gis.mapProvider === 'custom'
            ? gis.customTileUrl || 'Custom tile template URL needed'
            : `${gis.mapProvider.toUpperCase()} · ${gis.basemapStyle}`,
      },
      {
        label: 'Basemap / Vector Preview',
        ok: true,
        detail: gis.offlineSupport
          ? 'Vector-only preview is available; basemap tiles are not downloaded or cached.'
          : 'Online basemap tiles are streamed; no offline tile cache is configured.',
      },
    ];
  }, [gis]);

  if (!workspace.bottomOpen) return null;

  const handleStartResize = (e: React.MouseEvent) => {
    e.preventDefault();
    draggingRef.current = true;
    const startY = e.clientY;
    const startH = workspace.bottomHeight;

    const onMove = (ev: MouseEvent) => {
      if (!draggingRef.current) return;
      const nextH = Math.max(150, Math.min(420, startH + (startY - ev.clientY)));
      onUpdateWorkspace({ bottomHeight: nextH });
    };
    const onUp = () => {
      draggingRef.current = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const downloadLayerGeoJson = (layer: GISLayer) => {
    const content = exportLayersAsGeoJSON([layer], `${project.metadata.name}-${layer.name}`);
    const blob = new Blob([content], { type: 'application/geo+json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${layer.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.geojson`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeLat = workspace.cursorCoord ? workspace.cursorCoord.lat : gis.center[0];
  const activeLng = workspace.cursorCoord ? workspace.cursorCoord.lng : gis.center[1];
  const merc = toWebMercator(activeLat, activeLng);
  const utm = toUTM(activeLat, activeLng);

  const gisTypeLabel =
    GIS_APPLICATION_TYPES.find((t) => t.id === gis.gisApplicationType)?.label ||
    gis.gisApplicationType;
  const layoutLabel =
    GIS_MAP_LAYOUTS.find((l) => l.id === gis.mapLayout)?.label || gis.mapLayout;

  return (
    <section
      style={{ height: workspace.bottomHeight }}
      className="shrink-0 bg-white border-t border-slate-200 flex flex-col relative z-20"
    >
      {/* Top Resize Handle */}
      <div
        onMouseDown={handleStartResize}
        title="Resize bottom panel"
        className="absolute top-0 left-0 right-0 h-1 cursor-row-resize hover:bg-emerald-500/60 transition-colors"
      />

      {/* Tab Header */}
      <div className="h-9 px-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto">
          {tabs
            .filter((t) => t.visible)
            .map((tab) => {
              const Icon = tab.icon;
              const active = workspace.bottomTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onUpdateWorkspace({ bottomTab: tab.id })}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
        </div>

        <button
          type="button"
          onClick={() => onUpdateWorkspace({ bottomOpen: false })}
          className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="px-3 py-1.5 bg-white border-b border-slate-100 shrink-0"><SomaliHelpText helpId="gis_bottom_panel" /></div>

      {/* Tab Body */}
      <div className="flex-1 min-h-0 overflow-auto p-3">
        {/* 1. ATTRIBUTE TABLE */}
        {workspace.bottomTab === 'attribute_table' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <select
                  value={layerFilterId}
                  onChange={(e) => setLayerFilterId(e.target.value)}
                  className="px-2 py-1 text-xs rounded border border-slate-300 bg-white"
                >
                  <option value="all">All Layers ({gis.layers.length})</option>
                  {gis.layers.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} ({l.features.length})
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-1.5 px-2 py-1 rounded border border-slate-300 bg-white">
                  <Search className="w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={tableFilter}
                    onChange={(e) => setTableFilter(e.target.value)}
                    placeholder="Filter attributes..."
                    className="text-xs focus:outline-none w-44"
                  />
                </div>
              </div>
              <span className="text-[11px] text-slate-500 tabular-nums">
                Showing {rows.length} feature(s) · Click row to locate on map
              </span>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-2.5 py-1.5">Layer</th>
                    <th className="px-2.5 py-1.5">Feature Name</th>
                    <th className="px-2.5 py-1.5">Geometry</th>
                    <th className="px-2.5 py-1.5">Measurement</th>
                    <th className="px-2.5 py-1.5">Status</th>
                    <th className="px-2.5 py-1.5 text-right">Locate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => {
                    const selected = workspace.selectedFeatureId === r.featureId;
                    return (
                      <tr
                        key={r.featureId}
                        onClick={() => {
                          onUpdateWorkspace({
                            selectedLayerId: r.layer.id,
                            selectedFeatureId: r.featureId,
                            rightOpen: true,
                          });
                          onFlyTo(r.centroid[0], r.centroid[1], 16);
                        }}
                        className={`cursor-pointer ${
                          selected ? 'bg-emerald-50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-2.5 py-1.5 text-slate-600">{r.layer.name}</td>
                        <td className="px-2.5 py-1.5 font-semibold text-slate-900">{r.name}</td>
                        <td className="px-2.5 py-1.5 text-slate-600">{r.geometryType}</td>
                        <td className="px-2.5 py-1.5 text-slate-600 tabular-nums">{r.metrics}</td>
                        <td className="px-2.5 py-1.5">
                          <span className="text-[11px] font-medium text-emerald-700">
                            {r.status}
                          </span>
                        </td>
                        <td className="px-2.5 py-1.5 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onFlyTo(r.centroid[0], r.centroid[1], 16);
                            }}
                            className="p-1 rounded hover:bg-emerald-100 text-emerald-700 cursor-pointer"
                          >
                            <Compass className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-3 py-6 text-center text-slate-400">
                        No matching spatial features found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 2. COORDINATES */}
        {workspace.bottomTab === 'coordinates' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                WGS 84 (EPSG:4326)
              </div>
              <div className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
                Lat: {activeLat.toFixed(6)}°
              </div>
              <div className="font-mono font-semibold text-slate-900 tabular-nums">
                Lng: {activeLng.toFixed(6)}°
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Source: {workspace.cursorCoord ? 'Live Cursor' : 'Map Viewport Center'}
              </div>
            </div>

            <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Web Mercator (EPSG:3857)
              </div>
              <div className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
                X: {merc.x.toFixed(2)} m
              </div>
              <div className="font-mono font-semibold text-slate-900 tabular-nums">
                Y: {merc.y.toFixed(2)} m
              </div>
              <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                Active Zoom Level: {gis.zoom}
              </div>
            </div>

            <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                UTM Projected Zone
              </div>
              <div className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
                Zone {utm.zone}
                {utm.band}
              </div>
              <div className="font-mono text-slate-800 tabular-nums">
                {utm.easting}E · {utm.northing}N
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Primary CRS: {gis.coordinateReferenceSystem}
              </div>
            </div>
          </div>
        )}

        {/* 3. LAYER INFORMATION */}
        {workspace.bottomTab === 'layer_info' && (
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-2.5 py-1.5">Z</th>
                  <th className="px-2.5 py-1.5">Layer Name</th>
                  <th className="px-2.5 py-1.5">Geometry</th>
                  <th className="px-2.5 py-1.5">Features</th>
                  <th className="px-2.5 py-1.5">Opacity</th>
                  <th className="px-2.5 py-1.5 text-right">GeoJSON</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...gis.layers]
                  .sort((a, b) => b.zIndex - a.zIndex)
                  .map((layer) => (
                    <tr key={layer.id} className="hover:bg-slate-50">
                      <td className="px-2.5 py-1.5 tabular-nums text-slate-500">{layer.zIndex}</td>
                      <td className="px-2.5 py-1.5 font-semibold text-slate-900">{layer.name}</td>
                      <td className="px-2.5 py-1.5 text-slate-600">{layer.geometryType}</td>
                      <td className="px-2.5 py-1.5 tabular-nums text-slate-600">
                        {layer.features.length}
                      </td>
                      <td className="px-2.5 py-1.5 tabular-nums text-slate-600">
                        {Math.round(layer.opacity * 100)}%
                      </td>
                      <td className="px-2.5 py-1.5 text-right">
                        <button
                          type="button"
                          onClick={() => downloadLayerGeoJson(layer)}
                          className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[11px] font-medium text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3 h-3" />
                          <span>Export</span>
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 4. VALIDATION */}
        {workspace.bottomTab === 'validation' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {validationChecks.map((chk) => (
              <div
                key={chk.label}
                className="p-2.5 rounded-lg border border-slate-200 flex items-start gap-2.5 bg-slate-50/70"
              >
                {chk.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="text-xs font-semibold text-slate-900">{chk.label}</div>
                  <div className="text-[11px] text-slate-500">{chk.detail}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 5. USER FLOW */}
        {workspace.bottomTab === 'user_flow' && (
          <div className="space-y-3">
            <div className="text-xs text-slate-600">
              Synchronized spatial workflow for <strong className="text-slate-900">{gisTypeLabel}</strong>{' '}
              using <strong className="text-slate-900">{layoutLabel}</strong> architecture:
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {[
                '1. Open Map Viewport',
                `2. Stream ${gis.mapProvider.toUpperCase()} (${gis.basemapStyle})`,
                gis.gpsSupport ? '3. Acquire GPS Lock' : '3. Navigate Spatial Extent',
                '4. Inspect / Draw Features',
                hasAttributeTable ? '5. Edit Attribute Table' : '5. Review Layer Properties',
                '6. Export GeoJSON & Map Specs',
              ].map((step, i, arr) => (
                <div key={step} className="flex items-center gap-2">
                  <div className="px-3 py-2 rounded-lg border border-emerald-200 bg-emerald-50/60 font-semibold text-emerald-950">
                    {step}
                  </div>
                  {i < arr.length - 1 && <span className="text-slate-400 font-bold">→</span>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
