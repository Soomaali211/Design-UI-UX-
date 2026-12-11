import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Check, Crosshair, MapPin, RotateCcw, X } from 'lucide-react';
import {
  GISFeature,
  GISLayer,
  GISProjectConfig,
  GISWorkspaceState,
  GISWorkspaceTool,
} from '../../types/studio';
import {
  formatArea,
  formatCoordinates,
  formatDistance,
  getFeatureMetrics,
  gid,
  lineLengthMeters,
  polygonAreaSqMeters,
  resolveBasemapTileConfig,
} from '../../utils/gisDefaults';
import { StudioAction } from '../../utils/studioReducer';

interface Props {
  gis: GISProjectConfig;
  workspace: GISWorkspaceState;
  zoomCommand: { type: 'in' | 'out' | 'extent' | 'bounds'; bounds?: L.LatLngBoundsExpression; seq: number } | null;
  flyToCommand: { lat: number; lng: number; zoom?: number; seq: number } | null;
  gpsTriggerSeq: number;
  dispatch: React.Dispatch<StudioAction>;
  onUpdateWorkspace: (patch: Partial<GISWorkspaceState>) => void;
  onSetTool: (tool: GISWorkspaceTool) => void;
  onStatusToast: (msg: string) => void;
}

function createGraticuleLayer(isDark: boolean): L.GridLayer {
  const Graticule = L.GridLayer.extend({
    createTile(coords: L.Coords) {
      const tile = document.createElement('canvas');
      const size = this.getTileSize();
      tile.width = size.x;
      tile.height = size.y;
      const ctx = tile.getContext('2d');
      if (!ctx) return tile;

      ctx.fillStyle = isDark ? '#0B1220' : '#E7EEF4';
      ctx.fillRect(0, 0, size.x, size.y);

      ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.14)' : 'rgba(15, 23, 42, 0.08)';
      ctx.lineWidth = 1;
      ctx.strokeRect(0, 0, size.x, size.y);

      // Sub-grid lines
      ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.06)' : 'rgba(15, 23, 42, 0.04)';
      ctx.beginPath();
      for (let step = 64; step < size.x; step += 64) {
        ctx.moveTo(step, 0);
        ctx.lineTo(step, size.y);
        ctx.moveTo(0, step);
        ctx.lineTo(size.x, step);
      }
      ctx.stroke();

      ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.45)' : 'rgba(71, 85, 105, 0.45)';
      ctx.font = '10px monospace';
      ctx.fillText(`Z${coords.z} ${coords.x}:${coords.y}`, 8, 16);
      return tile;
    },
  });
  return new (Graticule as unknown as new (opts?: L.GridLayerOptions) => L.GridLayer)({
    zIndex: 1,
  });
}

