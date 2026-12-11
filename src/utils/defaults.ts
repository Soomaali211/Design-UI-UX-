import {
  BaseDesignSystem,
  CanvasElement,
  CodeProjectConfig,
  DesignSystemConfig,
  ElementType,
  GISProjectConfig,
  ProjectState,
  ReusableComponent,
  SitemapPage,
} from '../types/studio';
import { createStarterGisConfig, gid } from './gisDefaults';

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
  category: 'Structure' | 'Content' | 'Data & Forms' | 'Interactive';
  defaultSize: { width: number; height: number };
}[] = [
  { type: 'header', label: 'Header / App Bar', category: 'Structure', defaultSize: { width: 1080, height: 72 } },
  { type: 'navbar', label: 'Navigation Bar', category: 'Structure', defaultSize: { width: 1080, height: 64 } },
  { type: 'sidebar', label: 'Sidebar Rail', category: 'Structure', defaultSize: { width: 240, height: 480 } },
  { type: 'hero', label: 'Hero Banner', category: 'Structure', defaultSize: { width: 1080, height: 280 } },
  { type: 'section', label: 'Content Section', category: 'Structure', defaultSize: { width: 1080, height: 220 } },
  { type: 'grid', label: 'Multi-Col Grid', category: 'Structure', defaultSize: { width: 1080, height: 240 } },
  { type: 'footer', label: 'Footer', category: 'Structure', defaultSize: { width: 1080, height: 120 } },
  { type: 'card', label: 'Feature / KPI Card', category: 'Content', defaultSize: { width: 340, height: 180 } },
  { type: 'pricing', label: 'Pricing Tiers', category: 'Content', defaultSize: { width: 1080, height: 320 } },
  { type: 'text', label: 'Typography Block', category: 'Content', defaultSize: { width: 420, height: 110 } },
  { type: 'image', label: 'Media Frame', category: 'Content', defaultSize: { width: 420, height: 240 } },
  { type: 'table', label: 'Data Table', category: 'Data & Forms', defaultSize: { width: 700, height: 280 } },
  { type: 'chart', label: 'Analytics Chart', category: 'Data & Forms', defaultSize: { width: 520, height: 260 } },
  { type: 'form', label: 'Input Form', category: 'Data & Forms', defaultSize: { width: 520, height: 300 } },
  { type: 'button', label: 'Action Button', category: 'Interactive', defaultSize: { width: 180, height: 48 } },
  { type: 'search_bar', label: 'Search Bar', category: 'Interactive', defaultSize: { width: 360, height: 52 } },
  { type: 'tabs', label: 'Segmented Tabs', category: 'Interactive', defaultSize: { width: 480, height: 160 } },
  { type: 'dropdown', label: 'Dropdown Select', category: 'Interactive', defaultSize: { width: 260, height: 76 } },
  { type: 'modal_trigger', label: 'Modal Trigger', category: 'Interactive', defaultSize: { width: 240, height: 64 } },
];

