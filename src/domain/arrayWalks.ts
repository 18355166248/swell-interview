import type { Walk } from './algorithmTrace';
import type { DiagramRow } from './model';
import { numbers } from './demoInputs';

function strip(values: (string | number)[], focus: number[] = [], from = 0, to = -1, label = '数组'): DiagramRow {
  return {
    label, cells: values.map(String), focus,
    marked: values.flatMap((_, k) => k >= from && k <= to ? [k] : []),
    tags: values.map((_, i) => String(i)),
  };
}

const selectK: Walk = ([text, rank], step) => {
  const a = numbers(text);
  const target = Number(rank) - 1;
  let left = 0, right = a.length - 1;
  step('const target', '第 ' + rank + ' 大在下标 ' + target, '下标从 0 开始。只找降序排列后这个位置上的数，不用把整排都排好。',
    [strip(a, [target])], { target }, 'let left');
  while (left <= right) {
    const pivot = a[Math.floor((left + right) / 2)];
    let lo = left, i = left, hi = right;
    // 每张图都按当前边界重新标注，交换后不会回写之前的数组快照。
    const rows = () => [{
      ...strip(a, i <= hi ? [i] : [], lo, i - 1),
      tags: a.map((_, k) => k < left || k > right ? '排除' : k < lo ? '大' : k < i ? '等' : k > hi ? '小' : k === i ? '看' : '?'),
    }];
    const vars = () => ({ pivot, lo, i, hi, target });
    step('const pivot', '用 ' + pivot + ' 作分界', '把大数放左边，小数放右边，等于 ' + pivot + ' 的放中间。i 到 hi 还没看过。', rows(), vars(), 'let lo');
    while (i <= hi) {
      const x = a[i];
      if (x > pivot) {
        step('if (a[i] >', x + ' 更大，放左边', '把它和下标 ' + lo + ' 的数交换，左边的大数区就能再多一格。', rows(), vars());
        [a[i], a[lo]] = [a[lo], a[i]];
        step('const big', '大数已放在下标 ' + lo, i === lo ? '它本来就在最左边，自己和自己交换，数值不变。' : '换回来的一定是等值区的数，下一步不必重查。',
          [strip(a, [lo, i])], vars(), 'a[lo] = big');
        lo++;
        i++;
        step('lo++', '大数区和读指针都前进', 'lo 前面全比基准大。刚才交换的两个位置都已确定，继续看下一格。', rows(), vars(), 'i++');
      } else if (x < pivot) {
        step('} else if (a[i]', x + ' 更小，换到右边', '和未分类区最后一格交换。只缩右边界，新换来的数可能比基准大。', rows(), vars());
        [a[i], a[hi]] = [a[hi], a[i]];
        hi--;
        step('a[i] = a[hi]', 'i 仍是 ' + i, i <= hi ? '换来的 ' + a[i] + ' 还没比较，直接前进会把它漏掉。' : '最后一格也归好类了，i 已越过 hi。',
          rows(), vars(), 'hi--');
      } else {
        i++;
        step('i += 1', x + ' 等于基准', '它正好属于中间一段，不用交换。重复的数也各占一个名次。', rows(), vars());
      }
    }
    if (target >= lo && target <= hi) {
      step('else return pivot', '第 ' + rank + ' 大是 ' + pivot, '降序下标 ' + lo + ' 到 ' + hi + ' 都等于 ' + pivot + '，目标下标 ' + target + ' 落在其中。',
        [strip(a, [target], lo, hi)], vars());
      return String(pivot);
    }
    const goLeft = target < lo;
    if (goLeft) right = lo - 1;
    else left = hi + 1;
    step(goLeft ? 'if (target <' : 'else if (target >', '只保留更' + (goLeft ? '大' : '小') + '的那一段',
      '等值区占下标 ' + lo + '～' + hi + '，目标下标 ' + target + ' 在它' + (goLeft ? '左' : '右') + '边。另一边不用再排。',
      [strip(a, [target], left, right)], { left, right, target });
  }
  throw new Error('第 k 大的目标下标无效');
};

