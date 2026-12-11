export type StudioWorkspaceTab =
  | 'create'
  | 'planner'
  | 'sitemap'
  | 'wireframe'
  | 'design'
  | 'responsive'
  | 'prototype'
  | 'handoff';

export type ResponsiveStrategy = 'desktop-first' | 'mobile-first' | 'responsive';

export type TargetPlatform = 'web' | 'desktop' | 'mobile' | 'cross-platform';

export type ScreenOrientation = 'landscape' | 'portrait';

export type StartingPointMode = 'template' | 'blank' | 'ai';

export type BreakpointMode = 'desktop' | 'tablet' | 'mobile';

export type LeftNavSection =
  | 'select'
  | 'layers'
  | 'components'
  | 'assets'
  | 'templates'
  | 'pages'
  | 'user_flow'
  | 'wireframes'
  | 'design_system'
  | 'settings';

export type CanvasToolId =
  | 'select'
  | 'move'
  | 'pan'
  | 'frame'
  | 'text'
  | 'shapes'
  | 'image'
  | 'components'
  | 'comment';

export type WorkspacePreviewMode = 'canvas' | 'responsive' | 'prototype';

export type BottomWorkspaceTab = 'pages' | 'wireframes' | 'user_flow';

export interface WorkspaceState {
  leftOpen: boolean;
  leftWidth: number;
  leftSection: LeftNavSection;
  rightOpen: boolean;
  rightWidth: number;
  bottomOpen: boolean;
  bottomHeight: number;
  bottomTab: BottomWorkspaceTab;
  bottomFullscreen: 'none' | BottomWorkspaceTab;
  activeTool: CanvasToolId;
  canvasMode: 'design' | 'wireframe';
  previewMode: WorkspacePreviewMode;
  zoom: number;
  panOffset: { x: number; y: number };
  showGrid: boolean;
  showRulers: boolean;
  showGuides: boolean;
  snapToGrid: boolean;
  isFullscreenCanvas: boolean;
  selectionTarget: 'canvas' | 'screen' | 'element';
}

export type BaseDesignSystem =
  | 'material3'
  | 'apple_hig'
  | 'fluent2'
  | 'ibm_carbon'
  | 'ant_design'
  | 'custom';

export type VisualStyleId =
  | 'minimalism'
  | 'glassmorphism'
  | 'neumorphism'
  | 'flat'
  | 'skeuomorphism'
  | 'bento'
  | 'dark_ui';

export type FontFamilyOption =
  | 'Plus Jakarta Sans'
  | 'Inter'
  | 'Roboto'
  | 'JetBrains Mono'
  | 'Playfair Display'
  | 'System UI';

export type ShadowLevel = 'none' | 'subtle' | 'medium' | 'elevated' | 'brutalist';

export type ElementType =
  | 'header'
  | 'navbar'
  | 'sidebar'
  | 'hero'
  | 'section'
  | 'grid'
  | 'card'
  | 'pricing'
  | 'form'
  | 'table'
  | 'chart'
  | 'button'
  | 'text'
  | 'image'
  | 'search_bar'
  | 'tabs'
  | 'dropdown'
  | 'modal_trigger'
  | 'footer';

export type ApplicationCategoryType = 'standard' | 'gis' | 'code';

export type GISApplicationType =
  | 'web_gis'
  | 'mobile_gis'
  | 'desktop_gis'
  | 'cross_platform_gis';

export type GISMapLayout =
  | 'map_first'
  | 'map_sidebar'
  | 'map_dashboard'
  | 'field_collection'
  | 'map_attribute_table';

export type GISMapProvider = 'osm' | 'maplibre' | 'custom';

export type GISBasemapStyle =
  | 'streets'
  | 'satellite'
  | 'terrain'
  | 'light'
  | 'dark'
  | 'custom';

export type GISCoordinateSystem = 'EPSG:4326' | 'EPSG:3857' | 'UTM' | 'custom';

export type GISCapabilityId =
  | 'gps_geolocation'
  | 'offline_maps'
  | 'layer_management'
  | 'feature_editing'
  | 'point_drawing'
  | 'line_drawing'
  | 'polygon_drawing'
  | 'area_measurement'
  | 'distance_measurement'
  | 'spatial_search'
  | 'attribute_tables'
  | 'map_export'
  | 'geospatial_data_import';

