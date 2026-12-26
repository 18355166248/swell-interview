import { describe, expect, it } from 'vitest';
import { createReviewQueue, defaultStore, parseStore, updateEntry } from '../src/domain/model';
import { questions } from '../src/data';
describe('学习与复习状态', () => {
  it('取消收藏不会丢失待复习状态', () => {
    let p = updateEntry({}, 'react-effect', { favorite: true, mastery: 'review' }, 1);
    p = updateEntry(p, 'react-effect', { favorite: false }, 2);
    expect(p['react-effect']).toMatchObject({ favorite: false, mastery: 'review' });
  });
  it('掌握后退出待复习但仍保留收藏，已开始的队列快照保持不变', () => {
    const p = updateEntry({}, 'react-effect', { favorite: true, mastery: 'review' }, 1);
    const queue = createReviewQueue(questions, p, 5);
    const next = updateEntry(p, 'react-effect', { mastery: 'mastered' }, 2);
    expect(createReviewQueue(questions, next, 5)).toEqual([]);
    expect(queue).toEqual(['react-effect']);
    expect(createReviewQueue(questions, next, 5, true)).toEqual(['react-effect']);
  });
  it('优先复习较早的记录并遵循每轮数量', () => {
    let p = updateEntry({}, 'react-effect', { mastery: 'review' }, 2);
    p = updateEntry(p, 'js-closure', { mastery: 'review' }, 1);
    expect(createReviewQueue(questions, p, 1)).toEqual(['js-closure']);
  });
  it('刷新前后的序列化记录一致，异常版本拒绝载入', () => {
    const store = { ...defaultStore, progress: updateEntry({}, 'react-key', { favorite: true, mastery: 'mastered' }, 1) };
    expect(parseStore(JSON.stringify(store))).toEqual(store);
    expect(() => parseStore('{bad')).toThrow();
    expect(() => parseStore(JSON.stringify({ ...store, version: 2 }))).toThrow();
  });
  it('题库 ID 唯一，来源与分类有效', () => {
    expect(new Set(questions.map(q => q.id)).size).toBe(questions.length);
    questions.forEach(q => { expect(q.answer.length).toBeGreaterThan(0); expect(q.sources[0].url).toMatch(/^https:\/\//); });
  });
});

import { filterQuestions, reviewScope } from '../src/domain/questionFilters';
import { emptyReviewSession, reduceReviewSession } from '../src/domain/reviewSession';

describe('收藏练习范围与复习现场', () => {
  it('搜索、分类、难度和状态筛选共同限定练习范围', () => {
    const progress = updateEntry(updateEntry({}, 'react-key', { favorite: true, mastery: 'mastered' }, 1), 'react-effect', { favorite: true, mastery: 'review' }, 2);
    const params = new URLSearchParams({ topic: 'React', difficulty: '进阶', status: 'review', q: '  useEffect  ' });
    const visible = filterQuestions(questions.filter(q => progress[q.id]?.favorite), progress, params);
    expect(visible.map(q => q.id)).toEqual(['react-effect']);
    expect(createReviewQueue(filterQuestions(questions, progress, params), progress, 5, true)).toEqual(visible.map(q => q.id));
    params.set('difficulty', '基础');
    expect(filterQuestions(questions, progress, params)).toEqual([]);
  });
  it('同一范围忽略参数顺序、默认值和题号，不同来源互相隔离', () => {
    expect(reviewScope(new URLSearchParams('q=React&source=favorites'))).toBe(reviewScope(new URLSearchParams('source=favorites&question=react-key&status=all&q=react')));
    expect(reviewScope(new URLSearchParams('source=favorites'))).not.toBe(reviewScope(new URLSearchParams()));
    expect(reviewScope(new URLSearchParams('source=favorites&topic=React'))).not.toBe(reviewScope(new URLSearchParams('source=favorites&topic=Vue')));
  });
  it('开始后固定队列，未看答案不能评分，切页保存的状态可继续推进', () => {
    const queue = ['react-key', 'react-effect'];
    let session = reduceReviewSession(emptyReviewSession, { type: 'start', queue });
    queue.pop();
    expect(session.queue).toEqual(['react-key', 'react-effect']);
    expect(reduceReviewSession(session, { type: 'rate', value: 'mastered', previousMastery: 'review' })).toBe(session);
    session = reduceReviewSession(session, { type: 'reveal' });
    const saved = { review: session };
    expect(saved.review.revealed).toBe(true);
    const continued = reduceReviewSession(saved.review, { type: 'rate', value: 'mastered', previousMastery: 'review' });
    expect(continued).toMatchObject({ index: 1, revealed: false, ratings: { 'react-key': 'mastered' } });
    expect(saved.review.index).toBe(0);
  });
  it('可主动结束未完成的练习，已自评结果保留且未答题不补评分', () => {
    let session = reduceReviewSession(emptyReviewSession, { type: 'start', queue: ['react-key', 'react-effect'] });
    session = reduceReviewSession(session, { type: 'reveal' });
    session = reduceReviewSession(session, { type: 'rate', value: 'review', previousMastery: 'unseen' });
    session = reduceReviewSession(session, { type: 'finish' });
    expect(session).toMatchObject({ completed: true, ratings: { 'react-key': 'review' } });
  });
  it('末题完成后撤销回到已展开原题；跳过不新增自评', () => {
    let session = reduceReviewSession(emptyReviewSession, { type: 'start', queue: ['react-effect'] });
    session = reduceReviewSession(session, { type: 'reveal' });
    session = reduceReviewSession(session, { type: 'rate', value: 'mastered', previousMastery: 'review' });
    expect(session.completed).toBe(true);
    session = reduceReviewSession(session, { type: 'undo' });
    expect(session).toMatchObject({ index: 0, completed: false, revealed: true, ratings: {}, lastRating: null });
    session = reduceReviewSession(session, { type: 'skip' });
    expect(session).toMatchObject({ completed: true, ratings: {} });
    expect(reduceReviewSession(session, { type: 'rate', value: 'mastered', previousMastery: 'review' })).toBe(session);
  });
});

describe('算法专题和旧题共用学习记录', () => {
  it('通过知识点或题号找到同一份带图解的题目，支持收藏筛选和复习', () => {
    const matches = filterQuestions(questions, {}, new URLSearchParams({ topic: '算法刷题', q: '滑动窗口' }));
    expect(matches.map(q => q.id)).toContain('lc-3');
    expect(filterQuestions(matches, {}, new URLSearchParams('q=LC3'))[0].lesson?.steps.length).toBeGreaterThan(1);
    const progress = updateEntry({ ...defaultStore.progress }, 'lc-3', { favorite: true, mastery: 'review' });
    expect(createReviewQueue(questions, progress, 5)).toEqual(['lc-3']);
    expect(createReviewQueue(matches, progress, 5, true)).toEqual(['lc-3']);
  });
});
