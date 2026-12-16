export type CanvasSelectionTarget = 'canvas' | 'screen' | 'element';

export interface RestoredMarqueeSelection {
  selectedIds: string[];
  selectionTarget: CanvasSelectionTarget;
}

export function resolveMarqueeSelection(
  baseIds: string[],
  hitIds: string[],
  additive: boolean
): string[] {
  return additive ? Array.from(new Set([...baseIds, ...hitIds])) : [...hitIds];
}

export function restoreMarqueeSelection(
  baseIds: string[],
  baseTarget: CanvasSelectionTarget
): RestoredMarqueeSelection {
  return {
    selectedIds: [...baseIds],
    selectionTarget: baseTarget,
  };
}
