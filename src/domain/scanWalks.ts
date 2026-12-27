import type { Walk } from './algorithmTrace';
import { numbers } from './demoInputs';
import type { DiagramRow } from './model';

const rainWalk: Walk = ([a], step) => {
  const heights = numbers(a);
  let L = 0, R = heights.length - 1, leftMax = 0, rightMax = 0, water = 0;
  // 图中保留每根柱子上方的水，解题代码只需要累计总量。
  const levels = heights.map(() => '·');
  const rows = (i?: number): DiagramRow[] => [{
    label: '柱高', kind: 'rain', cells: heights.map(String), tags: [...levels],
    focus: i === undefined ? [] : [i], marked: L <= R ? [L, R] : [],
  }];
  const vars = () => ({ leftMax, rightMax, water });
  step('let L', '从最外面两根柱子开始', 'L 和 R 框住还没算的柱子。柱子下面是高度，算出水量后会在柱子上方画出水。', rows(), { L, R, water }, 'let water');
  while (L <= R) {
    leftMax = Math.max(leftMax, heights[L]);
    rightMax = Math.max(rightMax, heights[R]);
    step('while (L <= R)', '左边最高 ' + leftMax + '，右边最高 ' + rightMax,
      '算上脚下这根，水量才不会为负。', rows(), vars(), 'rightMax =');
    const left = leftMax <= rightMax, i = left ? L : R;
    const cap = Math.min(leftMax, rightMax);
    step('if (leftMax', left ? '先算 L 这一格' : '先算 R 这一格',
      leftMax === rightMax ? '两边都能挡到 ' + cap + '，先算哪边都行。代码用 ≤，先算左边。'
        : (left ? '右' : '左') + '边已有更高的墙。中间就算还有更高的柱子，水面也越不过较矮的 ' + cap + '。', rows(i), vars());
    const amount = cap - heights[i];
    water += amount;
    levels[i] = String(amount);
    step(left ? 'water += leftMax' : 'water += rightMax', '这一格接住 ' + amount + ' 份水',
      '水位 ' + cap + ' 减去柱高 ' + heights[i] + '，得到 ' + amount + '。' + (amount ? '把这部分加进总量。' : '水位和柱顶齐平，装不下水。'),
      rows(i), { '水位': cap, '柱高': heights[i], water });
    if (left) L++;
    else R--;
    step(left ? 'L++' : 'R--', L > R ? '最后一格也算完了' : left ? '左端向右一步' : '右端向左一步',
      L > R ? '两指针已经交错，每一格恰好算了一次。' : '算过的格子移出范围。最高墙的高度仍要记住，它还能替里面的柱子挡水。', rows(), { L, R, water });
  }
  step('return water', '合计 ' + water + ' 份水', '把各列水量相加就是总量，柱子本身占的空间已经扣掉。', rows(), { water });
  return String(water);
};

const mergeWalk: Walk = ([s], step) => {
  const sorted = s.split('/').map(numbers);
  const ans: number[][] = [];
  const name = (pair: number[]) => pair.join('–');
  const rows = (i = -1): DiagramRow[] => [
    ...sorted.map((pair, k) => ({ kind: 'interval' as const, label: String(k + 1), cells: pair.map(String), focus: i === k ? [0, 1] : [] })),
    { kind: 'interval', label: '结果', cells: ans.length ? ans.flat().map(String) : ['·'] },
  ];
  step('const sorted', '先复制一份', '每条横线代表一个区间，实心点也算在里面。先复制一份，只对副本排序。', rows(), { '段数': sorted.length });
  sorted.sort((a, b) => a[0] - b[0]);
  step('sorted.sort', '起点小的排在前面', '之后的起点不会再往左。一旦出现空隙，后面就再也没有区间能回头填上它。', rows(), { ans: '[]' }, 'const ans');
  sorted.forEach(([start, end], i) => {
    const last = ans[ans.length - 1];
    step('for (const [start', '读入 ' + name(sorted[i]), last
      ? '只看下方的最后一段。新起点 ' + start + ' 和它的右端 ' + last[1] + ' 决定是否相连。' : '下方还空着，没有区间可以比较。',
      rows(i), { start, end, last: last ? name(last) : '无' }, 'const last');
    if (!last || start > last[1]) {
      ans.push([start, end]);
      step('if (!last', '另开一段', last ? start + ' 大于 ' + last[1] + '，中间有空隙。上一段已经确定，另放一段。'
        : '第一段直接放进结果。新建一对端点，之后延长它也不会改到原数组。', rows(i), { '新段': name(ans[ans.length - 1]) }, 'ans.push');
    } else {
      const old = last[1];
      step('if (!last', start === old ? '端点相同也算重叠' : '新区间从上一段里面开始',
        start === old ? '两段都包含 ' + start + '。判断新段用严格大于，这里要走合并分支。' : '两段相连，左端不用动，接下来只比较两段能延伸到哪里。', rows(i), { start, '旧右端': old });
      last[1] = Math.max(old, end);
      step('last[1] =', end > old ? '右端推到 ' + end : '原来的右端更远或一样远',
        end > old ? '新来的区间延伸得更远。把末段的右端从 ' + old + ' 更新到 ' + end + '。' : '新段被包住了。保留较大的 ' + old + '，覆盖范围才不会缩小。',
        rows(i), { '原右端': old, end, '合并后': name(last) });
    }
  });
  step('return ans', '收好 ' + ans.length + ' 段', '下方相邻两段之间都有空隙，原来被覆盖的位置一个也没少。', rows(), { ans: JSON.stringify(ans) });
  return JSON.stringify(ans);
};

