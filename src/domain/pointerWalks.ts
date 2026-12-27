import type { Walk } from './algorithmTrace';
import { numbers } from './demoInputs';
import type { DiagramRow } from './model';

// 判环和找入口的第一阶段相同，第二阶段才让头指针与相遇点同速前进。
const cycleWalk = (findEntry: boolean): Walk => ([a, b], step) => {
  const xs = numbers(a), pos = Number(b);
  // 用下标表示节点身份。-1 是空指针，仅构造连线时需要知道 pos。
  const next = (i: number) => i + 1 === xs.length ? pos : i + 1;
  let slow = xs.length ? 0 : -1, fast = slow;
  const place = (i: number) => i === -1 ? '空' : '下标 ' + i;
  const vars = () => ({ slow: place(slow), fast: place(fast) });
  const rows = (p = slow, q = fast, restart = false): DiagramRow[] => [{
    label: '链表', kind: 'cycle', cells: xs.length ? xs.map(String) : ['∅'],
    marked: pos < 0 ? [] : [pos], focus: xs.flatMap((_, i) => i === p || i === q ? [i] : []),
    tags: xs.length ? xs.map((_, i) => (i === p ? (restart ? 'p' : '慢') : '') + (i === q ? (restart ? 'q' : '快') : '')) : [''],
  }];
  step('let slow', xs.length ? '从同一个头出发' : '链表为空',
    xs.length ? '先别判相遇。两个指针刚出发当然在一起，走过之后再比才有意义。' : '头节点就是空，连第一步都迈不出。', rows(), vars());
  let rounds = 0;
  while (fast !== -1 && next(fast) !== -1) {
    rounds++;
    step('while (fast', '先看快指针能否走两步', '脚下和下一格都有节点，才能连续读两次 next。第二步允许落到空位。', rows(), vars());
    slow = next(slow);
    step('slow = slow', '慢指针走一步', '沿箭头前进。等快指针也走完这一轮，再比较位置。', rows(), vars());
    const via = next(fast);
    fast = next(via);
    step('fast = fast', '快指针走两步', '先到' + place(via) + '，再到' + place(fast) + '。经过某格和停在某格要分清。', rows(), vars());
    if (slow === fast) {
      if (findEntry) {
        step('if (slow', '追上了，还要找入口',
          '慢走了 ' + rounds + ' 步，快走了 ' + 2 * rounds + ' 步。站在同一个节点，快多走的 ' + rounds + ' 步正好是环长的整数倍。', rows(), vars());
        let p = 0, q = slow;
        const pointers = () => ({ p: place(p), q: place(q) });
        step('let p = head', 'p 从头走，q 留在相遇点',
          'q 领先的步数是环长的整数倍。等 p 到达入口，q 恰好也在入口。', rows(p, q, true), pointers());
        while (p !== q) {
          p = next(p);
          q = next(q);
          step('while (p !==', '两个指针各走一步',
            p === q ? '现在两人到了同一格。p 刚进入环，q 也恰好在这里。' : 'p 还在环外，q 在环内。两人保持相同速度，继续往前。', rows(p, q, true), pointers(), 'q = q.next');
        }
        step('return p', '入口在下标 ' + p, p === 0 ? '刚把 p 放到头节点就和 q 重合了。头节点本身就是入口。'
          : '第一次同速会合的位置就是入口。函数返回这个节点对象，图上用下标区分同值节点。', rows(p, q, true), { '入口下标': p, '节点值': xs[p] });
        return String(p);
      }
      step('if (slow', '追上了，返回 true', '走完一轮又站在同一个节点。快指针能绕回来追上慢指针，说明有环。', rows(), vars());
      return 'true';
    }
    step('if (slow', '两个位置还没重合', fast !== -1 && xs[slow] === xs[fast]
      ? '虽然节点的值一样，下标却不同。比较对象可以避开这个陷阱。' : '只在同一轮结束时检查是否站在同一个节点。这一轮没有相遇。', rows(), vars());
  }
  step('while (fast', '不能再走两步', fast === -1 ? '快指针已经是空，不能再读 next。' : '下一格为空，再往前走会读到空指针的 next。', rows(), vars());
  const result = findEntry ? 'null' : 'false';
  step('return ' + result, '走到了尽头，返回 ' + result, '沿着 next 能走到空，就不可能一直绕圈。', rows(), vars());
  return result;
};

