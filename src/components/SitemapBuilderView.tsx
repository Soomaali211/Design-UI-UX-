import React, { useRef, useState } from 'react';
import { Copy, GitBranch, Link2, Plus, Trash2 } from 'lucide-react';
import { SitemapPage } from '../types/studio';
import { SOMALI_ERROR_MESSAGES } from '../utils/validationMessages';
import { HelpHint } from './HelpHint';
import { SomaliHelpText } from './SomaliHelpText';

interface SitemapBuilderViewProps {
  pages: SitemapPage[];
  activePageId: string;
  onSelectPage: (pageId: string) => void;
  onAddPage: (name: string, parentId: string | null) => void;
  onUpdatePage: (pageId: string, patch: Partial<SitemapPage>) => void;
  onDuplicatePage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
  onTogglePageLink: (fromId: string, toId: string) => void;
  onOpenWireframe: (pageId: string) => void;
  onContinueToWireframe: () => void;
}

export const SitemapBuilderView: React.FC<SitemapBuilderViewProps> = ({
  pages,
  activePageId,
  onSelectPage,
  onAddPage,
  onUpdatePage,
  onDuplicatePage,
  onDeletePage,
  onTogglePageLink,
  onOpenWireframe,
  onContinueToWireframe,
}) => {
  const [newPageName, setNewPageName] = useState('');
  const [newParentId, setNewParentId] = useState<string>(pages[0]?.id || '');
  const [connectFromId, setConnectFromId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const dragOffset = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const graphRef = useRef<HTMLDivElement>(null);

  const activePage = pages.find((p) => p.id === activePageId) || pages[0];

  const handlePointerDown = (e: React.PointerEvent, page: SitemapPage) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (connectFromId) {
      if (connectFromId !== page.id) {
        onTogglePageLink(connectFromId, page.id);
      }
      setConnectFromId(null);
      return;
    }
    const rect = graphRef.current?.getBoundingClientRect();
    if (!rect) return;
    setDraggingId(page.id);
    onSelectPage(page.id);
    dragOffset.current = {
      dx: e.clientX - rect.left - page.sitemapPos.x,
      dy: e.clientY - rect.top - page.sitemapPos.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingId || !graphRef.current) return;
    const rect = graphRef.current.getBoundingClientRect();
    const x = Math.max(16, Math.min(rect.width - 210, Math.round(e.clientX - rect.left - dragOffset.current.dx)));
    const y = Math.max(16, Math.min(rect.height - 120, Math.round(e.clientY - rect.top - dragOffset.current.dy)));
    onUpdatePage(draggingId, { sitemapPos: { x, y } });
  };

  const handlePointerUp = () => {
    setDraggingId(null);
  };

  // Build visible edges: parent-child hierarchy + explicit user flow links
  const edges: { from: SitemapPage; to: SitemapPage; kind: 'hierarchy' | 'flow' }[] = [];
  pages.forEach((p) => {
    if (p.parentId) {
      const parent = pages.find((x) => x.id === p.parentId);
      if (parent) edges.push({ from: parent, to: p, kind: 'hierarchy' });
    }
    p.linksTo.forEach((targetId) => {
      const target = pages.find((x) => x.id === targetId);
      if (target) edges.push({ from: p, to: target, kind: 'flow' });
    });
  });

  return (
    <div className="h-full flex flex-col lg:flex-row overflow-hidden bg-slate-100">
      {/* Left Panel: Page Tree & Navigation Config */}
      <aside className="w-full lg:w-80 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col shrink-0 max-h-[42vh] lg:max-h-none">
        <div className="p-4 border-b border-slate-200 space-y-3">
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="font-display font-bold text-sm text-slate-900">Information Architecture</h2>
              <HelpHint helpId="workflow_sitemap" />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">Pages sync automatically with all prototype navbars.</p>
            <SomaliHelpText helpId="workflow_sitemap" />
          </div>

          <div className="flex gap-1.5">
            <input
              type="text"
              value={newPageName}
              onChange={(e) => {
                setNewPageName(e.target.value);
                if (e.target.value.trim()) setFormError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  if (!newPageName.trim()) {
                    setFormError(SOMALI_ERROR_MESSAGES.missingRequiredField('Page Title').message);
                    return;
                  }
                  onAddPage(newPageName.trim(), newParentId || null);
                  setNewPageName('');
                  setFormError(null);
                }
              }}
              placeholder="New page title..."
              className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button data-touch-target
              type="button"
              onClick={() => {
                if (!newPageName.trim()) {
                  setFormError(SOMALI_ERROR_MESSAGES.missingRequiredField('Page Title').message);
                  return;
                }
                onAddPage(newPageName.trim(), newParentId || null);
                setNewPageName('');
                setFormError(null);
              }}
              className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
          {formError && (
            <div role="alert" className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-md px-2.5 py-1.5">
              {formError}
            </div>
          )}

          <label className="block text-[11px] font-medium text-slate-600">
            Default Parent Page
            <select
              value={newParentId}
              onChange={(e) => setNewParentId(e.target.value)}
              className="mt-1 w-full px-2.5 py-1 text-xs border border-slate-200 rounded-md bg-slate-50"
            >
              <option value="">None (Top-Level Root)</option>
              {pages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex-1 overflow-y-auto studio-scroll p-3 space-y-1.5">
          {pages
            .slice()
            .sort((a, b) => a.order - b.order)
            .map((pg) => {
              const selected = pg.id === activePage?.id;
              return (
                <div
                  key={pg.id}
                  role="group"
                  aria-label={`Page actions for ${pg.name}`}
                  className={`p-2.5 rounded-xl border transition-all ${
                    selected ? 'border-blue-600 bg-blue-50/60' : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button data-touch-target
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onSelectPage(pg.id)}
                      className="min-w-0 flex-1 text-left text-xs font-semibold text-slate-900 truncate"
                    >
                      {pg.name}
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button data-touch-target
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDuplicatePage(pg.id);
                        }}
                        title="Duplicate page"
                        className="p-1 text-slate-400 hover:text-slate-700"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {pages.length > 1 && (
                        <button data-touch-target
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeletePage(pg.id);
                          }}
                          title="Delete page"
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 mt-0.5 flex items-center justify-between">
                    <span>{pg.slug}</span>
                    <span>{pg.showInNav ? 'In Top Nav' : 'Hidden Nav'}</span>
                  </div>
                </div>
              );
            })}
        </div>

        {/* Selected Page Quick Config */}
        {activePage && (
          <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-2.5 shrink-0">
            <div className="text-xs font-semibold text-slate-900">Selected Page Settings</div>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[11px] text-slate-600">
                Name
                <input
                  type="text"
                  value={activePage.name}
                  onChange={(e) => onUpdatePage(activePage.id, { name: e.target.value })}
                  className="mt-1 w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                />
              </label>
              <label className="text-[11px] text-slate-600">
                Slug
                <input
                  type="text"
                  value={activePage.slug}
                  onChange={(e) => {
                    const nextSlug = e.target.value;
                    const dup = pages.some((p) => p.id !== activePage.id && p.slug.toLowerCase() === nextSlug.trim().toLowerCase());
                    if (dup) {
                      setFormError(SOMALI_ERROR_MESSAGES.duplicatePageSlug(nextSlug).message);
                    } else {
                      setFormError(null);
                    }
                    onUpdatePage(activePage.id, { slug: nextSlug });
                  }}
                  className="mt-1 w-full px-2 py-1 text-xs font-mono border border-slate-300 rounded bg-white"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2 items-center">
              <label className="text-[11px] text-slate-600">
                Parent
                <select
                  value={activePage.parentId || ''}
                  onChange={(e) => onUpdatePage(activePage.id, { parentId: e.target.value || null })}
                  className="mt-1 w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                >
                  <option value="">Root</option>
                  {pages
                    .filter((p) => p.id !== activePage.id)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 pt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={activePage.showInNav}
                  onChange={(e) => onUpdatePage(activePage.id, { showInNav: e.target.checked })}
                />
                <span>Show in Nav</span>
              </label>
            </div>
          </div>
        )}

        <div className="p-3 border-t border-slate-200 bg-white shrink-0">
          <button data-touch-target
            type="button"
            onClick={onContinueToWireframe}
            className="w-full py-2 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
          >
            Continue to Wireframe →
          </button>
        </div>
      </aside>

      {/* Right Canvas: Visual Drag-and-Drop Sitemap & User Journey Graph */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="h-12 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <GitBranch className="w-4 h-4 text-blue-600" />
            <span>
              {connectFromId
                ? `Click a destination page to toggle navigation link from "${pages.find((p) => p.id === connectFromId)?.name}"`
                : 'Drag page cards to organize information architecture · Connect user journey links'}
            </span>
          </div>
          {connectFromId && (
            <button data-touch-target
              type="button"
              onClick={() => setConnectFromId(null)}
              className="px-2.5 py-1 text-xs font-semibold rounded bg-slate-100 text-slate-700"
            >
              Cancel Link
            </button>
          )}
        </div>

        <div
          ref={graphRef}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="flex-1 relative overflow-auto canvas-dot-grid min-h-[480px]"
        >
          {/* SVG Connection Lines */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none">
            <defs>
              <marker id="arrow-flow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path d="M0,0 L8,4 L0,8 Z" fill="#2563EB" />
              </marker>
            </defs>
            {edges.map((edge, idx) => {
              const x1 = edge.from.sitemapPos.x + 100;
              const y1 = edge.from.sitemapPos.y + 48;
              const x2 = edge.to.sitemapPos.x + 100;
              const y2 = edge.to.sitemapPos.y + 48;
              const midY = (y1 + y2) / 2;
              return (
                <path
                  key={idx}
                  d={`M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`}
                  fill="none"
                  stroke={edge.kind === 'hierarchy' ? '#94A3B8' : '#2563EB'}
                  strokeWidth={edge.kind === 'hierarchy' ? 1.5 : 2}
                  strokeDasharray={edge.kind === 'hierarchy' ? '4 4' : undefined}
                  markerEnd={edge.kind === 'flow' ? 'url(#arrow-flow)' : undefined}
                />
              );
            })}
          </svg>

          {/* Draggable Page Nodes */}
          {pages.map((page) => {
            const isSelected = page.id === activePage?.id;
            const isSource = connectFromId === page.id;
            return (
              <div
                key={page.id}
                onPointerDown={(e) => handlePointerDown(e, page)}
                style={{ left: page.sitemapPos.x, top: page.sitemapPos.y, width: 204 }}
                className={`absolute bg-white rounded-xl border p-3 shadow-sm cursor-grab active:cursor-grabbing select-none transition-shadow ${
                  isSelected
                    ? 'border-blue-600 ring-2 ring-blue-600/20 shadow-md'
                    : isSource
                    ? 'border-indigo-600 ring-2 ring-indigo-500/30'
                    : 'border-slate-300 hover:border-slate-400'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <button data-touch-target
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onSelectPage(page.id)}
                    className="min-w-0 flex-1 text-left font-display font-bold text-xs text-slate-900 truncate"
                  >
                    {page.name}
                  </button>
                  <span className="text-[10px] font-mono text-slate-500 tabular-nums">{page.elements.length} el</span>
                </div>
                <div className="text-[11px] font-mono text-slate-400 mt-0.5 truncate">{page.slug}</div>
                <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between gap-1">
                  <button data-touch-target
                    type="button"
                    onClick={() => setConnectFromId(isSource ? null : page.id)}
                    className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 ${
                      isSource ? 'bg-blue-600 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    <Link2 className="w-3 h-3" />
                    <span>{isSource ? 'Pick Target' : 'Link Flow'}</span>
                  </button>
                  <button data-touch-target
                    type="button"
                    onClick={() => onOpenWireframe(page.id)}
                    className="px-2 py-1 rounded text-[11px] font-semibold text-blue-600 hover:bg-blue-50"
                  >
                    Wireframe →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
