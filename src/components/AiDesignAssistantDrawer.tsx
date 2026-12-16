import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { AlertCircle, CheckCircle2, HelpCircle, Loader2, Send, Sparkles, X } from 'lucide-react';
import { AiOperation, ProjectState, SitemapPage } from '../types/studio';
import { HelpHint } from './HelpHint';

const NATIVE_OFFLINE_MSG =
  'Adeegga AI tooska ah wuxuu u baahan yahay server ku xiran. Android offline ah, kaliya amarada hoose ee Local Commands ayaa shaqeeya.';

const nextLogId = () => `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

interface AiDesignAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  project: ProjectState;
  activePage: SitemapPage;
  selectedIds: string[];
  onApplyOperations: (ops: AiOperation[]) => void;
}

interface AiLogEntry {
  id: string;
  instruction: string;
  status: 'applied' | 'clarification' | 'error';
  message: string;
  modifiedTargetName?: string;
  opCount?: number;
}

const SOMALI_AND_ENGLISH_PROMPTS = [
  'Header-ka ka dhig mid casri ah',
  'Mobile-ka hagaaji',
  'Kala fogee cards-ka',
  'Boggan ka dhig mid fudud oo nadiif ah',
  'Ka dhig qaybtaan mid ballaaran',
  'Card-kan dhinaca midig dhig',
  'Navigation-ka hagaaji',
  'Qaybta ballaari',
  'Add a professional pricing section',
];

export const AiDesignAssistantDrawer: React.FC<AiDesignAssistantDrawerProps> = ({
  open,
  onClose,
  project,
  activePage,
  selectedIds,
  onApplyOperations,
}) => {
  const [status, setStatus] = useState<{
    checked: boolean;
    connected: boolean;
    message: string;
  }>({ checked: false, connected: false, message: '' });

  const [instruction, setInstruction] = useState('');
  const [loading, setLoading] = useState(false);
  const [logs, setLogs] = useState<AiLogEntry[]>([]);

  useEffect(() => {
    if (!open) return;
    if (Capacitor.isNativePlatform()) {
      setStatus({ checked: true, connected: false, message: 'native' });
      return;
    }
    let cancelled = false;
    fetch('/api/ai/status')
      .then((res) => {
        if (!res.ok) throw new Error('status');
        return res.json();
      })
      .then((data) => {
        if (!cancelled) {
          setStatus({
            checked: true,
            connected: Boolean(data.connected),
            message: data.message || '',
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStatus({
            checked: true,
            connected: false,
            message: 'Adeegga AI lama gaari karo xilligan.',
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  const selectedElements = activePage.elements.filter((el) => selectedIds.includes(el.id));

  const submitInstruction = async (text: string) => {
    const clean = text.trim();
    if (!clean || loading) return;

    if (Capacitor.isNativePlatform()) {
      setLogs((prev) => [
        {
          id: nextLogId(),
          instruction: clean,
          status: 'error',
          message: NATIVE_OFFLINE_MSG,
        },
        ...prev,
      ]);
      return;
    }

    setLoading(true);
    try {
      const context = {
        projectName: project.metadata.name,
        category: project.metadata.category,
        strategy: project.metadata.strategy,
        designSystem: project.designSystem,
        selectedIds,
        selectedElements: selectedElements.map((e) => ({
          id: e.id,
          type: e.type,
          name: e.name,
          frame: e.frame,
        })),
        activePage: {
          id: activePage.id,
          name: activePage.name,
          elements: activePage.elements.map((e) => ({
            id: e.id,
            type: e.type,
            name: e.name,
            frame: e.frame,
            padding: e.layout.padding,
            gap: e.layout.gap,
            fontSize: e.appearance.fontSize,
          })),
        },
      };

      const history = logs
        .slice(0, 2)
        .reverse()
        .flatMap((entry) => [
          { role: 'user', text: entry.instruction },
          { role: 'assistant', text: entry.message },
        ]);

      const res = await fetch('/api/ai/design', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ instruction: clean, context, history }),
      });

      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      const errorText = typeof data.error === 'string' && data.error ? data.error : '';
      const summaryText = typeof data.summary === 'string' && data.summary ? data.summary : '';
      const clarificationText =
        typeof data.clarificationQuestion === 'string' && data.clarificationQuestion
          ? data.clarificationQuestion
          : '';
      const modifiedTargetName =
        typeof data.modifiedTargetName === 'string' && data.modifiedTargetName
          ? data.modifiedTargetName
          : undefined;

      if (!res.ok) {
        setLogs((prev) => [
          {
            id: nextLogId(),
            instruction: clean,
            status: 'error',
            message: errorText || 'Adeegga AI wuxuu soo celiyay cilad.',
          },
          ...prev,
        ]);
        return;
      }

      if (Boolean(data.needsClarification)) {
        setLogs((prev) => [
          {
            id: nextLogId(),
            instruction: clean,
            status: 'clarification',
            message: clarificationText || summaryText || 'Fadlan faahfaahi isbeddelka aad rabto.',
          },
          ...prev,
        ]);
        setInstruction('');
        return;
      }

      const ops = Array.isArray(data.operations) ? (data.operations as AiOperation[]) : [];
      if (ops.length === 0) {
        setLogs((prev) => [
          {
            id: nextLogId(),
            instruction: clean,
            status: 'clarification',
            message:
              summaryText ||
              'Lama helin wax isbeddel ah oo amarkan lagu sameeyo. Fadlan dooro qaybta ama si cad u sheeg waxa la beddelayo.',
          },
          ...prev,
        ]);
        return;
      }

      onApplyOperations(ops);

      setLogs((prev) => [
        {
          id: nextLogId(),
          instruction: clean,
          status: 'applied',
          modifiedTargetName,
          message: summaryText || `Waa la fuliyay ${ops.length} isbeddel.`,
          opCount: ops.length,
        },
        ...prev,
      ]);
      setInstruction('');
    } catch {
      setLogs((prev) => [
        {
          id: nextLogId(),
          instruction: clean,
          status: 'error',
          message: 'Cilad shabakadeed ayaa ka dhacday la xiriiridda adeegga AI.',
        },
        ...prev,
      ]);
    } finally {
      setLoading(false);
    }
  };

  const runDeterministicLocalCommand = (label: string, ops: AiOperation[], summary: string) => {
    onApplyOperations(ops);
    setLogs((prev) => [
      {
        id: nextLogId(),
        instruction: `[Local Command] ${label}`,
        status: 'applied',
        modifiedTargetName: activePage.name,
        message: summary,
        opCount: ops.length,
      },
      ...prev,
    ]);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AI Design Assistant"
      className="fixed inset-y-0 right-0 w-full max-w-md bg-white border-l border-slate-200 shadow-2xl z-50 flex flex-col"
    >
      <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-indigo-600" />
          <h2 className="font-display font-bold text-sm text-slate-900">AI Design Assistant</h2>
          <HelpHint helpId="workflow_ai_assistant" />
        </div>
        <button data-touch-target type="button" onClick={onClose} aria-label="Close AI Design Assistant" className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Explicit External AI Service Integration Boundary Banner */}
      <div className="p-4 border-b border-slate-200 bg-slate-50 space-y-2">
        {!status.checked ? (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Checking AI service connection...</span>
          </div>
        ) : status.connected ? (
          <div className="flex items-start gap-2.5 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">External AI Engine Connected (Somali &amp; English)</div>
              <div className="mt-0.5 text-emerald-700">
                Active target: <strong>{activePage.name}</strong>
                {selectedElements.length > 0 && ` · Selected: ${selectedElements.map((e) => e.name).join(', ')}`}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-2.5 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-3">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">AI Service Boundary (Disconnected)</div>
              <div className="mt-0.5 leading-relaxed text-amber-800">
                {Capacitor.isNativePlatform() || status.message === 'native'
                  ? NATIVE_OFFLINE_MSG
                  : 'Adeegga AI lama xirin. Kaliya amarada hoose ee Local Commands ayaa shaqaynaya ilaa adeegga AI ee server-ka la xiro.'}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Deterministic Local Commands vs AI Instructions */}
      <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-5">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800">Deterministic Local Commands</span>
            <span className="text-[10px] font-mono text-slate-400">Offline Safe</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <button data-touch-target
              type="button"
              onClick={() =>
                runDeterministicLocalCommand(
                  'Improve Mobile',
                  [{ type: 'improve_responsive' }],
                  'Mobile breakpoints iyo isku-duubista tiirarka boggan waa la hagaajiyay.'
                )
              }
              className="px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-800"
            >
              Fix Mobile
            </button>
            <button data-touch-target
              type="button"
              onClick={() =>
                runDeterministicLocalCommand(
                  'Tidy Layout',
                  [{ type: 'rearrange_page', gap: 20, padding: 24 }],
                  'Qaybaha bogga waxaa loo habeeyay masaafo siman (20px gap).'
                )
              }
              className="px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-800"
            >
              Tidy Spacing
            </button>
            <button data-touch-target
              type="button"
              onClick={() =>
                runDeterministicLocalCommand(
                  'Sync Nav',
                  [{ type: 'sync_navigation' }],
                  'Navigation-ka iyo bogagga Sitemap-ka waa la is waafajiyay.'
                )
              }
              className="px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-800"
            >
              Sync Nav
            </button>
          </div>
        </div>

        <div className="space-y-2 pt-3 border-t border-slate-100">
          <span className="text-xs font-semibold text-slate-800 block">Somali &amp; English AI Prompts</span>
          <div className="flex flex-wrap gap-1.5">
            {SOMALI_AND_ENGLISH_PROMPTS.map((ex) => (
              <button data-touch-target
                key={ex}
                type="button"
                onClick={() => setInstruction(ex)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50/40 text-left text-[11px] font-medium text-slate-700 transition-colors"
              >
                {ex}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5 pt-3 border-t border-slate-100">
          <span className="text-xs font-semibold text-slate-800 block">Design Action Log</span>
          {logs.length === 0 ? (
            <div className="text-xs text-slate-400 py-6 text-center border border-dashed border-slate-200 rounded-lg px-3">
              Qor tilmaan Af-Soomaali ama Ingiriisi ah si AI u beddelo Canvas-ka, ama dooro qayb gaar ah ka hor amarka.
            </div>
          ) : (
            <div className="space-y-2.5">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className={`p-3 rounded-lg border text-xs space-y-1 ${
                    log.status === 'applied'
                      ? 'bg-slate-50 border-slate-200'
                      : log.status === 'clarification'
                      ? 'bg-blue-50 border-blue-200 text-blue-950'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                    {log.status === 'clarification' && <HelpCircle className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                    <span>"{log.instruction}"</span>
                  </div>
                  <div
                    className={
                      log.status === 'applied'
                        ? 'text-slate-700'
                        : log.status === 'clarification'
                        ? 'text-blue-900 font-medium'
                        : 'text-red-700'
                    }
                  >
                    {log.message}
                  </div>
                  {log.modifiedTargetName && (
                    <div className="text-[11px] text-slate-500">
                      Target: <strong className="text-slate-700">{log.modifiedTargetName}</strong>
                    </div>
                  )}
                  {typeof log.opCount === 'number' && (
                    <div className="text-[11px] font-mono text-indigo-600 tabular-nums">
                      {log.opCount} state mutation(s) applied (Undo supported)
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Prompt Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitInstruction(instruction);
        }}
        className="p-4 border-t border-slate-200 bg-slate-50 space-y-2 shrink-0"
      >
        <textarea
          rows={2}
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submitInstruction(instruction);
            }
          }}
          placeholder="Qor tilmaan Af-Soomaali ama English ah (tusaale: Mobile-ka hagaaji)..."
          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
        />
        <button data-touch-target
          type="submit"
          disabled={!instruction.trim() || loading}
          className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          <span>{loading ? 'Fulinta isbeddelka...' : 'Apply to Canvas'}</span>
        </button>
      </form>
    </div>
  );
};
