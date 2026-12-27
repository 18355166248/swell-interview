import { checkNewExample, numbers } from './demoInputs';
import { candidateWalks } from './candidateWalks';
import { searchWalks } from './searchWalks';
import { pointerWalks } from './pointerWalks';
import { prefixWalks } from './prefixWalks';
import { scanWalks } from './scanWalks';
import { arrayWalks } from './arrayWalks';
import { sequenceWalks } from './sequenceWalks';
import { linkedWalks } from './linkedWalks';
import { traversalWalks } from './traversalWalks';
import { structureWalks } from './structureWalks';
import type { DiagramRow, Question } from './model';

type Variables = Record<string, string | number>;
export interface Frame {
  first: number;
  last: number;
  title: string;
  why: string;
  rows: DiagramRow[];
  variables: Variables;
}
type RecordStep = (start: string, title: string, why: string, rows: DiagramRow[], vars: Variables, end?: string) => void;
export type Walk = (inputs: string[], step: RecordStep) => string;

// 限制图的宽度，不截断输入。空数组和空链表也能独立走完推演。
export function exampleError(id: string, inputs: string[]): string | null {
  const [a] = inputs;
  switch (id) {
    case 'lc-3':
      return /^[a-zA-Z0-9]{0,7}$/.test(a) ? null : '请用不超过 7 个英文字母或数字。';
    case 'lc-20':
      return /^[()\[\]{}]{1,7}$/.test(a) ? null : '请填入 1～7 个英文括号。';
    case 'lc-165':
      return inputs.every(v => /^\d{1,3}(\.\d{1,3}){0,3}$/.test(v)) ? null : '请检查两串版本号，例如 1.02 和 1.2.0。';
    case 'lc-88':
    case 'lc-206': {
      const limit = id === 'lc-88' ? 6 : 4;
      let count = 0;
      for (const value of inputs) {
        if (!value.trim()) continue;
        if (value.split(/[,，]/).some(v => !/^-?\d{1,2}$/.test(v.trim()) || Number(v) < -9)) {
          return '请用逗号隔开 -9 到 99 的整数。';
        }
        const list = numbers(value);
        count += list.length;
        if (id === 'lc-88' && list.some((v, i) => i > 0 && v < list[i - 1])) return '请把每组数字按从小到大排列。';
      }
      if (!count && id === 'lc-88') return '两组至少填一个数字。';
      return count > limit ? '合计最多填 ' + limit + ' 个数字。' : null;
    }
    default:
      return checkNewExample(id, inputs);
  }
}

const windowWalk: Walk = ([s], step) => {
  const last = new Map<string, number>();
  const cells = s ? [...s] : ['∅'];
  let left = 0, best = 0;
  function windowRows(right: number, old?: number): DiagramRow[] {
    return [{
      label: '字符', cells, tags: cells.map((_, i) => s ? String(i) : ''),
      marked: cells.flatMap((_, i) => i >= left && i <= right ? [i] : []),
      focus: right < 0 ? [] : [right],
    }, {
      label: '位置', cells: cells.map((_, i) => !s ? '·' : i === left && i === right ? 'LR'
        : i === left ? 'L' : i === right ? 'R' : i === old ? '旧' : '·'),
      focus: old === undefined ? [] : [old],
    }];
  }
  const table = () => Array.from(last, ([key, i]) => key + '→' + i).join('  ') || '空';
  step('const last', '先把起点放在 0', 'L 是起点 left，R 是读到的位置 right。last 记每个字符最近的下标，遇到重复就知道要跳过谁。',
    windowRows(-1), { left, best, last: table() }, 'let left');
  for (let right = 0; right < s.length; right++) {
    const ch = s[right];
    const prev = last.get(ch);
    const vars = () => ({ left, right, prev: prev ?? '无', best, last: table() });
    step('for (let right', '读到 ' + ch + '，先查旧下标',
      prev === undefined ? '表里还没有 ' + ch + '，新字符可以加入。先查再记，否则会把自己当成重复字符。'
        : '上次的 ' + ch + ' 在下标 ' + prev + '。先和起点 ' + left + ' 比一比，看看它还在不在窗口里。',
      windowRows(right, prev), vars(), 'const prev');
    if (prev !== undefined && prev >= left) {
      step('if (prev', '旧的 ' + ch + ' 还在窗口里',
        '旧下标 ' + prev + ' ≥ 起点 ' + left + '，现在有两个 ' + ch + '。只要起点还在旧下标或它的左边，就没法去掉重复。', windowRows(right, prev), vars());
      const before = left;
      left = prev + 1;
      step('left = prev', '起点从 ' + before + ' 跳到 ' + left, '跳到 ' + prev + ' + 1 刚好排除旧的 ' + ch + '，再多跳就会漏掉可能的长串。右边的字符都可以留下。',
        windowRows(right, prev), vars());
    } else {
      step('if (prev', '起点留在 ' + left, prev === undefined ? '没有旧下标，条件不成立。左边的字符都可以留下。'
        : '旧下标 ' + prev + ' < ' + left + '，旧的 ' + ch + ' 已经被排除了。' + (prev + 1 < left ? '退回到 ' + (prev + 1) + ' 会把重复字符带回来。' : '这次不用移动。'),
        windowRows(right, prev), vars());
    }
    last.set(ch, right);
    const size = right - left + 1;
    best = Math.max(best, size);
    step('last.set', '记下 ' + ch + ' 的新位置，算长度',
      '「' + s.slice(left, right + 1) + '」两端都算，所以是 ' + right + ' − ' + left + ' + 1 = ' + size + '。' +
      (size < best ? '比之前短，保留最长的 ' + best + '。' : '目前最长是 ' + best + '。'),
      windowRows(right), { ...vars(), size }, 'best = Math');
  }
  step('return best', '返回 ' + best, s ? '每个结尾都试过了。最后的窗口未必最长，所以返回一路记下的 best。' : '没有字符，循环一次都不走，best 还是 0。',
    windowRows(s.length - 1), { best, last: table() });
  return String(best);
};

