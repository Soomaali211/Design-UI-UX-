import {
  DesignSystemConfig,
  DesignTokenExportFormat,
  DesignVariable,
  ProjectState,
  VariableCollection,
  VariableModeValue,
  VariableScope,
  VariableType,
} from '../types/studio';
import { uid } from '../utils/defaults';
import {
  coerceVariableLiteral,
  createVariableAlias,
  DEFAULT_COLORS_COLLECTION_ID,
  DEFAULT_SPACING_COLLECTION_ID,
  isVariableAlias,
  wouldCreateAliasCycle,
} from './VariableRegistry';
import { resolveActiveModes, resolveVariableValue } from './VariableResolver';

function toCssSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'token';
}

function toAndroidResourceName(input: string): string {
  const cleaned = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!cleaned) return 'token';
  return /^[0-9]/.test(cleaned) ? `t_${cleaned}` : cleaned;
}

function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, "\\'");
}

export interface ExportedTokenDocument {
  $schema: string;
  format: 'forma-design-tokens';
  version: 1;
  project: string;
  exportedAt: string;
  collections: Array<{
    name: string;
    defaultMode: string;
    modes: string[];
    tokens: Record<
      string,
      {
        $type: VariableType;
        $value: string | number | boolean;
        $description?: string;
        $scopes?: VariableScope[];
        $modes?: Record<string, string | number | boolean>;
      }
    >;
  }>;
}

function serializeModeValue(
  val: VariableModeValue,
  varById: ReadonlyMap<string, DesignVariable>,
  colById: ReadonlyMap<string, VariableCollection>
): string | number | boolean {
  if (isVariableAlias(val)) {
    const target = varById.get(val.id);
    const col = target ? colById.get(target.collectionId) : undefined;
    if (target && col) return `{${col.name}.${target.name}}`;
    return '';
  }
  return val;
}

/** Export project variables and modes as W3C DTCG-inspired JSON with alias preservation. */
export function exportTokensToJson(project: ProjectState): string {
  const collections = project.variableCollections || [];
  const variables = project.variables || [];
  const varById = new Map(variables.map((v) => [v.id, v]));
  const colById = new Map(collections.map((c) => [c.id, c]));

  const doc: ExportedTokenDocument = {
    $schema: 'https://tr.designtokens.org/format/',
    format: 'forma-design-tokens',
    version: 1,
    project: project.metadata.name,
    exportedAt: new Date().toISOString(),
    collections: collections.map((col) => {
      const defMode = col.modes.find((m) => m.id === col.defaultModeId) || col.modes[0];
      const tokens: ExportedTokenDocument['collections'][number]['tokens'] = {};
      for (const v of variables) {
        if (v.collectionId !== col.id || v.hiddenFromPublishing) continue;
        const modesRecord: Record<string, string | number | boolean> = {};
        for (const mode of col.modes) {
          const raw = v.valuesByMode[mode.id];
          if (raw !== undefined) {
            modesRecord[mode.name] = serializeModeValue(raw, varById, colById);
          }
        }
        const defaultRaw = defMode ? v.valuesByMode[defMode.id] : Object.values(v.valuesByMode)[0];
        tokens[v.name] = {
          $type: v.type,
          $value: defaultRaw !== undefined ? serializeModeValue(defaultRaw, varById, colById) : '',
          ...(v.description ? { $description: v.description } : {}),
          ...(v.scopes.length > 0 ? { $scopes: [...v.scopes] } : {}),
          ...(col.modes.length > 1 ? { $modes: modesRecord } : {}),
        };
      }
      return {
        name: col.name,
        defaultMode: defMode?.name || 'Default',
        modes: col.modes.map((m) => m.name),
        tokens,
      };
    }),
  };

  return JSON.stringify(doc, null, 2);
}

function formatCssValue(
  variable: DesignVariable,
  val: VariableModeValue,
  varById: ReadonlyMap<string, DesignVariable>,
  colById: ReadonlyMap<string, VariableCollection>
): string {
  if (isVariableAlias(val)) {
    const target = varById.get(val.id);
    const col = target ? colById.get(target.collectionId) : undefined;
    if (target && col) {
      return `var(--${toCssSlug(col.name)}-${toCssSlug(target.name)})`;
    }
  }
  if (variable.type === 'number' && typeof val === 'number') {
    const isUnitless =
      variable.scopes.includes('OPACITY') ||
      variable.scopes.includes('LINE_HEIGHT') ||
      variable.scopes.includes('FONT_WEIGHT');
    return isUnitless ? String(val) : `${val}px`;
  }
  if (variable.type === 'string' && typeof val === 'string') {
    return JSON.stringify(val);
  }
  return String(val);
}

