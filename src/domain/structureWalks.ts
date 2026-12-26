import type { Walk } from './algorithmTrace';
import type { DiagramRow } from './model';
import { numbers, treeSlots } from './demoInputs';

const cacheWalk: Walk = ([limit, sequence], step) => {
  const capacity = Number(limit);
  const order: string[] = [];
  const map = new Map<string, string>();
  const reads: number[] = [];
  function rows(node?: string): DiagramRow[] {
    const focus = order.flatMap((v, k) => v === node ? [k] : []);
    return [
      { label: '键', cells: order.length ? [...order] : ['∅'], focus, linked: true,
        tags: order.length ? order.map((_, k) => k === 0 ? '最新' : k === order.length - 1 ? '最旧' : '') : [''] },
      { label: '值', cells: order.length ? order.map(v => map.get(v)!) : ['·'], focus },
    ];
  }
  step('this.capacity', '腾出 ' + capacity + ' 个位置', '上排是键，下排是对应的值。只画出真实节点，最新用的在左边。Map 负责按键找到它。', rows(), { capacity });
  step('this.head =', '先把两个端点连起来', 'head 和 tail 不占容量。以后插在 head 后面就是最新，tail 前面就是最旧。图中省略这两个端点。', rows(), { capacity }, 'this.head.next = this.tail');
  for (const op of sequence.trim().split(/\s+/)) {
    const [key, value] = op.split('=');
    const read = value === undefined;
    const entry = read ? map.get(key) : value;
    const exists = map.has(key);
    const vars = () => ({ key, '已用': order.length + '/' + capacity });
    step(read ? 'const node = this.map' : 'const old =', read ? '读取键 ' + key : '写入 ' + key + ' = ' + value,
      exists ? 'Map 找到了键 ' + key + '。' + (read ? '读到也算一次使用，要更新它的位置。' : '这是更新，不应该挤掉其他键。')
        : read ? 'Map 中没有这个键，本次读取失败。' : '这是新键，需要检查有没有空位。', rows(key), vars());
    if (entry === undefined) {
      reads.push(-1);
      step('if (!node)', '没有命中，返回 -1', '没读到任何内容，使用顺序也不改变。', rows(), vars());
      continue;
    }
    if (exists || order.length === capacity) {
      const victim = exists ? key : order[order.length - 1];
      step(exists ? (read ? 'this.remove(node)' : 'this.remove(old)') : 'const last =',
        exists ? '先取出键 ' + key : '缓存满了，淘汰 ' + victim,
        exists ? '如果直接插到最前面，旧位置就会多出一份。先从链上取下原节点。' : '最右边的键 ' + victim + ' 最久没有使用。tail.prev 能直接找到它。', rows(victim), { ...vars(), '取出': victim }, exists ? undefined : 'this.remove(last)');
      order.splice(order.indexOf(victim), 1);
      step('node.prev.next =', '把两边的邻居接上', '前一个节点跳过 ' + victim + ' 指向后一个，后一个也要反过来指向前一个。这里只改链，Map 暂时还留着记录。', rows(), { '取下': victim, '链上': order.length }, 'node.next.prev =');
      if (!exists) {
        map.delete(victim);
        step('this.map.delete', '从 Map 删除键 ' + victim, '两边要同步。只改链表，下次 get 还是会找到本该被淘汰的键。', rows(), vars());
      }
    }
    if (!read) {
      map.set(key, entry);
      step('const fresh', 'Map 记下新值 ' + entry, '用新节点记录这次写入。相同的键会覆盖旧记录，接下来只需插到最左边。', rows(), { key, value: entry }, 'this.front(fresh)');
    } else {
      step('this.front(node)', '把读过的节点放回最前面', '值没有变，但刚读过的键不能再被当成最久没用的键。', rows(), { key });
    }
    step('const first', '记住原来的第一位', '先记住 head 后面的节点，让 ' + key + ' 的前后分别指向 head 和它。原来为空时，后面就是 tail。', rows(), { key, first: order[0] ?? 'tail' }, 'node.next = first');
    order.unshift(key);
    step('first.prev =', '键 ' + key + ' 现在最新', '让原第一位和 head 都指向新插入的节点。以后再用这个键，仍能从 Map 直接找到。', rows(key), vars(), 'this.head.next = node');
    if (read) {
      reads.push(Number(entry));
      step('return node.value', '命中，返回 ' + entry, '读取的是键对应的值。下一次需要淘汰时，从右边找最旧的键。', rows(key), vars());
    }
  }
  return JSON.stringify(reads);
};

