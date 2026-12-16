export function appendPrototypeHistory(history: string[], pageId: string, limit = 6): string[] {
  if (!pageId || limit < 1) return [];
  const existingIndex = history.lastIndexOf(pageId);
  if (existingIndex >= 0) return history.slice(0, existingIndex + 1).slice(-limit);
  return [...history, pageId].slice(-limit);
}

export function prunePrototypeHistory(
  history: string[],
  validPageIds: ReadonlySet<string>,
  currentPageId?: string,
  limit = 6
): string[] {
  const valid: string[] = [];
  for (const id of history) {
    if (validPageIds.has(id) && valid[valid.length - 1] !== id) valid.push(id);
  }
  if (currentPageId && validPageIds.has(currentPageId) && valid[valid.length - 1] !== currentPageId) {
    valid.push(currentPageId);
  }
  return valid.slice(-Math.max(0, limit));
}
