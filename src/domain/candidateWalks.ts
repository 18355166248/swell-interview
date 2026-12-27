import type { Walk } from './algorithmTrace';
import { numbers } from './demoInputs';
import type { DiagramRow } from './model';

const maximumWalk: Walk = ([a, b], step) => {
  const nums = numbers(a), k = Number(b);
  const q: number[] = [], ans: number[] = [];
  let head = 0;
  // 队首前面的旧下标仍在 JS 数组中。图只画有效部分，下排小字标明每个候选的原下标。
  const rows = (i: number, candidate = -1): DiagramRow[] => {
    const live = q.slice(head);
    return [{
      label: '窗口', cells: nums.map(String), tags: nums.map((_, j) => String(j)),
      marked: nums.flatMap((_, j) => j > i - k && j <= i ? [j] : []), focus: i < 0 ? [] : [i],
    }, {
      label: '候选', cells: live.length ? live.map(t => String(nums[t])) : ['·'],
      tags: live.length ? live.map(String) : [''], marked: live.length ? [0] : [],
      focus: live.flatMap((t, j) => t === candidate ? [j] : []),
    }];
  };
  const vars = () => ({ head, '有效下标': '[' + q.slice(head).join(',') + ']' });
  step('const q', '先准备一排候选', '上排看窗口，下排看候选值。格下小字都是原下标，队列左端放最大的候选。', rows(-1), { k, head }, 'let head');
  for (let i = 0; i < nums.length; i++) {
    const first = q[head];
    const expired = head < q.length && first <= i - k;
    step('for (let i', '窗口右端来到 ' + nums[i], expired
      ? '窗口从下标 ' + (i - k + 1) + ' 开始。下标 ' + first + ' 已经滑出去，值再大也得离开。'
      : first === undefined ? '现在还没有候选，先让第一个数入队。'
        : '候选按下标从小到大排。队首都还在窗口里，后面的就更不会过期。', rows(i, first), { i, '窗口左端': Math.max(0, i - k + 1), '队首下标': first ?? '空' }, 'if (head <');
    if (expired) {
      head++;
      step('head++', '让过期的 ' + nums[first] + ' 出队', '每次只滑一格，最多过期一个下标。向右挪动队首就够了，后面的数不用搬家。', rows(i), vars());
    }
    while (q.length > head) {
      const last = q[q.length - 1];
      const larger = nums[last] > nums[i];
      step('const last', '队尾 ' + nums[last] + ' 遇到 ' + nums[i], larger
        ? '队尾更大，前面也都比新数大。它们仍有机会当最大值，到这里就停。'
        : '新数' + (nums[last] === nums[i] ? '一样大' : '更大') + '，还更晚滑出窗口。旧队尾已经没有胜出的机会。', rows(i, last), { last, i }, 'if (nums[last]');
      if (larger) break;
      q.pop();
      step('q.pop()', '淘汰下标 ' + last, '只是从候选里删除，上排原数组不动。下一轮还要和新的队尾比较。', rows(i), vars());
    }
    q.push(i);
    step('q.push', '把下标 ' + i + ' 放到队尾', '存下标就能知道它何时过期。下排从左往右越来越小，第一格就是当前最大值。', rows(i, i), vars());
    if (i < k - 1) {
      step('if (i >= k', '窗口还没装满', '已经读了 ' + (i + 1) + ' 格，窗口需要 ' + k + ' 格。现在先不记答案。', rows(i), { i, k });
    } else {
      ans.push(nums[q[head]]);
      step('if (i >= k', '记下最大值 ' + nums[q[head]], '这一窗已经有 ' + k + ' 个数。队首先前排除了过期项，其余候选都比它小。', rows(i, q[head]), { '队首下标': q[head], ans: JSON.stringify(ans) }, 'ans.push');
    }
  }
  step('return ans', '得到 ' + ans.length + ' 个最大值', '从第一个完整窗口开始，每右移一格就多一个答案。', rows(nums.length - 1), { ans: JSON.stringify(ans) });
  return JSON.stringify(ans);
};

