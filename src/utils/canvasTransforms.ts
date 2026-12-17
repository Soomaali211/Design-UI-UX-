import { CanvasElement, ElementConstraints, ElementFrame, VectorPoint } from '../types/studio';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DistanceIndicator {
  axis: 'horizontal' | 'vertical';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  distance: number;
  label: string;
  labelX: number;
  labelY: number;
}

export interface SmartGuideResult {
  snapDx: number;
  snapDy: number;
  vertical: number[];
  horizontal: number[];
  distances: DistanceIndicator[];
}

/** Normalize any angle in degrees into the canonical (-180, 180] range. */
export function normalizeAngle(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  let wrapped = ((deg + 180) % 360 + 360) % 360 - 180;
  if (wrapped === -180) wrapped = 180;
  return Math.round(wrapped * 10) / 10;
}

/** Snap an angle to the nearest step (default 15 degrees when Shift is held). */
export function snapAngle(deg: number, step = 15): number {
  if (!Number.isFinite(deg) || !Number.isFinite(step) || step <= 0) return 0;
  return normalizeAngle(Math.round(deg / step) * step);
}

/**
 * Compute element rotation angle in degrees from a pointer position around center.
 * 0 degrees points straight up (12 o'clock) where the rotation handle sits.
 */
export function computeRotationAngle(
  centerX: number,
  centerY: number,
  pointerX: number,
  pointerY: number,
  shiftSnap = false
): number {
  const rad = Math.atan2(pointerY - centerY, pointerX - centerX);
  const deg = (rad * 180) / Math.PI + 90;
  return shiftSnap ? snapAngle(deg, 15) : normalizeAngle(Math.round(deg));
}

/** Axis-aligned bounding box enclosing a rotated rectangle. */
export function getRotatedBounds(rect: Rect, rotationDeg = 0): Rect {
  const angle = ((rotationDeg || 0) * Math.PI) / 180;
  if (Math.abs(angle) < 1e-6) return { ...rect };
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const cos = Math.abs(Math.cos(angle));
  const sin = Math.abs(Math.sin(angle));
  const bw = rect.width * cos + rect.height * sin;
  const bh = rect.width * sin + rect.height * cos;
  return {
    x: cx - bw / 2,
    y: cy - bh / 2,
    width: bw,
    height: bh,
  };
}

/**
 * Compute a child element's updated frame when its parent container resizes,
 * honoring Figma-style horizontal and vertical constraints.
 */
export function applyChildConstraints(
  childFrame: ElementFrame,
  constraints: ElementConstraints | undefined,
  oldParentWidth: number,
  oldParentHeight: number,
  newParentWidth: number,
  newParentHeight: number
): ElementFrame {
  const hMode = constraints?.horizontal || 'left';
  const vMode = constraints?.vertical || 'top';

  const dw = newParentWidth - oldParentWidth;
  const dh = newParentHeight - oldParentHeight;
  const minW = Math.max(4, childFrame.minWidth ?? 4);
  const minH = Math.max(2, childFrame.minHeight ?? 2);

  let x = childFrame.x;
  let y = childFrame.y;
  let width = childFrame.width;
  let height = childFrame.height;

  if (dw !== 0) {
    switch (hMode) {
      case 'left':
        break;
      case 'right':
        x = childFrame.x + dw;
        break;
      case 'center':
        x = childFrame.x + dw / 2;
        break;
      case 'left_right':
        width = Math.max(minW, childFrame.width + dw);
        break;
      case 'scale':
        if (oldParentWidth > 0) {
          const ratio = newParentWidth / oldParentWidth;
          x = childFrame.x * ratio;
          width = Math.max(minW, childFrame.width * ratio);
        }
        break;
    }
  }

  if (dh !== 0) {
    switch (vMode) {
      case 'top':
        break;
      case 'bottom':
        y = childFrame.y + dh;
        break;
      case 'center':
        y = childFrame.y + dh / 2;
        break;
      case 'top_bottom':
        height = Math.max(minH, childFrame.height + dh);
        break;
      case 'scale':
        if (oldParentHeight > 0) {
          const ratio = newParentHeight / oldParentHeight;
          y = childFrame.y * ratio;
          height = Math.max(minH, childFrame.height * ratio);
        }
        break;
    }
  }

  return {
    ...childFrame,
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
  };
}