/** Export project variables as CSS custom properties (`:root` + `[data-mode-<collection>="<mode>"]`). */
export function exportTokensToCss(project: ProjectState): string {
  const collections = project.variableCollections || [];
  const variables = project.variables || [];
  const varById = new Map(variables.map((v) => [v.id, v]));
  const colById = new Map(collections.map((c) => [c.id, c]));

  const lines: string[] = [
    `/* Design Tokens exported from ${project.metadata.name} */`,
    ':root {',
  ];

  for (const col of collections) {
    const defMode = col.modes.find((m) => m.id === col.defaultModeId) || col.modes[0];
    if (!defMode) continue;
    const colVars = variables.filter((v) => v.collectionId === col.id && !v.hiddenFromPublishing);
    if (colVars.length === 0) continue;
    lines.push(`  /* ${col.name} (${defMode.name}) */`);
    for (const v of colVars) {
      const raw = v.valuesByMode[defMode.id];
      if (raw === undefined) continue;
      const cssName = `--${toCssSlug(col.name)}-${toCssSlug(v.name)}`;
      lines.push(`  ${cssName}: ${formatCssValue(v, raw, varById, colById)};`);
    }
  }
  lines.push('}');

  for (const col of collections) {
    const colVars = variables.filter((v) => v.collectionId === col.id && !v.hiddenFromPublishing);
    if (colVars.length === 0) continue;
    for (const mode of col.modes) {
      if (mode.id === col.defaultModeId) continue;
      const colSlug = toCssSlug(col.name);
      const modeSlug = toCssSlug(mode.name);
      const selector =
        colSlug === 'colors' && (modeSlug === 'dark' || modeSlug === 'light')
          ? `[data-theme="${modeSlug}"], [data-mode-${colSlug}="${modeSlug}"]`
          : `[data-mode-${colSlug}="${modeSlug}"]`;
      lines.push('');
      lines.push(`${selector} {`);
      for (const v of colVars) {
        const raw = v.valuesByMode[mode.id];
        if (raw === undefined) continue;
        const cssName = `--${colSlug}-${toCssSlug(v.name)}`;
        lines.push(`  ${cssName}: ${formatCssValue(v, raw, varById, colById)};`);
      }
      lines.push('}');
    }
  }

  return lines.join('\n') + '\n';
}

/** Export active-mode resolved variables as Android XML `<resources>`. */
export function exportTokensToAndroidXml(project: ProjectState): string {
  const collections = project.variableCollections || [];
  const variables = project.variables || [];
  const varById = new Map(variables.map((v) => [v.id, v]));
  const colById = new Map(collections.map((c) => [c.id, c]));
  const modes = resolveActiveModes(project);

  const lines: string[] = [
    '<?xml version="1.0" encoding="utf-8"?>',
    `<!-- Design Tokens exported from ${escapeXml(project.metadata.name)} -->`,
    '<resources>',
  ];

  for (const v of variables) {
    if (v.hiddenFromPublishing) continue;
    const col = colById.get(v.collectionId);
    const resName = toAndroidResourceName(`${col?.name || 'token'}_${v.name}`);
    const resolved = resolveVariableValue(v.id, varById, colById, modes);
    if (!resolved.ok) continue;

    if (v.type === 'color' && typeof resolved.value === 'string') {
      lines.push(`  <color name="${resName}">${escapeXml(resolved.value)}</color>`);
    } else if (v.type === 'number' && typeof resolved.value === 'number') {
      const unit = v.scopes.includes('FONT_SIZE') ? 'sp' : 'dp';
      lines.push(`  <dimen name="${resName}">${resolved.value}${unit}</dimen>`);
    } else if (v.type === 'string') {
      lines.push(`  <string name="${resName}">${escapeXml(String(resolved.value))}</string>`);
    } else if (v.type === 'boolean') {
      lines.push(`  <bool name="${resName}">${Boolean(resolved.value)}</bool>`);
    }
  }

  lines.push('</resources>\n');
  return lines.join('\n');
}

