import {
  GISApplicationType,
  GISBasemapStyle,
  GISCapabilityId,
  GISCoordinateSystem,
  GISFeature,
  GISGeometryType,
  GISLayer,
  GISMapLayout,
  GISMapProvider,
  GISProjectConfig,
  GISWorkspaceState,
} from '../types/studio';

export const GIS_APPLICATION_TYPES: { id: GISApplicationType; label: string; desc: string }[] = [
  { id: 'web_gis', label: 'Web GIS', desc: 'Browser-based spatial portal & vector studio' },
  { id: 'mobile_gis', label: 'Mobile GIS', desc: 'Touch-optimized field mapping & GPS capture' },
  { id: 'desktop_gis', label: 'Desktop GIS', desc: 'Precision cartography & heavy spatial editing' },
  { id: 'cross_platform_gis', label: 'Cross-Platform GIS', desc: 'Unified web, tablet & mobile field workflow' },
];

export const GIS_MAP_LAYOUTS: { id: GISMapLayout; label: string; desc: string; recommended?: boolean }[] = [
  { id: 'map_first', label: 'Map-First', desc: 'Full-bleed interactive map with floating controls', recommended: true },
  { id: 'map_sidebar', label: 'Map + Sidebar', desc: 'Persistent layer tree and legend beside the map' },
  { id: 'map_dashboard', label: 'Map + Dashboard', desc: 'Compact spatial summary strip over the live map' },
  { id: 'field_collection', label: 'Field Data Collection', desc: 'Rapid GPS capture & survey form drawer' },
  { id: 'map_attribute_table', label: 'Map + Attribute Table', desc: 'Split map viewport with bottom data grid' },
];

export const GIS_MAP_PROVIDERS: { id: GISMapProvider; label: string; desc: string }[] = [
  { id: 'osm', label: 'OpenStreetMap', desc: 'Free open community street & topographic tiles' },
  { id: 'maplibre', label: 'MapLibre-compatible', desc: 'Open Carto / MapLibre basemap tile endpoints' },
  { id: 'custom', label: 'Custom Tile Provider', desc: 'Provide any XYZ {z}/{x}/{y} tile server URL' },
];

export const GIS_BASEMAP_STYLES: { id: GISBasemapStyle; label: string; swatch: string }[] = [
  { id: 'streets', label: 'Streets', swatch: '#E2E8F0' },
  { id: 'satellite', label: 'Satellite', swatch: '#14532D' },
  { id: 'terrain', label: 'Terrain', swatch: '#D6D3D1' },
  { id: 'light', label: 'Light', swatch: '#F8FAFC' },
  { id: 'dark', label: 'Dark', swatch: '#0F172A' },
  { id: 'custom', label: 'Custom Basemap', swatch: '#334155' },
];

export const GIS_CRS_OPTIONS: { id: GISCoordinateSystem; label: string; desc: string }[] = [
  { id: 'EPSG:4326', label: 'WGS 84 (EPSG:4326)', desc: 'Geographic latitude / longitude degrees' },
  { id: 'EPSG:3857', label: 'Web Mercator (EPSG:3857)', desc: 'Projected meters for web slippy maps' },
  { id: 'UTM', label: 'UTM', desc: 'Universal Transverse Mercator zone meters' },
  { id: 'custom', label: 'Custom CRS', desc: 'Specify custom EPSG or local grid code' },
];

export const GIS_CAPABILITIES: { id: GISCapabilityId; label: string; group: 'Field & Map' | 'Drawing & Edit' | 'Analysis & Data' }[] = [
  { id: 'gps_geolocation', label: 'GPS / Geolocation', group: 'Field & Map' },
  { id: 'offline_maps', label: 'Vector-only preview (no cached map tiles)', group: 'Field & Map' },
  { id: 'layer_management', label: 'Layer Management', group: 'Field & Map' },
  { id: 'spatial_search', label: 'Spatial Search', group: 'Field & Map' },
  { id: 'feature_editing', label: 'Feature Editing', group: 'Drawing & Edit' },
  { id: 'point_drawing', label: 'Point Drawing', group: 'Drawing & Edit' },
  { id: 'line_drawing', label: 'Line Drawing', group: 'Drawing & Edit' },
  { id: 'polygon_drawing', label: 'Polygon Drawing', group: 'Drawing & Edit' },
  { id: 'distance_measurement', label: 'Distance Measurement', group: 'Analysis & Data' },
  { id: 'area_measurement', label: 'Area Measurement', group: 'Analysis & Data' },
  { id: 'attribute_tables', label: 'Attribute Tables', group: 'Analysis & Data' },
  { id: 'geospatial_data_import', label: 'Geospatial Data Import', group: 'Analysis & Data' },
  { id: 'map_export', label: 'Map Export', group: 'Analysis & Data' },
];