/**
 * Recursively collect updated descendant frames when a parent frame resizes.
 * Skips locked children and children inside auto-layout flow parents.
 */
export function computeConstrainedDescendantFrames(
  elements: CanvasElement[],
  parentId: string,
  oldWidth: number,
  oldHeight: number,
  newWidth: number,
  newHeight: number
): Map<string, ElementFrame> {
  const updates = new Map<string, ElementFrame>();
  if (oldWidth === newWidth && oldHeight === newHeight) return updates;

  const visit = (pid: string, ow: number, oh: number, nw: number, nh: number, seen: Set<string>) => {
    const parent = elements.find((e) => e.id === pid);
    if (parent && parent.layout.positionMode === 'flow') return;
    for (const child of elements) {
      if ((child.parentId || null) !== pid || seen.has(child.id) || child.locked) continue;
      seen.add(child.id);
      const nextFrame = applyChildConstraints(child.frame, child.constraints, ow, oh, nw, nh);
      if (
        nextFrame.x !== child.frame.x ||
        nextFrame.y !== child.frame.y ||
        nextFrame.width !== child.frame.width ||
        nextFrame.height !== child.frame.height
      ) {
        updates.set(child.id, nextFrame);
        if (nextFrame.width !== child.frame.width || nextFrame.height !== child.frame.height) {
          visit(child.id, child.frame.width, child.frame.height, nextFrame.width, nextFrame.height, seen);
        }
      }
    }
  };

  visit(parentId, oldWidth, oldHeight, newWidth, newHeight, new Set([parentId]));
  return updates;
}

