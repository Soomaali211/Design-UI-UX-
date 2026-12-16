import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  ChevronDown,
  ChevronRight,
  Component,
  Copy,
  Download,
  Eye,
  EyeOff,
  Group,
  Lock,
  RefreshCw,
  Trash2,
  Ungroup,
  Unlink,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import {
  CanvasElement,
  DesignColorTokenKey,
  DesignSystemConfig,
  FontFamilyOption,
  InteractionActionType,
  ProjectState,
  ScreenTransitionType,
  ShadowLevel,
  SitemapPage,
  TextPresetId,
  WorkspaceState,
} from '../types/studio';
import { TEXT_PRESETS } from '../utils/layoutRules';
import { bindCancelablePointerSession } from '../utils/pointerSession';
import { triggerFileDownload } from '../utils/projectStorage';
import { CURATED_MEDIA_ASSETS } from '../utils/studioAssets';
import { PanelPresentation } from '../utils/workspaceLayout';
import { ColorTokenField } from './ColorTokenField';

export interface PropertiesInspectorProps {
  project: ProjectState;
  activePage: SitemapPage;
  selectedElements: CanvasElement[];
  workspace: WorkspaceState;
  presentation: PanelPresentation;
  viewportWidth?: number;
  onUpdateWorkspace: (patch: Partial<WorkspaceState>) => void;
  onUpdateElements: (ids: string[], updater: (el: CanvasElement) => CanvasElement) => void;
  onUpdatePage: (pageId: string, patch: Partial<SitemapPage>) => void;
  onSetHomePage: (pageId: string) => void;
  onUpdateMetadata: (patch: Partial<ProjectState['metadata']>) => void;
  onUpdateDesignSystem: (patch: Partial<DesignSystemConfig>) => void;
  onAlignSelected: (alignment: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void;
  onDistributeSelected: (axis: 'horizontal' | 'vertical') => void;
  onGroupSelected: () => void;
  onUngroupSelected: () => void;
  onSaveReusable: (elementId: string, name: string, category: string) => void;
  onUpdateReusableMaster: (elementId: string) => void;
  onDetachReusable: (elementId: string) => void;
  onToggleSavedColor: (hex: string) => void;
  onRecordRecentColor: (hex: string) => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onCopyToPage: (targetPageId: string) => void;
  onClose?: () => void;
}

const FONT_OPTIONS: FontFamilyOption[] = [
  'Plus Jakarta Sans',
  'Inter',
  'Roboto',
  'JetBrains Mono',
  'Playfair Display',
  'System UI',
];

const INTERACTION_OPTIONS: { value: InteractionActionType; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'navigate', label: 'Navigate to Screen' },
  { value: 'open_modal', label: 'Open Modal Dialog' },
  { value: 'toggle_visibility', label: 'Toggle Element Visibility' },
  { value: 'toast', label: 'Show Toast Notification' },
  { value: 'submit_form', label: 'Submit Form' },
  { value: 'external_url', label: 'External URL (Note)' },
];

const TRANSITION_OPTIONS: { value: ScreenTransitionType; label: string }[] = [
  { value: 'none', label: 'Instant' },
  { value: 'fade', label: 'Fade' },
  { value: 'slide_left', label: 'Slide Left' },
  { value: 'slide_up', label: 'Slide Up' },
];

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeCssVal(str: string): string {
  return escapeXml(String(str || '').replace(/[;{}<>]/g, '').trim());
}

function exportElementFile(el: CanvasElement, format: 'svg' | 'json' | 'html', scale: number) {
  const safeName = (el.name || el.type).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'element';
  if (format === 'json') {
    const blob = new Blob([JSON.stringify(el, null, 2)], { type: 'application/json' });
    triggerFileDownload(blob, `${safeName}.json`);
    return;
  }
  if (format === 'html') {
    const html = `<div id="el-${escapeXml(el.id)}" style="width:${Number(el.frame.width) || 0}px;min-height:${Number(el.frame.height) || 0}px;background:${sanitizeCssVal(el.appearance.background)};color:${sanitizeCssVal(el.appearance.textColor)};border:${Number(el.appearance.borderWidth) || 0}px solid ${sanitizeCssVal(el.appearance.borderColor)};border-radius:${Number(el.appearance.borderRadius) || 0}px;padding:${Number(el.layout.padding) || 0}px;font-family:system-ui,sans-serif;font-size:${Number(el.appearance.fontSize) || 14}px;">\n  <strong>${escapeXml(el.content.title || el.name)}</strong>${el.content.subtitle ? `\n  <p>${escapeXml(el.content.subtitle)}</p>` : ''}\n</div>\n`;
    const blob = new Blob([html], { type: 'text/html' });
    triggerFileDownload(blob, `${safeName}.html`);
    return;
  }
  const w = Math.max(24, el.frame.width);
  const h = Math.max(24, el.frame.height);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}">\n  <rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="${el.appearance.borderRadius}" fill="${escapeXml(el.appearance.background)}" stroke="${escapeXml(el.appearance.borderColor)}" stroke-width="${el.appearance.borderWidth}" opacity="${el.appearance.opacity}"/>\n  <text x="${Math.max(12, el.layout.padding)}" y="${Math.min(h - 10, Math.max(24, el.layout.padding + el.appearance.fontSize))}" fill="${escapeXml(el.appearance.textColor)}" font-family="system-ui,sans-serif" font-size="${el.appearance.fontSize}" font-weight="${el.appearance.fontWeight}">${escapeXml(el.content.buttonText || el.content.title || el.name)}</text>\n</svg>\n`;
  const blob = new Blob([svg], { type: 'image/svg+xml' });
  triggerFileDownload(blob, `${safeName}@${scale}x.svg`);
}

