import { useEffect, useRef } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import { Accordion, Badge, Button, Group, NativeSelect, SegmentedControl, Stack, Text, TextInput, ThemeIcon, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconBookmark, IconSearch, IconArrowLeft, IconArrowRight, IconPlayerPlay } from '@tabler/icons-react';
import { questions } from '../data';
import { filterQuestions } from '../domain/questionFilters';
import { emptyEntry, type Mastery } from '../domain/model';
import type { StudyStore } from '../domain/useStore';
import { Answer } from '../components/Answer';
import { useStudyShortcuts } from '../domain/useStudyShortcuts';

export function Library({ study, favorites = false }: { study: StudyStore; favorites?: boolean }) {
  const { topic = 'React' } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const query = params.get('q') ?? '';
  const filter = params.get('status') ?? 'all';
  const difficulty = params.get('difficulty') ?? '全部难度';
  const favoriteTopic = params.get('topic') ?? '全部分类';
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => () => { notifications.hide('study-rating'); }, []);
  const scope = favorites ? questions.filter(q => study.store.progress[q.id]?.favorite) : questions.filter(q => q.topic === topic);
  const visible = filterQuestions(scope, study.store.progress, params);
  function practice() {
    const next = new URLSearchParams(params);
    next.delete('question');
    next.set('source', 'favorites');
    navigate(`/review?${next}`);
  }
  // URL 保留筛选和当前题；主动收起用空串表示，失效题号则回落到当前结果首题。
  const requested = params.get('question');
  const open = requested === '' ? '' : visible.find(q => q.id === requested)?.id ?? visible[0]?.id ?? '';
  const index = visible.findIndex(q => q.id === open);
  useEffect(() => {
    if (!open || requested === null) return;
    // 手风琴不做高度动画，下一帧定位到真实题头，长答案切题时不会留在列表底部。
    const frame = requestAnimationFrame(() => {
      const control = list.current?.querySelector<HTMLElement>('[data-active] > .mantine-Accordion-control');
      control?.scrollIntoView({ block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, requested]);
  function updateFilter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    next.delete('question');
    setParams(next, { replace: true });
    list.current?.closest('main')?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }
  function select(id: string | null) { const next = new URLSearchParams(params); next.set('question', id ?? ''); setParams(next, { replace: true }); }
  function move(delta: number) { const target = visible[index + delta]; if (target) select(target.id); }
  useStudyShortcuts({ ArrowLeft: () => move(-1), ArrowRight: () => move(1) });
  function rate(id: string, value: Mastery) {
    const previous = study.store.progress[id]?.mastery ?? 'unseen';
    study.rate(id, value);
    // 筛选内自评使当前题移出列表时，接续邻近题；撤销只恢复自评，不回滚独立的收藏。
    if (filter !== 'all' && filter !== value) select(visible[index + 1]?.id ?? visible[index - 1]?.id ?? '');
    notifications.hide('study-rating');
    notifications.show({ id: 'study-rating', message: <Group justify="space-between" gap="xs"><Text size="sm">{value === 'review' ? '已加入待复习' : '已标记为掌握'}</Text><Button size="compact-xs" variant="subtle" onClick={() => { study.rate(id, previous); select(id); notifications.hide('study-rating'); }}>撤销</Button></Group>, autoClose: 5000 });
  }
  return <Stack gap="sm" className="library-page">
    {/* 头部压成一行：标题 + 题数 + 状态筛选，移动端自动换行 */}
    <Group justify="space-between" align="center" gap="sm" wrap="wrap" className="page-head">
      <Group gap={8} align="baseline" wrap="nowrap"><Title order={2} className="page-title">{favorites ? '我的收藏' : topic}</Title><Text className="page-count">{visible.length} 题</Text></Group>
      <Group gap="xs" align="center" wrap="nowrap">
        <SegmentedControl size="xs" color={study.store.settings.color} aria-label="学习状态" value={filter} onChange={value => updateFilter('status', value)} className="status-filter" data={[{ label: '全部', value: 'all' }, { label: '未学习', value: 'unseen' }, { label: '待复习', value: 'review' }, { label: '已掌握', value: 'mastered' }]} />
        {favorites ? <Button size="compact-xs" variant="light" leftSection={<IconPlayerPlay size={14} />} disabled={visible.length === 0} onClick={practice}>练习</Button> : null}
      </Group>
    </Group>
    {favorites ? <Group gap="xs" wrap="nowrap" align="end" className="favorites-filters"><TextInput size="xs" aria-label="搜索题目" placeholder="搜索题目、知识点" value={query} onChange={e => updateFilter('q', e.currentTarget.value)} leftSection={<IconSearch size={14} />} style={{ flex: 1, minWidth: 0 }} />
      <NativeSelect size="xs" aria-label="分类" value={favoriteTopic} onChange={e => updateFilter('topic', e.currentTarget.value)} data={['全部分类', ...new Set(questions.map(q => q.topic))]} className="category-select" />
      <NativeSelect size="xs" aria-label="难度" value={difficulty} onChange={e => updateFilter('difficulty', e.currentTarget.value)} data={['全部难度', '基础', '进阶']} className="difficulty-select" />
    </Group> : null}
    {visible.length ? <Accordion ref={list} transitionDuration={0} value={visible.some(q => q.id === open) ? open : null} onChange={select} variant="separated" radius="sm" chevronPosition="right" className="question-accordion">
      {visible.map(q => {
        const entry = study.store.progress[q.id] ?? emptyEntry;
        const number = q.lesson && q.title.match(/^\d+\.\s*/)?.[0];
        return <Accordion.Item value={q.id} key={q.id}>
          {/* 题目行只留标题与状态：难度用弱化纯文本，待复习/已掌握才用徽标 */}
          <Accordion.Control>
            <Group justify="space-between" wrap="nowrap" gap="xs">
              <Text fw={500} className="question-title">
                {number ? <><span className="question-number">{number}</span>{q.title.slice(number.length)}</> : q.title}
              </Text>
              {entry.mastery === 'review' ? <Badge variant="light" color="orange" size="xs" className="question-badge">待复习</Badge>
                : entry.mastery === 'mastered' ? <Badge variant="light" color="teal" size="xs" className="question-badge">已掌握</Badge>
                : <Text size="xs" c="dimmed" className="question-badge">{q.difficulty}</Text>}
            </Group>
          </Accordion.Control>
          <Accordion.Panel>
            {/* 收起算法题时卸载演示，避免切题后计时器继续播放。 */}
            {(!q.lesson || q.id === open) && <Answer question={q} entry={entry} onRate={v => rate(q.id, v)} onToggleFavorite={() => study.toggleFavorite(q.id)} />}
          </Accordion.Panel>
        </Accordion.Item>;
      })}
    </Accordion> : <Stack align="center" gap="md" className="empty-state"><ThemeIcon size={54} radius="xl"><IconBookmark size={22} /></ThemeIcon><Text size="sm" c="dimmed" ta="center">{favorites && !questions.some(q => study.store.progress[q.id]?.favorite) ? '还没有收藏的题目，在题目里点收藏即可留在这里。' : '没有符合条件的题目。'}</Text>{favorites && !questions.some(q => study.store.progress[q.id]?.favorite) ? <Button size="compact-sm" component={Link} to="/learn/React">去题库看看</Button> : <Button size="compact-sm" variant="light" onClick={() => setParams({}, { replace: true })}>清除筛选</Button>}</Stack>}
    {visible.length > 0 ? <Group justify="space-between" className="question-pager study-toolbar"><Button size="compact-sm" variant="default" leftSection={<IconArrowLeft size={14} />} disabled={index <= 0} title="上一题（←）" aria-keyshortcuts="ArrowLeft" onClick={() => move(-1)}>上一题</Button><Text size="xs" c="dimmed" aria-live="polite">{index >= 0 ? `${index + 1} / ${visible.length}` : `共 ${visible.length} 道题`}</Text><Button size="compact-sm" variant="default" rightSection={<IconArrowRight size={14} />} disabled={index >= visible.length - 1} title="下一题（→）" aria-keyshortcuts="ArrowRight" onClick={() => move(1)}>下一题</Button></Group> : null}
  </Stack>;
}