function chain(label: string, values: number[], focus: number[] = []): DiagramRow {
  return { label, cells: values.length ? values.map(String) : ['∅'], focus, linked: true };
}

const mergeLists: Walk = ([one, two], step) => {
  const a = numbers(one), b = numbers(two), out: number[] = [];
  const rows = () => [chain('已选', out), chain('A', a, a.length ? [0] : []), chain('B', b, b.length ? [0] : [])];
  const vars = () => ({ a: a[0] ?? '∅', b: b[0] ?? '∅', tail: out.at(-1) ?? '头' });
  step('const dummy', '先放一个临时头', '还没有选出第一个节点。让 tail 先指临时头，第一轮也能直接写 tail.next。每排只画这一段的节点。', rows(), vars(), 'let tail');
  while (a.length && b.length) {
    const takeA = a[0] <= b[0];
    const chosen = takeA ? 'A' : 'B';
    const value = takeA ? a[0] : b[0];
    step('if (a.val', '这轮先接 ' + chosen + ' 的 ' + value, a[0] === b[0] ? '两个值相同，代码用 ≤，先接 A。B 的同值节点还要保留。'
      : '两条链各自排好了。两个头里较小的 ' + value + ' 一定也是所有剩余节点里最小的。', rows(), vars());
    const old = out.at(-1) ?? '头';
    if (takeA) a.shift();
    else b.shift();
    out.push(value);
    step(takeA ? 'tail.next = a' : 'tail.next = b', '接上 ' + value + '，只移动 ' + chosen,
      '刚才只用了 ' + chosen + ' 的队头。另一条链不动，下一轮还要拿它的头来比较。', rows(), { ...vars(), tail: old }, takeA ? 'a = a.next' : 'b = b.next');
    step('tail = tail.next', '尾指针跟到 ' + value, '下一个节点要接在这里。若 tail 不前进，下一轮会把刚才的连接覆盖掉。', rows(), vars());
  }
  const tail = out.at(-1) ?? '头';
  const rest = [...a, ...b];
  out.push(...rest);
  step('tail.next = a || b', rest.length ? '整段接上剩余节点' : '两条链都已用完',
    rest.length ? '一队已经空了，剩下的 ' + rest.join(' → ') + ' 本来就有序。只改一个 next，就能接好整段。' : '两条链都为空，接上 null 即可。',
    [chain('结果', out, rest.map((_, i) => i + out.length - rest.length))], { tail, '剩余': rest.length });
  step('return dummy.next', out.length ? '从 ' + out[0] + ' 开始返回' : '返回空链', '临时头只是为了方便接线。跳过它，才能拿到真正的结果。', [chain('结果', out)], { '节点数': out.length });
  return out.join(',');
};

