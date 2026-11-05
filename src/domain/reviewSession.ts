import type { Mastery } from './model';

export interface ReviewSession {
  queue: string[];
  index: number;
  revealed: boolean;
  completed: boolean;
  ratings: Record<string, Mastery>;
  lastRating: { id: string; index: number; mastery: Mastery; ratings: Record<string, Mastery> } | null;
}
export const emptyReviewSession: ReviewSession = { queue: [], index: 0, revealed: false, completed: false, ratings: {}, lastRating: null };
export type ReviewAction =
  | { type: 'start'; queue: string[] }
  | { type: 'reveal' | 'skip' | 'previous' | 'undo' | 'finish' }
  | { type: 'rate'; value: Mastery; previousMastery: Mastery };

export function reduceReviewSession(state: ReviewSession, action: ReviewAction): ReviewSession {
  if (action.type === 'start') return { ...emptyReviewSession, queue: [...action.queue] };
  if (action.type === 'undo') {
    const last = state.lastRating;
    return last ? { ...state, index: last.index, revealed: true, completed: false, ratings: last.ratings, lastRating: null } : state;
  }
  if (!state.queue.length || state.completed) return state;
  if (action.type === 'finish') return { ...state, completed: true, revealed: false };
  if (action.type === 'reveal') return { ...state, revealed: true };
  if (action.type === 'previous') return state.index > 0 ? { ...state, index: state.index - 1, revealed: false, lastRating: null } : state;
  if (action.type === 'rate' && !state.revealed) return state;
  const id = state.queue[state.index];
  // 队列在开始时固定，切页只保存现场；自评移出待复习列表也不重排本轮题目。
  return {
    ...state,
    index: Math.min(state.index + 1, state.queue.length - 1),
    revealed: false,
    completed: state.index + 1 >= state.queue.length,
    ratings: action.type === 'rate' ? { ...state.ratings, [id]: action.value } : state.ratings,
    lastRating: action.type === 'rate' ? { id, index: state.index, mastery: action.previousMastery, ratings: state.ratings } : null,
  };
}
