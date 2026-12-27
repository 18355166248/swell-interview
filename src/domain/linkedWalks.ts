import type { Walk } from './algorithmTrace';
import { chainGroups, numbers } from './demoInputs';
import type { DiagramRow } from './model';

// 每帧只展示当前顺序的副本。指针按位置着色，不能用值定位重复节点。
function chain(label: string, xs: number[], active: number[] = [], marked: number[] = [], tags?: string[]): DiagramRow {
  const present = (i: number) => i >= 0 && i < xs.length;
  return { label, cells: xs.length ? xs.map(String) : ['∅'], linked: true,
    focus: active.filter(present), marked: marked.filter(present), tags };
}

const betweenWalk: Walk = ([a, l, r], step) => {
  const xs = numbers(a), left = Number(l), right = Number(r);
  const start = left - 1;
  const positions = xs.map((_, i) => i + 1).map(String);
  let pre = -1;
  const prefix = () => pre < 0 ? 'dummy' : xs[pre];
  const range = () => xs.map((_, i) => i).slice(start, right);
  step('const dummy', '在头前面留一个位置',
    '下方数字是从 1 开始的位置。dummy 在第一格之前，哪怕要反转的是开头，左边也有前驱。', [chain('原链', xs, [], range(), positions)], { left, right, pre: prefix() }, 'let pre');
  for (let i = 1; i < left; i++) {
    pre++;
    step('pre = pre.next', '前驱走到第 ' + i + ' 格', i === start ? '已经站到区间前一格。此后 pre 固定，每次都把新节点插到它后面。'
      : '要停在第 ' + start + ' 格，继续向右。区间左边的这些节点都不用反转。', [chain('原链', xs, [pre], range(), positions)], { i, pre: prefix() });
  }
  const tail = xs[start];
  step('const tail', '记住原段头 ' + tail,
    left === right ? '区间里只有一个节点，方向不会变，移动次数为 0。' : '它后面的节点会依次搬到它前面。它自己不换，最后就成了反转段的尾巴。',
    [chain('原链', xs, [start], range())], { pre: prefix(), tail, '移动次数': right - left });
  for (let i = left; i < right; i++) {
    // 每搬一格到前面，tail 在图里的下标就右移一格。
    const move = xs[i];
    const vars = { pre: prefix(), tail, move };
    step('const move', '取段尾右边的 ' + move, '先把要搬的节点存进 move。下一行会让段尾绕过它，得靠这个变量把它找回来。',
      [chain('原链', xs, [i], [i - 1])], vars);
    xs.splice(i, 1);
    step('tail.next = move.next', '先保住后面的链', '让 ' + tail + ' 接到 ' + (xs[i] ?? '空') + '。先绕开 ' + move + '，它再指回段头时就不会形成环。',
      [chain('主链', xs, [i - 1], [i]), chain('拿出', [move], [0])], { ...vars, '后继': xs[i] ?? '空' });
    step('move.next = pre.next', '让 ' + move + ' 指向旧段头 ' + xs[start],
      '这时 pre 还记着旧段头。先把它接在 move 后面，等连好再改入口。下排从 move 出发看新段。', [
        chain('主链', xs, [start], [pre]), chain('新段', [move, ...xs.slice(start, i)], [0], [1]),
      ], vars);
    xs.splice(start, 0, move);
    step('pre.next = move', '入口换成 ' + move, '现在从前驱能走进新段。原段头 ' + tail + ' 仍是段尾，下一次继续看它的右边。',
      [chain('主链', xs, [start], range())], { ...vars, '还需移动': right - i - 1 });
  }
  step('return dummy.next', '从新头读出整条链', '区间外的节点顺序不变。用 dummy.next 取真实头，才能兼顾第一格参与反转的情况。', [chain('结果', xs, [], range())], { head: xs[0] });
  return xs.join(',');
};

