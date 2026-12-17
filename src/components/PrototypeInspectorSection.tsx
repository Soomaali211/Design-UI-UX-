import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Flag,
  Play,
  Plus,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  CanvasElement,
  OverlayPositionType,
  OverflowScrollingMode,
  ProjectState,
  PrototypeAction,
  PrototypeActionType,
  PrototypeConditionOperator,
  PrototypeConnection,
  PrototypeEasingType,
  PrototypeTransitionDirection,
  PrototypeTransitionType,
  PrototypeTriggerType,
  SetVariableOperator,
  SitemapPage,
} from '../types/studio';
import { getComponentById, isMainComponentElement } from '../engine/ComponentRegistry';
import {
  createDefaultAction,
  createOverlayConfig,
  createPrototypeConnection,
  DEFAULT_OVERLAY_CONFIG,
  getConnectionsForNode,
  summarizePrototypeAction,
  TRIGGER_LABELS,
} from '../engine/PrototypeGraph';
import { DEFAULT_SPRING } from '../engine/TransitionEngine';
import { StudioAction } from '../utils/studioReducer';
import { SomaliHelpText } from './SomaliHelpText';

interface PrototypeInspectorSectionProps {
  project: ProjectState;
  activePage: SitemapPage;
  primaryElement: CanvasElement | null;
  selectedConnectionId?: string | null;
  onSelectConnection?: (id: string | null) => void;
  onDispatch: React.Dispatch<StudioAction>;
  onLaunchPrototype?: () => void;
  onStartTapConnect?: (elementId: string) => void;
}

const TRIGGERS: PrototypeTriggerType[] = [
  'on_tap',
  'on_click',
  'on_press',
  'while_pressing',
  'on_hover',
  'on_drag',
  'after_delay',
];

const ACTION_TYPES: { value: PrototypeActionType; label: string }[] = [
  { value: 'navigate', label: 'Navigate to Screen' },
  { value: 'back', label: 'Back' },
  { value: 'open_overlay', label: 'Open Overlay' },
  { value: 'close_overlay', label: 'Close Overlay' },
  { value: 'swap_variant', label: 'Swap Variant' },
  { value: 'change_state', label: 'Change State' },
  { value: 'set_variable', label: 'Set Variable' },
  { value: 'scroll_to', label: 'Scroll To' },
  { value: 'open_url', label: 'Open URL' },
  { value: 'conditional', label: 'Conditional (If / Else)' },
];

const TRANSITIONS: { value: PrototypeTransitionType; label: string }[] = [
  { value: 'instant', label: 'Instant' },
  { value: 'dissolve', label: 'Dissolve' },
  { value: 'smart_animate', label: 'Smart Animate' },
  { value: 'move_in', label: 'Move In' },
  { value: 'move_out', label: 'Move Out' },
  { value: 'slide_in', label: 'Slide In' },
  { value: 'slide_out', label: 'Slide Out' },
  { value: 'push', label: 'Push' },
];

const EASINGS: { value: PrototypeEasingType; label: string }[] = [
  { value: 'ease_out', label: 'Ease Out' },
  { value: 'ease_in_out', label: 'Ease In & Out' },
  { value: 'ease_in', label: 'Ease In' },
  { value: 'ease', label: 'Ease' },
  { value: 'linear', label: 'Linear' },
  { value: 'spring', label: 'Spring' },
];

const OVERLAY_POSITIONS: { value: OverlayPositionType; label: string }[] = [
  { value: 'center', label: 'Center Modal' },
  { value: 'bottom_sheet', label: 'Bottom Sheet' },
  { value: 'top_sheet', label: 'Top Sheet' },
  { value: 'left_drawer', label: 'Left Drawer' },
  { value: 'right_drawer', label: 'Right Drawer' },
];

const COND_OPS: { value: PrototypeConditionOperator; label: string }[] = [
  { value: 'eq', label: 'equals' },
  { value: 'neq', label: 'not equals' },
  { value: 'gt', label: '>' },
  { value: 'gte', label: '>=' },
  { value: 'lt', label: '<' },
  { value: 'lte', label: '<=' },
];

