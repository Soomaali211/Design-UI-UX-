import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Plus, Sparkles, X } from 'lucide-react';
import { ProjectMetadata, ResponsiveStrategy } from '../types/studio';
import { SOMALI_ERROR_MESSAGES } from '../utils/validationMessages';
import { HelpHint } from './HelpHint';

interface ProjectPlannerViewProps {
  metadata: ProjectMetadata;
  pageCount: number;
  onUpdate: (patch: Partial<ProjectMetadata>) => void;
  onApplyPlanToSitemap: () => void;
  onContinueToSitemap: () => void;
}

const APP_CATEGORIES = [
  'SaaS / Analytics Platform',
  'E-Commerce Storefront',
  'Developer Tool / Console',
  'Marketplace / Directory',
  'Editorial / Portfolio',
  'Internal Operations Portal',
  'Fintech / Banking App',
];

export const ProjectPlannerView: React.FC<ProjectPlannerViewProps> = ({
  metadata,
  pageCount,
  onUpdate,
  onApplyPlanToSitemap,
  onContinueToSitemap,
}) => {
  const [roleInput, setRoleInput] = useState('');
  const [objInput, setObjInput] = useState('');
  const [featInput, setFeatInput] = useState('');
  const [pageInput, setPageInput] = useState('');
  const [syncedNotice, setSyncedNotice] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  const addItem = (field: 'userRoles' | 'objectives' | 'requiredFeatures' | 'requiredPages', val: string, clear: () => void) => {
    const clean = val.trim();
    if (!clean) return;
    if (!metadata[field].includes(clean)) {
      onUpdate({ [field]: [...metadata[field], clean] });
    }
    setPlanError(null);
    clear();
  };

  const removeItem = (field: 'userRoles' | 'objectives' | 'requiredFeatures' | 'requiredPages', idx: number) => {
    onUpdate({ [field]: metadata[field].filter((_, i) => i !== idx) });
  };

  return (
    <div className="h-full overflow-y-auto studio-scroll bg-slate-100 p-5 lg:p-8">
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Project Discovery & Planning Form */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 space-y-6">
          <div className="border-b border-slate-200 pb-4">
            <div className="flex items-center gap-2">
              <h1 className="font-display font-bold text-xl text-slate-900">Project Setup &amp; Discovery</h1>
              <HelpHint helpId="workflow_project_plan" />
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Define product scope, user roles, pages, and responsive strategy before designing wireframes or code.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block text-xs font-semibold text-slate-800">
              Project Name
              <input
                type="text"
                value={metadata.name}
                onChange={(e) => onUpdate({ name: e.target.value })}
                placeholder="e.g., Northwind Cloud Platform"
                className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-800">
              Application Category
              <select
                value={metadata.category}
                onChange={(e) => onUpdate({ category: e.target.value })}
                className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {APP_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block text-xs font-semibold text-slate-800">
            Project Description
            <textarea
              rows={2}
              value={metadata.description}
              onChange={(e) => onUpdate({ description: e.target.value })}
              placeholder="Summarize what this web app solves and how users interact with it..."
              className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </label>

          <label className="block text-xs font-semibold text-slate-800">
            Target Audience
            <input
              type="text"
              value={metadata.targetAudience}
              onChange={(e) => onUpdate({ targetAudience: e.target.value })}
              placeholder="e.g., Product Designers, Operations Managers"
              className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </label>

          {/* Responsive Strategy */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5">
              <span>Responsive Strategy</span>
              <HelpHint helpId="responsive_breakpoints" />
            </span>
            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  { id: 'desktop-first', title: 'Desktop-First', sub: 'SaaS & high-density views' },
                  { id: 'mobile-first', title: 'Mobile-First', sub: 'Thumb-driven flows first' },
                  { id: 'responsive', title: 'Fluid Responsive', sub: 'Balanced multi-breakpoint' },
                ] as { id: ResponsiveStrategy; title: string; sub: string }[]
              ).map((st) => {
                const active = metadata.strategy === st.id;
                return (
                  <button data-touch-target
                    key={st.id}
                    type="button"
                    onClick={() => onUpdate({ strategy: st.id })}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      active ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600' : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-semibold text-slate-900">{st.title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{st.sub}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* List Builders */}
          {(
            [
              { key: 'userRoles', label: 'User Roles', val: roleInput, setVal: setRoleInput, placeholder: 'Add user role (e.g., Editor)...' },
              { key: 'objectives', label: 'Main Objectives', val: objInput, setVal: setObjInput, placeholder: 'Add key objective...' },
              { key: 'requiredFeatures', label: 'Required Features', val: featInput, setVal: setFeatInput, placeholder: 'Add feature (e.g., Role-based dashboard)...' },
              { key: 'requiredPages', label: 'Required Pages & Navigation', val: pageInput, setVal: setPageInput, placeholder: 'Add page name (e.g., Billing)...' },
            ] as const
          ).map((cfg) => (
            <div key={cfg.key} className="space-y-2 pt-2 border-t border-slate-100">
              <span className="text-xs font-semibold text-slate-800 block">{cfg.label}</span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={cfg.val}
                  onChange={(e) => cfg.setVal(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addItem(cfg.key, cfg.val, () => cfg.setVal(''));
                    }
                  }}
                  placeholder={cfg.placeholder}
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <button data-touch-target
                  type="button"
                  onClick={() => addItem(cfg.key, cfg.val, () => cfg.setVal(''))}
                  className="px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
              <div className="space-y-1">
                {metadata[cfg.key].map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs text-slate-700"
                  >
                    <span>{item}</span>
                    <button data-touch-target
                      type="button"
                      onClick={() => removeItem(cfg.key, idx)}
                      className="text-slate-400 hover:text-red-600"
                      title="Remove item"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Right: Auto-Generated Structured Project Plan */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6 space-y-5 sticky top-6">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <span className="text-xs font-medium text-blue-600">Generated Blueprint</span>
              <h2 className="font-display font-bold text-lg text-slate-900 mt-0.5">Structured Project Plan</h2>
            </div>
            <span className="text-xs font-mono text-slate-500 tabular-nums">{pageCount} active pages</span>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <div className="font-semibold text-slate-900">01. Product Scope</div>
              <p className="text-slate-600 mt-1 leading-relaxed">
                <strong>{metadata.name || 'Untitled Project'}</strong> ({metadata.category}) targets{' '}
                <strong>{metadata.targetAudience || 'general web users'}</strong> using a{' '}
                <strong>{metadata.strategy}</strong> architecture.
              </p>
              {metadata.description && <p className="text-slate-500 mt-1">{metadata.description}</p>}
            </div>

            <div className="pt-3 border-t border-slate-100">
              <div className="font-semibold text-slate-900">02. User Roles ({metadata.userRoles.length})</div>
              <div className="text-slate-600 mt-1">
                {metadata.userRoles.length ? metadata.userRoles.join(' · ') : 'No roles defined yet'}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <div className="font-semibold text-slate-900">03. Key Objectives</div>
              <ul className="mt-1.5 space-y-1 text-slate-600 list-disc pl-4">
                {metadata.objectives.map((o, i) => (
                  <li key={i}>{o}</li>
                ))}
              </ul>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <div className="font-semibold text-slate-900">04. Feature Matrix</div>
              <ul className="mt-1.5 space-y-1 text-slate-600 list-disc pl-4">
                {metadata.requiredFeatures.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <div className="font-semibold text-slate-900">05. Planned Navigation Architecture</div>
              <div className="text-slate-600 mt-1">
                {metadata.requiredPages.length ? metadata.requiredPages.join('  /  ') : 'No pages queued'}
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-2.5">
            {planError && (
              <div role="alert" className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-900 text-[11px] leading-relaxed">
                {planError}
              </div>
            )}
            <button data-touch-target
              type="button"
              onClick={() => {
                if (!metadata.name.trim()) {
                  setPlanError(SOMALI_ERROR_MESSAGES.missingRequiredField('Project Name').message);
                  return;
                }
                if (metadata.requiredPages.length === 0) {
                  setPlanError(SOMALI_ERROR_MESSAGES.missingRequiredField('Required Pages & Navigation').message);
                  return;
                }
                setPlanError(null);
                onApplyPlanToSitemap();
                setSyncedNotice(true);
                setTimeout(() => setSyncedNotice(false), 2200);
              }}
              className="w-full py-2.5 px-4 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-900 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              {syncedNotice ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Sitemap Synchronized from Plan</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-blue-600" />
                  <span>Sync Required Pages to Sitemap</span>
                </>
              )}
            </button>

            <button data-touch-target
              type="button"
              onClick={onContinueToSitemap}
              className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <span>Continue to Sitemap &amp; User Flow</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
