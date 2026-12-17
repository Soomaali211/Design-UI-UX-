import React from 'react';
import { ArrowDown, ArrowUp, LayoutGrid, Plus, Trash2 } from 'lucide-react';
import { CanvasElement, DesignSystemConfig, ElementType, SitemapPage } from '../types/studio';
import { CanvasElementRenderer } from './CanvasElementRenderer';
import { HelpHint } from './HelpHint';
import { SomaliHelpText } from './SomaliHelpText';

interface WireframeDesignerViewProps {
  pages: SitemapPage[];
  activePage: SitemapPage;
  designSystem: DesignSystemConfig;
  onSelectPage: (pageId: string) => void;
  onApplyTemplate: (pageId: string, templateId: string) => void;
  onAddBlock: (elementType: ElementType) => void;
  onReorderElements: (pageId: string, fromIdx: number, toIdx: number) => void;
  onDeleteElement: (id: string) => void;
  onContinueToCanvas: () => void;
}

const WIREFRAME_BLOCKS: { type: ElementType; label: string }[] = [
  { type: 'header', label: 'Header Section' },
  { type: 'navbar', label: 'Navigation Bar' },
  { type: 'sidebar', label: 'Sidebar Rail' },
  { type: 'hero', label: 'Hero Section' },
  { type: 'section', label: 'Content Section' },
  { type: 'grid', label: 'Grid Layout' },
  { type: 'card', label: 'Card Block' },
  { type: 'form', label: 'Form Block' },
  { type: 'footer', label: 'Footer Section' },
];

const TEMPLATES = [
  { id: 'saas_landing', name: 'SaaS Landing', desc: 'Header, Hero, 3-Col Grid, Pricing, Footer' },
  { id: 'dashboard', name: 'Analytics Dashboard', desc: 'Topbar, Sidebar, Search, KPI Cards, Chart, Table' },
  { id: 'storefront', name: 'Storefront', desc: 'Navbar, Collection Hero, Product Grid, Footer' },
  { id: 'blank', name: 'Blank Canvas', desc: 'Start from an empty structural slate' },
];

export const WireframeDesignerView: React.FC<WireframeDesignerViewProps> = ({
  pages,
  activePage,
  designSystem,
  onSelectPage,
  onApplyTemplate,
  onAddBlock,
  onReorderElements,
  onDeleteElement,
  onContinueToCanvas,
}) => {
  const orderedElements = [...activePage.elements].sort((a, b) => a.frame.y - b.frame.y || a.zIndex - b.zIndex);

  return (
    <div className="h-full flex flex-col lg:flex-row overflow-hidden bg-slate-100">
      {/* Left Structural Palette */}
      <aside className="w-full lg:w-80 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col shrink-0 max-h-[45vh] lg:max-h-none">
        <div className="p-4 border-b border-slate-200 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <h2 className="font-display font-bold text-sm text-slate-900">Wireframe Architecture</h2>
              <HelpHint helpId="workflow_wireframe" />
            </div>
            <select
              value={activePage.id}
              onChange={(e) => onSelectPage(e.target.value)}
              className="px-2 py-1 text-xs font-medium border border-slate-300 rounded-md bg-white"
            >
              {pages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <p className="text-xs text-slate-500">Establish page hierarchy and structural blocks before visual styling.</p>
          <SomaliHelpText helpId="workflow_wireframe" />
        </div>

        <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-5">
          {/* Templates */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-800 block">Reusable Wireframe Templates</span>
            <div className="space-y-1.5">
              {TEMPLATES.map((tpl) => {
                const active = activePage.wireframeTemplate === tpl.id;
                return (
                  <button data-touch-target
                    key={tpl.id}
                    type="button"
                    onClick={() => onApplyTemplate(activePage.id, tpl.id)}
                    className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                      active ? 'border-slate-900 bg-slate-50' : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="text-xs font-semibold text-slate-900">{tpl.name}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{tpl.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Structural Blocks */}
          <div className="space-y-2 pt-3 border-t border-slate-200">
            <span className="text-xs font-semibold text-slate-800 block">Insert Structural Block</span>
            <div className="grid grid-cols-1 gap-1.5">
              {WIREFRAME_BLOCKS.map((blk) => (
                <button data-touch-target
                  key={blk.type}
                  type="button"
                  onClick={() => onAddBlock(blk.type)}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-xs font-medium text-slate-800 flex items-center justify-between transition-colors"
                >
                  <span>{blk.label}</span>
                  <Plus className="w-3.5 h-3.5 text-slate-400" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-slate-200 bg-slate-50 shrink-0">
          <button data-touch-target
            type="button"
            onClick={onContinueToCanvas}
            className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
          >
            Open Visual Design Canvas →
          </button>
        </div>
      </aside>

      {/* Right Blueprint Preview */}
      <div className="flex-1 overflow-auto wireframe-grid-bg p-6">
        <div className="max-w-4xl mx-auto space-y-4">
          <div className="bg-white border border-slate-300 rounded-lg px-4 py-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs">
              <LayoutGrid className="w-4 h-4 text-slate-600" />
              <span className="font-semibold text-slate-900">{activePage.name} Blueprint</span>
              <span className="text-slate-400">·</span>
              <span className="font-mono text-slate-500 tabular-nums">{orderedElements.length} sections</span>
            </div>
            <span className="text-[11px] font-mono text-slate-500">Low-Fidelity Structural Mode</span>
          </div>

          {orderedElements.length === 0 ? (
            <div className="bg-white border-2 border-dashed border-slate-300 rounded-xl p-12 text-center space-y-3">
              <div className="text-sm font-semibold text-slate-800">Blank Wireframe Page</div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Select a reusable wireframe template on the left or insert structural blocks (Header, Hero, Grid, Form, Footer) to outline this page.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {orderedElements.map((el: CanvasElement, idx: number) => (
                <div key={el.id} className="group relative bg-white/60 rounded-lg p-1 border border-transparent hover:border-blue-400">
                  <div className="h-[130px]">
                    <CanvasElementRenderer
                      element={el}
                      designSystem={designSystem}
                      pages={pages}
                      mode="wireframe"
                      breakpoint="desktop"
                    />
                  </div>
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-white border border-slate-200 rounded-md p-0.5 shadow-sm">
                    <button data-touch-target
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onReorderElements(activePage.id, idx, idx - 1)}
                      className="p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30 rounded"
                      title="Move up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button data-touch-target
                      type="button"
                      disabled={idx === orderedElements.length - 1}
                      onClick={() => onReorderElements(activePage.id, idx, idx + 1)}
                      className="p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30 rounded"
                      title="Move down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button data-touch-target
                      type="button"
                      onClick={() => onDeleteElement(el.id)}
                      className="p-1 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded"
                      title="Remove block"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