const groups: Walk = ([text, count], step) => {
  const list = numbers(text), k = Number(count);
  const result: number[] = [];
  const vars = () => ({ before: result.at(-1) ?? '头', k });
  step('const dummy', '让 before 站在组前面', '第一组翻好以后头会变。临时节点 dummy 负责接住新头，后续组就由上一组的尾来接。', [chain('原链', list)], vars(), 'let before');
  while (result.length < list.length) {
    const rest = list.slice(result.length);
    const whole = [chain('已接', result), chain('待查', rest, rest.slice(0, k).map((_, i) => i))];
    step('end = end.next', '先向后数 ' + k + ' 个', '从 before 往后最多走 ' + k + ' 次。' + (rest.length < k ? '只找到 ' + rest.length + ' 个就到头了。' : '数够了，组尾是 ' + rest[k - 1] + '。现在才能动箭头。'),
      whole, { ...vars(), end: rest[k - 1] ?? '∅' });
    if (rest.length < k) {
      step('if (!end)', '不足一组，原样保留', '这段没有动过，和前面的连接也还在，直接返回整条链。', [chain('结果', [...result, ...rest])], { k, '余下': rest.length });
      return [...result, ...rest].join(',');
    }
    const pending = rest.slice(0, k);
    const reversed: number[] = [];
    const stop = rest[k] ?? '∅', tail = pending[0];
    // 只画当前组的两条路径。两行末端的 stop 表示同一个组外节点。
    const paths = () => [
      { label: '已翻', linked: true, cells: [...reversed, stop].map(String), focus: [0] },
      { label: '待翻', linked: true, cells: [...pending, stop].map(String), focus: [0] },
    ];
    const refs = () => ({ prev: reversed[0] ?? stop, curr: pending[0] ?? stop, stop });
    step('const stop', '组外的第一站是 ' + stop, '只看当前这组。两行末尾的 ' + stop + ' 是同一处。让 prev 从这里开始，原组头 ' + tail + ' 翻过去后就能接回后面。', paths(), refs(), 'let prev');
    while (pending.length) {
      const curr = pending[0], next = pending[1] ?? stop, prev = reversed[0] ?? stop;
      step('const next', '先保存下一站 ' + next, 'curr.next 马上会被改写。先存好原来的路，才不会丢掉后面还没翻的节点。', paths(), { ...refs(), next });
      reversed.unshift(pending.shift()!);
      step('curr.next =', '改成 ' + curr + ' → ' + prev, '把当前节点放到已翻部分的最前面。图中待翻部分从保存的 next 开始，两个指针还没移动。', paths(), { prev, curr, next });
      step('prev = curr', '两根指针向前交接', 'prev 指向刚翻好的新头，curr 沿保存的 next 继续走。' + (!pending.length ? '已经到 stop，这一组结束。' : '还没到 stop，继续翻。'), paths(), refs(), 'curr = next');
    }
    const before = result.at(-1) ?? '头';
    result.push(...reversed);
    step('before.next =', '把前一段接到 ' + reversed[0], 'before 仍站在组前。让它接住刚翻好的头，后面的部分也通过旧组头连着。', [chain('整链', [...result, ...rest.slice(k)], [result.length - k])], { before, prev: reversed[0] });
    step('before = tail', '旧头 ' + tail + ' 变成组尾', '下一组从它后面开始。把 before 放到这里，就能重复刚才的操作。', [chain('整链', [...result, ...rest.slice(k)], [result.length - 1])], vars());
  }
  step('return dummy.next', '全部翻完，返回新头', '每组翻好以后都已接回原链。跳过临时节点就能拿到真正的新头。', [chain('结果', result)], { k });
  return result.join(',');
};

const islands: Walk = ([text], step) => {
  const grid = text.split('/').map(s => [...s]);
  const m = grid.length, n = grid[0].length;
  const stack: [number, number][] = [];
  let count = 0;
  const vars = () => ({ count, '待走': stack.length });
  function rows(r = -1, c = -1): DiagramRow[] {
    return grid.map((row, i) => ({
      kind: 'land', label: String(i), cells: [...row], focus: i === r ? [c] : [],
      marked: row.flatMap((v, j) => v === '✓' ? [j] : []),
    }));
  }
  step('const dirs', '只沿上下左右走', '1 是陆地，0 是水。走过的 1 在代码里改成 0，图里用 ✓ 标出来。行和列都从 0 开始。', rows(), vars(), 'let count');
  for (let r = 0; r < m; r++) {
    for (let c = 0; c < n; c++) {
      if (grid[r][c] !== '1') continue;
      step('if (grid[r][c]', '发现还没走过的陆地', '按行扫描，跳过水和 ✓。之前的岛都走完了，这格还是 1，说明遇到了新岛。', rows(r, c), { r, c, count });
      grid[r][c] = '✓';
      count++;
      stack.push([r, c]);
      step('count++', '数到第 ' + count + ' 座岛', '只在起点加一次。先做标记，再把这个坐标放进栈，接着找和它相连的陆地。', rows(r, c), vars(), 'const stack');
      while (stack.length) {
        const [x, y] = stack.pop()!;
        step('const [x, y]', '从 (' + x + ', ' + y + ') 看四周', '先弹出这格，再看下、上、右、左。越界、水和已经标过的格子都跳过，斜角不算。', rows(x, y), { x, y, ...vars() });
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const i = x + dx, j = y + dy;
          if (grid[i]?.[j] !== '1') continue;
          step('const i =', '找到相邻陆地 (' + i + ', ' + j + ')', '从刚才那格只走一步就能到这里，属于同一座岛，不再加 1。', rows(i, j), { x, y, i, j }, 'if (grid[i][j]');
          grid[i][j] = '✓';
          stack.push([i, j]);
          step('grid[i][j] =', '先标记，再放进栈', '如果另一条路也通到这里，它看到的已经是 0，就不会重复放入。栈中还剩 ' + stack.length + ' 格要检查。', rows(i, j), vars(), 'stack.push');
        }
      }
      step('while (stack.length)', '这座岛已经走完', '栈空了，所有连着的陆地都标记过了。回到外层继续按行扫描。', rows(), vars());
    }
  }
  step('return count', '共有 ' + count + ' 座岛', count ? '每次找新起点才加 1。✓ 再多，只要能互相走到就算同一座。' : '地图全是水，计数从来没有增加。', rows(), vars());
  return String(count);
};

