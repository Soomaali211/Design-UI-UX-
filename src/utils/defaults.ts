import {
  BaseDesignSystem,
  CanvasElement,
  ComponentPaletteCategory,
  DesignSystemConfig,
  ElementType,
  ProjectState,
  ReusableComponent,
  SitemapPage,
} from '../types/studio';
import { isContainerElementType } from './layoutRules';
import { GIS_MAP_DARK_SVG, GIS_MAP_LIGHT_SVG } from './studioAssets';

export const DESIGN_SYSTEM_PRESETS: Record<
  BaseDesignSystem,
  {
    name: string;
    vendor: string;
    philosophy: string;
    defaults: Partial<DesignSystemConfig>;
  }
> = {
  material3: {
    name: 'Material Design 3',
    vendor: 'Google',
    philosophy: 'Elevated tonal surfaces, generous pill radii, adaptive color roles, and tactile state layers.',
    defaults: {
      radius: 16,
      shadow: 'medium',
      fontFamily: 'Plus Jakarta Sans',
      primaryColor: '#3B5BDB',
      secondaryColor: '#5C6478',
      accentColor: '#0D9488',
      spacingUnit: 8,
    },
  },
  apple_hig: {
    name: 'Apple HIG',
    vendor: 'iOS / macOS',
    philosophy: 'Translucent vibrancy, crisp 1px hairline borders, restrained elevation, and refined type hierarchy.',
    defaults: {
      radius: 12,
      shadow: 'subtle',
      fontFamily: 'System UI',
      primaryColor: '#007AFF',
      secondaryColor: '#5856D6',
      accentColor: '#10B981',
      spacingUnit: 8,
    },
  },
  fluent2: {
    name: 'Fluent 2',
    vendor: 'Microsoft',
    philosophy: 'Acrylic depth layers, soft structural strokes, balanced 8px geometry, and enterprise clarity.',
    defaults: {
      radius: 8,
      shadow: 'subtle',
      fontFamily: 'Plus Jakarta Sans',
      primaryColor: '#0F6CBD',
      secondaryColor: '#475569',
      accentColor: '#0E7490',
      spacingUnit: 8,
    },
  },
  ibm_carbon: {
    name: 'IBM Carbon',
    vendor: 'Enterprise',
    philosophy: 'Precision 0px–2px architectural corners, dense tabular grids, flat layered contrast, and technical rigor.',
    defaults: {
      radius: 2,
      shadow: 'none',
      fontFamily: 'Roboto',
      primaryColor: '#0F62FE',
      secondaryColor: '#393939',
      accentColor: '#198038',
      spacingUnit: 8,
    },
  },
  ant_design: {
    name: 'Ant Design',
    vendor: 'Enterprise Web',
    philosophy: 'Crisp 6px radius, structured borders, high-efficiency data tables, and dependable workflows.',
    defaults: {
      radius: 6,
      shadow: 'subtle',
      fontFamily: 'Inter',
      primaryColor: '#1677FF',
      secondaryColor: '#4B5563',
      accentColor: '#0891B2',
      spacingUnit: 8,
    },
  },
  custom: {
    name: 'Custom Design System',
    vendor: 'Manual Override',
    philosophy: 'Full manual control over typography, radii, shadows, spacing, and surface treatments.',
    defaults: {},
  },
};

export const ELEMENT_PALETTE: {
  type: ElementType;
  label: string;
  category: ComponentPaletteCategory;
  defaultSize: { width: number; height: number };
}[] = [
  // Shapes & Vector
  { type: 'frame', label: 'Frame', category: 'Shapes & Vector', defaultSize: { width: 390, height: 844 } },
  { type: 'rectangle', label: 'Rectangle', category: 'Shapes & Vector', defaultSize: { width: 180, height: 120 } },
  { type: 'ellipse', label: 'Ellipse', category: 'Shapes & Vector', defaultSize: { width: 120, height: 120 } },
  { type: 'line', label: 'Line', category: 'Shapes & Vector', defaultSize: { width: 200, height: 4 } },
  { type: 'arrow', label: 'Arrow', category: 'Shapes & Vector', defaultSize: { width: 200, height: 24 } },
  { type: 'vector', label: 'Vector Path', category: 'Shapes & Vector', defaultSize: { width: 180, height: 140 } },
  { type: 'group', label: 'Group', category: 'Shapes & Vector', defaultSize: { width: 240, height: 160 } },

  // Basic
  { type: 'heading', label: 'Heading', category: 'Basic', defaultSize: { width: 420, height: 56 } },
  { type: 'text', label: 'Paragraph Text', category: 'Basic', defaultSize: { width: 420, height: 96 } },
  { type: 'button', label: 'Action Button', category: 'Basic', defaultSize: { width: 180, height: 48 } },
  { type: 'image', label: 'Media Frame', category: 'Basic', defaultSize: { width: 420, height: 240 } },
  { type: 'icon', label: 'Icon Badge', category: 'Basic', defaultSize: { width: 64, height: 64 } },
  { type: 'divider', label: 'Divider Line', category: 'Basic', defaultSize: { width: 640, height: 20 } },
  { type: 'spacer', label: 'Spacer Block', category: 'Basic', defaultSize: { width: 320, height: 40 } },

  // Layout
  { type: 'section', label: 'Section Block', category: 'Layout', defaultSize: { width: 1072, height: 260 } },
  { type: 'container', label: 'Container Box', category: 'Layout', defaultSize: { width: 640, height: 260 } },
  { type: 'grid', label: 'Multi-Col Grid', category: 'Layout', defaultSize: { width: 1072, height: 240 } },
  { type: 'row', label: 'Horizontal Row', category: 'Layout', defaultSize: { width: 720, height: 140 } },
  { type: 'column', label: 'Vertical Column', category: 'Layout', defaultSize: { width: 320, height: 300 } },
  { type: 'stack', label: 'Auto Stack', category: 'Layout', defaultSize: { width: 480, height: 240 } },
  { type: 'sidebar', label: 'Sidebar Rail', category: 'Layout', defaultSize: { width: 240, height: 480 } },

  // Navigation
  { type: 'header', label: 'Header / App Bar', category: 'Navigation', defaultSize: { width: 1072, height: 72 } },
  { type: 'navbar', label: 'Navigation Bar', category: 'Navigation', defaultSize: { width: 1072, height: 64 } },
  { type: 'footer', label: 'Site Footer', category: 'Navigation', defaultSize: { width: 1072, height: 120 } },
  { type: 'breadcrumb', label: 'Breadcrumbs', category: 'Navigation', defaultSize: { width: 420, height: 40 } },
  { type: 'tabs', label: 'Segmented Tabs', category: 'Navigation', defaultSize: { width: 480, height: 150 } },
  { type: 'dropdown', label: 'Dropdown Menu', category: 'Navigation', defaultSize: { width: 260, height: 76 } },

  // Content
  { type: 'hero', label: 'Hero Banner', category: 'Content', defaultSize: { width: 1072, height: 280 } },
  { type: 'card', label: 'Feature Card', category: 'Content', defaultSize: { width: 340, height: 180 } },
  { type: 'stat_card', label: 'Statistic Card', category: 'Content', defaultSize: { width: 260, height: 140 } },
  { type: 'pricing', label: 'Pricing Tiers', category: 'Content', defaultSize: { width: 1072, height: 320 } },
  { type: 'list', label: 'Structured List', category: 'Content', defaultSize: { width: 420, height: 200 } },
  { type: 'badge', label: 'Status Badge', category: 'Content', defaultSize: { width: 132, height: 34 } },
  { type: 'avatar', label: 'User Avatar', category: 'Content', defaultSize: { width: 180, height: 60 } },

  // Forms
  { type: 'form', label: 'Input Form', category: 'Forms', defaultSize: { width: 520, height: 300 } },
  { type: 'input', label: 'Text Input', category: 'Forms', defaultSize: { width: 320, height: 72 } },
  { type: 'textarea', label: 'Text Area', category: 'Forms', defaultSize: { width: 360, height: 120 } },
  { type: 'select_input', label: 'Select Field', category: 'Forms', defaultSize: { width: 320, height: 72 } },
  { type: 'checkbox', label: 'Checkbox', category: 'Forms', defaultSize: { width: 240, height: 42 } },
  { type: 'radio', label: 'Radio Group', category: 'Forms', defaultSize: { width: 260, height: 96 } },
  { type: 'toggle', label: 'Switch Toggle', category: 'Forms', defaultSize: { width: 240, height: 48 } },

  // Interactive
  { type: 'modal_trigger', label: 'Modal Trigger', category: 'Interactive', defaultSize: { width: 240, height: 60 } },
  { type: 'dialog', label: 'Dialog Box', category: 'Interactive', defaultSize: { width: 420, height: 220 } },
  { type: 'accordion', label: 'Accordion FAQ', category: 'Interactive', defaultSize: { width: 520, height: 180 } },
  { type: 'tooltip', label: 'Tooltip Hint', category: 'Interactive', defaultSize: { width: 220, height: 52 } },
  { type: 'pagination', label: 'Pagination Bar', category: 'Interactive', defaultSize: { width: 360, height: 52 } },
  { type: 'search_bar', label: 'Search Bar', category: 'Interactive', defaultSize: { width: 360, height: 52 } },

  // Data Visualization
  { type: 'table', label: 'Data Table', category: 'Data Visualization', defaultSize: { width: 700, height: 280 } },
  { type: 'chart', label: 'Analytics Chart', category: 'Data Visualization', defaultSize: { width: 520, height: 260 } },
];

