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
  | 'components_library'
  | 'variables'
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
  | 'rectangle'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'pen'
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
  canvasMode: 'design' | 'wireframe' | 'prototype';
  inspectorTab?: 'design' | 'prototype';
  previewMode: WorkspacePreviewMode;
  zoom: number;
  panOffset: { x: number; y: number };
  showGrid: boolean;
  showRulers: boolean;
  showGuides: boolean;
  snapToGrid: boolean;
  showMinimap?: boolean;
  canvasBackground?: string;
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
  // Shapes & Vector
  | 'frame'
  | 'group'
  | 'rectangle'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'vector'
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
  | 'Shapes & Vector'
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
  tokens?: DesignVariableToken[];
  textStyles?: SharedTextStyle[];
  radius: number;
  shadow: ShadowLevel;
  spacingUnit: number;
}

export interface DesignVariableToken {
  id: string;
  name: string;
  type: 'color' | 'number' | 'spacing' | 'radius';
  value: string;
}

export interface SharedTextStyle {
  id: string;
  name: string;
  fontFamily: FontFamilyOption;
  fontSize: number;
  fontWeight: '400' | '500' | '600' | '700';
  lineHeight: number;
  letterSpacing?: number;
}

export interface ElementFrame {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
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
  clipContent?: boolean;
  widthSizing?: 'fixed' | 'fill' | 'hug';
  heightSizing?: 'fixed' | 'fill' | 'hug';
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
  strokeStyle?: 'solid' | 'dashed' | 'dotted';
  borderRadius: number;
  cornerRadii?: { tl: number; tr: number; br: number; bl: number };
  shadow: ShadowLevel;
  blur?: number;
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
  crop?: { x: number; y: number; zoom: number };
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

export interface VectorPoint {
  x: number;
  y: number;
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
  vectorPath?: string;
  vectorPoints?: VectorPoint[];
  vectorClosed?: boolean;
  arrowStart?: boolean;
  arrowEnd?: boolean;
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

export type ExportFormat = 'png' | 'jpeg' | 'svg' | 'pdf' | 'android_xml' | 'json' | 'html';

export interface ElementExportSettings {
  format: ExportFormat;
  scale: 1 | 2 | 3;
}

export type ComponentRole = 'main' | 'component_set' | 'instance' | 'detached';

export type ResolvedComponentRole = ComponentRole | 'nested_instance' | 'none';

export type OverflowScrollingMode = 'none' | 'vertical' | 'horizontal' | 'both';

export type CoreBindablePropertyPath =
  | 'appearance.background'
  | 'appearance.textColor'
  | 'appearance.borderColor'
  | 'appearance.borderWidth'
  | 'appearance.borderRadius'
  | 'appearance.opacity'
  | 'appearance.fontSize'
  | 'appearance.fontWeight'
  | 'appearance.fontFamilyOverride'
  | 'appearance.lineHeight'
  | 'appearance.letterSpacing'
  | 'frame.width'
  | 'frame.height'
  | 'layout.padding'
  | 'layout.gap'
  | 'visible'
  | 'content.title'
  | 'content.subtitle'
  | 'content.body'
  | 'content.buttonText';

export type BindablePropertyPath = CoreBindablePropertyPath | `prop.${string}`;

export interface CanvasElement {
  id: string;
  type: ElementType;
  name: string;
  parentId?: string | null;
  groupId?: string;
  sourceComponentId?: string;
  componentId?: string;
  componentSetId?: string;
  componentRole?: ComponentRole;
  componentVariant?: string;
  variantValues?: Record<string, string>;
  componentPropValues?: Record<string, string | boolean>;
  templateChildId?: string;
  overriddenProps?: string[];
  nestedOverrides?: Record<string, Record<string, unknown>>;
  detachedFromComponentId?: string;
  variableBindings?: Partial<Record<BindablePropertyPath, string>>;
  variableModeOverrides?: Record<string, string>;
  overflowScrolling?: OverflowScrollingMode;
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
  variableModeOverrides?: Record<string, string>;
}

export type ComponentPropertyType = 'boolean' | 'text' | 'instance_swap' | 'variant';

export interface ComponentPropertyDef {
  id: string;
  name: string;
  type: ComponentPropertyType;
  defaultValue: string | boolean;
  /** Variant options when type === 'variant', or preferred component IDs when type === 'instance_swap'. */
  options?: string[];
  /** Optional target template child ID within the component (omit to bind to component root). */
  targetTemplateChildId?: string | null;
  /** Target property field when type === 'text' (default 'title' or 'buttonText' for buttons) or 'boolean' ('visible' | 'checked'). */
  targetField?: 'visible' | 'checked' | 'title' | 'subtitle' | 'body' | 'buttonText';
}

export interface ComponentChildTemplate {
  templateChildId: string;
  /** Parent templateChildId inside this component, or null if direct child of the component root. */
  parentTemplateChildId: string | null;
  element: Omit<CanvasElement, 'id' | 'zIndex' | 'groupId' | 'parentId'>;
}

export interface ComponentVariantDef {
  name: string;
  variantValues?: Record<string, string>;
  appearance?: Partial<ElementAppearanceProps>;
  content?: Partial<ElementContentProps>;
  layout?: Partial<ElementLayoutProps>;
  frame?: Partial<Pick<ElementFrame, 'width' | 'height'>>;
}

export interface ComponentSetDef {
  id: string;
  name: string;
  category: string;
  description?: string;
  /** Ordered variant property names, e.g. ['Size', 'State']. */
  variantPropertyNames: string[];
  /** Available values per variant property name. */
  variantOptions: Record<string, string[]>;
  defaultComponentId: string;
  componentIds: string[];
  setElementId?: string;
  setPageId?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ReusableComponent {
  id: string;
  name: string;
  category: string;
  description?: string;
  variant?: string;
  variantValues?: Record<string, string>;
  variants?: ComponentVariantDef[];
  properties?: ComponentPropertyDef[];
  childTemplates?: ComponentChildTemplate[];
  componentSetId?: string;
  mainElementId?: string;
  mainPageId?: string;
  dependencies?: string[];
  interactions?: PrototypeConnection[];
  version?: number;
  updatedAt?: string;
  libraryId?: string;
  libraryComponentId?: string;
  libraryVersion?: number;
  librarySnapshotHash?: string;
  createdAt: string;
  template: Omit<CanvasElement, 'id' | 'zIndex' | 'groupId' | 'parentId'>;
}

// ============================================================================
// SYSTEM 2 — DESIGN VARIABLES & TOKENS
// ============================================================================

export type VariableType = 'color' | 'number' | 'string' | 'boolean';

export type VariableScope =
  | 'ALL_SCOPES'
  | 'ALL_FILLS'
  | 'TEXT_FILL'
  | 'STROKE_COLOR'
  | 'STROKE_WIDTH'
  | 'WIDTH_HEIGHT'
  | 'GAP'
  | 'PADDING'
  | 'CORNER_RADIUS'
  | 'OPACITY'
  | 'FONT_FAMILY'
  | 'FONT_SIZE'
  | 'FONT_WEIGHT'
  | 'LINE_HEIGHT'
  | 'LETTER_SPACING'
  | 'TEXT_CONTENT'
  | 'VISIBILITY'
  | 'COMPONENT_PROP';

export type VariableValue = string | number | boolean;

export interface VariableAliasValue {
  type: 'VARIABLE_ALIAS';
  id: string;
}

export type VariableModeValue = VariableValue | VariableAliasValue;

export interface VariableMode {
  id: string;
  name: string;
}

export interface VariableCollection {
  id: string;
  name: string;
  modes: VariableMode[];
  defaultModeId: string;
  isShared?: boolean;
  libraryId?: string;
}

export interface DesignVariable {
  id: string;
  collectionId: string;
  name: string;
  type: VariableType;
  description?: string;
  scopes: VariableScope[];
  valuesByMode: Record<string, VariableModeValue>;
  isShared?: boolean;
  hiddenFromPublishing?: boolean;
  libraryId?: string;
  libraryVariableId?: string;
  updatedAt?: string;
}

export type DesignTokenExportFormat = 'json' | 'css' | 'android_xml';

// ============================================================================
// SYSTEM 3 — PROTOTYPING & INTERACTIONS
// ============================================================================

export type PrototypeTriggerType =
  | 'on_tap'
  | 'on_click'
  | 'on_press'
  | 'on_drag'
  | 'on_hover'
  | 'after_delay'
  | 'while_pressing';

export type PrototypeActionType =
  | 'navigate'
  | 'back'
  | 'open_overlay'
  | 'close_overlay'
  | 'swap_variant'
  | 'set_variable'
  | 'scroll_to'
  | 'open_url'
  | 'change_state'
  | 'conditional';

export type PrototypeTransitionType =
  | 'instant'
  | 'dissolve'
  | 'smart_animate'
  | 'move_in'
  | 'move_out'
  | 'slide_in'
  | 'slide_out'
  | 'push';

export type PrototypeTransitionDirection = 'left' | 'right' | 'top' | 'bottom';

export type PrototypeEasingType =
  | 'linear'
  | 'ease'
  | 'ease_in'
  | 'ease_out'
  | 'ease_in_out'
  | 'spring';

export interface SpringConfig {
  stiffness: number;
  damping: number;
  mass: number;
}

export type OverlayPositionType =
  | 'center'
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'bottom_sheet'
  | 'top_sheet'
  | 'left_drawer'
  | 'right_drawer';

export interface PrototypeOverlayConfig {
  position: OverlayPositionType;
  closeOnOutsideTap: boolean;
  backdropColor: string;
  backdropOpacity: number;
}

export interface PrototypeTransitionConfig {
  type: PrototypeTransitionType;
  direction?: PrototypeTransitionDirection;
  durationMs: number;
  delayMs?: number;
  easing: PrototypeEasingType;
  spring?: SpringConfig;
}

export type PrototypeConditionOperator = 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte';

export interface PrototypeCondition {
  variableId: string;
  operator: PrototypeConditionOperator;
  value: VariableValue;
  compareVariableId?: string;
}

export type SetVariableOperator = 'set' | 'toggle' | 'increment' | 'decrement' | 'copy_variable';

export interface PrototypeAction {
  id: string;
  type: PrototypeActionType;
  /** Destination page ID for navigate / open_overlay. */
  targetPageId?: string;
  /** Destination element ID for open_overlay (in-page frame), swap_variant, scroll_to, change_state. */
  targetElementId?: string;
  /** Target component variant name (for swap_variant / change_state). */
  variantName?: string;
  /** Target variant axis values (for swap_variant / change_state). */
  variantValues?: Record<string, string>;
  /** Target named component/interaction state (for change_state). */
  stateName?: string;
  /** Variable ID to mutate (for set_variable). */
  variableId?: string;
  variableOperator?: SetVariableOperator;
  variableValue?: VariableValue;
  sourceVariableId?: string;
  /** External URL (validated http:/https:) for open_url. */
  url?: string;
  /** Overlay presentation config for open_overlay. */
  overlay?: PrototypeOverlayConfig;
  /** Transition override for navigate / open_overlay / swap_variant. */
  transition?: PrototypeTransitionConfig;
  /** Conditional branch configuration when type === 'conditional'. */
  condition?: PrototypeCondition;
  thenActions?: PrototypeAction[];
  elseActions?: PrototypeAction[];
}

export interface PrototypeConnection {
  id: string;
  sourcePageId: string;
  sourceElementId: string;
  /** Optional owning component ID when stored as an interactive component connection. */
  sourceComponentId?: string;
  /** Primary destination page/element for graph wiring & visual display. */
  destinationPageId?: string;
  destinationElementId?: string;
  trigger: PrototypeTriggerType;
  /** Delay in milliseconds when trigger === 'after_delay'. */
  delayMs?: number;
  /** Optional swipe direction filter when trigger === 'on_drag'. */
  dragDirection?: 'any' | 'left' | 'right' | 'up' | 'down';
  /** Optional guard condition evaluated before executing actions. */
  condition?: PrototypeCondition;
  actions: PrototypeAction[];
  transition: PrototypeTransitionConfig;
  label?: string;
  enabled?: boolean;
}

// ============================================================================
// SYSTEM 6 — LOCAL DESIGN LIBRARIES
// ============================================================================

export interface LibraryLinkState {
  libraryId: string;
  libraryName: string;
  libraryVersion: number;
  updatedAt: string;
}

export interface DesignLibrary {
  id: string;
  name: string;
  description: string;
  version: number;
  sourceProjectId?: string;
  publishedAt: string;
  updatedAt: string;
  changelog?: string;
  components: ReusableComponent[];
  componentSets: ComponentSetDef[];
  variableCollections: VariableCollection[];
  variables: DesignVariable[];
}

export interface LibraryComponentDiff {
  libraryComponentId: string;
  name: string;
  status: 'added' | 'modified' | 'removed' | 'conflict';
  localComponentId?: string;
  localModifiedSinceImport?: boolean;
  incomingVersion: number;
  localVersion?: number;
  summary: string;
}

export interface LibraryDiffSummary {
  libraryId: string;
  libraryName: string;
  currentVersion: number;
  incomingVersion: number;
  components: LibraryComponentDiff[];
  addedVariables: number;
  updatedVariables: number;
  missingDependencies: { componentId: string; missingId: string; componentName: string }[];
  hasChanges: boolean;
  conflictCount: number;
}

export type LibraryConflictResolution = 'keep_local' | 'accept_incoming';

export interface LibraryStorageAdapter {
  listLibraries: () => Promise<DesignLibrary[]>;
  saveLibrary: (library: DesignLibrary) => Promise<void>;
  deleteLibrary: (libraryId: string) => Promise<void>;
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
  componentSets?: ComponentSetDef[];
  variableCollections?: VariableCollection[];
  variables?: DesignVariable[];
  activeVariableModes?: Record<string, string>;
  prototypeConnections?: PrototypeConnection[];
  prototypeStartPageId?: string;
  enabledLibraryIds?: string[];
  libraryLinks?: Record<string, LibraryLinkState>;
  /** Original non-UI payloads retained when a mixed legacy record is opened in Canvas. */
  legacyPayload?: { gis?: unknown; codeProject?: unknown };
  gis?: GISProjectConfig;
  codeProject?: CodeProjectConfig;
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

