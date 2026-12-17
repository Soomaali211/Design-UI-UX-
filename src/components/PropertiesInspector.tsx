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
  Copy,
  Download,
  Eye,
  EyeOff,
  Group,
  Lock,
  RotateCw,
  Trash2,
  Ungroup,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { resolvePageElementsWithVariables } from '../engine/VariableBindingManager';
import {
  BindablePropertyPath,
  CanvasElement,
  ComponentVariantDef,
  DesignColorTokenKey,
  DesignSystemConfig,
  ExportFormat,
  FontFamilyOption,
  ProjectState,
  ShadowLevel,
  SitemapPage,
  TextPresetId,
  VariableType,
  WorkspaceState,
} from '../types/studio';
import { normalizeAngle } from '../utils/canvasTransforms';
import {
  exportElementHtml,
  exportToAndroidXml,
  renderFrameToSvgString,
  sanitizeSlug,
  svgStringToRasterBlob,
  svgsToPdfBlob,
} from '../utils/exportEngine';
import { isContainerElementType, TEXT_PRESETS } from '../utils/layoutRules';
import { bindCancelablePointerSession } from '../utils/pointerSession';
import { saveExportedFile } from '../utils/projectStorage';
import { CURATED_MEDIA_ASSETS } from '../utils/studioAssets';
import { StudioAction } from '../utils/studioReducer';
import { PanelPresentation } from '../utils/workspaceLayout';
import { ColorTokenField } from './ColorTokenField';
import { ComponentInspectorSection } from './ComponentInspectorSection';
import { PrototypeInspectorSection } from './PrototypeInspectorSection';
import { CANVAS_BG_SWATCHES } from './StudioTopToolbar';
import { VariableBindButton } from './VariableBindButton';
import { SomaliHelpText } from './SomaliHelpText';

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
  onSaveReusable?: (elementId: string, name: string, category: string) => void;
  onUpdateReusableMaster?: (elementId: string) => void;
  onDetachReusable?: (elementId: string) => void;
  onToggleSavedColor: (hex: string) => void;
  onRecordRecentColor: (hex: string) => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onCopyToPage: (targetPageId: string) => void;
  onResizeWithConstraints?: (id: string, frame: Partial<CanvasElement['frame']>) => void;
  onAddComponentVariant?: (componentId: string, variant: ComponentVariantDef) => void;
  onSwitchElementVariant?: (elementId: string, variantName: string) => void;
  onOpenExport?: () => void;
  onClose?: () => void;
  onDispatch?: React.Dispatch<StudioAction>;
  selectedConnectionId?: string | null;
  onSelectConnection?: (id: string | null) => void;
  onSelectMainElement?: (pageId: string, elementId: string) => void;
  onLaunchPrototype?: () => void;
  onStartTapConnect?: (elementId: string) => void;
}

const FONT_OPTIONS: FontFamilyOption[] = [
  'Plus Jakarta Sans',
  'Inter',
  'Roboto',
  'JetBrains Mono',
  'Playfair Display',
  'System UI',
];

