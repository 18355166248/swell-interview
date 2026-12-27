export function numbers(input: string) {
  return input.trim() ? input.split(/[,，]/).map(Number) : [];
}

export function treeSlots(text: string) {
  return text.trim() ? text.split(/[,，]/).map(v => v.trim()) : [];
}

const integer = (s: string) => /^-?\d{1,2}$/.test(s.trim()) && Number(s) >= -9;

// 留空表示零条链。用 # 单独标记一条空链，避免把漏填的一段误读成 0。
export function chainGroups(text: string) {
  return text.trim() ? text.split('/').map(part => part.trim() === '#' ? [] : numbers(part)) : [];
}

export function checkNewExample(id: string, [a, b, c]: string[]): string | null {
  if (id === 'lc-22') return /^[1-3]$/.test(a) ? null : '演示请填 1～3 对括号。';
  if (id === 'lc-32') return /^[()]{0,7}$/.test(a) ? null : '请填最多 7 个英文圆括号，或留空。';
  if (id === 'lc-69') return /^(0|[1-9][0-9]?)$/.test(a) && Number(a) <= 36 ? null : '演示请填 0～36 的整数。';
  if (id === 'lc-72' || id === 'lc-1143') {
    if (![a, b].every(s => /^[a-z]{0,4}$/.test(s))) return '每串最多 4 个小写英文字母。';
    return id === 'lc-1143' && (!a || !b) ? '两串都需要至少一个字母。' : null;
  }
  if (id === 'lc-415') {
    return [a, b].every(s => /^(0|[1-9][0-9]{0,4})$/.test(s)) ? null : '每串填 1～5 位数字，除 0 本身外不能以 0 开头。';
  }
  if (id === 'lc-93') return /^[0-9]{1,20}$/.test(a) ? null : '填入 1～20 位数字，不用加点。';
  if (id === 'lc-42') {
    const heights = a.split(/[,，]/);
    return heights.length <= 7 && heights.every(h => /^[0-6]$/.test(h.trim())) ? null : '请用逗号隔开 1～7 个 0 到 6 的整数。';
  }
  if (id === 'lc-56') {
    const pairs = a.split('/').map(s => s.split(/[,，]/));
    if (pairs.length > 4 || !pairs.every(pair => pair.length === 2 && pair.every(v => /^[0-9]$/.test(v.trim())))) {
      return '最多 4 段，每段填两个 0～9 的端点。用 / 分隔，例如 1,4/4,6。';
    }
    return pairs.some(([l, r]) => Number(l) > Number(r)) ? '每段的起点不能大于终点。' : null;
  }
  if (id === 'lc-160') {
    if (![a, b, c].every(s => !s.trim() || s.split(/[,，]/).every(x => integer(x) && Number(x) > 0))) return '每段用逗号隔开 1～99 的整数，空段留空。';
    const tail = numbers(c).length;
    return [a, b].every(s => numbers(s).length + tail >= 1 && numbers(s).length + tail <= 5)
      ? null : '加上共用尾段后，每条链都要有 1～5 个节点。';
  }
  if (id === 'lc-141' || id === 'lc-142' || id === 'lc-148' || id === 'lc-19' || id === 'lc-82') {
    if (a.trim() && !a.split(/[,，]/).every(integer)) return '请用逗号隔开 -9 到 99 的整数。';
    const xs = numbers(a);
    if (xs.length > 5) return '最多演示 5 个节点。';
    if (id === 'lc-148') return null;
    if (id === 'lc-141' || id === 'lc-142') return /^(?:-1|[0-4])$/.test(b) && Number(b) < xs.length ? null : 'pos 请填现有节点的下标，或填 -1 表示无环。';
    if (id === 'lc-19') {
      if (!xs.length || xs.some(v => v < 0)) return '请填 1～5 个 0 到 99 的整数。';
      return /^[1-5]$/.test(b) && Number(b) <= xs.length ? null : 'n 必须在 1 和链长之间。';
    }
    return xs.some((v, i) => i > 0 && xs[i - 1] > v) ? '请把节点按从小到大排列。' : null;
  }
  if (id === 'lc-146') {
    if (!/^[1-4]$/.test(a)) return '容量请填 1 到 4。';
    const ops = b.trim().split(/\s+/);
    return ops.length <= 8 && ops.every(v => /^\d(=\d)?$/.test(v)) ? null : '输入 1～8 次操作，例如 1=7 2=8 1。';
  }
  if (id === 'lc-5') return /^[a-zA-Z0-9]{1,7}$/.test(a) ? null : '请输入 1～7 个英文字母或数字。';
  if (id === 'lc-200') {
    const grid = a.split('/');
    return grid.length <= 4 && grid.every(r => r.length === grid[0].length && /^[01]{1,5}$/.test(r))
      ? null : '每行用 / 隔开并保持等宽，只能填 0 和 1，最多 4 行 5 列。';
  }
  if (id === 'lc-54' || id === 'lc-23') {
    const parts = a.split('/').map(v => v.trim());
    if (id === 'lc-54') {
      const width = numbers(parts[0]).length;
      return parts.length <= 3 && width > 0 && width <= 4 &&
        parts.every(row => row.split(/[,，]/).every(integer) && numbers(row).length === width)
        ? null : '请用 / 分行，行内用逗号分隔 -9 到 99 的整数，最多 3 行 4 列且每行等长。';
    }
    if (!a.trim()) return null;
    if (parts.length > 4 || parts.some(part => part !== '#' && !part.split(/[,，]/).every(integer))) {
      return '用 / 分隔最多 4 条链，空链填 #，节点填 -9 到 99 的整数。';
    }
    const chains = chainGroups(a);
    if (chains.flat().length > 5) return '合计最多 5 个节点。';
    return chains.some(xs => xs.some((v, i) => i && v < xs[i - 1])) ? '每条链都要从小到大排列。' : null;
  }
  if (['lc-102', 'lc-103', 'lc-236', 'lc-124', 'lc-199'].includes(id)) {
    const slots = treeSlots(a);
    if (id === 'lc-124' && (!slots.length || slots[0] === '#')) return '路径至少要经过一个节点，请填入树根。';
    if (slots.length > 7 || slots.some(v => v !== '#' && !integer(v))) return '最多 7 个位置，填 -9 到 99 或 #。';
    if (slots.some((v, i) => i && v !== '#' && slots[Math.floor((i - 1) / 2)] === '#')) return '空节点下不能挂孩子，请检查 # 的位置。';
    if (id === 'lc-236') {
      const values = slots.filter(v => v !== '#').map(Number);
      if (new Set(values).size !== values.length) return '请用不同的节点值，以便定位 p 和 q。';
      if (!integer(b) || !integer(c) || Number(b) === Number(c) || !values.includes(Number(b)) || !values.includes(Number(c))) {
        return 'p 和 q 请填树中两个不同的节点值。';
      }
    }
    return null;
  }
  if (!['lc-4', 'lc-239', 'lc-704', 'lc-1', 'lc-46', 'lc-121', 'lc-300', 'lc-92', 'lc-143', 'lc-15', 'lc-21', 'lc-25', 'lc-33', 'lc-53', 'lc-215'].includes(id)) return '这道题还没有分步演示。';
  const lists = id === 'lc-21' || id === 'lc-4' ? [a, b] : [a];
  if (lists.some(v => v.trim() && !v.split(/[,，]/).every(integer))) return '请用逗号隔开 -9 到 99 的整数。';
  const arr = numbers(a);
  if (id === 'lc-4') {
    const other = numbers(b);
    const total = arr.length + other.length;
    if (!total || total > 7 || Math.max(arr.length, other.length) > 5) return '每排最多 5 个数，合计 1～7 个。';
    return [arr, other].some(xs => xs.some((v, i) => i > 0 && xs[i - 1] > v)) ? '两排都要从小到大排列，可以有重复值。' : null;
  }
  if (id === 'lc-21') {
    if (arr.length + numbers(b).length > 5) return '两条链合计最多 5 个节点。';
    return lists.some(v => numbers(v).some((x, i, values) => i > 0 && values[i - 1] > x)) ? '请将每条链从小到大排列。' : null;
  }
  const min = id === 'lc-15' ? 3 : id === 'lc-1' ? 2 : 1;
  const max = id === 'lc-46' ? 3 : ['lc-25', 'lc-92', 'lc-143'].includes(id) ? 5 : 7;
  if (arr.length < min || arr.length > max) return '请填 ' + min + '～' + max + ' 个整数。';
  if (id === 'lc-1') {
    if (!/^-?\d{1,3}$/.test(b.trim())) return '目标和请填整数。';
    // 按下标数配对，两个值相同的不同位置也要分别计算。
    let pairs = 0;
    for (let i = 0; i < arr.length; i++) {
      for (let j = 0; j < i; j++) if (arr[i] + arr[j] === Number(b)) pairs++;
    }
    if (pairs !== 1) return pairs ? '有多对答案，请换一组只对应一对下标的输入。' : '没有两个不同位置的数能凑出目标和。';
  }
  if (id === 'lc-46' && new Set(arr).size !== arr.length) return '全排列的数字不能重复。';
  if (id === 'lc-121' && arr.some(x => x < 0)) return '价格不能为负数。';
  if (id === 'lc-143' && arr.some(x => x < 1)) return '节点值请填 1 到 99。';
  if (id === 'lc-92' && (!/^[1-5]$/.test(b) || !/^[1-5]$/.test(c) || Number(b) > Number(c) || Number(c) > arr.length)) {
    return '请检查区间，要求 1 ≤ left ≤ right ≤ 节点个数。';
  }
  if (id === 'lc-704') {
    if (!integer(b)) return '目标请填 -9 到 99 的整数。';
    if (arr.some((v, i) => i > 0 && v <= arr[i - 1])) return '数组必须严格递增，数字不能重复。';
  }
  if (id === 'lc-239' || id === 'lc-215' || id === 'lc-25') {
    if (!/^[1-7]$/.test(b) || Number(b) > arr.length) return 'k 必须在 1 到 ' + arr.length + ' 之间。';
  }
  if (id === 'lc-33') {
    if (!integer(b)) return '目标值请填 -9 到 99 的整数。';
    // 连同最后一个数回到开头的边一起看，旋转后的严格升序数组最多有一个下降处。
    if (new Set(arr).size !== arr.length || arr.filter((x, i) => x > arr[(i + 1) % arr.length]).length > 1) {
      return '数字不能重复，必须来自同一个升序数组的旋转，如 4,5,1,2,3。';
    }
  }
  return null;
}
