import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Box,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Component,
  Copy,
  Eye,
  EyeOff,
  FileText,
  FolderInput,
  FolderOutput,
  Home,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  LayoutTemplate,
  Lock,
  MoreVertical,
  Palette,
  Pencil,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Square,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import {
  BaseDesignSystem,
  CanvasElement,
  ComponentPaletteCategory,
  DesignSystemConfig,
  ElementType,
  FontFamilyOption,
  LeftNavSection,
  ProjectState,
  ShadowLevel,
  SitemapPage,
  VisualStyleId,
  WorkspaceState,
} from '../types/studio';
import {
  DESIGN_SYSTEM_PRESETS,
  ELEMENT_PALETTE,
  SECTION_LIBRARY,
} from '../utils/defaults';
import { buildLayerTree, isContainerElementType, LayerTreeNode } from '../utils/layoutRules';
import { bindCancelablePointerSession } from '../utils/pointerSession';
import { CURATED_MEDIA_ASSETS } from '../utils/studioAssets';
import { PanelPresentation } from '../utils/workspaceLayout';
import { ColorTokenField } from './ColorTokenField';

export interface LeftNavigationPanelProps {
  project: ProjectState;
  activePage: SitemapPage;
  selectedIds: string[];
  workspace: WorkspaceState;
  presentation: PanelPresentation;
  viewportWidth?: number;
  onUpdateWorkspace: (patch: Partial<WorkspaceState>) => void;
  onSelectPage: (pageId: string) => void;
  onAddPage: () => void;
  onSelectElements: (ids: string[], append?: boolean) => void;
  onAddElement: (type: ElementType, parentId?: string | null, overrides?: Partial<CanvasElement>) => void;
  onInsertSectionBlock: (sectionId: string) => void;
  onInsertReusableComponent: (componentId: string) => void;
  onDeleteReusableComponent: (componentId: string) => void;
  onSaveReusableComponent: (elementId: string, name: string, category: string) => void;
  onApplyWireframeTemplate: (templateId: string) => void;
  onUpdateElement: (id: string, updater: (el: CanvasElement) => CanvasElement) => void;
  onReparentElement: (elementId: string, newParentId: string | null) => void;
  onLayerOrder: (id: string, direction: 'front' | 'back' | 'forward' | 'backward') => void;
  onDuplicateElement: (id: string) => void;
  onDeleteElement: (id: string) => void;
  onSetDesignSystem: (baseSystem: BaseDesignSystem) => void;
  onUpdateDesignSystem: (patch: Partial<DesignSystemConfig>) => void;
  onToggleSavedColor: (hex: string) => void;
  onRecordRecentColor: (hex: string) => void;
  onUpdateMetadata: (patch: Partial<ProjectState['metadata']>) => void;
  onOpenHandoff: () => void;
  onOpenSettings: () => void;
  onClose?: () => void;
}

const PALETTE_CATEGORIES: ComponentPaletteCategory[] = [
  'Basic',
  'Layout',
  'Navigation',
  'Content',
  'Forms',
  'Interactive',
  'Data Visualization',
];

const VISUAL_STYLES: { id: VisualStyleId; label: string }[] = [
  { id: 'minimalism', label: 'Minimal' },
  { id: 'flat', label: 'Flat' },
  { id: 'glassmorphism', label: 'Glass' },
  { id: 'bento', label: 'Bento' },
  { id: 'neumorphism', label: 'Soft UI' },
  { id: 'skeuomorphism', label: 'Tactile' },
  { id: 'dark_ui', label: 'Dark UI' },
];

const FONT_OPTIONS: FontFamilyOption[] = [
  'Plus Jakarta Sans',
  'Inter',
  'Roboto',
  'JetBrains Mono',
  'Playfair Display',
  'System UI',
];

const TEMPLATE_ITEMS = [
  { id: 'saas_landing', label: 'SaaS Landing', desc: 'Header, Hero, Grid, Pricing, Footer' },
  { id: 'dashboard', label: 'Analytics Dashboard', desc: 'Topbar, Sidebar, KPIs, Chart, Table' },
  { id: 'admin_dashboard', label: 'Admin Console', desc: 'Sidebar shell, stats, search, table' },
  { id: 'business_ops', label: 'Operations Hub', desc: 'Header, overview metrics, records' },
  { id: 'gis_map_ui', label: 'GIS & Map Interface UI', desc: 'Vector map mockup, layers, KPIs, table' },
  { id: 'storefront', label: 'Storefront', desc: 'Navbar, promo hero, product grid' },
  { id: 'blank', label: 'Blank Canvas', desc: 'Start with an empty artboard' },
];

type PrimaryTab = 'layers' | 'assets' | 'design';
type AssetsSubTab = 'components' | 'sections' | 'saved' | 'templates' | 'media';

