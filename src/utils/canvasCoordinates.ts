export interface CanvasClientRect {
  left: number;
  top: number;
}

export interface CanvasPoint {
  x: number;
  y: number;
}

/** Convert viewport client coordinates into document-space canvas coordinates. */
export function clientPointToCanvas(
  clientX: number,
  clientY: number,
  rect: CanvasClientRect,
  zoom: number
): CanvasPoint {
  const safeZoom = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  return {
    x: (clientX - rect.left) / safeZoom,
    y: (clientY - rect.top) / safeZoom,
  };
}
