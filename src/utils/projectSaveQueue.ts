const pendingSaves = new Map<string, Promise<void>>();

/**
 * Serialize persistence operations for one project while allowing different
 * projects to save independently. A failed save does not block later saves.
 */
export function serializeProjectSave(
  projectId: string,
  save: () => Promise<void>
): Promise<void> {
  const previous = pendingSaves.get(projectId) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(save);
  pendingSaves.set(projectId, next);

  const clearIfCurrent = () => {
    if (pendingSaves.get(projectId) === next) {
      pendingSaves.delete(projectId);
    }
  };
  void next.then(clearIfCurrent, clearIfCurrent);

  return next;
}
