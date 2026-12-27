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

export const traversalWalks: Record<string, Walk> = {
  'lc-103': zigzagWalk, 'lc-236': ancestorWalk, 'lc-54': spiralWalk,
};
