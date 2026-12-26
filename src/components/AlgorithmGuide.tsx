import { useId, useRef, useState, type ReactNode } from 'react';
import { Anchor, Button, Group, Stack, Tabs, Text, Title } from '@mantine/core';
import { IconArrowLeft, IconArrowRight, IconBulb, IconCheck, IconExternalLink, IconX } from '@tabler/icons-react';
import type { AlgorithmLesson, DiagramRow, Question } from '../domain/model';

function Diagram({ rows, mistake = false }: { rows: DiagramRow[]; mistake?: boolean }) {
  // 同一张图中的数组、链表用同样宽度的格子，短行不会把单个节点拉长。
  const columns = Math.max(4, ...rows.map(row => row.cells.length));
  return (
    <div className="algo-diagram" data-mistake={mistake || undefined}>
      {rows.map(row => (
        <div key={row.label} className="algo-row">
          <span className="algo-label">{row.label}</span>
          <div className="algo-strip" style={{ gridTemplateColumns: 'repeat(' + columns + ', minmax(0, 1fr))' }} data-linked={row.linked || undefined}>
            {row.cells.map((value, i) => (
              <div key={i} className="algo-slot">
                <span
                  className="algo-cell"
                  data-empty={value === '·' || undefined}
                  data-marked={row.marked?.includes(i) || undefined}
                  data-focus={row.focus?.includes(i) || undefined}
                >
                  {value}
                </span>
                {row.tags && <span className="algo-tag">{row.tags[i]}</span>}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

interface Props {
  question: Question;
  lesson: AlgorithmLesson;
  review: boolean;
  children: ReactNode;
}

export function AlgorithmGuide({ question, lesson, review, children }: Props) {
  const { quiz, steps } = lesson;
  // 复习页已经给过题干并要求先回忆，揭晓后直接开始推演，不重复提问。
  const [view, setView] = useState<string | null>(review ? 'steps' : 'try');
  const [choiceIndex, setChoiceIndex] = useState<number>();
  const [hint, setHint] = useState(false);
  const [index, setIndex] = useState(0);
  const hintId = useId();
  const header = useRef<HTMLDivElement>(null);
  function showPanel(next: 'steps' | 'code') {
    // 长题从下方切换面板时定位到开头，手机上不会跳过第一行解释。
    setView(next);
    requestAnimationFrame(() => header.current?.scrollIntoView({ block: 'start' }));
  }
  const selected = choiceIndex === undefined ? undefined : quiz.choices[choiceIndex];
  const step = steps[index];
  const last = index === steps.length - 1;

  return (
    <Stack gap={10} className="algo-guide">
      {!review && <Text className="answer-text">{question.prompt}</Text>}
      <Tabs value={view} onChange={setView} keepMounted={false}>
        <Group ref={header} justify="space-between" gap={4} className="algo-head">
          <Tabs.List aria-label="题解方式">
            <Tabs.Tab value="try">先想一想</Tabs.Tab>
            <Tabs.Tab value="steps">分步图解</Tabs.Tab>
            <Tabs.Tab value="code">JS 题解</Tabs.Tab>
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
                const Icon = choice.correct ? IconCheck : IconX;
                return (
                  <Button
                    key={choice.text} variant="default" aria-pressed={active}
                    data-result={active ? (choice.correct ? 'right' : 'wrong') : undefined}
                    leftSection={active ? <Icon size={16} /> : undefined}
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
              <Button variant="light" size="compact-sm" rightSection={<IconArrowRight size={15} />}
                onClick={() => { setIndex(0); showPanel('steps'); }}>
                分步看过程
              </Button>
            </Group>
          </Stack>
        </Tabs.Panel>
        <Tabs.Panel value="steps">
          <Stack gap={12}>
            <Group className="algo-controls" justify="space-between" gap={4}>
              <Button size="compact-sm" variant="default" disabled={index === 0}
                leftSection={<IconArrowLeft size={15} />} onClick={() => setIndex(index - 1)}>上一步</Button>
              <Button variant="subtle" size="compact-xs" onClick={() => setIndex(0)} aria-label="从头重看">
                {index + 1} / {steps.length} · 重看
              </Button>
              <Button size="compact-sm" variant="light" rightSection={<IconArrowRight size={15} />}
                onClick={() => last ? showPanel('code') : setIndex(index + 1)}>
                {last ? '看代码' : '下一步'}
              </Button>
            </Group>
            <div aria-live="polite" aria-atomic="true" className="algo-step">
              <Title order={3}>{step.title}</Title>
              <Diagram rows={step.rows} />
              <Text className="answer-text">{step.why}</Text>
              <code className="algo-snippet">{step.snippet.replace(/\n +/g, '\n')}</code>
            </div>
          </Stack>
        </Tabs.Panel>
        <Tabs.Panel value="code">
          <Stack gap={10}>
            <Title order={3}>为什么这样写？</Title>
            {question.answer.map(p => <Text key={p} className="answer-text">{p}</Text>)}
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
