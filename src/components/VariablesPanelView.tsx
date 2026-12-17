import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Download,
  Link2,
  Maximize2,
  Plus,
  Search,
  Trash2,
  Unlink2,
  Upload,
  X,
} from 'lucide-react';
import {
  DesignTokenExportFormat,
  DesignVariable,
  ProjectState,
  VariableModeValue,
  VariableScope,
  VariableType,
} from '../types/studio';
import { exportTokens, importTokensFromJson } from '../engine/DesignTokenManager';
import { sanitizeSlug } from '../utils/exportEngine';
import { saveExportedFile } from '../utils/projectStorage';
import { getVariableUsage } from '../engine/VariableBindingManager';
import {
  createVariableAlias,
  isVariableAlias,
  searchVariables,
  wouldCreateAliasCycle,
} from '../engine/VariableRegistry';
import { resolveActiveModes, resolveVariableValue } from '../engine/VariableResolver';
import { StudioAction } from '../utils/studioReducer';
import { SomaliHelpText } from './SomaliHelpText';

interface VariablesPanelViewProps {
  project: ProjectState;
  onDispatch: React.Dispatch<StudioAction>;
  fullTableOpen?: boolean;
  onToggleFullTable?: (open: boolean) => void;
}

const SCOPE_OPTIONS: { value: VariableScope; label: string }[] = [
  { value: 'ALL_SCOPES', label: 'All scopes' },
  { value: 'ALL_FILLS', label: 'Fills' },
  { value: 'TEXT_FILL', label: 'Text color' },
  { value: 'STROKE_COLOR', label: 'Stroke' },
  { value: 'WIDTH_HEIGHT', label: 'Width / Height' },
  { value: 'PADDING', label: 'Padding' },
  { value: 'GAP', label: 'Gap' },
  { value: 'CORNER_RADIUS', label: 'Radius' },
  { value: 'OPACITY', label: 'Opacity' },
  { value: 'FONT_SIZE', label: 'Font size' },
  { value: 'TEXT_CONTENT', label: 'Text content' },
  { value: 'VISIBILITY', label: 'Visibility' },
  { value: 'COMPONENT_PROP', label: 'Component prop' },
];