function addOverride(el: CanvasElement, propKey?: string): string[] | undefined {
  if (!el.sourceComponentId || !propKey) return el.overriddenProps;
  const set = new Set(el.overriddenProps || []);
  set.add(propKey);
  return Array.from(set);
}

const Section: React.FC<{
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}> = ({ title, defaultOpen = true, children }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-slate-200">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full min-h-[38px] px-3 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-600 hover:bg-slate-50 cursor-pointer"
      >
        <span>{title}</span>
        {open ? <ChevronDown className="w-3.5 h-3.5 text-slate-400" /> : <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
      </button>
      {open && <div className="px-3 pb-3 space-y-2.5">{children}</div>}
    </div>
  );
};

export const PropertiesInspector: React.FC<PropertiesInspectorProps> = ({
  project,
  activePage,
  selectedElements,
  workspace,
  presentation,
  viewportWidth = 1280,
  onUpdateWorkspace,
  onUpdateElements,
  onUpdatePage,
  onSetHomePage,
  onUpdateMetadata,
  onUpdateDesignSystem,
  onAlignSelected,
  onDistributeSelected,
  onGroupSelected,
  onUngroupSelected,
  onSaveReusable,
  onUpdateReusableMaster,
  onDetachReusable,
  onToggleSavedColor,
  onRecordRecentColor,
  onDuplicateSelected,
  onDeleteSelected,
  onCopyToPage,
  onClose,
}) => {
  const [inspectorTab, setInspectorTab] = useState<'design' | 'prototype'>('design');
  const [copyTargetPageId, setCopyTargetPageId] = useState<string>('');
  const [exportFormat, setExportFormat] = useState<'svg' | 'json' | 'html'>('svg');
  const [exportScale, setExportScale] = useState<1 | 2 | 3>(2);
  const resizeCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!workspace.rightOpen) {
      resizeCleanupRef.current?.();
      resizeCleanupRef.current = null;
    }
  }, [workspace.rightOpen]);

  useEffect(
    () => () => {
      resizeCleanupRef.current?.();
      resizeCleanupRef.current = null;
    },
    []
  );

  if (!workspace.rightOpen) return null;

  const isSheet = presentation === 'sheet';
  const isOverlay = presentation === 'overlay';
  const closePanel = () => {
    if (onClose) onClose();
    else onUpdateWorkspace({ rightOpen: false });
  };

  const primary = selectedElements[0] || null;
  const selectedIds = selectedElements.map((e) => e.id);
  const showElementInspector = Boolean(primary && workspace.selectionTarget === 'element');
  const validCopyTarget = project.pages.some(
    (p) => p.id === copyTargetPageId && p.id !== activePage.id
  )
    ? copyTargetPageId
    : '';

  const patchSelected = (updater: (el: CanvasElement) => CanvasElement) => {
    if (selectedIds.length === 0) return;
    onUpdateElements(selectedIds, updater);
  };

  const patchAppearance = (
    patch: Partial<CanvasElement['appearance']>,
    overrideKeys?: string[]
  ) => {
    patchSelected((el) => {
      let overridden = el.overriddenProps;
      if (overrideKeys && el.sourceComponentId) {
        const set = new Set(overridden || []);
        overrideKeys.forEach((k) => set.add(`appearance.${k}`));
        overridden = Array.from(set);
      }
      return { ...el, overriddenProps: overridden, appearance: { ...el.appearance, ...patch } };
    });
  };

  const patchContent = (patch: Partial<CanvasElement['content']>, overrideKey?: string) => {
    patchSelected((el) => ({
      ...el,
      overriddenProps: addOverride(el, overrideKey ? `content.${overrideKey}` : undefined),
      content: { ...el.content, ...patch },
    }));
  };

  const patchLayout = (patch: Partial<CanvasElement['layout']>, overrideKey?: string) => {
    patchSelected((el) => ({
      ...el,
      overriddenProps: addOverride(el, overrideKey ? `layout.${overrideKey}` : undefined),
      layout: { ...el.layout, ...patch },
    }));
  };

  const patchAdvanced = (patch: Partial<CanvasElement['advanced']>, overrideKey?: string) => {
    patchSelected((el) => ({
      ...el,
      overriddenProps: addOverride(el, overrideKey ? `advanced.${overrideKey}` : undefined),
      advanced: { ...el.advanced, ...patch },
    }));
  };

  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = workspace.rightWidth;
    const maxW = Math.min(420, Math.max(260, viewportWidth - 120));
    resizeCleanupRef.current?.();
    resizeCleanupRef.current = bindCancelablePointerSession(
      window,
      (ev) => {
        const next = Math.max(260, Math.min(maxW, Math.round(startW - (ev.clientX - startX))));
        onUpdateWorkspace({ rightWidth: next });
      },
      () => onUpdateWorkspace({ rightWidth: startW })
    );
  };

  const applyColorToken = (
    field: 'background' | 'textColor' | 'borderColor',
    tokenField: 'backgroundToken' | 'textColorToken' | 'borderColorToken',
    hex: string,
    tokenKey?: DesignColorTokenKey
  ) => {
    patchAppearance(
      { [field]: hex, [tokenField]: tokenKey } as Partial<CanvasElement['appearance']>,
      [field, tokenField]
    );
  };

  const panelBody = (
    <div
      className={
        isSheet
          ? 'bg-white text-slate-900 rounded-t-2xl border-t border-slate-300 shadow-2xl flex flex-col max-h-[76dvh] w-full safe-bottom-pad'
          : isOverlay
          ? 'bg-white text-slate-900 border-l border-slate-200 shadow-2xl flex flex-col h-full relative'
          : 'bg-white text-slate-900 border-l border-slate-200 flex flex-col h-full shrink-0 relative'
      }
      style={!isSheet ? { width: Math.min(workspace.rightWidth, viewportWidth - 48) } : undefined}
    >
      {/* Non-overlapping left resize strip (desktop only) */}
      {!isSheet && (
        <div
          onPointerDown={startResize}
          className="absolute top-0 bottom-0 -left-1 w-2 cursor-col-resize hover:bg-blue-500/30 transition-colors z-10"
          title="Drag to resize inspector"
        />
      )}

      {isSheet && (
        <div className="pt-2 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-300" />
        </div>
      )}

      {/* Header */}
      <div className="min-h-[44px] px-3 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
        {showElementInspector ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setInspectorTab('design')}
              className={`h-8 px-2.5 rounded-md text-xs font-semibold cursor-pointer ${
                inspectorTab === 'design' ? 'bg-slate-100 text-slate-950' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Design
            </button>
            <button
              type="button"
              onClick={() => setInspectorTab('prototype')}
              className={`h-8 px-2.5 rounded-md text-xs font-semibold cursor-pointer ${
                inspectorTab === 'prototype' ? 'bg-slate-100 text-slate-950' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Prototype
            </button>
          </div>
        ) : (
          <span className="text-xs font-bold text-slate-900">Screen &amp; Canvas</span>
        )}
        <button
          data-touch-target
          type="button"
          onClick={closePanel}
          aria-label="Close inspector"
          className="h-8 w-8 rounded-md hover:bg-slate-100 text-slate-500 flex items-center justify-center shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 min-h-0 overflow-y-auto studio-scroll text-xs">
        {!showElementInspector ? (
          <div>
            <Section title="Active Screen">
              <label className="block space-y-1">
                <span className="text-[11px] text-slate-600">Screen Name</span>
                <input
                  type="text"
                  value={activePage.name}
                  onChange={(e) => onUpdatePage(activePage.id, { name: e.target.value })}
                  className="w-full h-8 px-2.5 rounded border border-slate-300 bg-white text-xs font-medium"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-slate-600">Route Slug</span>
                <input
                  type="text"
                  value={activePage.slug}
                  onChange={(e) => onUpdatePage(activePage.id, { slug: e.target.value })}
                  className="w-full h-8 px-2.5 rounded border border-slate-300 bg-white text-xs font-mono"
                />
              </label>
              <ColorTokenField
                label="Artboard Background"
                value={
                  activePage.backgroundColor ||
                  project.designSystem.backgroundColor ||
                  (project.designSystem.themeMode === 'dark' ? '#0B1120' : '#F8FAFC')
                }
                designSystem={project.designSystem}
                onChangeColor={(hex) => onUpdatePage(activePage.id, { backgroundColor: hex })}
                onToggleSavedColor={onToggleSavedColor}
                onRecordRecentColor={onRecordRecentColor}
              />
              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activePage.showInNav}
                    onChange={(e) => onUpdatePage(activePage.id, { showInNav: e.target.checked })}
                    className="accent-blue-600 w-3.5 h-3.5"
                  />
                  <span>Show in Navbar</span>
                </label>
                {!activePage.isHome && (
                  <button
                    type="button"
                    onClick={() => onSetHomePage(activePage.id)}
                    className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                  >
                    Set as Home
                  </button>
                )}
              </div>
            </Section>

            <Section title="Artboard & Grid">
              <div className="grid grid-cols-2 gap-1.5">
                {(['portrait', 'landscape'] as const).map((ori) => (
                  <button
                    key={ori}
                    type="button"
                    onClick={() => onUpdateMetadata({ orientation: ori })}
                    className={`h-8 rounded-md text-xs font-semibold capitalize cursor-pointer ${
                      (project.metadata.orientation || 'landscape') === ori
                        ? 'bg-slate-900 text-white'
                        : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {ori} ({ori === 'portrait' ? '480px' : '1120px'})
                  </button>
                ))}
              </div>
              <div className="space-y-1.5 pt-1 text-[11px] text-slate-700">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={workspace.showGrid}
                    onChange={(e) => onUpdateWorkspace({ showGrid: e.target.checked })}
                    className="accent-blue-600"
                  />
                  <span>Show canvas grid</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={workspace.snapToGrid}
                    onChange={(e) => onUpdateWorkspace({ snapToGrid: e.target.checked })}
                    className="accent-blue-600"
                  />
                  <span>Snap to 8px grid</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={workspace.showGuides}
                    onChange={(e) => onUpdateWorkspace({ showGuides: e.target.checked })}
                    className="accent-blue-600"
                  />
                  <span>Smart alignment guides</span>
                </label>
              </div>
            </Section>

            <Section title="Global Brand Colors" defaultOpen={false}>
              <ColorTokenField
                label="Primary"
                value={project.designSystem.primaryColor}
                designSystem={project.designSystem}
                onChangeColor={(hex) => onUpdateDesignSystem({ primaryColor: hex })}
                onToggleSavedColor={onToggleSavedColor}
                onRecordRecentColor={onRecordRecentColor}
              />
              <ColorTokenField
                label="Accent"
                value={project.designSystem.accentColor}
                designSystem={project.designSystem}
                onChangeColor={(hex) => onUpdateDesignSystem({ accentColor: hex })}
                onToggleSavedColor={onToggleSavedColor}
                onRecordRecentColor={onRecordRecentColor}
              />
            </Section>
          </div>
        ) : (
          <div>
            {/* Element Identity Bar */}
            <div className="p-3 border-b border-slate-200 bg-slate-50/70 space-y-2">
              <div className="flex items-center gap-1.5">
                {selectedElements.length === 1 ? (
                  <input
                    type="text"
                    aria-label="Layer name"
                    value={primary!.name}
                    onChange={(e) => patchSelected((el) => ({ ...el, name: e.target.value }))}
                    className="flex-1 min-w-0 h-8 px-2 rounded border border-slate-300 bg-white text-xs font-semibold text-slate-900"
                  />
                ) : (
                  <div className="flex-1 text-xs font-bold text-slate-900 tabular-nums">
                    {selectedElements.length} layers selected
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => patchSelected((el) => ({ ...el, visible: !el.visible }))}
                  title={primary!.visible ? 'Hide' : 'Show'}
                  aria-label={primary!.visible ? 'Hide selected layers' : 'Show selected layers'}
                  className="h-8 w-8 rounded border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
                >
                  {primary!.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => patchSelected((el) => ({ ...el, locked: !el.locked }))}
                  title={primary!.locked ? 'Unlock' : 'Lock'}
                  aria-label={primary!.locked ? 'Unlock selected layers' : 'Lock selected layers'}
                  className="h-8 w-8 rounded border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
                >
                  {primary!.locked ? <Lock className="w-3.5 h-3.5 text-amber-600" /> : <Unlock className="w-3.5 h-3.5" />}
                </button>
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                <span>Type: {primary!.type}</span>
                <button
                  type="button"
                  onClick={() => onUpdateWorkspace({ selectionTarget: 'screen' })}
                  className="text-blue-600 hover:underline font-sans font-semibold cursor-pointer"
                >
                  Screen Settings
                </button>
              </div>
            </div>

            {inspectorTab === 'design' ? (
              <>
                {/* Align & Distribute */}
                <div className="px-3 py-2 border-b border-slate-200 space-y-1.5">
                  <div className="grid grid-cols-6 gap-1">
                    {(
                      [
                        { id: 'left', icon: AlignStartVertical, title: 'Align Left' },
                        { id: 'center', icon: AlignCenterVertical, title: 'Align Center' },
                        { id: 'right', icon: AlignEndVertical, title: 'Align Right' },
                        { id: 'top', icon: AlignStartHorizontal, title: 'Align Top' },
                        { id: 'middle', icon: AlignCenterHorizontal, title: 'Align Middle' },
                        { id: 'bottom', icon: AlignEndHorizontal, title: 'Align Bottom' },
                      ] as const
                    ).map((a) => {
                      const Icon = a.icon;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => onAlignSelected(a.id)}
                          title={a.title}
                          aria-label={a.title}
                          className="h-8 rounded hover:bg-slate-100 border border-transparent hover:border-slate-200 flex items-center justify-center text-slate-700 cursor-pointer"
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </button>
                      );
                    })}
                  </div>
                  {(selectedElements.length >= 2 || selectedElements.some((e) => e.groupId)) && (
                    <div className="flex items-center gap-1 pt-0.5">
                      {selectedElements.length >= 3 && (
                        <>
                          <button
                            type="button"
                            onClick={() => onDistributeSelected('horizontal')}
                            className="flex-1 h-7 px-2 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <AlignHorizontalSpaceAround className="w-3 h-3" /> Dist H
                          </button>
                          <button
                            type="button"
                            onClick={() => onDistributeSelected('vertical')}
                            className="flex-1 h-7 px-2 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <AlignVerticalSpaceAround className="w-3 h-3" /> Dist V
                          </button>
                        </>
                      )}
                      {selectedElements.length >= 2 && (
                        <button
                          type="button"
                          onClick={onGroupSelected}
                          className="flex-1 h-7 px-2 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Group className="w-3 h-3" /> Group
                        </button>
                      )}
                      {selectedElements.some((e) => e.groupId) && (
                        <button
                          type="button"
                          onClick={onUngroupSelected}
                          className="flex-1 h-7 px-2 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Ungroup className="w-3 h-3" /> Ungroup
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Reusable Component Bar */}
                {selectedElements.length === 1 && (
                  <div className="px-3 py-2 border-b border-slate-200">
                    {primary!.sourceComponentId ? (
                      <div className="p-2 rounded-lg bg-purple-50 border border-purple-200 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-purple-900">
                          <Component className="w-3.5 h-3.5 text-purple-600" />
                          <span>Linked Component Instance</span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => onUpdateReusableMaster(primary!.id)}
                            className="h-7 px-2 rounded bg-purple-600 hover:bg-purple-700 text-white text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" /> Push Master
                          </button>
                          <button
                            type="button"
                            onClick={() => onDetachReusable(primary!.id)}
                            className="h-7 px-2 rounded border border-purple-300 bg-white hover:bg-purple-100 text-purple-800 text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Unlink className="w-3 h-3" /> Detach
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSaveReusable(primary!.id, primary!.name, 'Custom')}
                        className="w-full h-8 px-2.5 rounded-lg border border-slate-200 hover:border-purple-400 hover:bg-purple-50/40 text-[11px] font-semibold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Component className="w-3.5 h-3.5 text-purple-600" />
                        <span>Create Reusable Component</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Position & Size */}
                <Section title="Position & Size">
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { key: 'x', label: 'X', val: primary!.frame.x },
                        { key: 'y', label: 'Y', val: primary!.frame.y },
                        { key: 'width', label: 'W', val: primary!.frame.width },
                        { key: 'height', label: 'H', val: primary!.frame.height },
                      ] as const
                    ).map((dim) => (
                      <label key={dim.key} className="flex items-center gap-1.5 px-2 h-8 rounded border border-slate-200 bg-slate-50 focus-within:bg-white focus-within:border-blue-500">
                        <span className="text-[10px] font-mono font-bold text-slate-400 w-3">{dim.label}</span>
                        <input
                          type="number"
                          value={Math.round(dim.val)}
                          onChange={(e) => {
                            const num = Number(e.target.value);
                            if (!Number.isFinite(num)) return;
                            const clamped =
                              dim.key === 'width'
                                ? Math.max(24, num)
                                : dim.key === 'height'
                                ? Math.max(12, num)
                                : num;
                            patchSelected((el) => ({ ...el, frame: { ...el.frame, [dim.key]: Math.round(clamped) } }));
                          }}
                          className="w-full bg-transparent text-xs font-mono tabular-nums focus:outline-none"
                        />
                      </label>
                    ))}
                  </div>
                </Section>

                {/* Appearance & Fill */}
                <Section title="Fill, Stroke & Effects">
                  <ColorTokenField
                    label="Background Fill"
                    value={primary!.appearance.background}
                    tokenKey={primary!.appearance.backgroundToken}
                    designSystem={project.designSystem}
                    onChangeColor={(hex, tok) => applyColorToken('background', 'backgroundToken', hex, tok)}
                    onToggleSavedColor={onToggleSavedColor}
                    onRecordRecentColor={onRecordRecentColor}
                  />
                  <ColorTokenField
                    label="Text Color"
                    value={primary!.appearance.textColor}
                    tokenKey={primary!.appearance.textColorToken}
                    designSystem={project.designSystem}
                    onChangeColor={(hex, tok) => applyColorToken('textColor', 'textColorToken', hex, tok)}
                    onToggleSavedColor={onToggleSavedColor}
                    onRecordRecentColor={onRecordRecentColor}
                  />
                  <ColorTokenField
                    label="Border Color"
                    value={primary!.appearance.borderColor}
                    tokenKey={primary!.appearance.borderColorToken}
                    designSystem={project.designSystem}
                    onChangeColor={(hex, tok) => applyColorToken('borderColor', 'borderColorToken', hex, tok)}
                    onToggleSavedColor={onToggleSavedColor}
                    onRecordRecentColor={onRecordRecentColor}
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Border px</span>
                      <input
                        type="number"
                        min={0}
                        max={12}
                        value={primary!.appearance.borderWidth}
                        onChange={(e) => patchAppearance({ borderWidth: Math.max(0, Number(e.target.value) || 0) }, ['borderWidth'])}
                        className="w-full h-8 px-2 rounded border border-slate-200 text-xs font-mono tabular-nums"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Radius px</span>
                      <input
                        type="number"
                        min={0}
                        max={999}
                        value={primary!.appearance.borderRadius}
                        onChange={(e) => patchAppearance({ borderRadius: Math.max(0, Number(e.target.value) || 0) }, ['borderRadius'])}
                        className="w-full h-8 px-2 rounded border border-slate-200 text-xs font-mono tabular-nums"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Opacity %</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={Math.round(primary!.appearance.opacity * 100)}
                        onChange={(e) =>
                          patchAppearance(
                            { opacity: Math.max(0, Math.min(1, (Number(e.target.value) || 0) / 100)) },
                            ['opacity']
                          )
                        }
                        className="w-full h-8 px-2 rounded border border-slate-200 text-xs font-mono tabular-nums"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Shadow</span>
                      <select
                        value={primary!.appearance.shadow}
                        onChange={(e) => patchAppearance({ shadow: e.target.value as ShadowLevel }, ['shadow'])}
                        className="w-full h-8 px-1.5 rounded border border-slate-200 bg-white text-xs"
                      >
                        <option value="none">None</option>
                        <option value="subtle">Subtle</option>
                        <option value="medium">Medium</option>
                        <option value="elevated">Elevated</option>
                        <option value="brutalist">Brutalist</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Gradient CSS</span>
                      <input
                        type="text"
                        value={primary!.appearance.gradient || ''}
                        onChange={(e) => patchAppearance({ gradient: e.target.value }, ['gradient'])}
                        placeholder="linear-gradient(...)"
                        className="w-full h-8 px-2 rounded border border-slate-200 text-[11px] font-mono"
                      />
                    </label>
                  </div>
                </Section>

                {/* Content */}
                <Section title="Content">
                  <label className="block space-y-1">
                    <span className="text-[10px] text-slate-500">Title / Label</span>
                    <input
                      type="text"
                      value={primary!.content.title || ''}
                      onChange={(e) => patchContent({ title: e.target.value }, 'title')}
                      className="w-full h-8 px-2 rounded border border-slate-200 text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[10px] text-slate-500">Subtitle / Metric Value</span>
                    <input
                      type="text"
                      value={primary!.content.subtitle || ''}
                      onChange={(e) => patchContent({ subtitle: e.target.value }, 'subtitle')}
                      className="w-full h-8 px-2 rounded border border-slate-200 text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[10px] text-slate-500">Body Copy</span>
                    <textarea
                      rows={2}
                      value={primary!.content.body || ''}
                      onChange={(e) => patchContent({ body: e.target.value }, 'body')}
                      className="w-full p-2 rounded border border-slate-200 text-xs"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Button Text</span>
                      <input
                        type="text"
                        value={primary!.content.buttonText || ''}
                        onChange={(e) => patchContent({ buttonText: e.target.value }, 'buttonText')}
                        className="w-full h-8 px-2 rounded border border-slate-200 text-xs"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Placeholder</span>
                      <input
                        type="text"
                        value={primary!.content.placeholder || ''}
                        onChange={(e) => patchContent({ placeholder: e.target.value }, 'placeholder')}
                        className="w-full h-8 px-2 rounded border border-slate-200 text-xs"
                      />
                    </label>
                  </div>

                  {Array.isArray(primary!.content.items) && (
                    <label className="block space-y-1">
                      <span className="text-[10px] text-slate-500">Items (one per line)</span>
                      <textarea
                        rows={3}
                        value={primary!.content.items.join('\n')}
                        onChange={(e) =>
                          patchContent(
                            { items: e.target.value.split('\n').filter((line) => line.length > 0) },
                            'items'
                          )
                        }
                        className="w-full p-2 rounded border border-slate-200 text-[11px] font-mono"
                      />
                    </label>
                  )}

                  {(primary!.type === 'image' || primary!.type === 'avatar') && (
                    <div className="space-y-2 pt-1">
                      <label className="block space-y-1">
                        <span className="text-[10px] text-slate-500">Built-in Offline Media</span>
                        <select
                          value={CURATED_MEDIA_ASSETS.some((a) => a.url === primary!.content.imageUrl) ? primary!.content.imageUrl : ''}
                          onChange={(e) => {
                            if (e.target.value) patchContent({ imageUrl: e.target.value }, 'imageUrl');
                          }}
                          className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                        >
                          <option value="">Choose preset visual...</option>
                          {CURATED_MEDIA_ASSETS.map((a) => (
                            <option key={a.id} value={a.url}>{a.title}</option>
                          ))}
                        </select>
                      </label>
                      <div className="flex items-center gap-2">
                        <label className="flex-1 h-8 px-2.5 rounded border border-dashed border-slate-300 hover:border-blue-500 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer">
                          <Upload className="w-3 h-3 text-blue-600" />
                          <span>Upload Image</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              if (!f || !f.type.startsWith('image/') || f.size > 5 * 1024 * 1024) return;
                              const reader = new FileReader();
                              reader.onload = () => patchContent({ imageUrl: String(reader.result || '') }, 'imageUrl');
                              reader.readAsDataURL(f);
                            }}
                          />
                        </label>
                        <select
                          value={primary!.appearance.objectFit}
                          onChange={(e) => patchAppearance({ objectFit: e.target.value as 'cover' | 'contain' | 'fill' }, ['objectFit'])}
                          className="h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                        >
                          <option value="cover">Cover</option>
                          <option value="contain">Contain</option>
                          <option value="fill">Fill</option>
                        </select>
                      </div>
                    </div>
                  )}
                </Section>

                {/* Typography */}
                <Section title="Typography" defaultOpen={false}>
                  <label className="block space-y-1">
                    <span className="text-[10px] text-slate-500">Text Preset</span>
                    <select
                      value={primary!.appearance.textPreset || ''}
                      onChange={(e) => {
                        const presetId = e.target.value as TextPresetId;
                        const preset = TEXT_PRESETS[presetId];
                        if (!preset) return;
                        patchAppearance(
                          {
                            textPreset: presetId,
                            fontSize: preset.fontSize,
                            fontWeight: preset.fontWeight,
                            lineHeight: preset.lineHeight,
                          },
                          ['textPreset', 'fontSize', 'fontWeight', 'lineHeight']
                        );
                      }}
                      className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                    >
                      <option value="">Custom</option>
                      {(Object.keys(TEXT_PRESETS) as TextPresetId[]).map((k) => (
                        <option key={k} value={k}>
                          {TEXT_PRESETS[k].label} ({TEXT_PRESETS[k].fontSize}px)
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[10px] text-slate-500">Font Family Override</span>
                    <select
                      value={primary!.appearance.fontFamilyOverride || ''}
                      onChange={(e) =>
                        patchAppearance(
                          { fontFamilyOverride: (e.target.value || undefined) as FontFamilyOption | undefined },
                          ['fontFamilyOverride']
                        )
                      }
                      className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                    >
                      <option value="">Inherit ({project.designSystem.fontFamily})</option>
                      {FONT_OPTIONS.map((f) => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Size</span>
                      <input
                        type="number"
                        min={8}
                        max={96}
                        value={primary!.appearance.fontSize}
                        onChange={(e) => patchAppearance({ fontSize: Math.max(8, Number(e.target.value) || 12) }, ['fontSize'])}
                        className="w-full h-8 px-2 rounded border border-slate-200 text-xs font-mono tabular-nums"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Weight</span>
                      <select
                        value={primary!.appearance.fontWeight}
                        onChange={(e) => patchAppearance({ fontWeight: e.target.value as '400' | '500' | '600' | '700' }, ['fontWeight'])}
                        className="w-full h-8 px-1 rounded border border-slate-200 bg-white text-xs"
                      >
                        <option value="400">Regular</option>
                        <option value="500">Medium</option>
                        <option value="600">Semibold</option>
                        <option value="700">Bold</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Align</span>
                      <select
                        value={primary!.appearance.textAlign}
                        onChange={(e) => patchAppearance({ textAlign: e.target.value as 'left' | 'center' | 'right' }, ['textAlign'])}
                        className="w-full h-8 px-1 rounded border border-slate-200 bg-white text-xs"
                      >
                        <option value="left">Left</option>
                        <option value="center">Center</option>
                        <option value="right">Right</option>
                      </select>
                    </label>
                  </div>
                </Section>

                {/* Layout */}
                <Section title="Layout & Spacing" defaultOpen={false}>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Position Mode</span>
                      <select
                        value={primary!.layout.positionMode}
                        onChange={(e) => patchLayout({ positionMode: e.target.value as 'free' | 'flow' }, 'positionMode')}
                        className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                      >
                        <option value="free">Free (Absolute)</option>
                        <option value="flow">Auto Layout (Flow)</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Display</span>
                      <select
                        value={primary!.layout.display}
                        onChange={(e) => patchLayout({ display: e.target.value as 'block' | 'flex' | 'grid' }, 'display')}
                        className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                      >
                        <option value="flex">Flex</option>
                        <option value="grid">Grid</option>
                        <option value="block">Block</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Direction</span>
                      <select
                        value={primary!.layout.flexDirection}
                        onChange={(e) => patchLayout({ flexDirection: e.target.value as 'row' | 'column' }, 'flexDirection')}
                        className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                      >
                        <option value="column">Vertical</option>
                        <option value="row">Horizontal</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Grid Cols</span>
                      <input
                        type="number"
                        min={1}
                        max={6}
                        value={primary!.layout.gridCols}
                        onChange={(e) => patchLayout({ gridCols: Math.max(1, Math.min(6, Number(e.target.value) || 1)) }, 'gridCols')}
                        className="w-full h-8 px-2 rounded border border-slate-200 text-xs font-mono tabular-nums"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Padding px</span>
                      <input
                        type="number"
                        min={0}
                        max={96}
                        value={primary!.layout.padding}
                        onChange={(e) => patchLayout({ padding: Math.max(0, Number(e.target.value) || 0) }, 'padding')}
                        className="w-full h-8 px-2 rounded border border-slate-200 text-xs font-mono tabular-nums"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Gap px</span>
                      <input
                        type="number"
                        min={0}
                        max={96}
                        value={primary!.layout.gap}
                        onChange={(e) => patchLayout({ gap: Math.max(0, Number(e.target.value) || 0) }, 'gap')}
                        className="w-full h-8 px-2 rounded border border-slate-200 text-xs font-mono tabular-nums"
                      />
                    </label>
                  </div>
                </Section>

                {/* Constraints & Responsive */}
                <Section title="Constraints & Visibility" defaultOpen={false}>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Horizontal</span>
                      <select
                        value={primary!.constraints?.horizontal || 'left'}
                        onChange={(e) =>
                          patchSelected((el) => ({
                            ...el,
                            constraints: {
                              vertical: el.constraints?.vertical || 'top',
                              horizontal: e.target.value as NonNullable<CanvasElement['constraints']>['horizontal'],
                            },
                          }))
                        }
                        className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                      >
                        <option value="left">Left</option>
                        <option value="right">Right</option>
                        <option value="center">Center</option>
                        <option value="left_right">Left &amp; Right</option>
                        <option value="scale">Scale</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Vertical</span>
                      <select
                        value={primary!.constraints?.vertical || 'top'}
                        onChange={(e) =>
                          patchSelected((el) => ({
                            ...el,
                            constraints: {
                              horizontal: el.constraints?.horizontal || 'left',
                              vertical: e.target.value as NonNullable<CanvasElement['constraints']>['vertical'],
                            },
                          }))
                        }
                        className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                      >
                        <option value="top">Top</option>
                        <option value="bottom">Bottom</option>
                        <option value="center">Center</option>
                        <option value="top_bottom">Top &amp; Bottom</option>
                        <option value="scale">Scale</option>
                      </select>
                    </label>
                  </div>
                  <div className="space-y-1 pt-1 text-[11px] text-slate-700">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={primary!.advanced.hideOnMobile}
                        onChange={(e) => patchAdvanced({ hideOnMobile: e.target.checked }, 'hideOnMobile')}
                        className="accent-blue-600"
                      />
                      <span>Hide on Mobile</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={primary!.advanced.hideOnTablet}
                        onChange={(e) => patchAdvanced({ hideOnTablet: e.target.checked }, 'hideOnTablet')}
                        className="accent-blue-600"
                      />
                      <span>Hide on Tablet</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={primary!.advanced.hideOnDesktop}
                        onChange={(e) => patchAdvanced({ hideOnDesktop: e.target.checked }, 'hideOnDesktop')}
                        className="accent-blue-600"
                      />
                      <span>Hide on Desktop</span>
                    </label>
                  </div>
                </Section>

                {/* Export & Actions */}
                <Section title="Export & Actions" defaultOpen={false}>
                  {selectedElements.length === 1 && (
                    <div className="flex items-center gap-1.5">
                      <select
                        value={exportFormat}
                        onChange={(e) => setExportFormat(e.target.value as 'svg' | 'json' | 'html')}
                        className="h-8 px-2 rounded border border-slate-200 bg-white text-xs uppercase font-mono"
                      >
                        <option value="svg">SVG</option>
                        <option value="html">HTML</option>
                        <option value="json">JSON</option>
                      </select>
                      {exportFormat === 'svg' && (
                        <select
                          value={exportScale}
                          onChange={(e) => setExportScale(Number(e.target.value) as 1 | 2 | 3)}
                          className="h-8 px-2 rounded border border-slate-200 bg-white text-xs font-mono"
                        >
                          <option value={1}>1x</option>
                          <option value={2}>2x</option>
                          <option value={3}>3x</option>
                        </select>
                      )}
                      <button
                        type="button"
                        onClick={() => exportElementFile(primary!, exportFormat, exportScale)}
                        className="flex-1 h-8 px-2.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3 h-3" /> Export
                      </button>
                    </div>
                  )}

                  {project.pages.length > 1 && (
                    <div className="flex items-center gap-1.5">
                      <select
                        value={validCopyTarget}
                        onChange={(e) => setCopyTargetPageId(e.target.value)}
                        className="flex-1 min-w-0 h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                      >
                        <option value="">Copy to screen...</option>
                        {project.pages
                          .filter((p) => p.id !== activePage.id)
                          .map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                      </select>
                      <button
                        type="button"
                        disabled={!validCopyTarget}
                        onClick={() => {
                          if (validCopyTarget) {
                            onCopyToPage(validCopyTarget);
                            setCopyTargetPageId('');
                          }
                        }}
                        className="h-8 px-2.5 rounded border border-slate-200 hover:bg-slate-100 disabled:opacity-40 text-[11px] font-semibold cursor-pointer"
                      >
                        Copy
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={onDuplicateSelected}
                      className="h-8 px-2.5 rounded border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" /> Duplicate
                    </button>
                    <button
                      type="button"
                      onClick={onDeleteSelected}
                      className="h-8 px-2.5 rounded border border-rose-200 hover:bg-rose-50 text-[11px] font-semibold text-rose-600 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" /> Delete
                    </button>
                  </div>
                </Section>
              </>
            ) : (
              /* PROTOTYPE TAB */
              <div>
                <Section title="On Tap Interaction">
                  <label className="block space-y-1">
                    <span className="text-[10px] text-slate-500">Action</span>
                    <select
                      value={primary!.advanced.interactionAction}
                      onChange={(e) =>
                        patchAdvanced({ interactionAction: e.target.value as InteractionActionType }, 'interactionAction')
                      }
                      className="w-full h-9 px-2 rounded border border-slate-300 bg-white text-xs"
                    >
                      {INTERACTION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </label>

                  {primary!.advanced.interactionAction === 'navigate' && (
                    <>
                      <label className="block space-y-1">
                        <span className="text-[10px] text-slate-500">Destination Screen</span>
                        <select
                          value={primary!.advanced.targetPageId || ''}
                          onChange={(e) => patchAdvanced({ targetPageId: e.target.value || undefined }, 'targetPageId')}
                          className="w-full h-9 px-2 rounded border border-slate-300 bg-white text-xs"
                        >
                          <option value="">Choose screen...</option>
                          {project.pages.map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </select>
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[10px] text-slate-500">Screen Transition</span>
                        <select
                          value={primary!.advanced.transition || 'fade'}
                          onChange={(e) => patchAdvanced({ transition: e.target.value as ScreenTransitionType }, 'transition')}
                          className="w-full h-9 px-2 rounded border border-slate-300 bg-white text-xs"
                        >
                          {TRANSITION_OPTIONS.map((t) => (
                            <option key={t.value} value={t.value}>{t.label}</option>
                          ))}
                        </select>
                      </label>
                    </>
                  )}

                  {primary!.advanced.interactionAction === 'toggle_visibility' && (
                    <label className="block space-y-1">
                      <span className="text-[10px] text-slate-500">Target Layer</span>
                      <select
                        value={primary!.advanced.targetElementId || ''}
                        onChange={(e) => patchAdvanced({ targetElementId: e.target.value || undefined }, 'targetElementId')}
                        className="w-full h-9 px-2 rounded border border-slate-300 bg-white text-xs"
                      >
                        <option value="">Choose layer...</option>
                        {activePage.elements
                          .filter((el) => el.id !== primary!.id)
                          .map((el) => (
                            <option key={el.id} value={el.id}>{el.name} ({el.type})</option>
                          ))}
                      </select>
                    </label>
                  )}

                  {(primary!.advanced.interactionAction === 'toast' || primary!.advanced.interactionAction === 'submit_form') && (
                    <label className="block space-y-1">
                      <span className="text-[10px] text-slate-500">Toast Message</span>
                      <input
                        type="text"
                        value={primary!.advanced.toastMessage || ''}
                        onChange={(e) => patchAdvanced({ toastMessage: e.target.value }, 'toastMessage')}
                        placeholder="Saved successfully"
                        className="w-full h-8 px-2 rounded border border-slate-200 text-xs"
                      />
                    </label>
                  )}

                  {primary!.advanced.interactionAction === 'external_url' && (
                    <label className="block space-y-1">
                      <span className="text-[10px] text-slate-500">Destination URL</span>
                      <input
                        type="url"
                        value={primary!.advanced.externalUrl || ''}
                        onChange={(e) => patchAdvanced({ externalUrl: e.target.value }, 'externalUrl')}
                        placeholder="https://example.com"
                        className="w-full h-8 px-2 rounded border border-slate-200 text-xs font-mono"
                      />
                    </label>
                  )}
                </Section>

                <Section title="Hover & Press Feedback">
                  <label className="block space-y-1">
                    <span className="text-[10px] text-slate-500">Hover Effect</span>
                    <select
                      value={primary!.advanced.hoverEffect}
                      onChange={(e) =>
                        patchAdvanced({ hoverEffect: e.target.value as 'none' | 'lift' | 'glow' | 'tint' }, 'hoverEffect')
                      }
                      className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                    >
                      <option value="none">None</option>
                      <option value="lift">Lift</option>
                      <option value="glow">Glow</option>
                      <option value="tint">Border Tint</option>
                    </select>
                  </label>
                  <label className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={primary!.advanced.activeScale}
                      onChange={(e) => patchAdvanced({ activeScale: e.target.checked }, 'activeScale')}
                      className="accent-blue-600"
                    />
                    <span>Subtle press scale animation</span>
                  </label>
                </Section>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  if (isSheet) {
    return (
      <div className="fixed inset-0 z-40 bg-slate-950/45 flex flex-col justify-end" onClick={closePanel}>
        <div onClick={(e) => e.stopPropagation()}>{panelBody}</div>
      </div>
    );
  }

  if (isOverlay) {
    return (
      <div className="fixed inset-0 z-40 bg-slate-950/35 flex justify-end" onClick={closePanel}>
        <div className="h-full" onClick={(e) => e.stopPropagation()}>
          {panelBody}
        </div>
      </div>
    );
  }

  return panelBody;
};
