import React, { useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Component,
  CopyPlus,
  Eye,
  EyeOff,
  FileCode2,
  FileText,
  FolderKanban,
  GitBranch,
  Group,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  LayoutTemplate,
  Lock,
  Maximize2,
  Moon,
  MousePointer2,
  Palette,
  PanelLeftClose,
  Plus,
  Search,
  Settings,
  Sun,
  Trash2,
  Ungroup,
  Unlock,
  X,
} from 'lucide-react';
import {
  BaseDesignSystem,
  CanvasElement,
  FontFamilyOption,
  LeftNavSection,
  ProjectState,
  ResponsiveStrategy,
  ScreenOrientation,
  SitemapPage,
  TargetPlatform,
  VisualStyleId,
  WorkspaceState,
} from '../types/studio';
import { DESIGN_SYSTEM_PRESETS, ELEMENT_PALETTE } from '../utils/defaults';
import { StudioAction } from '../utils/studioReducer';
import { PanelPresentation } from '../utils/workspaceLayout';
import { bindCancelablePointerSession } from '../utils/pointerSession';
import { SOMALI_ERROR_MESSAGES } from '../utils/validationMessages';
import { HelpHint } from './HelpHint';

interface LeftNavigationPanelProps {
  presentation: PanelPresentation;
  project: ProjectState;
  activePage: SitemapPage;
  selectedElements: CanvasElement[];
  workspace: WorkspaceState;
  dispatch: React.Dispatch<StudioAction>;
  onUpdateWorkspace: (patch: Partial<WorkspaceState>) => void;
  onOpenHandoff: () => void;
}

const NAV_ITEMS: {
  id: LeftNavSection;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'select', label: 'Select', desc: 'Align, group & edit tools', icon: MousePointer2 },
  { id: 'layers', label: 'Layers', desc: 'Element order & locks', icon: Layers },
  { id: 'components', label: 'Components', desc: 'Blocks & reusable library', icon: Component },
  { id: 'assets', label: 'Assets', desc: 'Media frames & swatches', icon: ImageIcon },
  { id: 'templates', label: 'Templates', desc: 'Layouts & screen size', icon: LayoutTemplate },
  { id: 'pages', label: 'Pages', desc: 'Screens & navigation', icon: FileText },
  { id: 'user_flow', label: 'User Flow', desc: 'Page journey links', icon: GitBranch },
  { id: 'wireframes', label: 'Wireframes', desc: 'Structural skeleton', icon: LayoutGrid },
  { id: 'design_system', label: 'Design System', desc: 'Colors, fonts & tokens', icon: Palette },
  { id: 'settings', label: 'Project Settings', desc: 'Brief, platform & export', icon: Settings },
];

const CURATED_MEDIA_ASSETS = [
  {
    id: 'asset_analytics',
    title: 'Product Analytics Banner',
    subtitle: 'Dashboard Illustration',
    url: 'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1E3A8A"/><stop offset="100%" stop-color="#0D9488"/></linearGradient></defs><rect width="800" height="450" fill="url(#g1)"/><rect x="60" y="70" width="680" height="310" rx="18" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.28)"/><rect x="100" y="120" width="190" height="80" rx="12" fill="rgba(255,255,255,0.2)"/><rect x="310" y="120" width="190" height="80" rx="12" fill="rgba(255,255,255,0.2)"/><rect x="520" y="120" width="180" height="80" rx="12" fill="rgba(255,255,255,0.2)"/><path d="M100 330 L210 270 L320 295 L440 230 L560 250 L690 190" fill="none" stroke="#93C5FD" stroke-width="8" stroke-linecap="round"/></svg>`
      ),
  },
  {
    id: 'asset_editorial',
    title: 'Editorial Gradient Studio',
    subtitle: 'Hero Showcase Artwork',
    url: 'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><defs><linearGradient id="g2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#312E81"/><stop offset="55%" stop-color="#6D28D9"/><stop offset="100%" stop-color="#EC4899"/></linearGradient></defs><rect width="800" height="450" fill="url(#g2)"/><circle cx="620" cy="140" r="140" fill="rgba(255,255,255,0.14)"/><circle cx="220" cy="340" r="120" fill="rgba(255,255,255,0.1)"/><rect x="110" y="140" width="380" height="170" rx="20" fill="rgba(15,23,42,0.45)" stroke="rgba(255,255,255,0.35)"/></svg>`
      ),
  },
  {
    id: 'asset_commerce',
    title: 'Minimal Product Stage',
    subtitle: 'Storefront Display',
    url: 'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><defs><linearGradient id="g3" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0F172A"/><stop offset="100%" stop-color="#0F766E"/></linearGradient></defs><rect width="800" height="450" fill="url(#g3)"/><rect x="240" y="75" width="320" height="300" rx="28" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.3)"/><circle cx="400" cy="225" r="78" fill="rgba(255,255,255,0.22)"/></svg>`
      ),
  },
];

