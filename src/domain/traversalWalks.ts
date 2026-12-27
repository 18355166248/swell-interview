import type { Walk } from './algorithmTrace';
import { numbers, treeSlots } from './demoInputs';
import type { DiagramRow } from './model';

// 用槽位区分节点。相同的值仍是两个对象，空槽也不能挪走，否则孩子会连错父亲。
function treeView(input: string) {
  const cells = treeSlots(input).map(s => s === '#' ? '·' : String(Number(s)));
  const children = (i: number) => [2 * i + 1, 2 * i + 2].filter(k => cells[k] && cells[k] !== '·');
  const values = (slots: number[]) => '[' + slots.map(i => cells[i]).join(',') + ']';
  function rows(marked: number[], current?: number): DiagramRow[] {
    return [{ kind: 'tree', label: '树', cells: cells.length ? cells : ['·'],
      marked: [...marked], focus: current === undefined ? [] : [current] }];
  }
  return { cells, children, values, rows };
}

const zigzagWalk: Walk = ([a], step) => {
  const { cells, children, values, rows } = treeView(a);
  const ans: number[][] = [];
  let level = cells.length && cells[0] !== '·' ? [0] : [];
  let forward = true;
  step('const ans', level.length ? '第一层从左往右' : '空树没有第一层',
    level.length ? '根节点先排队。每一层都从左往右取节点，方向只控制把值写到哪一格。' : '根节点不存在，level 为空，跳过整个循环。',
    rows(level), { level: values(level), forward: 'true' }, 'let forward');
  while (level.length) {
    const next: number[] = [], output = level.map(() => '·');
    const direction = forward ? '左到右' : '右到左';
    const vars = () => ({ '写入': direction, values: '[' + output.join(',') + ']', next: values(next) });
    step('const values', '第 ' + (ans.length + 1) + ' 层，预留 ' + level.length + ' 格',
      '圈内这一层有几个节点，就准备几格。输出从' + direction + '，孩子始终按实际位置排队。', rows(level), vars(), 'const next');
    for (let i = 0; i < level.length; i++) {
      const node = level[i], pos = forward ? i : level.length - 1 - i;
      step('const node', '读 ' + cells[node] + '，写到下标 ' + pos,
        forward ? '这层正着写，取第几个就放第几个。下标从 0 开始。'
          : '最右下标是 ' + (level.length - 1) + '，向左退 ' + i + ' 格，得到 ' + pos + '。只改写入位置。', rows(level, node), { i, pos, ...vars() }, 'const pos');
      output[pos] = cells[node];
      step('values[pos]', '填入 ' + cells[node], '看 values 中刚填好的位置。空格留给本层还没处理的节点。', rows(level, node), { pos, ...vars() });
      const kids = children(node);
      next.push(...kids);
      step('if (node.left)', kids.length ? '孩子按原顺序入队' : '没有孩子要排队',
        kids.length ? '把 ' + values(kids) + ' 接在 next 末尾。这样下一层依然从最左边的节点开始取。'
          : '左右孩子都为空。跳过空位，下一层不留多余的格子。', rows(level, node), vars(), 'if (node.right)');
    }
    ans.push(output.map(Number));
    step('ans.push', '收好这一层 ' + JSON.stringify(ans[ans.length - 1]), '本层全部填满，按格子的顺序读出来。收集孩子的顺序没有改变。', rows(level), vars());
    level = next;
    forward = !forward;
    step('level = next', level.length ? '换层，写入方向翻转' : '没有下一层了',
      level.length ? 'next 里的孩子成为新的当前层。只在整层结束时切换方向。' : '所有孩子都处理完了，level 为空，循环到此结束。',
      rows(level), { level: values(level), forward: String(forward) }, 'forward = !forward');
  }
  step('return ans', '返回 ' + ans.length + ' 层结果', '每层内部的写入位置交替变化，层与层仍按从上到下的顺序保存。', rows([]), { ans: JSON.stringify(ans) });
  return JSON.stringify(ans);
};

