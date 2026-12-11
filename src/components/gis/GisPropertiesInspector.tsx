import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Compass,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { GISFeature, GISLayer, GISProjectConfig, GISWorkspaceState } from '../../types/studio';
import { formatCoordinates, getFeatureCentroid, getFeatureMetrics } from '../../utils/gisDefaults';
import { StudioAction } from '../../utils/studioReducer';

interface Props {
  gis: GISProjectConfig;
  workspace: GISWorkspaceState;
  dispatch: React.Dispatch<StudioAction>;
  onUpdateWorkspace: (patch: Partial<GISWorkspaceState>) => void;
  onFlyTo: (lat: number, lng: number, zoom?: number) => void;
}

export function GisPropertiesInspector({
  gis,
  workspace,
  dispatch,
  onUpdateWorkspace,
  onFlyTo,
}: Props) {
  const [newPropKey, setNewPropKey] = useState('');
  const [newPropVal, setNewPropVal] = useState('');
  const draggingRef = useRef(false);

  if (!workspace.rightOpen) return null;

  const selectedLayer: GISLayer | null =
    gis.layers.find((l) => l.id === workspace.selectedLayerId) || null;

  let selectedFeature: GISFeature | null = null;
  let featureLayer: GISLayer | null = null;
  if (workspace.selectedFeatureId) {
    for (const layer of gis.layers) {
      const found = layer.features.find((f) => f.id === workspace.selectedFeatureId);
      if (found) {
        selectedFeature = found;
        featureLayer = layer;
        break;
      }
    }
  }

  const canEditFeatures = gis.enabledGISFeatures.includes('feature_editing');

  const handleStartResize = (e: React.MouseEvent) => {
    e.preventDefault();
    draggingRef.current = true;
    const startX = e.clientX;
    const startW = workspace.rightWidth;

    const onMove = (ev: MouseEvent) => {
      if (!draggingRef.current) return;
      const nextW = Math.max(250, Math.min(420, startW + (startX - ev.clientX)));
      onUpdateWorkspace({ rightWidth: nextW });
    };
    const onUp = () => {
      draggingRef.current = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleUpdateFeatureProp = (key: string, value: string) => {
    if (!selectedFeature || !featureLayer) return;
    dispatch({
      type: 'UPDATE_GIS_FEATURE',
      layerId: featureLayer.id,
      featureId: selectedFeature.id,
      patch: {
        properties: {
          ...selectedFeature.properties,
          [key]: value,
        },
      },
    });
  };

  const handleAddFeatureProp = () => {
    if (!selectedFeature || !featureLayer || !newPropKey.trim()) return;
    dispatch({
      type: 'UPDATE_GIS_FEATURE',
      layerId: featureLayer.id,
      featureId: selectedFeature.id,
      patch: {
        properties: {
          ...selectedFeature.properties,
          [newPropKey.trim()]: newPropVal.trim() || 'Value',
        },
      },
    });
    setNewPropKey('');
    setNewPropVal('');
  };

  const featureCentroid = selectedFeature ? getFeatureCentroid(selectedFeature) : null;
  const featureMetrics = selectedFeature ? getFeatureMetrics(selectedFeature) : null;

  return (
    <aside
      style={{ width: workspace.rightWidth }}
      className="h-full shrink-0 bg-white border-l border-slate-200 flex flex-col relative z-20 overflow-hidden"
    >
      {/* Resize handle */}
      <div
        onMouseDown={handleStartResize}
        title="Resize inspector"
        className="absolute top-0 left-0 w-1 h-full cursor-col-resize hover:bg-emerald-500/60 transition-colors"
      />

      <div className="h-9 px-3 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50/70">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
          {selectedFeature ? 'Feature Inspector' : 'Layer Inspector'}
        </span>
        <button
          type="button"
          onClick={() => onUpdateWorkspace({ rightOpen: false })}
          className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
        {/* SELECTED FEATURE SECTION */}
        {selectedFeature && featureLayer && (
          <div className="space-y-3 pb-4 border-b border-slate-200">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  {featureLayer.name}
                </div>
                <div className="text-sm font-bold text-slate-900">
                  {String(selectedFeature.properties.name || selectedFeature.id)}
                </div>
              </div>
              <div className="flex items-center gap-1">
                {featureCentroid && (
                  <button
                    type="button"
                    title="Center map on feature"
                    onClick={() => onFlyTo(featureCentroid[0], featureCentroid[1], 16)}
                    className="p-1.5 rounded bg-slate-100 hover:bg-emerald-100 text-slate-700 hover:text-emerald-800 cursor-pointer"
                  >
                    <Compass className="w-3.5 h-3.5" />
                  </button>
                )}
                {canEditFeatures && (
                  <button
                    type="button"
                    title="Delete feature"
                    onClick={() => {
                      dispatch({
                        type: 'DELETE_GIS_FEATURE',
                        layerId: featureLayer!.id,
                        featureId: selectedFeature!.id,
                      });
                      onUpdateWorkspace({ selectedFeatureId: null });
                    }}
                    className="p-1.5 rounded bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Geometry & Coordinate Info */}
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Geometry &amp; Coordinates
              </div>
              <div className="text-xs font-semibold text-slate-800 tabular-nums">
                {selectedFeature.geometryType} · {featureMetrics?.vertexCount} vertices
              </div>
              <div className="text-[11px] text-slate-600 tabular-nums">
                {featureMetrics?.summary}
              </div>
              {featureCentroid && (
                <div className="text-[11px] font-mono text-slate-600 tabular-nums pt-0.5">
                  {formatCoordinates(
                    featureCentroid[0],
                    featureCentroid[1],
                    gis.coordinateReferenceSystem,
                    gis.customCrsCode
                  )}
                </div>
              )}
            </div>

            {/* Feature Attributes */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold text-slate-700">Feature Attributes</div>
              <div className="space-y-1.5">
                {Object.entries(selectedFeature.properties).map(([key, val]) => (
                  <div key={key} className="grid grid-cols-5 gap-1.5 items-center">
                    <span className="col-span-2 text-[11px] text-slate-500 truncate" title={key}>
                      {key}
                    </span>
                    <input
                      type="text"
                      disabled={!canEditFeatures}
                      value={String(val)}
                      onChange={(e) => handleUpdateFeatureProp(key, e.target.value)}
                      className="col-span-3 px-2 py-1 text-xs rounded border border-slate-200 bg-white focus:outline-none focus:border-emerald-500 disabled:bg-slate-50"
                    />
                  </div>
                ))}
              </div>

              {canEditFeatures && (
                <div className="pt-1.5 flex items-center gap-1">
                  <input
                    type="text"
                    value={newPropKey}
                    onChange={(e) => setNewPropKey(e.target.value)}
                    placeholder="Field"
                    className="w-20 px-2 py-1 text-[11px] rounded border border-slate-200"
                  />
                  <input
                    type="text"
                    value={newPropVal}
                    onChange={(e) => setNewPropVal(e.target.value)}
                    placeholder="Value"
                    className="flex-1 min-w-0 px-2 py-1 text-[11px] rounded border border-slate-200"
                  />
                  <button
                    type="button"
                    onClick={handleAddFeatureProp}
                    title="Add attribute"
                    className="p-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* SELECTED LAYER SECTION */}
        {selectedLayer ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Layer Properties
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    dispatch({
                      type: 'UPDATE_GIS_LAYER',
                      layerId: selectedLayer.id,
                      patch: { visible: !selectedLayer.visible },
                    })
                  }
                  className="px-2 py-1 rounded border border-slate-200 text-[11px] flex items-center gap-1 hover:bg-slate-50 cursor-pointer"
                >
                  {selectedLayer.visible ? (
                    <>
                      <Eye className="w-3 h-3 text-emerald-600" />
                      <span>Visible</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3 h-3 text-slate-400" />
                      <span>Hidden</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Layer Name
              </label>
              <input
                type="text"
                value={selectedLayer.name}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_GIS_LAYER',
                    layerId: selectedLayer.id,
                    patch: { name: e.target.value },
                  })
                }
                className="w-full px-2 py-1.5 text-xs rounded border border-slate-300 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Opacity ({Math.round(selectedLayer.opacity * 100)}%)
              </label>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={selectedLayer.opacity}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_GIS_LAYER',
                    layerId: selectedLayer.id,
                    patch: { opacity: parseFloat(e.target.value) },
                  })
                }
                className="w-full accent-emerald-600"
              />
            </div>

            {/* Symbology Style Settings */}
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="text-[11px] font-bold text-slate-700">Style Settings</div>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[10px] text-slate-500">Fill Color</span>
                  <div className="mt-1 flex items-center gap-1.5">
                    <input
                      type="color"
                      value={selectedLayer.style.fillColor}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_GIS_LAYER',
                          layerId: selectedLayer.id,
                          patch: {
                            style: { ...selectedLayer.style, fillColor: e.target.value },
                          },
                        })
                      }
                      className="w-7 h-7 rounded border border-slate-300 cursor-pointer"
                    />
                    <span className="text-[11px] font-mono text-slate-600">
                      {selectedLayer.style.fillColor}
                    </span>
                  </div>
                </label>

                <label className="block">
                  <span className="text-[10px] text-slate-500">Stroke Color</span>
                  <div className="mt-1 flex items-center gap-1.5">
                    <input
                      type="color"
                      value={selectedLayer.style.strokeColor}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_GIS_LAYER',
                          layerId: selectedLayer.id,
                          patch: {
                            style: { ...selectedLayer.style, strokeColor: e.target.value },
                          },
                        })
                      }
                      className="w-7 h-7 rounded border border-slate-300 cursor-pointer"
                    />
                    <span className="text-[11px] font-mono text-slate-600">
                      {selectedLayer.style.strokeColor}
                    </span>
                  </div>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[10px] text-slate-500">Stroke Width (px)</span>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    step={0.5}
                    value={selectedLayer.style.strokeWidth}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_GIS_LAYER',
                        layerId: selectedLayer.id,
                        patch: {
                          style: {
                            ...selectedLayer.style,
                            strokeWidth: Math.max(1, parseFloat(e.target.value) || 1),
                          },
                        },
                      })
                    }
                    className="mt-1 w-full px-2 py-1 text-xs rounded border border-slate-300 bg-white tabular-nums"
                  />
                </label>

                {selectedLayer.geometryType === 'Point' && (
                  <label className="block">
                    <span className="text-[10px] text-slate-500">Point Radius</span>
                    <input
                      type="number"
                      min={3}
                      max={20}
                      value={selectedLayer.style.radius}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_GIS_LAYER',
                          layerId: selectedLayer.id,
                          patch: {
                            style: {
                              ...selectedLayer.style,
                              radius: Math.max(3, parseInt(e.target.value, 10) || 6),
                            },
                          },
                        })
                      }
                      className="mt-1 w-full px-2 py-1 text-xs rounded border border-slate-300 bg-white tabular-nums"
                    />
                  </label>
                )}
              </div>

              {selectedLayer.geometryType !== 'Point' && (
                <label className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(selectedLayer.style.dashed)}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_GIS_LAYER',
                        layerId: selectedLayer.id,
                        patch: {
                          style: { ...selectedLayer.style, dashed: e.target.checked },
                        },
                      })
                    }
                    className="accent-emerald-600"
                  />
                  <span>Dashed Stroke Pattern</span>
                </label>
              )}
            </div>

            {/* Layer Order */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-slate-500 tabular-nums">
                Layer Stack Order: z-{selectedLayer.zIndex}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    dispatch({ type: 'REORDER_GIS_LAYER', layerId: selectedLayer.id, direction: 'up' })
                  }
                  className="px-2 py-1 rounded border border-slate-200 hover:bg-slate-50 text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <ArrowUp className="w-3 h-3" />
                  <span>Up</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    dispatch({
                      type: 'REORDER_GIS_LAYER',
                      layerId: selectedLayer.id,
                      direction: 'down',
                    })
                  }
                  className="px-2 py-1 rounded border border-slate-200 hover:bg-slate-50 text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <ArrowDown className="w-3 h-3" />
                  <span>Down</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="text-xs text-slate-500 py-6 text-center">
            Select a layer or click a map feature to inspect its attributes, geometry, and style.
          </div>
        )}
      </div>
    </aside>
  );
}