const additionWalk: Walk = ([a, b], step) => {
  let i = a.length - 1, j = b.length - 1, carry = 0;
  const out: number[] = [];
  const width = Math.max(a.length, b.length) + 1;
  const result = () => out.slice().reverse().join('');
  const rows = (k = -1, written = false): DiagramRow[] => [a, b, result()].map((s, r) => ({
    label: ['甲','乙','和'][r], cells: [...s.padStart(width, '·')],
    focus: k >= 0 && (r !== 2 || written) ? [k] : [],
  }));
  step('let i', '先对齐个位', '图里靠右的是个位。最左多留一个空位，给最后可能多出来的进位。', rows(), { i, j, carry }, 'const out');
  while (i >= 0 || j >= 0 || carry) {
    const k = width - out.length - 1;
    const x = i >= 0 ? Number(a[i]) : 0;
    const y = j >= 0 ? Number(b[j]) : 0;
    step('while (i', i < 0 && j < 0 ? '还剩一个进位' : '取出这一列的两个数',
      i < 0 && j < 0 ? '两个串都用完了，carry 仍为 1。最后这列只算进位。'
        : i < 0 || j < 0 ? '短的那一边已经读完。竖式里的空位按 0 算。' : '只把当前一位转成数字，位数再长也不用转换整个串。', rows(k), { x, y, carry }, 'const y');
    const sum = x + y + carry;
    out.push(sum % 10);
    step('const sum', x + ' + ' + y + ' + ' + carry + ' = ' + sum,
      '这一列只写个位数 ' + (sum % 10) + '。图里按竖式摆放，out 按从右往左的写入顺序记录。', rows(k, true), { sum, out: out.join(',') }, 'out.push');
    carry = Math.floor(sum / 10);
    i--; j--;
    step('carry = Math', carry ? '向左进 1' : '下一列不用进位',
      carry ? '这一列满了十。把十位带到下一列，两根指针都往左移。' : '这一列不满十，进位清零。把两个下标都减 1。', rows(k, true), { i, j, carry }, 'j--');
  }
  step('return out', '反过来读，得到 ' + result(), '个位最早存进数组。把数组反转一次再拼接，就和图里的书写顺序相同。', rows(), { '结果': result() });
  return result();
};

const addressWalk: Walk = ([s], step) => {
  const ans: string[] = [], path: string[] = [];
  function rows(candidate = ''): DiagramRow[] {
    const cells = Array.from({ length: 4 }, (_, i) => path[i] ?? (i === path.length && candidate ? candidate : '·'));
    return [{ label: '四段', cells, marked: path.map((_, i) => i), focus: candidate ? [path.length] : [] }];
  }
  step('cut(0)', '从第一位开始切', '四个格子各放 1～3 位。深色是正在试的段，浅色是这条路上已选的段。', rows(), { '剩余': s });
  function cut(start: number) {
    const slots = 4 - path.length;
    const left = s.length - start;
    const vars = () => ({ slots, left, '剩余': s.slice(start) || '空' });
    if (left < slots || left > 3 * slots) {
      step('const slots', left < slots ? '数字不够分了' : '剩下的数字装不下',
        left < slots ? '还空着 ' + slots + ' 格，至少需要 ' + slots + ' 位，现在只剩 ' + left + ' 位。退回去换切法。'
          : '还剩 ' + left + ' 位。' + slots + ' 格最多装 ' + (3 * slots) + ' 位，不能把多出的数字丢掉。', rows(), vars(), 'if (left <');
      return;
    }
    if (!slots) {
      ans.push(path.join('.'));
      step('if (slots ===', '找到第 ' + ans.length + ' 种切法', '四格都填上了，而且刚好用完原串。用点连起来保存，接着回去试别的分法。',
        rows(), { '保存': ans[ans.length - 1] }, 'ans.push');
      return;
    }
    step('const slots', '准备填第 ' + (path.length + 1) + ' 段',
      '还剩 ' + left + ' 位，落在 ' + slots + ' 到 ' + (3 * slots) + ' 位之间。可以继续从左往右试。', rows(), vars(), 'if (left <');
    for (let len = 1; len <= 3 && len <= left; len++) {
      const part = s.slice(start, start + len);
      if (len > 1 && s[start] === '0') {
        step('if (len >', part + ' 有前导零', '0 可以单独成段。再给它接数字，开头的 0 也不会消失，所以直接停止加长。', rows(part), vars());
        break;
      }
      if (Number(part) > 255) {
        step('if (Number', part + ' 超过 255', '已经超过单段上限，再接数字只会更大。停止尝试这个起点。', rows(part), vars());
        break;
      }
      step('const part', '试着取 ' + part, '从下标 ' + start + ' 连取 ' + len + ' 位。没有多余的前导零，数值也在 0 到 255 之间。', rows(part), { start, len, part }, 'if (Number');
      path.push(part);
      step('path.push', '放好 ' + part + '，往后试', '前面选好的段不动。下一层从下标 ' + (start + len) + ' 接着分，不能跳过数字。', rows(), { '剩余': s.slice(start + len) || '空' }, 'cut(start +');
      cut(start + len);
      path.pop();
      step('path.pop', '撤回刚才的 ' + part, '这个分支已经试完。只拿掉最后放的那段，回到原来起点，保存过的答案不会丢。', rows(), { start, '已找到': ans.length });
    }
  }
  cut(0);
  step('return ans', '共找到 ' + ans.length + ' 种切法', ans.length ? '每个保存下来的地址都分成四段，去掉点号正好还原原串。' : '没有一种切法能同时满足段数、长度和数值要求。', rows(), { '结果': ans.join('、') || '[]' });
  return JSON.stringify(ans);
};

export const scanWalks: Record<string, Walk> = {
  'lc-42': rainWalk, 'lc-56': mergeWalk, 'lc-415': additionWalk, 'lc-93': addressWalk,
};