const ancestorWalk: Walk = ([a, b, c], step) => {
  const { cells, children, values, rows } = treeView(a);
  const target = cells.indexOf(String(Number(b)));
  let q = cells.indexOf(String(Number(c)));
  const parent = new Map<number, number>([[0, -1]]);
  const stack = [0];
  step('const parent', '先补一条回家的路', '原来只能从父节点走到孩子。用表记反方向，根的上面记为空。', rows([target, q], 0), { p: cells[target], q: cells[q], stack: values(stack) }, 'const stack');
  while (stack.length) {
    const node = stack.pop()!;
    const kids = children(node);
    step('const node =', '从栈顶取出 ' + cells[node], kids.length ? '看看它有哪些孩子，把每个孩子的上一站都记成 ' + cells[node] + '。'
      : '它是叶子，两边都为空。没有要登记的孩子，继续取下一个待检查的节点。', rows(kids, node), { stack: values(stack) }, 'if (!child)');
    for (const child of kids) {
      parent.set(child, node);
      stack.push(child);
      step('parent.set', '记住 ' + cells[child] + ' 的父节点是 ' + cells[node],
        '以后查 ' + cells[child] + ' 就能往上一步走到 ' + cells[node] + '。孩子也放进栈，稍后再找它的孩子。',
        rows([node], child), { parent: cells[child] + '→' + cells[node], stack: values(stack) }, 'stack.push');
    }
  }
  const seen = new Set<number>();
  step('const seen', '从 p 自己开始标记', '目标自己也算祖先。先标 p，如果 q 正好在它下面，才能在 p 相遇。', rows([], target), { p: cells[target], q: cells[q] });
  for (let p = target; p !== -1; p = parent.get(p)!) {
    seen.add(p);
    const up = parent.get(p)!;
    step('seen.add', '标记 ' + cells[p], up === -1 ? '根也要标记。再往上是空，第一条路径到此完整。' : '把当前节点留在集合里，再沿父节点表走到 ' + cells[up] + '。',
      rows([...seen], p), { p: cells[p], seen: values([...seen]) }, 'p = parent.get');
  }
  while (!seen.has(q)) {
    const up = parent.get(q)!;
    step('while (!seen', cells[q] + ' 还不在标记里', '从 q 往上的路还没碰到第一条路径。向上走一步到 ' + cells[up] + '，再检查一次。',
      rows([...seen], q), { q: cells[q], seen: values([...seen]) }, 'q = parent.get');
    q = up;
  }
  step('while (!seen', '在 ' + cells[q] + ' 第一次相遇', '当前节点已经有标记，循环条件不成立。再走就会错过离两个目标最近的交点。', rows([...seen], q), { q: cells[q], seen: values([...seen]) });
  step('return q', '返回节点 ' + cells[q], '两条向上的路从这里重合。代码返回节点对象，图中用它的值表示。', rows([...seen], q), { '节点值': cells[q] });
  return cells[q];
};