export function GisMapViewport({
  gis,
  workspace,
  zoomCommand,
  flyToCommand,
  gpsTriggerSeq,
  dispatch,
  onUpdateWorkspace,
  onSetTool,
  onStatusToast,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const graticuleRef = useRef<L.GridLayer | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const vectorGroupRef = useRef<L.LayerGroup | null>(null);
  const sketchGroupRef = useRef<L.LayerGroup | null>(null);
  const gpsGroupRef = useRef<L.LayerGroup | null>(null);

  const [sketchPoints, setSketchPoints] = useState<[number, number][]>([]);
  const [identifyFeature, setIdentifyFeature] = useState<{
    layerName: string;
    feature: GISFeature;
    summary: string;
  } | null>(null);
  const [liveZoom, setLiveZoom] = useState(gis.zoom);
  const [liveCenter, setLiveCenter] = useState<[number, number]>(gis.center);
  const [gpsPosition, setGpsPosition] = useState<{ lat: number; lng: number; accuracy: number } | null>(
    null
  );

  // Refs for latest state and callbacks inside Leaflet imperative listeners
  const activeToolRef = useRef(workspace.activeTool);
  activeToolRef.current = workspace.activeTool;
  const gisRef = useRef(gis);
  gisRef.current = gis;
  const workspaceRef = useRef(workspace);
  workspaceRef.current = workspace;
  const onUpdateWorkspaceRef = useRef(onUpdateWorkspace);
  onUpdateWorkspaceRef.current = onUpdateWorkspace;
  const onStatusToastRef = useRef(onStatusToast);
  onStatusToastRef.current = onStatusToast;
  const dispatchRef = useRef(dispatch);
  dispatchRef.current = dispatch;

  const isDarkMap = gis.basemapStyle === 'dark' || gis.basemapStyle === 'satellite';
  const tileConfig = useMemo(
    () => resolveBasemapTileConfig(gis.mapProvider, gis.basemapStyle, gis.customTileUrl),
    [gis.mapProvider, gis.basemapStyle, gis.customTileUrl]
  );

  // Clear sketch when changing away from drawing/measurement tools
  useEffect(() => {
    setSketchPoints([]);
  }, [workspace.activeTool]);

  // Mount Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: gis.center,
      zoom: gis.zoom,
      zoomControl: false,
      attributionControl: true,
      doubleClickZoom: false,
    });

    const graticule = createGraticuleLayer(isDarkMap);
    graticule.addTo(map);
    graticuleRef.current = graticule;

    const vectorGroup = L.layerGroup().addTo(map);
    const sketchGroup = L.layerGroup().addTo(map);
    const gpsGroup = L.layerGroup().addTo(map);
    vectorGroupRef.current = vectorGroup;
    sketchGroupRef.current = sketchGroup;
    gpsGroupRef.current = gpsGroup;

    map.on('mousemove', (ev: L.LeafletMouseEvent) => {
      onUpdateWorkspaceRef.current({ cursorCoord: { lat: ev.latlng.lat, lng: ev.latlng.lng } });
    });

    map.on('mouseout', () => {
      onUpdateWorkspaceRef.current({ cursorCoord: null });
    });

    map.on('moveend zoomend', () => {
      const c = map.getCenter();
      const z = map.getZoom();
      const nextLat = Number(c.lat.toFixed(6));
      const nextLng = Number(c.lng.toFixed(6));
      setLiveCenter((prev) =>
        Math.abs(prev[0] - nextLat) < 1e-6 && Math.abs(prev[1] - nextLng) < 1e-6
          ? prev
          : [nextLat, nextLng]
      );
      setLiveZoom((prev) => (prev === z ? prev : z));

      const prevGis = gisRef.current;
      if (
        Math.abs(prevGis.center[0] - nextLat) > 1e-5 ||
        Math.abs(prevGis.center[1] - nextLng) > 1e-5 ||
        prevGis.zoom !== z
      ) {
        dispatchRef.current({
          type: 'SET_GIS_VIEWPORT',
          center: [nextLat, nextLng],
          zoom: z,
        });
      }
    });

    map.on('click', (ev: L.LeafletMouseEvent) => {
      const tool = activeToolRef.current;
      const curGis = gisRef.current;
      const curWs = workspaceRef.current;

      if (tool === 'draw_point') {
        const targetLayer =
          curGis.layers.find((l) => l.id === curWs.selectedLayerId && l.geometryType === 'Point') ||
          curGis.layers.find((l) => l.geometryType === 'Point');

        const newFeature: GISFeature = {
          id: gid('feat'),
          geometryType: 'Point',
          coordinates: [Number(ev.latlng.lng.toFixed(6)), Number(ev.latlng.lat.toFixed(6))],
          properties: {
            name: `Point ${(targetLayer?.features.length || 0) + 1}`,
            capturedAt: new Date().toLocaleTimeString(),
            status: 'Draft',
          },
        };

        if (targetLayer) {
          dispatchRef.current({ type: 'ADD_GIS_FEATURE', layerId: targetLayer.id, feature: newFeature });
          onUpdateWorkspaceRef.current({
            selectedLayerId: targetLayer.id,
            selectedFeatureId: newFeature.id,
          });
        } else {
          const newLayer: GISLayer = {
            id: gid('layer'),
            name: 'Field Points',
            geometryType: 'Point',
            visible: true,
            opacity: 1,
            zIndex: curGis.layers.length + 1,
            style: { fillColor: '#F59E0B', strokeColor: '#FFFFFF', strokeWidth: 2, radius: 8 },
            features: [newFeature],
          };
          dispatchRef.current({ type: 'ADD_GIS_LAYER', layer: newLayer });
          onUpdateWorkspaceRef.current({
            selectedLayerId: newLayer.id,
            selectedFeatureId: newFeature.id,
          });
        }
        onStatusToastRef.current('Point feature added');
        return;
      }

      if (
        tool === 'draw_line' ||
        tool === 'draw_polygon' ||
        tool === 'measure_distance' ||
        tool === 'measure_area'
      ) {
        setSketchPoints((prev) => [...prev, [ev.latlng.lat, ev.latlng.lng]]);
      }
    });

    mapRef.current = map;

    // Dynamically resize map without altering center/zoom/selection when panels toggle
    const ro = new ResizeObserver(() => {
      map.invalidateSize({ pan: false });
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync external project load center/zoom if project changed significantly
  const gisCenterLat = gis.center[0];
  const gisCenterLng = gis.center[1];
  const gisZoom = gis.zoom;
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const c = map.getCenter();
    const dist = Math.hypot(c.lat - gisCenterLat, c.lng - gisCenterLng);
    if (dist > 0.5 || Math.abs(map.getZoom() - gisZoom) > 4) {
      map.setView([gisCenterLat, gisCenterLng], gisZoom, { animate: false });
    }
    setLiveCenter((prev) =>
      Math.abs(prev[0] - gisCenterLat) < 1e-6 && Math.abs(prev[1] - gisCenterLng) < 1e-6
        ? prev
        : [gisCenterLat, gisCenterLng]
    );
    setLiveZoom((prev) => (prev === gisZoom ? prev : gisZoom));
  }, [gisCenterLat, gisCenterLng, gisZoom]);

  // Update graticule + tile layer when provider/style/offline changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (graticuleRef.current) {
      map.removeLayer(graticuleRef.current);
    }
    const nextGraticule = createGraticuleLayer(isDarkMap);
    nextGraticule.addTo(map);
    graticuleRef.current = nextGraticule;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    if (!workspace.offlinePreview && tileConfig.url) {
      const tileLayer = L.tileLayer(tileConfig.url, {
        attribution: tileConfig.attribution,
        maxZoom: 19,
        zIndex: 2,
      });
      tileLayer.addTo(map);
      tileLayerRef.current = tileLayer;
    }
  }, [isDarkMap, tileConfig, workspace.offlinePreview]);

  // Render GIS vector layers & features cleanly (L.circleMarker avoids bundled icon path issues)
  useEffect(() => {
    const group = vectorGroupRef.current;
    if (!group) return;
    group.clearLayers();

    const sortedLayers = [...gis.layers].sort((a, b) => a.zIndex - b.zIndex);

    for (const layer of sortedLayers) {
      if (!layer.visible) continue;

      for (const feat of layer.features) {
        const isSelected = feat.id === workspace.selectedFeatureId;
        const strokeColor = isSelected ? '#FACC15' : layer.style.strokeColor;
        const fillColor = layer.style.fillColor;
        const weight = isSelected ? layer.style.strokeWidth + 2 : layer.style.strokeWidth;
        const dashArray = layer.style.dashed ? '6 5' : undefined;

        const onFeatureClick = (ev: L.LeafletMouseEvent) => {
          L.DomEvent.stopPropagation(ev);
          const tool = activeToolRef.current;
          if (tool === 'select' || tool === 'identify' || tool === 'pan') {
            onUpdateWorkspaceRef.current({
              selectedLayerId: layer.id,
              selectedFeatureId: feat.id,
            });
            if (tool === 'identify') {
              const metrics = getFeatureMetrics(feat);
              setIdentifyFeature({
                layerName: layer.name,
                feature: feat,
                summary: metrics.summary,
              });
            }
          }
        };

        if (feat.geometryType === 'Point') {
          const coords = feat.coordinates as [number, number];
          if (!Array.isArray(coords) || coords.length < 2) continue;
          const marker = L.circleMarker([coords[1], coords[0]], {
            radius: isSelected ? layer.style.radius + 3 : layer.style.radius,
            color: strokeColor,
            weight,
            fillColor,
            fillOpacity: layer.opacity,
            opacity: layer.opacity,
          });
          marker.on('click', onFeatureClick);
          if (feat.properties.name) {
            marker.bindTooltip(String(feat.properties.name), { direction: 'top', offset: [0, -6] });
          }
          marker.addTo(group);
        } else if (feat.geometryType === 'LineString') {
          const coords = feat.coordinates as [number, number][];
          if (!Array.isArray(coords) || coords.length < 2) continue;
          const latLngs = coords.map(([lng, lat]) => [lat, lng] as [number, number]);
          const line = L.polyline(latLngs, {
            color: strokeColor,
            weight,
            opacity: layer.opacity,
            dashArray,
          });
          line.on('click', onFeatureClick);
          if (feat.properties.name) {
            line.bindTooltip(String(feat.properties.name), { sticky: true });
          }
          line.addTo(group);
        } else if (feat.geometryType === 'Polygon') {
          const rings = feat.coordinates as [number, number][][];
          if (!Array.isArray(rings) || !Array.isArray(rings[0]) || rings[0].length < 3) continue;
          const latLngRings = rings.map((r) =>
            r.map(([lng, lat]) => [lat, lng] as [number, number])
          );
          const poly = L.polygon(latLngRings, {
            color: strokeColor,
            weight,
            fillColor,
            fillOpacity: Math.min(0.85, layer.opacity * 0.45),
            opacity: layer.opacity,
            dashArray,
          });
          poly.on('click', onFeatureClick);
          if (feat.properties.name) {
            poly.bindTooltip(String(feat.properties.name), { sticky: true });
          }
          poly.addTo(group);
        }
      }
    }
  }, [gis.layers, workspace.selectedFeatureId]);

  // Render active drawing/measurement sketch preview
  useEffect(() => {
    const group = sketchGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (sketchPoints.length === 0) return;

    const isMeasure =
      workspace.activeTool === 'measure_distance' || workspace.activeTool === 'measure_area';
    const color = isMeasure ? '#F59E0B' : '#10B981';

    if (
      (workspace.activeTool === 'draw_polygon' || workspace.activeTool === 'measure_area') &&
      sketchPoints.length >= 3
    ) {
      L.polygon(sketchPoints, {
        color,
        weight: 2.5,
        dashArray: '5 4',
        fillColor: color,
        fillOpacity: 0.22,
      }).addTo(group);
    } else if (sketchPoints.length >= 2) {
      L.polyline(sketchPoints, {
        color,
        weight: 3,
        dashArray: '5 4',
      }).addTo(group);
    }

    sketchPoints.forEach((pt) => {
      L.circleMarker(pt, {
        radius: 5,
        color: '#FFFFFF',
        weight: 2,
        fillColor: color,
        fillOpacity: 1,
      }).addTo(group);
    });
  }, [sketchPoints, workspace.activeTool]);

  // Render GPS location marker
  useEffect(() => {
    const group = gpsGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!gpsPosition) return;

    L.circle([gpsPosition.lat, gpsPosition.lng], {
      radius: gpsPosition.accuracy,
      color: '#0EA5E9',
      weight: 1.5,
      fillColor: '#0EA5E9',
      fillOpacity: 0.14,
    }).addTo(group);

    L.circleMarker([gpsPosition.lat, gpsPosition.lng], {
      radius: 7,
      color: '#FFFFFF',
      weight: 2.5,
      fillColor: '#0284C7',
      fillOpacity: 1,
    })
      .bindTooltip('Current GPS Location')
      .addTo(group);
  }, [gpsPosition]);

  // Handle zoom & full extent commands (only trigger when zoomCommand identity changes)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !zoomCommand) return;
    const curGis = gisRef.current;
    if (zoomCommand.type === 'in') map.zoomIn();
    if (zoomCommand.type === 'out') map.zoomOut();
    if (zoomCommand.type === 'bounds' && zoomCommand.bounds) {
      map.fitBounds(zoomCommand.bounds, { padding: [48, 48], maxZoom: 17 });
    }
    if (zoomCommand.type === 'extent') {
      const allCoords: [number, number][] = [];
      curGis.layers.forEach((l) => {
        if (!l.visible) return;
        l.features.forEach((f) => {
          if (f.geometryType === 'Point') {
            const c = f.coordinates as [number, number];
            allCoords.push([c[1], c[0]]);
          } else if (f.geometryType === 'LineString') {
            (f.coordinates as [number, number][]).forEach(([lng, lat]) =>
              allCoords.push([lat, lng])
            );
          } else if (f.geometryType === 'Polygon') {
            ((f.coordinates as [number, number][][])[0] || []).forEach(([lng, lat]) =>
              allCoords.push([lat, lng])
            );
          }
        });
      });
      if (allCoords.length >= 2) {
        map.fitBounds(L.latLngBounds(allCoords), { padding: [48, 48], maxZoom: 16 });
      } else {
        map.setView(curGis.center, 14);
      }
    }
  }, [zoomCommand]);

  // Handle fly-to commands (from spatial search or attribute table row)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyToCommand) return;
    map.flyTo([flyToCommand.lat, flyToCommand.lng], flyToCommand.zoom ?? Math.max(map.getZoom(), 15), {
      duration: 0.65,
    });
  }, [flyToCommand]);

  // Handle GPS trigger
  useEffect(() => {
    if (gpsTriggerSeq === 0) return;
    const map = mapRef.current;
    if (!map) return;

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const next = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: Math.min(250, Math.max(20, pos.coords.accuracy || 35)),
          };
          setGpsPosition(next);
          map.flyTo([next.lat, next.lng], 16, { duration: 0.7 });
          onStatusToastRef.current('GPS location locked');
        },
        () => {
          // Graceful fallback to map center simulation if browser geolocation permission is blocked
          const c = map.getCenter();
          setGpsPosition({ lat: c.lat, lng: c.lng, accuracy: 45 });
          onStatusToastRef.current('Simulated field GPS lock at current center');
        },
        { enableHighAccuracy: true, timeout: 4500 }
      );
    }
  }, [gpsTriggerSeq]);

  const handleFinishSketch = () => {
    const tool = workspace.activeTool;
    if (tool === 'draw_line' && sketchPoints.length >= 2) {
      const targetLayer =
        gis.layers.find((l) => l.id === workspace.selectedLayerId && l.geometryType === 'LineString') ||
        gis.layers.find((l) => l.geometryType === 'LineString');
      const coords = sketchPoints.map(([lat, lng]) => [
        Number(lng.toFixed(6)),
        Number(lat.toFixed(6)),
      ]);
      const newFeat: GISFeature = {
        id: gid('feat'),
        geometryType: 'LineString',
        coordinates: coords,
        properties: {
          name: `Line ${(targetLayer?.features.length || 0) + 1}`,
          length: formatDistance(lineLengthMeters(sketchPoints)),
          status: 'Draft',
        },
      };
      if (targetLayer) {
        dispatch({ type: 'ADD_GIS_FEATURE', layerId: targetLayer.id, feature: newFeat });
        onUpdateWorkspace({ selectedLayerId: targetLayer.id, selectedFeatureId: newFeat.id });
      } else {
        const layer: GISLayer = {
          id: gid('layer'),
          name: 'Digitized Lines',
          geometryType: 'LineString',
          visible: true,
          opacity: 0.9,
          zIndex: gis.layers.length + 1,
          style: { fillColor: '#2563EB', strokeColor: '#2563EB', strokeWidth: 3, radius: 5 },
          features: [newFeat],
        };
        dispatch({ type: 'ADD_GIS_LAYER', layer });
        onUpdateWorkspace({ selectedLayerId: layer.id, selectedFeatureId: newFeat.id });
      }
      setSketchPoints([]);
      onSetTool('select');
      onStatusToast('LineString saved');
      return;
    }

    if (tool === 'draw_polygon' && sketchPoints.length >= 3) {
      const targetLayer =
        gis.layers.find((l) => l.id === workspace.selectedLayerId && l.geometryType === 'Polygon') ||
        gis.layers.find((l) => l.geometryType === 'Polygon');
      const ring = [
        ...sketchPoints.map(([lat, lng]) => [Number(lng.toFixed(6)), Number(lat.toFixed(6))]),
        [Number(sketchPoints[0][1].toFixed(6)), Number(sketchPoints[0][0].toFixed(6))],
      ];
      const newFeat: GISFeature = {
        id: gid('feat'),
        geometryType: 'Polygon',
        coordinates: [ring],
        properties: {
          name: `Polygon ${(targetLayer?.features.length || 0) + 1}`,
          area: formatArea(polygonAreaSqMeters(sketchPoints)),
          status: 'Draft',
        },
      };
      if (targetLayer) {
        dispatch({ type: 'ADD_GIS_FEATURE', layerId: targetLayer.id, feature: newFeat });
        onUpdateWorkspace({ selectedLayerId: targetLayer.id, selectedFeatureId: newFeat.id });
      } else {
        const layer: GISLayer = {
          id: gid('layer'),
          name: 'Digitized Polygons',
          geometryType: 'Polygon',
          visible: true,
          opacity: 0.75,
          zIndex: gis.layers.length + 1,
          style: { fillColor: '#0D9488', strokeColor: '#0F766E', strokeWidth: 2, radius: 6 },
          features: [newFeat],
        };
        dispatch({ type: 'ADD_GIS_LAYER', layer });
        onUpdateWorkspace({ selectedLayerId: layer.id, selectedFeatureId: newFeat.id });
      }
      setSketchPoints([]);
      onSetTool('select');
      onStatusToast('Polygon saved');
    }
  };

  const handleFieldQuickCapture = () => {
    const map = mapRef.current;
    const center = map ? map.getCenter() : { lat: gis.center[0], lng: gis.center[1] };
    const ptLat = gpsPosition ? gpsPosition.lat : center.lat;
    const ptLng = gpsPosition ? gpsPosition.lng : center.lng;

    const targetLayer =
      gis.layers.find((l) => l.id === workspace.selectedLayerId && l.geometryType === 'Point') ||
      gis.layers.find((l) => l.geometryType === 'Point');

    const newFeat: GISFeature = {
      id: gid('feat'),
      geometryType: 'Point',
      coordinates: [Number(ptLng.toFixed(6)), Number(ptLat.toFixed(6))],
      properties: {
        name: `Field Observation ${(targetLayer?.features.length || 0) + 1}`,
        source: gpsPosition ? 'GPS Lock' : 'Map Center',
        capturedAt: new Date().toLocaleTimeString(),
        status: 'Captured',
      },
    };
    if (targetLayer) {
      dispatch({ type: 'ADD_GIS_FEATURE', layerId: targetLayer.id, feature: newFeat });
      onUpdateWorkspace({ selectedLayerId: targetLayer.id, selectedFeatureId: newFeat.id });
      onStatusToast('Field checkpoint captured');
    }
  };

  const isSketching =
    workspace.activeTool === 'draw_line' ||
    workspace.activeTool === 'draw_polygon' ||
    workspace.activeTool === 'measure_distance' ||
    workspace.activeTool === 'measure_area';

  const measureReadout = useMemo(() => {
    if (workspace.activeTool === 'measure_distance' && sketchPoints.length >= 2) {
      return `Distance: ${formatDistance(lineLengthMeters(sketchPoints))}`;
    }
    if (workspace.activeTool === 'measure_area' && sketchPoints.length >= 3) {
      return `Area: ${formatArea(polygonAreaSqMeters(sketchPoints))}`;
    }
    return null;
  }, [sketchPoints, workspace.activeTool]);

  const totalFeatures = gis.layers.reduce((sum, l) => sum + l.features.length, 0);
  const visibleLayersCount = gis.layers.filter((l) => l.visible).length;

  const cursorClass =
    workspace.activeTool === 'pan'
      ? 'cursor-grab'
      : workspace.activeTool === 'select'
      ? 'cursor-default'
      : 'cursor-crosshair';

  return (
    <div
      className={`relative flex-1 min-w-0 min-h-0 overflow-hidden ${cursorClass}`}
      style={{ backgroundColor: tileConfig.bg }}
    >
      {/* Leaflet Mount */}
      <div ref={containerRef} className="w-full h-full z-0" />

      {/* Layout Mode: Map + Dashboard compact KPI strip */}
      {gis.mapLayout === 'map_dashboard' && (
        <div className="absolute top-3 left-3 z-[400] bg-slate-950/85 backdrop-blur-md text-white border border-slate-700/80 rounded-xl px-3.5 py-2 flex items-center gap-4 shadow-lg pointer-events-auto">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Layers</div>
            <div className="text-sm font-bold tabular-nums">
              {visibleLayersCount}/{gis.layers.length}
            </div>
          </div>
          <div className="w-px h-6 bg-slate-700" />
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Features</div>
            <div className="text-sm font-bold tabular-nums">{totalFeatures}</div>
          </div>
          <div className="w-px h-6 bg-slate-700" />
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">CRS</div>
            <div className="text-xs font-semibold tabular-nums text-emerald-300">
              {gis.coordinateReferenceSystem}
            </div>
          </div>
        </div>
      )}

      {/* Active Drawing / Measurement HUD Bar */}
      {(isSketching || workspace.activeTool === 'draw_point') && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[450] bg-slate-950/92 backdrop-blur-md text-white border border-emerald-500/50 rounded-xl px-3.5 py-2 shadow-xl flex items-center gap-3 max-w-[92%]">
          <div className="text-xs">
            <span className="font-semibold text-emerald-300">
              {workspace.activeTool === 'draw_point' && 'Click map to place Point'}
              {workspace.activeTool === 'draw_line' && `Drawing Line (${sketchPoints.length} pts)`}
              {workspace.activeTool === 'draw_polygon' &&
                `Drawing Polygon (${sketchPoints.length} pts)`}
              {workspace.activeTool === 'measure_distance' &&
                (measureReadout || 'Click points on map to measure distance')}
              {workspace.activeTool === 'measure_area' &&
                (measureReadout || 'Click 3+ vertices on map to measure area')}
            </span>
          </div>

          {(workspace.activeTool === 'draw_line' || workspace.activeTool === 'draw_polygon') &&
            sketchPoints.length >= (workspace.activeTool === 'draw_polygon' ? 3 : 2) && (
              <button
                type="button"
                onClick={handleFinishSketch}
                className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Finish</span>
              </button>
            )}

          {sketchPoints.length > 0 && (
            <button
              type="button"
              onClick={() => setSketchPoints([])}
              className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs flex items-center gap-1 cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setSketchPoints([]);
              onSetTool('select');
            }}
            title="Exit tool"
            className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Identify Feature Card */}
      {identifyFeature && (
        <div className="absolute top-3 right-3 z-[450] w-64 bg-white border border-slate-200 rounded-xl shadow-xl p-3 text-xs">
          <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-100">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                {identifyFeature.layerName}
              </div>
              <div className="font-bold text-slate-900">
                {String(identifyFeature.feature.properties.name || identifyFeature.feature.id)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIdentifyFeature(null)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="mt-2 space-y-1 max-h-40 overflow-y-auto">
            <div className="text-[11px] font-medium text-slate-600 tabular-nums">
              {identifyFeature.feature.geometryType} · {identifyFeature.summary}
            </div>
            {Object.entries(identifyFeature.feature.properties).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-500 truncate">{k}</span>
                <span className="font-medium text-slate-800 truncate">{String(v)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Field Data Collection / Mobile GIS Touch Quick-Capture Button */}
      {(gis.mapLayout === 'field_collection' || gis.gisApplicationType === 'mobile_gis') && (
        <div className="absolute bottom-12 right-4 z-[420] flex flex-col gap-2">
          <button
            type="button"
            onClick={handleFieldQuickCapture}
            className="min-h-[44px] px-4 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xl flex items-center gap-2 cursor-pointer"
          >
            <MapPin className="w-4 h-4" />
            <span>Capture Point</span>
          </button>
          {gis.gpsSupport && (
            <button
              type="button"
              onClick={() => {
                const map = mapRef.current;
                if (map && gpsPosition) map.flyTo([gpsPosition.lat, gpsPosition.lng], 16);
              }}
              className="min-h-[44px] px-4 py-2 rounded-full bg-slate-900/90 hover:bg-slate-900 text-white text-xs font-semibold shadow-lg flex items-center justify-center gap-1.5 border border-slate-700 cursor-pointer"
            >
              <Crosshair className="w-4 h-4 text-sky-400" />
              <span>Center GPS</span>
            </button>
          )}
        </div>
      )}

      {/* Bottom-Left Live Coordinate & Zoom HUD */}
      <div className="absolute bottom-2.5 left-2.5 z-[400] bg-slate-950/85 backdrop-blur-md text-slate-100 border border-slate-700/80 rounded-lg px-2.5 py-1 text-[11px] flex items-center gap-3 shadow-md pointer-events-none">
        <span className="tabular-nums font-mono">
          {workspace.cursorCoord
            ? formatCoordinates(
                workspace.cursorCoord.lat,
                workspace.cursorCoord.lng,
                gis.coordinateReferenceSystem,
                gis.customCrsCode
              )
            : formatCoordinates(
                liveCenter[0],
                liveCenter[1],
                gis.coordinateReferenceSystem,
                gis.customCrsCode
              )}
        </span>
        <span className="text-slate-500">|</span>
        <span className="tabular-nums text-emerald-300 font-semibold">Zoom {liveZoom}</span>
        {workspace.offlinePreview && (
          <>
            <span className="text-slate-500">|</span>
            <span className="text-amber-300 font-medium">Offline Vector Grid</span>
          </>
        )}
      </div>
    </div>
  );
}
