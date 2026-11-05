import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Group, Progress, Stack, Text, Title } from '@mantine/core';
import { IconArrowLeft, IconArrowRight, IconCheck, IconRefresh } from '@tabler/icons-react';
import { questions, getQuestion } from '../data';
import { createReviewQueue, emptyEntry, type Mastery } from '../domain/model';
import type { StudyStore } from '../domain/useStore';
import { Answer, AnswerActions } from '../components/Answer';
import { useStudyShortcuts } from '../domain/useStudyShortcuts';
export function Review({ study, returnTo = '/learn/React' }: { study: StudyStore; returnTo?: string }) {
  const [params] = useSearchParams();
  const favorites = params.get('source') === 'favorites';
  const [queue, setQueue] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [ratings, setRatings] = useState<Record<string, Mastery>>({});
  const [lastRating, setLastRating] = useState<{ id: string; index: number; mastery: Mastery; ratings: Record<string, Mastery> } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!queue.length || completed) return;
    // 每道题重新从题头开始；上一道长答案的滚动位置不能带到下一题。
    heading.current?.scrollIntoView({ block: 'start' });
    heading.current?.focus({ preventScroll: true });
  }, [index, queue, completed]);
  const available = createReviewQueue(questions, study.store.progress, Number(study.store.settings.reviewSize), favorites);
  const q = getQuestion(queue[index]);
  const entry = q ? study.store.progress[q.id] ?? emptyEntry : emptyEntry;
  function start() { setQueue(available); setIndex(0); setRevealed(false); setCompleted(false); setRatings({}); setLastRating(null); }
  function advance() {
    setRevealed(false);
    if (index + 1 >= queue.length) setCompleted(true);
    else setIndex(i => i + 1);
  }
  function rate(value: Mastery) {
    if (!q || !revealed || completed) return;
    setLastRating({ id: q.id, index, mastery: entry.mastery, ratings });
    // 必须先看过答案才能自评；稍后复习不修改原有掌握状态。
    study.rate(q.id, value);
    setRatings(previous => ({ ...previous, [q.id]: value }));
    advance();
  }
  function undo() {
    if (!lastRating) return;
    // 仅撤回最近一次自评，收藏等独立操作保留；回到原题且答案继续展开。
    study.rate(lastRating.id, lastRating.mastery);
    setRatings(lastRating.ratings); setIndex(lastRating.index); setCompleted(false); setRevealed(true); setLastRating(null);
  }
  function previous() { if (index > 0) { setIndex(i => i - 1); setRevealed(false); setLastRating(null); } }
  useStudyShortcuts({
    ' ': () => { if (q && !completed) setRevealed(true); },
    '1': () => rate('review'), '2': () => rate('mastered'),
    ArrowLeft: () => { if (!completed) previous(); },
  });
  return <Stack gap="md" className="review-page">
    {/* 头部只留标题与返回，进度与题目信息合并到一行 */}
    <Group justify="space-between" align="center" gap="sm" wrap="wrap"><Group gap={8} align="baseline"><Title order={2} className="page-title">{favorites ? '练习收藏' : '复习'}</Title></Group><Button size="compact-xs" variant="default" leftSection={<IconArrowLeft size={14} />} component={Link} to={favorites ? '/favorites' : returnTo}>{favorites ? '收藏' : '题库'}</Button></Group>
    {completed ? <Stack align="center" py={56} gap="md"><IconCheck size={38} color="var(--mantine-primary-color-filled)" /><Title order={3}>本轮完成</Title><Text size="sm" c="dimmed" ta="center">已自评 {Object.keys(ratings).length} / {queue.length} 题，掌握 {Object.values(ratings).filter(v => v === 'mastered').length} 题。未自评的保持原状态。</Text><Group>{lastRating && <Button size="compact-sm" variant="default" onClick={undo}>撤销上次自评</Button>}<Button size="compact-sm" onClick={start} disabled={!available.length} leftSection={<IconRefresh size={15} />}>再练一轮</Button><Button size="compact-sm" variant="default" component={Link} to={returnTo}>继续学习</Button></Group></Stack>
    : !q ? <Stack align="center" py={56} gap="md"><IconRefresh size={34} color="var(--mantine-primary-color-filled)" /><Title order={3}>{available.length ? '准备好，再巩固一次' : favorites ? '还没有收藏的题目' : '暂时没有待复习题目'}</Title><Text size="sm" c="dimmed" ta="center">{available.length ? `本轮最多练习 ${study.store.settings.reviewSize} 题，看过答案再判断掌握程度。` : favorites ? '在题库收藏感兴趣的问题，再来这里练习。' : '学习时标记“还不熟”的题目，会出现在这里。'}</Text>{available.length ? <Button size="compact-sm" onClick={start}>开始{favorites ? '练习' : '复习'}（{available.length} 题）</Button> : <Button size="compact-sm" component={Link} to={returnTo}>去学习题库</Button>}</Stack>
    : <>
      <Group wrap="nowrap" gap="sm"><Text size="xs" c="dimmed" style={{ flexShrink: 0 }}>{index + 1} / {queue.length}</Text><Progress value={Object.keys(ratings).length / queue.length * 100} style={{ flex: 1 }} size="xs" aria-label="自评进度" /></Group>
      <Title ref={heading} tabIndex={-1} order={3} className="review-question">{q.title}</Title><Text className="answer-text" c="dimmed">{q.prompt}</Text>
      {revealed ? <Answer key={q.id} question={q} entry={entry} onRate={rate} hideActions /> : <div className="recall-space" />}
      <Stack gap={8} className="study-toolbar review-toolbar">
        {revealed ? <AnswerActions entry={entry} onRate={rate} onToggleFavorite={() => study.toggleFavorite(q.id)} review /> : <Button variant="light" fullWidth onClick={() => setRevealed(true)} title="查看答案（空格）" aria-keyshortcuts="Space">查看答案</Button>}
        <Group justify="space-between" wrap="nowrap" gap={4}>
          <Button size="compact-xs" variant="subtle" color="gray" leftSection={<IconArrowLeft size={14} />} disabled={index === 0} onClick={previous}>上一题</Button>
          {lastRating ? <Button size="compact-xs" variant="subtle" onClick={undo}>撤销自评</Button> : <Text size="xs" c="dimmed" visibleFrom="sm">{revealed ? '1 还不熟 · 2 掌握' : '空格查看答案'}</Text>}
          <Button size="compact-xs" variant="subtle" color="gray" rightSection={<IconArrowRight size={14} />} onClick={() => { setLastRating(null); advance(); }}>跳过此题</Button>
        </Group>
      </Stack>
    </>}
  </Stack>;
}