const spiralWalk: Walk = ([a], step) => {
  const grid = a.split('/').map(numbers);
  const ans: number[] = [];
  let top = 0, bottom = grid.length - 1, left = 0, right = grid[0].length - 1;
  // 格子按坐标标记，同一个数可以在矩阵中出现多次。
  const visited = grid.map(() => [] as number[]);
  function rows(y?: number, x?: number): DiagramRow[] {
    return grid.map((row, i) => ({ label: String(i), kind: 'matrix', cells: row.map(String),
      marked: [...visited[i]], focus: i === y && x !== undefined ? [x] : [] }));
  }
  const bounds = () => ({ top, bottom, left, right });
  function visit(y: number, x: number, stmt: string, side: string) {
    ans.push(grid[y][x]);
    visited[y].push(x);
    step(stmt, side + '，读到 ' + grid[y][x],
      '第 ' + (y + 1) + ' 行第 ' + (x + 1) + ' 列还没走过。把它接到答案末尾，之前走过的格子保留浅色。',
      rows(y, x), { ans: JSON.stringify(ans), '行列下标': y + ',' + x });
  }
  step('const ans', '先圈住整个矩阵', '上下是行号，左右是列号，都从 0 开始。外圈每读完一条边，就把那条边往里收。', rows(), bounds(), 'let left');
  while (top <= bottom && left <= right) {
    step('while (top', '从剩下的左上角出发', '只要上下、左右都没有交错，就还有格子。相等时也要进来，可能只剩最后一格。', rows(), bounds());
    for (let j = left; j <= right; j++) visit(top, j, 'ans.push(matrix[top]', '顶边向右');
    top++;
    step('top++', '上边界下移一行', '右上角已经读过。接下来从它下方开始。没有剩余行时，右边循环会自动跳过。', rows(), bounds());
    for (let i = top; i <= bottom; i++) visit(i, right, 'ans.push(matrix[i][right]', '右边向下');
    right--;
    step('right--', '右边界向左收', '最右列已经处理完。往左读底边时，要跳过已经读过的右下角。', rows(), bounds());
    const empty = top > bottom || left > right;
    step('if (top >', empty ? '剩下的范围已经空了' : '还可以继续读底边',
      empty ? (top > bottom ? '上边界越过下边界，没有行可读。' : '左边界越过右边界，没有列可读。') + '及时停下，避免重复。'
        : '还有行也还有列。下一格从剩余区域的右下角开始。', rows(), bounds());
    if (empty) break;
    for (let j = right; j >= left; j--) visit(bottom, j, 'ans.push(matrix[bottom]', '底边向左');
    bottom--;
    step('bottom--', '下边界上移一行', '左下角属于刚读过的底边。接下来从它上面开始，越过顶边时就跳过这一段。', rows(), bounds());
    for (let i = bottom; i >= top; i--) visit(i, left, 'ans.push(matrix[i][left]', '左边向上');
    left++;
    step('left++', '左边界向右收', '这一圈已经处理完。下一次只看缩小后的长方形，外圈不再参与。', rows(), bounds());
  }
  step('return ans', '顺序读完 ' + ans.length + ' 格', '所有格子都已标记。答案保留的是经过各格的先后顺序。', rows(), { ans: JSON.stringify(ans) });
  return JSON.stringify(ans);
};

const maxPathWalk: Walk = ([a], step) => {
  const { cells, rows } = treeView(a);
  let best = -Infinity, winner: number[] = [];
  const view = (at: number, path: number[]) => [{ ...rows(path, at)[0], path }];
  const status = () => Number.isFinite(best) ? best : '−∞';
  step('let best', '先不选任何一条路', '路径至少包含一个节点。用负无穷作起点，连负数也有机会成为最佳答案。', rows([]), { best: status() });
  step('gain(root)', '从根出发，先问孩子', '每个孩子都要回答同一个问题。从它出发，沿一条路往下走，最多能带回多少？', rows([], 0), { root: cells[0] });
  // 子调用交回单边路径。只有参加全局比较时才把左右两条路接起来。
  function gain(at: number): { sum: number; path: number[] } {
    const value = Number(cells[at]);
    function branch(child: number, leftSide: boolean) {
      const side = leftSide ? '左' : '右';
      const exists = cells[child] && cells[child] !== '·';
      if (exists) {
        step(leftSide ? 'const left' : 'const right', '先走到' + side + '孩子 ' + cells[child],
          '要知道 ' + value + ' 能接上多少，先去算 ' + cells[child] + ' 往下的单边和。算完再回到这里。', view(child, [at, child]), { '等待': value, '当前': cells[child] });
      }
      const candidate = exists ? gain(child) : { sum: 0, path: [] };
      const use = candidate.sum > 0;
      const path = use ? candidate.path : [];
      if (!exists) {
        step('if (!node)', value + ' 的' + side + '边为空', '没有节点就没有可接的路，这一边返回 0。', rows([], at), { '空分支': 0 });
      }
      const sum = use ? candidate.sum : 0;
      step(leftSide ? 'const left' : 'const right', value + ' 的' + side + '边取 ' + sum,
        use ? '这条路能多带回 ' + sum + '，就把它接到 ' + value + ' 上。'
          : exists ? '接上这边只能多出 ' + candidate.sum + '，没有变好。可以舍掉这段，保留当前节点。'
            : '空分支贡献 0，当前节点本身还会单独计算。', view(at, [at, ...path]), { '返回值': candidate.sum, '采用': sum });
      return { sum, path };
    }
    const left = branch(2 * at + 1, true), right = branch(2 * at + 2, false);
    const through = left.sum + value + right.sum;
    const path = [...left.path].reverse().concat(at, right.path);
    step('const through', '在 ' + value + ' 把两边连起来', '这次让 ' + value + ' 当最高点。两边可以一起算，' + left.sum + ' + (' + value + ') + ' + right.sum + ' = ' + through + '。', view(at, path), { through, best: status() });
    const improves = through > best;
    if (improves) { best = through; winner = path; }
    step('best = Math', improves ? '最高分更新到 ' + best : '仍然保留 ' + best,
      improves ? '这条路径比之前的都好，先记下来。以后即使绕过它，也不会丢掉这个答案。' : '这条路没有超过已经记下的分数。保留此前的最佳路径。',
      view(at, path), { through, best });
    const side = left.sum >= right.sum ? left : right;
    const sum = value + side.sum, single = [at, ...side.path];
    step('return node.val', at === 0 ? '根的单边和是 ' + sum : '往上只交 ' + sum,
      at === 0 ? '根上面没有父节点。这个返回值不会覆盖 best，最后要看整条路的最高分。'
        : '还要给父节点留一条边，向下只能选一侧。' + value + ' 加上更好的 ' + side.sum + '，得到 ' + sum + '。', view(at, single), { gain: sum, best });
    return { sum, path: single };
  }
  gain(0);
  step('return best', '最大路径和是 ' + best, '每个节点都试过当最高点。图上留下的是得分最高的那条完整路径。', [{ ...rows(winner)[0], path: winner }], { '路径': winner.map(i => cells[i]).join('→'), best });
  return String(best);
};