export type GISGeometryType = 'Point' | 'LineString' | 'Polygon';

export interface GISFeature {
  id: string;
  geometryType: GISGeometryType;
  coordinates: unknown;
  properties: Record<string, string | number | boolean>;
}

export interface GISLayerStyle {
  fillColor: string;
  strokeColor: string;
  strokeWidth: number;
  radius: number;
  dashed?: boolean;
}

export interface GISLayer {
  id: string;
  name: string;
  description?: string;
  geometryType: GISGeometryType;
  visible: boolean;
  opacity: number;
  zIndex: number;
  style: GISLayerStyle;
  features: GISFeature[];
}

export interface GISProjectConfig {
  applicationType: 'gis';
  gisApplicationType: GISApplicationType;
  mapLayout: GISMapLayout;
  mapProvider: GISMapProvider;
  customTileUrl?: string;
  basemapStyle: GISBasemapStyle;
  coordinateReferenceSystem: GISCoordinateSystem;
  customCrsCode?: string;
  enabledGISFeatures: GISCapabilityId[];
  offlineSupport: boolean;
  gpsSupport: boolean;
  center: [number, number];
  zoom: number;
  layers: GISLayer[];
}

export type GISWorkspaceTool =
  | 'select'
  | 'pan'
  | 'identify'
  | 'draw_point'
  | 'draw_line'
  | 'draw_polygon'
  | 'measure_distance'
  | 'measure_area';

export type GISLeftSection =
  | 'layers'
  | 'basemaps'
  | 'data_sources'
  | 'legend'
  | 'tools'
  | 'assets'
  | 'structure';

export type GISBottomTab =
  | 'attribute_table'
  | 'coordinates'
  | 'layer_info'
  | 'validation'
  | 'user_flow';

export interface GISWorkspaceState {
  leftOpen: boolean;
  leftWidth: number;
  leftSection: GISLeftSection;
  rightOpen: boolean;
  rightWidth: number;
  bottomOpen: boolean;
  bottomHeight: number;
  bottomTab: GISBottomTab;
  activeTool: GISWorkspaceTool;
  selectedLayerId: string | null;
  selectedFeatureId: string | null;
  cursorCoord: { lat: number; lng: number } | null;
  offlinePreview: boolean;
}

export interface ProjectMetadata {
  id: string;
  name: string;
  description: string;
  category: string;
  applicationType?: ApplicationCategoryType;
  targetAudience: string;
  userRoles: string[];
  objectives: string[];
  requiredFeatures: string[];
  requiredPages: string[];
  strategy: ResponsiveStrategy;
  targetPlatform?: TargetPlatform;
  orientation?: ScreenOrientation;
  selectedLayout?: string;
  startingPoint?: StartingPointMode;
  updatedAt: string;
}

export interface DesignSystemConfig {
  baseSystem: BaseDesignSystem;
  visualStyles: VisualStyleId[];
  themeMode: 'light' | 'dark';
  fontFamily: FontFamilyOption;
  fontScale: 'compact' | 'default' | 'spacious';
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  radius: number;
  shadow: ShadowLevel;
  spacingUnit: number;
}

export interface ElementFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ElementLayoutProps {
  display: 'block' | 'flex' | 'grid';
  flexDirection: 'row' | 'column';
  justifyContent: 'flex-start' | 'center' | 'space-between' | 'flex-end';
  alignItems: 'stretch' | 'flex-start' | 'center' | 'flex-end';
  gridCols: number;
  gap: number;
  padding: number;
  margin: number;
  positionMode: 'free' | 'flow';
}

export interface ElementAppearanceProps {
  background: string;
  gradient: string;
  textColor: string;
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
  shadow: ShadowLevel;
  opacity: number;
  fontSize: number;
  fontWeight: '400' | '500' | '600' | '700';
  fontFamilyOverride?: FontFamilyOption;
  lineHeight?: number;
  letterSpacing?: number;
  textAlign: 'left' | 'center' | 'right';
  objectFit: 'cover' | 'contain' | 'fill';
  objectPosition?: 'center' | 'top' | 'bottom' | 'left' | 'right';
}