/** Compute the combined axis-aligned bounding box of a set of rectangles. */
export function getMultiSelectionBounds(rects: Rect[]): Rect | null {
  if (rects.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const r of rects) {
    minX = Math.min(minX, r.x);
    minY = Math.min(minY, r.y);
    maxX = Math.max(maxX, r.x + r.width);
    maxY = Math.max(maxY, r.y + r.height);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/** Resolve an element's absolute coordinates relative to the canvas workspace origin. */
export function getAbsoluteElementRect(elements: CanvasElement[], el: CanvasElement): Rect {
  let x = el.frame.x;
  let y = el.frame.y;
  let current = el;
  const visited = new Set<string>([el.id]);
  while (current.parentId && !visited.has(current.parentId)) {
    visited.add(current.parentId);
    const parent = elements.find((p) => p.id === current.parentId);
    if (!parent) break;
    x += parent.frame.x;
    y += parent.frame.y;
    current = parent;
  }
  return { x, y, width: el.frame.width, height: el.frame.height };
}

/**
 * Compute smart alignment snap guides AND nearest-neighbor pixel distance indicators
 * for a moving rectangle relative to sibling rects and an optional container rect.
 * Returned guide coordinates are offset into absolute workspace space by `parentOffset`.
 */
export function computeSmartGuidesAndDistances(
  moving: Rect,
  siblings: Rect[],
  containerRect: Rect | null,
  parentOffset: { x: number; y: number } = { x: 0, y: 0 },
  threshold = 5
): SmartGuideResult {
  const targetXs: number[] = [];
  const targetYs: number[] = [];

  if (containerRect) {
    targetXs.push(containerRect.x, containerRect.x + containerRect.width / 2, containerRect.x + containerRect.width);
    targetYs.push(containerRect.y, containerRect.y + containerRect.height / 2, containerRect.y + containerRect.height);
    if (containerRect.width >= 120) {
      targetXs.push(containerRect.x + 24, containerRect.x + containerRect.width - 24);
    }
    if (containerRect.height >= 120) {
      targetYs.push(containerRect.y + 20);
    }
  }

  for (const sib of siblings) {
    targetXs.push(sib.x, sib.x + sib.width / 2, sib.x + sib.width);
    targetYs.push(sib.y, sib.y + sib.height / 2, sib.y + sib.height);
  }

  let bestDx = Infinity;
  let guideX: number | null = null;
  const mXs = [moving.x, moving.x + moving.width / 2, moving.x + moving.width];
  for (const tx of targetXs) {
    for (const mx of mXs) {
      const diff = tx - mx;
      if (Math.abs(diff) <= threshold && Math.abs(diff) < Math.abs(bestDx)) {
        bestDx = diff;
        guideX = tx;
      }
    }
  }

  let bestDy = Infinity;
  let guideY: number | null = null;
  const mYs = [moving.y, moving.y + moving.height / 2, moving.y + moving.height];
  for (const ty of targetYs) {
    for (const my of mYs) {
      const diff = ty - my;
      if (Math.abs(diff) <= threshold && Math.abs(diff) < Math.abs(bestDy)) {
        bestDy = diff;
        guideY = ty;
      }
    }
  }

  const snapDx = Number.isFinite(bestDx) ? bestDx : 0;
  const snapDy = Number.isFinite(bestDy) ? bestDy : 0;

  const snapped: Rect = {
    x: moving.x + snapDx,
    y: moving.y + snapDy,
    width: moving.width,
    height: moving.height,
  };

  const distances: DistanceIndicator[] = [];
  const ox = parentOffset.x;
  const oy = parentOffset.y;

  // Find nearest sibling overlapping vertically (left/right gaps) and horizontally (top/bottom gaps)
  let nearestLeft: { gap: number; sib: Rect } | null = null;
  let nearestRight: { gap: number; sib: Rect } | null = null;
  let nearestTop: { gap: number; sib: Rect } | null = null;
  let nearestBottom: { gap: number; sib: Rect } | null = null;

  for (const sib of siblings) {
    const overlapY = Math.min(snapped.y + snapped.height, sib.y + sib.height) - Math.max(snapped.y, sib.y);
    if (overlapY > 0) {
      const leftGap = snapped.x - (sib.x + sib.width);
      if (leftGap >= 1 && (!nearestLeft || leftGap < nearestLeft.gap)) {
        nearestLeft = { gap: leftGap, sib };
      }
      const rightGap = sib.x - (snapped.x + snapped.width);
      if (rightGap >= 1 && (!nearestRight || rightGap < nearestRight.gap)) {
        nearestRight = { gap: rightGap, sib };
      }
    }

    const overlapX = Math.min(snapped.x + snapped.width, sib.x + sib.width) - Math.max(snapped.x, sib.x);
    if (overlapX > 0) {
      const topGap = snapped.y - (sib.y + sib.height);
      if (topGap >= 1 && (!nearestTop || topGap < nearestTop.gap)) {
        nearestTop = { gap: topGap, sib };
      }
      const bottomGap = sib.y - (snapped.y + snapped.height);
      if (bottomGap >= 1 && (!nearestBottom || bottomGap < nearestBottom.gap)) {
        nearestBottom = { gap: bottomGap, sib };
      }
    }
  }

  const pushH = (x1: number, x2: number, y: number) => {
    const dist = Math.round(Math.abs(x2 - x1));
    if (dist <= 0 || dist > 1600) return;
    distances.push({
      axis: 'horizontal',
      x1: ox + x1,
      y1: oy + y,
      x2: ox + x2,
      y2: oy + y,
      distance: dist,
      label: `${dist}`,
      labelX: ox + (x1 + x2) / 2,
      labelY: oy + y,
    });
  };

  const pushV = (y1: number, y2: number, x: number) => {
    const dist = Math.round(Math.abs(y2 - y1));
    if (dist <= 0 || dist > 1600) return;
    distances.push({
      axis: 'vertical',
      x1: ox + x,
      y1: oy + y1,
      x2: ox + x,
      y2: oy + y2,
      distance: dist,
      label: `${dist}`,
      labelX: ox + x,
      labelY: oy + (y1 + y2) / 2,
    });
  };

  if (nearestLeft) {
    const midY = (Math.max(snapped.y, nearestLeft.sib.y) + Math.min(snapped.y + snapped.height, nearestLeft.sib.y + nearestLeft.sib.height)) / 2;
    pushH(nearestLeft.sib.x + nearestLeft.sib.width, snapped.x, midY);
  } else if (containerRect && snapped.x > containerRect.x + 0.5 && snapped.x < containerRect.x + containerRect.width) {
    pushH(containerRect.x, snapped.x, snapped.y + snapped.height / 2);
  }

  if (nearestRight) {
    const midY = (Math.max(snapped.y, nearestRight.sib.y) + Math.min(snapped.y + snapped.height, nearestRight.sib.y + nearestRight.sib.height)) / 2;
    pushH(snapped.x + snapped.width, nearestRight.sib.x, midY);
  } else if (
    containerRect &&
    snapped.x + snapped.width < containerRect.x + containerRect.width - 0.5 &&
    snapped.x + snapped.width > containerRect.x
  ) {
    pushH(snapped.x + snapped.width, containerRect.x + containerRect.width, snapped.y + snapped.height / 2);
  }

  if (nearestTop) {
    const midX = (Math.max(snapped.x, nearestTop.sib.x) + Math.min(snapped.x + snapped.width, nearestTop.sib.x + nearestTop.sib.width)) / 2;
    pushV(nearestTop.sib.y + nearestTop.sib.height, snapped.y, midX);
  } else if (containerRect && snapped.y > containerRect.y + 0.5 && snapped.y < containerRect.y + containerRect.height) {
    pushV(containerRect.y, snapped.y, snapped.x + snapped.width / 2);
  }

  if (nearestBottom) {
    const midX = (Math.max(snapped.x, nearestBottom.sib.x) + Math.min(snapped.x + snapped.width, nearestBottom.sib.x + nearestBottom.sib.width)) / 2;
    pushV(snapped.y + snapped.height, nearestBottom.sib.y, midX);
  } else if (
    containerRect &&
    snapped.y + snapped.height < containerRect.y + containerRect.height - 0.5 &&
    snapped.y + snapped.height > containerRect.y
  ) {
    pushV(snapped.y + snapped.height, containerRect.y + containerRect.height, snapped.x + snapped.width / 2);
  }

  return {
    snapDx,
    snapDy,
    vertical: guideX !== null ? [ox + guideX] : [],
    horizontal: guideY !== null ? [oy + guideY] : [],
    distances,
  };
}

/** Convert normalized (0..1 or absolute) polygon/polyline points to an SVG path string. */
export function pointsToSvgPath(
  points: VectorPoint[] | undefined,
  width: number,
  height: number,
  closed = false
): string {
  if (!points || points.length === 0) return '';
  const fmt = (n: number) => Math.round(n * 100) / 100;
  const cmds = points.map((pt, idx) => {
    const px = fmt(pt.x * width);
    const py = fmt(pt.y * height);
    return `${idx === 0 ? 'M' : 'L'} ${px} ${py}`;
  });
  if (closed && points.length >= 3) cmds.push('Z');
  return cmds.join(' ');
}

/** Normalize raw canvas-space points into a tight bounding box plus 0..1 relative points. */
export function normalizeVectorDraft(rawPoints: VectorPoint[]): {
  x: number;
  y: number;
  width: number;
  height: number;
  points: VectorPoint[];
} {
  if (rawPoints.length === 0) {
    return { x: 0, y: 0, width: 100, height: 100, points: [] };
  }
  const minX = Math.min(...rawPoints.map((p) => p.x));
  const minY = Math.min(...rawPoints.map((p) => p.y));
  const maxX = Math.max(...rawPoints.map((p) => p.x));
  const maxY = Math.max(...rawPoints.map((p) => p.y));
  const pad = 8;
  const width = Math.max(24, Math.round(maxX - minX + pad * 2));
  const height = Math.max(24, Math.round(maxY - minY + pad * 2));
  const originX = Math.max(0, Math.round(minX - pad));
  const originY = Math.max(0, Math.round(minY - pad));

  const points = rawPoints.map((p) => ({
    x: Math.max(0, Math.min(1, Math.round(((p.x - originX) / width) * 1000) / 1000)),
    y: Math.max(0, Math.min(1, Math.round(((p.y - originY) / height) * 1000) / 1000)),
  }));

  return { x: originX, y: originY, width, height, points };
}