const levels: Walk = ([text], step) => {
  const slots = treeSlots(text);
  const exists = (i: number) => slots[i] !== undefined && slots[i] !== '#';
  const cells = slots.map(v => v === '#' ? '·' : String(Number(v)));
  let level = exists(0) ? [0] : [];
  const ans: number[][] = [];
  const rows = (node?: number): DiagramRow[] => [{
    label: '树', kind: 'tree', cells: cells.length ? cells : ['·'], marked: [...level], focus: node === undefined ? [] : [node],
  }];
  if (!level.length) {
    step('function levelOrder', '根节点为空', '连第一层都没有，不需要准备下一层。', rows(), { root: '∅' });
    step('if (!root)', '返回空数组', '没有层就返回 []。写成 [[]] 反而表示有一个空的层。', rows(), { '层数': 0 });
    return '[]';
  }
  step('const ans', '第一层只有根节点', '图中圈出当前层。先把根放进 level，以后每次只处理这一层。', rows(), { level: cells[0] }, 'let level');
  while (level.length) {
    const next: number[] = [], values: number[] = [];
    const vars = () => ({ '当前行': '[' + values.join(',') + ']', next: '[' + next.map(k => cells[k]).join(',') + ']' });
    step('const values', '开始第 ' + (ans.length + 1) + ' 层', 'values 记录这层读到的数，next 专门放下一层的节点。把两批分开就不会串层。', rows(), vars());
    for (const node of level) {
      values.push(Number(cells[node]));
      step('values.push', '读到 ' + cells[node], '只把这个值写到当前行。孩子虽然已经能看见，但要留到下一层读。', rows(node), vars());
      const l = 2 * node + 1, r = l + 1;
      if (exists(l)) next.push(l);
      if (exists(r)) next.push(r);
      step('if (node.left)', exists(l) || exists(r) ? '按先左后右登记孩子' : '这一枝没有孩子',
        exists(l) || exists(r) ? '把存在的孩子接在 next 末尾。当前层还有节点时，先回去读完这一层。' : '两个条件都没命中。空位置不会在答案里多占一格。', rows(node), vars(), 'if (node.right)');
    }
    ans.push(values);
    step('ans.push', '保存整行 [' + values.join(', ') + ']', '当前层已经从左到右读完。这里一次放入一整行，才能保留层和层之间的边界。', rows(), vars());
    level = next;
    step('level = next', level.length ? '轮到下一层' : '没有下一层了', level.length ? '刚才登记的孩子现在成了当前层。按之前登记的顺序读，就是从左到右。' : '没有登记任何孩子，level 为空，循环到此结束。', rows(), { '本层节点数': level.length });
  }
  step('return ans', '共 ' + ans.length + ' 层', '每对内层括号代表树的一层。结果为 ' + JSON.stringify(ans) + '。', rows(), { '层数': ans.length });
  return JSON.stringify(ans);
};

export const structureWalks: Record<string, Walk> = {
  'lc-146': cacheWalk, 'lc-25': groups, 'lc-21': mergeLists, 'lc-200': islands, 'lc-102': levels,
};
