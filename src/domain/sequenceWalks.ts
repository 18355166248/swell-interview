import type { Walk } from './algorithmTrace';
import { numbers } from './demoInputs';
import type { DiagramRow } from './model';

const pairWalk: Walk = ([a, b], step) => {
  const nums = numbers(a), target = Number(b);
  const seen = new Map<number, number>();
  function rows(i = -1, match?: number): DiagramRow[] {
    // 数组按原位置保留。遇到相同的值，只有表里实际保存的下标亮起。
    const remembered = Array.from(seen.values());
    return [
      { label: '数字', cells: nums.map(String), tags: nums.map((_, k) => String(k)), marked: remembered, focus: i < 0 ? [] : [i] },
      { label: '已存', cells: nums.map((x, k) => seen.get(x) === k ? String(k) : '·'), focus: match === undefined ? [] : [match] },
    ];
  }
  step('const seen', '先准备一张空表', '上排是数字，小字是下标。下排记下已经走过的下标。现在还没有可配对的位置。', rows(), { target });
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    const match = seen.get(need);
    const vars = { i, target, need };
    step('const need', '读到 ' + nums[i] + '，还差 ' + need,
      target + ' 减去当前的 ' + nums[i] + ' 得 ' + need + '。只去左边已经存过的位置找搭档。', rows(i), vars);
    if (match !== undefined) {
      const result = JSON.stringify([match, i]);
      step('if (seen.has', '在下标 ' + match + ' 找到搭档',
        nums[match] + ' 和 ' + nums[i] + ' 相加等于 ' + target + '。一个在左，一个在当前格，确实用了两格。', rows(i, match), { ...vars, match });
      step('return [seen', '交出下标 ' + result, '题目要的是位置。表里取到前一个下标，当前下标 i 就是第二个。', rows(i, match), { result });
      return result;
    }
    step('if (seen.has', '左边还没有 ' + need, need === nums[i] ? '自己加自己虽然刚好，但这格只能用一次。要等另一个同值的数出现。'
      : '下排里没有对应的记录。后面还可能出现这个数，继续往右看。', rows(i), vars);
    seen.set(nums[i], i);
    step('seen.set', '存下 ' + nums[i] + ' 的位置', '这次查完才记下它。以后的格子如果缺 ' + nums[i] + '，就能从表里找到下标 ' + i + '。', rows(i), { ...vars, '写入': nums[i] + '→' + i });
  }
  throw new Error('输入应当恰有一对答案');
};

const permutationWalk: Walk = ([a], step) => {
  const nums = numbers(a), path: number[] = [], ans: number[][] = [];
  const used = nums.map(() => false);
  const vars = () => ({ path: JSON.stringify(path), '已收集': ans.length });
  function rows(i?: number): DiagramRow[] {
    return [
      { label: '数字', cells: nums.map(String), focus: i === undefined ? [] : [i],
        marked: used.flatMap((taken, j) => taken ? [j] : []), tags: used.map(taken => taken ? '已用' : '可用') },
      { label: '排列', cells: nums.map((_, j) => String(path[j] ?? '·')), focus: path.length ? [path.length - 1] : [] },
    ];
  }
  step('const ans', '从左到右填空位', '上排是手里的卡。每次选一张没用过的放到下排，凑齐后才能记答案。', rows(), vars(), 'const used');
  function fill() {
    if (path.length === nums.length) {
      ans.push(path.slice());
      step('if (slot', '复制第 ' + ans.length + ' 种排法', '填满了。复制 ' + JSON.stringify(path) + ' 存好，再退回上一格。否则撤销时会一起改掉答案。', rows(), vars(), 'ans.push');
      return;
    }
    for (let i = 0; i < nums.length; i++) {
      if (used[i]) {
        step('if (used', '跳过 ' + nums[i], '这张卡已在下排。再用会让同一个数出现两次，所以换另一张。', rows(i), { ...vars(), i });
        continue;
      }
      used[i] = true;
      path.push(nums[i]);
      step('used[i] = true', '第 ' + path.length + ' 格填 ' + nums[i],
        path.length === nums.length ? '最后一个空格也填好了。下一层会检查长度，保存这份排列。' : '把它标为已用。先固定已选的部分，下一层只负责接着填。', rows(i), { ...vars(), i }, 'fill(slot + 1)');
      fill();
      path.pop();
      used[i] = false;
      step('path.pop', '拿回 ' + nums[i] + '，让出第 ' + (path.length + 1) + ' 格',
        '刚才这次选择能接出的排法都已试过。只撤销这一格，前面选好的卡继续保留。', rows(i), { ...vars(), i }, 'used[i] = false');
    }
  }
  fill();
  step('return ans', '共找到 ' + ans.length + ' 种排法', '所有卡都收回来了。每次填满时复制的排列仍在答案中。', rows(), { ans: JSON.stringify(ans) });
  return JSON.stringify(ans);
};