export function uid(prefix = 'el'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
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
  const surface = isDark ? '#131C31' : '#FFFFFF';
  const textCol = isDark ? '#F1F5F9' : '#0F172A';
  const borderCol = isDark ? '#24314D' : '#E2E8F0';

  const contentDefaults: Record<ElementType, CanvasElement['content']> = {
    header: { title: 'Northwind Studio', subtitle: 'Workspace', buttonText: 'Get Started', items: ['Home', 'Analytics', 'Pricing', 'Settings'] },
    navbar: { title: 'Northwind', buttonText: 'Sign In', items: ['Overview', 'Catalog', 'Docs', 'Account'] },
    sidebar: { title: 'Navigation', items: ['Overview', 'Analytics', 'Projects', 'Team', 'Settings'] },
    hero: {
      title: 'Design cohesive web products before writing code',
      subtitle: 'Plan sitemaps, compose responsive wireframes, test live interactions, and hand off clean tokens.',
      buttonText: 'Launch Workspace',
    },
    section: {
      title: 'Modular Architecture',
      subtitle: 'Every section inherits unified spacing, color contrast, and typography tokens.',
      body: 'Configure layout flow, responsive visibility, and interactive states directly from the inspector.',
    },
    grid: {
      title: 'Core Capabilities',
      items: ['Design Tokens', 'Live Prototype', 'Responsive Breakpoints'],
    },
    card: {
      title: 'Monthly Active Teams',
      subtitle: '14,820',
      body: '+18.4% growth across enterprise workspaces over the last 30 days.',
      buttonText: 'Inspect Metric',
    },
    pricing: {
      title: 'Transparent Plans',
      subtitle: 'Scale from early prototype to multi-team design systems.',
      items: ['Starter · $0/mo', 'Pro Studio · $29/mo', 'Enterprise · $99/mo'],
      buttonText: 'Select Plan',
    },
    form: {
      title: 'Request Workspace Access',
      subtitle: 'Real-time field validation active in Prototype Mode.',
      buttonText: 'Submit Request',
      placeholder: 'name@company.com',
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
    button: { title: 'Primary Action', buttonText: 'Continue' },
    text: {
      title: 'Editorial Heading',
      body: 'Structured copy designed for crisp legibility across desktop, tablet, and mobile viewports.',
    },
    image: {
      title: 'Product Showcase Frame',
      subtitle: '16:9 Architectural Media',
    },
    search_bar: {
      title: 'Search workspace',
      placeholder: 'Search services, pages, or components...',
    },
    tabs: {
      title: 'View Switcher',
      items: ['Overview', 'Metrics', 'Activity'],
      body: 'Interactive segmented tabs switch live content panels in Prototype Mode.',
    },
    dropdown: {
      title: 'Environment Tier',
      items: ['Production Edge', 'Staging Preview', 'Local Sandbox'],
    },
    modal_trigger: {
      title: 'Quick Action Modal',
      buttonText: 'Open Confirmation Dialog',
      body: 'This dialog validates interactive backdrop blur, focus trapping, and action confirmation.',
    },
    footer: {
      title: 'Northwind Systems',
      subtitle: 'All design tokens synchronized · Built with Forma Studio',
      items: ['Privacy', 'Terms', 'Status', 'Support'],
    },
  };

  const base: CanvasElement = {
    id: uid('el'),
    type,
    name: paletteItem?.label || type,
    zIndex,
    locked: false,
    visible: true,
    frame: {
      x: 40,
      y: 40,
      width: paletteItem?.defaultSize.width ?? 360,
      height: paletteItem?.defaultSize.height ?? 160,
    },
    content: contentDefaults[type],
    layout: {
      display: type === 'grid' || type === 'pricing' ? 'grid' : type === 'header' || type === 'navbar' ? 'flex' : 'block',
      flexDirection: type === 'header' || type === 'navbar' ? 'row' : 'column',
      justifyContent: type === 'header' || type === 'navbar' ? 'space-between' : 'flex-start',
      alignItems: type === 'header' || type === 'navbar' ? 'center' : 'stretch',
      gridCols: type === 'grid' || type === 'pricing' ? 3 : 1,
      gap: 16,
      padding: type === 'header' || type === 'navbar' ? 16 : 24,
      margin: 0,
      positionMode: 'free',
    },
    appearance: {
      background:
        type === 'button' || type === 'modal_trigger'
          ? primary
          : type === 'hero'
          ? isDark
            ? '#17233D'
            : '#F8FAFC'
          : surface,
      gradient: '',
      textColor: type === 'button' || type === 'modal_trigger' ? '#FFFFFF' : textCol,
      borderColor: borderCol,
      borderWidth: type === 'button' ? 0 : 1,
      borderRadius: type === 'button' ? Math.max(radius, 8) : radius,
      shadow: ds?.shadow ?? 'subtle',
      opacity: 1,
      fontSize: type === 'hero' ? 28 : type === 'text' ? 16 : 14,
      fontWeight: type === 'hero' || type === 'header' ? '700' : '500',
      textAlign: 'left',
      objectFit: 'cover',
    },
    advanced: {
      hoverEffect: 'lift',
      activeScale: true,
      focusRing: true,
      hideOnMobile: false,
      hideOnTablet: false,
      hideOnDesktop: false,
      interactionAction: type === 'button' || type === 'hero' ? 'toast' : type === 'modal_trigger' ? 'open_modal' : 'none',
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

export function buildWireframeTemplateElements(templateId: string, ds?: DesignSystemConfig): CanvasElement[] {
  if (templateId === 'blank') {
    return [];
  }

  if (templateId === 'dashboard') {
    return [
      createElementFromType('header', { name: 'Top App Bar', frame: { x: 24, y: 20, width: 1072, height: 68 } }, ds, 1),
      createElementFromType('sidebar', { name: 'Left Nav Rail', frame: { x: 24, y: 104, width: 220, height: 560 } }, ds, 2),
      createElementFromType('search_bar', { name: 'Workspace Search', frame: { x: 264, y: 104, width: 400, height: 52 } }, ds, 3),
      createElementFromType(
        'card',
        {
          name: 'KPI Revenue Card',
          frame: { x: 264, y: 172, width: 260, height: 150 },
          content: { title: 'Monthly Revenue', subtitle: '$84,620', body: '+14.2% vs last month', buttonText: 'Details' },
        },
        ds,
        4
      ),
      createElementFromType(
        'card',
        {
          name: 'KPI Active Users',
          frame: { x: 540, y: 172, width: 260, height: 150 },
          content: { title: 'Active Seats', subtitle: '4,290', body: '96.4% weekly retention', buttonText: 'Users' },
        },
        ds,
        5
      ),
      createElementFromType(
        'card',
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
  const ds: DesignSystemConfig = {
    baseSystem: 'material3',
    visualStyles: ['minimalism'],
    themeMode: 'light',
    fontFamily: 'Plus Jakarta Sans',
    fontScale: 'default',
    primaryColor: '#2563EB',
    secondaryColor: '#475569',
    accentColor: '#0D9488',
    radius: 12,
    shadow: 'subtle',
    spacingUnit: 8,
  };

  const homePage: SitemapPage = {
    id: 'page_home',
    name: 'Home',
    slug: '/',
    parentId: null,
    order: 0,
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

export type StarterProjectTemplate = 'saas_landing' | 'dashboard' | 'storefront' | 'portfolio' | 'gis' | 'blank' | 'code';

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
  gisOptions?: Partial<GISProjectConfig>;
  codeProjectConfig?: CodeProjectConfig;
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

  const isGisTemplate = opts.template === 'gis';
  const startingPoint = opts.startingPoint ?? (opts.template === 'blank' ? 'blank' : 'template');
  const template: StarterProjectTemplate = !isGisTemplate && startingPoint === 'blank' ? 'blank' : opts.template;
  const projectNumber = opts.projectNumber ?? 1;
  const baseSystem = opts.baseSystem ?? (template === 'dashboard' ? 'fluent2' : 'material3');
  const presetDefaults = DESIGN_SYSTEM_PRESETS[baseSystem]?.defaults || {};
  const themeMode = opts.themeMode ?? 'light';
  const targetPlatform = opts.targetPlatform ?? (opts.orientation === 'portrait' ? 'mobile' : 'web');
  const orientation = opts.orientation ?? (targetPlatform === 'mobile' ? 'portrait' : 'landscape');
  const desktopMaxWidth = orientation === 'portrait' ? 480 : 1120;
  const primaryColor =
    opts.primaryColor ??
    (template === 'storefront' || isGisTemplate
      ? '#0F766E'
      : template === 'portfolio'
      ? '#7C3AED'
      : presetDefaults.primaryColor || '#2563EB');

  const ds: DesignSystemConfig = {
    baseSystem,
    visualStyles: themeMode === 'dark' ? ['minimalism', 'dark_ui'] : ['minimalism'],
    themeMode,
    fontFamily: presetDefaults.fontFamily || 'Plus Jakarta Sans',
    fontScale: 'default',
    primaryColor,
    secondaryColor: presetDefaults.secondaryColor || '#475569',
    accentColor: presetDefaults.accentColor || '#0D9488',
    radius: presetDefaults.radius ?? (template === 'dashboard' ? 8 : 12),
    shadow: presetDefaults.shadow ?? 'subtle',
    spacingUnit: presetDefaults.spacingUnit ?? 8,
  };

  const strategy = opts.strategy ?? (targetPlatform === 'mobile' ? 'mobile-first' : 'responsive');
  const selectedLayout =
    opts.selectedLayout ||
    (isGisTemplate
      ? opts.gisOptions?.mapLayout || 'map_first'
      : template === 'dashboard'
      ? 'Sidebar + KPI Grid'
      : template === 'storefront'
      ? 'Storefront Catalog'
      : template === 'portfolio'
      ? 'Editorial Showcase'
      : template === 'blank'
      ? 'Blank Canvas'
      : 'SaaS Multi-Page');

  if (opts.template === 'code' && opts.codeProjectConfig) {
    const cp = opts.codeProjectConfig;
    const analysis = cp.analysis;
    const mainPage: SitemapPage = {
      id: uid('page'),
      name: analysis.routes[0]?.label || 'App Root',
      slug: analysis.routes[0]?.path || '/',
      parentId: null,
      order: 0,
      showInNav: true,
      description: `Imported ${analysis.frameworkLabel} entry view.`,
      wireframeTemplate: 'blank',
      linksTo: [],
      sitemapPos: { x: 240, y: 60 },
      responsiveSettings: {
        mobile: { stackVertical: true, padding: 16 },
        tablet: { stackVertical: false, padding: 24 },
        desktop: { maxWidth: 1440, padding: 24 },
      },
      elements: [],
      comments: [],
    };
    return {
      version: 2,
      metadata: {
        id: uid('proj'),
        name: opts.name?.trim() || analysis.packageName || `Imported Code App ${projectNumber}`,
        description:
          opts.description?.trim() ||
          `${analysis.frameworkLabel} codebase (${analysis.fileCount} files, ${analysis.buildTool}).`,
        category: `Code Import · ${analysis.frameworkLabel}`,
        applicationType: 'code',
        targetAudience: 'Developers & Product Designers',
        userRoles: ['Developer', 'Designer'],
        objectives: [
          'Execute original source code in isolated live runtime',
          'Keep Design Canvas, Code Editor, and Properties Inspector synchronized',
        ],
        requiredFeatures: [analysis.frameworkLabel, analysis.buildTool, ...analysis.cssFrameworks].slice(0, 6),
        requiredPages: analysis.routes.map((r) => r.label || r.path),
        strategy: 'responsive',
        targetPlatform: 'web',
        orientation: 'landscape',
        selectedLayout: 'Live Code Runtime',
        startingPoint: 'template',
        updatedAt: new Date().toISOString(),
      },
      designSystem: ds,
      pages: [mainPage],
      activePageId: mainPage.id,
      reusableComponents: [],
      approval: {
        status: 'draft',
        approvedBy: '',
        approvedAt: null,
        notes: '',
        checklist: { planReviewed: true, sitemapVerified: true, responsiveChecked: false, prototypeTested: false },
      },
      codeProject: cp,
    };
  }

  if (isGisTemplate) {
    const gisConfig = createStarterGisConfig(opts.gisOptions);
    if (startingPoint === 'blank') {
      gisConfig.layers = [
        {
          id: gid('layer'),
          name: 'Field Features',
          description: 'Empty spatial layer ready for drawing or GeoJSON import.',
          geometryType: 'Point',
          visible: true,
          opacity: 1,
          zIndex: 1,
          style: {
            fillColor: primaryColor,
            strokeColor: '#FFFFFF',
            strokeWidth: 2,
            radius: 8,
          },
          features: [],
        },
      ];
    }

    const mapPage: SitemapPage = {
      id: uid('page'),
      name: 'Interactive Map',
      slug: '/',
      parentId: null,
      order: 0,
      showInNav: true,
      description: 'Primary Map-First spatial workspace and feature editing canvas.',
      wireframeTemplate: 'blank',
      linksTo: [],
      sitemapPos: { x: 240, y: 60 },
      responsiveSettings: {
        mobile: { stackVertical: true, padding: 12 },
        tablet: { stackVertical: false, padding: 16 },
        desktop: { maxWidth: 1440, padding: 16 },
      },
      elements: [],
      comments: [],
    };
    const attrPage: SitemapPage = {
      id: uid('page'),
      name: 'Attribute Explorer',
      slug: '/attributes',
      parentId: mapPage.id,
      order: 1,
      showInNav: true,
      description: 'Tabular inspection and geospatial validation screen.',
      wireframeTemplate: 'blank',
      linksTo: [mapPage.id],
      sitemapPos: { x: 240, y: 240 },
      responsiveSettings: {
        mobile: { stackVertical: true, padding: 12 },
        tablet: { stackVertical: false, padding: 16 },
        desktop: { maxWidth: 1440, padding: 16 },
      },
      elements: [],
      comments: [],
    };
    mapPage.linksTo = [attrPage.id];

    const resolvedPlatform =
      gisConfig.gisApplicationType === 'mobile_gis'
        ? 'mobile'
        : gisConfig.gisApplicationType === 'desktop_gis'
        ? 'desktop'
        : gisConfig.gisApplicationType === 'cross_platform_gis'
        ? 'cross-platform'
        : 'web';

    return {
      version: 2,
      metadata: {
        id: uid('proj'),
        name: opts.name?.trim() || `GIS Map App ${projectNumber}`,
        description:
          opts.description?.trim() ||
          'Map-first applications for geospatial data, spatial analysis, land management, field surveys, mapping and location-based services.',
        category: 'GIS & Mapping Application',
        applicationType: 'gis',
        targetAudience: 'GIS Analysts, Surveyors & Field Operations',
        userRoles: ['GIS Analyst', 'Field Surveyor', 'Viewer'],
        objectives: [
          'Provide Map-First spatial visualization and editing',
          'Keep layers, attributes, and coordinates synchronized',
        ],
        requiredFeatures: gisConfig.enabledGISFeatures.map((f) => f.replace(/_/g, ' ')),
        requiredPages: ['Interactive Map', 'Attribute Explorer'],
        strategy: gisConfig.gisApplicationType === 'mobile_gis' ? 'mobile-first' : 'responsive',
        targetPlatform: resolvedPlatform,
        orientation: gisConfig.gisApplicationType === 'mobile_gis' ? 'portrait' : orientation,
        selectedLayout: gisConfig.mapLayout,
        startingPoint,
        updatedAt: new Date().toISOString(),
      },
      designSystem: ds,
      pages: [mapPage, attrPage],
      activePageId: mapPage.id,
      reusableComponents: [],
      approval: {
        status: 'draft',
        approvedBy: '',
        approvedAt: null,
        notes: '',
        checklist: { planReviewed: false, sitemapVerified: false, responsiveChecked: false, prototypeTested: false },
      },
      gis: gisConfig,
    };
  }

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

  if (template === 'dashboard') {
    const overviewPage: SitemapPage = {
      id: uid('page'),
      name: 'Overview',
      slug: '/',
      parentId: null,
      order: 0,
      showInNav: true,
      description: 'Main KPI overview, search bar, chart, and operations table.',
      wireframeTemplate: 'dashboard',
      linksTo: [],
      sitemapPos: { x: 240, y: 60 },
      responsiveSettings: {
        mobile: { stackVertical: true, padding: 16 },
        tablet: { stackVertical: false, padding: 20 },
        desktop: { maxWidth: 1120, padding: 24 },
      },
      elements: buildWireframeTemplateElements('dashboard', ds),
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

  // Blank canvas starter
  const homePage: SitemapPage = {
    id: uid('page'),
    name: 'Home',
    slug: '/',
    parentId: null,
    order: 0,
    showInNav: true,
    description: 'Clean starting page ready for custom components.',
    wireframeTemplate: 'blank',
    linksTo: [],
    sitemapPos: { x: 240, y: 80 },
    responsiveSettings: {
      mobile: { stackVertical: true, padding: 16 },
      tablet: { stackVertical: false, padding: 24 },
      desktop: { maxWidth: desktopMaxWidth, padding: 32 },
    },
    elements: [],
  };

  return {
    version: 2,
    metadata: {
      id: uid('proj'),
      name: opts.name?.trim() || `Blank App ${projectNumber}`,
      description: opts.description?.trim() || 'Clean custom web application starting from an empty canvas.',
      category: 'SaaS / Analytics Platform',
      targetAudience: 'General Web Users',
      userRoles: ['User', 'Admin'],
      objectives: ['Design a simple, focused layout'],
      requiredFeatures: ['Custom Pages'],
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