const TOKEN_EXPORTERS: Record<
  DesignTokenExportFormat,
  { mime: string; ext: string; exportFn: (project: ProjectState) => string }
> = {
  json: { mime: 'application/json;charset=utf-8', ext: 'json', exportFn: exportTokensToJson },
  css: { mime: 'text/css;charset=utf-8', ext: 'css', exportFn: exportTokensToCss },
  android_xml: { mime: 'application/xml;charset=utf-8', ext: 'xml', exportFn: exportTokensToAndroidXml },
};

export function exportTokens(
  project: ProjectState,
  format: DesignTokenExportFormat
): { content: string; mime: string; ext: string } {
  const entry = TOKEN_EXPORTERS[format];
  return {
    content: entry.exportFn(project),
    mime: entry.mime,
    ext: entry.ext,
  };
}

export interface ImportTokensResult {
  ok: boolean;
  project: ProjectState;
  importedCount: number;
  updatedCount: number;
  warnings: string[];
  error?: string;
}

const ALIAS_PATTERN = /^\{([^.{}]+)\.([^{}]+)\}$/;
const VALID_TYPES = new Set<VariableType>(['color', 'number', 'string', 'boolean']);

/** Import tokens from JSON exported by `exportTokensToJson`, preserving existing IDs on name match and resolving aliases safely. */
export function importTokensFromJson(project: ProjectState, jsonText: string): ImportTokensResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, project, importedCount: 0, updatedCount: 0, warnings: [], error: 'Invalid JSON syntax.' };
  }

  if (!parsed || typeof parsed !== 'object' || !Array.isArray((parsed as { collections?: unknown }).collections)) {
    return {
      ok: false,
      project,
      importedCount: 0,
      updatedCount: 0,
      warnings: [],
      error: 'JSON file must contain a "collections" array.',
    };
  }

  const doc = parsed as ExportedTokenDocument;
  const warnings: string[] = [];
  const collections = [...(project.variableCollections || [])].map((c) => ({
    ...c,
    modes: [...c.modes],
  }));
  const variables = [...(project.variables || [])].map((v) => ({
    ...v,
    valuesByMode: { ...v.valuesByMode },
    scopes: [...v.scopes],
  }));
  let importedCount = 0;
  let updatedCount = 0;
  const now = new Date().toISOString();

  const pendingAliases: Array<{ varId: string; modeId: string; refColName: string; refVarName: string }> = [];

  for (const rawCol of doc.collections) {
    if (!rawCol || typeof rawCol.name !== 'string' || !rawCol.tokens || typeof rawCol.tokens !== 'object') {
      warnings.push('Skipped malformed collection entry.');
      continue;
    }
    let col = collections.find((c) => c.name.toLowerCase() === rawCol.name.trim().toLowerCase());
    const incomingModes = Array.isArray(rawCol.modes) && rawCol.modes.length > 0 ? rawCol.modes : ['Default'];

    if (!col) {
      const modes = incomingModes.map((m) => ({ id: uid('vmode'), name: String(m).trim() || 'Mode' }));
      const def = modes.find((m) => m.name === rawCol.defaultMode) || modes[0];
      col = { id: uid('vc'), name: rawCol.name.trim(), modes, defaultModeId: def.id };
      collections.push(col);
    } else {
      for (const mName of incomingModes) {
        if (!col.modes.some((m) => m.name.toLowerCase() === String(mName).trim().toLowerCase())) {
          col.modes.push({ id: uid('vmode'), name: String(mName).trim() || 'Mode' });
        }
      }
    }

    for (const [tokenName, entry] of Object.entries(rawCol.tokens)) {
      if (!entry || typeof entry !== 'object' || !VALID_TYPES.has(entry.$type)) {
        warnings.push(`Skipped invalid token "${tokenName}".`);
        continue;
      }
      let existing = variables.find(
        (v) => v.collectionId === col!.id && v.name.toLowerCase() === tokenName.trim().toLowerCase()
      );
      if (!existing) {
        existing = {
          id: uid('var'),
          collectionId: col.id,
          name: tokenName.trim(),
          type: entry.$type,
          description: typeof entry.$description === 'string' ? entry.$description : undefined,
          scopes: Array.isArray(entry.$scopes) && entry.$scopes.length > 0 ? entry.$scopes : ['ALL_SCOPES'],
          valuesByMode: {},
          updatedAt: now,
        };
        variables.push(existing);
        importedCount++;
      } else {
        existing.type = entry.$type;
        if (typeof entry.$description === 'string') existing.description = entry.$description;
        if (Array.isArray(entry.$scopes) && entry.$scopes.length > 0) existing.scopes = entry.$scopes;
        existing.updatedAt = now;
        updatedCount++;
      }

      const modeValues = entry.$modes && typeof entry.$modes === 'object' ? entry.$modes : null;
      for (const mode of col.modes) {
        const rawVal = modeValues && mode.name in modeValues ? modeValues[mode.name] : entry.$value;
        if (typeof rawVal === 'string') {
          const match = ALIAS_PATTERN.exec(rawVal.trim());
          if (match) {
            pendingAliases.push({
              varId: existing.id,
              modeId: mode.id,
              refColName: match[1].trim(),
              refVarName: match[2].trim(),
            });
            continue;
          }
        }
        const coerced = coerceVariableLiteral(existing.type, rawVal);
        if (coerced !== null) {
          existing.valuesByMode[mode.id] = coerced;
        }
      }
    }
  }

  for (const pending of pendingAliases) {
    const sourceVar = variables.find((v) => v.id === pending.varId);
    const refCol = collections.find((c) => c.name.toLowerCase() === pending.refColName.toLowerCase());
    const refVar = refCol
      ? variables.find((v) => v.collectionId === refCol.id && v.name.toLowerCase() === pending.refVarName.toLowerCase())
      : undefined;
    if (!sourceVar || !refVar) {
      warnings.push(`Unresolved alias {${pending.refColName}.${pending.refVarName}}.`);
      continue;
    }
    if (refVar.type !== sourceVar.type) {
      warnings.push(`Skipped type-mismatched alias on "${sourceVar.name}".`);
      continue;
    }
    if (wouldCreateAliasCycle(variables, sourceVar.id, refVar.id)) {
      warnings.push(`Skipped circular alias on "${sourceVar.name}".`);
      continue;
    }
    sourceVar.valuesByMode[pending.modeId] = createVariableAlias(refVar.id);
  }

  return {
    ok: true,
    importedCount,
    updatedCount,
    warnings,
    project: {
      ...project,
      variableCollections: collections,
      variables,
    },
  };
}

