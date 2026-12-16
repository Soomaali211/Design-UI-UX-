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
  | 'menu'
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
  | 'section'
  | 'container'
  | 'text'
  | 'button'
  | 'shapes'
  | 'image'
  | 'components'
  | 'comment';

export type WorkspacePreviewMode = 'canvas' | 'responsive' | 'prototype';

export type BottomWorkspaceTab = 'pages' | 'wireframes' | 'user_flow' | 'interactions' | 'validation';

export interface WorkspaceState {
  leftOpen: boolean;
  leftWidth: number;
  leftSection: LeftNavSection;
  rightOpen: boolean;
  rightWidth: number;
  bottomOpen: boolean;
  bottomHeight: number;
  bottomTab: BottomWorkspaceTab;
  bottomFullscreen: 'none' | 'pages' | 'wireframes' | 'user_flow';
  panelOrder?: 'standard' | 'swapped';
  bottomDockPosition?: 'bottom' | 'top';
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
  // Basic
  | 'heading'
  | 'text'
  | 'button'
  | 'image'
  | 'icon'
  | 'divider'
  | 'spacer'
  // Layout
  | 'section'
  | 'container'
  | 'grid'
  | 'row'
  | 'column'
  | 'stack'
  | 'sidebar'
  // Navigation
  | 'header'
  | 'navbar'
  | 'footer'
  | 'breadcrumb'
  | 'tabs'
  | 'dropdown'
  // Content
  | 'hero'
  | 'card'
  | 'stat_card'
  | 'pricing'
  | 'list'
  | 'badge'
  | 'avatar'
  // Forms
  | 'form'
  | 'input'
  | 'textarea'
  | 'select_input'
  | 'checkbox'
  | 'radio'
  | 'toggle'
  // Interactive
  | 'modal_trigger'
  | 'dialog'
  | 'accordion'
  | 'tooltip'
  | 'pagination'
  | 'search_bar'
  // Data Visualization
  | 'table'
  | 'chart';

export type ComponentPaletteCategory =
  | 'Basic'
  | 'Layout'
  | 'Navigation'
  | 'Content'
  | 'Forms'
  | 'Interactive'
  | 'Data Visualization';

export type DesignColorTokenKey =
  | 'primaryColor'
  | 'secondaryColor'
  | 'accentColor'
  | 'backgroundColor'
  | 'surfaceColor'
  | 'textColor'
  | 'mutedColor'
  | 'borderColor'
  | 'successColor'
  | 'warningColor'
  | 'errorColor';

export type ApplicationCategoryType = 'standard';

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
  backgroundColor?: string;
  surfaceColor?: string;
  textColor?: string;
  mutedColor?: string;
  borderColor?: string;
  successColor?: string;
  warningColor?: string;
  errorColor?: string;
  savedColors?: string[];
  recentColors?: string[];
  radius: number;
  shadow: ShadowLevel;
  spacingUnit: number;
}

export interface ElementFrame {
  x: number;
  y: number;
  width: number;
  height: number;
  minWidth?: number;
  maxWidth?: number;
  minHeight?: number;
  maxHeight?: number;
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
  stackMode?: 'free' | 'v_stack' | 'h_stack' | 'grid';
}

export type TextPresetId = 'display' | 'h1' | 'h2' | 'h3' | 'body' | 'caption';

export interface ElementAppearanceProps {
  background: string;
  gradient: string;
  textColor: string;
  borderColor: string;
  backgroundToken?: DesignColorTokenKey;
  textColorToken?: DesignColorTokenKey;
  borderColorToken?: DesignColorTokenKey;
  borderWidth: number;
  borderRadius: number;
  shadow: ShadowLevel;
  opacity: number;
  fontSize: number;
  fontWeight: '400' | '500' | '600' | '700';
  fontFamilyOverride?: FontFamilyOption;
  lineHeight?: number;
  letterSpacing?: number;
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  textDecoration?: 'none' | 'underline' | 'line-through';
  textPreset?: TextPresetId;
  textAlign: 'left' | 'center' | 'right';
  objectFit: 'cover' | 'contain' | 'fill';
  objectPosition?: 'center' | 'top' | 'bottom' | 'left' | 'right';
}

export type InteractionActionType =
  | 'none'
  | 'navigate'
  | 'open_modal'
  | 'close_modal'
  | 'open_menu'
  | 'switch_tab'
  | 'expand_accordion'
  | 'toggle_visibility'
  | 'external_url'
  | 'toast'
  | 'submit_form';

export type ScreenTransitionType = 'none' | 'fade' | 'slide_left' | 'slide_up';

export interface ElementAdvancedProps {
  hoverEffect: 'none' | 'lift' | 'glow' | 'tint';
  activeScale: boolean;
  focusRing: boolean;
  hideOnMobile: boolean;
  hideOnTablet: boolean;
  hideOnDesktop: boolean;
  interactionAction: InteractionActionType;
  targetPageId?: string;
  targetElementId?: string;
  externalUrl?: string;
  toastMessage?: string;
  transition?: ScreenTransitionType;
}

export interface ElementContentProps {
  title: string;
  subtitle?: string;
  body?: string;
  buttonText?: string;
  placeholder?: string;
  items?: string[];
  imageUrl?: string;
  checked?: boolean;
  iconName?: string;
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

export interface ElementConstraints {
  horizontal: 'left' | 'right' | 'center' | 'scale' | 'left_right';
  vertical: 'top' | 'bottom' | 'center' | 'scale' | 'top_bottom';
}

export interface ElementExportSettings {
  format: 'svg' | 'json' | 'html';
  scale: 1 | 2 | 3;
}

export interface CanvasElement {
  id: string;
  type: ElementType;
  name: string;
  parentId?: string | null;
  groupId?: string;
  sourceComponentId?: string;
  componentVariant?: string;
  overriddenProps?: string[];
  zIndex: number;
  locked: boolean;
  visible: boolean;
  frame: ElementFrame;
  content: ElementContentProps;
  layout: ElementLayoutProps;
  appearance: ElementAppearanceProps;
  advanced: ElementAdvancedProps;
  constraints?: ElementConstraints;
  exportSettings?: ElementExportSettings;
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

export interface PageFlowEdge {
  id: string;
  toPageId: string;
  label?: string;
}

export interface SitemapPage {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  order: number;
  isHome?: boolean;
  showInNav: boolean;
  description: string;
  wireframeTemplate: string;
  backgroundColor?: string;
  linksTo: string[];
  flowEdges?: PageFlowEdge[];
  sitemapPos: { x: number; y: number };
  responsiveSettings: PageResponsiveSettings;
  elements: CanvasElement[];
  comments?: CanvasComment[];
}

export interface ReusableComponent {
  id: string;
  name: string;
  category: string;
  variant?: string;
  createdAt: string;
  template: Omit<CanvasElement, 'id' | 'zIndex' | 'groupId' | 'parentId'>;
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

export interface ProjectState {
  version: number;
  metadata: ProjectMetadata;
  designSystem: DesignSystemConfig;
  pages: SitemapPage[];
  activePageId: string;
  reusableComponents: ReusableComponent[];
  approval: ApprovalState;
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