export interface ElementAdvancedProps {
  hoverEffect: 'none' | 'lift' | 'glow' | 'tint';
  activeScale: boolean;
  focusRing: boolean;
  hideOnMobile: boolean;
  hideOnTablet: boolean;
  hideOnDesktop: boolean;
  interactionAction: 'none' | 'navigate' | 'open_modal' | 'toast' | 'submit_form';
  targetPageId?: string;
  toastMessage?: string;
}

export interface ElementContentProps {
  title: string;
  subtitle?: string;
  body?: string;
  buttonText?: string;
  placeholder?: string;
  items?: string[];
  imageUrl?: string;
}

export interface BreakpointOverride {
  width?: number;
  height?: number;
  x?: number;
  y?: number;
  padding?: number;
  gap?: number;
  fontSize?: number;
  flexDirection?: 'row' | 'column';
  gridCols?: number;
}

export interface CanvasElement {
  id: string;
  type: ElementType;
  name: string;
  groupId?: string;
  zIndex: number;
  locked: boolean;
  visible: boolean;
  frame: ElementFrame;
  content: ElementContentProps;
  layout: ElementLayoutProps;
  appearance: ElementAppearanceProps;
  advanced: ElementAdvancedProps;
  responsiveOverrides: {
    mobile?: BreakpointOverride;
    tablet?: BreakpointOverride;
  };
}

export interface CanvasComment {
  id: string;
  x: number;
  y: number;
  text: string;
  author: string;
  resolved: boolean;
  createdAt: string;
}

export interface PageResponsiveSettings {
  mobile: { stackVertical: boolean; padding: number };
  tablet: { stackVertical: boolean; padding: number };
  desktop: { maxWidth: number; padding: number };
}

export interface SitemapPage {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  order: number;
  showInNav: boolean;
  description: string;
  wireframeTemplate: string;
  backgroundColor?: string;
  linksTo: string[];
  sitemapPos: { x: number; y: number };
  responsiveSettings: PageResponsiveSettings;
  elements: CanvasElement[];
  comments?: CanvasComment[];
}

export interface ReusableComponent {
  id: string;
  name: string;
  category: string;
  createdAt: string;
  template: Omit<CanvasElement, 'id' | 'zIndex' | 'groupId'>;
}

export interface ApprovalState {
  status: 'draft' | 'approved';
  approvedBy: string;
  approvedAt: string | null;
  notes: string;
  checklist: {
    planReviewed: boolean;
    sitemapVerified: boolean;
    responsiveChecked: boolean;
    prototypeTested: boolean;
  };
}

export type CodeFramework = 'html_css_js' | 'react' | 'nextjs' | 'vue' | 'unknown';

export type CodeFileLanguage =
  | 'html'
  | 'css'
  | 'scss'
  | 'javascript'
  | 'typescript'
  | 'jsx'
  | 'tsx'
  | 'vue'
  | 'json'
  | 'markdown'
  | 'svg'
  | 'asset'
  | 'text';

export interface CodeFileEntry {
  path: string;
  content: string;
  isBinary?: boolean;
  mimeType?: string;
  size: number;
  language: CodeFileLanguage;
}

export interface CodeDiagnostic {
  id: string;
  severity: 'error' | 'warning' | 'info';
  category: 'syntax' | 'build' | 'runtime' | 'dependency' | 'asset' | 'backend';
  message: string;
  file?: string;
  line?: number;
  column?: number;
}

export interface CodeComponentNode {
  name: string;
  file: string;
  line: number;
  kind: 'component' | 'page' | 'layout' | 'html_section' | 'module';
  children: string[];
}

export interface CodeAssetRef {
  referencedFrom: string;
  line: number;
  assetPath: string;
  resolvedPath: string | null;
  exists: boolean;
}

