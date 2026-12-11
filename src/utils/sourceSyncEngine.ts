import { CodeFileEntry, InspectedCssRule, InspectedElementInfo } from '../types/studio';

export interface SourceSyncResult {
  ok: boolean;
  filePath?: string;
  nextContent?: string;
  summary?: string;
  limitationReason?: string;
}

/**
 * Finds CSS rules from imported .css files that match an element's tag, id, or classes.
 */
export function findMatchedCssRules(
  files: Record<string, CodeFileEntry>,
  tagName: string,
  idAttr: string | undefined,
  className: string
): InspectedCssRule[] {
  const results: InspectedCssRule[] = [];
  const classes = className
    .split(/\s+/)
    .map((c) => c.trim())
    .filter(Boolean);
  const tagLower = tagName.toLowerCase();

  for (const [filePath, entry] of Object.entries(files)) {
    if (!filePath.endsWith('.css') || entry.isBinary) continue;
    const content = entry.content;
    const ruleRegex = /([^{}@]+)\{([^{}]*)\}/g;
    let m: RegExpExecArray | null;
    while ((m = ruleRegex.exec(content)) !== null) {
      const selectorRaw = m[1].trim();
      const bodyRaw = m[2];
      if (!selectorRaw || selectorRaw.startsWith('/*')) continue;

      const selectors = selectorRaw.split(',').map((s) => s.trim());
      const matches = selectors.some((sel) => {
        if (sel === tagLower) return true;
        if (idAttr && sel.includes(`#${idAttr}`)) return true;
        for (const cls of classes) {
          if (sel === `.${cls}` || sel.endsWith(`.${cls}`) || sel.includes(`.${cls}:`)) {
            return true;
          }
        }
        return false;
      });

      if (!matches) continue;

      const declarations: Record<string, string> = {};
      bodyRaw.split(';').forEach((decl) => {
        const idx = decl.indexOf(':');
        if (idx > 0) {
          const prop = decl.slice(0, idx).trim();
          const val = decl.slice(idx + 1).trim();
          if (prop && val) declarations[prop] = val;
        }
      });

      const line = content.slice(0, m.index).split('\n').length;
      results.push({
        selector: selectorRaw,
        file: filePath,
        line,
        declarations,
      });
    }
  }

  return results;
}

/**
 * Surgically updates a single CSS property inside a matched CSS rule without duplicating rules or altering unrelated code.
 */
export function updateCssRuleDeclaration(
  files: Record<string, CodeFileEntry>,
  rule: InspectedCssRule,
  property: string,
  value: string
): SourceSyncResult {
  const entry = files[rule.file];
  if (!entry || entry.isBinary) {
    return { ok: false, limitationReason: `CSS file "${rule.file}" is not editable.` };
  }

  const lines = entry.content.split('\n');
  const startIdx = Math.max(0, rule.line - 1);
  // Find closing brace of the rule starting near rule.line
  let openFound = false;
  let closeIdx = -1;
  let propLineIdx = -1;

  for (let i = startIdx; i < lines.length; i++) {
    const line = lines[i];
    if (line.includes('{')) openFound = true;
    if (openFound) {
      const propRegex = new RegExp(`^(\\s*)${property.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*:\\s*([^;]+);(.*)$`);
      if (propRegex.test(line)) {
        propLineIdx = i;
      }
      if (line.includes('}')) {
        closeIdx = i;
        break;
      }
    }
  }

  if (closeIdx === -1) {
    return {
      ok: false,
      limitationReason: `Could not safely locate rule boundaries for "${rule.selector}" in ${rule.file}:${rule.line}.`,
    };
  }

  if (propLineIdx !== -1) {
    const indentMatch = lines[propLineIdx].match(/^(\s*)/);
    const indent = indentMatch ? indentMatch[1] : '  ';
    lines[propLineIdx] = `${indent}${property}: ${value};`;
  } else {
    // Single-line rule e.g. `.foo { color: red; }`
    if (startIdx === closeIdx) {
      const line = lines[closeIdx];
      const braceClose = line.lastIndexOf('}');
      const before = line.slice(0, braceClose).trimEnd();
      const needsSemi = before.length > 0 && !before.endsWith(';') && !before.endsWith('{');
      lines[closeIdx] = `${before}${needsSemi ? ';' : ''} ${property}: ${value}; }`;
    } else {
      lines.splice(closeIdx, 0, `  ${property}: ${value};`);
    }
  }

  return {
    ok: true,
    filePath: rule.file,
    nextContent: lines.join('\n'),
    summary: `Updated ${property}: ${value} in ${rule.file} (${rule.selector})`,
  };
}

