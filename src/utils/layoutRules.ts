import { CanvasElement, DesignColorTokenKey, DesignSystemConfig, ElementFrame, ElementType, TextPresetId } from '../types/studio';

export const CONTAINER_ELEMENT_TYPES: ReadonlySet<ElementType> = new Set([
  'frame',
  'group',
  'section',
  'container',
  'grid',
  'row',
  'column',
  'stack',
  'card',
  'hero',
  'header',
  'navbar',
  'sidebar',
  'footer',
  'form',
  'dialog',
]);

export const STRICT_LEAF_ELEMENT_TYPES: ReadonlySet<ElementType> = new Set([
  'rectangle',
  'ellipse',
  'line',
  'arrow',
  'vector',
  'heading',
  'text',
  'button',
  'image',
  'icon',
  'divider',
  'spacer',
  'badge',
  'avatar',
  'input',
  'textarea',
  'select_input',
  'checkbox',
  'radio',
  'toggle',
  'search_bar',
  'tooltip',
  'pagination',
  'modal_trigger',
]);

export function isContainerElementType(type: ElementType): boolean {
  return CONTAINER_ELEMENT_TYPES.has(type);
}

export function getDescendantIds(elements: CanvasElement[], rootId: string): Set<string> {
  const result = new Set<string>();
  const queue = [rootId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const el of elements) {
      if ((el.parentId || null) === current && !result.has(el.id)) {
        result.add(el.id);
        queue.push(el.id);
      }
    }
  }
  return result;
}

export function getSubtreeIds(elements: CanvasElement[], rootIds: string[]): Set<string> {
  const all = new Set<string>();
  for (const id of rootIds) {
    all.add(id);
    for (const desc of getDescendantIds(elements, id)) {
      all.add(desc);
    }
  }
  return all;
}

export function canNestElement(
  parentType: ElementType,
  childType: ElementType,
  parentId: string,
  childId: string | null,
  elements: CanvasElement[]
): { allowed: boolean; reason?: string } {
  if (childId && parentId === childId) {
    return { allowed: false, reason: 'Cannot nest an element inside itself.' };
  }

  if (STRICT_LEAF_ELEMENT_TYPES.has(parentType) || !isContainerElementType(parentType)) {
    return {
      allowed: false,
      reason: `"${parentType}" is not a layout container and cannot accept nested children.`,
    };
  }

  // Prevent structural page-level bars from nesting inside small cards or forms
  if ((parentType === 'card' || parentType === 'form' || parentType === 'button') && (childType === 'header' || childType === 'navbar' || childType === 'footer' || childType === 'sidebar' || childType === 'hero')) {
    return {
      allowed: false,
      reason: `Page-level "${childType}" cannot be placed inside "${parentType}".`,
    };
  }

  // Prevent circular hierarchy
  if (childId) {
    const descendants = getDescendantIds(elements, childId);
    if (descendants.has(parentId)) {
      return {
        allowed: false,
        reason: 'Circular nesting detected: cannot place a parent inside its own descendant.',
      };
    }
  }

  return { allowed: true };
}

export function getChildElements(elements: CanvasElement[], parentId: string | null): CanvasElement[] {
  return elements
    .filter((el) => (el.parentId || null) === parentId)
    .sort((a, b) => a.zIndex - b.zIndex);
}

export interface LayerTreeNode {
  element: CanvasElement;
  depth: number;
  children: LayerTreeNode[];
}

export function buildLayerTree(elements: CanvasElement[]): LayerTreeNode[] {
  const byId = new Map(elements.map((el) => [el.id, el]));
  const buildBranch = (parentId: string | null, depth: number, visited: Set<string>): LayerTreeNode[] => {
    const list = elements
      .filter((el) => {
        const pId = el.parentId && byId.has(el.parentId) ? el.parentId : null;
        return pId === parentId;
      })
      .sort((a, b) => b.zIndex - a.zIndex);

    return list
      .filter((el) => !visited.has(el.id))
      .map((el) => {
        const nextVisited = new Set(visited);
        nextVisited.add(el.id);
        return {
          element: el,
          depth,
          children: buildBranch(el.id, depth + 1, nextVisited),
        };
      });
  };

  return buildBranch(null, 0, new Set());
}

export function clampElementFrame(frame: ElementFrame): ElementFrame {
  const minW = Math.max(4, frame.minWidth ?? 24);
  const maxW = frame.maxWidth && frame.maxWidth >= minW ? frame.maxWidth : 2400;
  const minH = Math.max(2, frame.minHeight ?? 12);
  const maxH = frame.maxHeight && frame.maxHeight >= minH ? frame.maxHeight : 2400;

  return {
    ...frame,
    x: Math.max(0, Math.round(frame.x)),
    y: Math.max(0, Math.round(frame.y)),
    width: Math.max(minW, Math.min(maxW, Math.round(frame.width))),
    height: Math.max(minH, Math.min(maxH, Math.round(frame.height))),
  };
}

export function resolveDesignColorToken(ds: DesignSystemConfig, token?: DesignColorTokenKey): string | undefined {
  if (!token) return undefined;
  const isDark = ds.themeMode === 'dark' || ds.visualStyles.includes('dark_ui');
  switch (token) {
    case 'primaryColor':
      return ds.primaryColor;
    case 'secondaryColor':
      return ds.secondaryColor;
    case 'accentColor':
      return ds.accentColor;
    case 'backgroundColor':
      return ds.backgroundColor || (isDark ? '#0B1120' : '#F8FAFC');
    case 'surfaceColor':
      return ds.surfaceColor || (isDark ? '#131C31' : '#FFFFFF');
    case 'textColor':
      return ds.textColor || (isDark ? '#F1F5F9' : '#0F172A');
    case 'mutedColor':
      return ds.mutedColor || (isDark ? '#94A3B8' : '#64748B');
    case 'borderColor':
      return ds.borderColor || (isDark ? '#24314D' : '#E2E8F0');
    case 'successColor':
      return ds.successColor || '#10B981';
    case 'warningColor':
      return ds.warningColor || '#F59E0B';
    case 'errorColor':
      return ds.errorColor || '#EF4444';
  }
}

export const TEXT_PRESETS: Record<
  TextPresetId,
  { label: string; fontSize: number; fontWeight: '400' | '500' | '600' | '700'; lineHeight: number }
> = {
  display: { label: 'Display', fontSize: 36, fontWeight: '700', lineHeight: 1.15 },
  h1: { label: 'Heading 1', fontSize: 28, fontWeight: '700', lineHeight: 1.2 },
  h2: { label: 'Heading 2', fontSize: 22, fontWeight: '700', lineHeight: 1.25 },
  h3: { label: 'Heading 3', fontSize: 18, fontWeight: '600', lineHeight: 1.3 },
  body: { label: 'Body Copy', fontSize: 15, fontWeight: '400', lineHeight: 1.5 },
  caption: { label: 'Caption / Label', fontSize: 12, fontWeight: '500', lineHeight: 1.4 },
};