const mergeWalk: Walk = ([one, two], step) => {
  const a = numbers(one), b = numbers(two);
  let i = a.length - 1, j = b.length - 1, write = a.length + b.length - 1;
  const positions = Array.from({ length: write + 1 }, (_, k) => k);
  const vars = () => ({ i, j, write });
  function rows(written = false, done = false): DiagramRow[] {
    // 被取走的 A 仍保留原值，标注「用过」以区别空位与尚未读取的数据。
    const boundary = done ? 0 : written ? write : write + 1;
    return [{
      label: 'A', cells: positions.map(k => String(a[k] ?? '·')),
      focus: !done && (written || j >= 0) && write >= 0 ? [write] : [],
      marked: positions.filter(k => k >= boundary),
      tags: positions.map(k => done ? '' : k === write && (written || j >= 0) ? '写' : k === i ? 'i' : k > i && k < boundary && a[k] !== undefined ? '用过' : ''),
    }, {
      label: 'B', cells: b.length ? b.map(String) : ['∅'],
      focus: j >= 0 ? [j] : [], tags: b.length ? b.map((_, k) => k === j ? 'j' : k > j ? '用过' : '') : [''],
    }];
  }
  step('let i', '从两排的末尾开始', 'i、j 各指向还没用的最大数。写入位置 write 从 A 最右边开始，这样不会盖住 A 里还没读的数。', rows(), vars(), 'let write');
  while (j >= 0) {
    const takeA = i >= 0 && a[i] > b[j];
    const chosen = takeA ? a[i] : b[j];
    step('while (j', '这格放 ' + (takeA ? 'A' : 'B') + ' 的 ' + chosen,
      i < 0 ? 'A 已经没有数可取，i ≥ 0 不成立。剩下的格子直接从 B 补。'
        : a[i] === b[j] ? '两个数相等，严格大于不成立。先把 B 的放到右边，A 的留在左边。'
          : a[i] + (takeA ? ' > ' : ' < ') + b[j] + '。两排都排好了，所以较大的 ' + chosen + ' 应该放到下标 ' + write + '。',
      rows(), vars(), 'if (i');
    a[write] = chosen;
    step(takeA ? 'a[write] = a' : 'a[write] = b', '写入 A[' + write + '] = ' + chosen,
      '此时 write = ' + write + '，在 i = ' + i + ' 的右边。' + (takeA ? '先复制，再移动 i，原来那格稍后会被覆盖。' : '只取走了 B 的一个数，A 的读取位置不用动。'),
      rows(true), vars());
    if (takeA) i--;
    else j--;
    step(takeA ? 'i--' : 'j--', '只移动 ' + (takeA ? 'i' : 'j'), '刚取走的是 ' + (takeA ? 'A' : 'B') + ' 的末尾。下次再从这排取数时，要看它左边那格。', rows(true), vars());
    write--;
    step('write--', '写入位置左移一格', j < 0 ? 'B 的数已经用完。下一轮先检查 j，不会再写入。' : '右边已经写好的数不用再碰。下一轮先看 B 还有没有剩余。', rows(), vars());
  }
  step('while (j', 'A 已排好 [' + a.join(', ') + ']', 'j 已经是 −1，B 全部放完。' +
    (i >= 0 ? 'A 前 ' + (i + 1) + ' 个数已经排好，不用再复制。' : '没有剩余数字了。') + '直接保留 A，无需返回新数组。', rows(false, true), vars());
  return a.join(',');
};

