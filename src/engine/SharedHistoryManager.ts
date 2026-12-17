import { CanvasElement, ProjectState } from '../types/studio';

export const DEFAULT_HISTORY_LIMIT = 50;

export interface HistoryState {
  past: ProjectState[];
  present: ProjectState;
  future: ProjectState[];
  selectedIds: string[];
  clipboard: CanvasElement[];
}

export function createHistoryState(
  initialProject: ProjectState,
  selectedIds: string[] = []
): HistoryState {
  return {
    past: [],
    present: initialProject,
    future: [],
    selectedIds,
    clipboard: [],
  };
}

export function pushHistorySnapshot(
  state: HistoryState,
  nextPresent: ProjectState,
  selectedIds: string[] = state.selectedIds,
  limit = DEFAULT_HISTORY_LIMIT
): HistoryState {
  const past = [...state.past.slice(-(Math.max(1, limit) - 1)), state.present];
  const designChangedAfterApproval =
    state.present.approval.status === 'approved' &&
    nextPresent.approval === state.present.approval;

  const finalPresent: ProjectState = designChangedAfterApproval
    ? {
        ...nextPresent,
        approval: {
          ...nextPresent.approval,
          status: 'draft',
          approvedAt: null,
        },
      }
    : nextPresent;

  return {
    ...state,
    past,
    present: finalPresent,
    future: [],
    selectedIds,
  };
}

export function replacePresentWithoutHistory(
  state: HistoryState,
  nextPresent: ProjectState,
  selectedIds: string[] = state.selectedIds
): HistoryState {
  return {
    ...state,
    present: nextPresent,
    selectedIds,
  };
}

export function undoHistory(state: HistoryState): HistoryState {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1];
  return {
    ...state,
    past: state.past.slice(0, -1),
    present: previous,
    future: [state.present, ...state.future],
    selectedIds: [],
  };
}

export function redoHistory(state: HistoryState): HistoryState {
  if (state.future.length === 0) return state;
  const next = state.future[0];
  return {
    ...state,
    past: [...state.past, state.present],
    present: next,
    future: state.future.slice(1),
    selectedIds: [],
  };
}

export function canUndoHistory(state: HistoryState): boolean {
  return state.past.length > 0;
}

export function canRedoHistory(state: HistoryState): boolean {
  return state.future.length > 0;
}