function sectionToPrimaryTab(section: LeftNavSection): PrimaryTab {
  if (section === 'components' || section === 'assets' || section === 'templates') return 'assets';
  if (section === 'design_system' || section === 'settings') return 'design';
  return 'layers';
}

export const LeftNavigationPanel: React.FC<LeftNavigationPanelProps> = ({
  project,
  activePage,
  selectedIds,
  workspace,
  presentation,
  viewportWidth = 1280,
  onUpdateWorkspace,
  onSelectPage,
  onAddPage,
  onSelectElements,
  onAddElement,
  onInsertSectionBlock,
  onInsertReusableComponent,
  onDeleteReusableComponent,
  onSaveReusableComponent,
  onApplyWireframeTemplate,
  onUpdateElement,
  onReparentElement,
  onLayerOrder,
  onDuplicateElement,
  onDeleteElement,
  onSetDesignSystem,
  onUpdateDesignSystem,
  onToggleSavedColor,
  onRecordRecentColor,
  onUpdateMetadata,
  onOpenHandoff,
  onOpenSettings,
  onClose,
}) => {
  const [pagesExpanded, setPagesExpanded] = useState(true);
  const [layerQuery, setLayerQuery] = useState('');
  const [layerFilter, setLayerFilter] = useState<'all' | 'visible' | 'locked' | 'containers'>('all');
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [menuLayerId, setMenuLayerId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [nestPickerId, setNestPickerId] = useState<string | null>(null);

  const [assetsSub, setAssetsSub] = useState<AssetsSubTab>(
    workspace.leftSection === 'assets'
      ? 'media'
      : workspace.leftSection === 'templates'
      ? 'templates'
      : 'components'
  );
  const [paletteQuery, setPaletteQuery] = useState('');
  const [openCategories, setOpenCategories] = useState<Set<ComponentPaletteCategory>>(
    () => new Set(['Basic', 'Layout', 'Content'])
  );
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const skipBlurCommitRef = useRef(false);
  const resizeCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (workspace.leftSection === 'assets') setAssetsSub('media');
    else if (workspace.leftSection === 'templates') setAssetsSub('templates');
    else if (workspace.leftSection === 'components') setAssetsSub('components');
  }, [workspace.leftSection]);

  useEffect(() => {
    if (!workspace.leftOpen) {
      resizeCleanupRef.current?.();
      resizeCleanupRef.current = null;
    }
  }, [workspace.leftOpen]);

  useEffect(
    () => () => {
      resizeCleanupRef.current?.();
      resizeCleanupRef.current = null;
    },
    []
  );

  const primaryTab = sectionToPrimaryTab(workspace.leftSection);
  const isSheet = presentation === 'sheet';
  const isOverlay = presentation === 'overlay';

  const closePanel = () => {
    if (onClose) onClose();
    else onUpdateWorkspace({ leftOpen: false });
  };

  const singleSelectedElement = useMemo(() => {
    if (selectedIds.length !== 1) return null;
    return activePage.elements.find((e) => e.id === selectedIds[0]) || null;
  }, [activePage.elements, selectedIds]);

  const activeInsertParentId =
    singleSelectedElement && isContainerElementType(singleSelectedElement.type)
      ? singleSelectedElement.id
      : null;

  const layerTree = useMemo(() => buildLayerTree(activePage.elements), [activePage.elements]);

  const containers = useMemo(
    () => activePage.elements.filter((el) => isContainerElementType(el.type)),
    [activePage.elements]
  );

  const orderedPages = useMemo(
    () => [...project.pages].sort((a, b) => a.order - b.order),
    [project.pages]
  );

  const filteredPalette = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase();
    if (!q) return ELEMENT_PALETTE;
    return ELEMENT_PALETTE.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [paletteQuery]);

  // Never occupy permanent horizontal space on phones or tablets when closed.
  if (!workspace.leftOpen) {
    if (isSheet || isOverlay) return null;
    return (
      <aside className="w-11 bg-[#181A1F] border-r border-[#2D313B] flex flex-col items-center py-2 gap-1.5 shrink-0">
        {(
          [
            { id: 'layers', label: 'Layers & Pages', icon: Layers },
            { id: 'components', label: 'Assets & Components', icon: LayoutGrid },
            { id: 'design_system', label: 'Design System', icon: Palette },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = primaryTab === sectionToPrimaryTab(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onUpdateWorkspace({ leftOpen: true, leftSection: item.id })}
              title={item.label}
              aria-label={item.label}
              className={`h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                active ? 'bg-[#2563EB] text-white' : 'text-slate-400 hover:bg-[#252932] hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
            </button>
          );
        })}
      </aside>
    );
  }

  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = workspace.leftWidth;
    const maxW = Math.min(380, Math.max(240, viewportWidth - 120));
    resizeCleanupRef.current?.();
    resizeCleanupRef.current = bindCancelablePointerSession(
      window,
      (ev) => {
        const next = Math.max(228, Math.min(maxW, Math.round(startW + (ev.clientX - startX))));
        onUpdateWorkspace({ leftWidth: next });
      },
      () => onUpdateWorkspace({ leftWidth: startW })
    );
  };

  const toggleCollapse = (id: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const matchesFilter = (el: CanvasElement): boolean => {
    const q = layerQuery.trim().toLowerCase();
    if (q && !el.name.toLowerCase().includes(q) && !el.type.toLowerCase().includes(q)) return false;
    if (layerFilter === 'visible' && !el.visible) return false;
    if (layerFilter === 'locked' && !el.locked) return false;
    if (layerFilter === 'containers' && !isContainerElementType(el.type)) return false;
    return true;
  };

  const nodeMatchesOrHasMatch = (node: LayerTreeNode): boolean =>
    matchesFilter(node.element) || node.children.some(nodeMatchesOrHasMatch);

  const renderLayerNode = (node: LayerTreeNode): React.ReactNode => {
    if (!nodeMatchesOrHasMatch(node)) return null;
    const el = node.element;
    const isSelected = selectedIds.includes(el.id);
    const hasKids = node.children.length > 0;
    const isContainer = isContainerElementType(el.type);
    const isCollapsed = collapsedIds.has(el.id);
    const isRenaming = renamingId === el.id;
    const isMenuOpen = menuLayerId === el.id;
    const isNesting = nestPickerId === el.id;
    const indentPx = Math.min(56, node.depth * 14);

    return (
      <div key={el.id}>
        <div
          draggable={!isSheet && !el.locked && !isRenaming}
          onDragStart={(e) => {
            e.dataTransfer.setData('application/x-forma-layer-id', el.id);
            e.dataTransfer.effectAllowed = 'move';
          }}
          onDragOver={(e) => {
            if (isContainer && e.dataTransfer.types.includes('application/x-forma-layer-id')) {
              e.preventDefault();
            }
          }}
          onDrop={(e) => {
            const draggedId = e.dataTransfer.getData('application/x-forma-layer-id');
            if (draggedId && draggedId !== el.id && isContainer) {
              e.preventDefault();
              e.stopPropagation();
              onReparentElement(draggedId, el.id);
            }
          }}
          className={`group flex items-center gap-1 pr-1 min-h-[38px] rounded-lg border transition-colors ${
            isSelected
              ? 'bg-blue-50 border-blue-300 text-blue-950'
              : 'border-transparent hover:bg-slate-100 text-slate-700'
          } ${!el.visible ? 'opacity-50' : ''}`}
          style={{ paddingLeft: 6 + indentPx }}
        >
          {hasKids ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleCollapse(el.id);
              }}
              aria-label={isCollapsed ? 'Expand layer' : 'Collapse layer'}
              className="w-5 h-5 flex items-center justify-center text-slate-400 hover:text-slate-700 shrink-0 cursor-pointer"
            >
              {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          ) : (
            <span className="w-5 h-5 flex items-center justify-center text-slate-400 shrink-0">
              {isContainer ? <Box className="w-3 h-3" /> : el.sourceComponentId ? <Component className="w-3 h-3 text-purple-600" /> : <Square className="w-2.5 h-2.5" />}
            </span>
          )}

          {isRenaming ? (
            <div className="flex-1 flex items-center gap-1 min-w-0 py-0.5">
              <input
                type="text"
                autoFocus
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    skipBlurCommitRef.current = true;
                    if (renameDraft.trim()) {
                      onUpdateElement(el.id, (prev) => ({ ...prev, name: renameDraft.trim() }));
                    }
                    setRenamingId(null);
                  } else if (e.key === 'Escape') {
                    skipBlurCommitRef.current = true;
                    setRenamingId(null);
                  }
                }}
                onBlur={() => {
                  if (skipBlurCommitRef.current) {
                    skipBlurCommitRef.current = false;
                    return;
                  }
                  if (renameDraft.trim()) {
                    onUpdateElement(el.id, (prev) => ({ ...prev, name: renameDraft.trim() }));
                  }
                  setRenamingId(null);
                }}
                className="flex-1 min-w-0 px-1.5 py-0.5 text-xs bg-white border border-blue-500 rounded"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={(e) => onSelectElements([el.id], multiSelectMode || e.shiftKey)}
              onDoubleClick={() => {
                skipBlurCommitRef.current = false;
                setRenamingId(el.id);
                setRenameDraft(el.name);
              }}
              className="flex-1 min-w-0 py-1.5 text-left flex items-center gap-1.5 cursor-pointer"
            >
              {multiSelectMode && (
                <span
                  className={`w-3.5 h-3.5 rounded-xs border flex items-center justify-center shrink-0 ${
                    isSelected ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-300 bg-white'
                  }`}
                >
                  {isSelected && <span className="text-[9px] font-bold">✓</span>}
                </span>
              )}
              <span className="text-xs font-medium truncate">{el.name}</span>
            </button>
          )}

          {/* Compact status indicators when locked/hidden */}
          {!isRenaming && (
            <div className="flex items-center shrink-0">
              {el.locked && <Lock className="w-3 h-3 text-amber-600 mr-1" />}
              {!el.visible && <EyeOff className="w-3 h-3 text-slate-400 mr-1" />}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setNestPickerId(null);
                  setMenuLayerId(isMenuOpen ? null : el.id);
                }}
                aria-label={`Layer actions for ${el.name}`}
                className="w-8 h-8 rounded-md hover:bg-slate-200/80 text-slate-500 flex items-center justify-center cursor-pointer"
              >
                <MoreVertical className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Inline Layer Action Drawer (never overflows narrow panel) */}
        {isMenuOpen && (
          <div
            className="mx-2 mb-1.5 p-2 rounded-lg border border-slate-200 bg-white shadow-sm space-y-1.5 text-[11px]"
            style={{ marginLeft: 8 + indentPx }}
          >
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => {
                  skipBlurCommitRef.current = false;
                  setRenamingId(el.id);
                  setRenameDraft(el.name);
                  setMenuLayerId(null);
                }}
                className="h-8 px-2 rounded hover:bg-slate-100 flex items-center gap-1.5 text-slate-700 cursor-pointer"
              >
                <Pencil className="w-3 h-3" /> Rename
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateElement(el.id, (prev) => ({ ...prev, visible: !prev.visible }));
                  setMenuLayerId(null);
                }}
                className="h-8 px-2 rounded hover:bg-slate-100 flex items-center gap-1.5 text-slate-700 cursor-pointer"
              >
                {el.visible ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                {el.visible ? 'Hide' : 'Show'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateElement(el.id, (prev) => ({ ...prev, locked: !prev.locked }));
                  setMenuLayerId(null);
                }}
                className="h-8 px-2 rounded hover:bg-slate-100 flex items-center gap-1.5 text-slate-700 cursor-pointer"
              >
                {el.locked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                {el.locked ? 'Unlock' : 'Lock'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDuplicateElement(el.id);
                  setMenuLayerId(null);
                }}
                className="h-8 px-2 rounded hover:bg-slate-100 flex items-center gap-1.5 text-slate-700 cursor-pointer"
              >
                <Copy className="w-3 h-3" /> Duplicate
              </button>
              <button
                type="button"
                onClick={() => onLayerOrder(el.id, 'forward')}
                className="h-8 px-2 rounded hover:bg-slate-100 flex items-center gap-1.5 text-slate-700 cursor-pointer"
              >
                <ArrowUp className="w-3 h-3" /> Forward
              </button>
              <button
                type="button"
                onClick={() => onLayerOrder(el.id, 'backward')}
                className="h-8 px-2 rounded hover:bg-slate-100 flex items-center gap-1.5 text-slate-700 cursor-pointer"
              >
                <ArrowDown className="w-3 h-3" /> Backward
              </button>
              {containers.some((c) => c.id !== el.id) && (
                <button
                  type="button"
                  onClick={() => setNestPickerId(isNesting ? null : el.id)}
                  className="h-8 px-2 rounded hover:bg-slate-100 flex items-center gap-1.5 text-slate-700 cursor-pointer"
                >
                  <FolderInput className="w-3 h-3" /> Nest in...
                </button>
              )}
              {el.parentId && (
                <button
                  type="button"
                  onClick={() => {
                    onReparentElement(el.id, null);
                    setMenuLayerId(null);
                  }}
                  className="h-8 px-2 rounded hover:bg-slate-100 flex items-center gap-1.5 text-slate-700 cursor-pointer"
                >
                  <FolderOutput className="w-3 h-3" /> To Root
                </button>
              )}
              {!el.locked && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteElement(el.id);
                    setMenuLayerId(null);
                  }}
                  className="h-8 px-2 rounded hover:bg-rose-50 flex items-center gap-1.5 text-rose-600 col-span-2 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> Delete Layer
                </button>
              )}
            </div>
            {isNesting && (
              <div className="pt-1.5 border-t border-slate-100 space-y-1">
                <div className="text-[10px] font-semibold text-slate-500">Choose container parent:</div>
                {containers
                  .filter((c) => c.id !== el.id)
                  .map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        onReparentElement(el.id, c.id);
                        setNestPickerId(null);
                        setMenuLayerId(null);
                      }}
                      className="w-full text-left px-2 py-1 rounded hover:bg-blue-50 text-slate-700 truncate cursor-pointer"
                    >
                      {c.name} ({c.type})
                    </button>
                  ))}
              </div>
            )}
          </div>
        )}

        {hasKids && !isCollapsed && <div>{node.children.map(renderLayerNode)}</div>}
      </div>
    );
  };

  const handleMediaUpload = (file?: File | null) => {
    if (!file || !file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) return;
      onAddElement('image', activeInsertParentId, {
        name: file.name.replace(/\.[^.]+$/, ''),
        content: {
          title: file.name.replace(/\.[^.]+$/, ''),
          subtitle: 'Uploaded image',
          imageUrl: dataUrl,
        },
        frame: { x: 24, y: 24, width: 420, height: 260 },
      });
      if (isSheet) closePanel();
    };
    reader.readAsDataURL(file);
  };

  const toggleCategory = (cat: ComponentPaletteCategory) => {
    setOpenCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const panelBody = (
    <div
      className={
        isSheet
          ? 'bg-white text-slate-900 rounded-t-2xl border-t border-slate-300 shadow-2xl flex flex-col max-h-[78dvh] w-full safe-bottom-pad'
          : isOverlay
          ? 'bg-white text-slate-900 border-r border-slate-200 shadow-2xl flex flex-col h-full relative'
          : 'bg-white text-slate-900 border-r border-slate-200 flex flex-col h-full shrink-0 relative'
      }
      style={!isSheet ? { width: Math.min(workspace.leftWidth, viewportWidth - 48) } : undefined}
    >
      {isSheet && (
        <div className="pt-2 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-300" />
        </div>
      )}

      {/* Figma-style Primary 3-Tab Header */}
      <div className="min-h-[44px] px-2 border-b border-slate-200 flex items-center justify-between gap-1 shrink-0">
        <div className="flex items-center gap-0.5 flex-1 min-w-0">
          {(
            [
              { id: 'layers', section: 'layers' as LeftNavSection, label: 'Layers' },
              { id: 'assets', section: 'components' as LeftNavSection, label: 'Assets' },
              { id: 'design', section: 'design_system' as LeftNavSection, label: 'Design' },
            ] as const
          ).map((t) => {
            const active = primaryTab === t.id;
            return (
              <button
                data-touch-target
                key={t.id}
                type="button"
                onClick={() => onUpdateWorkspace({ leftSection: t.section })}
                className={`h-9 px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  active ? 'text-slate-950 bg-slate-100' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        <button
          data-touch-target
          type="button"
          onClick={closePanel}
          aria-label="Close left panel"
          className="h-8 w-8 rounded-md hover:bg-slate-100 text-slate-500 flex items-center justify-center shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 min-h-0 overflow-y-auto studio-scroll">
        {/* TAB 1: LAYERS & PAGES */}
        {primaryTab === 'layers' && (
          <div className="divide-y divide-slate-200">
            {/* Collapsible Pages Section (Figma Desktop layout) */}
            <div className="p-2.5">
              <div className="flex items-center justify-between gap-1 mb-1">
                <button
                  type="button"
                  onClick={() => setPagesExpanded((v) => !v)}
                  className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  {pagesExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  <span>Pages ({project.pages.length})</span>
                </button>
                <button
                  type="button"
                  onClick={onAddPage}
                  title="Add Page"
                  aria-label="Add Page"
                  className="h-7 w-7 rounded hover:bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              {pagesExpanded && (
                <div className="space-y-0.5 max-h-36 overflow-y-auto studio-scroll">
                  {orderedPages.map((pg) => {
                    const isActive = pg.id === activePage.id;
                    return (
                      <button
                        key={pg.id}
                        type="button"
                        onClick={() => onSelectPage(pg.id)}
                        className={`w-full min-h-[32px] px-2 rounded-md text-xs flex items-center justify-between gap-2 text-left cursor-pointer ${
                          isActive
                            ? 'bg-blue-50 text-blue-800 font-semibold'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          {pg.isHome ? <Home className="w-3 h-3 shrink-0 text-blue-600" /> : <FileText className="w-3 h-3 shrink-0 opacity-50" />}
                          <span className="truncate">{pg.name}</span>
                        </span>
                        <span className="text-[10px] font-mono text-slate-400 tabular-nums shrink-0">
                          {pg.elements.length}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Layers Tree Section */}
            <div className="p-2.5 space-y-2">
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={layerQuery}
                    onChange={(e) => setLayerQuery(e.target.value)}
                    placeholder="Filter layers..."
                    className="w-full h-8 pl-8 pr-2 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setMultiSelectMode((v) => !v)}
                  title="Toggle touch multi-select"
                  aria-label="Toggle multi-select"
                  className={`h-8 w-8 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer ${
                    multiSelectMode
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'border-slate-200 bg-white text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'visible', label: 'Visible' },
                    { id: 'locked', label: 'Locked' },
                    { id: 'containers', label: 'Containers' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setLayerFilter(f.id)}
                    className={`px-2 py-1 rounded text-[10px] font-semibold cursor-pointer whitespace-nowrap ${
                      layerFilter === f.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {layerTree.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No layers on this screen yet. Open <strong>Assets</strong> to add components.
                </div>
              ) : (
                <div
                  className="space-y-0.5"
                  onDragOver={(e) => {
                    if (e.dataTransfer.types.includes('application/x-forma-layer-id')) e.preventDefault();
                  }}
                  onDrop={(e) => {
                    const draggedId = e.dataTransfer.getData('application/x-forma-layer-id');
                    if (draggedId) {
                      e.preventDefault();
                      onReparentElement(draggedId, null);
                    }
                  }}
                >
                  {layerTree.map(renderLayerNode)}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: ASSETS & COMPONENTS */}
        {primaryTab === 'assets' && (
          <div className="p-2.5 space-y-3">
            {/* Sub-tabs */}
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
              {(
                [
                  { id: 'components', label: 'Blocks' },
                  { id: 'sections', label: 'Sections' },
                  { id: 'saved', label: `Saved (${project.reusableComponents.length})` },
                  { id: 'templates', label: 'Templates' },
                  { id: 'media', label: 'Media' },
                ] as const
              ).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setAssetsSub(sub.id)}
                  className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                    assetsSub === sub.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>

            {activeInsertParentId && assetsSub === 'components' && (
              <div className="px-2.5 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-[11px] text-blue-800">
                Inserting inside <strong>{singleSelectedElement?.name}</strong>
              </div>
            )}

            {assetsSub === 'components' && (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={paletteQuery}
                    onChange={(e) => setPaletteQuery(e.target.value)}
                    placeholder="Search 40+ UI components..."
                    className="w-full h-8 pl-8 pr-2 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                {PALETTE_CATEGORIES.map((category) => {
                  const items = filteredPalette.filter((item) => item.category === category);
                  if (items.length === 0) return null;
                  const isOpen = paletteQuery.trim().length > 0 || openCategories.has(category);
                  return (
                    <div key={category} className="border border-slate-200 rounded-lg overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleCategory(category)}
                        className="w-full min-h-[34px] px-2.5 bg-slate-50 hover:bg-slate-100 flex items-center justify-between text-[11px] font-bold text-slate-700 cursor-pointer"
                      >
                        <span>{category}</span>
                        <span className="flex items-center gap-1 text-[10px] font-mono text-slate-400">
                          {items.length}
                          {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                        </span>
                      </button>
                      {isOpen && (
                        <div className="p-1.5 grid grid-cols-2 gap-1.5 bg-white">
                          {items.map((item) => (
                            <button
                              key={item.type}
                              type="button"
                              draggable={!isSheet}
                              onDragStart={(e) => {
                                e.dataTransfer.setData('application/x-forma-element', item.type);
                                e.dataTransfer.effectAllowed = 'copy';
                              }}
                              onClick={() => {
                                onAddElement(item.type, activeInsertParentId);
                                if (isSheet) closePanel();
                              }}
                              className="min-h-[40px] px-2 py-1.5 rounded-lg border border-slate-200 hover:border-blue-500 hover:bg-blue-50/40 text-left text-[11px] font-medium text-slate-800 transition-colors cursor-pointer"
                            >
                              <div className="truncate">{item.label}</div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {assetsSub === 'sections' && (
              <div className="space-y-2">
                {SECTION_LIBRARY.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => {
                      onInsertSectionBlock(sec.id);
                      if (isSheet) closePanel();
                    }}
                    className="w-full p-2.5 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-blue-50/30 text-left transition-colors cursor-pointer space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">{sec.name}</span>
                      <LayoutTemplate className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </div>
                    <p className="text-[11px] text-slate-500 m-0 leading-snug">{sec.description}</p>
                    <span className="text-[10px] font-mono text-slate-400">{sec.category}</span>
                  </button>
                ))}
              </div>
            )}

            {assetsSub === 'saved' && (
              <div className="space-y-2.5">
                {singleSelectedElement && !singleSelectedElement.sourceComponentId && (
                  <button
                    type="button"
                    onClick={() =>
                      onSaveReusableComponent(
                        singleSelectedElement.id,
                        singleSelectedElement.name,
                        'Custom'
                      )
                    }
                    className="w-full min-h-[38px] px-3 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Component className="w-3.5 h-3.5" />
                    <span className="truncate">Save &ldquo;{singleSelectedElement.name}&rdquo;</span>
                  </button>
                )}

                {project.reusableComponents.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400">
                    No reusable components yet. Select any layer and save it as a master component.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {project.reusableComponents.map((comp) => (
                      <div
                        key={comp.id}
                        className="p-2.5 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onInsertReusableComponent(comp.id);
                            if (isSheet) closePanel();
                          }}
                          className="flex-1 min-w-0 text-left cursor-pointer"
                        >
                          <div className="text-xs font-semibold text-purple-900 truncate flex items-center gap-1.5">
                            <Component className="w-3 h-3 text-purple-600 shrink-0" />
                            <span className="truncate">{comp.name}</span>
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                            {comp.category} · {comp.template.type}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteReusableComponent(comp.id)}
                          aria-label={`Delete ${comp.name}`}
                          className="h-8 w-8 rounded-md hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {assetsSub === 'templates' && (
              <div className="space-y-3">
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Artboard Orientation
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {(['portrait', 'landscape'] as const).map((ori) => (
                      <button
                        key={ori}
                        type="button"
                        onClick={() => onUpdateMetadata({ orientation: ori })}
                        className={`h-8 rounded-md text-xs font-semibold capitalize cursor-pointer ${
                          (project.metadata.orientation || 'landscape') === ori
                            ? 'bg-slate-900 text-white'
                            : 'bg-white border border-slate-200 text-slate-700'
                        }`}
                      >
                        {ori}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  {TEMPLATE_ITEMS.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        onApplyWireframeTemplate(tpl.id);
                        if (isSheet) closePanel();
                      }}
                      className="w-full p-2.5 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-blue-50/30 text-left cursor-pointer"
                    >
                      <div className="text-xs font-semibold text-slate-900">{tpl.label}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{tpl.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {assetsSub === 'media' && (
              <div className="space-y-3">
                <input
                  ref={mediaInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    handleMediaUpload(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => mediaInputRef.current?.click()}
                  className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-dashed border-slate-300 hover:border-blue-500 hover:bg-blue-50/30 text-xs font-semibold text-slate-700 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-blue-600" />
                  <span>Upload Local Image</span>
                </button>
                <div className="space-y-2">
                  {CURATED_MEDIA_ASSETS.map((asset) => (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => {
                        onAddElement('image', activeInsertParentId, {
                          name: asset.title,
                          content: {
                            title: asset.title,
                            subtitle: asset.subtitle,
                            imageUrl: asset.url,
                          },
                          frame: { x: 24, y: 24, width: 480, height: 290 },
                        });
                        if (isSheet) closePanel();
                      }}
                      className="w-full rounded-xl border border-slate-200 hover:border-blue-500 overflow-hidden text-left bg-white cursor-pointer"
                    >
                      <div className="aspect-[16/9] bg-slate-100 overflow-hidden">
                        <img src={asset.url} alt={asset.title} className="w-full h-full object-cover" />
                      </div>
                      <div className="p-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 truncate">{asset.title}</div>
                          <div className="text-[10px] text-slate-500 truncate">{asset.category}</div>
                        </div>
                        <ImageIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: DESIGN SYSTEM & BRIEF */}
        {primaryTab === 'design' && (
          <div className="p-3 space-y-4 text-xs">
            <div className="space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Design System Preset
              </div>
              <select
                value={project.designSystem.baseSystem}
                onChange={(e) => onSetDesignSystem(e.target.value as BaseDesignSystem)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-medium"
              >
                {(Object.keys(DESIGN_SYSTEM_PRESETS) as BaseDesignSystem[]).map((key) => (
                  <option key={key} value={key}>
                    {DESIGN_SYSTEM_PRESETS[key].name} ({DESIGN_SYSTEM_PRESETS[key].vendor})
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-lg">
                {(['light', 'dark'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdateDesignSystem({ themeMode: mode })}
                    className={`h-8 rounded-md text-xs font-semibold capitalize cursor-pointer ${
                      project.designSystem.themeMode === mode
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    {mode} Theme
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Color Tokens
              </div>
              <ColorTokenField
                label="Primary Brand"
                value={project.designSystem.primaryColor}
                designSystem={project.designSystem}
                onChangeColor={(hex) => onUpdateDesignSystem({ primaryColor: hex })}
                onToggleSavedColor={onToggleSavedColor}
                onRecordRecentColor={onRecordRecentColor}
              />
              <ColorTokenField
                label="Secondary"
                value={project.designSystem.secondaryColor}
                designSystem={project.designSystem}
                onChangeColor={(hex) => onUpdateDesignSystem({ secondaryColor: hex })}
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
              <ColorTokenField
                label="Surface"
                value={project.designSystem.surfaceColor || '#FFFFFF'}
                designSystem={project.designSystem}
                onChangeColor={(hex) => onUpdateDesignSystem({ surfaceColor: hex })}
                onToggleSavedColor={onToggleSavedColor}
                onRecordRecentColor={onRecordRecentColor}
              />
              <ColorTokenField
                label="Canvas Background"
                value={project.designSystem.backgroundColor || '#F8FAFC'}
                designSystem={project.designSystem}
                onChangeColor={(hex) => onUpdateDesignSystem({ backgroundColor: hex })}
                onToggleSavedColor={onToggleSavedColor}
                onRecordRecentColor={onRecordRecentColor}
              />
              <ColorTokenField
                label="Border"
                value={project.designSystem.borderColor || '#E2E8F0'}
                designSystem={project.designSystem}
                onChangeColor={(hex) => onUpdateDesignSystem({ borderColor: hex })}
                onToggleSavedColor={onToggleSavedColor}
                onRecordRecentColor={onRecordRecentColor}
              />
            </div>

            <div className="space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Typography &amp; Geometry
              </div>
              <label className="block space-y-1">
                <span className="text-[11px] text-slate-600">Font Family</span>
                <select
                  value={project.designSystem.fontFamily}
                  onChange={(e) => onUpdateDesignSystem({ fontFamily: e.target.value as FontFamilyOption })}
                  className="w-full h-9 px-2 rounded-lg border border-slate-300 bg-white text-xs"
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-[11px] text-slate-600">
                  <span>Corner Radius</span>
                  <span className="font-mono tabular-nums">{project.designSystem.radius}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={24}
                  value={project.designSystem.radius}
                  onChange={(e) => onUpdateDesignSystem({ radius: Number(e.target.value) })}
                  className="w-full accent-blue-600"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-600">Shadow</span>
                  <select
                    value={project.designSystem.shadow}
                    onChange={(e) => onUpdateDesignSystem({ shadow: e.target.value as ShadowLevel })}
                    className="w-full h-8 px-2 rounded border border-slate-300 bg-white text-xs"
                  >
                    <option value="none">None</option>
                    <option value="subtle">Subtle</option>
                    <option value="medium">Medium</option>
                    <option value="elevated">Elevated</option>
                    <option value="brutalist">Brutalist</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-600">Spacing Unit</span>
                  <select
                    value={project.designSystem.spacingUnit}
                    onChange={(e) => onUpdateDesignSystem({ spacingUnit: Number(e.target.value) })}
                    className="w-full h-8 px-2 rounded border border-slate-300 bg-white text-xs tabular-nums"
                  >
                    <option value={4}>4 px</option>
                    <option value={6}>6 px</option>
                    <option value={8}>8 px</option>
                    <option value={12}>12 px</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Visual Styles
              </div>
              <div className="flex flex-wrap gap-1.5">
                {VISUAL_STYLES.map((st) => {
                  const active = project.designSystem.visualStyles.includes(st.id);
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        const prev = project.designSystem.visualStyles;
                        const next = active ? prev.filter((v) => v !== st.id) : [...prev, st.id];
                        onUpdateDesignSystem({
                          visualStyles: next.length > 0 ? next : ['minimalism'],
                        });
                      }}
                      className={`px-2.5 py-1 rounded-md border text-[11px] font-medium cursor-pointer ${
                        active
                          ? 'bg-blue-600 border-blue-600 text-white'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Project Info
              </div>
              <input
                type="text"
                value={project.metadata.name}
                onChange={(e) => onUpdateMetadata({ name: e.target.value })}
                placeholder="Project name"
                className="w-full h-8 px-2.5 rounded border border-slate-300 bg-white text-xs font-medium"
              />
              <textarea
                rows={2}
                value={project.metadata.description}
                onChange={(e) => onUpdateMetadata({ description: e.target.value })}
                placeholder="Short project description..."
                className="w-full p-2 rounded border border-slate-300 bg-white text-xs"
              />
              <div className="flex flex-col gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={onOpenHandoff}
                  className="w-full h-9 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Open Validation &amp; Handoff</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>App Settings &amp; Backups</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Non-overlapping desktop right resize strip */}
      {!isSheet && (
        <div
          onPointerDown={startResize}
          className="absolute top-0 bottom-0 -right-1 w-2 cursor-col-resize hover:bg-blue-500/30 transition-colors z-10"
          title="Drag to resize panel"
        />
      )}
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
      <div className="fixed inset-0 z-40 bg-slate-950/35 flex justify-start" onClick={closePanel}>
        <div className="h-full" onClick={(e) => e.stopPropagation()}>
          {panelBody}
        </div>
      </div>
    );
  }

  return panelBody;
};