const joinWalk: Walk = (inputs, step) => {
  // 两条路径复用尾段的对象。即使两个独立节点的值相等，也不会被当成交点。
  const groups = inputs.map((s, k) => numbers(s).map((val, i) => ({ val, id: ['A','B','共'][k] + i })));
  const [a, b, tail] = groups;
  const pathA = [...a, ...tail], pathB = [...b, ...tail];
  type Node = typeof pathA[number] | null;
  const next = new Map<Node, Node>();
  for (const path of [pathA, pathB]) path.forEach((node, i) => next.set(node, path[i + 1] ?? null));
  let p: Node = pathA[0], q: Node = pathB[0];
  const vars = () => ({ p: p?.id ?? '空', q: q?.id ?? '空' });
  const rows = (): DiagramRow[] => groups.map((group, k) => ({
    label: ['A', 'B', '共用'][k], kind: 'join', cells: group.length ? group.map(n => String(n.val)) : ['·'],
    focus: group.flatMap((v, i) => v === p || v === q ? [i] : []),
    tags: group.length ? group.map(v => (v === p ? 'p' : '') + (v === q ? 'q' : '')) : [''],
  }));
  step('let p', '从各自的第一格出发', 'A0、B0 是各自独有部分的第一格，共0 是共用部分的第一格。两条路合在一起后只画一份。', rows(), vars());
  while (p !== q) {
    step('while (p', '还在不同的位置', p && q && p.val === q.val
      ? '两个节点都写着 ' + p.val + '，但图里是分开的两格。判断交点要比较对象。'
      : '两个指针还没站在同一格，也没有同时到达空位。再各走一步。', rows(), vars());
    const fromA: Node = p, fromB: Node = q;
    p = p ? next.get(p)! : pathB[0];
    q = q ? next.get(q)! : pathA[0];
    step('p = p ?', !fromA ? 'p 换到 B 的开头' : !fromB ? 'q 换到 A 的开头' : '两个指针各走一步',
      !fromA || !fromB ? '走到空位，下一轮才换到另一条路。两人都走过长路和短路，长度差就被抵消。'
        : !p || !q ? '走完最后一个节点，先停在空位。这样两条链不相交时，也有机会同时到空。'
          : '每人沿自己的箭头走，等两人都移动完再比较。谁先到尾部，谁就先换路。', rows(), vars(), 'q = q ?');
  }
  step('return p', p ? '在节点 ' + p.val + ' 会合' : '两人同时到达空位',
    p ? '第一次指向同一个对象。从这里往后的每个节点都共用，代码返回这个节点本身。' : '两条链没有共用节点。两个指针都为空，直接返回 null。', rows(), vars());
  return p ? String(p.val) : 'null';
};

// 第 0 格代表临时头。指针的位置随截取后的链表重新标注。
function chain(xs: number[], tags: Record<number, string>, marked: number[] = []): DiagramRow[] {
  const cells = ['虚', ...xs.map(String)];
  return [{ label: '链表', linked: true, cells, marked, tags: cells.map((_, i) => tags[i] || ''),
    focus: cells.flatMap((_, i) => tags[i] ? [i] : []) }];
}