const triplets: Walk = ([text], step) => {
  const a = numbers(text).sort((x, y) => x - y);
  const ans: number[][] = [];
  step('const a =', '先按数字从小到大排', '排序后把左指针右移，和只会增大或不变。把右指针左移，和只会减小或不变。',
    [strip(a)], { '已找到': 0 }, 'const ans');
  for (let i = 0; i < a.length - 2; i++) {
    if (i > 0 && a[i] === a[i - 1]) {
      step('if (i >', '跳过相同的起点 ' + a[i], '上一次固定这个值时，已经试过后面的全部选择。再试只会重复。', [strip(a, [i - 1, i])], { i });
      continue;
    }
    let l = i + 1, r = a.length - 1;
    const rows = () => [{
      ...strip(a, [i, l, r]), tags: a.map((_, k) => k === i ? '固定' : k === l && k === r ? '相遇' : k === l ? '左' : k === r ? '右' : ''),
    }];
    const vars = () => ({ i, l, r, '已找到': ans.length });
    step('let l =', '固定 ' + a[i] + '，另外两个凑 ' + -a[i], '两个指针从剩余部分的两端出发，保证三个下标不同。', rows(), vars());
    while (l < r) {
      const sum = a[i] + a[l] + a[r];
      const why = sum < 0 ? '即使配上当前最大的数也偏小。左边这个数可以排除了。'
        : sum > 0 ? '即使配上当前最小的数也偏大。右边这个数可以排除了。' : '和刚好是 0，先记录这三个数。';
      step('const sum', [a[i], a[l], a[r]].map(v => v < 0 ? '(' + v + ')' : v).join(' + ') + ' = ' + sum, why, rows(), { ...vars(), sum });
      if (sum < 0) {
        l++;
        step('if (sum <', '左指针向右走', '只换掉较小的数，保留右端，这样总和才有可能增大。', rows(), vars());
      } else if (sum > 0) {
        r--;
        step('else if (sum >', '右指针向左走', '只换掉较大的数，保留左端，这样总和才有可能减小。', rows(), vars());
      } else {
        const x = a[l], y = a[r];
        ans.push([a[i], x, y]);
        step('ans.push', '记下 [' + [a[i], x, y].join(', ') + ']', '起点固定时，每个左值只对应一个右值。再用相同的值就会重复。', rows(), vars(), 'const x');
        while (l < r && a[l] === x) l++;
        while (l < r && a[r] === y) r--;
        step('while (l < r && a[l]', '跳过刚用过的值', l === r ? '两个指针已经相遇，不能把同一格当作两个数。' : '从两端越过重复值，剩下的才可能是新组合。', rows(), vars(), 'while (l < r && a[r]');
      }
    }
  }
  step('return ans', '找到 ' + ans.length + ' 组', ans.length ? '每组只记录一次。' + ans.map(v => '[' + v.join(', ') + ']').join('、') : '所有能选的起点都试完了，没有组合，返回空数组。', [strip(a)], { '组数': ans.length });
  return JSON.stringify(ans);
};

const maximum: Walk = ([text], step) => {
  const a = numbers(text);
  let end = a[0], best = end, start = 0, bestStart = 0, bestEnd = 0;
  step('let end', '从第一个数开始', '至少选一个数，所以 end 和 best 都从 ' + end + ' 开始。用 0 起步会让全负数组得到错误答案。', [strip(a, [0])], { end, best });
  for (let i = 1; i < a.length; i++) {
    const extend = end + a[i];
    step('const extend', '续上得 ' + extend + '，重开得 ' + a[i], '这一段必须在下标 ' + i + ' 结束。带上前面的 ' + end + '，和就是 ' + extend + '。也可以只拿 ' + a[i] + '。', [strip(a, [i], start, i - 1)], { i, end, extend });
    const reset = end < 0;
    if (reset) start = i;
    end = Math.max(extend, a[i]);
    step('end = Math', reset ? '从这里重新开始' : '接在上一段后面', reset ? '前一段的和是负数。丢掉它，结尾相同，和却更大。' : '前一段没有拖低总和，接上不吃亏。即使当前数字为负，也要看前面攒下多少。', [strip(a, [i], start, i)], { i, end, best });
    const improved = end > best;
    if (improved) {
      best = end;
      bestStart = start;
      bestEnd = i;
    }
    step('best = Math', improved ? '刷新最大和到 ' + best : '最大和仍是 ' + best, '图中圈出目前最好的整段。end 只负责当前结尾，best 还要记住之前的记录。', [strip(a, [], bestStart, bestEnd)], { end, best });
  }
  step('return best', '最大和是 ' + best, '从下标 ' + bestStart + ' 到 ' + bestEnd + ' 的连续一段取得最大值。它不必一直延伸到数组末尾。', [strip(a, [], bestStart, bestEnd)], { best });
  return String(best);
};

