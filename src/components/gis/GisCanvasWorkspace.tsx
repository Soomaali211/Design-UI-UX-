import { useCallback, useEffect, useState } from 'react';
import L from 'leaflet';
import { Download, FileCode2, Map as MapIcon, Upload, X } from 'lucide-react';
import {
  GISLayer,
  GISWorkspaceState,
  GISWorkspaceTool,
  ProjectState,
  SavedProjectSummary,
} from '../../types/studio';
import {
  exportLayersAsGeoJSON,
  getDefaultGisWorkspaceState,
  getFeatureCentroid,
  parseGeoJSONToLayer,
} from '../../utils/gisDefaults';
import { StudioAction } from '../../utils/studioReducer';
import { GisBottomPanel } from './GisBottomPanel';
import { GisLeftPanel } from './GisLeftPanel';
import { GisMapViewport } from './GisMapViewport';
import { GisPropertiesInspector } from './GisPropertiesInspector';
import { GisTopToolbar } from './GisTopToolbar';

interface Props {
  project: ProjectState;
  savedProjects: SavedProjectSummary[];
  canUndo: boolean;
  canRedo: boolean;
  saveFlash: boolean;
  dispatch: React.Dispatch<StudioAction>;
  onSaveProject: () => void;
  onOpenNewProjectHub: () => void;
  onLoadProject: (id: string) => void;
  onDeleteSavedProject: (id: string) => void;
  onOpenHandoff: () => void;
  onOpenSettings?: () => void;
}

const GIS_WS_STORAGE_PREFIX = 'forma_gis_workspace_v1_';