const mergeManyWalk: Walk = ([a], step) => {
  const groups = chainGroups(a);
  const k = groups.length;
  function round(gap: number, highlight = -1): DiagramRow[] {
    const rows: DiagramRow[] = [];
    for (let i = 0; i < k; i += gap) {
      rows.push(chain('槽' + i, groups[i], i === highlight ? [0] : []));
    }
    return rows.length ? rows : [chain('输入', [])];
  }
  step('const k', '共有 ' + k + ' 条链', k < 2 ? '不足两条时没有要比较的对象。若连第一条都没有，就返回空。'
    : '每个槽存一条链的头。先配相邻的两条，合并后只从每组最左的槽读新头。', round(1), { k });
  for (let gap = 1; gap < k; gap *= 2) {
    step('for (let gap', '这一轮相隔 ' + gap + ' 个槽配对',
      gap === 1 ? '先合 0 和 1，再合 2 和 3。只有当右边那条存在时才配对。' : '上一轮合好的头都留在组首。把间隔翻倍，跳过已经并入左边的旧头。', round(gap), { k, gap });
    for (let i = 0; i + gap < k; i += 2 * gap) {
      const x = [...groups[i]], y = [...groups[i + gap]], out: number[] = [];
      const vars = () => ({ gap, i, a: x[0] ?? '空', b: y[0] ?? '空' });
      function rows(side?: 'a' | 'b'): DiagramRow[] {
        return [chain('a', x, side === 'a' ? [0] : [], [0]), chain('b', y, side === 'b' ? [0] : [], [0]),
          chain('已取', out, [out.length - 1])];
      }
      step('lists[i] = merge', '合并槽 ' + i + ' 和槽 ' + (i + gap), '只看本次选中的两条链。它们各自有序，所以最小的节点一定在两个头里。', rows(), vars());
      step('const dummy', '准备一条空的结果链', 'tail 指向已经确定的最后一格。还没取到节点时，先让它指向临时头。', rows(), { tail: 'dummy' }, 'let tail');
      while (x.length && y.length) {
        const pickA = x[0] <= y[0];
        step('if (a.val', '比较 ' + x[0] + ' 和 ' + y[0], x[0] === y[0] ? '相等时先接 a，b 的同值节点保留，不能一起丢掉。'
          : '链内已经排好，直接取较小的 ' + Math.min(x[0], y[0]) + '。另一边留到下次再比。', rows(pickA ? 'a' : 'b'), vars());
        out.push((pickA ? x : y).shift()!);
        step(pickA ? 'tail.next = a' : 'tail.next = b', '接上 ' + out[out.length - 1],
          '只让 ' + (pickA ? 'a' : 'b') + ' 走到下一格。下排只画已经选定的前缀。', rows(), vars(), pickA ? 'a = a.next' : 'b = b.next');
        step('tail = tail.next', '尾指针跟上新节点', '下次要接在刚取到的节点后面。尾指针不动会把刚接好的位置覆盖掉。', rows(), { tail: out[out.length - 1] });
      }
      groups[i] = out.concat(x, y);
      step('tail.next = a || b', '接上剩下的整段', x.length || y.length ? '一边已经空了，另一边自己有序，直接把余下的头接到末尾，无需逐个比较。'
        : '两边都是空链。临时头后面仍然是空。', [chain('合并', groups[i], [], groups[i].map((_, j) => j).slice(out.length))], vars());
      step('return dummy.next', '结果放回槽 ' + i, '返回临时头后面的第一格。下一轮只需要这一条合好的链。', [chain('槽' + i, groups[i], [0])], { i, gap });
    }
    if (Math.ceil(k / gap) % 2) {
      const last = Math.floor((k - 1) / gap) * gap;
      step('for (let i', '槽 ' + last + ' 这轮没有搭档', '右边的槽越界了，保留这条链。下一轮间隔翻倍，它就能参与合并。', round(gap * 2, last), { gap, i: last, k });
    }
  }
  const merged = groups[0] ?? [];
  step('return lists[0]', '只剩一组，返回链头', '所有已合并的组都向最左槽集中。若没有任何节点，就返回 null。', [chain('结果', merged, [0])], { head: merged[0] ?? '空' });
  return merged.join(',');
};

