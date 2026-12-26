export function numbers(input: string) {
  return input.trim() ? input.split(/[,，]/).map(Number) : [];
}

export function treeSlots(text: string) {
  return text.trim() ? text.split(/[,，]/).map(v => v.trim()) : [];
}

const integer = (s: string) => /^-?\d{1,2}$/.test(s.trim()) && Number(s) >= -9;

export function checkNewExample(id: string, [a, b]: string[]): string | null {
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
  if (id === 'lc-102') {
    const slots = treeSlots(a);
    if (slots.length > 7 || slots.some(v => v !== '#' && !integer(v))) return '最多 7 个位置，填 -9 到 99 或 #。';
    if (slots.some((v, i) => i && v !== '#' && slots[Math.floor((i - 1) / 2)] === '#')) return '空节点下不能挂孩子，请检查 # 的位置。';
    return null;
  }
  if (!['lc-15', 'lc-21', 'lc-25', 'lc-33', 'lc-53', 'lc-215'].includes(id)) return '这道题还没有分步演示。';
  const lists = id === 'lc-21' ? [a, b] : [a];
  if (lists.some(v => v.trim() && !v.split(/[,，]/).every(integer))) return '请用逗号隔开 -9 到 99 的整数。';
  const arr = numbers(a);
  if (id === 'lc-21') {
    if (arr.length + numbers(b).length > 5) return '两条链合计最多 5 个节点。';
    return lists.some(v => numbers(v).some((x, i, values) => i > 0 && values[i - 1] > x)) ? '请将每条链从小到大排列。' : null;
  }
  const min = id === 'lc-15' ? 3 : 1;
  const max = id === 'lc-25' ? 5 : 7;
  if (arr.length < min || arr.length > max) return '请填 ' + min + '～' + max + ' 个整数。';
  if (id === 'lc-215' || id === 'lc-25') {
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