export const DEFAULT_GIS_CAPABILITIES: GISCapabilityId[] = [
  'gps_geolocation',
  'offline_maps',
  'layer_management',
  'feature_editing',
  'point_drawing',
  'line_drawing',
  'polygon_drawing',
  'area_measurement',
  'distance_measurement',
  'spatial_search',
  'attribute_tables',
  'map_export',
  'geospatial_data_import',
];

export function gid(prefix = 'gis'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function resolveBasemapTileConfig(
  provider: GISMapProvider,
  style: GISBasemapStyle,
  customTileUrl?: string
): { url: string | null; attribution: string; bg: string } {
  if (provider === 'custom' || style === 'custom') {
    const trimmed = customTileUrl?.trim();
    if (trimmed && trimmed.includes('{z}') && trimmed.includes('{x}') && trimmed.includes('{y}')) {
      return {
        url: trimmed,
        attribution: 'Custom Tile Provider',
        bg: '#0F172A',
      };
    }
    return { url: null, attribution: 'Custom Basemap Grid', bg: '#1E293B' };
  }

  if (style === 'satellite') {
    return {
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      attribution: 'Esri World Imagery / Open Basemap',
      bg: '#0B1915',
    };
  }

  if (style === 'terrain') {
    return {
      url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
      attribution: 'OpenTopoMap (CC-BY-SA)',
      bg: '#E7E5E4',
    };
  }

  if (style === 'dark') {
    return {
      url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
      attribution: 'CARTO Dark Matter · OpenStreetMap',
      bg: '#0B1120',
    };
  }

  if (style === 'light') {
    return {
      url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
      attribution: 'CARTO Positron · OpenStreetMap',
      bg: '#F8FAFC',
    };
  }

  if (provider === 'maplibre') {
    return {
      url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
      attribution: 'CARTO Voyager (MapLibre-compatible) · OpenStreetMap',
      bg: '#EEF2F6',
    };
  }

  return {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© OpenStreetMap contributors',
    bg: '#E8EEF3',
  };
}

export function createStarterGisConfig(opts?: {
  gisApplicationType?: GISApplicationType;
  mapLayout?: GISMapLayout;
  mapProvider?: GISMapProvider;
  customTileUrl?: string;
  basemapStyle?: GISBasemapStyle;
  coordinateReferenceSystem?: GISCoordinateSystem;
  customCrsCode?: string;
  enabledGISFeatures?: GISCapabilityId[];
  offlineSupport?: boolean;
  gpsSupport?: boolean;
}): GISProjectConfig {
  const gisApplicationType = opts?.gisApplicationType || 'web_gis';
  const mapLayout = opts?.mapLayout || 'map_first';
  const mapProvider = opts?.mapProvider || 'osm';
  const basemapStyle = opts?.basemapStyle || 'streets';
  const coordinateReferenceSystem = opts?.coordinateReferenceSystem || 'EPSG:4326';
  const enabledGISFeatures =
    opts?.enabledGISFeatures && opts.enabledGISFeatures.length > 0
      ? opts.enabledGISFeatures
      : [...DEFAULT_GIS_CAPABILITIES];

  const offlineSupport = opts?.offlineSupport ?? enabledGISFeatures.includes('offline_maps');
  const gpsSupport = opts?.gpsSupport ?? enabledGISFeatures.includes('gps_geolocation');

  // Seed domain-grounded geospatial layers around a clean coastal/urban survey area (Mogadishu / East Africa coast)
  const parcelsLayer: GISLayer = {
    id: gid('layer'),
    name: mapLayout === 'field_collection' ? 'Survey Zones' : 'Land Parcels & Zones',
    description: 'Cadastral land management boundaries and zoning polygons.',
    geometryType: 'Polygon',
    visible: true,
    opacity: 0.72,
    zIndex: 1,
    style: {
      fillColor: '#0D9488',
      strokeColor: '#0F766E',
      strokeWidth: 2,
      radius: 6,
    },
    features: [
      {
        id: gid('feat'),
        geometryType: 'Polygon',
        coordinates: [
          [
            [45.324, 2.044],
            [45.334, 2.044],
            [45.334, 2.036],
            [45.324, 2.036],
            [45.324, 2.044],
          ],
        ],
        properties: {
          name: 'District Sector A-12',
          code: 'PAR-104',
          landUse: 'Civic & Services',
          areaHa: 98.4,
          status: 'Verified',
        },
      },
      {
        id: gid('feat'),
        geometryType: 'Polygon',
        coordinates: [
          [
            [45.337, 2.046],
            [45.348, 2.046],
            [45.348, 2.038],
            [45.337, 2.038],
            [45.337, 2.046],
          ],
        ],
        properties: {
          name: 'Harbor Logistics Block',
          code: 'PAR-209',
          landUse: 'Commercial',
          areaHa: 108.2,
          status: 'Active Review',
        },
      },
    ],
  };

  const corridorsLayer: GISLayer = {
    id: gid('layer'),
    name: 'Transport & Utility Corridors',
    description: 'Primary transit routes and field inspection lines.',
    geometryType: 'LineString',
    visible: true,
    opacity: 0.9,
    zIndex: 2,
    style: {
      fillColor: '#2563EB',
      strokeColor: '#2563EB',
      strokeWidth: 3.5,
      radius: 5,
    },
    features: [
      {
        id: gid('feat'),
        geometryType: 'LineString',
        coordinates: [
          [45.316, 2.034],
          [45.326, 2.039],
          [45.336, 2.042],
          [45.351, 2.045],
        ],
        properties: {
          name: 'Coastal Arterial Corridor',
          code: 'LIN-01',
          surface: 'Paved Primary',
          lengthKm: 4.12,
          status: 'Operational',
        },
      },
      {
        id: gid('feat'),
        geometryType: 'LineString',
        coordinates: [
          [45.329, 2.052],
          [45.332, 2.041],
          [45.335, 2.031],
        ],
        properties: {
          name: 'North-South Water Trunk',
          code: 'LIN-04',
          surface: 'Utility Main',
          lengthKm: 2.48,
          status: 'Inspected',
        },
      },
    ],
  };

  const pointsLayer: GISLayer = {
    id: gid('layer'),
    name: mapLayout === 'field_collection' ? 'Field Survey Checkpoints' : 'POI & Field Stations',
    description: 'Geocoded points of interest, sensors, and field collection markers.',
    geometryType: 'Point',
    visible: true,
    opacity: 1,
    zIndex: 3,
    style: {
      fillColor: '#F59E0B',
      strokeColor: '#FFFFFF',
      strokeWidth: 2,
      radius: 8,
    },
    features: [
      {
        id: gid('feat'),
        geometryType: 'Point',
        coordinates: [45.329, 2.04],
        properties: {
          name: 'Central Survey Station',
          code: 'PT-001',
          category: 'Control Point',
          elevationM: 14,
          status: 'Online',
        },
      },
      {
        id: gid('feat'),
        geometryType: 'Point',
        coordinates: [45.342, 2.042],
        properties: {
          name: 'East Port Telemetry Node',
          code: 'PT-002',
          category: 'Sensor',
          elevationM: 8,
          status: 'Online',
        },
      },
      {
        id: gid('feat'),
        geometryType: 'Point',
        coordinates: [45.321, 2.036],
        properties: {
          name: 'West Field Depot',
          code: 'PT-003',
          category: 'Field Base',
          elevationM: 22,
          status: 'Scheduled',
        },
      },
    ],
  };

  return {
    applicationType: 'gis',
    gisApplicationType,
    mapLayout,
    mapProvider,
    customTileUrl: opts?.customTileUrl,
    basemapStyle,
    coordinateReferenceSystem,
    customCrsCode: opts?.customCrsCode,
    enabledGISFeatures,
    offlineSupport,
    gpsSupport,
    center: [2.0405, 45.334],
    zoom: 14,
    layers: [parcelsLayer, corridorsLayer, pointsLayer],
  };
}

export function getDefaultGisWorkspaceState(
  gis: GISProjectConfig,
  viewportWidth = 1280
): GISWorkspaceState {
  const isCompact = viewportWidth < 1024;
  const isNarrow = viewportWidth < 768;

  const openLeftByLayout =
    gis.mapLayout === 'map_sidebar' || (!isCompact && gis.mapLayout !== 'map_first');
  const openBottomByLayout = gis.mapLayout === 'map_attribute_table';

  return {
    leftOpen: openLeftByLayout,
    leftWidth: 268,
    leftSection: 'layers',
    rightOpen: !isCompact && gis.mapLayout !== 'map_first',
    rightWidth: 300,
    bottomOpen: openBottomByLayout,
    bottomHeight: 210,
    bottomTab: gis.mapLayout === 'map_attribute_table' ? 'attribute_table' : 'attribute_table',
    activeTool: 'select',
    selectedLayerId: gis.layers[gis.layers.length - 1]?.id || null,
    selectedFeatureId: null,
    cursorCoord: null,
    offlinePreview: false,
  };
}

// Coordinate conversion & geospatial math utilities
export function toWebMercator(lat: number, lng: number): { x: number; y: number } {
  const R = 6378137;
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const x = (lng * Math.PI * R) / 180;
  const y = Math.log(Math.tan(((90 + clampedLat) * Math.PI) / 360)) * R;
  return { x, y };
}

export function toUTM(lat: number, lng: number): { zone: number; band: string; easting: number; northing: number } {
  const zone = Math.floor((lng + 180) / 6) + 1;
  const band = lat >= 0 ? 'N' : 'S';
  const latRad = (lat * Math.PI) / 180;
  const lngRad = (lng * Math.PI) / 180;
  const centralMeridian = (((zone - 1) * 6 - 180 + 3) * Math.PI) / 180;
  const a = 6378137;
  const e2 = 0.00669438;
  const n = a / Math.sqrt(1 - e2 * Math.sin(latRad) ** 2);
  const t = Math.tan(latRad) ** 2;
  const c = (e2 / (1 - e2)) * Math.cos(latRad) ** 2;
  const A = Math.cos(latRad) * (lngRad - centralMeridian);
  const M =
    a *
    ((1 - e2 / 4 - (3 * e2 ** 2) / 64) * latRad -
      ((3 * e2) / 8 + (3 * e2 ** 2) / 32) * Math.sin(2 * latRad) +
      ((15 * e2 ** 2) / 256) * Math.sin(4 * latRad));

  const easting = 0.9996 * n * (A + ((1 - t + c) * A ** 3) / 6) + 500000;
  let northing = 0.9996 * (M + n * Math.tan(latRad) * ((A ** 2) / 2 + ((5 - t + 9 * c + 4 * c ** 2) * A ** 4) / 24));
  if (lat < 0) northing += 10000000;
  return { zone, band, easting: Math.round(easting), northing: Math.round(northing) };
}

export function formatCoordinates(
  lat: number,
  lng: number,
  crs: GISCoordinateSystem,
  customCode?: string
): string {
  if (crs === 'EPSG:3857') {
    const m = toWebMercator(lat, lng);
    return `X ${m.x.toFixed(1)} m, Y ${m.y.toFixed(1)} m (EPSG:3857)`;
  }
  if (crs === 'UTM') {
    const u = toUTM(lat, lng);
    return `${u.zone}${u.band} ${u.easting}E ${u.northing}N (UTM)`;
  }
  if (crs === 'custom') {
    return `${lat.toFixed(5)}°, ${lng.toFixed(5)}° (${customCode || 'Custom CRS'})`;
  }
  return `${lat.toFixed(5)}°, ${lng.toFixed(5)}° (EPSG:4326)`;
}

export function haversineMeters(a: [number, number], b: [number, number]): number {
  const R = 6371000;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const lat1 = (a[0] * Math.PI) / 180;
  const lat2 = (b[0] * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function lineLengthMeters(latLngs: [number, number][]): number {
  let total = 0;
  for (let i = 1; i < latLngs.length; i++) {
    total += haversineMeters(latLngs[i - 1], latLngs[i]);
  }
  return total;
}

export function polygonAreaSqMeters(latLngs: [number, number][]): number {
  if (latLngs.length < 3) return 0;
  const R = 6378137;
  let area = 0;
  for (let i = 0; i < latLngs.length; i++) {
    const [lat1, lng1] = latLngs[i];
    const [lat2, lng2] = latLngs[(i + 1) % latLngs.length];
    const phi1 = (lat1 * Math.PI) / 180;
    const phi2 = (lat2 * Math.PI) / 180;
    const lam1 = (lng1 * Math.PI) / 180;
    const lam2 = (lng2 * Math.PI) / 180;
    area += (lam2 - lam1) * (2 + Math.sin(phi1) + Math.sin(phi2));
  }
  return Math.abs((area * R * R) / 2);
}

export function formatDistance(meters: number): string {
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  return `${Math.round(meters)} m`;
}

export function formatArea(sqMeters: number): string {
  if (sqMeters >= 1000000) return `${(sqMeters / 1000000).toFixed(3)} km²`;
  if (sqMeters >= 10000) return `${(sqMeters / 10000).toFixed(2)} ha`;
  return `${Math.round(sqMeters)} m²`;
}

export function getFeatureCentroid(feature: GISFeature): [number, number] {
  if (feature.geometryType === 'Point') {
    const c = feature.coordinates as [number, number];
    return [c[1], c[0]];
  }
  if (feature.geometryType === 'LineString') {
    const pts = feature.coordinates as [number, number][];
    if (!pts.length) return [0, 0];
    const mid = pts[Math.floor(pts.length / 2)];
    return [mid[1], mid[0]];
  }
  const ring = (feature.coordinates as [number, number][][])[0] || [];
  if (!ring.length) return [0, 0];
  let latSum = 0;
  let lngSum = 0;
  ring.forEach(([lng, lat]) => {
    latSum += lat;
    lngSum += lng;
  });
  return [latSum / ring.length, lngSum / ring.length];
}

export function getFeatureMetrics(feature: GISFeature): { vertexCount: number; summary: string } {
  if (feature.geometryType === 'Point') {
    return { vertexCount: 1, summary: 'Single Point Coordinate' };
  }
  if (feature.geometryType === 'LineString') {
    const coords = (feature.coordinates as [number, number][]) || [];
    const latLngs = coords.map(([lng, lat]) => [lat, lng] as [number, number]);
    return {
      vertexCount: coords.length,
      summary: `Length ${formatDistance(lineLengthMeters(latLngs))}`,
    };
  }
  const ring = ((feature.coordinates as [number, number][][]) || [[]])[0] || [];
  const latLngs = ring.map(([lng, lat]) => [lat, lng] as [number, number]);
  return {
    vertexCount: ring.length,
    summary: `Area ${formatArea(polygonAreaSqMeters(latLngs))}`,
  };
}

export function exportLayersAsGeoJSON(layers: GISLayer[], projectName: string): string {
  const features = layers.flatMap((layer) =>
    layer.features.map((feat) => ({
      type: 'Feature',
      id: feat.id,
      properties: {
        ...feat.properties,
        _layer: layer.name,
      },
      geometry: {
        type: feat.geometryType,
        coordinates: feat.coordinates,
      },
    }))
  );
  return JSON.stringify(
    {
      type: 'FeatureCollection',
      name: projectName,
      features,
    },
    null,
    2
  );
}

export function parseGeoJSONToLayer(rawJson: string, layerName: string, zIndex: number): GISLayer | null {
  try {
    const parsed = JSON.parse(rawJson);
    const rawFeatures =
      parsed.type === 'FeatureCollection' && Array.isArray(parsed.features)
        ? parsed.features
        : parsed.type === 'Feature'
        ? [parsed]
        : [];
    if (rawFeatures.length === 0) return null;

    const features: GISFeature[] = [];
    let primaryType: GISGeometryType = 'Point';

    for (const f of rawFeatures) {
      if (!f?.geometry?.type || !f?.geometry?.coordinates) continue;
      const gType = f.geometry.type as string;
      if (gType === 'Point' || gType === 'LineString' || gType === 'Polygon') {
        if (features.length === 0) primaryType = gType;
        features.push({
          id: gid('feat'),
          geometryType: gType,
          coordinates: f.geometry.coordinates,
          properties: typeof f.properties === 'object' && f.properties ? { ...f.properties } : { name: 'Imported Feature' },
        });
      }
    }
    if (features.length === 0) return null;

    const color =
      primaryType === 'Polygon' ? '#10B981' : primaryType === 'LineString' ? '#6366F1' : '#EF4444';

    return {
      id: gid('layer'),
      name: layerName || 'Imported GeoJSON',
      description: `Imported ${features.length} spatial feature(s)`,
      geometryType: primaryType,
      visible: true,
      opacity: 0.85,
      zIndex,
      style: {
        fillColor: color,
        strokeColor: primaryType === 'Point' ? '#FFFFFF' : color,
        strokeWidth: primaryType === 'LineString' ? 3 : 2,
        radius: 7,
      },
      features,
    };
  } catch {
    return null;
  }
}
