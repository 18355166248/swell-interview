import { useId, useRef, useState, type ReactNode } from 'react';
import { Anchor, Button, Group, Stack, Tabs, Text, Title } from '@mantine/core';
import { IconArrowRight, IconBulb, IconCheck, IconCircle, IconCode, IconSchema, IconExternalLink, IconX } from '@tabler/icons-react';
import type { AlgorithmLesson, Question } from '../domain/model';
import { Diagram } from './Diagram';
import { AlgorithmPlayer } from './AlgorithmPlayer';

interface Props {
  question: Question;
  lesson: AlgorithmLesson;
  review: boolean;
  children: ReactNode;
}

export function AlgorithmGuide({ question, lesson, review, children }: Props) {
  const { quiz, demo } = lesson;
  // 复习页已经给过题干并要求先回忆，揭晓后直接开始推演，不重复提问。
  const [view, setView] = useState<string | null>(review ? 'steps' : 'try');
  const [choiceIndex, setChoiceIndex] = useState<number>();
  const [hint, setHint] = useState(false);
  const hintId = useId();
  const header = useRef<HTMLDivElement>(null);
  function showPanel(next: string | null) {
    // 长题从下方切换面板时定位到开头，手机上不会跳过第一行解释。
    setView(next);
    requestAnimationFrame(() => header.current?.scrollIntoView({ block: 'start' }));
  }
  function locateStep() {
    // 小屏上点靠下的代码或切换输入，浏览器可能把按钮移到屏幕中间。仅手动定位时对齐，播放中不抢滚动。
    requestAnimationFrame(() => {
      const el = header.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      const margin = parseFloat(getComputedStyle(el).scrollMarginTop);
      if (top < margin - 2 || top > margin + 50) el.scrollIntoView({ block: 'start' });
    });
  }
  const selected = choiceIndex === undefined ? undefined : quiz.choices[choiceIndex];

  return (
    <Stack gap={10} className="algo-guide" data-view={view}>
      {!review && <Text className="answer-text">{question.prompt}</Text>}
      <Tabs value={view} onChange={showPanel}>
        <Group ref={header} justify="space-between" gap={4} className="algo-head">
          <Tabs.List aria-label="题解方式">
            <Tabs.Tab value="try" leftSection={<IconBulb size={16} />}>先想一想</Tabs.Tab>
            <Tabs.Tab value="steps" leftSection={<IconSchema size={16} />}>分步图解</Tabs.Tab>
            <Tabs.Tab value="code" leftSection={<IconCode size={16} />}>JS 题解</Tabs.Tab>
          </Tabs.List>
          <Anchor href={question.origin.url} target="_blank" rel="noreferrer" size="xs" className="algo-link">
            去力扣<IconExternalLink size={14} />
          </Anchor>
        </Group>
        <Tabs.Panel value="try">
          <Stack gap={12}>
            <Diagram rows={selected?.rows ?? quiz.rows} mistake={selected?.correct === false} />
            <Text fw={500} className="answer-text">{quiz.ask}</Text>
            <div className="algo-options">
              {quiz.choices.map((choice, i) => {
                const active = i === choiceIndex;
                const Icon = active ? (choice.correct ? IconCheck : IconX) : IconCircle;
                return (
                  <Button
                    key={choice.text} variant="default" aria-pressed={active}
                    data-result={active ? (choice.correct ? 'right' : 'wrong') : undefined}
                    leftSection={<Icon size={17} stroke={active ? 2 : 1.6} />}
                    onClick={() => { setChoiceIndex(active ? undefined : i); setHint(false); }}
                  >
                    {choice.text}
                  </Button>
                );
              })}
            </div>
            <div aria-live="polite" className="algo-feedback">
              {selected && <Text className="answer-text"><b>{selected.correct ? '答对了。' : '再想想。'}</b>{selected.why}</Text>}
              {hint && <Text id={hintId} className="algo-hint answer-text">{quiz.hint}</Text>}
            </div>
            <Group justify="space-between" gap="xs">
              <Button variant="subtle" size="compact-sm" leftSection={<IconBulb size={16} />}
                aria-expanded={hint} aria-controls={hint ? hintId : undefined} onClick={() => setHint(!hint)}>
                {hint ? '收起提示' : '看提示'}
              </Button>
              <Button variant="filled" size="compact-sm" rightSection={<IconArrowRight size={15} />}
                onClick={() => showPanel('steps')}>
                看图解和代码
              </Button>
            </Group>
          </Stack>
        </Tabs.Panel>
        <Tabs.Panel value="steps">
          <AlgorithmPlayer question={question} demo={demo} active={view === 'steps'} onLocate={locateStep} onFinish={() => showPanel('code')} />
        </Tabs.Panel>
        <Tabs.Panel value="code">
          <Stack gap={10}>
            <Title order={3}>为什么这样写？</Title>
            {question.answer.map(p => <Text key={p} className="answer-text">{p}</Text>)}
            <Title order={3}>换个写法会怎样？</Title>
            <Text className="answer-text">{demo.comparison}</Text>
            {children}
            <Text className="answer-text">{lesson.cost}</Text>
            <Title order={3}>面试时怎么讲？</Title>
            <Text className="answer-text">{lesson.summary}</Text>
          </Stack>
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}
