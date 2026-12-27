import type { Walk } from './algorithmTrace';
import { numbers } from './demoInputs';
import type { DiagramRow } from './model';

const medianWalk: Walk = ([first, second], step) => {
  let a = numbers(first), b = numbers(second);
  const total = a.length + b.length, half = Math.ceil(total / 2);
  const plain = (): DiagramRow[] => [a, b].map((xs, k) => ({ label: k ? 'B' : 'A', cells: xs.length ? xs.map(String) : ['∅'] }));
  const swap = a.length > b.length;
  step('if (a.length', swap ? '让更短的 B 排在前面' : '在较短的 A 上找切点',
    '切点表示左边拿几个。只在短排上试，哪怕它一个都不拿，另一排也够补齐。', plain(), { 'A 长': a.length, 'B 长': b.length });
  if (swap) {
    [a, b] = [b, a];
    step('return findMedian', '交换两排的角色', '合在一起的数没有变。接下来上排叫 A，下排叫 B。', plain(), { 'A 长': a.length, 'B 长': b.length });
  }
  let lo = 0, hi = a.length;
  step('const total', '左半边一共要放 ' + half + ' 个', total % 2
    ? '总数为奇数，让正中间的数也站在左边。切好后，左边最大值就是答案。'
    : '总数为偶数，两边各一半。中间两个数会分别站在切线两侧。', plain(), { total, half }, 'const half');
  step('let lo', '切点从 0 到 ' + hi, '可以把 A 全留在右边，也可以全拿到左边。所以范围比数组下标多一个位置。', plain(), { lo, hi });
  const show = (x: number) => Number.isFinite(x) ? x : x < 0 ? '−∞' : '+∞';
  while (lo <= hi) {
    const i = Math.floor((lo + hi) / 2), j = half - i;
    const rows: DiagramRow[] = [
      { kind: 'partition', label: 'A', cells: a.map(String), cut: i },
      { kind: 'partition', label: 'B', cells: b.map(String), cut: j },
    ];
    step('const i =', 'A 拿 ' + i + ' 个，B 拿 ' + j + ' 个', '先对 A 的切点范围取中间值。左边要凑 ' + half + ' 个，B 就得拿 ' + half + ' − ' + i + ' 个。', rows, { lo, hi, i, j }, 'const j =');
    const aL = a[i - 1] ?? -Infinity, aR = a[i] ?? Infinity;
    const bL = b[j - 1] ?? -Infinity, bR = b[j] ?? Infinity;
    step('const aL', '看 A 靠近切线的两个数', '左边最后一个是 aL，右边第一个是 aR。缺左邻居用 −∞，缺右邻居用 +∞，不会挡住另一排。', rows, { aL: show(aL), aR: show(aR) }, 'const aR');
    const vars = { aL: show(aL), aR: show(aR), bL: show(bL), bR: show(bR) };
    step('const bL', '再看 B 的两个邻居', '每一排内部已经有序。只需交叉检查 A 左对 B 右、B 左对 A 右。', rows, vars, 'const bR');
    if (aL > bR) {
      hi = i - 1;
      step('if (aL >', 'A 左边拿多了', show(aL) + ' 比 B 右边的 ' + show(bR) + ' 大。再多拿只会更糟，把 A 的切点向左移。', rows, { aL, bR, hi }, 'hi = i -');
    } else if (bL > aR) {
      lo = i + 1;
      step('} else if (bL', 'A 左边拿少了', show(bL) + ' 比 A 右边的 ' + show(aR) + ' 大。让 A 多拿、B 少拿，切点往右找。', rows, { bL, aR, lo }, 'lo = i +');
    } else {
      const left = Math.max(aL, bL);
      step('const left', '切对了，左边最大是 ' + left, '两次交叉比较都没有放反。用 ' + show(aL) + ' 和 ' + show(bL) + ' 里较大的一个作为左半边的末尾。', rows, { aL: show(aL), bL: show(bL), left });
      if (total % 2) {
        step('if (total %', '奇数个，返回 ' + left, '左边恰好多一个数，最大值刚好排在正中间。', rows, { total, left });
        return String(left);
      }
      const right = Math.min(aR, bR);
      step('const right', '右边最小是 ' + right, '总数为偶数。两个右邻居中较小的一个，是右半边的第一个数。', rows, { aR: show(aR), bR: show(bR), right });
      const answer = (left + right) / 2;
      step('return (left', '中位数是 ' + answer, '排在中间的是 ' + left + ' 和 ' + right + '。把两数相加再除以 2，不用取整。', rows, { left, right, '平均': answer });
      return String(answer);
    }
  }
  throw new Error('有序数组必须存在有效切点');
};