const priceWalk: Walk = ([a], step) => {
  const prices = numbers(a);
  let low = 0, best = 0;
  let deal: number[] = [];
  function rows(i?: number): DiagramRow[] {
    return [{ label: '价格', cells: prices.map(String), focus: i === undefined ? deal : [i], marked: i === undefined ? [] : [low],
      tags: prices.map((_, j) => i === undefined ? (j === deal[0] ? '买' : j === deal[1] ? '卖' : '') :
        j === low ? '最低' : j === i ? '今天' : String(j + 1)) }];
  }
  step('let low', '第一天先记价 ' + prices[0], '第一天之前没有买入机会。先记下这个价格，最差还能选择不交易。', rows(0), { low: prices[0], best }, 'let best');
  for (let i = 1; i < prices.length; i++) {
    const price = prices[i], gain = price - prices[low];
    const vars = () => ({ price, low: prices[low], gain, best });
    step('const price', '假设第 ' + (i + 1) + ' 天卖出', '最便宜的买入日在第 ' + (low + 1) + ' 天。今天卖能赚 ' + price + ' − ' + prices[low] + ' = ' + gain + '。', rows(i), vars(), 'const gain');
    const better = gain > best;
    if (better) { best = gain; deal = [low, i]; }
    step('best = Math.max', better ? '刷新利润到 ' + best : '保留利润 ' + best,
      better ? '这笔比之前的记录好。即使后面继续跌，这笔交易仍然有效。' : '今天的收益没有超过旧记录。买卖只有一次机会，不能把每天的差价累加起来。', rows(i), vars());
    const cheaper = price < prices[low];
    if (cheaper) low = i;
    step('low = Math.min', cheaper ? '新的最低价是 ' + price : '最低价仍是 ' + prices[low],
      cheaper ? '今天更便宜。从明天起再考虑卖出，就用今天的低价去算。' : '买得更贵不会让以后赚得更多，记住之前的最低价就够了。', rows(i), vars());
  }
  step('return best', '最大利润为 ' + best, best ? '第 ' + (deal[0] + 1) + ' 天买，第 ' + (deal[1] + 1) + ' 天卖。所有可能的卖出日都已检查。'
    : '没有找到能赚钱的先买后卖组合。选择不交易，利润就是 0。', rows(), { best });
  return String(best);
};

const lisWalk: Walk = ([a], step) => {
  const nums = numbers(a), dp = nums.map(() => 1);
  let best = 1, end = 0;
  function rows(i?: number, j?: number): DiagramRow[] {
    const pos = { focus: i === undefined ? [] : [i], marked: j === undefined ? [] : [j] };
    return [
      { label: '数字', cells: nums.map(String), tags: nums.map((_, k) => k === j ? 'j' : k === i ? 'i' : String(k)), ...pos },
      { label: '长度', cells: dp.map(String), ...pos },
    ];
  }
  step('const dp', '每个数都能单独成一段', '上排是原数，下排是以这格结尾的长度。哪怕谁也接不上，自己也算一个。', rows(), { best }, 'let best');
  for (let i = 0; i < nums.length; i++) {
    for (let j = 0; j < i; j++) {
      const can = nums[j] < nums[i];
      const vars = () => ({ i, j, 'dp[j]': dp[j], 'dp[i]': dp[i] });
      step('if (nums[j]', '试着把 ' + nums[i] + ' 接在 ' + nums[j] + ' 后面',
        can ? '位置靠前，数值也更小。中间的数可以跳过，这条长度为 ' + dp[j] + ' 的序列可以再接一个数。'
          : nums[j] === nums[i] ? '两个数相等，接上去就不再严格递增。长度不变。' : '左边这个数更大，接上去会下降。继续试其他位置。', rows(i, j), vars());
      if (can) {
        const old = dp[i];
        dp[i] = Math.max(old, dp[j] + 1);
        step('dp[i] =', '取 ' + old + ' 和 ' + (dp[j] + 1) + ' 中较大的',
          '接在 j 后面能得到 ' + dp[j] + ' + 1。' + (old < dp[i] ? '比之前长，改写这一格。' : '没有变长，原来更好的选择不能丢。'), rows(i, j), vars());
      }
    }
    if (dp[i] > best) { best = dp[i]; end = i; }
    step('best = Math.max', '以 ' + nums[i] + ' 结尾最长是 ' + dp[i],
      i ? '左边能接的位置都试过了。把这个结尾的成绩和全局记录比较，保留 ' + best + '。' : '第一格左边没有别的数，长度只能是 1。', rows(i), { i, best });
  }
  step('return best', '最长长度是 ' + best, '高亮的是一个最佳结尾。最后一格的长度是 ' + dp[dp.length - 1] + '，要返回所有格子中的最大值。', rows(end), { best });
  return String(best);
};

export const sequenceWalks: Record<string, Walk> = {
  'lc-1': pairWalk, 'lc-46': permutationWalk, 'lc-121': priceWalk, 'lc-300': lisWalk,
};
