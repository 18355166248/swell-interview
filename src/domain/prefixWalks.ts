import type { Walk } from './algorithmTrace';
import type { DiagramRow } from './model';

type Coord = [number, number];

// 两道题的坐标都是前缀长度。未推导的内部格用 · 隐去，避免和已经算出的 0 混淆。
function prefixWalk(edit: boolean): Walk {
  return ([a, b], step) => {
    const m = a.length, n = b.length;
    const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
    function rows(i = 0, j = 0, from: Coord[] = [], filled = true, stage = 2): DiagramRow[] {
      return dp.map((line, y) => ({
        kind: 'dp', label: a[y - 1] || '∅', tags: y ? undefined : ['∅', ...b],
        cells: line.map((v, x) => {
          if (!x || !y) return stage === 2 || (stage === 1 && !x) ? String(v) : '·';
          if (y < i || (y === i && (x < j || (x === j && filled)))) return String(v);
          return y === i && x === j ? '?' : '·';
        }),
        focus: i === y ? [j] : [], marked: from.filter(([r]) => r === y).map(([, c]) => c),
      }));
    }
    step('const m', edit ? '每格记录最少要改几步' : '每格记录最多配几对',
      '向下读 a，向右读 b。表头 ∅ 代表空串，所以要各多留一格。点号代表还没算。', rows(0, 0, [], true, edit ? 0 : 2), { m, n }, '() => Array');
    if (edit) {
      for (let i = 0; i <= m; i++) dp[i][0] = i;
      step('for (let i = 0', '第一列只能删', m ? '目标是空串，原串有几个字母就要删几次。' : '原串也是空的，空串到空串花 0 步。',
        rows(0, 0, [], true, 1), { '第一列': dp.map(row => row[0]).join(',') });
      for (let j = 0; j <= n; j++) dp[0][j] = j;
      step('for (let j = 0', '第一行只能插入', '从空串出发，要得到几个字母就得补几次。', rows(), { '第一行': dp[0].join(',') });
    } else {
      step('() => Array', '两条起跑线都是 0', '只要一边还没读到字母，就没有配对。最上面一行和最左边一列已经算好。', rows(), { '配对': 0 });
    }
    for (let i = 1; i <= m; i++) {
      if (n) {
        step('for (let i = 1', '第 ' + i + ' 行，多读一个 ' + a[i - 1],
          '这一行固定看 ' + a.slice(0, i) + '。从左往右填，左边和上一行的答案就都能直接用。',
          rows(i, 1, [], false), { i, '前缀': a.slice(0, i) }, 'for (let j = 1');
      }
      for (let j = 1; j <= n; j++) {
        const x = a[i - 1], y = b[j - 1];
        const same = x === y;
        const diag: Coord = [i - 1, j - 1], up: Coord = [i - 1, j], left: Coord = [i, j - 1];
        const neighbors = same ? [diag] : edit ? [up, left, diag] : [up, left];
        const prefix = { i, j, a: a.slice(0, i), b: b.slice(0, j) };
        step('if (a[i - 1]', '比较末尾 ' + x + ' 和 ' + y, same
          ? '末尾相同，把这两个字母放在一起处理。双方各退一格，去看左上角。'
          : edit ? '末尾不同。上格对应删除，左格对应插入，左上格对应替换。先比较三个已有的代价。'
            : '末尾不同，至少跳过一边。看上格和左格，比较哪条路保留的配对更多。', rows(i, j, neighbors, false), prefix);
        const key = 'dp[' + i + '][' + j + ']';
        const u = dp[i - 1][j], l = dp[i][j - 1], d = dp[i - 1][j - 1];
        if (same) {
          dp[i][j] = edit ? d : d + 1;
          step('dp[i][j] = dp', edit ? '保留 ' + x + '，不多花一步' : '配上 ' + x + '，多一对',
            edit ? '末尾不用改，直接抄左上的 ' + d + '。' : '左上已经配好 ' + d + ' 对。新配的两个字母都在末尾，不会打乱原顺序。',
            rows(i, j, [diag]), { '左上': d, [key]: dp[i][j] });
        } else if (edit) {
          const best = Math.min(u, l, d);
          step('const remove', '三条路各花一步', '删掉 ' + x + ' 看上格，末尾补 ' + y + ' 看左格，把 ' + x + ' 换成 ' + y + ' 看左上。数字是动手前的花费。',
            rows(i, j, neighbors, false), { remove: u, insert: l, replace: d }, 'const replace');
          dp[i][j] = best + 1;
          const choices = ['删', '插', '换'].filter((_, k) => [u, l, d][k] === best);
          const parents = neighbors.filter(([r, c]) => dp[r][c] === best);
          step('dp[i][j] = 1', '最少 ' + best + ' + 1 步',
            '浅色格代价最低，可以选' + choices.join('或') + '。再算上这一次操作，得到 ' + (best + 1) + ' 步。', rows(i, j, parents), { '最小值': best, [key]: best + 1 }, 'remove, insert');
        } else {
          step('const skipA', '各试着跳过一个末尾', '跳过 ' + x + ' 看上格，跳过 ' + y + ' 看左格。它们是两种选法，不能把长度相加。',
            rows(i, j, neighbors, false), { skipA: u, skipB: l }, 'const skipB');
          const best = Math.max(u, l);
          dp[i][j] = best;
          step('dp[i][j] = Math', '保留 ' + best + ' 对',
            u === l ? '两条路一样长，选哪条都能得到 ' + best + '。这一步没有新配对，不加 1。'
              : '浅色格保留得更多。' + (u > l ? '跳过 a 的 ' + x : '跳过 b 的 ' + y) + '，沿用它的长度。',
            rows(i, j, neighbors.filter(([r, c]) => dp[r][c] === best)), { '上': u, '左': l, [key]: best });
        }
      }
    }
    step('return dp', '右下角就是答案', '这一格包含两个完整字符串。' + (edit ? '最少修改 ' + dp[m][n] + ' 步。' : '最多按顺序配出 ' + dp[m][n] + ' 对。'),
      rows(m, n), { 'dp[m][n]': dp[m][n] });
    return String(dp[m][n]);
  };
}

export const prefixWalks: Record<string, Walk> = { 'lc-72': prefixWalk(true), 'lc-1143': prefixWalk(false) };