const removeWalk: Walk = ([a, b], step) => {
  const xs = numbers(a), n = Number(b);
  let slow = 0, fast = 1;
  const rows = () => chain(xs, { [slow]: '慢', [fast]: '快' });
  const vars = () => ({ slow: slow || '虚', fast: fast > xs.length ? '空' : fast, n });
  step('const dummy', '头前加一格虚拟节点', '慢指针站在虚拟头，快指针站在第 1 个节点。变量显示位置，从 1 开始。', rows(), vars(), 'let slow');
  for (let i = 0; i < n; i++) {
    fast++;
    step('for (let i', '快指针先走 ' + (i + 1) + ' / ' + n + ' 步',
      '慢指针不动。现在两者之间隔着 ' + (fast - slow - 1) + ' 个节点，目标是隔开 ' + n + ' 个。', rows(), vars(), 'fast = fast.next //');
  }
  while (fast <= xs.length) {
    slow++;
    fast++;
    step('while (fast)', '一起向右移动一格', '快慢指针各走一步，中间仍然隔着 ' + n + ' 个节点。', rows(), vars(), 'fast = fast.next');
  }
  step('while (fast)', '快指针到空，停下', '慢指针后面正好剩 ' + n + ' 个节点。紧挨着它的 ' + xs[slow] + ' 就是要删除的那个。', chain(xs, { [slow]: '慢', [slow + 1]: '删' }), vars());
  const removed = xs.splice(slow, 1)[0];
  step('slow.next =', '跨过节点 ' + removed, '让慢指针直接接到目标的下一站。目标在末尾时，下一站就是空。', chain(xs, { [slow]: '慢' }), { '新后继': xs[slow] ?? '空' });
  step('return dummy', '从虚拟头后面取结果', '真正的头可能已经变了。虚拟头一直留在最前面，取它的 next 就不会漏掉删头的情况。', chain(xs, {}, [0]), { '结果': xs.join('→') || '空' });
  return xs.join(',');
};

const distinctWalk: Walk = ([a], step) => {
  const xs = numbers(a);
  let pre = 0;
  const rows = (marked: number[] = []) => chain(xs, { [pre]: '前' }, marked);
  const vars = () => ({ pre: pre ? xs[pre - 1] : '虚', '下一格': xs[pre] ?? '空' });
  step('const dummy', '前驱从虚拟头出发', '前驱 pre 紧挨着待检查部分。虚拟头能让第一组也像中间的组一样删除。', rows(), vars(), 'let pre');
  while (pre + 1 < xs.length) {
    const bad = xs[pre];
    const same = bad === xs[pre + 1];
    step('while (pre.next && pre.next.next)', same ? '紧挨着的两个值一样' : '下一格可以留下',
      same ? '链表已排序，这两个数属于同一组。要连同第一个一起删。'
        : '后一个值已经变了。由于排过序，这个值以后也不会再出现。', rows([pre + 1, pre + 2]), vars(), 'if (pre.next.val');
    if (same) {
      step('const bad', '记住要删的值 ' + bad, '一旦改了 next，原来的第一格就找不到了。提前记下它，才能把整组删干净。', rows([pre + 1, pre + 2]), { ...vars(), bad });
      while (xs[pre] === bad) {
        xs.splice(pre, 1);
        step('while (pre.next && pre.next.val', '跳过一个 ' + bad, xs[pre] === bad
          ? '新接上的还是 ' + bad + '，前驱保持原位，继续跳。' : '这组已删完。前驱先别动，新接上的值也可能重复。', rows(), { ...vars(), bad }, 'pre.next = pre.next.next');
      }
    } else {
      pre++;
      step('pre = pre.next', '保留 ' + bad + '，前驱前进', '确认这个值只出现一次，才把已保留部分向右扩一格。', rows(), vars());
    }
  }
  step('return dummy', '返回剩下的链表', xs.length === pre ? '待检查部分已经空了。从虚拟头的下一格开始取。' : '只剩一格待检查，没有同组邻居，可以直接保留。', rows(), { '结果': xs.join('→') || '空' });
  return xs.join(',');
};

export const pointerWalks: Record<string, Walk> = {
  'lc-141': cycleWalk(false), 'lc-142': cycleWalk(true), 'lc-160': joinWalk, 'lc-19': removeWalk, 'lc-82': distinctWalk,
};