function toCamelCase(cssProp: string): string {
  return cssProp.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
}

/**
 * Surgically updates an element's static text, class attribute, or inline style at its exact sourceFile:sourceLine.
 * Explains limitations cleanly whenever an element uses dynamic expressions or external library rendering.
 */
export function updateElementSourceAttribute(
  files: Record<string, CodeFileEntry>,
  element: InspectedElementInfo,
  update:
    | { kind: 'text'; value: string }
    | { kind: 'className'; value: string }
    | { kind: 'inlineStyle'; prop: string; value: string }
): SourceSyncResult {
  if (!element.sourceFile || !element.sourceLine) {
    return {
      ok: false,
      limitationReason:
        'This element was generated dynamically at runtime or lacks a source map coordinate, so it cannot be mapped safely to a static source line.',
    };
  }

  const entry = files[element.sourceFile];
  if (!entry || entry.isBinary) {
    return {
      ok: false,
      limitationReason: `Source file "${element.sourceFile}" is not available for editing.`,
    };
  }

  const isJsx = /\.(tsx|jsx)$/.test(element.sourceFile);
  const isHtmlOrVue = /\.(html|htm|vue)$/.test(element.sourceFile);
  if (!isJsx && !isHtmlOrVue) {
    return {
      ok: false,
      limitationReason: `Direct visual patching supports HTML, Vue templates, JSX, and TSX files (${element.sourceFile} is ${entry.language}).`,
    };
  }

  const lines = entry.content.split('\n');
  const lineIdx = element.sourceLine - 1;
  if (lineIdx < 0 || lineIdx >= lines.length) {
    return {
      ok: false,
      limitationReason: `Source line ${element.sourceLine} is out of range in ${element.sourceFile}.`,
    };
  }

  // Gather opening tag window (up to 6 lines if multi-line tag)
  let endLineIdx = lineIdx;
  while (endLineIdx < Math.min(lines.length - 1, lineIdx + 6) && !lines[endLineIdx].includes('>')) {
    endLineIdx++;
  }
  const tagSnippet = lines.slice(lineIdx, endLineIdx + 1).join('\n');

  if (update.kind === 'className') {
    const attrName = isJsx ? 'className' : 'class';
    const existingAttr = new RegExp(`\\b${attrName}\\s*=\\s*(["'\`])([\\s\\S]*?)\\1`);
    const dynamicAttr = new RegExp(`\\b${attrName}\\s*=\\s*\\{`);

    if (isJsx && dynamicAttr.test(tagSnippet) && !existingAttr.test(tagSnippet)) {
      return {
        ok: false,
        limitationReason: `${attrName} uses a dynamic expression (${attrName}={...}). Edit it directly in Code Mode to avoid overwriting conditional logic.`,
      };
    }

    let nextSnippet: string;
    if (existingAttr.test(tagSnippet)) {
      nextSnippet = tagSnippet.replace(existingAttr, `${attrName}="${update.value}"`);
    } else {
      nextSnippet = tagSnippet.replace(
        new RegExp(`(<${element.tagName}\\b)` , 'i'),
        `$1 ${attrName}="${update.value}"`
      );
    }
    const replacementLines = nextSnippet.split('\n');
    lines.splice(lineIdx, endLineIdx - lineIdx + 1, ...replacementLines);
    return {
      ok: true,
      filePath: element.sourceFile,
      nextContent: lines.join('\n'),
      summary: `Updated ${attrName} in ${element.sourceFile}:${element.sourceLine}`,
    };
  }

  if (update.kind === 'text') {
    // Only patch simple single-line static text content between >...<
    const currentLine = lines[lineIdx];
    const staticTextRegex = new RegExp(
      `(<${element.tagName}\\b[^>]*>)([^<>{}]+)(<\\/${element.tagName}>)`,
      'i'
    );
    if (!staticTextRegex.test(currentLine)) {
      return {
        ok: false,
        limitationReason:
          'Text content spans multiple lines or contains dynamic JSX/template expressions ({...}). Use "Go To Source" to edit it safely in Code Mode.',
      };
    }
    lines[lineIdx] = currentLine.replace(staticTextRegex, `$1${update.value}$3`);
    return {
      ok: true,
      filePath: element.sourceFile,
      nextContent: lines.join('\n'),
      summary: `Updated text content in ${element.sourceFile}:${element.sourceLine}`,
    };
  }

  // Inline style update
  if (isHtmlOrVue) {
    const styleMatch = tagSnippet.match(/\bstyle\s*=\s*(["'])([\s\S]*?)\1/i);
    if (styleMatch) {
      const styleMap = new Map<string, string>();
      styleMatch[2].split(';').forEach((part) => {
        const idx = part.indexOf(':');
        if (idx > 0) styleMap.set(part.slice(0, idx).trim(), part.slice(idx + 1).trim());
      });
      styleMap.set(update.prop, update.value);
      const serialized = Array.from(styleMap.entries())
        .map(([k, v]) => `${k}: ${v}`)
        .join('; ');
      const nextSnippet = tagSnippet.replace(styleMatch[0], `style="${serialized}"`);
      lines.splice(lineIdx, endLineIdx - lineIdx + 1, ...nextSnippet.split('\n'));
    } else {
      const nextSnippet = tagSnippet.replace(
        new RegExp(`(<${element.tagName}\\b)`, 'i'),
        `$1 style="${update.prop}: ${update.value}"`
      );
      lines.splice(lineIdx, endLineIdx - lineIdx + 1, ...nextSnippet.split('\n'));
    }
    return {
      ok: true,
      filePath: element.sourceFile,
      nextContent: lines.join('\n'),
      summary: `Updated inline style ${update.prop} in ${element.sourceFile}:${element.sourceLine}`,
    };
  }

  // JSX inline style={{ ... }}
  const camelProp = toCamelCase(update.prop);
  const jsxStyleRegex = /\bstyle\s*=\s*\{\{([\s\S]*?)\}\}/;
  const formattedVal = /^\d+$/.test(update.value.trim()) ? update.value.trim() : `'${update.value}'`;

  if (/\bstyle\s*=\s*\{(?!\{)/.test(tagSnippet)) {
    return {
      ok: false,
      limitationReason:
        'Element uses a dynamic style variable (style={...}). Edit the variable directly in Code Mode.',
    };
  }

  if (jsxStyleRegex.test(tagSnippet)) {
    const nextSnippet = tagSnippet.replace(jsxStyleRegex, (_, inner: string) => {
      const propRegex = new RegExp(`(\\b${camelProp}\\s*:\\s*)([^,}]+)`);
      if (propRegex.test(inner)) {
        return `style={{${inner.replace(propRegex, `$1${formattedVal}`)}}}`;
      }
      const trimmed = inner.trim().replace(/,$/, '');
      const prefix = trimmed ? `${trimmed}, ` : '';
      return `style={{ ${prefix}${camelProp}: ${formattedVal} }}`;
    });
    lines.splice(lineIdx, endLineIdx - lineIdx + 1, ...nextSnippet.split('\n'));
  } else {
    const nextSnippet = tagSnippet.replace(
      new RegExp(`(<${element.tagName}\\b)`),
      `$1 style={{ ${camelProp}: ${formattedVal} }}`
    );
    lines.splice(lineIdx, endLineIdx - lineIdx + 1, ...nextSnippet.split('\n'));
  }

  return {
    ok: true,
    filePath: element.sourceFile,
    nextContent: lines.join('\n'),
    summary: `Updated style.${camelProp} in ${element.sourceFile}:${element.sourceLine}`,
  };
}
