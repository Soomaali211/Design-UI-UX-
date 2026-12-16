import React, { useEffect, useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ChevronDown,
  ChevronRight,
  Group,
  Monitor,
  Smartphone,
  Ungroup,
  X,
} from 'lucide-react';
import {
  BaseDesignSystem,
  CanvasElement,
  DesignSystemConfig,
  FontFamilyOption,
  ProjectMetadata,
  ScreenOrientation,
  ShadowLevel,
  SitemapPage,
  VisualStyleId,
} from '../types/studio';
import { DESIGN_SYSTEM_PRESETS } from '../utils/defaults';
import { SOMALI_ERROR_MESSAGES, validatePositiveRange } from '../utils/validationMessages';
import { HelpHint } from './HelpHint';
import { PanelPresentation } from '../utils/workspaceLayout';
import { bindCancelablePointerSession } from '../utils/pointerSession';

interface PropertiesInspectorProps {
  presentation: PanelPresentation;
  selectedElements: CanvasElement[];
  selectionTarget: 'canvas' | 'screen' | 'element';
  activePage: SitemapPage;
  metadata: ProjectMetadata;
  designSystem: DesignSystemConfig;
  pages: SitemapPage[];
  panelWidth: number;
  onResizeWidth: (width: number) => void;
  onClose: () => void;
  onSelectScreen: () => void;
  onSetDesignSystem: (base: BaseDesignSystem) => void;
  onUpdateDesignSystem: (patch: Partial<DesignSystemConfig>) => void;
  onUpdateElements: (ids: string[], updater: (el: CanvasElement) => CanvasElement) => void;
  onUpdatePage: (pageId: string, patch: Partial<SitemapPage>) => void;
  onUpdateMetadata: (patch: Partial<ProjectMetadata>) => void;
  onAlignSelected?: (alignment: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void;
  onGroupSelected?: () => void;
  onUngroupSelected?: () => void;
}

const FONT_FAMILIES: FontFamilyOption[] = [
  'Plus Jakarta Sans',
  'Inter',
  'Roboto',
  'JetBrains Mono',
  'Playfair Display',
  'System UI',
];

const VISUAL_STYLES: { id: VisualStyleId; label: string }[] = [
  { id: 'minimalism', label: 'Minimalism' },
  { id: 'glassmorphism', label: 'Glassmorphism' },
  { id: 'neumorphism', label: 'Neumorphism' },
  { id: 'flat', label: 'Flat Design' },
  { id: 'skeuomorphism', label: 'Skeuomorphism' },
  { id: 'bento', label: 'Bento Grid' },
  { id: 'dark_ui', label: 'Dark UI' },
];

const IMAGE_PRESET_URLS = [
  {
    label: 'Analytics UI',
    url:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1E3A8A"/><stop offset="100%" stop-color="#0D9488"/></linearGradient></defs><rect width="800" height="450" fill="url(#g1)"/><rect x="60" y="70" width="680" height="310" rx="18" fill="rgba(255,255,255,0.14)"/><path d="M110 320 L230 250 L350 280 L480 200 L680 150" fill="none" stroke="#93C5FD" stroke-width="8" stroke-linecap="round"/></svg>`
      ),
  },
  {
    label: 'Editorial Art',
    url:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><defs><linearGradient id="g2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#312E81"/><stop offset="100%" stop-color="#EC4899"/></linearGradient></defs><rect width="800" height="450" fill="url(#g2)"/><circle cx="580" cy="160" r="120" fill="rgba(255,255,255,0.16)"/><rect x="110" y="130" width="350" height="190" rx="20" fill="rgba(15,23,42,0.45)"/></svg>`
      ),
  },
];

interface SectionProps {
  title: string;
  helpId?: Parameters<typeof HelpHint>[0]['helpId'];
  defaultOpen?: boolean;
  children: React.ReactNode;
}

const InspectorSection: React.FC<SectionProps> = ({ title, helpId, defaultOpen = true, children }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-slate-100 pb-3 last:border-b-0">
      <button data-touch-target
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full min-h-[44px] py-2 flex items-center justify-between text-left text-xs font-semibold text-slate-800 hover:text-blue-600 cursor-pointer"
      >
        <span className="inline-flex items-center gap-1">
          <span>{title}</span>
          {helpId && (
            <span onClick={(e) => e.stopPropagation()}>
              <HelpHint helpId={helpId} />
            </span>
          )}
        </span>
        {open ? <ChevronDown className="w-3.5 h-3.5 text-slate-400" /> : <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
      </button>
      {open && <div className="pt-2 space-y-2.5">{children}</div>}
    </div>
  );
};

export const PropertiesInspector: React.FC<PropertiesInspectorProps> = ({
  presentation,
  selectedElements,
  selectionTarget,
  activePage,
  metadata,
  designSystem,
  pages,
  panelWidth,
  onResizeWidth,
  onClose,
  onSelectScreen,
  onSetDesignSystem,
  onUpdateDesignSystem,
  onUpdateElements,
  onUpdatePage,
  onUpdateMetadata,
  onAlignSelected,
  onGroupSelected,
  onUngroupSelected,
}) => {
  const [validationError, setValidationError] = useState<string | null>(null);
  const [draftWidth, setDraftWidth] = useState('');
  const [draftHeight, setDraftHeight] = useState('');
  const [draftPadding, setDraftPadding] = useState('');
  const [draftGap, setDraftGap] = useState('');
  const [draftMargin, setDraftMargin] = useState('');

  const primarySel = selectedElements[0];

  useEffect(() => {
    setValidationError(null);
    if (primarySel) {
      setDraftWidth(String(primarySel.frame.width));
      setDraftHeight(String(primarySel.frame.height));
      setDraftPadding(String(primarySel.layout.padding));
      setDraftGap(String(primarySel.layout.gap));
      setDraftMargin(String(primarySel.layout.margin));
    }
  }, [
    primarySel?.id,
    primarySel?.frame.width,
    primarySel?.frame.height,
    primarySel?.layout.padding,
    primarySel?.layout.gap,
    primarySel?.layout.margin,
  ]);

  const startResizeRight = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const orig = panelWidth;
    const onMove = (ev: PointerEvent) => {
      const next = Math.max(256, Math.min(420, orig - (ev.clientX - startX)));
      onResizeWidth(next);
    };
    bindCancelablePointerSession(window, onMove, () => onResizeWidth(orig));
  };

  const orientation = metadata.orientation || 'landscape';
  const artboardWidth = orientation === 'portrait' ? 480 : 1120;

  const wrapperClass = `bg-white border-l border-slate-200 flex flex-col shrink-0 overflow-hidden ${
    presentation === 'docked'
      ? 'relative h-full shadow-none z-30'
      : presentation === 'overlay'
      ? 'absolute right-0 top-0 bottom-0 h-full shadow-2xl z-50'
      : 'absolute right-0 top-0 bottom-0 h-full shadow-2xl z-50'
  }`;

  const ResizeHandle = (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize properties inspector"
      aria-valuemin={256}
      aria-valuemax={420}
      aria-valuenow={panelWidth}
      tabIndex={0}
      onPointerDown={startResizeRight}
      onKeyDown={(event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        const delta = event.key === 'ArrowLeft' ? 16 : -16;
        onResizeWidth(Math.max(256, Math.min(420, panelWidth + delta)));
      }}
      title="Drag to resize Inspector"
      className="absolute left-0 top-0 bottom-0 w-11 cursor-col-resize touch-none hover:bg-blue-500/10 focus-visible:bg-blue-500/10 transition-colors z-10 flex items-center justify-center"
    >
      <span className="w-1 h-12 rounded-full bg-slate-300" aria-hidden="true" />
    </div>
  );

  // 1. SCREEN INSPECTOR (when user clicks screen header or Screen Inspector trigger)
  if (selectedElements.length === 0 && selectionTarget === 'screen') {
    return (
      <aside
        style={{ width: presentation === 'sheet' ? Math.min(panelWidth, Math.max(280, window.innerWidth * 0.9)) : panelWidth }}
        className={wrapperClass}
      >
        {ResizeHandle}
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-wider text-blue-600">Screen Inspector</div>
            <h3 className="font-display font-bold text-xs text-slate-900 truncate">{activePage.name}</h3>
          </div>
          <button data-touch-target
            type="button"
            onClick={onClose}
            title="Close Inspector"
            className="min-h-[44px] min-w-[44px] p-2 rounded flex items-center justify-center hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-3 text-xs">
          <InspectorSection title="Screen Identity" defaultOpen>
            <label className="block text-[11px] text-slate-600">
              Screen Name
              <input
                type="text"
                value={activePage.name}
                onChange={(e) => onUpdatePage(activePage.id, { name: e.target.value })}
                className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
              />
            </label>
            <label className="block text-[11px] text-slate-600">
              URL Slug
              <input
                type="text"
                value={activePage.slug}
                onChange={(e) => onUpdatePage(activePage.id, { slug: e.target.value })}
                className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md font-mono"
              />
            </label>
            <label className="flex items-center justify-between py-1 cursor-pointer">
              <span className="text-[11px] text-slate-700">Show in Navigation Bar</span>
              <input
                type="checkbox"
                checked={activePage.showInNav}
                onChange={(e) => onUpdatePage(activePage.id, { showInNav: e.target.checked })}
              />
            </label>
          </InspectorSection>

          <InspectorSection title="Dimensions & Orientation" defaultOpen>
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
              <span className="text-[11px] text-slate-600">Artboard Width</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">{artboardWidth}px</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(['landscape', 'portrait'] as ScreenOrientation[]).map((ori) => (
                <button data-touch-target
                  key={ori}
                  type="button"
                  onClick={() => onUpdateMetadata({ orientation: ori })}
                  className={`py-1.5 rounded-md border text-[11px] font-semibold capitalize flex items-center justify-center gap-1 ${
                    orientation === ori ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  {ori === 'portrait' ? <Smartphone className="min-h-[44px] w-3 h-3" /> : <Monitor className="w-3 h-3" />}
                  <span>{ori}</span>
                </button>
              ))}
            </div>
          </InspectorSection>

          <InspectorSection title="Screen Background" defaultOpen>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={
                  activePage.backgroundColor ||
                  (designSystem.themeMode === 'dark' ? '#0B1120' : '#F8FAFC')
                }
                onChange={(e) => onUpdatePage(activePage.id, { backgroundColor: e.target.value.toUpperCase() })}
                className="w-9 h-8 rounded border border-slate-300 cursor-pointer"
              />
              <input
                type="text"
                value={activePage.backgroundColor || 'Theme Default'}
                readOnly
                className="flex-1 px-2.5 py-1.5 border border-slate-200 rounded bg-slate-50 font-mono text-[11px]"
              />
              {activePage.backgroundColor && (
                <button data-touch-target
                  type="button"
                  onClick={() => onUpdatePage(activePage.id, { backgroundColor: undefined })}
                  className="min-h-[44px] px-2 py-1.5 rounded border border-slate-200 text-[11px] hover:bg-slate-50"
                >
                  Reset
                </button>
              )}
            </div>
          </InspectorSection>

          <InspectorSection title="Layout & Responsive Settings" defaultOpen>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[11px] text-slate-600">
                Desktop Padding
                <input
                  type="number"
                  min={0}
                  max={96}
                  value={activePage.responsiveSettings.desktop.padding}
                  onChange={(e) =>
                    onUpdatePage(activePage.id, {
                      responsiveSettings: {
                        ...activePage.responsiveSettings,
                        desktop: {
                          ...activePage.responsiveSettings.desktop,
                          padding: Number(e.target.value) || 0,
                        },
                      },
                    })
                  }
                  className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                />
              </label>
              <label className="text-[11px] text-slate-600">
                Mobile Padding
                <input
                  type="number"
                  min={0}
                  max={64}
                  value={activePage.responsiveSettings.mobile.padding}
                  onChange={(e) =>
                    onUpdatePage(activePage.id, {
                      responsiveSettings: {
                        ...activePage.responsiveSettings,
                        mobile: {
                          ...activePage.responsiveSettings.mobile,
                          padding: Number(e.target.value) || 0,
                        },
                      },
                    })
                  }
                  className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                />
              </label>
            </div>
            <label className="flex items-center justify-between py-1 cursor-pointer">
              <span className="text-[11px] text-slate-700">Stack Vertical on Mobile</span>
              <input
                type="checkbox"
                checked={activePage.responsiveSettings.mobile.stackVertical}
                onChange={(e) =>
                  onUpdatePage(activePage.id, {
                    responsiveSettings: {
                      ...activePage.responsiveSettings,
                      mobile: {
                        ...activePage.responsiveSettings.mobile,
                        stackVertical: e.target.checked,
                      },
                    },
                  })
                }
              />
            </label>
          </InspectorSection>
        </div>
      </aside>
    );
  }

  // 2. CANVAS / DESIGN SYSTEM INSPECTOR (when nothing is selected)
  if (selectedElements.length === 0) {
    return (
      <aside
        style={{ width: presentation === 'sheet' ? Math.min(panelWidth, Math.max(280, window.innerWidth * 0.9)) : panelWidth }}
        className={wrapperClass}
      >
        {ResizeHandle}
        <div className="px-4 py-3 border-b border-slate-200 flex items-start justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="font-display font-bold text-xs text-slate-900">Design System &amp; Canvas</h3>
              <HelpHint helpId="design_system" />
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Select any element or screen to inspect its properties.
            </p>
          </div>
          <button data-touch-target
            type="button"
            onClick={onClose}
            title="Close Inspector"
            className="min-h-[44px] min-w-[44px] p-2 rounded flex items-center justify-center hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-4 text-xs">
          <button data-touch-target
            type="button"
            onClick={onSelectScreen}
            className="min-h-[44px] w-full py-2 px-3 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-50 text-blue-800 text-[11px] font-semibold text-left flex items-center justify-between cursor-pointer"
          >
            <span>Inspect Screen: {activePage.name}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          <label className="block text-xs font-semibold text-slate-800">
            Base Design Language
            <select
              value={designSystem.baseSystem}
              onChange={(e) => onSetDesignSystem(e.target.value as BaseDesignSystem)}
              className="mt-1.5 w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              {Object.entries(DESIGN_SYSTEM_PRESETS).map(([id, meta]) => (
                <option key={id} value={id}>
                  {meta.name} ({meta.vendor})
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1">
              <span>Visual Style Modifiers</span>
              <HelpHint helpId="visual_styles" />
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {VISUAL_STYLES.map((st) => {
                const active = designSystem.visualStyles.includes(st.id);
                return (
                  <button data-touch-target
                    key={st.id}
                    type="button"
                    onClick={() => {
                      const exists = designSystem.visualStyles.includes(st.id);
                      const next = exists
                        ? designSystem.visualStyles.filter((x) => x !== st.id)
                        : [...designSystem.visualStyles, st.id];
                      onUpdateDesignSystem({
                        visualStyles: next.length ? next : ['minimalism'],
                        ...(st.id === 'dark_ui' ? { themeMode: exists ? 'light' : 'dark' } : {}),
                      });
                    }}
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium text-left transition-colors ${
                      active ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="min-h-[44px] grid grid-cols-2 gap-2">
            <button data-touch-target
              type="button"
              onClick={() =>
                onUpdateDesignSystem({
                  themeMode: 'light',
                  visualStyles: designSystem.visualStyles.filter((s) => s !== 'dark_ui'),
                })
              }
              className={`min-h-[44px] py-2 rounded-lg border text-xs font-semibold ${
                designSystem.themeMode === 'light' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 text-slate-700'
              }`}
            >
              Light Mode
            </button>
            <button data-touch-target
              type="button"
              onClick={() => onUpdateDesignSystem({ themeMode: 'dark' })}
              className={`py-1.5 rounded-lg border text-xs font-semibold ${
                designSystem.themeMode === 'dark' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 text-slate-700'
              }`}
            >
              Dark Mode
            </button>
          </div>

          <label className="min-h-[44px] block text-xs font-semibold text-slate-800">
            Font Family
            <select
              value={designSystem.fontFamily}
              onChange={(e) => onUpdateDesignSystem({ fontFamily: e.target.value as FontFamilyOption })}
              className="mt-1.5 w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              {FONT_FAMILIES.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-3 gap-2">
            <label className="text-[11px] font-medium text-slate-700">
              Primary
              <input
                type="color"
                value={designSystem.primaryColor}
                onChange={(e) => onUpdateDesignSystem({ primaryColor: e.target.value.toUpperCase() })}
                className="mt-1 w-full h-8 rounded border border-slate-300 cursor-pointer"
              />
            </label>
            <label className="text-[11px] font-medium text-slate-700">
              Secondary
              <input
                type="color"
                value={designSystem.secondaryColor}
                onChange={(e) => onUpdateDesignSystem({ secondaryColor: e.target.value.toUpperCase() })}
                className="mt-1 w-full h-8 rounded border border-slate-300 cursor-pointer"
              />
            </label>
            <label className="text-[11px] font-medium text-slate-700">
              Accent
              <input
                type="color"
                value={designSystem.accentColor}
                onChange={(e) => onUpdateDesignSystem({ accentColor: e.target.value.toUpperCase() })}
                className="mt-1 w-full h-8 rounded border border-slate-300 cursor-pointer"
              />
            </label>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-800">
              <span className="inline-flex items-center gap-1">
                <span>Global Radius</span>
                <HelpHint helpId="design_tokens" />
              </span>
              <span className="font-mono tabular-nums">{designSystem.radius}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={24}
              value={designSystem.radius}
              onChange={(e) => onUpdateDesignSystem({ radius: Number(e.target.value) })}
              className="w-full"
            />
          </div>

          <label className="block text-xs font-semibold text-slate-800">
            <span className="inline-flex items-center gap-1">
              <span>Global Shadow Elevation</span>
              <HelpHint helpId="shadow_elevation" />
            </span>
            <select
              value={designSystem.shadow}
              onChange={(e) => onUpdateDesignSystem({ shadow: e.target.value as ShadowLevel })}
              className="mt-1.5 w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="none">None</option>
              <option value="subtle">Subtle</option>
              <option value="medium">Medium</option>
              <option value="elevated">Elevated</option>
              <option value="brutalist">Hard Brutalist</option>
            </select>
          </label>
        </div>
      </aside>
    );
  }

  // 3. MULTI-SELECTION INSPECTOR (shared properties)
  const el = selectedElements[0];
  const targetIds = selectedElements.map((s) => s.id);
  const update = (fn: (item: CanvasElement) => CanvasElement) => onUpdateElements(targetIds, fn);

  if (selectedElements.length > 1) {
    return (
      <aside
        style={{ width: presentation === 'sheet' ? Math.min(panelWidth, Math.max(280, window.innerWidth * 0.9)) : panelWidth }}
        className={wrapperClass}
      >
        {ResizeHandle}
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-wider text-blue-600">Multi-Selection</div>
            <h3 className="font-display font-bold text-xs text-slate-900 tabular-nums">
              {selectedElements.length} Elements Selected
            </h3>
          </div>
          <button data-touch-target
            type="button"
            onClick={onClose}
            title="Close Inspector"
            className="min-h-[44px] min-w-[44px] p-2 rounded flex items-center justify-center hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-3 text-xs">
          {onAlignSelected && (
            <InspectorSection title="Align & Group" defaultOpen>
              <div className="grid grid-cols-6 gap-1">
                {(
                  [
                    { a: 'left', icon: AlignStartVertical },
                    { a: 'center', icon: AlignCenterVertical },
                    { a: 'right', icon: AlignEndVertical },
                    { a: 'top', icon: AlignStartHorizontal },
                    { a: 'middle', icon: AlignCenterHorizontal },
                    { a: 'bottom', icon: AlignEndHorizontal },
                  ] as const
                ).map((btn) => {
                  const Icon = btn.icon;
                  return (
                    <button data-touch-target
                      key={btn.a}
                      type="button"
                      onClick={() => onAlignSelected(btn.a)}
                      className="min-h-[44px] min-w-[44px] p-1.5 rounded border border-slate-200 hover:bg-slate-50 flex items-center justify-center"
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                {onGroupSelected && (
                  <button data-touch-target
                    type="button"
                    onClick={onGroupSelected}
                    className="min-h-[44px] py-1.5 rounded border border-slate-200 hover:bg-slate-50 font-medium flex items-center justify-center gap-1"
                  >
                    <Group className="w-3.5 h-3.5" />
                    <span>Group</span>
                  </button>
                )}
                {onUngroupSelected && (
                  <button data-touch-target
                    type="button"
                    onClick={onUngroupSelected}
                    className="min-h-[44px] py-1.5 rounded border border-slate-200 hover:bg-slate-50 font-medium flex items-center justify-center gap-1"
                  >
                    <Ungroup className="w-3.5 h-3.5" />
                    <span>Ungroup</span>
                  </button>
                )}
              </div>
            </InspectorSection>
          )}

          <InspectorSection title="Shared Fill & Text Color" defaultOpen>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[11px] text-slate-600">
                Background
                <input
                  type="color"
                  value={el.appearance.background.startsWith('#') ? el.appearance.background : '#FFFFFF'}
                  onChange={(e) =>
                    update((item) => ({
                      ...item,
                      appearance: { ...item.appearance, background: e.target.value.toUpperCase() },
                    }))
                  }
                  className="mt-1 w-full h-8 rounded border border-slate-300 cursor-pointer"
                />
              </label>
              <label className="text-[11px] text-slate-600">
                Text Color
                <input
                  type="color"
                  value={el.appearance.textColor.startsWith('#') ? el.appearance.textColor : '#0F172A'}
                  onChange={(e) =>
                    update((item) => ({
                      ...item,
                      appearance: { ...item.appearance, textColor: e.target.value.toUpperCase() },
                    }))
                  }
                  className="mt-1 w-full h-8 rounded border border-slate-300 cursor-pointer"
                />
              </label>
            </div>
          </InspectorSection>

          <InspectorSection title="Shared Spacing, Radius & Shadow" defaultOpen>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[11px] text-slate-600">
                Padding (px)
                <input
                  type="number"
                  min={0}
                  max={64}
                  value={el.layout.padding}
                  onChange={(e) =>
                    update((item) => ({ ...item, layout: { ...item.layout, padding: Number(e.target.value) || 0 } }))
                  }
                  className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                />
              </label>
              <label className="text-[11px] text-slate-600">
                Radius (px)
                <input
                  type="number"
                  min={0}
                  max={48}
                  value={el.appearance.borderRadius}
                  onChange={(e) =>
                    update((item) => ({
                      ...item,
                      appearance: { ...item.appearance, borderRadius: Number(e.target.value) || 0 },
                    }))
                  }
                  className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                />
              </label>
            </div>
            <label className="block text-[11px] text-slate-600">
              Shadow
              <select
                value={el.appearance.shadow}
                onChange={(e) =>
                  update((item) => ({ ...item, appearance: { ...item.appearance, shadow: e.target.value as ShadowLevel } }))
                }
                className="mt-1 w-full px-2 py-1.5 border border-slate-300 rounded bg-white"
              >
                <option value="none">None</option>
                <option value="subtle">Subtle</option>
                <option value="medium">Medium</option>
                <option value="elevated">Elevated</option>
                <option value="brutalist">Hard Brutalist</option>
              </select>
            </label>
            <label className="block text-[11px] text-slate-600">
              Opacity ({Math.round(el.appearance.opacity * 100)}%)
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={el.appearance.opacity}
                onChange={(e) =>
                  update((item) => ({ ...item, appearance: { ...item.appearance, opacity: Number(e.target.value) } }))
                }
                className="mt-1 w-full"
              />
            </label>
          </InspectorSection>
        </div>
      </aside>
    );
  }

  // 4. SINGLE ELEMENT CONTEXTUAL INSPECTOR (Text, Button, Image, Container)
  const isTextEl = el.type === 'text' || el.type === 'hero' || el.type === 'section';
  const isButtonEl = el.type === 'button' || el.type === 'modal_trigger';
  const isImageEl = el.type === 'image';
  const isContainerEl = !isTextEl && !isButtonEl && !isImageEl;

  const elementKindLabel = isImageEl
    ? 'Image'
    : isButtonEl
    ? 'Button'
    : el.type === 'text'
    ? 'Text'
    : 'Container';

  return (
    <aside
        style={{ width: presentation === 'sheet' ? Math.min(panelWidth, Math.max(280, window.innerWidth * 0.9)) : panelWidth }}
        className={wrapperClass}
      >
      {ResizeHandle}
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <div className="text-[10px] font-mono uppercase tracking-wider text-blue-600">
            {elementKindLabel} · {el.type}
          </div>
          <h3 className="font-display font-bold text-xs text-slate-900 truncate">{el.name}</h3>
        </div>
        <button data-touch-target
          type="button"
          onClick={onClose}
          title="Close Inspector"
          className="min-h-[44px] min-w-[44px] p-2 rounded flex items-center justify-center hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-3 text-xs">
        {validationError && (
          <div role="alert" className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-900 text-[11px]">
            <strong className="block font-semibold">Validation Error</strong>
            <span>{validationError}</span>
          </div>
        )}

        {/* Content Copy */}
        <InspectorSection title="Content & Labels" defaultOpen>
          <label className="block text-[11px] text-slate-600">
            Title
            <input
              type="text"
              value={el.content.title}
              onChange={(e) => update((item) => ({ ...item, content: { ...item.content, title: e.target.value } }))}
              className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
            />
          </label>
          {el.content.subtitle !== undefined && (
            <label className="block text-[11px] text-slate-600">
              Subtitle / Value
              <input
                type="text"
                value={el.content.subtitle}
                onChange={(e) => update((item) => ({ ...item, content: { ...item.content, subtitle: e.target.value } }))}
                className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
              />
            </label>
          )}
          {el.content.buttonText !== undefined && (
            <label className="block text-[11px] text-slate-600">
              Button Text
              <input
                type="text"
                value={el.content.buttonText}
                onChange={(e) => update((item) => ({ ...item, content: { ...item.content, buttonText: e.target.value } }))}
                className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
              />
            </label>
          )}
          {el.content.body !== undefined && (
            <label className="block text-[11px] text-slate-600">
              Body Copy
              <textarea
                rows={2}
                value={el.content.body}
                onChange={(e) => update((item) => ({ ...item, content: { ...item.content, body: e.target.value } }))}
                className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
              />
            </label>
          )}
        </InspectorSection>

        {/* Image-Specific Controls */}
        {isImageEl && (
          <InspectorSection title="Image Source & Fit" helpId="image_fit" defaultOpen>
            <label className="block text-[11px] text-slate-600">
              Image Source URL
              <input
                type="url"
                value={el.content.imageUrl || ''}
                onChange={(e) => update((item) => ({ ...item, content: { ...item.content, imageUrl: e.target.value } }))}
                placeholder="https://... or select preset below"
                className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
              />
            </label>
            <div className="flex flex-wrap gap-1.5">
              {IMAGE_PRESET_URLS.map((preset) => (
                <button data-touch-target
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    update((item) => ({ ...item, content: { ...item.content, imageUrl: preset.url } }))
                  }
                  className="min-h-[44px] px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[10px] font-semibold"
                >
                  {preset.label}
                </button>
              ))}
              {el.content.imageUrl && (
                <button data-touch-target
                  type="button"
                  onClick={() => update((item) => ({ ...item, content: { ...item.content, imageUrl: '' } }))}
                  className="min-h-[44px] px-2 py-1 rounded border border-slate-200 text-[10px] text-slate-500 hover:text-red-600"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[11px] text-slate-600">
                Fit Mode
                <select
                  value={el.appearance.objectFit}
                  onChange={(e) =>
                    update((item) => ({
                      ...item,
                      appearance: { ...item.appearance, objectFit: e.target.value as 'cover' | 'contain' | 'fill' },
                    }))
                  }
                  className="mt-1 w-full px-2 py-1 border border-slate-300 rounded bg-white"
                >
                  <option value="cover">Cover</option>
                  <option value="contain">Contain</option>
                  <option value="fill">Fill</option>
                </select>
              </label>
              <label className="text-[11px] text-slate-600">
                Position
                <select
                  value={el.appearance.objectPosition || 'center'}
                  onChange={(e) =>
                    update((item) => ({
                      ...item,
                      appearance: {
                        ...item.appearance,
                        objectPosition: e.target.value as 'center' | 'top' | 'bottom' | 'left' | 'right',
                      },
                    }))
                  }
                  className="mt-1 w-full px-2 py-1 border border-slate-300 rounded bg-white"
                >
                  <option value="center">Center</option>
                  <option value="top">Top</option>
                  <option value="bottom">Bottom</option>
                  <option value="left">Left</option>
                  <option value="right">Right</option>
                </select>
              </label>
            </div>
          </InspectorSection>
        )}

        {/* Typography Controls */}
        {(isTextEl || isButtonEl || isContainerEl) && (
          <InspectorSection title="Typography" helpId="typography_scale" defaultOpen={isTextEl || isButtonEl}>
            <label className="block text-[11px] text-slate-600">
              Font Family
              <select
                value={el.appearance.fontFamilyOverride || designSystem.fontFamily}
                onChange={(e) =>
                  update((item) => ({
                    ...item,
                    appearance: { ...item.appearance, fontFamilyOverride: e.target.value as FontFamilyOption },
                  }))
                }
                className="mt-1 w-full px-2 py-1 border border-slate-300 rounded bg-white"
              >
                {FONT_FAMILIES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[11px] text-slate-600">
                Font Size (px)
                <input
                  type="number"
                  min={10}
                  max={64}
                  value={el.appearance.fontSize}
                  onChange={(e) =>
                    update((item) => ({ ...item, appearance: { ...item.appearance, fontSize: Number(e.target.value) || 14 } }))
                  }
                  className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                />
              </label>
              <label className="text-[11px] text-slate-600">
                Font Weight
                <select
                  value={el.appearance.fontWeight}
                  onChange={(e) =>
                    update((item) => ({
                      ...item,
                      appearance: { ...item.appearance, fontWeight: e.target.value as CanvasElement['appearance']['fontWeight'] },
                    }))
                  }
                  className="mt-1 w-full px-2 py-1 border border-slate-300 rounded bg-white"
                >
                  <option value="400">Regular 400</option>
                  <option value="500">Medium 500</option>
                  <option value="600">SemiBold 600</option>
                  <option value="700">Bold 700</option>
                </select>
              </label>
              <label className="text-[11px] text-slate-600">
                Line Height
                <input
                  type="number"
                  step={0.1}
                  min={1}
                  max={2.4}
                  value={el.appearance.lineHeight ?? 1.45}
                  onChange={(e) =>
                    update((item) => ({ ...item, appearance: { ...item.appearance, lineHeight: Number(e.target.value) || 1.45 } }))
                  }
                  className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                />
              </label>
              <label className="text-[11px] text-slate-600">
                Letter Spacing (em)
                <input
                  type="number"
                  step={0.01}
                  min={-0.05}
                  max={0.3}
                  value={el.appearance.letterSpacing ?? 0}
                  onChange={(e) =>
                    update((item) => ({ ...item, appearance: { ...item.appearance, letterSpacing: Number(e.target.value) || 0 } }))
                  }
                  className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                />
              </label>
            </div>
            <div className="space-y-1">
              <span className="text-[11px] text-slate-600 block">Text Alignment</span>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                {(['left', 'center', 'right'] as const).map((align) => (
                  <button data-touch-target
                    key={align}
                    type="button"
                    onClick={() => update((item) => ({ ...item, appearance: { ...item.appearance, textAlign: align } }))}
                    className={`py-1 rounded text-[11px] font-medium capitalize ${
                      el.appearance.textAlign === align ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {align}
                  </button>
                ))}
              </div>
            </div>
          </InspectorSection>
        )}

        {/* Dimensions & Container Layout */}
        <InspectorSection title="Dimensions, Padding & Layout" helpId="flexbox" defaultOpen={isContainerEl || isButtonEl || isImageEl}>
          <div className="min-h-[44px] grid grid-cols-2 gap-2">
            <label className="text-[11px] text-slate-600">
              Width (px)
              <input
                type="number"
                min={40}
                max={1120}
                value={draftWidth}
                onChange={(e) => {
                  const raw = e.target.value;
                  setDraftWidth(raw);
                  const check = validatePositiveRange(raw, 40, 1120);
                  if (!check.valid) {
                    setValidationError(SOMALI_ERROR_MESSAGES.invalidWidth(raw).message);
                    return;
                  }
                  setValidationError(null);
                  update((item) => ({ ...item, frame: { ...item.frame, width: check.num } }));
                }}
                onBlur={() => {
                  if (!validatePositiveRange(draftWidth, 40, 1120).valid) setDraftWidth(String(el.frame.width));
                }}
                className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
              />
            </label>
            <label className="text-[11px] text-slate-600">
              Height (px)
              <input
                type="number"
                min={32}
                max={1200}
                value={draftHeight}
                onChange={(e) => {
                  const raw = e.target.value;
                  setDraftHeight(raw);
                  const check = validatePositiveRange(raw, 32, 1200);
                  if (!check.valid) {
                    setValidationError(SOMALI_ERROR_MESSAGES.invalidHeight().message);
                    return;
                  }
                  setValidationError(null);
                  update((item) => ({ ...item, frame: { ...item.frame, height: check.num } }));
                }}
                onBlur={() => {
                  if (!validatePositiveRange(draftHeight, 32, 1200).valid) setDraftHeight(String(el.frame.height));
                }}
                className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="text-[11px] text-slate-600">
              Padding
              <input
                type="number"
                min={0}
                max={64}
                value={draftPadding}
                onChange={(e) => {
                  const raw = e.target.value;
                  setDraftPadding(raw);
                  const check = validatePositiveRange(raw, 0, 64);
                  if (!check.valid) {
                    setValidationError(SOMALI_ERROR_MESSAGES.invalidSpacing('Padding').message);
                    return;
                  }
                  setValidationError(null);
                  update((item) => ({ ...item, layout: { ...item.layout, padding: check.num } }));
                }}
                className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
              />
            </label>
            <label className="text-[11px] text-slate-600">
              Gap
              <input
                type="number"
                min={0}
                max={64}
                value={draftGap}
                onChange={(e) => {
                  const raw = e.target.value;
                  setDraftGap(raw);
                  const check = validatePositiveRange(raw, 0, 64);
                  if (!check.valid) {
                    setValidationError(SOMALI_ERROR_MESSAGES.invalidSpacing('Gap').message);
                    return;
                  }
                  setValidationError(null);
                  update((item) => ({ ...item, layout: { ...item.layout, gap: check.num } }));
                }}
                className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
              />
            </label>
            <label className="text-[11px] text-slate-600">
              Margin
              <input
                type="number"
                min={0}
                max={64}
                value={draftMargin}
                onChange={(e) => {
                  const raw = e.target.value;
                  setDraftMargin(raw);
                  const check = validatePositiveRange(raw, 0, 64);
                  if (!check.valid) {
                    setValidationError(SOMALI_ERROR_MESSAGES.invalidSpacing('Margin').message);
                    return;
                  }
                  setValidationError(null);
                  update((item) => ({ ...item, layout: { ...item.layout, margin: check.num } }));
                }}
                className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
              />
            </label>
          </div>

          {isContainerEl && (
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[11px] text-slate-600">
                Display Mode
                <select
                  value={el.layout.display}
                  onChange={(e) =>
                    update((item) => ({
                      ...item,
                      layout: { ...item.layout, display: e.target.value as 'block' | 'flex' | 'grid' },
                    }))
                  }
                  className="mt-1 w-full px-2 py-1 border border-slate-300 rounded bg-white"
                >
                  <option value="block">Block</option>
                  <option value="flex">Flexbox</option>
                  <option value="grid">Grid</option>
                </select>
              </label>
              <label className="text-[11px] text-slate-600">
                {el.layout.display === 'grid' ? 'Grid Columns' : 'Flex Direction'}
                {el.layout.display === 'grid' ? (
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={el.layout.gridCols}
                    onChange={(e) =>
                      update((item) => ({
                        ...item,
                        layout: { ...item.layout, gridCols: Math.max(1, Math.min(6, Number(e.target.value) || 1)) },
                      }))
                    }
                    className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
                  />
                ) : (
                  <select
                    value={el.layout.flexDirection}
                    onChange={(e) =>
                      update((item) => ({
                        ...item,
                        layout: { ...item.layout, flexDirection: e.target.value as 'row' | 'column' },
                      }))
                    }
                    className="mt-1 w-full px-2 py-1 border border-slate-300 rounded bg-white"
                  >
                    <option value="row">Row</option>
                    <option value="column">Column</option>
                  </select>
                )}
              </label>
            </div>
          )}
        </InspectorSection>

        {/* Background, Border, Radius, Shadow & Opacity */}
        <InspectorSection title="Appearance, Border & Radius" helpId="border_radius" defaultOpen>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] text-slate-600">
              Background
              <input
                type="color"
                value={el.appearance.background.startsWith('#') ? el.appearance.background : '#FFFFFF'}
                onChange={(e) =>
                  update((item) => ({
                    ...item,
                    appearance: { ...item.appearance, background: e.target.value.toUpperCase() },
                  }))
                }
                className="mt-1 w-full h-8 rounded border border-slate-300 cursor-pointer"
              />
            </label>
            <label className="text-[11px] text-slate-600">
              Text Color
              <input
                type="color"
                value={el.appearance.textColor.startsWith('#') ? el.appearance.textColor : '#0F172A'}
                onChange={(e) =>
                  update((item) => ({
                    ...item,
                    appearance: { ...item.appearance, textColor: e.target.value.toUpperCase() },
                  }))
                }
                className="mt-1 w-full h-8 rounded border border-slate-300 cursor-pointer"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="text-[11px] text-slate-600">
              Border
              <input
                type="color"
                value={el.appearance.borderColor.startsWith('#') ? el.appearance.borderColor : '#E2E8F0'}
                onChange={(e) =>
                  update((item) => ({
                    ...item,
                    appearance: { ...item.appearance, borderColor: e.target.value.toUpperCase() },
                  }))
                }
                className="mt-1 w-full h-7 rounded border border-slate-300 cursor-pointer"
              />
            </label>
            <label className="text-[11px] text-slate-600">
              Width (px)
              <input
                type="number"
                min={0}
                max={8}
                value={el.appearance.borderWidth}
                onChange={(e) =>
                  update((item) => ({
                    ...item,
                    appearance: { ...item.appearance, borderWidth: Number(e.target.value) || 0 },
                  }))
                }
                className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
              />
            </label>
            <label className="text-[11px] text-slate-600">
              Radius (px)
              <input
                type="number"
                min={0}
                max={48}
                value={el.appearance.borderRadius}
                onChange={(e) =>
                  update((item) => ({
                    ...item,
                    appearance: { ...item.appearance, borderRadius: Number(e.target.value) || 0 },
                  }))
                }
                className="mt-1 w-full px-2 py-1 border border-slate-300 rounded font-mono tabular-nums"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] text-slate-600">
              Shadow
              <select
                value={el.appearance.shadow}
                onChange={(e) =>
                  update((item) => ({
                    ...item,
                    appearance: { ...item.appearance, shadow: e.target.value as ShadowLevel },
                  }))
                }
                className="mt-1 w-full px-2 py-1 border border-slate-300 rounded bg-white"
              >
                <option value="none">None</option>
                <option value="subtle">Subtle</option>
                <option value="medium">Medium</option>
                <option value="elevated">Elevated</option>
                <option value="brutalist">Hard Brutalist</option>
              </select>
            </label>
            <label className="text-[11px] text-slate-600">
              Opacity ({Math.round(el.appearance.opacity * 100)}%)
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={el.appearance.opacity}
                onChange={(e) =>
                  update((item) => ({ ...item, appearance: { ...item.appearance, opacity: Number(e.target.value) } }))
                }
                className="mt-2 w-full"
              />
            </label>
          </div>
        </InspectorSection>

        {/* Interaction States & Prototype */}
        <InspectorSection title="Interaction & Prototype" helpId="prototype_interaction" defaultOpen={isButtonEl}>
          <label className="block text-[11px] text-slate-600">
            Hover Effect
            <select
              value={el.advanced.hoverEffect}
              onChange={(e) =>
                update((item) => ({
                  ...item,
                  advanced: { ...item.advanced, hoverEffect: e.target.value as CanvasElement['advanced']['hoverEffect'] },
                }))
              }
              className="mt-1 w-full px-2 py-1.5 border border-slate-300 rounded bg-white"
            >
              <option value="none">None</option>
              <option value="lift">Lift (translateY)</option>
              <option value="glow">Primary Glow</option>
              <option value="tint">Border Highlight</option>
            </select>
          </label>

          <label className="block text-[11px] text-slate-600">
            On Click Action
            <select
              value={el.advanced.interactionAction}
              onChange={(e) =>
                update((item) => ({
                  ...item,
                  advanced: {
                    ...item.advanced,
                    interactionAction: e.target.value as CanvasElement['advanced']['interactionAction'],
                  },
                }))
              }
              className="mt-1 w-full px-2 py-1.5 border border-slate-300 rounded bg-white"
            >
              <option value="none">Do Nothing</option>
              <option value="navigate">Go to Another Screen</option>
              <option value="open_modal">Open Popup Modal</option>
              <option value="toast">Show Feedback Toast</option>
            </select>
          </label>

          {el.advanced.interactionAction === 'navigate' && (
            <select
              value={el.advanced.targetPageId || ''}
              onChange={(e) =>
                update((item) => ({ ...item, advanced: { ...item.advanced, targetPageId: e.target.value } }))
              }
              className="w-full px-2 py-1.5 border border-slate-300 rounded bg-white"
            >
              <option value="">Choose destination screen...</option>
              {pages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}

          {el.advanced.interactionAction === 'toast' && (
            <input
              type="text"
              value={el.advanced.toastMessage || ''}
              onChange={(e) =>
                update((item) => ({ ...item, advanced: { ...item.advanced, toastMessage: e.target.value } }))
              }
              placeholder="Toast message..."
              className="w-full px-2 py-1.5 border border-slate-300 rounded"
            />
          )}

          <div className="space-y-1 pt-1">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-[11px]">Show on Desktop</span>
              <input
                type="checkbox"
                checked={!el.advanced.hideOnDesktop}
                onChange={(e) =>
                  update((item) => ({ ...item, advanced: { ...item.advanced, hideOnDesktop: !e.target.checked } }))
                }
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-[11px]">Show on Mobile</span>
              <input
                type="checkbox"
                checked={!el.advanced.hideOnMobile}
                onChange={(e) =>
                  update((item) => ({ ...item, advanced: { ...item.advanced, hideOnMobile: !e.target.checked } }))
                }
              />
            </label>
          </div>
        </InspectorSection>
      </div>
    </aside>
  );
};