const bracketWalk: Walk = ([s], step) => {
  const pair: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
  const stack: string[] = [];
  function rows(pos?: number): DiagramRow[] {
    return [
      { label: '输入', cells: [...s], focus: pos === undefined ? [] : [pos],
        tags: [...s].map((_, i) => i === pos ? '读' : '') },
      { label: '栈', cells: [...s].map((_, i) => stack[i] ?? '·'), focus: stack.length ? [stack.length - 1] : [],
        tags: [...s].map((_, i) => i === stack.length - 1 ? '顶' : '') },
    ];
  }
  step('const pair', '先准备一个空栈', '每个右括号都对应一种左括号。栈从左往右放，最右边的左括号最后放入，要最先配对。', rows(), { '栈深': 0 }, 'const stack');
  for (const [idx, ch] of [...s].entries()) {
    const need = pair[ch];
    const top = stack.at(-1);
    step('for (const ch', '读到 ' + ch + (need ? '，要找 ' + need : '，是左括号'),
      !need ? '配对表只用右括号作键。查不到对应项，说明又打开了一层。'
        : top ? '最近打开的是 ' + top + '，只能先关这一层。不能跳过栈顶去找更早的左括号。' : '这是右括号，可栈已经空了，没有能配对的左括号。',
      rows(idx), { ch, need: need ?? '无', '栈顶': top ?? '空' }, 'if (need');
    if (!need) {
      stack.push(ch);
      step('stack.push', '把 ' + ch + ' 放在栈顶', '内层必须先关。所以下次读到右括号，就先拿这个 ' + ch + ' 来比。', rows(idx), { ch, '栈深': stack.length });
    } else {
      const popped = stack.pop();
      step('} else if (stack.pop', popped === need ? '弹出 ' + need + '，刚好配对' : '配对失败',
        popped === need ? 'pop 取走栈顶。' + need + ch + ' 这一层关好了，接着检查外层。'
          : (popped ? '弹出的是 ' + popped : '空栈弹出的是 undefined') + '，和需要的 ' + need + ' 不同。后面的字符也无法修复这里的顺序。',
        rows(idx), { ch, need, '弹出': popped ?? '无', '栈深': stack.length });
      if (popped !== need) {
        step('return false', '返回 false', '第 ' + (idx + 1) + ' 个括号已经不合法，不必继续往后读。', rows(idx), { ch, need, '弹出': popped ?? '无' });
        return 'false';
      }
    }
  }
  step('return stack', '返回 ' + (stack.length === 0), stack.length ? '还剩 ' + stack.join(' ') + ' 没有关上。即使途中没有冲突，最后也得检查栈空不空。'
    : '每个右括号都关对了层次，栈里也没剩下左括号，两项条件都满足。', rows(), { '栈深': stack.length });
  return String(stack.length === 0);
};

const versionWalk: Walk = ([one, two], step) => {
  const a = one.split('.'), b = two.split('.');
  const count = Math.max(a.length, b.length);
  function rows(i = -1, through = i): DiagramRow[] {
    return [a, b].map((parts, r) => {
      const indices = Array.from({ length: count }, (_, k) => k);
      return {
        label: r ? 'B' : 'A', cells: indices.map(k => parts[k] ?? (k <= through ? '0' : '·')),
        tags: indices.map(k => k > through ? '' : parts[k] === undefined ? '补 0' : '→ ' + Number(parts[k])),
        focus: i < 0 ? [] : [i],
      };
    });
  }
  step('const a =', '按点拆开，对齐 ' + count + ' 段', '点只负责分段。用较长的段数来决定循环次数，才能看到较短版本缺少的部分。', rows(), { count }, 'const count');
  for (let i = 0; i < count; i++) {
    const x = Number(a[i] ?? 0), y = Number(b[i] ?? 0);
    const vars = { i, x, y };
    step('for (let i', '第 ' + (i + 1) + ' 段，按整数读',
      a[i] === undefined || b[i] === undefined ? (a[i] === undefined ? 'A' : 'B') + ' 缺了这一段。用 ?? 补上 0，避免把 undefined 转成 NaN。'
        : 'Number 把「' + a[i] + '」和「' + b[i] + '」读成 ' + x + ' 和 ' + y + '。这样前导零就不影响大小。',
      rows(i), vars, 'const y');
    if (x !== y) {
      const result = x > y ? 1 : -1;
      step(x > y ? 'if (x >' : 'if (x <', (x > y ? 'A' : 'B') + ' 更大，返回 ' + result,
        x + (x > y ? ' > ' : ' < ') + y + '。版本号由第一处不同决定，后面的段再大也改变不了结果。', rows(i), vars);
      return String(result);
    }
    step('if (x >', x + ' = ' + y + '，这一段相同', '两个判断都没有命中。只有各段全都相同，才能说两个版本相等。', rows(i), vars, 'if (x <');
  }
  step('return 0', '版本相同，返回 0', '补齐缺段后每一段都相等。段数不同、前导零不同，都不影响这个结果。', rows(-1, count - 1), { count });
  return '0';
};