const generateWalk: Walk = ([s], step) => {
  const n = Number(s), path: string[] = [], ans: string[] = [];
  function rows(selected = -1): DiagramRow[] {
    const cells = Array.from({ length: 2 * n }, (_, i) => path[i] ?? '·');
    return [{ label: '当前', cells, marked: path.map((_, i) => i), focus: selected < 0 ? [] : [selected] }];
  }
  step('const ans', '准备 ' + 2 * n + ' 个位置', '每对有一个左括号和一个右括号。开头一个也没放，只能先放左括号。', rows(0), { n });
  function write(open: number, close: number) {
    const vars = () => ({ open, close, '未配对': open - close });
    if (path.length === 2 * n) {
      ans.push(path.join(''));
      step('if (path.length', '保存 ' + path.join(''), '格子填满，左右各有 ' + n + ' 个。拼成独立字符串保存，后面撤回括号也不会改到它。', rows(), { '已找到': ans.length, '本次': path.join('') }, 'ans.push');
      return;
    }
    if (open < n) {
      path.push('(');
      step('if (open <', '放入第 ' + (open + 1) + ' 个左括号', '还剩 ' + (n - open) + ' 个左括号可用。放一个后，下一层的 open 加 1。', rows(path.length - 1), { open: open + 1, close }, 'write(open +');
      write(open + 1, close);
      path.pop();
      step('path.pop() // 撤回左', '撤回一个左括号', '刚才这条路已经试完。回到相同前缀，看看这里能不能改放右括号。', rows(path.length), vars());
    } else {
      step('if (open <', '左括号已经用完', '已经放满 ' + n + ' 个左括号，再放就超过题目给的对数。', rows(path.length), vars());
    }
    if (close < open) {
      path.push(')');
      step('if (close <', '配上一个右括号', '刚才还有 ' + (open - close) + ' 个左括号没配上，现在可以关掉一个。', rows(path.length - 1), { open, close: close + 1 }, 'write(open, close +');
      write(open, close + 1);
      path.pop();
      step('path.pop() // 撤回右', '撤回一个右括号', '这个位置能放的选项已经试完，去上一个位置试别的选择。', rows(path.length), vars());
    } else {
      step('if (close <', '没有左括号可配', '这一段左右数量相同。再放右括号就会多关一次，后面补左括号也救不回来。', rows(path.length), vars());
    }
  }
  step('write(0', '从空串开始', 'open 和 close 记录已经写下的左右括号个数。', rows(), { open: 0, close: 0 });
  write(0, 0);
  step('return ans', '找到 ' + ans.length + ' 种写法', '路径已退回到空串，说明从起点出发的每种合法选择都试完了。', rows(), { ans: ans.join('  ') });
  return JSON.stringify(ans);
};

const longestWalk: Walk = ([s], step) => {
  const stack = [-1];
  let best = 0, end = -1;
  const rows = (i = -1, start = -1): DiagramRow[] => [{
    label: '字符', cells: s ? [...s] : ['∅'], tags: s ? [...s].map((_, j) => String(j)) : [''],
    focus: i < 0 ? [] : [i], marked: start < 0 ? [] : [...s].flatMap((_, j) => j >= start && j <= i ? [j] : []),
  }, {
    label: '栈', cells: stack.length ? stack.map(String) : ['·'], focus: stack.length ? [stack.length - 1] : [],
    tags: stack.length ? stack.map((_, k) => k === 0 ? '界' : '左') : [''],
  }];
  step('const stack', '先放一个边界 −1', '栈底记不能跨过的边界，上面放还没配上的左括号下标。−1 表示第一格之前。', rows(), { best }, 'let best');
  for (let i = 0; i < s.length; i++) {
    const open = s[i] === '(';
    step('for (let i', '下标 ' + i + ' 是' + (open ? '左' : '右') + '括号', open
      ? '还不知道它能和谁配对。先留下位置，后面才好量出一整段的长度。'
      : stack.length === 1 ? '栈里只剩边界。没有左括号可以配，弹出后栈会变空。'
        : '栈顶是最近一个还没配对的左括号，先和它配成一对。', rows(i), { i, best }, 'if (s[i]');
    if (open) {
      stack.push(i);
      step('stack.push(i)', '记下左括号的位置 ' + i, '现在它是最近的左括号，下一个右括号会先找它。', rows(i), { i, best });
      continue;
    }
    const top = stack.pop()!;
    step('stack.pop', stack.length ? '配上了下标 ' + top : '刚刚弹出的是边界',
      stack.length ? '这一对可以接上前面的有效部分。要看新的栈顶挡在哪里。'
        : '栈空了，刚才没有左括号能配这个右括号。要重新放一个边界。', rows(i), { '弹出': top, best });
    if (!stack.length) {
      stack.push(i);
      step('if (stack.length', '把边界改到 ' + i, '这一格无法配对，连续的有效段不能跨过去。下次最多从它后一格开始算。', rows(i), { '新边界': i, best }, 'stack.push(i) //');
      continue;
    }
    const stop = stack[stack.length - 1], len = i - stop;
    step('const stop', '这一段从下标 ' + (stop + 1) + ' 开始', '从障碍的后一格算到当前格，长度是 ' + i + ' − (' + stop + ') = ' + len + '。前面紧挨着的有效对也算进来了。', rows(i, stop + 1), { i, stop, len }, 'const len');
    if (len > best) { best = len; end = i; }
    step('best = Math', '最长长度是 ' + best, '这一段和历史最长比一次，只保留较大的长度。', rows(i, stop + 1), { len, best });
  }
  step('return best', '返回 ' + best, best ? '图上标出一段最长的连续配对。算的是字符数，每对占两格。' : '没有完整配对的连续段，长度为 0。', rows(end, end - best + 1), { best });
  return String(best);
};

export const candidateWalks: Record<string, Walk> = {
  'lc-239': maximumWalk, 'lc-22': generateWalk, 'lc-32': longestWalk,
};