export interface CodeProjectAnalysis {
  framework: CodeFramework;
  frameworkLabel: string;
  buildTool: string;
  cssFrameworks: string[];
  language: 'TypeScript' | 'JavaScript' | 'HTML/CSS/JS';
  lockfile: string | null;
  entryFile: string | null;
  packageName?: string;
  packageVersion?: string;
  scripts: Record<string, string>;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
  missingDependencies: string[];
  unsupportedServerDeps: string[];
  routes: { path: string; file: string; label: string }[];
  components: CodeComponentNode[];
  assets: CodeAssetRef[];
  diagnostics: CodeDiagnostic[];
  fileCount: number;
  totalSizeBytes: number;
  analyzedAt: string;
}

export interface CodeBackupSnapshot {
  id: string;
  label: string;
  createdAt: string;
  files: Record<string, CodeFileEntry>;
}

export interface CodeProjectConfig {
  sourceType: 'zip' | 'folder' | 'files' | 'git' | 'sample';
  sourceOrigin?: string;
  importedAt: string;
  files: Record<string, CodeFileEntry>;
  originalFiles: Record<string, CodeFileEntry>;
  backups: CodeBackupSnapshot[];
  analysis: CodeProjectAnalysis;
  envVars: Record<string, string>;
}

export type CodeStudioMode = 'design' | 'code' | 'preview';
export type CodeLeftSection = 'files' | 'structure' | 'routes' | 'analysis' | 'backups';
export type CodeBottomTab = 'build' | 'console' | 'diagnostics' | 'responsive' | 'terminal';

export interface CodeStudioWorkspaceState {
  leftOpen: boolean;
  leftWidth: number;
  leftSection: CodeLeftSection;
  rightOpen: boolean;
  rightWidth: number;
  bottomOpen: boolean;
  bottomHeight: number;
  bottomTab: CodeBottomTab;
  mode: CodeStudioMode;
  viewport: BreakpointMode;
  orientation: ScreenOrientation;
  zoom: number;
  fullscreen: boolean;
  activeFilePath: string | null;
  openTabs: string[];
  targetLine: number | null;
  activeRoute: string;
}

export interface InspectedCssRule {
  selector: string;
  file: string;
  line: number;
  declarations: Record<string, string>;
}

export interface InspectedElementInfo {
  inspectId: string;
  tagName: string;
  componentName: string;
  idAttr?: string;
  className: string;
  textContent: string;
  sourceFile: string | null;
  sourceLine: number | null;
  sourceColumn: number | null;
  rect: { width: number; height: number; x: number; y: number };
  computedStyles: {
    color: string;
    backgroundColor: string;
    fontSize: string;
    fontWeight: string;
    fontFamily: string;
    padding: string;
    margin: string;
    borderRadius: string;
    borderWidth: string;
    borderColor: string;
    display: string;
    gap: string;
  };
  inlineStyle: Record<string, string>;
  parentSummary: string | null;
  childrenSummary: string[];
  matchedCssRules: InspectedCssRule[];
  isDynamicText?: boolean;
}

export interface ProjectState {
  version: number;
  metadata: ProjectMetadata;
  designSystem: DesignSystemConfig;
  pages: SitemapPage[];
  activePageId: string;
  reusableComponents: ReusableComponent[];
  approval: ApprovalState;
  gis?: GISProjectConfig;
  codeProject?: CodeProjectConfig;
}

export interface SavedProjectSummary {
  id: string;
  name: string;
  category: string;
  updatedAt: string;
  pageCount: number;
  approvalStatus: 'draft' | 'approved';
}

export interface AiOperation {
  type:
    | 'update_design_system'
    | 'update_element'
    | 'add_element'
    | 'rearrange_page'
    | 'improve_responsive'
    | 'align_elements'
    | 'distribute_elements'
    | 'sync_navigation';
  targetId?: string;
  targetIds?: string[];
  targetType?: string;
  baseSystem?: BaseDesignSystem;
  visualStyles?: VisualStyleId[];
  themeMode?: 'light' | 'dark';
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  radius?: number;
  shadow?: ShadowLevel;
  spacingUnit?: number;
  fontFamily?: FontFamilyOption;
  elementType?: ElementType;
  name?: string;
  title?: string;
  subtitle?: string;
  body?: string;
  buttonText?: string;
  width?: number;
  height?: number;
  x?: number;
  y?: number;
  padding?: number;
  gap?: number;
  borderRadius?: number;
  background?: string;
  textColor?: string;
  borderColor?: string;
  borderWidth?: number;
  fontSize?: number;
  gridCols?: number;
  flexDirection?: 'row' | 'column';
  hideOnMobile?: boolean;
  hideOnTablet?: boolean;
  alignMode?: 'stack' | 'dashboard_grid';
  alignment?: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';
  axis?: 'horizontal' | 'vertical';
}

