import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  CheckCircle2,
  Copy,
  Download,
  Info,
  Lock,
  ShieldCheck,
  Unlock,
  Upload,
} from 'lucide-react';
import { ProjectState } from '../types/studio';
import {
  generateComponentInventory,
  generateCssTokens,
  generatePageSpecs,
  generateProductionHtml,
  generateProductionReact,
  generateProductionReactJsx,
  generateResponsiveAndInteractionSpec,
  generateSitemapSpec,
} from '../utils/codeGenerator';
import { validateProjectDesign } from '../utils/designValidator';
import { classifyProjectRecord } from '../utils/projectClassification';
import { exportCrossPlatformProjectZip, triggerFileDownload } from '../utils/projectStorage';
import { normalizeVisualProject } from '../utils/studioReducer';
import { SOMALI_ERROR_MESSAGES } from '../utils/validationMessages';
import { HelpHint } from './HelpHint';
import { SomaliHelpText } from './SomaliHelpText';

interface ApprovalHandoffViewProps {
  project: ProjectState;
  onUpdateApproval: (patch: Partial<ProjectState['approval']>) => void;
  onImportProjectJson: (proj: ProjectState) => void;
  onInspectOnCanvas?: (pageId: string, elementId?: string) => void;
  onOpenExportModal?: () => void;
}

type HandoffTab =
  | 'preview'
  | 'html'
  | 'react'
  | 'react_jsx'
  | 'tokens'
  | 'sitemap'
  | 'pages'
  | 'inventory'
  | 'responsive'
  | 'json';

const HANDOFF_TABS: { id: HandoffTab; label: string }[] = [
  { id: 'preview', label: 'Live Preview' },
  { id: 'html', label: 'HTML / CSS' },
  { id: 'react', label: 'React TSX' },
  { id: 'react_jsx', label: 'React JSX' },
  { id: 'tokens', label: 'Design Tokens' },
  { id: 'sitemap', label: 'Sitemap' },
  { id: 'pages', label: 'Page Specs' },
  { id: 'inventory', label: 'Components' },
  { id: 'responsive', label: 'Responsive & IX' },
  { id: 'json', label: 'Project JSON' },
];