const rightViewWalk: Walk = ([a], step) => {
  const { cells, rows, values } = treeView(a);
  const seen: number[] = [];
  const exists = (i: number) => Boolean(cells[i] && cells[i] !== '·');
  const vars = (depth: number) => ({ depth, '已有层数': seen.length, ans: values(seen) });
  step('const ans', '先站在树的右边看', '根的深度是 0。优先去右边，同一深度第一次遇到的节点就是这一层最靠右的。', rows([]), { ans: '[]' });
  function visit(i: number, depth: number) {
    if (!exists(i)) {
      step('if (!node)', '这里是空位', '空位不会挡住任何节点，退回去看看另一边。', rows(seen), vars(depth));
      return;
    }
    const first = depth === seen.length;
    step('if (depth', '走到深度 ' + depth + ' 的 ' + cells[i],
      first ? '答案里已有 ' + seen.length + ' 层，还没有这一层。先走右边保证了它最靠右。'
        : '这一层已经被右边的 ' + cells[seen[depth]] + ' 占了。这里不记录，但更深的孩子仍可能露出来。', rows(seen, i), vars(depth));
    if (first) {
      seen.push(i);
      step('ans.push', '记下 ' + cells[i], '给这一层留一个位置，之后再见到同层节点就不覆盖它。', rows(seen, i), vars(depth));
    }
    for (const right of [true, false]) {
      const child = i * 2 + (right ? 2 : 1);
      const side = right ? '右' : '左';
      step(right ? 'visit(node.right' : 'visit(node.left', cells[i] + ' 的' + side + '边' + (exists(child) ? '是 ' + cells[child] : '为空'),
        exists(child) ? right ? '先去右边，这样更靠右的节点先获得记录机会。' : '右边已经看完，左边可以补上右边没有到达的层。'
          : '没有' + side + '孩子，调用会直接返回。', rows(seen, i), vars(depth));
      if (exists(child)) visit(child, depth + 1);
    }
  }
  step('visit(root', '从深度 0 开始', '每次走向孩子，深度增加一层。回到父节点，就回到原来的深度。', rows([], exists(0) ? 0 : undefined), vars(0));
  visit(0, 0);
  step('return ans', '从上往下读出右视图', '每层只保留最先遇到的一个节点。空树没有任何一层。', rows(seen), { ans: values(seen) });
  return values(seen);
};

export const traversalWalks: Record<string, Walk> = {
  'lc-124': maxPathWalk, 'lc-199': rightViewWalk,
  'lc-103': zigzagWalk, 'lc-236': ancestorWalk, 'lc-54': spiralWalk,
};