/** Migrate legacy `designSystem.tokens` entries into typed variables if not already migrated. */
export function migrateLegacyDesignTokens(
  designSystem: DesignSystemConfig,
  collections: readonly VariableCollection[],
  variables: readonly DesignVariable[]
): DesignVariable[] {
  const legacyTokens = designSystem.tokens || [];
  if (legacyTokens.length === 0) return [...variables];

  const colorsCol = collections.find((c) => c.id === DEFAULT_COLORS_COLLECTION_ID) || collections[0];
  const spacingCol = collections.find((c) => c.id === DEFAULT_SPACING_COLLECTION_ID) || collections[0];
  if (!colorsCol && !spacingCol) return [...variables];

  const existingIds = new Set(variables.map((v) => v.id));
  const result = [...variables];
  const now = new Date().toISOString();

  for (const tok of legacyTokens) {
    const varId = `var_legacy_${tok.id}`;
    if (existingIds.has(varId)) continue;
    const isColor = tok.type === 'color';
    const col = isColor ? colorsCol : spacingCol;
    if (!col) continue;
    const val = isColor ? tok.value : parseFloat(tok.value) || 0;
    const valuesByMode: Record<string, VariableModeValue> = {};
    for (const mode of col.modes) valuesByMode[mode.id] = val;
    const scopes: VariableScope[] =
      tok.type === 'color'
        ? ['ALL_SCOPES']
        : tok.type === 'radius'
        ? ['CORNER_RADIUS']
        : tok.type === 'spacing'
        ? ['PADDING', 'GAP']
        : ['ALL_SCOPES'];
    result.push({
      id: varId,
      collectionId: col.id,
      name: tok.name.trim() || tok.id,
      type: isColor ? 'color' : 'number',
      scopes,
      valuesByMode,
      updatedAt: now,
    });
    existingIds.add(varId);
  }
  return result;
}