const palindrome: Walk = ([s], step) => {
  let start = 0, size = 1;
  const row = (l: number, r: number) => [strip([...s], [l, r].filter(k => k >= 0 && k < s.length), start, start + size - 1, '字符')];
  step('let start', '一个字符也是回文', '先用首字符保底。浅色框表示当前最长回文，下划线标记本次要比的两端。', row(0, 0), { start, size });
  for (let i = 0; i < s.length; i++) {
    for (const gap of [0, 1]) {
      let l = i, r = i + gap;
      step(gap ? 'expand(i, i + 1)' : 'expand(i, i)', gap ? '再试右边的缝' : '以第 ' + (i + 1) + ' 个字符为中心',
        gap ? '偶数长度没有单独的中心字符。让两个指针站在缝的两侧，先比这一对。' : '两个指针先站在同一个字符上，再向左右扩展，寻找奇数长度的回文。', row(l, r), { i, l, r, size });
      while (l >= 0 && r < s.length && s[l] === s[r]) {
        const len = r - l + 1;
        step('while (l >=', '「' + s.slice(l, r + 1) + '」左右对称', '两端相同，里面也已经对称。两端都算进去，长度是 ' + r + ' − ' + l + ' + 1 = ' + len + '。', row(l, r), { l, r, len, size }, 'const len');
        if (len > size) {
          start = l;
          size = len;
          step('if (len >', '更新最长记录', '这一次比之前更长。只存开始位置和长度，最后一次性截出文字。', row(l, r), { start, size }, 'size = len');
        }
        l--;
        r++;
        step('l--', '左右各走一格', '刚确认的内层不用重查。要得到更长的回文，两边得同时加一个字符。', row(l, r), { l, r, size }, 'r++');
      }
      step('while (l >=', '这个中心到头了', l < 0 || r >= s.length ? '至少一端越过字符串边界，不能再成对扩展。' : s[l] + ' 和 ' + s[r] + ' 不同。继续向外也修不好这一对，换个中心。', row(l, r), { l, r, size });
    }
  }
  const result = s.slice(start, start + size);
  step('return s.slice', '最长回文是 ' + result, 'slice 的右端不包含在内。从下标 ' + start + ' 取到 ' + (start + size) + ' 之前，正好取出 ' + size + ' 个字符。', row(start, start + size - 1), { start, size });
  return result;
};

const rotated: Walk = ([text, value], step) => {
  const a = numbers(text), target = Number(value);
  let left = 0, right = a.length - 1;
  const rows = (mid?: number) => [strip(a, mid === undefined ? [] : [mid], left, right)];
  const vars = () => ({ left, right, target });
  step('let left', '在整段里找 ' + target, '框内是还没排除的范围，下方是原数组下标。数组只旋转了一次，最多有一处突然变小。', rows(), vars());
  while (left <= right) {
    const mid = Math.floor((left + right) / 2);
    step('const mid', '中点是 ' + a[mid], '下标是 (' + left + ' + ' + right + ') ÷ 2 向下取整，也就是 ' + mid + '。先看这里是不是目标。', rows(mid), { ...vars(), mid });
    if (a[mid] === target) {
      step('if (a[mid]', '找到目标，返回下标 ' + mid, '题目要的是位置，所以返回 mid，也就是下方的下标。', rows(mid), { ...vars(), mid });
      return String(mid);
    }
    const sortedLeft = a[left] <= a[mid];
    const inside = sortedLeft ? a[left] <= target && target < a[mid] : a[mid] < target && target <= a[right];
    const section = sortedLeft ? '左' : '右';
    const bounds = sortedLeft ? a[left] + ' ≤ ' + target + ' < ' + a[mid] : a[mid] + ' < ' + target + ' ≤ ' + a[right];
    step('if (a[left]', section + '边有序', '左端 ' + a[left] + (sortedLeft ? ' ≤ ' : ' > ') + '中点 ' + a[mid] + '。' +
      (sortedLeft ? '左边没跨过下降处，可以直接比范围。' : '下降处在左边，所以右边一定有序。'),
      [strip(a, [mid], sortedLeft ? left : mid, sortedLeft ? mid : right)], { ...vars(), mid });
    step(sortedLeft ? 'const inLeft' : 'const inRight', '范围判断' + (inside ? '成立' : '不成立'), bounds + (inside ? ' 成立，目标若存在就只能在这段。' : ' 不成立，可以排除这段。'),
      [strip(a, [mid], sortedLeft ? left : mid, sortedLeft ? mid : right)], { target, mid });
    const takeLeft = sortedLeft === inside;
    if (takeLeft) right = mid - 1;
    else left = mid + 1;
    const line = sortedLeft ? (inside ? 'if (inLeft)' : 'else left =') : (inside ? 'if (inRight)' : 'else right =');
    step(line, left > right ? '没有候选位置了' : '只保留中点' + (takeLeft ? '左' : '右') + '侧', '中点 ' + a[mid] + ' 已经检查过，直接跨过去，' + (takeLeft ? '右端退到 ' + right : '左端前进到 ' + left) + '。', rows(), vars());
  }
  step('return -1', '没有找到，返回 -1', 'left 已经大于 right，所有可能的位置都排除了。', rows(), vars());
  return '-1';
};

export const arrayWalks: Record<string, Walk> = {
  'lc-215': selectK, 'lc-15': triplets, 'lc-53': maximum, 'lc-5': palindrome, 'lc-33': rotated,
};