const binaryWalk: Walk = ([a, b], step) => {
  const nums = numbers(a), target = Number(b);
  let left = 0, right = nums.length - 1;
  // L 和 R 包含在区间中。用下方的数字始终保留下标，避免把值当成返回值。
  const rows = (mid = -1): DiagramRow[] => [{
    label: '数组', cells: nums.map(String), focus: mid < 0 ? [] : [mid],
    marked: nums.flatMap((_, i) => left <= i && i <= right ? [i] : []),
    tags: nums.map((_, i) => (left > right ? '' : i === mid ? 'M' : i === left ? 'L' : i === right ? 'R' : '') + i),
  }];
  const vars = () => ({ left, right, target });
  step('let left', '两端都在候选区里', '有底色的格子都可能是目标。L、R 标出左右两端，下方数字是原下标。', rows(), vars());
  while (left <= right) {
    const mid = Math.floor((left + right) / 2);
    step('while (left', left === right ? '只剩一格，也要查' : '查看中点 M' + mid,
      left === right ? '左右端相等时还剩一个候选。条件里的等号让它也有机会被检查。'
        : '下标 ' + left + ' 和 ' + right + ' 的平均数向下取整，得到 ' + mid + '。先和这里的 ' + nums[mid] + ' 比。', rows(mid), { left, right, mid, target }, 'const mid');
    if (nums[mid] === target) {
      step('if (nums[mid] ===', '找到了，返回下标 ' + mid, '这一格的值正好是 ' + target + '，要交出的是位置 ' + mid + '。', rows(mid), { mid, '中间值': nums[mid], target });
      return String(mid);
    }
    const smaller = nums[mid] < target;
    step('if (nums[mid] <', nums[mid] + (smaller ? ' 小于 ' : ' 大于 ') + target,
      smaller ? '中点已经太小，左边只会更小。中点和左边都可以排除。' : '中点已经太大，右边只会更大。中点和右边都可以排除。', rows(mid), { mid, '中间值': nums[mid], target });
    if (smaller) left = mid + 1;
    else right = mid - 1;
    step(smaller ? 'left = mid' : 'right = mid', smaller ? '左端改为 ' + left : '右端改为 ' + right,
      '中点已经查过，直接跨过它。' + (left > right ? '现在没有剩余候选。' : '剩下有底色的格子继续查。'), rows(), vars());
  }
  step('return -1', '没找到，返回 −1', '左端已经超过右端。所有位置都被排除了，目标不在数组中。', rows(), vars());
  return '-1';
};

const squareWalk: Walk = ([a], step) => {
  const x = Number(a);
  const rows = (side: number): DiagramRow[] => [{ label: '方阵', kind: 'square', cells: [String(x), String(side)] }];
  step('if (x < 2)', '手里有 ' + x + ' 块砖', x < 2 ? '0 和 1 的平方都等于自己，可以直接返回。' : '要把正方形每一格铺满。只要有空缺，说明这次试的边长太大。', rows(x ? 1 : 0), { x });
  if (x < 2) {
    step('return x', '直接返回 ' + x, x ? '一块砖只能铺出边长为 1 的正方形。' : '没有砖，能铺出的边长是 0。', rows(x), { x });
    return String(x);
  }
  let left = 1, right = Math.floor(x / 2), ans = 1;
  step('let left', '先保留能铺满的 1', '边长从 2 起，平方至少是边长的两倍。上界取 ' + x + ' 的一半向下取整就够了。', rows(ans), { left, right, ans }, 'let ans');
  while (left <= right) {
    const mid = Math.floor((left + right) / 2), square = mid * mid;
    step('const mid', '试铺边长 ' + mid, mid + ' 行，每行 ' + mid + ' 块，共要 ' + square + ' 块。' + (square > x ? '虚线格是缺的砖。' : '手里的砖够用。'), rows(mid), { left, right, mid }, 'const square');
    if (square <= x) {
      ans = mid;
      step('if (square', '铺得满，先记住 ' + mid, '用 ' + square + ' 块就够，' + mid + ' 是一个可行答案。先记下，以免后面试大了丢掉它。', rows(mid), { square, x, ans }, 'ans = mid');
      left = mid + 1;
      step('left = mid', '继续往大了试', '已经保留了 ' + ans + '。只有更大的边长才可能让答案变好。', rows(mid), { left, right, ans });
    } else {
      right = mid - 1;
      step('right = mid', '还差 ' + (square - x) + ' 块', '边长 ' + mid + ' 都铺不满，更大的也不行。把右端退到 ' + right + '，保留上次成功的答案。', rows(mid), { left, right, ans });
    }
  }
  step('return ans', '最大整数边长为 ' + ans, '左右端已经交错。刚才存下的 ' + ans + ' 能铺满，再大一格就不够了。', rows(ans), { x, ans });
  return String(ans);
};

export const searchWalks: Record<string, Walk> = {
  'lc-4': medianWalk, 'lc-704': binaryWalk, 'lc-69': squareWalk,
};