async function exportElementFile(
  el: CanvasElement,
  allElements: CanvasElement[],
  designSystem: DesignSystemConfig,
  format: ExportFormat,
  scale: number
): Promise<void> {
  const safeName = sanitizeSlug(el.name || el.type, 'element');
  if (format === 'json') {
    const blob = new Blob([JSON.stringify(el, null, 2)], { type: 'application/json' });
    await saveExportedFile(blob, `${safeName}.json`);
    return;
  }
  if (format === 'html') {
    const blob = new Blob([exportElementHtml(el)], { type: 'text/html;charset=utf-8' });
    await saveExportedFile(blob, `${safeName}.html`);
    return;
  }
  if (format === 'android_xml') {
    const xml = exportToAndroidXml([el], allElements);
    const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
    await saveExportedFile(blob, `${safeName}.xml`);
    return;
  }
  const { svg, width, height } = renderFrameToSvgString(el, allElements, designSystem, scale);
  if (format === 'svg') {
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    await saveExportedFile(blob, `${safeName}@${scale}x.svg`);
    return;
  }
  if (format === 'png' || format === 'jpeg') {
    const { blob } = await svgStringToRasterBlob(svg, width, height, format, scale);
    await saveExportedFile(blob, `${safeName}@${scale}x.${format === 'jpeg' ? 'jpg' : 'png'}`);
    return;
  }
  const pdfBlob = await svgsToPdfBlob([{ svg, width, height }], scale);
  await saveExportedFile(pdfBlob, `${safeName}.pdf`);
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
  onSaveReusable: _onSaveReusable,
  onUpdateReusableMaster: _onUpdateReusableMaster,
  onDetachReusable: _onDetachReusable,
  onToggleSavedColor,
  onRecordRecentColor,
  onDuplicateSelected,
  onDeleteSelected,
  onCopyToPage,
  onResizeWithConstraints,
  onAddComponentVariant: _onAddComponentVariant,
  onSwitchElementVariant: _onSwitchElementVariant,
  onOpenExport,
  onClose,
  onDispatch,
  selectedConnectionId,
  onSelectConnection,
  onSelectMainElement,
  onLaunchPrototype,
  onStartTapConnect,
}) => {
  void _onSaveReusable;
  void _onUpdateReusableMaster;
  void _onDetachReusable;
  void _onAddComponentVariant;
  void _onSwitchElementVariant;
  const [inspectorTab, setInspectorTab] = useState<'design' | 'prototype'>(
    workspace.inspectorTab || (workspace.canvasMode === 'prototype' ? 'prototype' : 'design')
  );
  const [copyTargetPageId, setCopyTargetPageId] = useState<string>('');
  const [exportFormat, setExportFormat] = useState<ExportFormat>('png');
  const [exportScale, setExportScale] = useState<1 | 2 | 3>(2);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const resizeCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (workspace.canvasMode === 'prototype') setInspectorTab('prototype');
    else if (workspace.canvasMode === 'design') setInspectorTab('design');
  }, [workspace.canvasMode]);

  useEffect(() => {
    if (workspace.inspectorTab) setInspectorTab(workspace.inspectorTab);
  }, [workspace.inspectorTab]);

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

  const renderVarBind = (path: BindablePropertyPath, expectedType?: VariableType, label?: string) => {
    if (!onDispatch || !primary || selectedElements.length !== 1) return null;
    return (
      <VariableBindButton
        project={project}
        activePage={activePage}
        path={path}
        boundVariableId={primary.variableBindings?.[path]}
        expectedType={expectedType}
        label={label}
        compact
        onBind={(variableId) =>
          onDispatch({
            type: 'BIND_ELEMENT_VARIABLE',
            elementId: primary.id,
            path,
            variableId,
            expectedType,
          })
        }
        onUnbind={() =>
          onDispatch({
            type: 'UNBIND_ELEMENT_VARIABLE',
            elementId: primary.id,
            path,
          })
        }
        onOpenVariables={() => onUpdateWorkspace({ leftOpen: true, leftSection: 'variables' })}
      />
    );
  };

  const collections = project.variableCollections || [];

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
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setInspectorTab('design');
              onUpdateWorkspace({ inspectorTab: 'design' });
            }}
            className={`h-8 px-2.5 rounded-md text-xs font-semibold cursor-pointer ${
              inspectorTab === 'design' ? 'bg-slate-100 text-slate-950' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            {showElementInspector ? 'Design' : 'Screen'}
          </button>
          <button
            type="button"
            onClick={() => {
              setInspectorTab('prototype');
              onUpdateWorkspace({ inspectorTab: 'prototype' });
            }}
            className={`h-8 px-2.5 rounded-md text-xs font-semibold cursor-pointer ${
              inspectorTab === 'prototype' ? 'bg-slate-100 text-slate-950' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            Prototype
          </button>
        </div>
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
        <div className="px-3 pt-2">
          <SomaliHelpText helpId={inspectorTab === 'prototype' ? 'prototype_interaction' : 'inspector_panel'} />
        </div>
        {!showElementInspector ? (
          inspectorTab === 'prototype' && onDispatch ? (
            <PrototypeInspectorSection
              project={project}
              activePage={activePage}
              primaryElement={null}
              selectedConnectionId={selectedConnectionId}
              onSelectConnection={onSelectConnection}
              onDispatch={onDispatch}
              onLaunchPrototype={onLaunchPrototype}
              onStartTapConnect={onStartTapConnect}
            />
          ) : (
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

            {onDispatch && collections.length > 0 && (
              <Section title="Variable Modes">
                <div className="space-y-2">
                  {collections.map((col) => {
                    const globalModeId = project.activeVariableModes?.[col.id] || col.defaultModeId;
                    const pageOverrideId = activePage.variableModeOverrides?.[col.id] || '';
                    return (
                      <div key={col.id} className="space-y-1 p-2 rounded-lg bg-slate-50 border border-slate-200">
                        <div className="text-[10px] font-semibold text-slate-700 truncate">{col.name}</div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <label className="space-y-0.5">
                            <span className="text-[9px] text-slate-500">Global</span>
                            <select
                              aria-label={`${col.name} global mode`}
                              value={globalModeId}
                              onChange={(e) =>
                                onDispatch({
                                  type: 'SET_ACTIVE_VARIABLE_MODE',
                                  collectionId: col.id,
                                  modeId: e.target.value,
                                })
                              }
                              className="w-full h-7 px-1.5 rounded border border-slate-200 bg-white text-[11px]"
                            >
                              {col.modes.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.name}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="space-y-0.5">
                            <span className="text-[9px] text-slate-500">This Page</span>
                            <select
                              aria-label={`${col.name} page mode`}
                              value={pageOverrideId}
                              onChange={(e) =>
                                onDispatch({
                                  type: 'SET_PAGE_VARIABLE_MODE',
                                  pageId: activePage.id,
                                  collectionId: col.id,
                                  modeId: e.target.value || null,
                                })
                              }
                              className="w-full h-7 px-1.5 rounded border border-slate-200 bg-white text-[11px]"
                            >
                              <option value="">Inherit</option>
                              {col.modes.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => onUpdateWorkspace({ leftOpen: true, leftSection: 'variables' })}
                    className="w-full h-7 rounded-md border border-slate-200 hover:bg-slate-100 text-[10px] font-semibold text-slate-700 cursor-pointer"
                  >
                    Manage Variables &amp; Tokens
                  </button>
                </div>
              </Section>
            )}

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
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={workspace.showRulers}
                    onChange={(e) => onUpdateWorkspace({ showRulers: e.target.checked })}
                    className="accent-blue-600"
                  />
                  <span>Show rulers</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(workspace.showMinimap)}
                    onChange={(e) => onUpdateWorkspace({ showMinimap: e.target.checked })}
                    className="accent-blue-600"
                  />
                  <span>Show minimap</span>
                </label>
              </div>
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <span className="text-[10px] font-semibold text-slate-500">Canvas Backdrop</span>
                <div className="flex items-center gap-1.5">
                  {CANVAS_BG_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      aria-label={`Set canvas backdrop ${swatch}`}
                      onClick={() => onUpdateWorkspace({ canvasBackground: swatch })}
                      style={{ backgroundColor: swatch }}
                      className={`w-6 h-6 rounded border cursor-pointer ${
                        (workspace.canvasBackground || '#E5E7EB').toLowerCase() === swatch.toLowerCase()
                          ? 'border-blue-600 ring-2 ring-blue-500/30'
                          : 'border-slate-300'
                      }`}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label="Custom canvas backdrop"
                    value={workspace.canvasBackground || '#E5E7EB'}
                    onChange={(e) => onUpdateWorkspace({ canvasBackground: e.target.value })}
                    className="w-6 h-6 p-0 rounded border border-slate-300 bg-white cursor-pointer"
                  />
                </div>
              </div>
              {onOpenExport && (
                <button
                  type="button"
                  onClick={onOpenExport}
                  className="w-full h-8 mt-1 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export Page / Frames...
                </button>
              )}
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
          )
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
                {renderVarBind('visible', 'boolean', 'Visibility')}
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
                  {(selectedElements.length >= 2 || selectedElements.some((e) => e.groupId || e.type === 'group')) && (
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
                      {selectedElements.some((e) => e.groupId || e.type === 'group') && (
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

                {/* Adaptive Component & Variant Inspector */}
                {onDispatch && (
                  <ComponentInspectorSection
                    project={project}
                    activePage={activePage}
                    selectedElements={selectedElements}
                    onDispatch={onDispatch}
                    onSelectMainElement={onSelectMainElement}
                    onOpenVariables={() => onUpdateWorkspace({ leftOpen: true, leftSection: 'variables' })}
                    onBindVariable={(elementId, path, variableId, expectedType) =>
                      onDispatch({
                        type: 'BIND_ELEMENT_VARIABLE',
                        elementId,
                        path,
                        variableId,
                        expectedType,
                      })
                    }
                    onUnbindVariable={(elementId, path) =>
                      onDispatch({ type: 'UNBIND_ELEMENT_VARIABLE', elementId, path })
                    }
                  />
                )}

                {/* Position & Size */}
                <Section title="Position & Size">
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { key: 'x', label: 'X', val: primary!.frame.x, bind: null },
                        { key: 'y', label: 'Y', val: primary!.frame.y, bind: null },
                        { key: 'width', label: 'W', val: primary!.frame.width, bind: 'frame.width' as const },
                        { key: 'height', label: 'H', val: primary!.frame.height, bind: 'frame.height' as const },
                      ] as const
                    ).map((dim) => (
                      <div key={dim.key} className="flex items-center gap-1 px-2 h-8 rounded border border-slate-200 bg-slate-50 focus-within:bg-white focus-within:border-blue-500">
                        <span className="text-[10px] font-mono font-bold text-slate-400 w-3 shrink-0">{dim.label}</span>
                        <input
                          type="number"
                          aria-label={dim.label}
                          value={Math.round(dim.val)}
                          onChange={(e) => {
                            const num = Number(e.target.value);
                            if (!Number.isFinite(num)) return;
                            const minW = Math.max(4, primary!.frame.minWidth ?? 24);
                            const minH = Math.max(2, primary!.frame.minHeight ?? 12);
                            const clamped =
                              dim.key === 'width'
                                ? Math.max(minW, num)
                                : dim.key === 'height'
                                ? Math.max(minH, num)
                                : num;
                            const rounded = Math.round(clamped);
                            if (
                              selectedElements.length === 1 &&
                              (dim.key === 'width' || dim.key === 'height') &&
                              onResizeWithConstraints
                            ) {
                              onResizeWithConstraints(primary!.id, { [dim.key]: rounded });
                            } else {
                              patchSelected((el) => ({ ...el, frame: { ...el.frame, [dim.key]: rounded } }));
                            }
                          }}
                          className="w-full min-w-0 bg-transparent text-xs font-mono tabular-nums focus:outline-none"
                        />
                        {dim.bind && renderVarBind(dim.bind, 'number', dim.label)}
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <label className="flex-1 flex items-center gap-1.5 px-2 h-8 rounded border border-slate-200 bg-slate-50 focus-within:bg-white focus-within:border-blue-500">
                      <RotateCw className="w-3 h-3 text-slate-400 shrink-0" />
                      <input
                        type="number"
                        aria-label="Rotation degrees"
                        value={Math.round(primary!.frame.rotation ?? 0)}
                        onChange={(e) => {
                          const num = Number(e.target.value);
                          if (!Number.isFinite(num)) return;
                          patchSelected((el) => ({
                            ...el,
                            frame: { ...el.frame, rotation: normalizeAngle(num) },
                          }));
                        }}
                        className="w-full bg-transparent text-xs font-mono tabular-nums focus:outline-none"
                      />
                      <span className="text-[10px] font-mono text-slate-400">°</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => patchSelected((el) => ({ ...el, frame: { ...el.frame, rotation: 0 } }))}
                      className="h-8 px-2 rounded border border-slate-200 hover:bg-slate-100 text-[10px] font-mono font-semibold text-slate-600 cursor-pointer"
                    >
                      0°
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        patchSelected((el) => ({
                          ...el,
                          frame: { ...el.frame, rotation: normalizeAngle((el.frame.rotation ?? 0) + 90) },
                        }))
                      }
                      className="h-8 px-2 rounded border border-slate-200 hover:bg-slate-100 text-[10px] font-mono font-semibold text-slate-600 cursor-pointer"
                    >
                      +90°
                    </button>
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
                    variableControl={renderVarBind('appearance.background', 'color', 'Fill')}
                  />
                  <ColorTokenField
                    label="Text Color"
                    value={primary!.appearance.textColor}
                    tokenKey={primary!.appearance.textColorToken}
                    designSystem={project.designSystem}
                    onChangeColor={(hex, tok) => applyColorToken('textColor', 'textColorToken', hex, tok)}
                    onToggleSavedColor={onToggleSavedColor}
                    onRecordRecentColor={onRecordRecentColor}
                    variableControl={renderVarBind('appearance.textColor', 'color', 'Text Color')}
                  />
                  <ColorTokenField
                    label="Border Color"
                    value={primary!.appearance.borderColor}
                    tokenKey={primary!.appearance.borderColorToken}
                    designSystem={project.designSystem}
                    onChangeColor={(hex, tok) => applyColorToken('borderColor', 'borderColorToken', hex, tok)}
                    onToggleSavedColor={onToggleSavedColor}
                    onRecordRecentColor={onRecordRecentColor}
                    variableControl={renderVarBind('appearance.borderColor', 'color', 'Border Color')}
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-0.5">
                        <span className="text-[10px] text-slate-500">Border px</span>
                        {renderVarBind('appearance.borderWidth', 'number', 'Border Width')}
                      </div>
                      <input
                        type="number"
                        aria-label="Border px"
                        min={0}
                        max={12}
                        value={primary!.appearance.borderWidth}
                        onChange={(e) => patchAppearance({ borderWidth: Math.max(0, Number(e.target.value) || 0) }, ['borderWidth'])}
                        className="w-full h-8 px-2 rounded border border-slate-200 text-xs font-mono tabular-nums"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-0.5">
                        <span className="text-[10px] text-slate-500">Radius px</span>
                        {renderVarBind('appearance.borderRadius', 'number', 'Radius')}
                      </div>
                      <input
                        type="number"
                        aria-label="Radius px"
                        min={0}
                        max={999}
                        value={primary!.appearance.borderRadius}
                        onChange={(e) => patchAppearance({ borderRadius: Math.max(0, Number(e.target.value) || 0) }, ['borderRadius'])}
                        className="w-full h-8 px-2 rounded border border-slate-200 text-xs font-mono tabular-nums"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-0.5">
                        <span className="text-[10px] text-slate-500">Opacity %</span>
                        {renderVarBind('appearance.opacity', 'number', 'Opacity')}
                      </div>
                      <input
                        type="number"
                        aria-label="Opacity %"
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
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Stroke Style</span>
                      <select
                        value={primary!.appearance.strokeStyle || 'solid'}
                        onChange={(e) =>
                          patchAppearance(
                            { strokeStyle: e.target.value as 'solid' | 'dashed' | 'dotted' },
                            ['strokeStyle']
                          )
                        }
                        className="w-full h-8 px-1.5 rounded border border-slate-200 bg-white text-xs"
                      >
                        <option value="solid">Solid</option>
                        <option value="dashed">Dashed</option>
                        <option value="dotted">Dotted</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Blur px</span>
                      <input
                        type="number"
                        min={0}
                        max={40}
                        value={primary!.appearance.blur ?? 0}
                        onChange={(e) =>
                          patchAppearance(
                            { blur: Math.max(0, Math.min(40, Number(e.target.value) || 0)) },
                            ['blur']
                          )
                        }
                        className="w-full h-8 px-2 rounded border border-slate-200 text-xs font-mono tabular-nums"
                      />
                    </label>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-slate-500">Per-corner Radius</span>
                      <button
                        type="button"
                        onClick={() => {
                          if (primary!.appearance.cornerRadii) {
                            patchAppearance({ cornerRadii: undefined }, ['cornerRadii']);
                          } else {
                            const r = primary!.appearance.borderRadius || 0;
                            patchAppearance({ cornerRadii: { tl: r, tr: r, br: r, bl: r } }, ['cornerRadii']);
                          }
                        }}
                        className="text-[10px] font-semibold text-blue-600 hover:underline cursor-pointer"
                      >
                        {primary!.appearance.cornerRadii ? 'Use uniform' : 'Split corners'}
                      </button>
                    </div>
                    {primary!.appearance.cornerRadii && (
                      <div className="grid grid-cols-4 gap-1">
                        {(['tl', 'tr', 'br', 'bl'] as const).map((corner) => (
                          <label key={corner} className="space-y-0.5">
                            <span className="text-[9px] font-mono uppercase text-slate-400">{corner}</span>
                            <input
                              type="number"
                              min={0}
                              max={999}
                              value={primary!.appearance.cornerRadii?.[corner] ?? 0}
                              onChange={(e) => {
                                const val = Math.max(0, Number(e.target.value) || 0);
                                const cur = primary!.appearance.cornerRadii || { tl: 0, tr: 0, br: 0, bl: 0 };
                                patchAppearance({ cornerRadii: { ...cur, [corner]: val } }, ['cornerRadii']);
                              }}
                              className="w-full h-7 px-1.5 rounded border border-slate-200 text-[11px] font-mono tabular-nums"
                            />
                          </label>
                        ))}
                      </div>
                    )}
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
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] text-slate-500">Title / Label</span>
                      {renderVarBind('content.title', undefined, 'Title')}
                    </div>
                    <input
                      type="text"
                      aria-label="Title / Label"
                      value={primary!.content.title || ''}
                      onChange={(e) => patchContent({ title: e.target.value }, 'title')}
                      className="w-full h-8 px-2 rounded border border-slate-200 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] text-slate-500">Subtitle / Metric Value</span>
                      {renderVarBind('content.subtitle', undefined, 'Subtitle')}
                    </div>
                    <input
                      type="text"
                      aria-label="Subtitle / Metric Value"
                      value={primary!.content.subtitle || ''}
                      onChange={(e) => patchContent({ subtitle: e.target.value }, 'subtitle')}
                      className="w-full h-8 px-2 rounded border border-slate-200 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] text-slate-500">Body Copy</span>
                      {renderVarBind('content.body', undefined, 'Body Copy')}
                    </div>
                    <textarea
                      rows={2}
                      aria-label="Body Copy"
                      value={primary!.content.body || ''}
                      onChange={(e) => patchContent({ body: e.target.value }, 'body')}
                      className="w-full p-2 rounded border border-slate-200 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] text-slate-500">Button Text</span>
                        {renderVarBind('content.buttonText', undefined, 'Button Text')}
                      </div>
                      <input
                        type="text"
                        aria-label="Button Text"
                        value={primary!.content.buttonText || ''}
                        onChange={(e) => patchContent({ buttonText: e.target.value }, 'buttonText')}
                        className="w-full h-8 px-2 rounded border border-slate-200 text-xs"
                      />
                    </div>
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

                  {primary!.type === 'vector' && (
                    <label className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={Boolean(primary!.content.vectorClosed)}
                        onChange={(e) => patchContent({ vectorClosed: e.target.checked }, 'vectorClosed')}
                        className="accent-blue-600"
                      />
                      <span>Closed path</span>
                    </label>
                  )}

                  {primary!.type === 'arrow' && (
                    <div className="flex items-center gap-4 text-[11px] text-slate-700 pt-1">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(primary!.content.arrowStart)}
                          onChange={(e) => patchContent({ arrowStart: e.target.checked }, 'arrowStart')}
                          className="accent-blue-600"
                        />
                        <span>Start head</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={primary!.content.arrowEnd !== false}
                          onChange={(e) => patchContent({ arrowEnd: e.target.checked }, 'arrowEnd')}
                          className="accent-blue-600"
                        />
                        <span>End head</span>
                      </label>
                    </div>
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
                      <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-semibold text-slate-600">Crop &amp; Focal Offset</span>
                          <button
                            type="button"
                            onClick={() => patchAppearance({ crop: undefined }, ['crop'])}
                            className="text-blue-600 hover:underline font-semibold cursor-pointer"
                          >
                            Reset
                          </button>
                        </div>
                        <label className="block space-y-0.5">
                          <div className="flex justify-between text-[9px] text-slate-500 font-mono">
                            <span>Zoom</span>
                            <span>{(primary!.appearance.crop?.zoom ?? 1).toFixed(2)}x</span>
                          </div>
                          <input
                            type="range"
                            min={1}
                            max={2.5}
                            step={0.05}
                            value={primary!.appearance.crop?.zoom ?? 1}
                            onChange={(e) => {
                              const cur = primary!.appearance.crop || { x: 0, y: 0, zoom: 1 };
                              patchAppearance({ crop: { ...cur, zoom: Number(e.target.value) } }, ['crop']);
                            }}
                            className="w-full accent-blue-600"
                          />
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="block space-y-0.5">
                            <span className="text-[9px] text-slate-500 font-mono">
                              X {primary!.appearance.crop?.x ?? 0}%
                            </span>
                            <input
                              type="range"
                              min={-50}
                              max={50}
                              value={primary!.appearance.crop?.x ?? 0}
                              onChange={(e) => {
                                const cur = primary!.appearance.crop || { x: 0, y: 0, zoom: 1 };
                                patchAppearance({ crop: { ...cur, x: Number(e.target.value) } }, ['crop']);
                              }}
                              className="w-full accent-blue-600"
                            />
                          </label>
                          <label className="block space-y-0.5">
                            <span className="text-[9px] text-slate-500 font-mono">
                              Y {primary!.appearance.crop?.y ?? 0}%
                            </span>
                            <input
                              type="range"
                              min={-50}
                              max={50}
                              value={primary!.appearance.crop?.y ?? 0}
                              onChange={(e) => {
                                const cur = primary!.appearance.crop || { x: 0, y: 0, zoom: 1 };
                                patchAppearance({ crop: { ...cur, y: Number(e.target.value) } }, ['crop']);
                              }}
                              className="w-full accent-blue-600"
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  )}
                </Section>

                {/* Typography */}
                <Section title="Typography" defaultOpen={false}>
                  {(project.designSystem.textStyles || []).length > 0 && (
                    <label className="block space-y-1">
                      <span className="text-[10px] text-slate-500">Shared Text Style</span>
                      <select
                        value=""
                        onChange={(e) => {
                          const st = (project.designSystem.textStyles || []).find((s) => s.id === e.target.value);
                          if (!st) return;
                          patchAppearance(
                            {
                              fontFamilyOverride: st.fontFamily,
                              fontSize: st.fontSize,
                              fontWeight: st.fontWeight,
                              lineHeight: st.lineHeight,
                              letterSpacing: st.letterSpacing,
                            },
                            ['fontFamilyOverride', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing']
                          );
                        }}
                        className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                      >
                        <option value="">Apply saved style...</option>
                        {(project.designSystem.textStyles || []).map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.name} ({st.fontSize}px)
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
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
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] text-slate-500">Font Family Override</span>
                      {renderVarBind('appearance.fontFamilyOverride', 'string', 'Font Family')}
                    </div>
                    <select
                      aria-label="Font Family Override"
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
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-0.5">
                        <span className="text-[10px] text-slate-500">Size</span>
                        {renderVarBind('appearance.fontSize', 'number', 'Font Size')}
                      </div>
                      <input
                        type="number"
                        aria-label="Font Size"
                        min={8}
                        max={96}
                        value={primary!.appearance.fontSize}
                        onChange={(e) => patchAppearance({ fontSize: Math.max(8, Number(e.target.value) || 12) }, ['fontSize'])}
                        className="w-full h-8 px-2 rounded border border-slate-200 text-xs font-mono tabular-nums"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-0.5">
                        <span className="text-[10px] text-slate-500">Weight</span>
                        {renderVarBind('appearance.fontWeight', undefined, 'Font Weight')}
                      </div>
                      <select
                        aria-label="Font Weight"
                        value={primary!.appearance.fontWeight}
                        onChange={(e) => patchAppearance({ fontWeight: e.target.value as '400' | '500' | '600' | '700' }, ['fontWeight'])}
                        className="w-full h-8 px-1 rounded border border-slate-200 bg-white text-xs"
                      >
                        <option value="400">Regular</option>
                        <option value="500">Medium</option>
                        <option value="600">Semibold</option>
                        <option value="700">Bold</option>
                      </select>
                    </div>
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
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] text-slate-500">Line Height</span>
                        {renderVarBind('appearance.lineHeight', 'number', 'Line Height')}
                      </div>
                      <input
                        type="number"
                        aria-label="Line Height"
                        step={0.05}
                        min={0.8}
                        max={3}
                        value={primary!.appearance.lineHeight ?? 1.4}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v)) patchAppearance({ lineHeight: Math.max(0.8, Math.min(3, v)) }, ['lineHeight']);
                        }}
                        className="w-full h-8 px-2 rounded border border-slate-200 text-xs font-mono tabular-nums"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] text-slate-500">Letter Spacing (em)</span>
                        {renderVarBind('appearance.letterSpacing', 'number', 'Letter Spacing')}
                      </div>
                      <input
                        type="number"
                        aria-label="Letter Spacing"
                        step={0.01}
                        min={-0.2}
                        max={0.5}
                        value={primary!.appearance.letterSpacing ?? 0}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v)) patchAppearance({ letterSpacing: Math.max(-0.2, Math.min(0.5, v)) }, ['letterSpacing']);
                        }}
                        className="w-full h-8 px-2 rounded border border-slate-200 text-xs font-mono tabular-nums"
                      />
                    </div>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Transform</span>
                      <select
                        value={primary!.appearance.textTransform || 'none'}
                        onChange={(e) =>
                          patchAppearance(
                            { textTransform: e.target.value as 'none' | 'uppercase' | 'lowercase' | 'capitalize' },
                            ['textTransform']
                          )
                        }
                        className="w-full h-8 px-1.5 rounded border border-slate-200 bg-white text-xs"
                      >
                        <option value="none">None</option>
                        <option value="uppercase">Uppercase</option>
                        <option value="lowercase">Lowercase</option>
                        <option value="capitalize">Capitalize</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Decoration</span>
                      <select
                        value={primary!.appearance.textDecoration || 'none'}
                        onChange={(e) =>
                          patchAppearance(
                            { textDecoration: e.target.value as 'none' | 'underline' | 'line-through' },
                            ['textDecoration']
                          )
                        }
                        className="w-full h-8 px-1.5 rounded border border-slate-200 bg-white text-xs"
                      >
                        <option value="none">None</option>
                        <option value="underline">Underline</option>
                        <option value="line-through">Strikethrough</option>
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
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] text-slate-500">Padding px</span>
                        {renderVarBind('layout.padding', 'number', 'Padding')}
                      </div>
                      <input
                        type="number"
                        aria-label="Padding px"
                        min={0}
                        max={96}
                        value={primary!.layout.padding}
                        onChange={(e) => patchLayout({ padding: Math.max(0, Number(e.target.value) || 0) }, 'padding')}
                        className="w-full h-8 px-2 rounded border border-slate-200 text-xs font-mono tabular-nums"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] text-slate-500">Gap px</span>
                        {renderVarBind('layout.gap', 'number', 'Gap')}
                      </div>
                      <input
                        type="number"
                        aria-label="Gap px"
                        min={0}
                        max={96}
                        value={primary!.layout.gap}
                        onChange={(e) => patchLayout({ gap: Math.max(0, Number(e.target.value) || 0) }, 'gap')}
                        className="w-full h-8 px-2 rounded border border-slate-200 text-xs font-mono tabular-nums"
                      />
                    </div>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Justify</span>
                      <select
                        value={primary!.layout.justifyContent}
                        onChange={(e) =>
                          patchLayout(
                            { justifyContent: e.target.value as CanvasElement['layout']['justifyContent'] },
                            'justifyContent'
                          )
                        }
                        className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                      >
                        <option value="flex-start">Start</option>
                        <option value="center">Center</option>
                        <option value="space-between">Space Between</option>
                        <option value="flex-end">End</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Align</span>
                      <select
                        value={primary!.layout.alignItems}
                        onChange={(e) =>
                          patchLayout(
                            { alignItems: e.target.value as CanvasElement['layout']['alignItems'] },
                            'alignItems'
                          )
                        }
                        className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                      >
                        <option value="stretch">Stretch</option>
                        <option value="flex-start">Start</option>
                        <option value="center">Center</option>
                        <option value="flex-end">End</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Width Sizing</span>
                      <select
                        value={primary!.layout.widthSizing || 'fixed'}
                        onChange={(e) =>
                          patchLayout({ widthSizing: e.target.value as 'fixed' | 'fill' | 'hug' }, 'widthSizing')
                        }
                        className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                      >
                        <option value="fixed">Fixed</option>
                        <option value="fill">Fill</option>
                        <option value="hug">Hug</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-slate-500">Height Sizing</span>
                      <select
                        value={primary!.layout.heightSizing || 'fixed'}
                        onChange={(e) =>
                          patchLayout({ heightSizing: e.target.value as 'fixed' | 'fill' | 'hug' }, 'heightSizing')
                        }
                        className="w-full h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                      >
                        <option value="fixed">Fixed</option>
                        <option value="fill">Fill</option>
                        <option value="hug">Hug</option>
                      </select>
                    </label>
                  </div>
                  <label className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={
                        primary!.type === 'frame'
                          ? primary!.layout.clipContent !== false
                          : Boolean(primary!.layout.clipContent)
                      }
                      onChange={(e) => patchLayout({ clipContent: e.target.checked }, 'clipContent')}
                      className="accent-blue-600"
                    />
                    <span>Clip content</span>
                  </label>
                </Section>

                {onDispatch &&
                  selectedElements.length === 1 &&
                  isContainerElementType(primary!.type) &&
                  collections.length > 0 && (
                    <Section title="Frame Variable Mode" defaultOpen={false}>
                      <div className="space-y-1.5">
                        {collections.map((col) => (
                          <div key={col.id} className="flex items-center justify-between gap-2">
                            <span className="text-[11px] text-slate-600 truncate">{col.name}</span>
                            <select
                              aria-label={`Frame ${col.name} mode`}
                              value={primary!.variableModeOverrides?.[col.id] || ''}
                              onChange={(e) =>
                                onDispatch({
                                  type: 'SET_ELEMENT_VARIABLE_MODE',
                                  elementId: primary!.id,
                                  collectionId: col.id,
                                  modeId: e.target.value || null,
                                })
                              }
                              className="h-7 px-1.5 rounded border border-slate-200 bg-white text-[11px] max-w-[130px]"
                            >
                              <option value="">Inherit</option>
                              {col.modes.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        ))}
                      </div>
                    </Section>
                  )}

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
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label="Export format"
                          value={exportFormat}
                          onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
                          className="h-8 px-1.5 rounded border border-slate-200 bg-white text-xs font-mono"
                        >
                          <option value="png">PNG</option>
                          <option value="jpeg">JPEG</option>
                          <option value="svg">SVG</option>
                          <option value="pdf">PDF</option>
                          <option value="android_xml">Android XML</option>
                          <option value="html">HTML</option>
                          <option value="json">JSON</option>
                        </select>
                        {(exportFormat === 'png' || exportFormat === 'jpeg' || exportFormat === 'svg' || exportFormat === 'pdf') && (
                          <select
                            aria-label="Export scale"
                            value={exportScale}
                            onChange={(e) => setExportScale(Number(e.target.value) as 1 | 2 | 3)}
                            className="h-8 px-1.5 rounded border border-slate-200 bg-white text-xs font-mono"
                          >
                            <option value={1}>1x</option>
                            <option value={2}>2x</option>
                            <option value={3}>3x</option>
                          </select>
                        )}
                        <button
                          type="button"
                          disabled={exporting}
                          onClick={async () => {
                            setExporting(true);
                            setExportError(null);
                            try {
                              const resolvedMap = resolvePageElementsWithVariables(activePage.elements, project, activePage);
                              const resolvedList = activePage.elements.map((e) => resolvedMap.get(e.id) || e);
                              await exportElementFile(
                                resolvedMap.get(primary!.id) || primary!,
                                resolvedList,
                                project.designSystem,
                                exportFormat,
                                exportScale
                              );
                            } catch (err) {
                              setExportError(err instanceof Error ? err.message : 'Export failed');
                            } finally {
                              setExporting(false);
                            }
                          }}
                          className="flex-1 h-8 px-2.5 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Download className="w-3 h-3" /> {exporting ? '...' : 'Export'}
                        </button>
                      </div>
                      {exportError && <p className="text-[10px] text-rose-600 m-0">{exportError}</p>}
                    </div>
                  )}
                  {onOpenExport && (
                    <button
                      type="button"
                      onClick={onOpenExport}
                      className="w-full h-8 px-2.5 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3 h-3" /> Open Export Modal / Multi-Frame...
                    </button>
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
                {onDispatch && (
                  <PrototypeInspectorSection
                    project={project}
                    activePage={activePage}
                    primaryElement={primary}
                    selectedConnectionId={selectedConnectionId}
                    onSelectConnection={onSelectConnection}
                    onDispatch={onDispatch}
                    onLaunchPrototype={onLaunchPrototype}
                    onStartTapConnect={onStartTapConnect}
                  />
                )}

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