export const PrototypeInspectorSection: React.FC<PrototypeInspectorSectionProps> = ({
  project,
  activePage,
  primaryElement,
  selectedConnectionId,
  onSelectConnection,
  onDispatch,
  onLaunchPrototype,
  onStartTapConnect,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [scopeMode, setScopeMode] = useState<'element' | 'component'>('element');

  const isMain = primaryElement ? isMainComponentElement(primaryElement) : false;
  const mainComp = useMemo(
    () => (primaryElement && isMain ? getComponentById(project, primaryElement.componentId || primaryElement.sourceComponentId) : undefined),
    [project, primaryElement, isMain]
  );

  const isStartPage =
    project.prototypeStartPageId === activePage.id ||
    (!project.prototypeStartPageId && Boolean(activePage.isHome));

  const variables = project.variables || [];
  const otherPages = project.pages.filter((p) => p.id !== activePage.id);

  const editingComponentScope = Boolean(isMain && mainComp && scopeMode === 'component');

  const connections = useMemo<PrototypeConnection[]>(() => {
    if (editingComponentScope && mainComp) {
      return mainComp.interactions || [];
    }
    if (primaryElement) {
      return getConnectionsForNode(project, activePage.id, primaryElement.id, true).filter(
        (c) => !c.id.includes('::')
      );
    }
    return (project.prototypeConnections || []).filter(
      (c) => c.sourcePageId === activePage.id && c.sourceElementId === activePage.id
    );
  }, [project, activePage.id, primaryElement, editingComponentScope, mainComp]);

  const activeExpandedId = selectedConnectionId || expandedId;

  const handleAddConnection = () => {
    const defaultTarget = otherPages[0]?.id;
    const isPageLevel = !primaryElement;
    const conn = createPrototypeConnection({
      sourcePageId: activePage.id,
      sourceElementId: editingComponentScope ? 'self' : primaryElement ? primaryElement.id : activePage.id,
      sourceComponentId: editingComponentScope && mainComp ? mainComp.id : undefined,
      trigger: isPageLevel ? 'after_delay' : editingComponentScope ? 'on_hover' : 'on_tap',
      actions: [
        editingComponentScope
          ? createDefaultAction('swap_variant', {
              variantName: mainComp?.variants?.[0]?.name || '',
            })
          : createDefaultAction('navigate', { targetPageId: defaultTarget }),
      ],
    });
    if (editingComponentScope && mainComp) {
      onDispatch({ type: 'ADD_COMPONENT_INTERACTION', componentId: mainComp.id, connection: conn });
    } else {
      onDispatch({ type: 'ADD_PROTOTYPE_CONNECTION', connection: conn });
    }
    setExpandedId(conn.id);
    onSelectConnection?.(conn.id);
  };

  const updateConn = (connId: string, patch: Partial<PrototypeConnection>) => {
    if (editingComponentScope && mainComp) {
      onDispatch({ type: 'UPDATE_COMPONENT_INTERACTION', componentId: mainComp.id, connectionId: connId, patch });
    } else {
      onDispatch({ type: 'UPDATE_PROTOTYPE_CONNECTION', connectionId: connId, patch });
    }
  };

  const deleteConn = (connId: string) => {
    if (editingComponentScope && mainComp) {
      onDispatch({ type: 'DELETE_COMPONENT_INTERACTION', componentId: mainComp.id, connectionId: connId });
    } else {
      onDispatch({ type: 'DELETE_PROTOTYPE_CONNECTION', connectionId: connId });
    }
    if (activeExpandedId === connId) {
      setExpandedId(null);
      onSelectConnection?.(null);
    }
  };

  const renderActionEditor = (
    conn: PrototypeConnection,
    act: PrototypeAction,
    idx: number,
    onChange: (nextAct: PrototypeAction) => void,
    onRemove?: () => void,
    nested = false
  ) => {
    const targetEl =
      act.targetElementId && act.targetElementId !== 'self'
        ? activePage.elements.find((e) => e.id === act.targetElementId)
        : primaryElement;
    const targetComp = targetEl?.sourceComponentId
      ? getComponentById(project, targetEl.sourceComponentId)
      : editingComponentScope
      ? mainComp
      : undefined;

    return (
      <div
        key={act.id}
        className={`p-2 rounded border space-y-1.5 ${
          nested ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-50/70'
        }`}
      >
        <div className="flex items-center gap-1">
          <select
            aria-label={`Action ${idx + 1} type`}
            value={act.type}
            onChange={(e) => {
              const nextType = e.target.value as PrototypeActionType;
              onChange(
                createDefaultAction(nextType, {
                  id: act.id,
                  ...(nextType === 'navigate' && otherPages[0] ? { targetPageId: otherPages[0].id } : {}),
                  ...(nextType === 'set_variable' && variables[0] ? { variableId: variables[0].id } : {}),
                  ...(nextType === 'conditional'
                    ? {
                        condition: { variableId: variables[0]?.id || '', operator: 'eq', value: true },
                        thenActions: [createDefaultAction('navigate', { targetPageId: otherPages[0]?.id })],
                        elseActions: [],
                      }
                    : {}),
                })
              );
            }}
            className="flex-1 min-w-0 px-1.5 py-1 text-[11px] font-medium border border-slate-300 rounded bg-white"
          >
            {ACTION_TYPES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {onRemove && (conn.actions.length > 1 || nested) && (
            <button
              type="button"
              title="Remove action"
              onClick={onRemove}
              className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>

        {act.type === 'navigate' && (
          <select
            aria-label="Destination screen"
            value={act.targetPageId || ''}
            onChange={(e) => onChange({ ...act, targetPageId: e.target.value || undefined })}
            className="w-full px-1.5 py-1 text-[11px] border border-slate-300 rounded bg-white"
          >
            <option value="">Select destination screen...</option>
            {otherPages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}

        {act.type === 'open_overlay' && (
          <div className="space-y-1.5">
            <select
              aria-label="Overlay screen"
              value={act.targetPageId || ''}
              onChange={(e) =>
                onChange({
                  ...act,
                  targetPageId: e.target.value || undefined,
                  targetElementId: undefined,
                })
              }
              className="w-full px-1.5 py-1 text-[11px] border border-slate-300 rounded bg-white"
            >
              <option value="">Select overlay screen...</option>
              {project.pages.map((p) => (
                <option key={p.id} value={p.id}>
                  Screen: {p.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Overlay frame on this page"
              value={act.targetElementId || ''}
              onChange={(e) =>
                onChange({
                  ...act,
                  targetElementId: e.target.value || undefined,
                  targetPageId: e.target.value ? undefined : act.targetPageId,
                })
              }
              className="w-full px-1.5 py-1 text-[11px] border border-slate-300 rounded bg-white"
            >
              <option value="">Or pick a frame on this screen...</option>
              {activePage.elements
                .filter((e) => e.id !== primaryElement?.id)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    Layer: {e.name}
                  </option>
                ))}
            </select>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                aria-label="Overlay position"
                value={act.overlay?.position || 'center'}
                onChange={(e) =>
                  onChange({
                    ...act,
                    overlay: {
                      ...(act.overlay || DEFAULT_OVERLAY_CONFIG),
                      ...createOverlayConfig(e.target.value as OverlayPositionType),
                      closeOnOutsideTap: act.overlay?.closeOnOutsideTap ?? true,
                    },
                  })
                }
                className="px-1.5 py-1 text-[10px] border border-slate-300 rounded bg-white"
              >
                {OVERLAY_POSITIONS.map((op) => (
                  <option key={op.value} value={op.value}>
                    {op.label}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-1 text-[10px] text-slate-700 px-1">
                <input
                  type="checkbox"
                  checked={act.overlay?.closeOnOutsideTap ?? true}
                  onChange={(e) =>
                    onChange({
                      ...act,
                      overlay: {
                        ...(act.overlay || DEFAULT_OVERLAY_CONFIG),
                        closeOnOutsideTap: e.target.checked,
                      },
                    })
                  }
                />
                Tap outside closes
              </label>
            </div>
          </div>
        )}

        {(act.type === 'swap_variant' || act.type === 'change_state') && (
          <div className="space-y-1.5">
            {!editingComponentScope && (
              <select
                aria-label="Target component element"
                value={act.targetElementId || 'self'}
                onChange={(e) => onChange({ ...act, targetElementId: e.target.value })}
                className="w-full px-1.5 py-1 text-[11px] border border-slate-300 rounded bg-white"
              >
                <option value="self">This element</option>
                {activePage.elements
                  .filter((e) => e.sourceComponentId)
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
              </select>
            )}
            {targetComp && (targetComp.variants || []).length > 0 ? (
              <select
                aria-label="Target variant"
                value={act.variantName || ''}
                onChange={(e) => onChange({ ...act, variantName: e.target.value })}
                className="w-full px-1.5 py-1 text-[11px] border border-slate-300 rounded bg-white"
              >
                <option value="">Default</option>
                {(targetComp.variants || []).map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                aria-label="Target variant or state name"
                value={act.variantName || act.stateName || ''}
                onChange={(e) => onChange({ ...act, variantName: e.target.value, stateName: e.target.value })}
                placeholder="Variant or state name"
                className="w-full px-2 py-1 text-[11px] border border-slate-300 rounded bg-white"
              />
            )}
          </div>
        )}

        {act.type === 'set_variable' && (
          <div className="space-y-1.5">
            <select
              aria-label="Variable to update"
              value={act.variableId || ''}
              onChange={(e) => onChange({ ...act, variableId: e.target.value || undefined })}
              className="w-full px-1.5 py-1 text-[11px] border border-slate-300 rounded bg-white"
            >
              <option value="">Select variable...</option>
              {variables.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.type})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                aria-label="Variable operator"
                value={act.variableOperator || 'set'}
                onChange={(e) => onChange({ ...act, variableOperator: e.target.value as SetVariableOperator })}
                className="px-1.5 py-1 text-[10px] border border-slate-300 rounded bg-white"
              >
                <option value="set">Set to</option>
                <option value="toggle">Toggle boolean</option>
                <option value="increment">Increment (+)</option>
                <option value="decrement">Decrement (−)</option>
              </select>
              {act.variableOperator !== 'toggle' && (
                <input
                  type="text"
                  aria-label="Variable new value"
                  value={String(act.variableValue ?? '')}
                  onChange={(e) => onChange({ ...act, variableValue: e.target.value })}
                  placeholder={act.variableOperator === 'set' ? 'Value' : '1'}
                  className="px-1.5 py-1 text-[11px] border border-slate-300 rounded bg-white"
                />
              )}
            </div>
          </div>
        )}

        {act.type === 'scroll_to' && (
          <select
            aria-label="Scroll target element"
            value={act.targetElementId || ''}
            onChange={(e) => onChange({ ...act, targetElementId: e.target.value || undefined })}
            className="w-full px-1.5 py-1 text-[11px] border border-slate-300 rounded bg-white"
          >
            <option value="">Select target layer...</option>
            {activePage.elements.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        )}

        {act.type === 'open_url' && (
          <input
            type="url"
            aria-label="External URL"
            value={act.url || ''}
            onChange={(e) => onChange({ ...act, url: e.target.value })}
            placeholder="https://example.com"
            className="w-full px-2 py-1 text-[11px] border border-slate-300 rounded bg-white"
          />
        )}

        {act.type === 'conditional' && !nested && (
          <div className="space-y-1.5 pt-1 border-t border-slate-200">
            <div className="text-[10px] font-semibold text-slate-600">IF Condition</div>
            <div className="grid grid-cols-3 gap-1">
              <select
                value={act.condition?.variableId || ''}
                onChange={(e) =>
                  onChange({
                    ...act,
                    condition: {
                      variableId: e.target.value,
                      operator: act.condition?.operator || 'eq',
                      value: act.condition?.value ?? true,
                    },
                  })
                }
                className="px-1 py-0.5 text-[10px] border border-slate-300 rounded bg-white"
              >
                <option value="">Variable</option>
                {variables.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
              <select
                value={act.condition?.operator || 'eq'}
                onChange={(e) =>
                  onChange({
                    ...act,
                    condition: {
                      variableId: act.condition?.variableId || '',
                      operator: e.target.value as PrototypeConditionOperator,
                      value: act.condition?.value ?? true,
                    },
                  })
                }
                className="px-1 py-0.5 text-[10px] border border-slate-300 rounded bg-white"
              >
                {COND_OPS.map((op) => (
                  <option key={op.value} value={op.value}>
                    {op.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={String(act.condition?.value ?? '')}
                onChange={(e) =>
                  onChange({
                    ...act,
                    condition: {
                      variableId: act.condition?.variableId || '',
                      operator: act.condition?.operator || 'eq',
                      value: e.target.value,
                    },
                  })
                }
                placeholder="Value"
                className="px-1 py-0.5 text-[10px] border border-slate-300 rounded bg-white"
              />
            </div>
            <div className="space-y-1">
              <div className="text-[10px] font-medium text-emerald-700">Then</div>
              {(act.thenActions || []).map((sub, sIdx) =>
                renderActionEditor(
                  conn,
                  sub,
                  sIdx,
                  (updated) =>
                    onChange({
                      ...act,
                      thenActions: (act.thenActions || []).map((a, i) => (i === sIdx ? updated : a)),
                    }),
                  () =>
                    onChange({
                      ...act,
                      thenActions: (act.thenActions || []).filter((_, i) => i !== sIdx),
                    }),
                  true
                )
              )}
              {(act.thenActions || []).length === 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onChange({ ...act, thenActions: [createDefaultAction('navigate', { targetPageId: otherPages[0]?.id })] })
                  }
                  className="text-[10px] text-blue-600 hover:underline cursor-pointer"
                >
                  + Add Then action
                </button>
              )}
            </div>
            <div className="space-y-1">
              <div className="text-[10px] font-medium text-slate-600">Else</div>
              {(act.elseActions || []).map((sub, sIdx) =>
                renderActionEditor(
                  conn,
                  sub,
                  sIdx,
                  (updated) =>
                    onChange({
                      ...act,
                      elseActions: (act.elseActions || []).map((a, i) => (i === sIdx ? updated : a)),
                    }),
                  () =>
                    onChange({
                      ...act,
                      elseActions: (act.elseActions || []).filter((_, i) => i !== sIdx),
                    }),
                  true
                )
              )}
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...act,
                    elseActions: [...(act.elseActions || []), createDefaultAction('close_overlay')],
                  })
                }
                className="text-[10px] text-blue-600 hover:underline cursor-pointer"
              >
                + Add Else action
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="p-3 space-y-3">
      {/* Flow Start Screen */}
      <div className="p-2 rounded border border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Flag className={`w-3.5 h-3.5 shrink-0 ${isStartPage ? 'text-blue-600 fill-blue-100' : 'text-slate-400'}`} />
          <span className="text-[11px] font-medium text-slate-800 truncate">
            {isStartPage ? `Start: ${activePage.name}` : activePage.name}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {!isStartPage && (
            <button
              type="button"
              onClick={() => onDispatch({ type: 'SET_PROTOTYPE_START_PAGE', pageId: activePage.id })}
              className="px-2 py-0.5 rounded border border-slate-200 bg-white text-[10px] font-medium text-slate-700 hover:text-blue-700 whitespace-nowrap cursor-pointer"
            >
              Set Start
            </button>
          )}
          {onLaunchPrototype && (
            <button
              type="button"
              onClick={onLaunchPrototype}
              className="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Play className="w-2.5 h-2.5" /> Play
            </button>
          )}
        </div>
      </div>

      {/* Main component scope toggle */}
      {isMain && mainComp && (
        <div className="grid grid-cols-2 gap-1 p-0.5 rounded bg-slate-100 border border-slate-200">
          <button
            type="button"
            onClick={() => setScopeMode('element')}
            className={`py-1 rounded text-[10px] font-medium cursor-pointer ${
              scopeMode === 'element' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            This Screen
          </button>
          <button
            type="button"
            onClick={() => setScopeMode('component')}
            className={`py-1 rounded text-[10px] font-medium cursor-pointer ${
              scopeMode === 'component' ? 'bg-white text-purple-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            All Instances
          </button>
        </div>
      )}

      {/* Scroll Behavior (when an element is selected) */}
      {primaryElement && (
        <label className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-medium text-slate-700">Overflow Scrolling</span>
          <select
            aria-label="Overflow scrolling"
            value={primaryElement.overflowScrolling || 'none'}
            onChange={(e) =>
              onDispatch({
                type: 'UPDATE_ELEMENTS',
                ids: [primaryElement.id],
                updater: (el) => ({ ...el, overflowScrolling: e.target.value as OverflowScrollingMode }),
              })
            }
            className="px-2 py-1 text-[11px] border border-slate-300 rounded bg-white"
          >
            <option value="none">No scrolling</option>
            <option value="vertical">Vertical</option>
            <option value="horizontal">Horizontal</option>
            <option value="both">Both directions</option>
          </select>
        </label>
      )}

      {/* Interactions List Header */}
      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
          {primaryElement
            ? editingComponentScope
              ? 'Component Interactions'
              : `Interactions · ${primaryElement.name}`
            : `Screen Triggers · ${activePage.name}`}
        </span>
        <SomaliHelpText helpId="prototype_interaction" />
        <div className="flex items-center gap-1">
          {primaryElement && !editingComponentScope && onStartTapConnect && (
            <button
              type="button"
              onClick={() => onStartTapConnect(primaryElement.id)}
              className="px-1.5 py-0.5 rounded border border-blue-200 bg-blue-50 text-blue-700 text-[10px] font-medium whitespace-nowrap cursor-pointer"
            >
              Connect
            </button>
          )}
          <button
            data-touch-target
            type="button"
            onClick={handleAddConnection}
            aria-label="Add interaction"
            className="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-medium inline-flex items-center gap-0.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Add
          </button>
        </div>
      </div>

      {connections.length === 0 ? (
        <div className="p-3 rounded border border-dashed border-slate-200 text-center text-[11px] text-slate-500">
          {primaryElement
            ? 'No interactions yet. Click Add or drag the blue node on the canvas in Prototype mode.'
            : 'No screen-level triggers. Click Add to schedule an After Delay transition.'}
        </div>
      ) : (
        <div className="space-y-2">
          {connections.map((conn) => {
            const expanded = activeExpandedId === conn.id;
            const firstSummary = conn.actions[0]
              ? summarizePrototypeAction(conn.actions[0], project)
              : 'No action';
            const extraCount = conn.actions.length > 1 ? ` +${conn.actions.length - 1}` : '';
            const needsDirection =
              conn.transition.type === 'move_in' ||
              conn.transition.type === 'move_out' ||
              conn.transition.type === 'slide_in' ||
              conn.transition.type === 'slide_out' ||
              conn.transition.type === 'push';

            return (
              <div
                key={conn.id}
                className={`rounded border ${
                  expanded ? 'border-blue-400 bg-white' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="px-2 py-1.5 flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const next = expanded ? null : conn.id;
                      setExpandedId(next);
                      onSelectConnection?.(next);
                    }}
                    className="flex-1 min-w-0 flex items-center gap-1.5 text-left cursor-pointer"
                  >
                    {expanded ? (
                      <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
                    )}
                    <Zap className="w-3 h-3 text-blue-600 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-slate-800 truncate">
                        {TRIGGER_LABELS[conn.trigger]}
                        {conn.trigger === 'after_delay' ? ` (${conn.delayMs ?? 1200}ms)` : ''}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {firstSummary}
                        {extraCount}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    title="Delete interaction"
                    onClick={() => deleteConn(conn.id)}
                    className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>

                {expanded && (
                  <div className="px-2 pb-2.5 pt-1.5 border-t border-slate-100 space-y-2">
                    {/* Trigger */}
                    <div className="grid grid-cols-2 gap-1.5">
                      <label className="block space-y-0.5">
                        <span className="text-[10px] text-slate-500">Trigger</span>
                        <select
                          aria-label="Interaction trigger"
                          value={conn.trigger}
                          onChange={(e) => {
                            const trig = e.target.value as PrototypeTriggerType;
                            updateConn(conn.id, {
                              trigger: trig,
                              delayMs: trig === 'after_delay' ? conn.delayMs ?? 1200 : conn.delayMs,
                            });
                          }}
                          className="w-full px-1.5 py-1 text-[11px] border border-slate-300 rounded bg-white"
                        >
                          {TRIGGERS.map((t) => (
                            <option key={t} value={t}>
                              {TRIGGER_LABELS[t]}
                            </option>
                          ))}
                        </select>
                      </label>
                      {conn.trigger === 'after_delay' && (
                        <label className="block space-y-0.5">
                          <span className="text-[10px] text-slate-500">Delay (ms)</span>
                          <input
                            type="number"
                            min={0}
                            max={60000}
                            step={100}
                            value={conn.delayMs ?? 1200}
                            onChange={(e) => updateConn(conn.id, { delayMs: Math.max(0, Number(e.target.value) || 0) })}
                            className="w-full px-1.5 py-1 text-[11px] tabular-nums border border-slate-300 rounded bg-white"
                          />
                        </label>
                      )}
                      {conn.trigger === 'on_drag' && (
                        <label className="block space-y-0.5">
                          <span className="text-[10px] text-slate-500">Direction</span>
                          <select
                            value={conn.dragDirection || 'any'}
                            onChange={(e) =>
                              updateConn(conn.id, {
                                dragDirection: e.target.value as PrototypeConnection['dragDirection'],
                              })
                            }
                            className="w-full px-1.5 py-1 text-[11px] border border-slate-300 rounded bg-white"
                          >
                            <option value="any">Any</option>
                            <option value="left">Left</option>
                            <option value="right">Right</option>
                            <option value="up">Up</option>
                            <option value="down">Down</option>
                          </select>
                        </label>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold text-slate-500 uppercase">Actions</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateConn(conn.id, {
                              actions: [
                                ...conn.actions,
                                createDefaultAction('set_variable', { variableId: variables[0]?.id }),
                              ],
                            })
                          }
                          className="text-[10px] text-blue-600 hover:underline cursor-pointer"
                        >
                          + Action
                        </button>
                      </div>
                      {conn.actions.map((act, idx) =>
                        renderActionEditor(
                          conn,
                          act,
                          idx,
                          (nextAct) =>
                            updateConn(conn.id, {
                              actions: conn.actions.map((a, i) => (i === idx ? nextAct : a)),
                            }),
                          () =>
                            updateConn(conn.id, {
                              actions: conn.actions.filter((_, i) => i !== idx),
                            })
                        )
                      )}
                    </div>

                    {/* Animation / Transition */}
                    <div className="pt-1.5 border-t border-slate-100 space-y-1.5">
                      <span className="text-[10px] font-semibold text-slate-500 uppercase">Animation</span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          aria-label="Transition type"
                          value={conn.transition.type}
                          onChange={(e) =>
                            updateConn(conn.id, {
                              transition: {
                                ...conn.transition,
                                type: e.target.value as PrototypeTransitionType,
                                durationMs: e.target.value === 'instant' ? 0 : conn.transition.durationMs || 280,
                              },
                            })
                          }
                          className="px-1.5 py-1 text-[11px] border border-slate-300 rounded bg-white"
                        >
                          {TRANSITIONS.map((tr) => (
                            <option key={tr.value} value={tr.value}>
                              {tr.label}
                            </option>
                          ))}
                        </select>
                        {conn.transition.type !== 'instant' && (
                          <select
                            aria-label="Easing curve"
                            value={conn.transition.easing}
                            onChange={(e) => {
                              const easing = e.target.value as PrototypeEasingType;
                              updateConn(conn.id, {
                                transition: {
                                  ...conn.transition,
                                  easing,
                                  spring: easing === 'spring' ? conn.transition.spring || DEFAULT_SPRING : undefined,
                                },
                              });
                            }}
                            className="px-1.5 py-1 text-[11px] border border-slate-300 rounded bg-white"
                          >
                            {EASINGS.map((ea) => (
                              <option key={ea.value} value={ea.value}>
                                {ea.label}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                      {conn.transition.type !== 'instant' && (
                        <div className="grid grid-cols-3 gap-1">
                          {needsDirection && (
                            <label className="block space-y-0.5">
                              <span className="text-[9px] text-slate-500">Dir</span>
                              <select
                                value={conn.transition.direction || 'left'}
                                onChange={(e) =>
                                  updateConn(conn.id, {
                                    transition: {
                                      ...conn.transition,
                                      direction: e.target.value as PrototypeTransitionDirection,
                                    },
                                  })
                                }
                                className="w-full px-1 py-0.5 text-[10px] border border-slate-300 rounded bg-white"
                              >
                                <option value="left">Left</option>
                                <option value="right">Right</option>
                                <option value="top">Up</option>
                                <option value="bottom">Down</option>
                              </select>
                            </label>
                          )}
                          <label className="block space-y-0.5">
                            <span className="text-[9px] text-slate-500">Duration ms</span>
                            <input
                              type="number"
                              min={0}
                              max={5000}
                              step={20}
                              value={conn.transition.durationMs}
                              onChange={(e) =>
                                updateConn(conn.id, {
                                  transition: { ...conn.transition, durationMs: Math.max(0, Number(e.target.value) || 0) },
                                })
                              }
                              className="w-full px-1 py-0.5 text-[10px] tabular-nums border border-slate-300 rounded bg-white"
                            />
                          </label>
                          <label className="block space-y-0.5">
                            <span className="text-[9px] text-slate-500">Delay ms</span>
                            <input
                              type="number"
                              min={0}
                              max={10000}
                              step={50}
                              value={conn.transition.delayMs || 0}
                              onChange={(e) =>
                                updateConn(conn.id, {
                                  transition: { ...conn.transition, delayMs: Math.max(0, Number(e.target.value) || 0) },
                                })
                              }
                              className="w-full px-1 py-0.5 text-[10px] tabular-nums border border-slate-300 rounded bg-white"
                            />
                          </label>
                        </div>
                      )}
                      {conn.transition.easing === 'spring' && conn.transition.type !== 'instant' && (
                        <div className="grid grid-cols-3 gap-1">
                          {(['stiffness', 'damping', 'mass'] as const).map((field) => (
                            <label key={field} className="block space-y-0.5">
                              <span className="text-[9px] text-slate-500 capitalize">{field}</span>
                              <input
                                type="number"
                                step={field === 'mass' ? 0.1 : 10}
                                value={(conn.transition.spring || DEFAULT_SPRING)[field]}
                                onChange={(e) =>
                                  updateConn(conn.id, {
                                    transition: {
                                      ...conn.transition,
                                      spring: {
                                        ...(conn.transition.spring || DEFAULT_SPRING),
                                        [field]: Math.max(0.1, Number(e.target.value) || 1),
                                      },
                                    },
                                  })
                                }
                                className="w-full px-1 py-0.5 text-[10px] tabular-nums border border-slate-300 rounded bg-white"
                              />
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