const VISUAL_STYLE_LIST: { id: VisualStyleId; label: string }[] = [
  { id: 'minimalism', label: 'Minimalism' },
  { id: 'glassmorphism', label: 'Glass' },
  { id: 'neumorphism', label: 'Soft UI' },
  { id: 'flat', label: 'Flat' },
  { id: 'bento', label: 'Bento' },
  { id: 'dark_ui', label: 'Dark UI' },
];

const FONT_LIST: FontFamilyOption[] = [
  'Plus Jakarta Sans',
  'Inter',
  'Roboto',
  'JetBrains Mono',
  'Playfair Display',
  'System UI',
];

export const LeftNavigationPanel: React.FC<LeftNavigationPanelProps> = ({
  presentation,
  project,
  activePage,
  selectedElements,
  workspace,
  dispatch,
  onUpdateWorkspace,
  onOpenHandoff,
}) => {
  const [componentSearch, setComponentSearch] = useState('');
  const [showSaveComp, setShowSaveComp] = useState(false);
  const [saveCompName, setSaveCompName] = useState('');
  const [compNameError, setCompNameError] = useState<string | null>(null);
  const [newPageName, setNewPageName] = useState('');

  const selectedIds = selectedElements.map((el) => el.id);
  const sortedLayers = [...activePage.elements].sort((a, b) => b.zIndex - a.zIndex);
  const orientation = project.metadata.orientation || 'landscape';

  const handleNavClick = (section: LeftNavSection) => {
    if (!workspace.leftOpen) {
      onUpdateWorkspace({
        leftOpen: true,
        leftSection: section,
        isFullscreenCanvas: false,
      });
    } else if (workspace.leftSection === section) {
      onUpdateWorkspace({ leftOpen: false });
    } else {
      onUpdateWorkspace({ leftSection: section });
    }
  };

  const startResizeLeft = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const origWidth = workspace.leftWidth;

    const onMove = (ev: PointerEvent) => {
      const next = Math.max(216, Math.min(380, origWidth + (ev.clientX - startX)));
      onUpdateWorkspace({ leftWidth: next });
    };
    bindCancelablePointerSession(window, onMove, () => onUpdateWorkspace({ leftWidth: origWidth }));
  };

  return (
    <div className="flex shrink-0 h-full relative z-30">
      {/* Primary Icon Rail (Compact 48px when collapsed, or labeled rail when expanded on desktop) */}
      <nav
        aria-label="Workspace Navigation"
        className={`bg-slate-900 text-slate-300 border-r border-slate-800 flex flex-col justify-between py-2 shrink-0 transition-all ${
          workspace.leftOpen ? 'w-12 sm:w-[138px]' : 'w-12'
        }`}
      >
        <div className="space-y-0.5 px-1.5 overflow-y-auto studio-scroll">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = workspace.leftOpen && workspace.leftSection === item.id;
            return (
              <button data-touch-target
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                title={`${item.label} — ${item.desc}`}
                className={`w-full min-h-[44px] rounded-lg px-2 py-2 flex items-center gap-2 text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0 mx-auto sm:mx-0" />
                {workspace.leftOpen && (
                  <span className="hidden sm:inline text-[11px] font-medium truncate">{item.label}</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="px-1.5 pt-2 border-t border-slate-800 hidden sm:block">
          <button data-touch-target
            type="button"
            onClick={() => onUpdateWorkspace({ leftOpen: !workspace.leftOpen })}
            title={workspace.leftOpen ? 'Collapse navigation to icons' : 'Expand navigation'}
            className="w-full min-h-[44px] min-w-[44px] rounded-lg px-2 py-2 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-white flex items-center gap-2 cursor-pointer"
          >
            <PanelLeftClose className="w-3.5 h-3.5 shrink-0" />
            {workspace.leftOpen && <span className="truncate">Collapse</span>}
          </button>
        </div>
      </nav>

      {/* Expandable + Resizable Contextual Drawer */}
      {workspace.leftOpen && (
        <aside
          style={{
            width: presentation === 'sheet'
              ? Math.min(workspace.leftWidth, Math.max(280, window.innerWidth * 0.86))
              : workspace.leftWidth,
            ...(presentation !== 'docked'
              ? { left: presentation === 'overlay' || window.innerWidth >= 640 ? 138 : 48 }
              : {}),
          }}
          className={`bg-white border-r border-slate-200 flex flex-col shrink-0 ${
            presentation === 'docked'
              ? 'relative h-full shadow-none z-30'
              : 'absolute top-0 bottom-0 h-full shadow-2xl z-50'
          }`}
        >
          {/* Drawer Header */}
          <div className="px-3.5 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <div className="font-display font-bold text-xs text-slate-900 truncate">
                {NAV_ITEMS.find((i) => i.id === workspace.leftSection)?.label}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {NAV_ITEMS.find((i) => i.id === workspace.leftSection)?.desc}
              </div>
            </div>
            <button data-touch-target
              type="button"
              onClick={() => onUpdateWorkspace({ leftOpen: false })}
              title="Close Left Panel"
              className="min-h-[44px] min-w-[44px] p-2 rounded flex items-center justify-center hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto studio-scroll p-3 space-y-3 text-xs">
            {/* 1. SELECT SECTION */}
            {workspace.leftSection === 'select' && (
              <div className="space-y-3">
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                  <div className="font-semibold text-slate-800">
                    {selectedElements.length === 0
                      ? 'No Elements Selected'
                      : selectedElements.length === 1
                      ? selectedElements[0].name
                      : `${selectedElements.length} Elements Selected`}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Hold Shift + Click to multi-select elements on the Canvas, or use quick actions below.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button data-touch-target
                    type="button"
                    onClick={() =>
                      dispatch({
                        type: 'SELECT_ELEMENTS',
                        ids: activePage.elements.map((e) => e.id),
                      })
                    }
                    className="py-1.5 px-2 rounded border border-slate-200 bg-white hover:bg-slate-50 font-medium text-[11px]"
                  >
                    Select All ({activePage.elements.length})
                  </button>
                  <button data-touch-target
                    type="button"
                    onClick={() => dispatch({ type: 'CLEAR_SELECTION' })}
                    className="py-1.5 px-2 rounded border border-slate-200 bg-white hover:bg-slate-50 font-medium text-[11px]"
                  >
                    Clear Selection
                  </button>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-slate-100">
                  <span className="text-[11px] font-semibold text-slate-700 block">Alignment</span>
                  <div className="grid grid-cols-6 gap-1">
                    {(
                      [
                        { a: 'left', icon: AlignStartVertical, title: 'Align Left' },
                        { a: 'center', icon: AlignCenterVertical, title: 'Align Center' },
                        { a: 'right', icon: AlignEndVertical, title: 'Align Right' },
                        { a: 'top', icon: AlignStartHorizontal, title: 'Align Top' },
                        { a: 'middle', icon: AlignCenterHorizontal, title: 'Align Middle' },
                        { a: 'bottom', icon: AlignEndHorizontal, title: 'Align Bottom' },
                      ] as const
                    ).map((btn) => {
                      const Icon = btn.icon;
                      return (
                        <button data-touch-target
                          key={btn.a}
                          type="button"
                          disabled={selectedIds.length === 0}
                          onClick={() => dispatch({ type: 'ALIGN_SELECTED', alignment: btn.a })}
                          title={btn.title}
                          className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-35 flex items-center justify-center"
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-100">
                  <button data-touch-target
                    type="button"
                    disabled={selectedIds.length < 2}
                    onClick={() => dispatch({ type: 'GROUP_SELECTED' })}
                    className="py-1.5 px-2 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-35 flex items-center justify-center gap-1 text-[11px] font-medium"
                  >
                    <Group className="w-3.5 h-3.5" />
                    <span>Group</span>
                  </button>
                  <button data-touch-target
                    type="button"
                    disabled={selectedIds.length === 0}
                    onClick={() => dispatch({ type: 'UNGROUP_SELECTED' })}
                    className="py-1.5 px-2 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-35 flex items-center justify-center gap-1 text-[11px] font-medium"
                  >
                    <Ungroup className="w-3.5 h-3.5" />
                    <span>Ungroup</span>
                  </button>
                  <button data-touch-target
                    type="button"
                    disabled={selectedIds.length === 0}
                    onClick={() => dispatch({ type: 'DUPLICATE_SELECTED' })}
                    className="py-1.5 px-2 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-35 flex items-center justify-center gap-1 text-[11px] font-medium"
                  >
                    <CopyPlus className="w-3.5 h-3.5" />
                    <span>Duplicate</span>
                  </button>
                  <button data-touch-target
                    type="button"
                    disabled={selectedIds.length === 0}
                    onClick={() => dispatch({ type: 'DELETE_SELECTED' })}
                    className="py-1.5 px-2 rounded border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-35 flex items-center justify-center gap-1 text-[11px] font-medium"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            )}

            {/* 2. LAYERS SECTION */}
            {workspace.leftSection === 'layers' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between pb-1">
                  <span className="text-[11px] font-semibold text-slate-600 inline-flex items-center gap-1">
                    <span>Layer Stack ({sortedLayers.length})</span>
                    <HelpHint helpId="z_index" />
                  </span>
                </div>
                {sortedLayers.length === 0 ? (
                  <div className="text-xs text-slate-500 text-center py-6">No layers on {activePage.name} yet.</div>
                ) : (
                  sortedLayers.map((el) => {
                    const sel = selectedIds.includes(el.id);
                    return (
                      <div
                        key={el.id}
                        role="group"
                        aria-label={`Layer actions for ${el.name}`}
                        className={`px-2.5 py-2 rounded-lg border text-xs flex items-center justify-between gap-1.5 ${
                          sel ? 'border-blue-600 bg-blue-50/70' : 'border-slate-200 bg-white'
                        }`}
                      >
                        <button data-touch-target
                          type="button"
                          aria-pressed={sel}
                          aria-label={`Select layer ${el.name}`}
                          onClick={(e) => {
                            dispatch({ type: 'SELECT_ELEMENTS', ids: [el.id], append: e.shiftKey });
                            onUpdateWorkspace({ selectionTarget: 'element' });
                          }}
                          className="min-w-0 min-h-[44px] flex-1 flex flex-col justify-center text-left rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                        >
                          <div className="font-medium text-slate-900 truncate">{el.name}</div>
                          <div className="text-[10px] font-mono text-slate-400 tabular-nums">
                            {el.type} · z:{el.zIndex}
                          </div>
                        </button>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button data-touch-target
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              dispatch({ type: 'LAYER_ORDER', id: el.id, direction: 'forward' });
                            }}
                            title="Bring forward"
                            aria-label={`Bring ${el.name} forward`}
                            className="min-h-[44px] min-w-[44px] p-1 flex items-center justify-center text-slate-400 hover:text-slate-800"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button data-touch-target
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              dispatch({ type: 'LAYER_ORDER', id: el.id, direction: 'backward' });
                            }}
                            title="Send backward"
                            aria-label={`Send ${el.name} backward`}
                            className="min-h-[44px] min-w-[44px] p-1 flex items-center justify-center text-slate-400 hover:text-slate-800"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button data-touch-target
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              dispatch({
                                type: 'UPDATE_ELEMENTS',
                                ids: [el.id],
                                updater: (item) => ({ ...item, visible: !item.visible }),
                              });
                            }}
                            title="Toggle visibility"
                            aria-label={`${el.visible ? 'Hide' : 'Show'} ${el.name}`}
                            className="min-h-[44px] min-w-[44px] p-1 flex items-center justify-center text-slate-400 hover:text-slate-800"
                          >
                            {el.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3 text-amber-600" />}
                          </button>
                          <button data-touch-target
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              dispatch({
                                type: 'UPDATE_ELEMENTS',
                                ids: [el.id],
                                updater: (item) => ({ ...item, locked: !item.locked }),
                              });
                            }}
                            title="Lock / Unlock"
                            aria-label={`${el.locked ? 'Unlock' : 'Lock'} ${el.name}`}
                            className="min-h-[44px] min-w-[44px] p-1 flex items-center justify-center text-slate-400 hover:text-slate-800"
                          >
                            {el.locked ? <Lock className="w-3 h-3 text-amber-600" /> : <Unlock className="w-3 h-3" />}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* 3. COMPONENTS SECTION */}
            {workspace.leftSection === 'components' && (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={componentSearch}
                    onChange={(e) => setComponentSearch(e.target.value)}
                    placeholder="Find button, card, form..."
                    className="w-full pl-8 pr-7 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  {componentSearch && (
                    <button data-touch-target
                      type="button"
                      onClick={() => setComponentSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {(['Structure', 'Content', 'Data & Forms', 'Interactive'] as const).map((cat) => {
                  const q = componentSearch.trim().toLowerCase();
                  const items = ELEMENT_PALETTE.filter(
                    (p) =>
                      p.category === cat &&
                      (!q || p.label.toLowerCase().includes(q) || p.type.toLowerCase().includes(q))
                  );
                  if (items.length === 0) return null;
                  return (
                    <div key={cat} className="space-y-1.5">
                      <div className="text-[11px] font-semibold text-slate-400">{cat}</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {items.map((item) => (
                          <button data-touch-target
                            key={item.type}
                            type="button"
                            draggable
                            onDragStart={(e) => e.dataTransfer.setData('application/forma-element', item.type)}
                            onClick={() => dispatch({ type: 'ADD_ELEMENT', elementType: item.type })}
                            className="min-h-[44px] p-2 rounded-lg border border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50/40 text-left text-[11px] font-medium text-slate-800 transition-colors cursor-grab active:cursor-grabbing"
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}

                {/* Reusable Component Library */}
                <div className="pt-3 border-t border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1">
                      <span>Saved Library ({project.reusableComponents.length})</span>
                      <HelpHint helpId="workflow_reusable_components" />
                    </span>
                    {selectedElements.length === 1 && (
                      <button data-touch-target
                        type="button"
                        onClick={() => {
                          setSaveCompName(selectedElements[0].name);
                          setCompNameError(null);
                          setShowSaveComp((v) => !v);
                        }}
                        className="min-h-[44px] px-2 text-[11px] font-semibold text-blue-600 hover:underline flex items-center gap-1"
                      >
                        <BookmarkPlus className="w-3 h-3" />
                        <span>Save</span>
                      </button>
                    )}
                  </div>

                  {showSaveComp && selectedElements.length === 1 && (
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                      <input
                        type="text"
                        value={saveCompName}
                        onChange={(e) => {
                          setSaveCompName(e.target.value);
                          if (e.target.value.trim()) setCompNameError(null);
                        }}
                        placeholder="Component name..."
                        className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                      />
                      {compNameError && <div className="text-[11px] text-red-600">{compNameError}</div>}
                      <div className="flex justify-end gap-1.5">
                        <button data-touch-target type="button" onClick={() => setShowSaveComp(false)} className="px-2 py-1 text-[11px] text-slate-600">
                          Cancel
                        </button>
                        <button data-touch-target
                          type="button"
                          onClick={() => {
                            if (!saveCompName.trim()) {
                              setCompNameError(SOMALI_ERROR_MESSAGES.missingRequiredField('Component Name').message);
                              return;
                            }
                            dispatch({
                              type: 'SAVE_REUSABLE_COMPONENT',
                              elementId: selectedElements[0].id,
                              name: saveCompName,
                              category: 'Custom',
                            });
                            setShowSaveComp(false);
                          }}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-blue-600 text-white rounded"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  )}

                  {project.reusableComponents.map((rc) => (
                    <div key={rc.id} className="p-2 rounded-lg border border-slate-200 bg-white flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-slate-900 truncate">{rc.name}</div>
                        <div className="text-[10px] text-slate-500">{rc.template.type}</div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button data-touch-target
                          type="button"
                          onClick={() => dispatch({ type: 'INSERT_REUSABLE_COMPONENT', componentId: rc.id })}
                          className="min-h-[44px] min-w-[64px] px-3 py-2 rounded bg-slate-900 text-white text-[10px] font-semibold"
                        >
                          Insert
                        </button>
                        <button data-touch-target
                          type="button"
                          onClick={() => dispatch({ type: 'DELETE_REUSABLE_COMPONENT', componentId: rc.id })}
                          className="min-h-[44px] min-w-[44px] p-1 flex items-center justify-center text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. ASSETS SECTION */}
            {workspace.leftSection === 'assets' && (
              <div className="space-y-3">
                <div>
                  <span className="text-[11px] font-semibold text-slate-700 block mb-1.5">
                    Curated Media Frames
                  </span>
                  <div className="space-y-2">
                    {CURATED_MEDIA_ASSETS.map((asset) => (
                      <button data-touch-target
                        key={asset.id}
                        type="button"
                        onClick={() =>
                          dispatch({
                            type: 'ADD_ELEMENT',
                            elementType: 'image',
                            overrides: {
                              name: asset.title,
                              content: {
                                title: asset.title,
                                subtitle: asset.subtitle,
                                imageUrl: asset.url,
                              },
                            },
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white hover:border-blue-500 overflow-hidden text-left transition-colors cursor-pointer"
                      >
                        <img src={asset.url} alt={asset.title} className="w-full h-24 object-cover block" />
                        <div className="p-2">
                          <div className="text-[11px] font-semibold text-slate-900">{asset.title}</div>
                          <div className="text-[10px] text-slate-500">{asset.subtitle} · Click to insert</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-700 block">Brand Token Swatches</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { label: 'Primary', hex: project.designSystem.primaryColor },
                      { label: 'Secondary', hex: project.designSystem.secondaryColor },
                      { label: 'Accent', hex: project.designSystem.accentColor },
                    ].map((sw) => (
                      <button data-touch-target
                        key={sw.label}
                        type="button"
                        onClick={() => {
                          if (selectedIds.length > 0) {
                            dispatch({
                              type: 'UPDATE_ELEMENTS',
                              ids: selectedIds,
                              updater: (item) => ({
                                ...item,
                                appearance: { ...item.appearance, background: sw.hex, textColor: '#FFFFFF' },
                              }),
                            });
                          }
                        }}
                        title={selectedIds.length ? `Apply ${sw.label} to selection` : sw.hex}
                        className="p-1.5 rounded-lg border border-slate-200 text-left hover:border-slate-400"
                      >
                        <div className="h-6 rounded mb-1" style={{ backgroundColor: sw.hex }} />
                        <div className="text-[10px] font-semibold text-slate-800">{sw.label}</div>
                        <div className="text-[9px] font-mono text-slate-400">{sw.hex}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 5. TEMPLATES SECTION */}
            {workspace.leftSection === 'templates' && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-700 block">
                    Apply Layout to "{activePage.name}"
                  </span>
                  {(
                    [
                      { id: 'saas_landing', label: 'SaaS Landing', desc: 'Header, Hero, 3-col Grid, Pricing, Footer' },
                      { id: 'dashboard', label: 'Analytics Console', desc: 'Topbar, Sidebar Rail, KPIs, Chart & Table' },
                      { id: 'storefront', label: 'Storefront Catalog', desc: 'Navbar, Collection Hero, Product Grid' },
                      { id: 'blank', label: 'Blank Page', desc: 'Clear page elements and build freely' },
                    ] as const
                  ).map((tpl) => (
                    <button data-touch-target
                      key={tpl.id}
                      type="button"
                      onClick={() =>
                        dispatch({ type: 'APPLY_WIREFRAME_TEMPLATE', pageId: activePage.id, templateId: tpl.id })
                      }
                      className={`w-full p-2.5 rounded-xl border text-left transition-colors ${
                        activePage.wireframeTemplate === tpl.id
                          ? 'border-blue-600 bg-blue-50/70'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-900">{tpl.label}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{tpl.desc}</div>
                    </button>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-200 space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-700 block">Screen Orientation</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['landscape', 'portrait'] as const).map((ori) => (
                      <button data-touch-target
                        key={ori}
                        type="button"
                        onClick={() => dispatch({ type: 'UPDATE_METADATA', patch: { orientation: ori } })}
                        className={`py-1.5 rounded-lg border text-[11px] font-semibold capitalize ${
                          orientation === ori
                            ? 'bg-slate-900 border-slate-900 text-white'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {ori}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 6. PAGES SECTION */}
            {workspace.leftSection === 'pages' && (
              <div className="space-y-3">
                <form
                  className="flex gap-1.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = newPageName.trim() || `Page ${project.pages.length + 1}`;
                    dispatch({ type: 'ADD_PAGE', name: trimmed });
                    setNewPageName('');
                  }}
                >
                  <input
                    type="text"
                    value={newPageName}
                    onChange={(e) => setNewPageName(e.target.value)}
                    placeholder="New screen name..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <button data-touch-target
                    type="submit"
                    className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold flex items-center gap-1 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </form>

                <div className="space-y-1.5">
                  {project.pages
                    .slice()
                    .sort((a, b) => a.order - b.order)
                    .map((pg) => (
                      <div
                        key={pg.id}
                        role="group"
                        aria-label={`Page actions for ${pg.name}`}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                          pg.id === activePage.id
                            ? 'border-blue-600 bg-blue-50/70'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <button data-touch-target
                            type="button"
                            aria-pressed={pg.id === activePage.id}
                            onClick={() => dispatch({ type: 'SET_ACTIVE_PAGE', pageId: pg.id })}
                            className="w-full text-left font-semibold text-slate-900 truncate"
                          >
                            {pg.name}
                          </button>
                          <div className="text-[10px] font-mono text-slate-500 truncate">
                            {pg.slug} · {pg.elements.length} el
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button data-touch-target
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              dispatch({ type: 'DUPLICATE_PAGE', pageId: pg.id });
                            }}
                            title="Duplicate page"
                            className="p-1 text-slate-400 hover:text-slate-800"
                          >
                            <CopyPlus className="w-3.5 h-3.5" />
                          </button>
                          {project.pages.length > 1 && (
                            <button data-touch-target
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                dispatch({ type: 'DELETE_PAGE', pageId: pg.id });
                              }}
                              title="Delete page"
                              className="p-1 text-slate-400 hover:text-red-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                </div>

                <button data-touch-target
                  type="button"
                  onClick={() => onUpdateWorkspace({ bottomOpen: true, bottomTab: 'pages' })}
                  className="w-full py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700"
                >
                  Open Pages Manager in Bottom Panel
                </button>
              </div>
            )}

            {/* 7. USER FLOW SECTION */}
            {workspace.leftSection === 'user_flow' && (
              <div className="space-y-3">
                <p className="text-[11px] text-slate-500">
                  Manage navigation links from <strong>{activePage.name}</strong> to other screens.
                </p>
                <div className="space-y-1.5">
                  {project.pages
                    .filter((p) => p.id !== activePage.id)
                    .map((target) => {
                      const linked = activePage.linksTo.includes(target.id);
                      return (
                        <button data-touch-target
                          key={target.id}
                          type="button"
                          onClick={() =>
                            dispatch({ type: 'TOGGLE_PAGE_LINK', fromPageId: activePage.id, toPageId: target.id })
                          }
                          className={`w-full px-2.5 py-2 rounded-lg border text-left flex items-center justify-between ${
                            linked ? 'border-blue-600 bg-blue-50 text-blue-900' : 'border-slate-200 bg-white text-slate-700'
                          }`}
                        >
                          <span className="font-medium truncate">→ {target.name}</span>
                          <span className="text-[10px] font-semibold">{linked ? 'Linked' : 'Connect'}</span>
                        </button>
                      );
                    })}
                </div>
                <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-100">
                  <button data-touch-target
                    type="button"
                    onClick={() => onUpdateWorkspace({ bottomOpen: true, bottomTab: 'user_flow' })}
                    className="py-1.5 px-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold"
                  >
                    Bottom Flow
                  </button>
                  <button data-touch-target
                    type="button"
                    onClick={() => onUpdateWorkspace({ bottomFullscreen: 'user_flow' })}
                    className="py-1.5 px-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800 text-[11px] font-semibold flex items-center justify-center gap-1"
                  >
                    <Maximize2 className="w-3 h-3" />
                    <span>Fullscreen</span>
                  </button>
                </div>
              </div>
            )}

            {/* 8. WIREFRAMES SECTION */}
            {workspace.leftSection === 'wireframes' && (
              <div className="space-y-3">
                <button data-touch-target
                  type="button"
                  onClick={() =>
                    onUpdateWorkspace({
                      canvasMode: workspace.canvasMode === 'wireframe' ? 'design' : 'wireframe',
                      previewMode: 'canvas',
                    })
                  }
                  className={`w-full py-2 px-3 rounded-lg border text-xs font-semibold ${
                    workspace.canvasMode === 'wireframe'
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  {workspace.canvasMode === 'wireframe' ? 'Switch Canvas to Visual Look' : 'View Wireframe on Canvas'}
                </button>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-600 block">
                    Sections on {activePage.name} ({activePage.elements.length})
                  </span>
                  {activePage.elements.map((el, idx) => (
                    <button data-touch-target
                      key={el.id}
                      type="button"
                      aria-pressed={selectedIds.includes(el.id)}
                      onClick={() => {
                        dispatch({ type: 'SELECT_ELEMENTS', ids: [el.id] });
                        onUpdateWorkspace({ selectionTarget: 'element' });
                      }}
                      className="w-full px-2.5 py-2 rounded border border-dashed border-slate-300 bg-slate-50 flex items-center justify-between text-left text-[11px] hover:bg-white"
                    >
                      <span className="truncate font-medium">
                        {idx + 1}. {el.name}
                      </span>
                      <span className="font-mono text-slate-400">{el.type}</span>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-100">
                  <button data-touch-target
                    type="button"
                    onClick={() => onUpdateWorkspace({ bottomOpen: true, bottomTab: 'wireframes' })}
                    className="py-1.5 px-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold"
                  >
                    Bottom Panel
                  </button>
                  <button data-touch-target
                    type="button"
                    onClick={() => onUpdateWorkspace({ bottomFullscreen: 'wireframes' })}
                    className="py-1.5 px-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800 text-[11px] font-semibold flex items-center justify-center gap-1"
                  >
                    <Maximize2 className="w-3 h-3" />
                    <span>Fullscreen</span>
                  </button>
                </div>
              </div>
            )}

            {/* 9. DESIGN SYSTEM SECTION */}
            {workspace.leftSection === 'design_system' && (
              <div className="space-y-3">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Base Design System
                  <select
                    value={project.designSystem.baseSystem}
                    onChange={(e) => dispatch({ type: 'SET_DESIGN_SYSTEM', baseSystem: e.target.value as BaseDesignSystem })}
                    className="mt-1 w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {Object.entries(DESIGN_SYSTEM_PRESETS).map(([id, meta]) => (
                      <option key={id} value={id}>
                        {meta.name}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-1.5">
                  <button data-touch-target
                    type="button"
                    onClick={() =>
                      dispatch({
                        type: 'UPDATE_DESIGN_SYSTEM',
                        patch: {
                          themeMode: 'light',
                          visualStyles: project.designSystem.visualStyles.filter((s) => s !== 'dark_ui'),
                        },
                      })
                    }
                    className={`py-1.5 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 ${
                      project.designSystem.themeMode === 'light'
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    <span>Light</span>
                  </button>
                  <button data-touch-target
                    type="button"
                    onClick={() => dispatch({ type: 'UPDATE_DESIGN_SYSTEM', patch: { themeMode: 'dark' } })}
                    className={`py-1.5 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 ${
                      project.designSystem.themeMode === 'dark'
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    <span>Dark</span>
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <label className="text-[10px] font-semibold text-slate-600">
                    Primary
                    <input
                      type="color"
                      value={project.designSystem.primaryColor}
                      onChange={(e) =>
                        dispatch({ type: 'UPDATE_DESIGN_SYSTEM', patch: { primaryColor: e.target.value.toUpperCase() } })
                      }
                      className="mt-1 w-full h-8 rounded border border-slate-300 cursor-pointer"
                    />
                  </label>
                  <label className="text-[10px] font-semibold text-slate-600">
                    Secondary
                    <input
                      type="color"
                      value={project.designSystem.secondaryColor}
                      onChange={(e) =>
                        dispatch({ type: 'UPDATE_DESIGN_SYSTEM', patch: { secondaryColor: e.target.value.toUpperCase() } })
                      }
                      className="mt-1 w-full h-8 rounded border border-slate-300 cursor-pointer"
                    />
                  </label>
                  <label className="text-[10px] font-semibold text-slate-600">
                    Accent
                    <input
                      type="color"
                      value={project.designSystem.accentColor}
                      onChange={(e) =>
                        dispatch({ type: 'UPDATE_DESIGN_SYSTEM', patch: { accentColor: e.target.value.toUpperCase() } })
                      }
                      className="mt-1 w-full h-8 rounded border border-slate-300 cursor-pointer"
                    />
                  </label>
                </div>

                <label className="block text-[11px] font-semibold text-slate-700">
                  Typography
                  <select
                    value={project.designSystem.fontFamily}
                    onChange={(e) =>
                      dispatch({ type: 'UPDATE_DESIGN_SYSTEM', patch: { fontFamily: e.target.value as FontFamilyOption } })
                    }
                    className="mt-1 w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {FONT_LIST.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-semibold text-slate-700">
                    <span>Global Radius</span>
                    <span className="font-mono tabular-nums">{project.designSystem.radius}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={24}
                    value={project.designSystem.radius}
                    onChange={(e) =>
                      dispatch({ type: 'UPDATE_DESIGN_SYSTEM', patch: { radius: Number(e.target.value) } })
                    }
                    className="w-full"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-700 block">Visual Styles</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {VISUAL_STYLE_LIST.map((st) => {
                      const active = project.designSystem.visualStyles.includes(st.id);
                      return (
                        <button data-touch-target
                          key={st.id}
                          type="button"
                          onClick={() => {
                            const exists = project.designSystem.visualStyles.includes(st.id);
                            const next = exists
                              ? project.designSystem.visualStyles.filter((x) => x !== st.id)
                              : [...project.designSystem.visualStyles, st.id];
                            dispatch({
                              type: 'UPDATE_DESIGN_SYSTEM',
                              patch: {
                                visualStyles: next.length ? next : ['minimalism'],
                                ...(st.id === 'dark_ui' ? { themeMode: exists ? 'light' : 'dark' } : {}),
                              },
                            });
                          }}
                          className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium text-left ${
                            active ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold' : 'border-slate-200 text-slate-700'
                          }`}
                        >
                          {st.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* 10. PROJECT SETTINGS SECTION */}
            {workspace.leftSection === 'settings' && (
              <div className="space-y-3">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Project Name
                  <input
                    type="text"
                    value={project.metadata.name}
                    onChange={(e) => dispatch({ type: 'UPDATE_METADATA', patch: { name: e.target.value } })}
                    className="mt-1 w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </label>

                <label className="block text-[11px] font-semibold text-slate-700">
                  Application Type
                  <input
                    type="text"
                    value={project.metadata.category}
                    onChange={(e) => dispatch({ type: 'UPDATE_METADATA', patch: { category: e.target.value } })}
                    className="mt-1 w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </label>

                <label className="block text-[11px] font-semibold text-slate-700">
                  Description
                  <textarea
                    rows={2}
                    value={project.metadata.description}
                    onChange={(e) => dispatch({ type: 'UPDATE_METADATA', patch: { description: e.target.value } })}
                    className="mt-1 w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-[11px] font-semibold text-slate-700">
                    Platform
                    <select
                      value={project.metadata.targetPlatform || 'web'}
                      onChange={(e) =>
                        dispatch({ type: 'UPDATE_METADATA', patch: { targetPlatform: e.target.value as TargetPlatform } })
                      }
                      className="mt-1 w-full px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="web">Web App</option>
                      <option value="desktop">Desktop</option>
                      <option value="mobile">Mobile</option>
                      <option value="cross-platform">Cross-Platform</option>
                    </select>
                  </label>
                  <label className="block text-[11px] font-semibold text-slate-700">
                    Orientation
                    <select
                      value={orientation}
                      onChange={(e) =>
                        dispatch({ type: 'UPDATE_METADATA', patch: { orientation: e.target.value as ScreenOrientation } })
                      }
                      className="mt-1 w-full px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="landscape">Landscape</option>
                      <option value="portrait">Portrait</option>
                    </select>
                  </label>
                </div>

                <label className="block text-[11px] font-semibold text-slate-700">
                  Responsive Strategy
                  <select
                    value={project.metadata.strategy}
                    onChange={(e) =>
                      dispatch({ type: 'UPDATE_METADATA', patch: { strategy: e.target.value as ResponsiveStrategy } })
                    }
                    className="mt-1 w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="responsive">Desktop + Mobile (Balanced)</option>
                    <option value="desktop-first">Desktop-First</option>
                    <option value="mobile-first">Mobile-First</option>
                  </select>
                </label>

                <div className="pt-2 border-t border-slate-200 space-y-1.5">
                  <button data-touch-target
                    type="button"
                    onClick={() => dispatch({ type: 'APPLY_PLAN_TO_SITEMAP' })}
                    className="w-full py-1.5 px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold flex items-center justify-center gap-1.5"
                  >
                    <FolderKanban className="w-3.5 h-3.5 text-blue-600" />
                    <span>Sync Required Pages to Sitemap</span>
                  </button>
                  <button data-touch-target
                    type="button"
                    onClick={onOpenHandoff}
                    className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold flex items-center justify-center gap-1.5"
                  >
                    <FileCode2 className="w-3.5 h-3.5" />
                    <span>Open Validate &amp; Code Handoff</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right-edge Resize Handle (Desktop) */}
          <div
            onPointerDown={startResizeLeft}
            title="Drag to resize left panel"
            className="hidden md:block absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-blue-500/40 transition-colors"
          />
        </aside>
      )}
    </div>
  );
};