export type AppPlatformKind = 'windows' | 'android' | 'web';

export type UpdateStatusState =
  | 'up_to_date'
  | 'checking'
  | 'update_available'
  | 'downloading'
  | 'download_completed'
  | 'installation_required'
  | 'update_failed';

export interface PlatformBuildInfo {
  platform: AppPlatformKind;
  osLabel: string;
  arch: string;
  appVersion: string;
  androidVersionCode: number;
  appId: string;
  runtimeMode: 'electron-desktop' | 'capacitor-android' | 'web-browser';
  storageLocation: string;
  signingFingerprint?: string;
}

export interface GitHubUpdateReleaseInfo {
  version: string;
  tagName: string;
  releaseName: string;
  publishedAt: string;
  releaseNotes: string;
  htmlUrl: string;
  assetName: string | null;
  assetDownloadUrl: string | null;
  assetSizeBytes: number | null;
  expectedSha256: string | null;
  checksumsAssetUrl: string | null;
  supportedPlatforms: string[];
}

export interface UpdateStateSnapshot {
  status: UpdateStatusState;
  currentVersion: string;
  latestRelease: GitHubUpdateReleaseInfo | null;
  downloadProgress: number;
  downloadedFilePath: string | null;
  verifiedSha256: string | null;
  signatureVerified: boolean;
  permissionRequired: boolean;
  errorMessage: string | null;
  lastCheckedAt: string | null;
}

export interface AppSettingsConfig {
  githubOwner: string;
  githubRepo: string;
  autoCheckUpdates: boolean;
  autoBackupBeforeImport: boolean;
  maxBackupSnapshots: number;
}

export interface FormaDesktopBridge {
  getPlatformInfo: () => Promise<PlatformBuildInfo>;
  storageListProjects: () => Promise<SavedProjectSummary[]>;
  storageLoadProject: (id: string) => Promise<ProjectState | null>;
  storageSaveProject: (project: ProjectState) => Promise<{ ok: boolean; path: string }>;
  storageDeleteProject: (id: string) => Promise<{ ok: boolean }>;
  storageGetPath: () => Promise<string>;
  dialogOpenDirectory: () => Promise<{ canceled: boolean; files?: CodeFileEntry[]; folderName?: string }>;
  dialogOpenZip: () => Promise<{ canceled: boolean; name?: string; base64?: string }>;
  dialogSaveFile: (opts: { defaultName: string; base64: string }) => Promise<{ canceled: boolean; savedPath?: string }>;
  bundleCode: (payload: {
    files: Record<string, CodeFileEntry>;
    activeRoute: string;
    envVars: Record<string, string>;
  }) => Promise<{
    ok: boolean;
    framework: string;
    html: string;
    jsCode: string;
    cssCode: string;
    hasSourceMap: boolean;
    buildTimeMs: number;
    diagnostics: Omit<CodeDiagnostic, 'id'>[];
    logs: string[];
    resolvedPackages: string[];
  }>;
  updaterCheck: (owner: string, repo: string) => Promise<{ ok: boolean; error?: string }>;
  updaterDownload: () => Promise<{ ok: boolean; error?: string }>;
  updaterInstallAndRestart: () => Promise<{ ok: boolean; error?: string }>;
  onUpdaterEvent: (
    cb: (ev: {
      type:
        | 'checking'
        | 'available'
        | 'not-available'
        | 'progress'
        | 'downloaded'
        | 'error';
      version?: string;
      releaseNotes?: string;
      releaseDate?: string;
      percent?: number;
      sha512?: string;
      message?: string;
    }) => void
  ) => () => void;
  openExternalUrl: (url: string) => Promise<void>;
}

declare global {
  interface Window {
    formaDesktop?: FormaDesktopBridge;
  }
}