const reorderWalk: Walk = ([a], step) => {
  const xs = numbers(a);
  let slow = 0, fast = 0;
  const runners = () => [chain('原链', xs, [slow], [fast], xs.map((_, i) =>
    i === slow && i === fast ? '起点' : i === slow ? '慢' : i === fast ? '快' : ''))];
  step('let slow', '从同一个头出发', '慢指针一次走一格，快指针走两格。快指针走到末尾附近，慢指针就到了中点。', runners(), { slow: xs[slow], fast: xs[fast] });
  while (fast + 2 < xs.length) {
    slow++; fast += 2;
    step('slow = slow.next', '慢走一步，快走两步', '慢指针在第 ' + (slow + 1) + ' 格，快指针在第 ' + (fast + 1) + ' 格。只有快指针还能走满两步才继续。', runners(), { slow: xs[slow], fast: xs[fast] }, 'fast = fast.next');
  }
  const left = xs.slice(0, slow + 1), rest = xs.slice(slow + 1), right: number[] = [];
  step('let curr', '在第 ' + (slow + 1) + ' 格后断开', '先保存后段的入口，再断开两段。前段与后段等长或多一格，最后不用往回找中点。', [chain('前段', left, [slow]), chain('后段', rest, [0])], { slow: xs[slow], curr: rest[0] ?? '空' }, 'slow.next = null');
  step('let right', '从空链开始反转后段', rest.length ? '原来的末尾要排在第二格。每次把一个节点挪到新链的头，最后一格就会来到最前。' : '没有后段，反转与交替插入都会跳过。', [chain('待反', rest), chain('已反', right)], { right: '空' });
  while (rest.length) {
    const curr = rest[0], next = rest[1] ?? '空';
    step('const next', '保存 ' + curr + ' 后面的入口', '下一行要让当前格转头。先记住 next，改完箭头才能找到没处理完的部分。', [chain('待反', rest, [0], [1]), chain('已反', right)], { curr, next });
    right.unshift(rest.shift()!);
    step('curr.next = right', '把 ' + curr + ' 接到反转段头', 'right 接手新头。沿刚保存的 next 继续走，原链越靠后的节点就越早被取到。', [chain('待反', rest, [0]), chain('已反', right, [0])], { right: curr, curr: next }, 'curr = next');
  }
  const out: number[] = [];
  step('let left', '现在交替取两段的头', '从前段开始，依次接入后段的头。原来的最后一格已经在后段最前面。', [chain('前段', left, [0]), chain('后段', right, [0])], { left: left[0], right: right[0] ?? '空' });
  while (right.length) {
    const a = left[1] ?? '空', b = right[1] ?? '空';
    step('const a =', '先记住两边的下一格', '改动两个头的 next 之前，分别用 a 和 b 保存剩余两段的入口。', [chain('前段', left, [0], [1]), chain('后段', right, [0], [1])], { left: left[0], right: right[0], a, b }, 'const b =');
    out.push(left.shift()!, right.shift()!);
    step('left.next = right', '把 ' + out[out.length - 1] + ' 插到 ' + out[out.length - 2] + ' 后',
      '先让左头接右头，再让右头接回 a。从原头看，下方主链已经连好，后段从 b 继续。', [chain('主链', out.concat(left), [out.length - 1], [out.length - 2]), chain('后段', right)], { a, b }, 'right.next = a');
    step('left = a', '一起移到下一个入口', right.length ? '沿保存好的 a、b 前进，继续插入。跟着已经改变的 next 走会走回刚接好的节点。' : '后段已用完。左边如果多一格，它已经接在末尾，保留即可。', [chain('主链', out.concat(left), [out.length]), chain('后段', right, [0])], { left: a, right: b }, 'right = b');
  }
  const result = out.concat(left);
  step('while (right)', '后段已空，重排完成', '循环结束。原来的头没有换，从它沿 next 读出结果即可。函数不需要返回新头。', [chain('结果', result)], { right: '空' });
  return result.join(',');
};

