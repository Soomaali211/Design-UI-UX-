export function bindCancelablePointerSession(
  target: EventTarget,
  onMove: EventListener,
  onCancel: () => void
): () => void {
  let active = true;

  const cleanup = () => {
    if (!active) return;
    active = false;
    target.removeEventListener('pointermove', onMove);
    target.removeEventListener('pointerup', cleanup);
    target.removeEventListener('pointercancel', cancel);
    target.removeEventListener('blur', cancel);
  };

  const cancel = () => {
    if (!active) return;
    onCancel();
    cleanup();
  };

  target.addEventListener('pointermove', onMove);
  target.addEventListener('pointerup', cleanup);
  target.addEventListener('pointercancel', cancel);
  target.addEventListener('blur', cancel);

  return cleanup;
}