export function uid(prefix = 'el'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function createDefaultDesignTokens(
  themeMode: 'light' | 'dark' = 'light',
  overrides?: Partial<DesignSystemConfig>
): DesignSystemConfig {
  const isDark = themeMode === 'dark';
  return {
    baseSystem: 'material3',
    visualStyles: isDark ? ['minimalism', 'dark_ui'] : ['minimalism'],
    themeMode,
    fontFamily: 'Plus Jakarta Sans',
    fontScale: 'default',
    primaryColor: '#2563EB',
    secondaryColor: '#475569',
    accentColor: '#0D9488',
    backgroundColor: isDark ? '#0B1120' : '#F8FAFC',
    surfaceColor: isDark ? '#131C31' : '#FFFFFF',
    textColor: isDark ? '#F1F5F9' : '#0F172A',
    mutedColor: isDark ? '#94A3B8' : '#64748B',
    borderColor: isDark ? '#24314D' : '#E2E8F0',
    successColor: '#10B981',
    warningColor: '#F59E0B',
    errorColor: '#EF4444',
    savedColors: ['#2563EB', '#0F766E', '#7C3AED', '#DC2626', '#0F172A', '#F59E0B'],
    recentColors: [],
    tokens: [],
    textStyles: [],
    radius: 12,
    shadow: 'subtle',
    spacingUnit: 8,
    ...overrides,
  };
}

export function createElementFromType(
  type: ElementType,
  overrides?: Partial<CanvasElement>,
  ds?: DesignSystemConfig,
  zIndex = 1
): CanvasElement {
  const paletteItem = ELEMENT_PALETTE.find((p) => p.type === type);
  const isDark = ds?.themeMode === 'dark' || ds?.visualStyles.includes('dark_ui');
  const radius = ds?.radius ?? 12;
  const primary = ds?.primaryColor ?? '#2563EB';
  const accent = ds?.accentColor ?? '#0D9488';
  const surface = ds?.surfaceColor || (isDark ? '#131C31' : '#FFFFFF');
  const textCol = ds?.textColor || (isDark ? '#F1F5F9' : '#0F172A');
  const borderCol = ds?.borderColor || (isDark ? '#24314D' : '#E2E8F0');
  const subtleBg = ds?.backgroundColor || (isDark ? '#17233D' : '#F8FAFC');

  const contentDefaults: Record<ElementType, CanvasElement['content']> = {
    frame: { title: 'Frame' },
    group: { title: 'Group' },
    rectangle: { title: 'Rectangle' },
    ellipse: { title: 'Ellipse' },
    line: { title: 'Line' },
    arrow: { title: 'Arrow', arrowStart: false, arrowEnd: true },
    vector: {
      title: 'Vector Path',
      vectorPoints: [
        { x: 0.5, y: 0.08 },
        { x: 0.92, y: 0.88 },
        { x: 0.08, y: 0.88 },
      ],
      vectorClosed: true,
    },

    heading: { title: 'Section Title', subtitle: 'Clear visual hierarchy heading' },
    text: {
      title: 'Editorial Paragraph',
      body: 'Structured copy designed for crisp legibility across desktop, tablet, and mobile viewports.',
    },
    button: { title: 'Primary Action', buttonText: 'Continue' },
    image: { title: 'Product Showcase Frame', subtitle: '16:9 Architectural Media' },
    icon: { title: 'Icon', iconName: 'sparkles', subtitle: 'Vector Icon' },
    divider: { title: 'Divider' },
    spacer: { title: 'Spacer' },

    section: {
      title: 'Modular Section',
      subtitle: 'Container block accepting nested rows, cards, and components.',
      body: '',
    },
    container: {
      title: 'Container Box',
      subtitle: 'Drop components inside to group and control spacing.',
    },
    grid: {
      title: 'Core Capabilities',
      items: ['Design Tokens', 'Live Prototype', 'Responsive Breakpoints'],
    },
    row: { title: 'Horizontal Row', subtitle: 'Side-by-side flex layout' },
    column: { title: 'Vertical Column', subtitle: 'Stacked column container' },
    stack: { title: 'Auto Stack', subtitle: 'Consistent vertical spacing container' },
    sidebar: { title: 'Navigation', items: ['Overview', 'Analytics', 'Projects', 'Team', 'Settings'] },

    header: { title: 'Northwind Studio', subtitle: 'Workspace', buttonText: 'Get Started', items: ['Home', 'Analytics', 'Pricing', 'Settings'] },
    navbar: { title: 'Northwind', buttonText: 'Sign In', items: ['Overview', 'Catalog', 'Docs', 'Account'] },
    footer: {
      title: 'Northwind Systems',
      subtitle: 'All design tokens synchronized · Built with Forma Studio',
      items: ['Privacy', 'Terms', 'Status', 'Support'],
    },
    breadcrumb: { title: 'Navigation Path', items: ['Home', 'Workspace', 'Design Tokens'] },
    tabs: {
      title: 'View Switcher',
      items: ['Overview', 'Metrics', 'Activity'],
      body: 'Interactive segmented tabs switch live content panels in Prototype Mode.',
    },
    dropdown: {
      title: 'Environment Tier',
      items: ['Production Edge', 'Staging Preview', 'Local Sandbox'],
    },

    hero: {
      title: 'Design cohesive web products before writing code',
      subtitle: 'Plan user flows, compose responsive layouts, test live interactions, and hand off clean tokens.',
      buttonText: 'Launch Workspace',
    },
    card: {
      title: 'Modular Feature Card',
      subtitle: 'Ready for content',
      body: 'Flexible card container with synchronized elevation, radius, and token contrast.',
      buttonText: 'Inspect',
    },
    stat_card: {
      title: 'Monthly Active Teams',
      subtitle: '14,820',
      body: '+18.4% vs previous 30 days',
    },
    pricing: {
      title: 'Transparent Plans',
      subtitle: 'Scale from early prototype to multi-team design systems.',
      items: ['Starter · $0/mo', 'Pro Studio · $29/mo', 'Enterprise · $99/mo'],
      buttonText: 'Select Plan',
    },
    list: {
      title: 'Checklist & Deliverables',
      items: ['Design system tokens verified', 'Responsive breakpoints configured', 'Prototype navigation tested'],
    },
    badge: { title: 'Active Status', subtitle: 'Verified' },
    avatar: { title: 'Amina Hassan', subtitle: 'Product Architect' },

    form: {
      title: 'Request Workspace Access',
      subtitle: 'Real-time field validation active in Prototype Mode.',
      buttonText: 'Submit Request',
      placeholder: 'name@company.com',
    },
    input: { title: 'Work Email', placeholder: 'you@company.com' },
    textarea: { title: 'Project Notes', placeholder: 'Write structured requirements or notes...' },
    select_input: { title: 'Target Region', items: ['Global Edge', 'East Africa (Nairobi)', 'Europe (Frankfurt)'] },
    checkbox: { title: 'I agree to the workspace design guidelines', checked: true },
    radio: { title: 'Deployment Tier', items: ['Standard Cloud', 'Dedicated Cluster', 'On-Premise'] },
    toggle: { title: 'Enable dark mode surface tokens', checked: false },

    modal_trigger: {
      title: 'Quick Action Modal',
      buttonText: 'Open Confirmation Dialog',
      body: 'This dialog validates interactive backdrop blur, focus trapping, and action confirmation.',
    },
    dialog: {
      title: 'Confirm Workspace Action',
      body: 'Review changes before applying them across linked component instances.',
      buttonText: 'Confirm',
    },
    accordion: {
      title: 'Frequently Asked Questions',
      items: ['How do reusable components sync?|Updates to master styles propagate across linked instances.', 'Can layouts adapt cleanly?|Switch Desktop, Tablet, and Mobile overrides anytime.'],
    },
    tooltip: { title: 'Helpful contextual guidance on hover or focus.' },
    pagination: { title: 'Page 1 of 5', items: ['Prev', '1', '2', '3', 'Next'] },
    search_bar: {
      title: 'Search workspace',
      placeholder: 'Search services, pages, or components...',
    },

    table: {
      title: 'Active Services',
      items: ['Core Gateway | Elena | Active | 94%', 'Billing API | Marcus | Active | 88%', 'Search Index | Priya | Review | 71%'],
    },
    chart: {
      title: 'Weekly Throughput',
      subtitle: '498k requests processed',
      items: ['Mon:48', 'Tue:72', 'Wed:61', 'Thu:88', 'Fri:94', 'Sat:58', 'Sun:81'],
    },
  };

  const isPrimaryAction = type === 'button' || type === 'modal_trigger';
  const isContainer = isContainerElementType(type);
  const isGraphicPrimitive =
    type === 'rectangle' || type === 'ellipse' || type === 'line' || type === 'arrow' || type === 'vector' || type === 'group';
  const isStrokeOnlyPrimitive = type === 'line' || type === 'arrow';
  const isShapePrimitive = type === 'rectangle' || type === 'ellipse' || type === 'vector';
  const bgToken = isGraphicPrimitive
    ? undefined
    : isPrimaryAction
    ? 'primaryColor'
    : type === 'hero' || type === 'section' || type === 'container'
    ? 'backgroundColor'
    : type === 'badge'
    ? 'accentColor'
    : 'surfaceColor';

  const base: CanvasElement = {
    id: uid('el'),
    type,
    name: paletteItem?.label || type,
    parentId: null,
    zIndex,
    locked: false,
    visible: true,
    frame: {
      x: 40,
      y: 40,
      width: paletteItem?.defaultSize.width ?? 360,
      height: paletteItem?.defaultSize.height ?? 160,
      rotation: 0,
      minWidth: isStrokeOnlyPrimitive ? 16 : type === 'divider' || type === 'spacer' ? 40 : isShapePrimitive ? 8 : 48,
      minHeight: isStrokeOnlyPrimitive ? 2 : type === 'divider' ? 12 : type === 'spacer' ? 16 : isShapePrimitive ? 8 : 32,
    },
    content: contentDefaults[type],
    layout: {
      display:
        type === 'grid' || type === 'pricing'
          ? 'grid'
          : type === 'header' || type === 'navbar' || type === 'row' || type === 'stack' || type === 'column' || type === 'container' || type === 'section'
          ? 'flex'
          : 'block',
      flexDirection:
        type === 'header' || type === 'navbar' || type === 'row'
          ? 'row'
          : 'column',
      justifyContent: type === 'header' || type === 'navbar' ? 'space-between' : 'flex-start',
      alignItems: type === 'header' || type === 'navbar' || type === 'row' ? 'center' : 'stretch',
      gridCols: type === 'grid' || type === 'pricing' ? 3 : 1,
      gap: 16,
      padding:
        type === 'frame' || isGraphicPrimitive
          ? 0
          : type === 'divider' || type === 'spacer'
          ? 4
          : type === 'header' || type === 'navbar' || type === 'badge'
          ? 12
          : isContainer
          ? 20
          : 16,
      margin: 0,
      positionMode: 'free',
      stackMode:
        type === 'grid' || type === 'pricing'
          ? 'grid'
          : type === 'row' || type === 'header' || type === 'navbar'
          ? 'h_stack'
          : type === 'stack' || type === 'column'
          ? 'v_stack'
          : 'free',
      clipContent: type === 'frame' ? true : undefined,
    },
    appearance: {
      background:
        type === 'group' || isStrokeOnlyPrimitive || type === 'divider'
          ? 'transparent'
          : isShapePrimitive
          ? '#DBEAFE'
          : type === 'frame'
          ? surface
          : isPrimaryAction
          ? primary
          : type === 'badge'
          ? accent
          : type === 'hero' || type === 'section' || type === 'container' || type === 'spacer'
          ? subtleBg
          : surface,
      gradient: '',
      textColor: isPrimaryAction || type === 'badge' ? '#FFFFFF' : textCol,
      borderColor: isStrokeOnlyPrimitive || type === 'vector' ? primary : borderCol,
      backgroundToken: bgToken,
      textColorToken: isPrimaryAction || type === 'badge' ? undefined : 'textColor',
      borderColorToken: isGraphicPrimitive ? undefined : 'borderColor',
      borderWidth:
        isStrokeOnlyPrimitive || type === 'vector'
          ? 2
          : type === 'rectangle' || type === 'ellipse' || type === 'frame'
          ? 1
          : type === 'group' || isPrimaryAction || type === 'divider' || type === 'spacer' || type === 'heading' || type === 'text'
          ? 0
          : 1,
      strokeStyle: 'solid',
      borderRadius:
        type === 'ellipse'
          ? 9999
          : type === 'rectangle'
          ? 8
          : type === 'frame' || type === 'group' || isStrokeOnlyPrimitive || type === 'vector' || type === 'divider' || type === 'spacer'
          ? 0
          : type === 'button' || type === 'badge'
          ? Math.max(radius, 8)
          : radius,
      shadow:
        type === 'frame'
          ? 'subtle'
          : isGraphicPrimitive || type === 'divider' || type === 'spacer' || type === 'text' || type === 'heading'
          ? 'none'
          : ds?.shadow ?? 'subtle',
      opacity: 1,
      fontSize: type === 'hero' ? 28 : type === 'heading' ? 24 : type === 'stat_card' ? 22 : type === 'text' ? 15 : 14,
      fontWeight: type === 'hero' || type === 'header' || type === 'heading' ? '700' : '500',
      textPreset: type === 'hero' ? 'h1' : type === 'heading' ? 'h2' : type === 'badge' ? 'caption' : 'body',
      textTransform: 'none',
      textDecoration: 'none',
      textAlign: 'left',
      objectFit: 'cover',
    },
    advanced: {
      hoverEffect: type === 'divider' || type === 'spacer' ? 'none' : 'lift',
      activeScale: true,
      focusRing: true,
      hideOnMobile: false,
      hideOnTablet: false,
      hideOnDesktop: false,
      interactionAction:
        type === 'button' || type === 'hero'
          ? 'toast'
          : type === 'modal_trigger'
          ? 'open_modal'
          : type === 'accordion'
          ? 'expand_accordion'
          : type === 'tabs'
          ? 'switch_tab'
          : 'none',
      toastMessage: `${paletteItem?.label || type} activated`,
    },
    responsiveOverrides: {},
  };

  return {
    ...base,
    ...overrides,
    frame: { ...base.frame, ...(overrides?.frame || {}) },
    content: { ...base.content, ...(overrides?.content || {}) },
    layout: { ...base.layout, ...(overrides?.layout || {}) },
    appearance: { ...base.appearance, ...(overrides?.appearance || {}) },
    advanced: { ...base.advanced, ...(overrides?.advanced || {}) },
    responsiveOverrides: { ...base.responsiveOverrides, ...(overrides?.responsiveOverrides || {}) },
  };
}

export interface SectionBlockDefinition {
  id: string;
  name: string;
  category: 'Navigation' | 'Marketing' | 'Dashboard' | 'Forms & Auth' | 'Data';
  description: string;
}

export const SECTION_LIBRARY: SectionBlockDefinition[] = [
  {
    id: 'sec_header_nav',
    name: 'Header + Navigation Bar',
    category: 'Navigation',
    description: 'Brand title, synced navigation links, and primary CTA button.',
  },
  {
    id: 'sec_hero_split',
    name: 'Hero Section with Actions',
    category: 'Marketing',
    description: 'Hero container with nested heading, subtitle copy, and dual action buttons.',
  },
  {
    id: 'sec_stats_grid',
    name: 'Statistics KPI Row',
    category: 'Dashboard',
    description: 'Section container with three nested KPI statistic cards.',
  },
  {
    id: 'sec_sidebar_shell',
    name: 'Sidebar + Content Shell',
    category: 'Dashboard',
    description: 'Two-column application shell with sidebar rail and content card container.',
  },
  {
    id: 'sec_auth_card',
    name: 'Login / Auth Form Card',
    category: 'Forms & Auth',
    description: 'Centered card container with email input, password field, checkbox, and sign-in button.',
  },
  {
    id: 'sec_data_table_block',
    name: 'Search + Data Table Section',
    category: 'Data',
    description: 'Section wrapping live search bar and structured service records table.',
  },
  {
    id: 'sec_content_cards',
    name: 'Feature Content Cards',
    category: 'Marketing',
    description: 'Content section containing three feature cards with nested descriptions.',
  },
  {
    id: 'sec_site_footer',
    name: 'Site Footer Section',
    category: 'Navigation',
    description: 'Footer bar with brand note and structured navigation items.',
  },
  {
    id: 'sec_gis_map_panel',
    name: 'GIS Map Workspace Block',
    category: 'Data',
    description: 'Map UI mockup frame paired with a spatial layers rail and quick metric cards.',
  },
];

export function buildSectionBlockElements(
  sectionId: string,
  ds?: DesignSystemConfig,
  startZIndex = 1,
  baseY = 24
): CanvasElement[] {
  let z = startZIndex;
  const nextZ = () => z++;

  if (sectionId === 'sec_header_nav') {
    return [createElementFromType('header', { name: 'Top App Header', frame: { x: 24, y: baseY, width: 1072, height: 72 } }, ds, nextZ())];
  }

  if (sectionId === 'sec_hero_split') {
    const parent = createElementFromType(
      'section',
      {
        name: 'Hero Showcase Section',
        frame: { x: 24, y: baseY, width: 1072, height: 280 },
        content: { title: 'Hero Showcase', subtitle: '' },
        layout: {
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'flex-start',
          gridCols: 1,
          gap: 14,
          padding: 28,
          margin: 0,
          positionMode: 'flow',
          stackMode: 'v_stack',
        },
      },
      ds,
      nextZ()
    );
    const titleEl = createElementFromType(
      'heading',
      {
        parentId: parent.id,
        name: 'Hero Headline',
        frame: { x: 28, y: 24, width: 680, height: 52 },
        content: { title: 'Build cohesive web products visually before shipping code' },
        appearance: { fontSize: 30, fontWeight: '700', textPreset: 'display' } as Partial<CanvasElement['appearance']> as CanvasElement['appearance'],
      },
      ds,
      nextZ()
    );
    const copyEl = createElementFromType(
      'text',
      {
        parentId: parent.id,
        name: 'Hero Description',
        frame: { x: 28, y: 88, width: 640, height: 64 },
        content: {
          title: 'Subtitle',
          body: 'Compose nested layouts, unify design system tokens, and test interactive flows in real time.',
        },
      },
      ds,
      nextZ()
    );
    const ctaBtn = createElementFromType(
      'button',
      {
        parentId: parent.id,
        name: 'Hero Primary CTA',
        frame: { x: 28, y: 170, width: 200, height: 48 },
        content: { title: 'Launch Builder', buttonText: 'Get Started' },
      },
      ds,
      nextZ()
    );
    return [parent, titleEl, copyEl, ctaBtn];
  }

  if (sectionId === 'sec_stats_grid') {
    const row = createElementFromType(
      'row',
      {
        name: 'KPI Statistics Row',
        frame: { x: 24, y: baseY, width: 1072, height: 184 },
        content: { title: 'Key Performance Indicators' },
        layout: {
          display: 'grid',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'stretch',
          gridCols: 3,
          gap: 16,
          padding: 16,
          margin: 0,
          positionMode: 'flow',
          stackMode: 'grid',
        },
      },
      ds,
      nextZ()
    );
    const kpi1 = createElementFromType(
      'stat_card',
      {
        parentId: row.id,
        name: 'Monthly Revenue KPI',
        frame: { x: 16, y: 16, width: 328, height: 144 },
        content: { title: 'Monthly Revenue', subtitle: '$84,620', body: '+14.2% vs prior 30 days' },
      },
      ds,
      nextZ()
    );
    const kpi2 = createElementFromType(
      'stat_card',
      {
        parentId: row.id,
        name: 'Active Users KPI',
        frame: { x: 364, y: 16, width: 328, height: 144 },
        content: { title: 'Active Seats', subtitle: '4,290', body: '96.4% weekly retention' },
      },
      ds,
      nextZ()
    );
    const kpi3 = createElementFromType(
      'stat_card',
      {
        parentId: row.id,
        name: 'Latency SLA KPI',
        frame: { x: 712, y: 16, width: 328, height: 144 },
        content: { title: 'Edge Latency', subtitle: '18ms', body: '99.98% uptime nominal' },
      },
      ds,
      nextZ()
    );
    return [row, kpi1, kpi2, kpi3];
  }

  if (sectionId === 'sec_sidebar_shell') {
    const shell = createElementFromType(
      'row',
      {
        name: 'App Shell Layout',
        frame: { x: 24, y: baseY, width: 1072, height: 420 },
        content: { title: 'Workspace Shell' },
        layout: {
          display: 'flex',
          flexDirection: 'row',
          justifyContent: 'flex-start',
          alignItems: 'stretch',
          gridCols: 2,
          gap: 16,
          padding: 16,
          margin: 0,
          positionMode: 'flow',
          stackMode: 'h_stack',
        },
      },
      ds,
      nextZ()
    );
    const side = createElementFromType(
      'sidebar',
      {
        parentId: shell.id,
        name: 'Workspace Sidebar',
        frame: { x: 16, y: 16, width: 220, height: 380 },
      },
      ds,
      nextZ()
    );
    const main = createElementFromType(
      'container',
      {
        parentId: shell.id,
        name: 'Main Content Area',
        frame: { x: 252, y: 16, width: 790, height: 380 },
        content: { title: 'Overview Workspace', subtitle: 'Nested workspace panel ready for charts and tables.' },
      },
      ds,
      nextZ()
    );
    return [shell, side, main];
  }

  if (sectionId === 'sec_auth_card') {
    const card = createElementFromType(
      'card',
      {
        name: 'Sign In Card',
        frame: { x: 320, y: baseY, width: 440, height: 340 },
        content: { title: 'Sign in to Workspace', subtitle: 'Enter your team credentials below' },
        layout: {
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-start',
          alignItems: 'stretch',
          gridCols: 1,
          gap: 12,
          padding: 24,
          margin: 0,
          positionMode: 'flow',
          stackMode: 'v_stack',
        },
      },
      ds,
      nextZ()
    );
    const emailInput = createElementFromType(
      'input',
      {
        parentId: card.id,
        name: 'Email Input',
        frame: { x: 24, y: 72, width: 392, height: 68 },
        content: { title: 'Work Email', placeholder: 'amina@northwind.io' },
      },
      ds,
      nextZ()
    );
    const rememberBox = createElementFromType(
      'checkbox',
      {
        parentId: card.id,
        name: 'Keep Session Active',
        frame: { x: 24, y: 152, width: 392, height: 40 },
        content: { title: 'Keep me signed in for 30 days', checked: true },
      },
      ds,
      nextZ()
    );
    const submitBtn = createElementFromType(
      'button',
      {
        parentId: card.id,
        name: 'Sign In Button',
        frame: { x: 24, y: 210, width: 392, height: 48 },
        content: { title: 'Sign In', buttonText: 'Sign In to Dashboard' },
        advanced: {
          hoverEffect: 'lift',
          activeScale: true,
          focusRing: true,
          hideOnMobile: false,
          hideOnTablet: false,
          hideOnDesktop: false,
          interactionAction: 'submit_form',
          toastMessage: 'Authenticated successfully',
        },
      },
      ds,
      nextZ()
    );
    return [card, emailInput, rememberBox, submitBtn];
  }

  if (sectionId === 'sec_data_table_block') {
    const sec = createElementFromType(
      'section',
      {
        name: 'Filterable Records Section',
        frame: { x: 24, y: baseY, width: 1072, height: 370 },
        content: { title: 'Records Explorer', subtitle: '' },
        layout: {
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-start',
          alignItems: 'stretch',
          gridCols: 1,
          gap: 14,
          padding: 20,
          margin: 0,
          positionMode: 'flow',
          stackMode: 'v_stack',
        },
      },
      ds,
      nextZ()
    );
    const search = createElementFromType(
      'search_bar',
      {
        parentId: sec.id,
        name: 'Table Filter Input',
        frame: { x: 20, y: 56, width: 420, height: 52 },
      },
      ds,
      nextZ()
    );
    const table = createElementFromType(
      'table',
      {
        parentId: sec.id,
        name: 'Service Status Table',
        frame: { x: 20, y: 122, width: 1028, height: 224 },
      },
      ds,
      nextZ()
    );
    return [sec, search, table];
  }

  if (sectionId === 'sec_content_cards') {
    const sec = createElementFromType(
      'row',
      {
        name: 'Feature Cards Section',
        frame: { x: 24, y: baseY, width: 1072, height: 220 },
        content: { title: 'Platform Modules' },
        layout: {
          display: 'grid',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'stretch',
          gridCols: 3,
          gap: 16,
          padding: 16,
          margin: 0,
          positionMode: 'flow',
          stackMode: 'grid',
        },
      },
      ds,
      nextZ()
    );
    const c1 = createElementFromType('card', { parentId: sec.id, name: 'Visual Layout Builder', frame: { x: 16, y: 16, width: 328, height: 180 }, content: { title: 'Visual Canvas', subtitle: 'Nested layouts', body: 'Drag, resize, and snap elements visually with live token syncing.' } }, ds, nextZ());
    const c2 = createElementFromType('card', { parentId: sec.id, name: 'Reusable Components', frame: { x: 364, y: 16, width: 328, height: 180 }, content: { title: 'Component Library', subtitle: 'Master linking', body: 'Propagate master updates cleanly across linked pages.' } }, ds, nextZ());
    const c3 = createElementFromType('card', { parentId: sec.id, name: 'Live Prototype', frame: { x: 712, y: 16, width: 328, height: 180 }, content: { title: 'Interactive Flows', subtitle: 'Multi-screen preview', body: 'Test navigation, modals, tabs, and form submissions.' } }, ds, nextZ());
    return [sec, c1, c2, c3];
  }

  if (sectionId === 'sec_gis_map_panel') {
    const isDark = ds?.themeMode === 'dark' || ds?.visualStyles.includes('dark_ui');
    const shell = createElementFromType(
      'container',
      {
        name: 'Map Viewport Container',
        frame: { x: 24, y: baseY, width: 1072, height: 420 },
        content: { title: 'Spatial Map View', subtitle: '' },
      },
      ds,
      nextZ()
    );
    const mapFrame = createElementFromType(
      'image',
      {
        parentId: shell.id,
        name: 'Vector Map Canvas',
        frame: { x: 16, y: 16, width: 760, height: 388 },
        content: {
          title: 'Parcel & Corridor Map',
          subtitle: 'EPSG:4326 · Interactive UI Mockup',
          imageUrl: isDark ? GIS_MAP_DARK_SVG : GIS_MAP_LIGHT_SVG,
        },
      },
      ds,
      nextZ()
    );
    const layerCard = createElementFromType(
      'list',
      {
        parentId: shell.id,
        name: 'Map Layers Panel',
        frame: { x: 792, y: 16, width: 264, height: 220 },
        content: {
          title: 'Active Map Layers',
          items: ['Parcel Boundaries (142)', 'Transit Corridors (8)', 'Field Survey Pins (36)'],
        },
      },
      ds,
      nextZ()
    );
    const metricCard = createElementFromType(
      'stat_card',
      {
        parentId: shell.id,
        name: 'Selected Parcel Area',
        frame: { x: 792, y: 252, width: 264, height: 152 },
        content: { title: 'Zone A-14 Area', subtitle: '4.2 ha', body: 'Verified · 2.0469° N, 45.3182° E' },
      },
      ds,
      nextZ()
    );
    return [shell, mapFrame, layerCard, metricCard];
  }

  return [createElementFromType('footer', { name: 'Site Footer', frame: { x: 24, y: baseY, width: 1072, height: 120 } }, ds, nextZ())];
}

export function buildWireframeTemplateElements(templateId: string, ds?: DesignSystemConfig): CanvasElement[] {
  if (templateId === 'blank') {
    return [];
  }

  if (templateId === 'gis_map_ui') {
    const isDark = ds?.themeMode === 'dark' || ds?.visualStyles.includes('dark_ui');
    return [
      createElementFromType(
        'header',
        {
          name: 'GIS Workspace Bar',
          frame: { x: 24, y: 20, width: 1072, height: 64 },
          content: { title: 'GeoSurvey Studio', buttonText: 'New Survey', items: ['Map View', 'Field Form'] },
        },
        ds,
        1
      ),
      createElementFromType(
        'list',
        {
          name: 'Layers & Legend Rail',
          frame: { x: 24, y: 100, width: 252, height: 396 },
          content: {
            title: 'Map Layers',
            items: ['Parcels & Zoning · On', 'Waterways · On', 'Road Network · On', 'Survey Pins · On', 'Elevation Grid · Off'],
          },
        },
        ds,
        2
      ),
      createElementFromType(
        'image',
        {
          name: 'Primary Map Viewport',
          frame: { x: 292, y: 100, width: 804, height: 396 },
          content: {
            title: 'District Parcel Map',
            subtitle: 'EPSG:4326 · UI Design Mockup',
            imageUrl: isDark ? GIS_MAP_DARK_SVG : GIS_MAP_LIGHT_SVG,
          },
        },
        ds,
        3
      ),
      createElementFromType(
        'stat_card',
        {
          name: 'Surveyed Parcels KPI',
          frame: { x: 24, y: 512, width: 252, height: 136 },
          content: { title: 'Mapped Parcels', subtitle: '1,284', body: '+38 verified this week' },
        },
        ds,
        4
      ),
      createElementFromType(
        'table',
        {
          name: 'Feature Attribute Table',
          frame: { x: 292, y: 512, width: 804, height: 224 },
          content: {
            title: 'Selected Spatial Features',
            items: [
              'Parcel A-14 | Mixed Use | Verified | 4.2 ha',
              'Corridor B-02 | Transit | Active | 6.8 km',
              'Station S-09 | Hydrology | Review | 1.1 ha',
            ],
          },
        },
        ds,
        5
      ),
    ];
  }

  if (templateId === 'admin_dashboard') {
    return [
      createElementFromType('header', { name: 'Admin Console Bar', frame: { x: 24, y: 20, width: 1072, height: 68 }, content: { title: 'Admin Console', buttonText: 'Invite User', items: ['Users', 'Roles', 'Audit Log', 'Settings'] } }, ds, 1),
      createElementFromType('sidebar', { name: 'Admin Navigation Rail', frame: { x: 24, y: 104, width: 220, height: 560 }, content: { title: 'Administration', items: ['Dashboard', 'Users & Roles', 'Permissions', 'Billing', 'Audit Trail'] } }, ds, 2),
      createElementFromType('stat_card', { name: 'Total Accounts KPI', frame: { x: 264, y: 104, width: 264, height: 140 }, content: { title: 'Total Accounts', subtitle: '2,840', body: '+42 added this week' } }, ds, 3),
      createElementFromType('stat_card', { name: 'Pending Approvals KPI', frame: { x: 544, y: 104, width: 264, height: 140 }, content: { title: 'Pending Approvals', subtitle: '19', body: '4 priority reviews' } }, ds, 4),
      createElementFromType('stat_card', { name: 'Security Health KPI', frame: { x: 824, y: 104, width: 272, height: 140 }, content: { title: 'Policy Compliance', subtitle: '99.2%', body: 'All roles verified' } }, ds, 5),
      createElementFromType('table', { name: 'User Permissions Table', frame: { x: 264, y: 262, width: 832, height: 402 }, content: { title: 'Team Directory & Roles', items: ['Amina Hassan | Super Admin | Active | 2FA On', 'Omar Farah | Operations | Active | 2FA On', 'Priya Nair | Analyst | Review | Pending'] } }, ds, 6),
    ];
  }

  if (templateId === 'dashboard') {
    return [
      createElementFromType('header', { name: 'Top App Bar', frame: { x: 24, y: 20, width: 1072, height: 68 } }, ds, 1),
      createElementFromType('sidebar', { name: 'Left Nav Rail', frame: { x: 24, y: 104, width: 220, height: 560 } }, ds, 2),
      createElementFromType('search_bar', { name: 'Workspace Search', frame: { x: 264, y: 104, width: 400, height: 52 } }, ds, 3),
      createElementFromType(
        'stat_card',
        {
          name: 'KPI Revenue Card',
          frame: { x: 264, y: 172, width: 260, height: 150 },
          content: { title: 'Monthly Revenue', subtitle: '$84,620', body: '+14.2% vs last month', buttonText: 'Details' },
        },
        ds,
        4
      ),
      createElementFromType(
        'stat_card',
        {
          name: 'KPI Active Users',
          frame: { x: 540, y: 172, width: 260, height: 150 },
          content: { title: 'Active Seats', subtitle: '4,290', body: '96.4% weekly retention', buttonText: 'Users' },
        },
        ds,
        5
      ),
      createElementFromType(
        'stat_card',
        {
          name: 'KPI Latency Card',
          frame: { x: 816, y: 172, width: 280, height: 150 },
          content: { title: 'Edge Latency', subtitle: '18ms', body: 'Global nominal SLA', buttonText: 'Status' },
        },
        ds,
        6
      ),
      createElementFromType('chart', { name: 'Throughput Chart', frame: { x: 264, y: 340, width: 440, height: 324 } }, ds, 7),
      createElementFromType('table', { name: 'Service Table', frame: { x: 720, y: 340, width: 376, height: 324 } }, ds, 8),
    ];
  }

  if (templateId === 'storefront') {
    return [
      createElementFromType('navbar', { name: 'Storefront Header', frame: { x: 24, y: 20, width: 1072, height: 64 } }, ds, 1),
      createElementFromType(
        'hero',
        {
          name: 'Collection Hero',
          frame: { x: 24, y: 100, width: 1072, height: 240 },
          content: {
            title: 'Architectural Hardware & Studio Essentials',
            subtitle: 'Precision-milled desk instruments crafted for enduring daily workflows.',
            buttonText: 'Browse Collection',
          },
        },
        ds,
        2
      ),
      createElementFromType(
        'grid',
        {
          name: 'Product Showcase Grid',
          frame: { x: 24, y: 360, width: 1072, height: 240 },
          content: { title: 'Featured Editions', items: ['Monolith Dock · $180', 'Tactile Dial · $120', 'Studio Lamp · $240'] },
        },
        ds,
        3
      ),
      createElementFromType('footer', { name: 'Store Footer', frame: { x: 24, y: 620, width: 1072, height: 110 } }, ds, 4),
    ];
  }

  if (templateId === 'business_ops') {
    return [
      createElementFromType('navbar', { name: 'Operations Bar', frame: { x: 24, y: 20, width: 1072, height: 64 }, content: { title: 'Operations Hub', buttonText: 'New Record', items: ['Operations', 'Clients', 'Invoices', 'Team'] } }, ds, 1),
      createElementFromType(
        'card',
        {
          name: 'Active Orders KPI',
          frame: { x: 24, y: 100, width: 344, height: 150 },
          content: { title: 'Open Work Orders', subtitle: '128', body: '14 scheduled for dispatch today', buttonText: 'Review Queue' },
        },
        ds,
        2
      ),
      createElementFromType(
        'card',
        {
          name: 'Monthly Billing KPI',
          frame: { x: 388, y: 100, width: 344, height: 150 },
          content: { title: 'Collected Revenue', subtitle: '$62,480', body: '94.2% invoices settled on schedule', buttonText: 'View Ledger' },
        },
        ds,
        3
      ),
      createElementFromType(
        'card',
        {
          name: 'SLA Compliance KPI',
          frame: { x: 752, y: 100, width: 344, height: 150 },
          content: { title: 'Team Utilization', subtitle: '87%', body: '18 active specialists assigned', buttonText: 'Team Roster' },
        },
        ds,
        4
      ),
      createElementFromType('table', { name: 'Client & Inventory Table', frame: { x: 24, y: 268, width: 688, height: 320 } }, ds, 5),
      createElementFromType('form', { name: 'Quick Dispatch Form', frame: { x: 732, y: 268, width: 364, height: 320 }, content: { title: 'Assign Task', subtitle: 'Route new customer request directly to operations.', buttonText: 'Assign Owner', placeholder: 'Reference or client email' } }, ds, 6),
    ];
  }

  // Default: SaaS Landing Page
  return [
    createElementFromType('header', { name: 'Main Header', frame: { x: 24, y: 20, width: 1072, height: 68 } }, ds, 1),
    createElementFromType('hero', { name: 'Primary Hero', frame: { x: 24, y: 104, width: 1072, height: 248 } }, ds, 2),
    createElementFromType('grid', { name: 'Capabilities Grid', frame: { x: 24, y: 368, width: 1072, height: 210 } }, ds, 3),
    createElementFromType('pricing', { name: 'Pricing Section', frame: { x: 24, y: 594, width: 1072, height: 260 } }, ds, 4),
    createElementFromType('footer', { name: 'Site Footer', frame: { x: 24, y: 870, width: 1072, height: 112 } }, ds, 5),
  ];
}

export function createStarterReusableComponents(ds?: DesignSystemConfig): ReusableComponent[] {
  const kpi = createElementFromType(
    'card',
    {
      name: 'KPI Metric Card',
      frame: { x: 40, y: 40, width: 320, height: 165 },
      content: { title: 'Conversion Rate', subtitle: '38.4%', body: '+6.2% vs prior cycle', buttonText: 'View Report' },
    },
    ds
  );
  const { id: _id1, zIndex: _z1, groupId: _g1, ...kpiTpl } = kpi;

  const cta = createElementFromType(
    'hero',
    {
      name: 'Conversion Banner',
      frame: { x: 40, y: 40, width: 960, height: 210 },
      content: {
        title: 'Ready to ship your design system?',
        subtitle: 'Synchronize tokens, components, and responsive layouts with one approval.',
        buttonText: 'Start Free Trial',
      },
    },
    ds
  );
  const { id: _id2, zIndex: _z2, groupId: _g2, ...ctaTpl } = cta;

  return [
    { id: 'rc_kpi_card', name: 'KPI Metric Card', category: 'Analytics', createdAt: new Date().toISOString(), template: kpiTpl },
    { id: 'rc_cta_banner', name: 'Conversion Banner', category: 'Marketing', createdAt: new Date().toISOString(), template: ctaTpl },
  ];
}

export function createDefaultProject(): ProjectState {
  const ds = createDefaultDesignTokens('light');

  const homePage: SitemapPage = {
    id: 'page_home',
    name: 'Home',
    slug: '/',
    parentId: null,
    order: 0,
    isHome: true,
    showInNav: true,
    description: 'Primary landing experience introducing core value, modular capabilities, and pricing.',
    wireframeTemplate: 'saas_landing',
    linksTo: ['page_analytics', 'page_pricing', 'page_settings'],
    sitemapPos: { x: 320, y: 50 },
    responsiveSettings: {
      mobile: { stackVertical: true, padding: 16 },
      tablet: { stackVertical: false, padding: 24 },
      desktop: { maxWidth: 1120, padding: 32 },
    },
    elements: buildWireframeTemplateElements('saas_landing', ds),
  };

  const analyticsPage: SitemapPage = {
    id: 'page_analytics',
    name: 'Analytics',
    slug: '/analytics',
    parentId: 'page_home',
    order: 1,
    showInNav: true,
    description: 'Operational workspace displaying KPI metrics, live search, charts, and service tables.',
    wireframeTemplate: 'dashboard',
    linksTo: ['page_home', 'page_settings'],
    sitemapPos: { x: 90, y: 240 },
    responsiveSettings: {
      mobile: { stackVertical: true, padding: 16 },
      tablet: { stackVertical: false, padding: 20 },
      desktop: { maxWidth: 1120, padding: 24 },
    },
    elements: buildWireframeTemplateElements('dashboard', ds),
  };

  const pricingPage: SitemapPage = {
    id: 'page_pricing',
    name: 'Pricing',
    slug: '/pricing',
    parentId: 'page_home',
    order: 2,
    showInNav: true,
    description: 'Plan comparison tiers, enterprise billing FAQ, and trial signup form.',
    wireframeTemplate: 'saas_landing',
    linksTo: ['page_home', 'page_settings'],
    sitemapPos: { x: 340, y: 240 },
    responsiveSettings: {
      mobile: { stackVertical: true, padding: 16 },
      tablet: { stackVertical: false, padding: 24 },
      desktop: { maxWidth: 1120, padding: 32 },
    },
    elements: [
      createElementFromType('header', { name: 'Top Header', frame: { x: 24, y: 20, width: 1072, height: 68 } }, ds, 1),
      createElementFromType('pricing', { name: 'Tier Comparison', frame: { x: 24, y: 110, width: 1072, height: 300 } }, ds, 2),
      createElementFromType('form', { name: 'Enterprise Quote Form', frame: { x: 24, y: 430, width: 540, height: 290 } }, ds, 3),
      createElementFromType('modal_trigger', { name: 'Billing FAQ Dialog', frame: { x: 590, y: 430, width: 506, height: 120 } }, ds, 4),
      createElementFromType('footer', { name: 'Footer', frame: { x: 24, y: 745, width: 1072, height: 110 } }, ds, 5),
    ],
  };

  const settingsPage: SitemapPage = {
    id: 'page_settings',
    name: 'Settings',
    slug: '/settings',
    parentId: 'page_home',
    order: 3,
    showInNav: true,
    description: 'Account preferences, environment selector dropdown, tabs, and notification controls.',
    wireframeTemplate: 'blank',
    linksTo: ['page_home'],
    sitemapPos: { x: 590, y: 240 },
    responsiveSettings: {
      mobile: { stackVertical: true, padding: 16 },
      tablet: { stackVertical: false, padding: 24 },
      desktop: { maxWidth: 1120, padding: 32 },
    },
    elements: [
      createElementFromType('header', { name: 'Top Header', frame: { x: 24, y: 20, width: 1072, height: 68 } }, ds, 1),
      createElementFromType('tabs', { name: 'Settings Sections', frame: { x: 24, y: 108, width: 1072, height: 148 } }, ds, 2),
      createElementFromType('form', { name: 'Profile Form', frame: { x: 24, y: 276, width: 580, height: 290 } }, ds, 3),
      createElementFromType('dropdown', { name: 'Workspace Region', frame: { x: 628, y: 276, width: 468, height: 108 } }, ds, 4),
      createElementFromType('modal_trigger', { name: 'Reset Token Dialog', frame: { x: 628, y: 404, width: 468, height: 162 } }, ds, 5),
    ],
  };

  return {
    version: 2,
    metadata: {
      id: 'proj_northwind_cloud',
      name: 'Northwind Cloud Platform',
      description: 'Multi-page B2B SaaS analytics, pricing, and workspace settings web application.',
      category: 'SaaS / Analytics Platform',
      targetAudience: 'Product Designers, Engineering Leads, and Operations Managers',
      userRoles: ['Workspace Admin', 'Product Designer', 'Viewer'],
      objectives: [
        'Clarify product architecture and pricing tiers before engineering sprint',
        'Ensure mobile and desktop parity across dashboard and settings workflows',
        'Standardize design tokens for React & CSS handoff',
      ],
      requiredFeatures: ['Multi-page navigation', 'Interactive KPI analytics', 'Validated forms', 'Pricing matrix', 'Search filtering'],
      requiredPages: ['Home', 'Analytics', 'Pricing', 'Settings'],
      strategy: 'responsive',
      targetPlatform: 'web',
      orientation: 'landscape',
      selectedLayout: 'SaaS Multi-Page',
      startingPoint: 'template',
      updatedAt: new Date().toISOString(),
    },
    designSystem: ds,
    pages: [homePage, analyticsPage, pricingPage, settingsPage],
    activePageId: 'page_home',
    reusableComponents: createStarterReusableComponents(ds),
    approval: {
      status: 'draft',
      approvedBy: '',
      approvedAt: null,
      notes: '',
      checklist: {
        planReviewed: true,
        sitemapVerified: true,
        responsiveChecked: false,
        prototypeTested: false,
      },
    },
  };
}

export type StarterProjectTemplate =
  | 'saas_landing'
  | 'admin_dashboard'
  | 'business_ops'
  | 'dashboard'
  | 'storefront'
  | 'portfolio'
  | 'gis_map_ui'
  | 'custom'
  | 'blank';

export interface CreateStarterOptions {
  template: StarterProjectTemplate;
  projectNumber?: number;
  name?: string;
  description?: string;
  baseSystem?: BaseDesignSystem;
  themeMode?: 'light' | 'dark';
  primaryColor?: string;
  strategy?: 'desktop-first' | 'mobile-first' | 'responsive';
  targetPlatform?: 'web' | 'desktop' | 'mobile' | 'cross-platform';
  orientation?: 'landscape' | 'portrait';
  selectedLayout?: string;
  startingPoint?: 'template' | 'blank' | 'ai';
  aiPrompt?: string;
}

function adaptElementsForOrientation(elements: CanvasElement[], orientation: 'landscape' | 'portrait'): CanvasElement[] {
  if (orientation === 'landscape') return elements;
  let curY = 20;
  return elements.map((el) => {
    const w = 440;
    const h = el.type === 'header' || el.type === 'navbar' ? 60 : Math.min(260, el.frame.height);
    const adapted: CanvasElement = {
      ...el,
      frame: { x: 20, y: curY, width: w, height: h },
      layout: {
        ...el.layout,
        gridCols: el.type === 'grid' || el.type === 'pricing' ? 1 : el.layout.gridCols,
        flexDirection: el.type === 'header' || el.type === 'navbar' ? 'row' : 'column',
      },
    };
    curY += h + 14;
    return adapted;
  });
}

export function createStarterProject(
  templateOrOpts: StarterProjectTemplate | CreateStarterOptions = 'saas_landing',
  projectNumberArg = 1
): ProjectState {
  const opts: CreateStarterOptions =
    typeof templateOrOpts === 'string'
      ? { template: templateOrOpts, projectNumber: projectNumberArg }
      : templateOrOpts;

  const startingPoint = opts.startingPoint ?? (opts.template === 'blank' ? 'blank' : 'template');
  const template: StarterProjectTemplate =
    opts.template !== 'custom' && startingPoint === 'blank' ? 'blank' : opts.template;
  const projectNumber = opts.projectNumber ?? 1;
  const baseSystem = opts.baseSystem ?? (template === 'dashboard' || template === 'business_ops' ? 'fluent2' : 'material3');
  const presetDefaults = DESIGN_SYSTEM_PRESETS[baseSystem]?.defaults || {};
  const themeMode = opts.themeMode ?? 'light';
  const targetPlatform = opts.targetPlatform ?? (opts.orientation === 'portrait' ? 'mobile' : 'web');
  const orientation = opts.orientation ?? (targetPlatform === 'mobile' ? 'portrait' : 'landscape');
  const desktopMaxWidth = orientation === 'portrait' ? 480 : 1120;
  const primaryColor =
    opts.primaryColor ??
    (template === 'storefront'
      ? '#0F766E'
      : template === 'portfolio'
      ? '#7C3AED'
      : presetDefaults.primaryColor || '#2563EB');

  const ds = createDefaultDesignTokens(themeMode, {
    baseSystem,
    fontFamily: presetDefaults.fontFamily || 'Plus Jakarta Sans',
    primaryColor,
    secondaryColor: presetDefaults.secondaryColor || '#475569',
    accentColor: presetDefaults.accentColor || '#0D9488',
    radius: presetDefaults.radius ?? (template === 'dashboard' || template === 'admin_dashboard' || template === 'business_ops' ? 8 : 12),
    shadow: presetDefaults.shadow ?? 'subtle',
    spacingUnit: presetDefaults.spacingUnit ?? 8,
  });

  const strategy = opts.strategy ?? (targetPlatform === 'mobile' ? 'mobile-first' : 'responsive');
  const selectedLayout =
    opts.selectedLayout ||
    (template === 'business_ops'
      ? 'Operations Console + Table'
      : template === 'dashboard'
      ? 'Sidebar + KPI Grid'
      : template === 'storefront'
      ? 'Storefront Catalog'
      : template === 'portfolio'
      ? 'Editorial Showcase'
      : template === 'custom'
      ? 'Structured 3-Section Starter'
      : template === 'blank'
      ? 'Blank Canvas'
      : 'SaaS Multi-Page');

  if (startingPoint === 'ai') {
    const promptLower = (opts.aiPrompt || opts.description || opts.name || '').toLowerCase();
    const inferredTpl: StarterProjectTemplate =
      promptLower.includes('shop') || promptLower.includes('store') || promptLower.includes('dukaan')
        ? 'storefront'
        : promptLower.includes('dash') || promptLower.includes('admin') || promptLower.includes('analytics') || promptLower.includes('xisaab')
        ? 'dashboard'
        : promptLower.includes('port') || promptLower.includes('blog')
        ? 'portfolio'
        : template === 'blank'
        ? 'saas_landing'
        : template;
    const baseElems = buildWireframeTemplateElements(inferredTpl, ds);
    const titlePrefix = opts.name?.trim() || 'AI Studio App';
    const personalizedElems = adaptElementsForOrientation(
      baseElems.map((el) =>
        el.type === 'hero'
          ? {
              ...el,
              content: {
                ...el.content,
                title: `${titlePrefix} — Designed for ${targetPlatform === 'mobile' ? 'Mobile Clarity' : 'Modern Workflows'}`,
                subtitle: opts.aiPrompt?.trim() || opts.description?.trim() || el.content.subtitle,
              },
            }
          : el.type === 'header' || el.type === 'navbar'
          ? { ...el, content: { ...el.content, title: titlePrefix } }
          : el
      ),
      orientation
    );

    const mainPage: SitemapPage = {
      id: uid('page'),
      name: 'Home',
      slug: '/',
      parentId: null,
      order: 0,
      showInNav: true,
      description: opts.aiPrompt?.trim() || 'AI-scaffolded initial screen layout.',
      wireframeTemplate: inferredTpl,
      linksTo: [],
      sitemapPos: { x: 220, y: 60 },
      responsiveSettings: {
        mobile: { stackVertical: true, padding: 16 },
        tablet: { stackVertical: false, padding: 24 },
        desktop: { maxWidth: desktopMaxWidth, padding: orientation === 'portrait' ? 20 : 32 },
      },
      elements: personalizedElems,
      comments: [],
    };
    const secondaryPage: SitemapPage = {
      id: uid('page'),
      name: inferredTpl === 'storefront' ? 'Catalog' : inferredTpl === 'dashboard' ? 'Reports' : 'Workspace',
      slug: inferredTpl === 'storefront' ? '/catalog' : inferredTpl === 'dashboard' ? '/reports' : '/workspace',
      parentId: mainPage.id,
      order: 1,
      showInNav: true,
      description: 'Secondary screen generated for user journey continuity.',
      wireframeTemplate: inferredTpl === 'dashboard' ? 'dashboard' : 'blank',
      linksTo: [mainPage.id],
      sitemapPos: { x: 220, y: 240 },
      responsiveSettings: {
        mobile: { stackVertical: true, padding: 16 },
        tablet: { stackVertical: false, padding: 24 },
        desktop: { maxWidth: desktopMaxWidth, padding: orientation === 'portrait' ? 20 : 32 },
      },
      elements: adaptElementsForOrientation(
        [
          createElementFromType('navbar', { name: 'Top Bar', frame: { x: 24, y: 20, width: 1072, height: 64 }, content: { title: titlePrefix, buttonText: 'Back' } }, ds, 1),
          createElementFromType(inferredTpl === 'dashboard' ? 'chart' : 'grid', { name: 'Primary Section', frame: { x: 24, y: 104, width: 1072, height: 260 } }, ds, 2),
          createElementFromType('form', { name: 'Interactive Action', frame: { x: 24, y: 384, width: 560, height: 280 } }, ds, 3),
        ],
        orientation
      ),
      comments: [],
    };
    mainPage.linksTo = [secondaryPage.id];

    return {
      version: 2,
      metadata: {
        id: uid('proj'),
        name: titlePrefix,
        description: opts.description?.trim() || opts.aiPrompt?.trim() || 'AI generated application layout.',
        category: inferredTpl === 'dashboard' ? 'SaaS / Analytics Platform' : inferredTpl === 'storefront' ? 'E-Commerce Storefront' : 'Web Application',
        targetAudience: 'End Users & Product Teams',
        userRoles: ['Admin', 'User'],
        objectives: ['Validate user journey on Canvas', 'Refine layout and export code'],
        requiredFeatures: ['Responsive screens', 'Interactive flow'],
        requiredPages: [mainPage.name, secondaryPage.name],
        strategy,
        targetPlatform,
        orientation,
        selectedLayout: `AI · ${selectedLayout}`,
        startingPoint: 'ai',
        updatedAt: new Date().toISOString(),
      },
      designSystem: ds,
      pages: [mainPage, secondaryPage],
      activePageId: mainPage.id,
      reusableComponents: createStarterReusableComponents(ds),
      approval: {
        status: 'draft',
        approvedBy: '',
        approvedAt: null,
        notes: '',
        checklist: { planReviewed: false, sitemapVerified: false, responsiveChecked: false, prototypeTested: false },
      },
    };
  }

  if (template === 'saas_landing') {
    const base = createDefaultProject();
    // Re-apply chosen design system tokens across pages if user customized theme/system
    const styledPages = base.pages.map((p) => {
      const rawElems =
        p.wireframeTemplate === 'dashboard' || p.wireframeTemplate === 'saas_landing'
          ? buildWireframeTemplateElements(p.wireframeTemplate, ds)
          : p.elements.map((el) => ({
              ...el,
              appearance: {
                ...el.appearance,
                borderRadius: el.type === 'button' ? Math.max(ds.radius, 8) : ds.radius,
                shadow: ds.shadow,
                background:
                  el.type === 'button' || el.type === 'modal_trigger'
                    ? ds.primaryColor
                    : themeMode === 'dark'
                    ? '#131C31'
                    : '#FFFFFF',
                textColor:
                  el.type === 'button' || el.type === 'modal_trigger'
                    ? '#FFFFFF'
                    : themeMode === 'dark'
                    ? '#F1F5F9'
                    : '#0F172A',
                borderColor: themeMode === 'dark' ? '#24314D' : '#E2E8F0',
              },
            }));
      return {
        ...p,
        responsiveSettings: {
          ...p.responsiveSettings,
          desktop: { ...p.responsiveSettings.desktop, maxWidth: desktopMaxWidth },
        },
        elements: adaptElementsForOrientation(rawElems, orientation),
      };
    });

    return {
      ...base,
      designSystem: ds,
      pages: styledPages,
      reusableComponents: createStarterReusableComponents(ds),
      metadata: {
        ...base.metadata,
        id: uid('proj'),
        name: opts.name?.trim() || `SaaS Web App ${projectNumber}`,
        description: opts.description?.trim() || base.metadata.description,
        strategy,
        targetPlatform,
        orientation,
        selectedLayout,
        startingPoint,
        updatedAt: new Date().toISOString(),
      },
      approval: {
        status: 'draft',
        approvedBy: '',
        approvedAt: null,
        notes: '',
        checklist: { planReviewed: false, sitemapVerified: false, responsiveChecked: false, prototypeTested: false },
      },
    };
  }

  if (template === 'business_ops') {
    const opsPage: SitemapPage = {
      id: uid('page'),
      name: 'Operations',
      slug: '/',
      parentId: null,
      order: 0,
      showInNav: true,
      description: 'Core operations overview, KPI cards, live table, and dispatch form.',
      wireframeTemplate: 'business_ops',
      linksTo: [],
      sitemapPos: { x: 240, y: 60 },
      responsiveSettings: {
        mobile: { stackVertical: true, padding: 16 },
        tablet: { stackVertical: false, padding: 20 },
        desktop: { maxWidth: desktopMaxWidth, padding: 24 },
      },
      elements: adaptElementsForOrientation(
        selectedLayout === 'Compact Operations Console'
          ? buildWireframeTemplateElements('dashboard', ds)
          : buildWireframeTemplateElements('business_ops', ds),
        orientation
      ),
    };
    const billingPage: SitemapPage = {
      id: uid('page'),
      name: 'Invoices & Approvals',
      slug: '/invoices',
      parentId: opsPage.id,
      order: 1,
      showInNav: true,
      description: 'Client billing ledger and approval submission queue.',
      wireframeTemplate: 'blank',
      linksTo: [opsPage.id],
      sitemapPos: { x: 240, y: 240 },
      responsiveSettings: {
        mobile: { stackVertical: true, padding: 16 },
        tablet: { stackVertical: false, padding: 20 },
        desktop: { maxWidth: desktopMaxWidth, padding: 24 },
      },
      elements: adaptElementsForOrientation(
        [
          createElementFromType('navbar', { name: 'Operations Bar', frame: { x: 24, y: 20, width: 1072, height: 64 } }, ds, 1),
          createElementFromType('tabs', { name: 'Invoice Status Tabs', frame: { x: 24, y: 104, width: 1072, height: 140 }, content: { title: 'Invoice Queue', items: ['All Invoices', 'Pending Approval', 'Settled'] } }, ds, 2),
          createElementFromType('table', { name: 'Billing Table', frame: { x: 24, y: 264, width: 1072, height: 280 } }, ds, 3),
        ],
        orientation
      ),
    };
    opsPage.linksTo = [billingPage.id];

    return {
      version: 2,
      metadata: {
        id: uid('proj'),
        name: opts.name?.trim() || `Business System ${projectNumber}`,
        description: opts.description?.trim() || 'Operations management system with inventory tables, billing queues, and team dispatch.',
        category: 'Business Management System',
        targetAudience: 'Operations Directors, Finance & Staff',
        userRoles: ['Operations Manager', 'Finance Lead', 'Staff'],
        objectives: ['Centralize daily records and approval steps', 'Keep forms and tables usable on desktop and tablet'],
        requiredFeatures: ['Operations KPIs', 'Inventory & Client Table', 'Task Dispatch Form', 'Invoice Queue'],
        requiredPages: ['Operations', 'Invoices & Approvals'],
        strategy,
        targetPlatform,
        orientation,
        selectedLayout,
        startingPoint,
        updatedAt: new Date().toISOString(),
      },
      designSystem: ds,
      pages: [opsPage, billingPage],
      activePageId: opsPage.id,
      reusableComponents: createStarterReusableComponents(ds),
      approval: {
        status: 'draft',
        approvedBy: '',
        approvedAt: null,
        notes: '',
        checklist: { planReviewed: false, sitemapVerified: false, responsiveChecked: false, prototypeTested: false },
      },
    };
  }

  if (template === 'dashboard' || template === 'admin_dashboard') {
    const isAdmin = template === 'admin_dashboard';
    const tplKey = isAdmin ? 'admin_dashboard' : 'dashboard';
    const overviewPage: SitemapPage = {
      id: uid('page'),
      name: isAdmin ? 'Admin Console' : 'Overview',
      slug: '/',
      parentId: null,
      order: 0,
      isHome: true,
      showInNav: true,
      description: isAdmin
        ? 'Administration shell with role tables, policy metrics, and approval counters.'
        : 'Main KPI overview, search bar, chart, and operations table.',
      wireframeTemplate: tplKey,
      linksTo: [],
      sitemapPos: { x: 240, y: 60 },
      responsiveSettings: {
        mobile: { stackVertical: true, padding: 16 },
        tablet: { stackVertical: false, padding: 20 },
        desktop: { maxWidth: 1120, padding: 24 },
      },
      elements: buildWireframeTemplateElements(tplKey, ds),
    };
    const reportsPage: SitemapPage = {
      id: uid('page'),
      name: 'Reports',
      slug: '/reports',
      parentId: overviewPage.id,
      order: 1,
      showInNav: true,
      description: 'Detailed performance reports and exportable tables.',
      wireframeTemplate: 'blank',
      linksTo: [overviewPage.id],
      sitemapPos: { x: 240, y: 240 },
      responsiveSettings: {
        mobile: { stackVertical: true, padding: 16 },
        tablet: { stackVertical: false, padding: 20 },
        desktop: { maxWidth: 1120, padding: 24 },
      },
      elements: [
        createElementFromType('header', { name: 'Top App Bar', frame: { x: 24, y: 20, width: 1072, height: 68 } }, ds, 1),
        createElementFromType('chart', { name: 'Performance Chart', frame: { x: 24, y: 108, width: 520, height: 260 } }, ds, 2),
        createElementFromType('table', { name: 'Records Table', frame: { x: 564, y: 108, width: 532, height: 260 } }, ds, 3),
      ],
    };
    overviewPage.linksTo = [reportsPage.id];

    return {
      version: 2,
      metadata: {
        id: uid('proj'),
        name: opts.name?.trim() || `Analytics Dashboard ${projectNumber}`,
        description: opts.description?.trim() || 'Operational dashboard with KPI metrics, analytics charts, and service tables.',
        category: 'SaaS / Analytics Platform',
        targetAudience: 'Operations Teams & Managers',
        userRoles: ['Admin', 'Analyst', 'Viewer'],
        objectives: ['Track real-time KPIs cleanly', 'Keep mobile and desktop layouts clear'],
        requiredFeatures: ['KPI Cards', 'Search Bar', 'Analytics Chart', 'Data Table'],
        requiredPages: ['Overview', 'Reports'],
        strategy,
        targetPlatform,
        orientation,
        selectedLayout,
        startingPoint,
        updatedAt: new Date().toISOString(),
      },
      designSystem: ds,
      pages: [overviewPage, reportsPage].map((pg) => ({
        ...pg,
        responsiveSettings: {
          ...pg.responsiveSettings,
          desktop: { ...pg.responsiveSettings.desktop, maxWidth: desktopMaxWidth },
        },
        elements: adaptElementsForOrientation(pg.elements, orientation),
      })),
      activePageId: overviewPage.id,
      reusableComponents: createStarterReusableComponents(ds),
      approval: {
        status: 'draft',
        approvedBy: '',
        approvedAt: null,
        notes: '',
        checklist: { planReviewed: false, sitemapVerified: false, responsiveChecked: false, prototypeTested: false },
      },
    };
  }

  if (template === 'storefront') {
    const shopPage: SitemapPage = {
      id: uid('page'),
      name: 'Shop',
      slug: '/',
      parentId: null,
      order: 0,
      showInNav: true,
      description: 'Storefront hero and featured product catalog.',
      wireframeTemplate: 'storefront',
      linksTo: [],
      sitemapPos: { x: 240, y: 60 },
      responsiveSettings: {
        mobile: { stackVertical: true, padding: 16 },
        tablet: { stackVertical: false, padding: 24 },
        desktop: { maxWidth: desktopMaxWidth, padding: 32 },
      },
      elements: adaptElementsForOrientation(buildWireframeTemplateElements('storefront', ds), orientation),
    };
    const checkoutPage: SitemapPage = {
      id: uid('page'),
      name: 'Contact & Order',
      slug: '/order',
      parentId: shopPage.id,
      order: 1,
      showInNav: true,
      description: 'Customer inquiry and quick order form.',
      wireframeTemplate: 'blank',
      linksTo: [shopPage.id],
      sitemapPos: { x: 240, y: 240 },
      responsiveSettings: {
        mobile: { stackVertical: true, padding: 16 },
        tablet: { stackVertical: false, padding: 24 },
        desktop: { maxWidth: desktopMaxWidth, padding: 32 },
      },
      elements: adaptElementsForOrientation(
        [
          createElementFromType('navbar', { name: 'Storefront Header', frame: { x: 24, y: 20, width: 1072, height: 64 } }, ds, 1),
          createElementFromType('form', { name: 'Order Request Form', frame: { x: 24, y: 104, width: 540, height: 300 } }, ds, 2),
          createElementFromType('footer', { name: 'Store Footer', frame: { x: 24, y: 428, width: 1072, height: 110 } }, ds, 3),
        ],
        orientation
      ),
    };
    shopPage.linksTo = [checkoutPage.id];

    return {
      version: 2,
      metadata: {
        id: uid('proj'),
        name: opts.name?.trim() || `Storefront App ${projectNumber}`,
        description: opts.description?.trim() || 'Clean product showcase and order request storefront.',
        category: 'E-Commerce Storefront',
        targetAudience: 'Online Shoppers',
        userRoles: ['Customer', 'Store Manager'],
        objectives: ['Showcase featured products clearly', 'Make mobile browsing effortless'],
        requiredFeatures: ['Product Grid', 'Hero Banner', 'Order Form'],
        requiredPages: ['Shop', 'Contact & Order'],
        strategy,
        targetPlatform,
        orientation,
        selectedLayout,
        startingPoint,
        updatedAt: new Date().toISOString(),
      },
      designSystem: ds,
      pages: [shopPage, checkoutPage],
      activePageId: shopPage.id,
      reusableComponents: createStarterReusableComponents(ds),
      approval: {
        status: 'draft',
        approvedBy: '',
        approvedAt: null,
        notes: '',
        checklist: { planReviewed: false, sitemapVerified: false, responsiveChecked: false, prototypeTested: false },
      },
    };
  }

  if (template === 'portfolio') {
    const workPage: SitemapPage = {
      id: uid('page'),
      name: 'Work & Bio',
      slug: '/',
      parentId: null,
      order: 0,
      showInNav: true,
      description: 'Editorial showcase, featured case studies, and client contact.',
      wireframeTemplate: 'saas_landing',
      linksTo: [],
      sitemapPos: { x: 240, y: 60 },
      responsiveSettings: {
        mobile: { stackVertical: true, padding: 16 },
        tablet: { stackVertical: false, padding: 24 },
        desktop: { maxWidth: desktopMaxWidth, padding: 32 },
      },
      elements: adaptElementsForOrientation(
        [
          createElementFromType('navbar', { name: 'Studio Navbar', frame: { x: 24, y: 20, width: 1072, height: 64 } }, ds, 1),
          createElementFromType(
            'hero',
            {
              name: 'Editorial Intro',
              frame: { x: 24, y: 100, width: 1072, height: 230 },
              content: {
                title: 'Selected Digital Architecture & Product Case Studies',
                subtitle: 'Crafting thoughtful web systems, interactive prototypes, and scalable UI foundations.',
                buttonText: 'View Case Studies',
              },
            },
            ds,
            2
          ),
          createElementFromType(
            'grid',
            {
              name: 'Featured Projects',
              frame: { x: 24, y: 348, width: 1072, height: 220 },
              content: { title: 'Featured Work', items: ['01 · Fintech Mobile App', '02 · Cloud Console', '03 · Retail Identity'] },
            },
            ds,
            3
          ),
          createElementFromType('footer', { name: 'Portfolio Footer', frame: { x: 24, y: 586, width: 1072, height: 110 } }, ds, 4),
        ],
        orientation
      ),
    };
    const contactPage: SitemapPage = {
      id: uid('page'),
      name: 'Contact',
      slug: '/contact',
      parentId: workPage.id,
      order: 1,
      showInNav: true,
      description: 'Direct project inquiry form.',
      wireframeTemplate: 'blank',
      linksTo: [workPage.id],
      sitemapPos: { x: 240, y: 240 },
      responsiveSettings: {
        mobile: { stackVertical: true, padding: 16 },
        tablet: { stackVertical: false, padding: 24 },
        desktop: { maxWidth: desktopMaxWidth, padding: 32 },
      },
      elements: adaptElementsForOrientation(
        [
          createElementFromType('navbar', { name: 'Studio Navbar', frame: { x: 24, y: 20, width: 1072, height: 64 } }, ds, 1),
          createElementFromType('form', { name: 'Project Inquiry', frame: { x: 24, y: 104, width: 560, height: 300 } }, ds, 2),
        ],
        orientation
      ),
    };
    workPage.linksTo = [contactPage.id];

    return {
      version: 2,
      metadata: {
        id: uid('proj'),
        name: opts.name?.trim() || `Portfolio Studio ${projectNumber}`,
        description: opts.description?.trim() || 'Editorial portfolio showcasing selected work, case studies, and inquiries.',
        category: 'Editorial / Portfolio',
        targetAudience: 'Clients & Hiring Teams',
        userRoles: ['Visitor', 'Author'],
        objectives: ['Present work clearly', 'Convert visitors via inquiry form'],
        requiredFeatures: ['Case Study Grid', 'Hero Intro', 'Contact Form'],
        requiredPages: ['Work & Bio', 'Contact'],
        strategy,
        targetPlatform,
        orientation,
        selectedLayout,
        startingPoint,
        updatedAt: new Date().toISOString(),
      },
      designSystem: ds,
      pages: [workPage, contactPage],
      activePageId: workPage.id,
      reusableComponents: createStarterReusableComponents(ds),
      approval: {
        status: 'draft',
        approvedBy: '',
        approvedAt: null,
        notes: '',
        checklist: { planReviewed: false, sitemapVerified: false, responsiveChecked: false, prototypeTested: false },
      },
    };
  }

  if (template === 'gis_map_ui') {
    const mapPage: SitemapPage = {
      id: uid('page'),
      name: 'Map View',
      slug: '/',
      parentId: null,
      order: 0,
      isHome: true,
      showInNav: true,
      description: 'Map-first GIS interface mockup with layers rail, parcel viewport, KPI card, and attribute table.',
      wireframeTemplate: 'gis_map_ui',
      linksTo: [],
      sitemapPos: { x: 240, y: 60 },
      responsiveSettings: {
        mobile: { stackVertical: true, padding: 14 },
        tablet: { stackVertical: false, padding: 20 },
        desktop: { maxWidth: desktopMaxWidth, padding: 24 },
      },
      elements: adaptElementsForOrientation(buildWireframeTemplateElements('gis_map_ui', ds), orientation),
    };
    const surveyPage: SitemapPage = {
      id: uid('page'),
      name: 'Field Form',
      slug: '/field-form',
      parentId: mapPage.id,
      order: 1,
      showInNav: true,
      description: 'Mobile-friendly field survey capture screen linked from the map interface.',
      wireframeTemplate: 'blank',
      linksTo: [mapPage.id],
      sitemapPos: { x: 240, y: 240 },
      responsiveSettings: {
        mobile: { stackVertical: true, padding: 14 },
        tablet: { stackVertical: false, padding: 20 },
        desktop: { maxWidth: desktopMaxWidth, padding: 24 },
      },
      elements: adaptElementsForOrientation(
        [
          createElementFromType('header', { name: 'Survey Top Bar', frame: { x: 24, y: 20, width: 1072, height: 64 }, content: { title: 'Field Data Capture', buttonText: 'Back to Map', items: ['Map View', 'Field Form'] } }, ds, 1),
          createElementFromType('form', { name: 'Parcel Capture Form', frame: { x: 24, y: 104, width: 560, height: 320 }, content: { title: 'Record Feature Observation', subtitle: 'Capture inspector contact, parcel ID, and verification status.', buttonText: 'Save Observation', placeholder: 'inspector@geosurvey.org' } }, ds, 2),
          createElementFromType('list', { name: 'Recent Captures', frame: { x: 604, y: 104, width: 492, height: 320 }, content: { title: 'Submitted Field Logs', items: ['Parcel A-14 · Boundary verified', 'Well W-12 · Depth logged (42m)', 'Bridge C-04 · Inspection queued'] } }, ds, 3),
        ],
        orientation
      ),
    };
    mapPage.linksTo = [surveyPage.id];

    return {
      version: 2,
      metadata: {
        id: uid('proj'),
        name: opts.name?.trim() || `GIS Map UI ${projectNumber}`,
        description: opts.description?.trim() || 'Visual UI mockup for a map-based GIS and field survey interface.',
        category: 'GIS & Map Interface UI',
        applicationType: 'standard',
        targetAudience: 'GIS Analysts & Field Surveyors',
        userRoles: ['Field Surveyor', 'Cartographer', 'Viewer'],
        objectives: ['Design a clear map-first workspace layout', 'Prototype map-to-field-form workflows'],
        requiredFeatures: ['Map Viewport Mockup', 'Layer Switcher Rail', 'Attribute Table', 'Field Capture Form'],
        requiredPages: ['Map View', 'Field Form'],
        strategy,
        targetPlatform,
        orientation,
        selectedLayout: opts.selectedLayout || 'Map + Layers + Attributes',
        startingPoint,
        updatedAt: new Date().toISOString(),
      },
      designSystem: ds,
      pages: [mapPage, surveyPage],
      activePageId: mapPage.id,
      reusableComponents: createStarterReusableComponents(ds),
      approval: {
        status: 'draft',
        approvedBy: '',
        approvedAt: null,
        notes: '',
        checklist: { planReviewed: false, sitemapVerified: false, responsiveChecked: false, prototypeTested: false },
      },
    };
  }

  // Custom Applications or Blank canvas starter
  const useStructuredCustom = template === 'custom' && startingPoint !== 'blank';
  const customElements: CanvasElement[] = useStructuredCustom
    ? selectedLayout === 'Single Focus Canvas'
      ? [
          createElementFromType('navbar', { name: 'Top Navigation', frame: { x: 24, y: 20, width: 1072, height: 64 } }, ds, 1),
          createElementFromType('section', { name: 'Main Workspace Section', frame: { x: 24, y: 104, width: 1072, height: 320 } }, ds, 2),
          createElementFromType('footer', { name: 'App Footer', frame: { x: 24, y: 444, width: 1072, height: 104 } }, ds, 3),
        ]
      : [
          createElementFromType('header', { name: 'App Header', frame: { x: 24, y: 20, width: 1072, height: 68 } }, ds, 1),
          createElementFromType('section', { name: 'Primary Section', frame: { x: 24, y: 108, width: 1072, height: 220 } }, ds, 2),
          createElementFromType('grid', { name: 'Content Modules', frame: { x: 24, y: 348, width: 1072, height: 220 } }, ds, 3),
          createElementFromType('footer', { name: 'Site Footer', frame: { x: 24, y: 588, width: 1072, height: 104 } }, ds, 4),
        ]
    : [];

  const homePage: SitemapPage = {
    id: uid('page'),
    name: 'Home',
    slug: '/',
    parentId: null,
    order: 0,
    showInNav: true,
    description: useStructuredCustom
      ? 'Modular custom layout ready for section, container, and component composition.'
      : 'Clean starting page ready for custom components.',
    wireframeTemplate: 'blank',
    linksTo: [],
    sitemapPos: { x: 240, y: 80 },
    responsiveSettings: {
      mobile: { stackVertical: true, padding: 16 },
      tablet: { stackVertical: false, padding: 24 },
      desktop: { maxWidth: desktopMaxWidth, padding: 32 },
    },
    elements: adaptElementsForOrientation(customElements, orientation),
  };

  return {
    version: 2,
    metadata: {
      id: uid('proj'),
      name: opts.name?.trim() || (template === 'custom' ? `Custom Web App ${projectNumber}` : `Blank App ${projectNumber}`),
      description:
        opts.description?.trim() ||
        (useStructuredCustom
          ? 'Flexible custom web application built from modular visual sections.'
          : 'Clean custom web application starting from an empty canvas.'),
      category: template === 'custom' ? 'Custom Web Application' : 'Custom Canvas',
      targetAudience: 'General Web Users',
      userRoles: ['User', 'Admin'],
      objectives: ['Design a clear visual layout before exporting code'],
      requiredFeatures: ['Modular Sections', 'Responsive Pages'],
      requiredPages: ['Home'],
      strategy,
      targetPlatform,
      orientation,
      selectedLayout,
      startingPoint,
      updatedAt: new Date().toISOString(),
    },
    designSystem: ds,
    pages: [homePage],
    activePageId: homePage.id,
    reusableComponents: createStarterReusableComponents(ds),
    approval: {
      status: 'draft',
      approvedBy: '',
      approvedAt: null,
      notes: '',
      checklist: { planReviewed: false, sitemapVerified: false, responsiveChecked: false, prototypeTested: false },
    },
  };
}