export const ApprovalHandoffView: React.FC<ApprovalHandoffViewProps> = ({
  project,
  onUpdateApproval,
  onImportProjectJson,
  onInspectOnCanvas,
  onOpenExportModal,
}) => {
  const [activeTab, setActiveTab] = useState<HandoffTab>('preview');
  const [reviewerName, setReviewerName] = useState(project.approval.approvedBy || 'Design Lead');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');
  const [approvalError, setApprovalError] = useState('');
  const [exportingZip, setExportingZip] = useState(false);

  const validation = useMemo(() => validateProjectDesign(project), [project]);
  const generatedHtml = useMemo(() => generateProductionHtml(project), [project]);

  const isApproved = project.approval.status === 'approved';
  const checklist = project.approval.checklist;
  const allChecked =
    checklist.planReviewed &&
    checklist.sitemapVerified &&
    checklist.responsiveChecked &&
    checklist.prototypeTested;

  const getDeliverable = (
    tab: HandoffTab
  ): { title: string; filename: string; content: string; mime: string } => {
    switch (tab) {
      case 'preview':
      case 'html':
        return {
          title: 'Production HTML / CSS',
          filename: 'index.html',
          content: generatedHtml,
          mime: 'text/html',
        };
      case 'react':
        return {
          title: 'React TypeScript Component',
          filename: 'ApprovedWebApp.tsx',
          content: generateProductionReact(project),
          mime: 'text/typescript',
        };
      case 'react_jsx':
        return {
          title: 'React JSX Component',
          filename: 'ApprovedWebApp.jsx',
          content: generateProductionReactJsx(project),
          mime: 'text/javascript',
        };
      case 'tokens':
        return {
          title: 'Design Tokens CSS',
          filename: 'design-tokens.css',
          content: generateCssTokens(project),
          mime: 'text/css',
        };
      case 'sitemap':
        return {
          title: 'Complete Sitemap',
          filename: 'sitemap.md',
          content: generateSitemapSpec(project),
          mime: 'text/markdown',
        };
      case 'pages':
        return {
          title: 'Page-by-Page Specifications',
          filename: 'page-specs.md',
          content: generatePageSpecs(project),
          mime: 'text/markdown',
        };
      case 'inventory':
        return {
          title: 'Component Inventory',
          filename: 'component-inventory.md',
          content: generateComponentInventory(project),
          mime: 'text/markdown',
        };
      case 'responsive':
        return {
          title: 'Responsive & Interaction Specs',
          filename: 'responsive-interactions.md',
          content: generateResponsiveAndInteractionSpec(project),
          mime: 'text/markdown',
        };
      case 'json':
        return {
          title: 'Project JSON Configuration',
          filename: `${project.metadata.id}.forma.json`,
          content: JSON.stringify(project, null, 2),
          mime: 'application/json',
        };
    }
  };

  const currentDeliverable = getDeliverable(activeTab);

  const handleCopy = () => {
    navigator.clipboard
      ?.writeText(currentDeliverable.content)
      .then(() => {
        setCopiedKey(activeTab);
        setTimeout(() => setCopiedKey(null), 1600);
      })
      .catch(() => undefined);
  };

  const handleDownload = () => {
    const blob = new Blob([currentDeliverable.content], { type: currentDeliverable.mime });
    triggerFileDownload(blob, currentDeliverable.filename);
  };

  const handleDownloadZip = async () => {
    setExportingZip(true);
    try {
      const res = await exportCrossPlatformProjectZip(project);
      triggerFileDownload(res.blob, res.filename, res.base64);
    } finally {
      setExportingZip(false);
    }
  };

  const handleApplyImport = () => {
    try {
      const parsed = JSON.parse(importText) as unknown;
      const classification = classifyProjectRecord(parsed);
      if (!classification.containsUiDesignData) {
        setImportError(SOMALI_ERROR_MESSAGES.invalidImportJson().message);
        return;
      }
      const normalized = normalizeVisualProject(parsed);
      onImportProjectJson(normalized);
      setImportError('');
      setImportOpen(false);
      setImportText('');
    } catch {
      setImportError(
        SOMALI_ERROR_MESSAGES.invalidImportJson(
          'Qaabka JSON-ka waa qalad (Syntax error). Hubi in qoraalka JSON uu dhammaystiran yahay.'
        ).message
      );
    }
  };

  const handleApproveClick = () => {
    if (!allChecked) {
      setApprovalError(SOMALI_ERROR_MESSAGES.exportBlockedChecklist().message);
      return;
    }
    if (!project.metadata.name.trim()) {
      setApprovalError(
        SOMALI_ERROR_MESSAGES.exportIncompleteProject(
          'Magaca mashruuca (Project Name) waa maqan yahay.'
        ).message
      );
      return;
    }
    if (project.pages.every((p) => p.elements.length === 0)) {
      setApprovalError(
        SOMALI_ERROR_MESSAGES.exportIncompleteProject(
          'Bogagga mashruucu wax qayb ah ma laha (0 elements).'
        ).message
      );
      return;
    }
    setApprovalError('');
    onUpdateApproval({
      status: 'approved',
      approvedBy: reviewerName.trim() || 'Design Lead',
      approvedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="h-full overflow-y-auto studio-scroll safe-bottom-pad bg-[#F1F3F5] p-3 sm:p-5 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Live Design Validation Card */}
        <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900">
                Design Validation
              </h2>
              <p className="text-xs text-slate-500">
                Checks route slugs, contrast, labels, navigation targets, and layout overflow.
              </p>
              <SomaliHelpText helpId="workflow_approval_handoff" />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {onOpenExportModal && (
                <button
                  type="button"
                  onClick={onOpenExportModal}
                  className="min-h-[34px] px-3 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Assets (PNG / SVG / PDF / XML)</span>
                </button>
              )}
              <span
                className={`px-3 py-1 rounded-md border text-xs font-semibold ${
                  validation.scoreReady
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                {validation.scoreReady ? 'Ready for Handoff' : 'Needs Review'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3">
              <div className="text-[11px] text-rose-700 font-medium">Errors</div>
              <div className="font-mono font-bold text-lg text-rose-900 tabular-nums">
                {validation.errorCount}
              </div>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3">
              <div className="text-[11px] text-amber-700 font-medium">Warnings</div>
              <div className="font-mono font-bold text-lg text-amber-900 tabular-nums">
                {validation.warningCount}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] text-slate-600 font-medium">Notes</div>
              <div className="font-mono font-bold text-lg text-slate-900 tabular-nums">
                {validation.infoCount}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] text-slate-600 font-medium">Elements</div>
              <div className="font-mono font-bold text-lg text-slate-900 tabular-nums">
                {validation.totalElements}
              </div>
            </div>
          </div>

          {validation.issues.length > 0 && (
            <div className="space-y-1.5 max-h-56 overflow-y-auto studio-scroll pr-1">
              {validation.issues.map((issue) => (
                <div
                  key={issue.id}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    {issue.severity === 'error' ? (
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    ) : issue.severity === 'warning' ? (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    ) : (
                      <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900">{issue.title}</div>
                      <div className="text-[11px] text-slate-600 leading-snug">
                        {issue.description}
                      </div>
                    </div>
                  </div>
                  {issue.pageId && onInspectOnCanvas && (
                    <button
                      data-touch-target
                      type="button"
                      onClick={() => onInspectOnCanvas(issue.pageId!, issue.elementId)}
                      className="min-h-[34px] px-2.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-[11px] font-semibold shrink-0 cursor-pointer"
                    >
                      Inspect
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Stage 1: Design Approval Gate */}
        <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className={`w-5 h-5 ${isApproved ? 'text-emerald-600' : 'text-amber-600'}`}
                />
                <h1 className="font-display font-bold text-lg sm:text-xl text-slate-900">
                  Design Approval &amp; Development Handoff
                </h1>
                <HelpHint helpId="workflow_approval_handoff" />
              </div>
              <p className="text-xs text-slate-500">
                Production deliverables remain separated from active design until the architecture,
                responsive layouts, and prototype are explicitly approved.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-xs font-semibold px-3 py-1.5 rounded-lg border ${
                  isApproved
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                {isApproved
                  ? `Approved by ${project.approval.approvedBy || 'Lead'}`
                  : 'Status: Design Draft'}
              </span>
              <button
                data-touch-target
                type="button"
                onClick={() => setImportOpen((v) => !v)}
                className="min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import Project JSON</span>
              </button>
            </div>
          </div>

          {importOpen && (
            <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  Import Saved Project JSON
                </span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const reader = new FileReader();
                    reader.onload = () => setImportText(String(reader.result || ''));
                    reader.readAsText(f);
                  }}
                  className="text-xs text-slate-600"
                />
              </div>
              <textarea
                rows={4}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder="Paste exported project JSON..."
                className="w-full p-2.5 text-xs font-mono border border-slate-300 rounded-lg bg-white"
              />
              {importError && <div className="text-xs text-red-600 font-medium">{importError}</div>}
              <div className="flex justify-end gap-2">
                <button
                  data-touch-target
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="min-h-[36px] px-3 py-1.5 text-xs text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  data-touch-target
                  type="button"
                  onClick={handleApplyImport}
                  className="min-h-[36px] px-3.5 py-1.5 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
                >
                  Load Project
                </button>
              </div>
            </div>
          )}

          {/* Readiness Checklist & Sign-Off */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-5 items-start">
            <div className="lg:col-span-7 space-y-2.5">
              <span className="text-xs font-semibold text-slate-800 block">
                Pre-Handoff Verification Checklist
              </span>
              {(
                [
                  {
                    key: 'planReviewed',
                    label: 'Project setup, target roles, and feature scope reviewed',
                  },
                  {
                    key: 'sitemapVerified',
                    label: 'Sitemap hierarchy, page links, and navigation menus verified',
                  },
                  {
                    key: 'responsiveChecked',
                    label: 'Mobile, Tablet, and Desktop responsive layouts inspected',
                  },
                  {
                    key: 'prototypeTested',
                    label: 'Interactive Prototype user flows, forms, and modals tested',
                  },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50/70 text-xs text-slate-800 cursor-pointer hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={checklist[item.key]}
                    onChange={(e) => {
                      setApprovalError('');
                      onUpdateApproval({
                        checklist: { ...checklist, [item.key]: e.target.checked },
                      });
                    }}
                    className="w-4 h-4 rounded border-slate-300 accent-blue-600 shrink-0"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>

            <div className="lg:col-span-5 bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-3">
              <label className="block text-xs font-semibold text-slate-800">
                Approving Designer / Stakeholder
                <input
                  type="text"
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  className="mt-1.5 w-full min-h-[38px] px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-800">
                Handoff Notes
                <textarea
                  rows={2}
                  value={project.approval.notes}
                  onChange={(e) => onUpdateApproval({ notes: e.target.value })}
                  placeholder="Optional engineering sign-off notes..."
                  className="mt-1.5 w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
              </label>

              {approvalError && (
                <div
                  role="alert"
                  className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-900 text-[11px] leading-relaxed"
                >
                  {approvalError}
                </div>
              )}

              {isApproved ? (
                <button
                  data-touch-target
                  type="button"
                  onClick={() => onUpdateApproval({ status: 'draft', approvedAt: null })}
                  className="w-full min-h-[42px] py-2.5 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Unlock className="w-4 h-4" />
                  <span>Reopen Design for Edits</span>
                </button>
              ) : (
                <button
                  data-touch-target
                  type="button"
                  onClick={handleApproveClick}
                  className={`w-full min-h-[42px] py-2.5 px-4 rounded-lg text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    allChecked
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-slate-500 hover:bg-slate-600'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {allChecked
                      ? 'Approve Design & Unlock Deliverables'
                      : 'Complete Checklist to Approve'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Stage 2: Production Deliverables */}
        {!isApproved ? (
          <section className="bg-white rounded-xl border border-slate-200 p-8 sm:p-10 text-center space-y-3">
            <div className="w-11 h-11 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto text-slate-500">
              <Lock className="w-5 h-5" />
            </div>
            <h2 className="font-display font-bold text-base text-slate-900">
              Development Handoff Locked Pending Approval
            </h2>
            <p className="text-xs text-slate-500 max-w-lg mx-auto leading-relaxed">
              Complete the 4 pre-handoff checks above and click{' '}
              <strong>Approve Design &amp; Unlock Deliverables</strong> to preview and export HTML,
              React TSX/JSX, design tokens, specifications, JSON, and ZIP bundles.
            </p>
          </section>
        ) : (
          <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 sm:px-5 py-3 border-b border-slate-200 flex flex-col gap-3">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {HANDOFF_TABS.map((t) => (
                  <button
                    data-touch-target
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                      activeTab === t.id
                        ? 'bg-[#181A1F] text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  data-touch-target
                  type="button"
                  onClick={handleCopy}
                  className="min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedKey === activeTab ? 'Copied!' : 'Copy'}</span>
                </button>
                <button
                  data-touch-target
                  type="button"
                  onClick={handleDownload}
                  className="min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download {currentDeliverable.filename}</span>
                </button>
                <button
                  data-touch-target
                  type="button"
                  disabled={exportingZip}
                  onClick={() => void handleDownloadZip()}
                  className="min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#181A1F] hover:bg-slate-800 text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Archive className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{exportingZip ? 'Packaging...' : 'Download ZIP Bundle'}</span>
                </button>
              </div>
            </div>

            {activeTab === 'preview' ? (
              <iframe
                title="Live Preview"
                srcDoc={generatedHtml}
                sandbox="allow-scripts"
                className="w-full h-[60vh] bg-white border-0 block"
              />
            ) : (
              <pre className="bg-slate-950 text-slate-100 p-4 sm:p-5 text-xs font-mono leading-relaxed overflow-auto max-h-[60vh]">
                {currentDeliverable.content}
              </pre>
            )}
          </section>
        )}
      </div>
    </div>
  );
};
