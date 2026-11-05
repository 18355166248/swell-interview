import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Group, Progress, Stack, Text, Title } from '@mantine/core';
import { IconArrowLeft, IconArrowRight, IconCheck, IconRefresh } from '@tabler/icons-react';
import { questions, getQuestion } from '../data';
import { createReviewQueue, emptyEntry, type Mastery } from '../domain/model';
import type { StudyStore } from '../domain/useStore';
import { Answer, AnswerActions } from '../components/Answer';
import { emptyReviewSession, type ReviewAction } from '../domain/reviewSession';
import { filterQuestions, reviewScope } from '../domain/questionFilters';
import { useStudyShortcuts } from '../domain/useStudyShortcuts';
export function Review({ study, returnTo = '/learn/React' }: { study: StudyStore; returnTo?: string }) {
  const [params] = useSearchParams();
  const favorites = params.get('source') === 'favorites';
  const scope = reviewScope(params);
  const { queue, index, revealed, completed, ratings, lastRating } = study.reviewSessions[scope] ?? emptyReviewSession;
  const dispatch = (action: ReviewAction) => study.dispatchReview(scope, action);
  const favoriteParams = new URLSearchParams(params);
  favoriteParams.delete('source');
  const favoriteReturn = `/favorites${favoriteParams.size ? `?${favoriteParams}` : ''}`;
  // 若离开复习后在题库重新自评，旧撤销不能覆盖较新的学习决定。
  const canUndo = lastRating && (study.store.progress[lastRating.id]?.mastery ?? 'unseen') === ratings[lastRating.id];
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!queue.length || completed) return;
    // 每道题重新从题头开始；上一道长答案的滚动位置不能带到下一题。
    heading.current?.scrollIntoView({ block: 'start' });
    heading.current?.focus({ preventScroll: true });
  }, [index, queue, completed]);
  const available = createReviewQueue(favorites ? filterQuestions(questions, study.store.progress, params) : questions, study.store.progress, Number(study.store.settings.reviewSize), favorites);
  const q = getQuestion(queue[index]);
  const entry = q ? study.store.progress[q.id] ?? emptyEntry : emptyEntry;
  function start() { dispatch({ type: 'start', queue: available }); }
  function rate(value: Mastery) {
    if (!q || !revealed || completed) return;
    // 看过答案才能自评；界面队列独立于长期掌握状态，切到设置再回来也不重建。
    study.rate(q.id, value);
    dispatch({ type: 'rate', value, previousMastery: entry.mastery });
  }
  function undo() {
    if (!lastRating || !canUndo) return;
    study.rate(lastRating.id, lastRating.mastery);
    dispatch({ type: 'undo' });
  }
  function previous() { dispatch({ type: 'previous' }); }
  useStudyShortcuts({
    ' ': () => { if (q && !completed) dispatch({ type: 'reveal' }); },
    '1': () => rate('review'), '2': () => rate('mastered'),
    ArrowLeft: () => { if (!completed) previous(); },
  });
  return <Stack gap="md" className="review-page">
    {/* 头部只留标题与返回，进度与题目信息合并到一行 */}
    <Group justify="space-between" align="center" gap="sm" wrap="wrap"><Group gap={8} align="baseline"><Title order={2} className="page-title">{favorites ? '练习收藏' : '复习'}</Title></Group><Group gap={6}>{q && !completed && <Button size="compact-xs" variant="subtle" color="gray" onClick={() => dispatch({ type: 'finish' })}>结束本轮</Button>}<Button size="compact-xs" variant="default" leftSection={<IconArrowLeft size={14} />} component={Link} to={favorites ? favoriteReturn : returnTo}>{favorites ? '收藏' : '题库'}</Button></Group></Group>
    {completed ? <Stack align="center" py={56} gap="md"><IconCheck size={38} color="var(--mantine-primary-color-filled)" /><Title order={3}>本轮完成</Title><Text size="sm" c="dimmed" ta="center">已自评 {Object.keys(ratings).length} / {queue.length} 题，掌握 {Object.values(ratings).filter(v => v === 'mastered').length} 题。未自评的保持原状态。</Text><Group>{canUndo && <Button size="compact-sm" variant="default" onClick={undo}>撤销上次自评</Button>}<Button size="compact-sm" onClick={start} disabled={!available.length} leftSection={<IconRefresh size={15} />}>再练一轮</Button><Button size="compact-sm" variant="default" component={Link} to={returnTo}>继续学习</Button></Group></Stack>
    : !q ? <Stack align="center" py={56} gap="md"><IconRefresh size={34} color="var(--mantine-primary-color-filled)" /><Title order={3}>{available.length ? '准备好，再巩固一次' : favorites ? '当前筛选下没有可练习的收藏' : '暂时没有待复习题目'}</Title><Text size="sm" c="dimmed" ta="center">{available.length ? `本轮最多练习 ${study.store.settings.reviewSize} 题，看过答案再判断掌握程度。` : favorites ? '返回收藏调整筛选后再试。' : '学习时标记“还不熟”的题目，会出现在这里。'}</Text>{available.length ? <Button size="compact-sm" onClick={start}>开始{favorites ? '练习' : '复习'}（{available.length} 题）</Button> : <Button size="compact-sm" component={Link} to={favorites ? favoriteReturn : returnTo}>{favorites ? '返回收藏' : '去学习题库'}</Button>}</Stack>
    : <>
      <Group wrap="nowrap" gap="sm"><Text size="xs" c="dimmed" style={{ flexShrink: 0 }}>{index + 1} / {queue.length}</Text><Progress value={Object.keys(ratings).length / queue.length * 100} style={{ flex: 1 }} size="xs" aria-label="自评进度" /></Group>
      <Title ref={heading} tabIndex={-1} order={3} className="review-question">{q.title}</Title><Text className="answer-text" c="dimmed">{q.prompt}</Text>
      {revealed ? <Answer key={q.id} question={q} entry={entry} onRate={rate} hideActions /> : <div className="recall-space" />}
      <Stack gap={8} className="study-toolbar review-toolbar">
        {revealed ? <AnswerActions entry={entry} onRate={rate} onToggleFavorite={() => study.toggleFavorite(q.id)} review /> : <Button variant="light" fullWidth onClick={() => dispatch({ type: 'reveal' })} title="查看答案（空格）" aria-keyshortcuts="Space">查看答案</Button>}
        <Group justify="space-between" wrap="nowrap" gap={4}>
          <Button size="compact-xs" variant="subtle" color="gray" leftSection={<IconArrowLeft size={14} />} disabled={index === 0} onClick={previous}>上一题</Button>
          {canUndo ? <Button size="compact-xs" variant="subtle" onClick={undo}>撤销自评</Button> : <Text size="xs" c="dimmed" visibleFrom="sm">{revealed ? '1 还不熟 · 2 掌握' : '空格查看答案'}</Text>}
          <Button size="compact-xs" variant="subtle" color="gray" rightSection={<IconArrowRight size={14} />} onClick={() => dispatch({ type: 'skip' })}>跳过此题</Button>
        </Group>
      </Stack>
    </>}
  </Stack>;
}
