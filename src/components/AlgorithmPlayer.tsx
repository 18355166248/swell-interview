import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Button, Group, Slider, Stack, Text, TextInput, Title, UnstyledButton } from '@mantine/core';
import { IconArrowLeft, IconArrowRight, IconAdjustmentsHorizontal, IconCode, IconPlayerPauseFilled, IconPlayerPlayFilled, IconRotate } from '@tabler/icons-react';
import hljs from 'highlight.js/lib/core';
import { buildTrace, exampleError, type Frame } from '../domain/algorithmTrace';
import type { AlgorithmLesson, Question } from '../domain/model';
import { Diagram } from './Diagram';

type Demo = AlgorithmLesson['demo'];

function ExampleForm({ id, demo, inputs, apply }: {
  id: string; demo: Demo; inputs: string[]; apply: (values: string[]) => void;
}) {
  const [values, setValues] = useState(inputs);
  const [error, setError] = useState<string | null>(null);
  return (
    <form className="algo-examples" onSubmit={event => {
      event.preventDefault();
      const problem = exampleError(id, values);
      if (problem) setError(problem);
      else apply(values);
    }}>
      <Group gap={6}>
        {demo.examples.map((example, i) => (
          <Button key={i} size="compact-xs" variant="default" type="button" onClick={() => apply(example)}>
            {example.map(v => v || '∅').join(' / ')}
          </Button>
        ))}
      </Group>
      <Text size="sm">{demo.hint}</Text>
      <Group gap={8} align="flex-end">
        {demo.labels.map((label, i) => (
          <TextInput key={label} label={label} value={values[i]} autoComplete="off"
            onChange={event => { setError(null); setValues(values.map((v, k) => k === i ? event.currentTarget.value : v)); }} />
        ))}
        <Button size="sm" variant="filled" type="submit">开始演示</Button>
      </Group>
      {error && <Text role="alert" size="sm">{error}</Text>}
    </form>
  );
}

function CodeWalk({ lines, frames, index, active, seek }: {
  lines: string[]; frames: Frame[]; index: number; active: boolean; seek: (i: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const { first, last } = frames[index];
  // 只给题库内的 JS 做语法着色；用户输入只作为图和变量的文本展示。
  const code = useMemo(() => lines.map((source, i) => ({
    html: hljs.highlight(source, { language: 'javascript' }).value,
    hits: frames.flatMap((f, k) => f.first <= i + 1 && i + 1 <= f.last ? [k] : []),
  })), [frames, lines]);

  useLayoutEffect(() => {
    const pane = box.current;
    if (!active || !pane) return;
    // 仅滚动代码区。页面、图和操作栏留在原处，避免播放时整页上下跳。
    function follow() {
      if (!pane) return;
      const top = pane.children[first - 1] as HTMLElement;
      const bottom = pane.children[last - 1] as HTMLElement;
      // 同样三行代码在窄屏可能折成六行，按实际高度给高亮区留足空间。
      const height = bottom.offsetTop + bottom.offsetHeight - top.offsetTop;
      pane.style.setProperty('--active-code-height', height + 'px');
      pane.scrollTop = top.offsetTop + (height - pane.clientHeight) / 2;
    }
    follow();
    const observer = new ResizeObserver(follow);
    observer.observe(pane);
    return () => observer.disconnect();
  }, [active, first, last, index, lines]);

  return (
    <div className="algo-code code-block">
      <div className="algo-code-head">
        <b><IconCode size={16} /> JS · 第 {first}{first !== last && '–' + last} 行</b>
        <span>点行定位 · 再点看下次</span>
      </div>
      <div ref={box} className="algo-lines" aria-label="JavaScript 代码">
        {code.map(({ html, hits }, i) => {
          const current = i + 1 >= first && i + 1 <= last;
          const body = <>
            <span className="algo-number">{i + 1}</span>
            <code dangerouslySetInnerHTML={{ __html: html }} />
          </>;
          if (!hits.length) return <div key={i} className="algo-line" data-blank={!lines[i] || undefined}>{body}</div>;
          // 同一条语句可能在循环里执行多次，点击按时间顺序循环定位。
          const target = hits.find(k => k > index) ?? hits[0];
          return (
            <UnstyledButton key={i} className="algo-line" aria-current={current ? 'step' : undefined}
              title={'定位到第 ' + (target + 1) + ' 步'} onClick={() => seek(target)}>
              {body}
            </UnstyledButton>
          );
        })}
      </div>
    </div>
  );
}

export function AlgorithmPlayer({ question, demo, active, onLocate, onFinish }: {
  question: Question; demo: Demo; active: boolean; onLocate: () => void; onFinish: () => void;
}) {
  const [inputs, setInputs] = useState(demo.examples[0]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [editing, setEditing] = useState(false);
  const editorId = useId();
  const { frames, lines } = useMemo(() => buildTrace(question, inputs), [question, inputs]);
  const frame = frames[index];
  const last = index === frames.length - 1;
  function seek(i: number) {
    setPlaying(false);
    setIndex(i);
    onLocate();
  }

  useEffect(() => {
    if (!playing) return;
    if (!active || last) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setIndex(index + 1), 4200);
    return () => window.clearTimeout(timer);
  }, [active, index, last, playing]);

  return (
    <div className="algo-player">
      <div className="algo-controls">
        <Group gap={6} wrap="nowrap">
          <Button size="compact-sm" variant="default" leftSection={<IconArrowLeft size={15} />}
            disabled={index === 0} onClick={() => seek(index - 1)}>上一步</Button>
          <Button size="compact-sm" variant="filled"
            leftSection={playing ? <IconPlayerPauseFilled size={14} /> : last ? <IconRotate size={15} /> : <IconPlayerPlayFilled size={14} />}
            onClick={() => { if (last) setIndex(0); setPlaying(!playing); onLocate(); }}>
            {playing ? '暂停' : last ? '重播' : '播放'}
          </Button>
          <Button size="compact-sm" variant="default" rightSection={<IconArrowRight size={15} />}
            onClick={() => last ? onFinish() : seek(index + 1)}>{last ? '看题解' : '下一步'}</Button>
        </Group>
        <div className="algo-seek">
          <Slider min={1} max={frames.length} value={index + 1} thumbLabel="演示进度"
            label={null} size={6} thumbSize={18} onChange={step => seek(step - 1)} />
          <span><b>{index + 1}</b> / {frames.length}</span>
        </div>
        <Button size="compact-sm" variant="subtle" aria-expanded={editing} aria-controls={editing ? editorId : undefined}
          leftSection={<IconAdjustmentsHorizontal size={16} />} onClick={() => { setPlaying(false); setEditing(!editing); }}>
          {editing ? '收起' : '换输入'}
        </Button>
      </div>
      {editing && <div id={editorId}>
        <ExampleForm id={question.id} demo={demo} inputs={inputs} apply={values => {
          setInputs(values);
          seek(0);
          setEditing(false);
        }} />
      </div>}
      <div className="algo-stage">
        <Stack gap={10} className="algo-state" aria-live={playing ? 'off' : 'polite'} aria-atomic="true">
          <Title order={3}><span className="step-index">{index + 1}</span>{frame.title}</Title>
          <Diagram rows={frame.rows} />
          <div className="algo-vars">
            {Object.entries(frame.variables).map(([name, value]) => (
              <code key={name}>{name} <b>{value}</b></code>
            ))}
          </div>
          <Text className="answer-text">{frame.why}</Text>
        </Stack>
        <CodeWalk lines={lines} frames={frames} index={index} active={active} seek={seek} />
      </div>
    </div>
  );
}