const reverseWalk: Walk = ([list], step) => {
  const nodes = numbers(list);
  // 用下标区分值相同的节点。切换行只发生在改箭头时，移动指针不会改变链表。
  let prev = -1, curr = 0, split = 0;
  const value = (k: number) => String(nodes[k] ?? '∅');
  const vars = (next?: number) => ({ prev: value(prev), curr: value(curr), ...(next === undefined ? {} : { next: value(next) }) });
  function rows(next?: number): DiagramRow[] {
    const ids = nodes.map((_, i) => i);
    return [ids.slice(0, split).reverse(), ids.slice(split)].map((chain, r) => {
      const indices = [...chain, r === 0 ? -1 : nodes.length];
      return {
        label: r === 0 ? '已转' : '剩余', linked: true, cells: indices.map(value),
        marked: indices.flatMap((k, i) => k === prev || k === next ? [i] : []),
        focus: indices.flatMap((k, i) => k === curr ? [i] : []),
        tags: indices.map(k => [k === prev && 'prev', k === curr && 'curr', k === next && 'next'].filter(Boolean).join('\n')),
      };
    });
  }
  step('let prev', '一条空链，一条原链', 'prev 指着已反转部分的头，最初是空的。curr 指着要调头的节点。∅ 表示 null。', rows(), vars(), 'let curr');
  while (curr < nodes.length) {
    const next = curr + 1;
    step('while (curr', '先存下原来的下一站 ' + value(next),
      next < nodes.length ? '现在只有 curr.next 通向后面的节点。先用 next 记住它，否则一改箭头，剩下的链就找不到了。'
        : '这是最后一个节点，也要记下 next = null。它会让下一轮停下来。', rows(next), vars(next), 'const next');
    split++;
    step('curr.next =', '把箭头改成 ' + value(curr) + ' → ' + value(prev),
      (prev < 0 ? '原来的头将成为尾，所以它指向空。' : '让当前节点接在已反转部分的最前面。') + '这里只改箭头，curr 和 prev 还指着原来的节点。',
      rows(next), vars(next));
    prev = curr;
    step('prev = curr', '让 prev 接手新头', 'prev 和 curr 现在指着同一个节点。先记住反转好的头，下一轮才能把新节点接到它前面。', rows(next), vars(next));
    curr = next;
    step('curr = next', '沿保存的 next 继续', 'curr.next 已经指回去了，跟着它会走回头路。' + (curr < nodes.length ? '用保存的 next 才能到达剩余部分的头。' : '保存的是空，说明已经走完。'), rows(next), vars(next));
  }
  step('return prev', '返回新头 ' + value(prev), nodes.length ? 'curr 已经到空，不能返回它。从 prev 出发顺着上排箭头，就能访问反转后的整条链。'
    : '原链是空的，循环直接跳过，prev 仍然是 null。', rows(), vars());
  return nodes.slice().reverse().join(',');
};

const walks: Record<string, Walk> = {
  ...arrayWalks, ...structureWalks, ...sequenceWalks, ...linkedWalks, ...traversalWalks,
  ...pointerWalks, ...prefixWalks, ...scanWalks, ...candidateWalks, ...searchWalks,
  'lc-3': windowWalk, 'lc-88': mergeWalk, 'lc-20': bracketWalk, 'lc-165': versionWalk, 'lc-206': reverseWalk,
};

export function buildTrace(question: Question, inputs: string[]) {
  const error = exampleError(question.id, inputs);
  if (error) throw new Error(error);
  // 定位题库原代码里的语句，不硬编码行号。语句被删或不再唯一时由题库测试报错。
  const lines = (question.code ?? '').split('\n');
  function locate(prefix: string) {
    // 完整语句优先，避免把 tail.next = a 同时匹配到尾部的 tail.next = a || b。
    const exact = lines.flatMap((line, index) => line.trim() === prefix ? [index + 1] : []);
    const matches = exact.length ? exact : lines.flatMap((line, index) => line.trimStart().startsWith(prefix) ? [index + 1] : []);
    if (matches.length !== 1) throw new Error(question.id + ' 无法定位语句 ' + prefix);
    return matches[0];
  }
  const frames: Frame[] = [];
  const result = walks[question.id](inputs, (start, title, why, rows, variables, end) => {
    const first = locate(start);
    frames.push({ first, last: end ? locate(end) : first, title, why, rows, variables });
  });
  return { frames, result, lines };
}