const sortWalk: Walk = ([a], step) => {
  // 数组切片只用于冻结当前帧，实际展示的 JS 通过断开、重接 next 复用节点。
  function sort(xs: number[], depth: number): number[] {
    if (xs.length < 2) {
      step('if (!head', xs.length ? '只剩 ' + xs[0] + '，直接交回' : '空链直接返回',
        '没有第二个节点，已经不可能有逆序。递归在这里停下。', [chain('当前', xs)], { '层数': depth });
      return xs;
    }
    let slow = 0, fast = 1;
    const mid = () => [chain('当前', xs, [slow, fast], [], xs.map((_, i) => i === slow ? '慢' : i === fast ? '快' : ''))];
    step('let slow', '给这 ' + xs.length + ' 个节点找中点',
      '慢指针从头出发，快指针领先一格。哪怕只剩两个节点，慢指针也会停在左边。', mid(), { '层数': depth });
    while (fast + 1 < xs.length) {
      slow++;
      fast += 2;
      step('while (fast', '慢走一步，快走两步',
        '快指针先探到末尾。它不能再走两步时，慢指针所在的节点就是左半段的尾巴。', mid(), { slow: xs[slow], fast: xs[fast] ?? '空' }, 'fast = fast.next.next');
    }
    const left = xs.slice(0, slow + 1), right = xs.slice(slow + 1);
    step('const right', '先记住右半段的头 ' + right[0],
      '如果先断开，沿着原来的头就找不到后半段了。先保存慢指针的下一站。', [chain('当前', xs, [slow + 1], [slow])], { right: right[0] });
    step('slow.next = null', '断开成两段', '现在两段都比原来短。每段各自排好序后，就能只比较两边的头。', [chain('左', left), chain('右', right)], { '左长': left.length, '右长': right.length });
    step('let a = sortList', '先排左边', '右边先放好。等左边递归结束，拿到排好序的新头。', [chain('左', left, [0]), chain('右', right)], { '层数': depth });
    const first = sort(left, depth + 1);
    step('let b = sortList', '左边排好，再排右边', '左半段已经从小到大排好，右半段用同样的办法处理。', [chain('左', first), chain('右', right, [0])], { a: first[0] });
    const second = sort(right, depth + 1);
    const out: number[] = [];
    let i = 0, j = 0;
    const parts = () => [chain('左', first.slice(i), [0]), chain('右', second.slice(j), [0]), chain('接好', out, [], [out.length - 1])];
    const vars = () => ({ a: first[i] ?? '空', b: second[j] ?? '空', tail: out[out.length - 1] ?? '虚' });
    step('const dummy', '准备合并两段有序链', '用一个虚拟头接住第一个节点。浅色格标出已接好的末尾 tail。', parts(), vars(), 'let tail');
    while (i < first.length && j < second.length) {
      const takeLeft = first[i] <= second[j];
      step('while (a && b)', '比较 ' + first[i] + ' 和 ' + second[j],
        first[i] === second[j] ? '值一样，先拿左边的，保证原来排在前面的节点仍然在前。'
          : '两段都已排好，剩下最小的节点一定在其中一个头上。', parts(), vars(), 'if (a.val');
      const value = takeLeft ? first[i++] : second[j++];
      out.push(value);
      step(takeLeft ? 'tail.next = a' : 'tail.next = b', '接上' + (takeLeft ? '左' : '右') + '边的 ' + value,
        '只推进被取走的那一边，另一条链的头还要参加下次比较。', parts(), { a: first[i] ?? '空', b: second[j] ?? '空', '刚接上': value }, takeLeft ? 'a = a.next' : 'b = b.next');
      step('tail = tail.next', '尾指针跟到 ' + value, '下一次要接在它后面。尾指针不前进，刚连好的节点就会被覆盖。', parts(), vars());
    }
    out.push(...first.slice(i), ...second.slice(j));
    step('tail.next = a || b', '剩下的整段接上', '一边已经空了。另一边有序，直接连到末尾，不用再挨个比较。', [chain('接好', out, [], [out.length - 1])], { '结果': out.join('→') });
    step('return dummy.next', depth ? '把排好的一段交回上层' : '整条链已经排好', '取虚拟头的下一站，这才是本段排序后的第一个真实节点。', [chain('结果', out, [0])], { '新头': out[0], '层数': depth });
    return out;
  }
  const xs = numbers(a);
  step('function sortList', '从整条链开始', '先拆小，再把排好序的两段拼回来。图中层数从 0 开始，表示当前拆了几次。', [chain('原链', xs)], { '节点数': xs.length });
  return sort(xs, 0).join(',');
};

export const linkedWalks: Record<string, Walk> = {
  'lc-148': sortWalk,
  'lc-92': betweenWalk, 'lc-23': mergeManyWalk, 'lc-143': reorderWalk,
};