export const VariablesPanelView: React.FC<VariablesPanelViewProps> = ({
  project,
  onDispatch,
  fullTableOpen = false,
  onToggleFullTable,
}) => {
  const collections = project.variableCollections || [];
  const variables = project.variables || [];

  const [selectedColId, setSelectedColId] = useState<string>(() => collections[0]?.id || '');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<VariableType | 'all'>('all');
  const [unusedOnly, setUnusedOnly] = useState(false);

  const [addingCol, setAddingCol] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [addingMode, setAddingMode] = useState(false);
  const [newModeName, setNewModeName] = useState('');

  const [addingVar, setAddingVar] = useState(false);
  const [newVarName, setNewVarName] = useState('');
  const [newVarType, setNewVarType] = useState<VariableType>('color');
  const [newVarScope, setNewVarScope] = useState<VariableScope>('ALL_SCOPES');
  const [newVarValue, setNewVarValue] = useState('#2563EB');

  const [aliasingKey, setAliasingKey] = useState<string | null>(null);
  const [editingNameId, setEditingNameId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!fullTableOpen || !onToggleFullTable) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (editingNameId || aliasingKey) return;
      e.preventDefault();
      e.stopPropagation();
      onToggleFullTable(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fullTableOpen, onToggleFullTable, editingNameId, aliasingKey]);

  const activeCol = collections.find((c) => c.id === selectedColId) || collections[0];
  const activeModes = useMemo(() => resolveActiveModes(project), [project]);
  const activeModeId = activeCol ? activeModes[activeCol.id] || activeCol.defaultModeId : '';

  const varMap = useMemo(() => new Map(variables.map((v) => [v.id, v])), [variables]);
  const colMap = useMemo(() => new Map(collections.map((c) => [c.id, c])), [collections]);
  const usageMap = useMemo(() => getVariableUsage(project), [project]);

  const filteredVars = useMemo(() => {
    if (!activeCol) return [];
    const base = searchVariables(project, {
      query,
      type: typeFilter,
      collectionId: activeCol.id,
    });
    if (!unusedOnly) return base;
    return base.filter((v) => (usageMap[v.id] || []).length === 0);
  }, [project, activeCol, query, typeFilter, unusedOnly, usageMap]);

  const showToast = (kind: 'ok' | 'err', text: string) => {
    setStatusMsg({ kind, text });
    window.setTimeout(() => {
      setStatusMsg((cur) => (cur?.text === text ? null : cur));
    }, 3200);
  };

  const handleSetValue = (variable: DesignVariable, modeId: string, nextValue: VariableModeValue) => {
    if (isVariableAlias(nextValue) && wouldCreateAliasCycle(variables, variable.id, nextValue.id)) {
      showToast('err', 'Circular alias blocked — target already references this variable.');
      return;
    }
    onDispatch({ type: 'SET_VARIABLE_VALUE', variableId: variable.id, modeId, value: nextValue });
  };

  const handleCreateVariable = () => {
    if (!activeCol) return;
    const trimmed = newVarName.trim();
    if (!trimmed) return;
    const initial: VariableModeValue =
      newVarType === 'number'
        ? Number(newVarValue) || 0
        : newVarType === 'boolean'
        ? newVarValue === 'true'
        : newVarType === 'color'
        ? /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(newVarValue.trim())
          ? newVarValue.trim()
          : '#2563EB'
        : newVarValue;
    onDispatch({
      type: 'ADD_VARIABLE',
      collectionId: activeCol.id,
      name: trimmed,
      varType: newVarType,
      scopes: [newVarScope],
      initialValue: initial,
    });
    setNewVarName('');
    setAddingVar(false);
    showToast('ok', `Added ${trimmed}`);
  };

  const handleExport = async (format: DesignTokenExportFormat) => {
    const { content, mime, ext } = exportTokens(project, format);
    const slug = sanitizeSlug(project.metadata.name, 'design-tokens');
    const filename = `${slug}-tokens.${ext}`;
    await saveExportedFile(new Blob([content], { type: mime }), filename);
    showToast('ok', `Exported ${filename}`);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const res = importTokensFromJson(project, text);
    if (!res.ok) {
      showToast('err', res.error || 'Import failed.');
      return;
    }
    onDispatch({ type: 'IMPORT_DESIGN_TOKENS', jsonText: text });
    showToast('ok', `Imported ${res.importedCount} new, updated ${res.updatedCount}.`);
  };

  const renderValueCell = (variable: DesignVariable, modeId: string) => {
    const raw = variable.valuesByMode[modeId];
    const isAlias = isVariableAlias(raw);
    const cellKey = `${variable.id}:${modeId}`;
    const aliasTarget = isAlias ? varMap.get(raw.id) : undefined;
    const resolved = resolveVariableValue(variable.id, varMap, colMap, { ...activeModes, [variable.collectionId]: modeId }, undefined, modeId);

    const aliasCandidates = variables.filter(
      (v) => v.id !== variable.id && v.type === variable.type
    );

    if (aliasingKey === cellKey) {
      return (
        <div className="flex items-center gap-1 min-w-0">
          <select
            aria-label={`Alias ${variable.name}`}
            autoFocus
            value={isAlias ? raw.id : ''}
            onChange={(e) => {
              const targetId = e.target.value;
              if (targetId) {
                handleSetValue(variable, modeId, createVariableAlias(targetId));
              } else {
                handleSetValue(variable, modeId, resolved.value);
              }
              setAliasingKey(null);
            }}
            onBlur={() => setAliasingKey(null)}
            className="flex-1 min-w-0 px-1 py-0.5 text-[10px] border border-blue-400 rounded bg-white"
          >
            <option value="">Direct value</option>
            {aliasCandidates.map((cand) => {
              const createsCycle = wouldCreateAliasCycle(variables, variable.id, cand.id);
              return (
                <option key={cand.id} value={cand.id}>
                  {cand.name}{createsCycle ? ' (cycle)' : ''}
                </option>
              );
            })}
          </select>
        </div>
      );
    }

    if (isAlias) {
      return (
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={() => setAliasingKey(cellKey)}
            className="flex-1 min-w-0 px-1.5 py-0.5 rounded border border-blue-200 bg-blue-50 text-blue-800 text-[10px] inline-flex items-center gap-1 truncate cursor-pointer"
            title={`Alias to ${aliasTarget?.name || 'missing'} → ${String(resolved.value)}`}
          >
            {variable.type === 'color' && typeof resolved.value === 'string' && (
              <span
                className="w-2.5 h-2.5 rounded-xs border border-slate-300 shrink-0"
                style={{ backgroundColor: resolved.value }}
              />
            )}
            <Link2 className="w-2.5 h-2.5 shrink-0" />
            <span className="truncate">{aliasTarget?.name || 'Missing'}</span>
          </button>
          <button
            type="button"
            title="Detach alias to literal value"
            onClick={() => handleSetValue(variable, modeId, resolved.value)}
            className="p-0.5 text-slate-400 hover:text-slate-800 cursor-pointer shrink-0"
          >
            <Unlink2 className="w-3 h-3" />
          </button>
        </div>
      );
    }

    return (
      <div className="flex items-center gap-1 min-w-0">
        {variable.type === 'color' && (
          <>
            <input
              type="color"
              aria-label={`${variable.name} color picker`}
              value={typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw) ? raw : '#2563EB'}
              onChange={(e) => handleSetValue(variable, modeId, e.target.value.toUpperCase())}
              className="w-5 h-5 rounded-xs border border-slate-300 cursor-pointer shrink-0 bg-white"
            />
            <input
              type="text"
              aria-label={`${variable.name} color hex`}
              value={String(raw ?? '')}
              onChange={(e) => handleSetValue(variable, modeId, e.target.value)}
              className="flex-1 min-w-0 w-16 px-1 py-0.5 text-[10px] font-mono border border-slate-200 rounded bg-white"
            />
          </>
        )}
        {variable.type === 'number' && (
          <input
            type="number"
            aria-label={`${variable.name} value`}
            value={typeof raw === 'number' ? raw : 0}
            onChange={(e) => handleSetValue(variable, modeId, Number(e.target.value))}
            className="flex-1 min-w-0 w-14 px-1.5 py-0.5 text-[11px] font-mono tabular-nums border border-slate-200 rounded bg-white"
          />
        )}
        {variable.type === 'string' && (
          <input
            type="text"
            aria-label={`${variable.name} value`}
            value={String(raw ?? '')}
            onChange={(e) => handleSetValue(variable, modeId, e.target.value)}
            className="flex-1 min-w-0 px-1.5 py-0.5 text-[11px] border border-slate-200 rounded bg-white"
          />
        )}
        {variable.type === 'boolean' && (
          <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              aria-label={`${variable.name} toggle`}
              checked={Boolean(raw)}
              onChange={(e) => handleSetValue(variable, modeId, e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>{Boolean(raw) ? 'True' : 'False'}</span>
          </label>
        )}
        {aliasCandidates.length > 0 && (
          <button
            type="button"
            title="Create variable alias"
            aria-label={`Link alias for ${variable.name}`}
            onClick={() => setAliasingKey(cellKey)}
            className="p-0.5 text-slate-400 hover:text-blue-600 cursor-pointer shrink-0"
          >
            <Link2 className="w-3 h-3" />
          </button>
        )}
      </div>
    );
  };

  const renderVariableName = (v: DesignVariable) => {
    const uses = (usageMap[v.id] || []).length;
    if (editingNameId === v.id) {
      return (
        <input
          type="text"
          autoFocus
          value={nameDraft}
          onChange={(e) => setNameDraft(e.target.value)}
          onBlur={() => {
            if (nameDraft.trim() && nameDraft.trim() !== v.name) {
              onDispatch({ type: 'RENAME_VARIABLE_SAFE', variableId: v.id, name: nameDraft.trim() });
            }
            setEditingNameId(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              (e.target as HTMLInputElement).blur();
            } else if (e.key === 'Escape') {
              e.stopPropagation();
              setEditingNameId(null);
            }
          }}
          className="w-full px-1 py-0.5 text-[11px] border border-blue-400 rounded bg-white"
        />
      );
    }
    return (
      <div className="min-w-0">
        <button
          type="button"
          onDoubleClick={() => {
            setEditingNameId(v.id);
            setNameDraft(v.name);
          }}
          onClick={() => {
            setEditingNameId(v.id);
            setNameDraft(v.name);
          }}
          title="Click to safely rename variable"
          className="text-left text-[11px] font-medium text-slate-800 hover:text-blue-700 truncate block w-full cursor-text"
        >
          {v.name}
        </button>
        <div className="text-[10px] text-slate-400 tabular-nums">
          {v.type} · {uses === 0 ? 'Unused' : `${uses} ${uses === 1 ? 'use' : 'uses'}`}
        </div>
      </div>
    );
  };

  const renderCollectionBar = () => (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1">
        <select
          aria-label="Variable collection"
          value={activeCol?.id || ''}
          onChange={(e) => setSelectedColId(e.target.value)}
          className="flex-1 min-w-0 px-2 py-1 text-[11px] font-medium border border-slate-300 rounded bg-white text-slate-800"
        >
          {collections.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({variables.filter((v) => v.collectionId === c.id).length})
            </option>
          ))}
        </select>
        <button
          type="button"
          title="New collection"
          onClick={() => setAddingCol((v) => !v)}
          className="p-1.5 rounded border border-slate-200 bg-white text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <Plus className="w-3 h-3" />
        </button>
        {onToggleFullTable && !fullTableOpen && (
          <button
            type="button"
            title="Open full multi-mode table"
            aria-label="Open full variables table"
            onClick={() => onToggleFullTable(true)}
            className="p-1.5 rounded border border-slate-200 bg-white text-slate-600 hover:text-blue-600 cursor-pointer"
          >
            <Maximize2 className="w-3 h-3" />
          </button>
        )}
      </div>

      {addingCol && (
        <div className="flex items-center gap-1">
          <input
            type="text"
            autoFocus
            value={newColName}
            onChange={(e) => setNewColName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && newColName.trim()) {
                onDispatch({ type: 'ADD_VARIABLE_COLLECTION', name: newColName.trim(), initialModes: ['Default'] });
                setNewColName('');
                setAddingCol(false);
              }
            }}
            placeholder="Collection name"
            className="flex-1 min-w-0 px-2 py-1 text-[11px] border border-slate-300 rounded bg-white"
          />
          <button
            type="button"
            onClick={() => {
              if (!newColName.trim()) return;
              onDispatch({ type: 'ADD_VARIABLE_COLLECTION', name: newColName.trim(), initialModes: ['Default'] });
              setNewColName('');
              setAddingCol(false);
            }}
            className="px-2 py-1 rounded bg-blue-600 text-white text-[11px] font-medium cursor-pointer"
          >
            Add
          </button>
        </div>
      )}

      {activeCol && (
        <div className="flex items-center gap-1 flex-wrap">
          {activeCol.modes.map((mode) => {
            const isActive = mode.id === activeModeId;
            return (
              <div key={mode.id} className="inline-flex items-center">
                <button
                  type="button"
                  onClick={() =>
                    onDispatch({
                      type: 'SET_ACTIVE_VARIABLE_MODE',
                      collectionId: activeCol.id,
                      modeId: mode.id,
                    })
                  }
                  className={`px-2 py-0.5 text-[10px] font-medium rounded-l border whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                  } ${activeCol.modes.length <= 1 ? 'rounded-r' : ''}`}
                >
                  {mode.name}
                </button>
                {activeCol.modes.length > 1 && (
                  <button
                    type="button"
                    title={`Delete ${mode.name} mode`}
                    onClick={() =>
                      onDispatch({
                        type: 'DELETE_VARIABLE_MODE',
                        collectionId: activeCol.id,
                        modeId: mode.id,
                      })
                    }
                    className={`px-1 py-0.5 text-[10px] rounded-r border-y border-r cursor-pointer ${
                      isActive
                        ? 'bg-slate-800 border-slate-900 text-slate-300 hover:text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-400 hover:text-rose-600'
                    }`}
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => setAddingMode((v) => !v)}
            className="px-1.5 py-0.5 text-[10px] font-medium text-blue-600 hover:bg-blue-50 rounded border border-dashed border-blue-300 whitespace-nowrap cursor-pointer"
          >
            + Mode
          </button>
        </div>
      )}

      {addingMode && activeCol && (
        <div className="flex items-center gap-1">
          <input
            type="text"
            autoFocus
            value={newModeName}
            onChange={(e) => setNewModeName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && newModeName.trim()) {
                onDispatch({ type: 'ADD_VARIABLE_MODE', collectionId: activeCol.id, name: newModeName.trim() });
                setNewModeName('');
                setAddingMode(false);
              }
            }}
            placeholder="Mode name (e.g. High Contrast)"
            className="flex-1 min-w-0 px-2 py-1 text-[11px] border border-slate-300 rounded bg-white"
          />
          <button
            type="button"
            onClick={() => {
              if (!newModeName.trim()) return;
              onDispatch({ type: 'ADD_VARIABLE_MODE', collectionId: activeCol.id, name: newModeName.trim() });
              setNewModeName('');
              setAddingMode(false);
            }}
            className="px-2 py-1 rounded bg-blue-600 text-white text-[11px] font-medium cursor-pointer"
          >
            Add
          </button>
        </div>
      )}
    </div>
  );

  const renderAddVarForm = () =>
    addingVar && (
      <div className="p-2 rounded border border-blue-200 bg-blue-50/40 space-y-1.5">
        <input
          type="text"
          autoFocus
          aria-label="New variable name"
          value={newVarName}
          onChange={(e) => setNewVarName(e.target.value)}
          placeholder="e.g. brand/highlight"
          className="w-full px-2 py-1 text-[11px] border border-slate-300 rounded bg-white"
        />
        <div className="grid grid-cols-2 gap-1.5">
          <select
            aria-label="New variable type"
            value={newVarType}
            onChange={(e) => {
              const t = e.target.value as VariableType;
              setNewVarType(t);
              setNewVarValue(t === 'color' ? '#2563EB' : t === 'number' ? '16' : t === 'boolean' ? 'true' : 'Label');
            }}
            className="px-1.5 py-1 text-[11px] border border-slate-300 rounded bg-white"
          >
            <option value="color">Color</option>
            <option value="number">Number</option>
            <option value="string">String</option>
            <option value="boolean">Boolean</option>
          </select>
          <select
            aria-label="New variable scope"
            value={newVarScope}
            onChange={(e) => setNewVarScope(e.target.value as VariableScope)}
            className="px-1.5 py-1 text-[11px] border border-slate-300 rounded bg-white"
          >
            {SCOPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-1.5">
          {newVarType === 'color' && (
            <input
              type="color"
              value={/^#[0-9a-fA-F]{6}$/.test(newVarValue) ? newVarValue : '#2563EB'}
              onChange={(e) => setNewVarValue(e.target.value.toUpperCase())}
              className="w-7 h-7 rounded border border-slate-300 bg-white shrink-0"
            />
          )}
          {newVarType === 'boolean' ? (
            <select
              value={newVarValue}
              onChange={(e) => setNewVarValue(e.target.value)}
              className="flex-1 px-2 py-1 text-[11px] border border-slate-300 rounded bg-white"
            >
              <option value="true">True</option>
              <option value="false">False</option>
            </select>
          ) : (
            <input
              type={newVarType === 'number' ? 'number' : 'text'}
              aria-label="New variable initial value"
              value={newVarValue}
              onChange={(e) => setNewVarValue(e.target.value)}
              placeholder="Initial value"
              className="flex-1 min-w-0 px-2 py-1 text-[11px] border border-slate-300 rounded bg-white"
            />
          )}
          <button
            type="button"
            onClick={handleCreateVariable}
            className="px-2.5 py-1 rounded bg-blue-600 text-white text-[11px] font-medium whitespace-nowrap cursor-pointer"
          >
            Create
          </button>
        </div>
      </div>
    );

  const renderFilterBar = () => (
    <div className="flex items-center gap-1">
      <div className="relative flex-1 min-w-0">
        <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search variables..."
          className="w-full pl-6 pr-2 py-1 text-[11px] border border-slate-200 rounded bg-slate-50 focus:bg-white"
        />
      </div>
      <select
        aria-label="Filter by variable type"
        value={typeFilter}
        onChange={(e) => setTypeFilter(e.target.value as VariableType | 'all')}
        className="px-1.5 py-1 text-[10px] border border-slate-200 rounded bg-white text-slate-700"
      >
        <option value="all">All</option>
        <option value="color">Color</option>
        <option value="number">Number</option>
        <option value="string">String</option>
        <option value="boolean">Bool</option>
      </select>
      <button
        type="button"
        onClick={() => setUnusedOnly((v) => !v)}
        className={`px-1.5 py-1 text-[10px] font-medium rounded border whitespace-nowrap cursor-pointer ${
          unusedOnly ? 'border-amber-400 bg-amber-50 text-amber-800' : 'border-slate-200 bg-white text-slate-600'
        }`}
      >
        Unused
      </button>
    </div>
  );

  const renderTokenActions = (compact = false) => (
    <div
      className={`flex items-center justify-between gap-1 pt-2 border-t border-slate-200 ${
        compact ? 'flex-nowrap' : 'flex-wrap'
      }`}
    >
      <div className="flex items-center gap-1 min-w-0">
        <button
          type="button"
          onClick={() => handleExport('json')}
          className={`${compact ? 'px-1.5 gap-0.5' : 'px-2 gap-1'} py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[10px] font-medium text-slate-700 inline-flex items-center whitespace-nowrap cursor-pointer shrink-0`}
        >
          <Download className="w-2.5 h-2.5 shrink-0" /> JSON
        </button>
        <button
          type="button"
          onClick={() => handleExport('css')}
          className={`${compact ? 'px-1.5' : 'px-2'} py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[10px] font-medium text-slate-700 whitespace-nowrap cursor-pointer shrink-0`}
        >
          CSS
        </button>
        <button
          type="button"
          onClick={() => handleExport('android_xml')}
          className={`${compact ? 'px-1.5' : 'px-2'} py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[10px] font-medium text-slate-700 whitespace-nowrap cursor-pointer shrink-0`}
        >
          XML
        </button>
      </div>
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className={`${compact ? 'px-1.5 gap-0.5' : 'px-2 gap-1'} py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[10px] font-medium text-slate-700 inline-flex items-center whitespace-nowrap cursor-pointer shrink-0`}
      >
        <Upload className="w-2.5 h-2.5 shrink-0" /> Import
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleImportFile}
        className="hidden"
      />
    </div>
  );

  return (
    <div className="flex flex-col h-full min-h-0 p-2.5 space-y-2.5">
      <SomaliHelpText helpId="variables_panel" />
      {renderCollectionBar()}
      {renderFilterBar()}

      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 tabular-nums">
          {filteredVars.length} {filteredVars.length === 1 ? 'Variable' : 'Variables'}
        </span>
        <button
          type="button"
          onClick={() => setAddingVar((v) => !v)}
          disabled={!activeCol}
          className="px-2 py-1 rounded bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-[10px] font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-3 h-3" /> Variable
        </button>
      </div>

      {renderAddVarForm()}

      {statusMsg && (
        <div
          role="status"
          className={`px-2 py-1.5 rounded text-[10px] font-medium flex items-center gap-1.5 ${
            statusMsg.kind === 'err'
              ? 'bg-rose-50 text-rose-700 border border-rose-200'
              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
          }`}
        >
          {statusMsg.kind === 'err' && <AlertCircle className="w-3 h-3 shrink-0" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Compact variable list showing the active mode value */}
      <div className="flex-1 min-h-0 overflow-y-auto studio-scroll divide-y divide-slate-100 border border-slate-200 rounded bg-white">
        {filteredVars.length === 0 ? (
          <div className="p-4 text-center text-[11px] text-slate-500">
            No variables match this filter.
          </div>
        ) : (
          filteredVars.map((v) => (
            <div key={v.id} className="px-2 py-1.5 space-y-1 hover:bg-slate-50/70">
              <div className="flex items-start justify-between gap-1.5 min-w-0">
                <div className="flex-1 min-w-0">{renderVariableName(v)}</div>
                <button
                  type="button"
                  title={`Delete ${v.name}`}
                  onClick={() => onDispatch({ type: 'DELETE_VARIABLE_SAFE', variableId: v.id })}
                  className="p-0.5 text-slate-300 hover:text-rose-600 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
              <div className="min-w-0">{activeModeId ? renderValueCell(v, activeModeId) : null}</div>
            </div>
          ))
        )}
      </div>

      {renderTokenActions(true)}

      {/* Full Multi-Mode Spreadsheet Modal */}
      {fullTableOpen &&
        onToggleFullTable &&
        createPortal(
          <div
            className="fixed inset-0 z-[1050] bg-slate-900/50 flex items-center justify-center p-4"
            onMouseDown={() => onToggleFullTable(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Variables & Design Tokens"
              onMouseDown={(e) => e.stopPropagation()}
              className="w-full max-w-5xl h-[82vh] rounded-xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 m-0">
                    Variables &amp; Design Tokens
                  </h2>
                  <p className="text-[11px] text-slate-500 m-0">
                    Edit values across every collection mode. Bound canvas elements update immediately.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close variables table"
                  onClick={() => onToggleFullTable(false)}
                  className="p-1.5 rounded border border-slate-200 bg-white text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 flex-1 min-h-0 flex flex-col gap-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
                  {renderCollectionBar()}
                  <div className="space-y-2">
                    {renderFilterBar()}
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setAddingVar((v) => !v)}
                        className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Variable
                      </button>
                    </div>
                  </div>
                </div>
                {renderAddVarForm()}

                {statusMsg && (
                  <div
                    role="status"
                    className={`px-3 py-2 rounded text-xs font-medium ${
                      statusMsg.kind === 'err'
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    }`}
                  >
                    {statusMsg.text}
                  </div>
                )}

                <div className="flex-1 min-h-0 overflow-auto studio-scroll border border-slate-200 rounded-lg">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
                      <tr>
                        <th className="px-3 py-2 font-semibold text-slate-700 min-w-[200px]">Name</th>
                        <th className="px-3 py-2 font-semibold text-slate-700 w-24">Scope</th>
                        {(activeCol?.modes || []).map((mode) => (
                          <th key={mode.id} className="px-3 py-2 font-semibold text-slate-700 min-w-[160px]">
                            <span className="inline-flex items-center gap-1.5">
                              {mode.name}
                              {mode.id === activeModeId && (
                                <span className="text-[10px] font-normal text-blue-600">Active</span>
                              )}
                            </span>
                          </th>
                        ))}
                        <th className="px-2 py-2 w-10" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredVars.map((v) => (
                        <tr key={v.id} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2 align-middle">{renderVariableName(v)}</td>
                          <td className="px-3 py-2 align-middle">
                            <select
                              aria-label={`${v.name} scope`}
                              value={v.scopes[0] || 'ALL_SCOPES'}
                              onChange={(e) =>
                                onDispatch({
                                  type: 'UPDATE_VARIABLE',
                                  variableId: v.id,
                                  patch: { scopes: [e.target.value as VariableScope] },
                                })
                              }
                              className="px-1.5 py-0.5 text-[10px] border border-slate-200 rounded bg-white"
                            >
                              {SCOPE_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          {(activeCol?.modes || []).map((mode) => (
                            <td key={mode.id} className="px-3 py-2 align-middle">
                              {renderValueCell(v, mode.id)}
                            </td>
                          ))}
                          <td className="px-2 py-2 text-right">
                            <button
                              type="button"
                              title={`Delete ${v.name}`}
                              onClick={() => onDispatch({ type: 'DELETE_VARIABLE_SAFE', variableId: v.id })}
                              className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {renderTokenActions()}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