export function GisCanvasWorkspace({
  project,
  savedProjects,
  canUndo,
  canRedo,
  saveFlash,
  dispatch,
  onSaveProject,
  onOpenNewProjectHub,
  onLoadProject,
  onDeleteSavedProject,
  onOpenHandoff,
  onOpenSettings,
}: Props) {
  const gis = project.gis!;

  const [workspace, setWorkspace] = useState<GISWorkspaceState>(() => {
    try {
      const raw = localStorage.getItem(GIS_WS_STORAGE_PREFIX + project.metadata.id);
      if (raw) {
        return {
          ...getDefaultGisWorkspaceState(gis, window.innerWidth),
          ...JSON.parse(raw),
        };
      }
    } catch {
      // Fallback cleanly
    }
    return getDefaultGisWorkspaceState(
      gis,
      typeof window !== 'undefined' ? window.innerWidth : 1280
    );
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [zoomCommand, setZoomCommand] = useState<{
    type: 'in' | 'out' | 'extent' | 'bounds';
    bounds?: L.LatLngBoundsExpression;
    seq: number;
  } | null>(null);
  const [flyToCommand, setFlyToCommand] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    seq: number;
  } | null>(null);
  const [gpsTriggerSeq, setGpsTriggerSeq] = useState(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importLayerName, setImportLayerName] = useState('Imported Spatial Layer');
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  // Persist workspace panel state per GIS project
  useEffect(() => {
    try {
      localStorage.setItem(GIS_WS_STORAGE_PREFIX + project.metadata.id, JSON.stringify(workspace));
    } catch {
      // Ignore quota errors
    }
  }, [project.metadata.id, workspace]);

  // Reset workspace defaults when switching to a different GIS project
  useEffect(() => {
    try {
      const raw = localStorage.getItem(GIS_WS_STORAGE_PREFIX + project.metadata.id);
      if (raw) {
        setWorkspace({
          ...getDefaultGisWorkspaceState(gis, window.innerWidth),
          ...JSON.parse(raw),
        });
        return;
      }
    } catch {
      // Fallback
    }
    setWorkspace(
      getDefaultGisWorkspaceState(
        gis,
        typeof window !== 'undefined' ? window.innerWidth : 1280
      )
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.metadata.id]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2400);
  }, []);

  const handleUpdateWorkspace = useCallback((patch: Partial<GISWorkspaceState>) => {
    setWorkspace((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetWorkspaceLayout = () => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    setWorkspace(getDefaultGisWorkspaceState(gis, w));
    showToast('Map layout restored');
  };

  const handleSetTool = (tool: GISWorkspaceTool) => {
    handleUpdateWorkspace({ activeTool: tool });
  };

  const handleFlyTo = (lat: number, lng: number, zoom = 16) => {
    setFlyToCommand({ lat, lng, zoom, seq: Date.now() });
  };

  const handleZoomToLayer = (layer: GISLayer) => {
    const pts: [number, number][] = [];
    layer.features.forEach((f) => {
      if (f.geometryType === 'Point') {
        const c = f.coordinates as [number, number];
        pts.push([c[1], c[0]]);
      } else if (f.geometryType === 'LineString') {
        (f.coordinates as [number, number][]).forEach(([lng, lat]) => pts.push([lat, lng]));
      } else if (f.geometryType === 'Polygon') {
        ((f.coordinates as [number, number][][])[0] || []).forEach(([lng, lat]) =>
          pts.push([lat, lng])
        );
      }
    });
    if (pts.length === 1) {
      handleFlyTo(pts[0][0], pts[0][1], 16);
    } else if (pts.length > 1) {
      setZoomCommand({ type: 'bounds', bounds: L.latLngBounds(pts), seq: Date.now() });
    } else {
      showToast('Layer has no features yet');
    }
  };

  const handleSearchSubmit = () => {
    const q = searchQuery.trim();
    if (!q) return;

    // Support direct "lat, lng" coordinate lookup
    const coordMatch = q.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
    if (coordMatch) {
      const lat = parseFloat(coordMatch[1]);
      const lng = parseFloat(coordMatch[2]);
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
        handleFlyTo(lat, lng, 16);
        showToast(`Centered at ${lat.toFixed(4)}, ${lng.toFixed(4)}`);
        return;
      }
    }

    const lower = q.toLowerCase();
    for (const layer of gis.layers) {
      for (const feat of layer.features) {
        const hay = `${feat.id} ${JSON.stringify(feat.properties)}`.toLowerCase();
        if (hay.includes(lower)) {
          const [lat, lng] = getFeatureCentroid(feat);
          handleUpdateWorkspace({
            selectedLayerId: layer.id,
            selectedFeatureId: feat.id,
            rightOpen: true,
          });
          handleFlyTo(lat, lng, 16);
          showToast(`Found "${String(feat.properties.name || feat.id)}"`);
          return;
        }
      }
    }
    showToast(`No feature matched "${q}"`);
  };

  const handleImportGeoJson = () => {
    const layer = parseGeoJSONToLayer(
      importText,
      importLayerName.trim() || 'Imported GeoJSON',
      gis.layers.length + 1
    );
    if (!layer) {
      setImportError('Invalid GeoJSON. Provide a valid FeatureCollection or Feature.');
      return;
    }
    dispatch({ type: 'ADD_GIS_LAYER', layer });
    handleUpdateWorkspace({ selectedLayerId: layer.id, selectedFeatureId: null });
    setImportModalOpen(false);
    setImportText('');
    setImportError(null);
    handleZoomToLayer(layer);
    showToast(`Imported ${layer.features.length} feature(s)`);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportLayerName(file.name.replace(/\.(geo)?json$/i, ''));
    const reader = new FileReader();
    reader.onload = () => {
      setImportText(String(reader.result || ''));
      setImportError(null);
    };
    reader.readAsText(file);
  };

  const handleDownloadGeoJson = () => {
    const json = exportLayersAsGeoJSON(gis.layers, project.metadata.name);
    const blob = new Blob([json], { type: 'application/geo+json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.metadata.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.geojson`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('GeoJSON exported');
  };

  const handleDownloadSvgSnapshot = () => {
    const width = 960;
    const height = 540;
    const allPts: [number, number][] = [];
    gis.layers.forEach((l) =>
      l.features.forEach((f) => {
        if (f.geometryType === 'Point') allPts.push(f.coordinates as [number, number]);
        else if (f.geometryType === 'LineString')
          (f.coordinates as [number, number][]).forEach((c) => allPts.push(c));
        else if (f.geometryType === 'Polygon')
          ((f.coordinates as [number, number][][])[0] || []).forEach((c) => allPts.push(c));
      })
    );

    const minLng = allPts.length ? Math.min(...allPts.map((p) => p[0])) - 0.01 : gis.center[1] - 0.02;
    const maxLng = allPts.length ? Math.max(...allPts.map((p) => p[0])) + 0.01 : gis.center[1] + 0.02;
    const minLat = allPts.length ? Math.min(...allPts.map((p) => p[1])) - 0.01 : gis.center[0] - 0.02;
    const maxLat = allPts.length ? Math.max(...allPts.map((p) => p[1])) + 0.01 : gis.center[0] + 0.02;

    const proj = (lng: number, lat: number) => {
      const x = ((lng - minLng) / Math.max(0.0001, maxLng - minLng)) * (width - 80) + 40;
      const y = height - (((lat - minLat) / Math.max(0.0001, maxLat - minLat)) * (height - 80) + 40);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    };

    const shapes: string[] = [];
    [...gis.layers]
      .sort((a, b) => a.zIndex - b.zIndex)
      .filter((l) => l.visible)
      .forEach((layer) => {
        layer.features.forEach((f) => {
          if (f.geometryType === 'Polygon') {
            const ring = ((f.coordinates as [number, number][][])[0] || [])
              .map(([lng, lat]) => proj(lng, lat))
              .join(' ');
            shapes.push(
              `<polygon points="${ring}" fill="${layer.style.fillColor}" fill-opacity="0.35" stroke="${layer.style.strokeColor}" stroke-width="${layer.style.strokeWidth}" />`
            );
          } else if (f.geometryType === 'LineString') {
            const pts = (f.coordinates as [number, number][])
              .map(([lng, lat]) => proj(lng, lat))
              .join(' ');
            shapes.push(
              `<polyline points="${pts}" fill="none" stroke="${layer.style.strokeColor}" stroke-width="${layer.style.strokeWidth}" />`
            );
          } else if (f.geometryType === 'Point') {
            const [lng, lat] = f.coordinates as [number, number];
            const [cx, cy] = proj(lng, lat).split(',');
            shapes.push(
              `<circle cx="${cx}" cy="${cy}" r="${layer.style.radius}" fill="${layer.style.fillColor}" stroke="${layer.style.strokeColor}" stroke-width="2" />`
            );
          }
        });
      });

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="100%" height="100%" fill="#0F172A" />
  ${shapes.join('\n  ')}
  <text x="24" y="32" fill="#F8FAFC" font-family="sans-serif" font-size="16" font-weight="bold">${project.metadata.name} (${gis.coordinateReferenceSystem})</text>
</svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.metadata.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-map.svg`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Vector SVG map exported');
  };

  return (
    <div className="h-full w-full flex flex-col overflow-hidden bg-slate-950">
      {/* 2. Top GIS Toolbar */}
      <GisTopToolbar
        project={project}
        gis={gis}
        workspace={workspace}
        savedProjects={savedProjects}
        canUndo={canUndo}
        canRedo={canRedo}
        saveFlash={saveFlash}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        onSearchSubmit={handleSearchSubmit}
        onUpdateWorkspace={handleUpdateWorkspace}
        onResetWorkspaceLayout={handleResetWorkspaceLayout}
        onSetTool={handleSetTool}
        onZoomIn={() => setZoomCommand({ type: 'in', seq: Date.now() })}
        onZoomOut={() => setZoomCommand({ type: 'out', seq: Date.now() })}
        onFullExtent={() => setZoomCommand({ type: 'extent', seq: Date.now() })}
        onTriggerGps={() => setGpsTriggerSeq((n) => n + 1)}
        onOpenImportModal={() => setImportModalOpen(true)}
        onOpenExportModal={() => setExportModalOpen(true)}
        onUndo={() => dispatch({ type: 'UNDO' })}
        onRedo={() => dispatch({ type: 'REDO' })}
        onSaveProject={onSaveProject}
        onOpenNewProjectHub={onOpenNewProjectHub}
        onLoadProject={onLoadProject}
        onDeleteSavedProject={onDeleteSavedProject}
        onOpenHandoff={onOpenHandoff}
        onOpenSettings={onOpenSettings}
      />

      {/* Middle Region: Left Panel + Central Map Viewport + Right Properties Inspector */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        <GisLeftPanel
          project={project}
          gis={gis}
          workspace={workspace}
          dispatch={dispatch}
          onUpdateWorkspace={handleUpdateWorkspace}
          onSetTool={handleSetTool}
          onOpenImportModal={() => setImportModalOpen(true)}
          onZoomToLayer={handleZoomToLayer}
        />

        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden relative">
          <GisMapViewport
            gis={gis}
            workspace={workspace}
            zoomCommand={zoomCommand}
            flyToCommand={flyToCommand}
            gpsTriggerSeq={gpsTriggerSeq}
            dispatch={dispatch}
            onUpdateWorkspace={handleUpdateWorkspace}
            onSetTool={handleSetTool}
            onStatusToast={showToast}
          />

          <GisBottomPanel
            project={project}
            gis={gis}
            workspace={workspace}
            dispatch={dispatch}
            onUpdateWorkspace={handleUpdateWorkspace}
            onFlyTo={handleFlyTo}
          />
        </div>

        <GisPropertiesInspector
          gis={gis}
          workspace={workspace}
          dispatch={dispatch}
          onUpdateWorkspace={handleUpdateWorkspace}
          onFlyTo={handleFlyTo}
        />

        {/* Non-intrusive map status toast */}
        {toastMsg && (
          <div className="pointer-events-none absolute bottom-12 left-1/2 -translate-x-1/2 z-[500] px-3 py-1.5 rounded-lg bg-slate-950/90 text-white text-xs font-medium border border-slate-700 shadow-lg">
            {toastMsg}
          </div>
        )}
      </div>

      {/* Geospatial GeoJSON Import Modal */}
      {importModalOpen && (
        <div className="fixed inset-0 z-[1000] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2 font-display font-bold text-sm text-slate-900">
                <Upload className="w-4 h-4 text-emerald-600" />
                <span>Import Geospatial Data (GeoJSON)</span>
              </div>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Layer Name</label>
                <input
                  type="text"
                  value={importLayerName}
                  onChange={(e) => setImportLayerName(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <label className="px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 font-semibold text-slate-700 cursor-pointer">
                  Choose .geojson / .json File
                  <input
                    type="file"
                    accept=".geojson,.json,application/geo+json,application/json"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setImportText(
                      JSON.stringify(
                        {
                          type: 'FeatureCollection',
                          features: [
                            {
                              type: 'Feature',
                              properties: { name: 'Sample Survey Polygon', status: 'Imported' },
                              geometry: {
                                type: 'Polygon',
                                coordinates: [
                                  [
                                    [gis.center[1] - 0.005, gis.center[0] + 0.004],
                                    [gis.center[1] + 0.005, gis.center[0] + 0.004],
                                    [gis.center[1] + 0.005, gis.center[0] - 0.004],
                                    [gis.center[1] - 0.005, gis.center[0] - 0.004],
                                    [gis.center[1] - 0.005, gis.center[0] + 0.004],
                                  ],
                                ],
                              },
                            },
                          ],
                        },
                        null,
                        2
                      )
                    )
                  }
                  className="text-emerald-700 hover:underline font-semibold cursor-pointer"
                >
                  Insert Sample GeoJSON
                </button>
              </div>
              <textarea
                rows={7}
                value={importText}
                onChange={(e) => {
                  setImportText(e.target.value);
                  setImportError(null);
                }}
                placeholder='{"type":"FeatureCollection","features":[...]}'
                className="w-full p-2.5 rounded-lg border border-slate-300 font-mono text-[11px] focus:outline-none focus:border-emerald-500"
              />
              {importError && <div className="text-rose-600 font-medium">{importError}</div>}
            </div>
            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleImportGeoJson}
                className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
              >
                Import Layer to Map
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Map Export Modal */}
      {exportModalOpen && (
        <div className="fixed inset-0 z-[1000] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2 font-display font-bold text-sm text-slate-900">
                <Download className="w-4 h-4 text-emerald-600" />
                <span>Export Geospatial Map &amp; Data</span>
              </div>
              <button
                type="button"
                onClick={() => setExportModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-2.5 text-xs">
              <button
                type="button"
                onClick={handleDownloadGeoJson}
                className="w-full p-3 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/40 text-left flex items-center gap-3 cursor-pointer"
              >
                <FileCode2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <div className="font-bold text-slate-900">Download GeoJSON FeatureCollection</div>
                  <div className="text-[11px] text-slate-500">
                    All {gis.layers.length} layers and spatial attributes (.geojson)
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={handleDownloadSvgSnapshot}
                className="w-full p-3 rounded-xl border border-slate-200 hover:border-sky-500 hover:bg-sky-50/40 text-left flex items-center gap-3 cursor-pointer"
              >
                <MapIcon className="w-5 h-5 text-sky-600 shrink-0" />
                <div>
                  <div className="font-bold text-slate-900">Download Vector Map Snapshot (SVG)</div>
                  <div className="text-[11px] text-slate-500">
                    Clean cartographic vector rendering of visible layers
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
