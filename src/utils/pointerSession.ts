export function bindCancelablePointerSession(
  target: EventTarget,
  onMove: (event: PointerEvent) => void,
  onCancel: () => void
): () => void {
  let active = true;
  const handleMove: EventListener = (event) => onMove(event as PointerEvent);

  const cleanup = () => {
    if (!active) return;
    active = false;
    target.removeEventListener('pointermove', handleMove);
    target.removeEventListener('pointerup', cleanup);
    target.removeEventListener('pointercancel', cancel);
    target.removeEventListener('blur', cancel);
  };

  const cancel = () => {
    if (!active) return;
    onCancel();
    cleanup();
  };

  target.addEventListener('pointermove', handleMove);
  target.addEventListener('pointerup', cleanup);
  target.addEventListener('pointercancel', cancel);
  target.addEventListener('blur', cancel);

  return cleanup;
}
