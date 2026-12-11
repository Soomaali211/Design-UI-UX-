export type StudioWorkspaceTab =
  | 'planner'
  | 'sitemap'
  | 'wireframe'
  | 'design'
  | 'responsive'
  | 'prototype'
  | 'handoff';

export type ResponsiveStrategy = 'desktop-first' | 'mobile-first' | 'responsive';

export type BreakpointMode = 'desktop' | 'tablet' | 'mobile';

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

export interface ProjectMetadata {
  id: string;
  name: string;
  description: string;
  category: string;
  targetAudience: string;
  userRoles: string[];
  objectives: string[];
  requiredFeatures: string[];
  requiredPages: string[];
  strategy: ResponsiveStrategy;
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
  textAlign: 'left' | 'center' | 'right';
  objectFit: 'cover' | 'contain' | 'fill';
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
  linksTo: string[];
  sitemapPos: { x: number; y: number };
  responsiveSettings: PageResponsiveSettings;
  elements: CanvasElement[];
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
