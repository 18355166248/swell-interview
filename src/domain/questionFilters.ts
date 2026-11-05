import { getQuestionSearchText } from '../data';
import { emptyEntry, type ProgressMap, type Question } from './model';

// 收藏列表与练习入口共用筛选规则，避免“列表一题、练习全部”的范围不一致。
export function filterQuestions(questions: Question[], progress: ProgressMap, params: URLSearchParams): Question[] {
  const query = (params.get('q') ?? '').trim().toLowerCase();
  const topic = params.get('topic') ?? '全部分类';
  const difficulty = params.get('difficulty') ?? '全部难度';
  const status = params.get('status') ?? 'all';
  return questions.filter(q => (!query || getQuestionSearchText(q).includes(query))
    && (topic === '全部分类' || q.topic === topic)
    && (difficulty === '全部难度' || q.difficulty === difficulty)
    && (status === 'all' || (progress[q.id] ?? emptyEntry).mastery === status));
}

export function reviewScope(params: URLSearchParams): string {
  if (params.get('source') !== 'favorites') return 'review';
  const filters = new URLSearchParams();
  // 题号和参数顺序不是练习范围；默认值等价，回到同一筛选时续接同一本轮快照。
  for (const [key, fallback] of [['q', ''], ['topic', '全部分类'], ['difficulty', '全部难度'], ['status', 'all']]) {
    const value = key === 'q' ? (params.get(key) ?? '').trim().toLowerCase() : params.get(key) ?? fallback;
    if (value !== fallback) filters.set(key, value);
  }
  return `favorites:${filters}`;
}
