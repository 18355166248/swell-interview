import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const bankUrl = new URL('../question-bank/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', bankUrl), 'utf8'));
const questions = manifest.topics.flatMap(item => JSON.parse(readFileSync(new URL(item.file, bankUrl), 'utf8')));
function run(id, expression) {
  const q = questions.find(q => q.id === id);
  assert.ok(q?.code, `缺少可运行示例: ${id}`);
  return runInNewContext(`${q.code}\n${expression}`, { console: { log() {} } }, { timeout: 1000 });
}
test('固定行高虚拟区间在顶部、部分行、底部和空数据中不漏行', () => {
  assert.equal(run('perf-fixed-virtual-list', 'JSON.stringify(range(100, 20, 0, 100, 0))'), '[0,5]');
  assert.equal(run('perf-fixed-virtual-list', 'JSON.stringify(range(100, 20, 15, 100, 0))'), '[0,6]');
  assert.equal(run('perf-fixed-virtual-list', 'JSON.stringify(range(100, 20, 9999, 100, 2))'), '[93,100]');
  assert.equal(run('perf-fixed-virtual-list', 'JSON.stringify(range(0, 20, 0, 100))'), '[0,0]');
  assert.equal(run('perf-fixed-virtual-list', 'JSON.stringify(range(2, 20, -10, 100))'), '[0,2]');
});
test('扁平化示例保持值类型与输入不变', () => {
  const result = run('js-array-flat', `const input = [1, ['2', null, [undefined, true]], []]; const before = JSON.stringify(input); const result = flatten(input); JSON.stringify({result, unchanged: JSON.stringify(input) === before, fourthUndefined: result[3] === undefined});`);
  assert.deepEqual(JSON.parse(result), { result: [1, '2', null, null, true], unchanged: true, fourthUndefined: true });
});
test('构造示例支持普通函数及类，并遵循显式返回对象的语义', () => {
  assert.equal(run('js-new-operator', `class Item { constructor(value) { this.value = value; } }; construct(Item, [3]).value`), 3);
  assert.equal(run('js-new-operator', `function Item() { this.value = 1; return { value: 2 }; }; construct(Item, []).value`), 2);
  assert.equal(run('js-new-operator', `function Item() { this.value = 1; return 5; }; construct(Item, []).value`), 1);
});

test('promisify 保留 this，传播回调失败和同步抛错，首次结果不可改写', async () => {
  const result = await run('js-promisify', `(async () => {
    const item = { base: 4, load(n, cb) { cb(null, this.base + n); cb(null, 99); } };
    return promisifyOne(item.load).call(item, 3);
  })()`);
  assert.equal(result, 7);
  await assert.rejects(run('js-promisify', `promisifyOne(cb => cb(new Error('callback failed')))()`), /callback failed/);
  await assert.rejects(run('js-promisify', `promisifyOne(() => { throw new Error('sync failed'); })()`), /sync failed/);
});
test('稠密数组反转处理空、单项、奇偶长度并返回原数组', () => {
  for (const [input, expected] of [[[], []], [[1], [1]], [[1,2], [2,1]], [[1,2,3], [3,2,1]]]) {
    const result = run('js-array-reverse', `const a = ${JSON.stringify(input)}; const b = reverseDense(a); JSON.stringify({value:b,same:a===b});`);
    assert.deepEqual(JSON.parse(result), {value:expected,same:true});
  }
});

test('滑动窗口只前进，覆盖空串、旧下标 0、窗口外重复和全重复', () => {
  const longest = run('lc-3', 'lengthOfLongestSubstring');
  function check(s) {
    let best = 0;
    for (let i = 0; i < s.length; i++) {
      const seen = new Set();
      for (let j = i; j < s.length && !seen.has(s[j]); j++) seen.add(s[j]);
      best = Math.max(best, seen.size);
    }
    assert.equal(longest(s), best, s);
    if (s.length < 6) for (const ch of 'ab c') check(s + ch);
  }
  check('');
  assert.equal(longest('dvdf'), 3);
  assert.equal(longest('abcde'.repeat(20000)), 5);
});

test('逆向归并和直接排序一致，原地写入，保留有效的 0 且不改 B', () => {
  const merge = run('lc-88', 'merge');
  const arrays = [];
  function add(prefix) {
    arrays.push(prefix);
    if (prefix.length === 4) return;
    for (let i = prefix.at(-1) ?? -2; i <= 2; i++) add([...prefix, i]);
  }
  add([]);
  arrays.push([2, 5], [1, 4]);
  for (const a of arrays) for (const b of arrays) {
    const input = a.concat(Array(b.length).fill(0));
    const other = [...b];
    assert.equal(merge(input, a.length, other, b.length), undefined);
    assert.deepEqual(input, a.concat(b).sort((x, y) => x - y));
    assert.deepEqual(other, b);
  }
});

test('有效括号逐个检查嵌套顺序和残留，覆盖三种括号', () => {
  const valid = run('lc-20', 'isValid');
  function check(s) {
    let rest = s;
    while (/\(\)|\[\]|\{\}/.test(rest)) rest = rest.replace(/\(\)|\[\]|\{\}/g, '');
    assert.equal(valid(s), !rest, s);
    if (s.length < 5) for (const ch of '()[]{}') check(s + ch);
  }
  check('');
  assert.equal(valid('({[]})'), true);
  assert.equal(valid('('.repeat(5000) + ')'.repeat(5000)), true);
});

test('比较版本号按整数、缺段补零，第一处差异优先', () => {
  const compare = run('lc-165', 'compareVersion');
  const cases = [
    ['1.10', '1.2', 1], ['1.02', '1.2.1', -1], ['1.000', '1', 0],
    ['1.9.999', '1.10', -1], ['01.1', '1.001', 0], ['0', '0.0.0.1', -1],
    ['2147483647', '2147483646', 1], ['0'.repeat(499) + '1', '1', 0],
  ];
  for (const [a, b, expected] of cases) {
    assert.equal(compare(a, b), expected);
    assert.equal(compare(b, a), expected === 0 ? 0 : -expected);
  }
});

test('反转链表复用原节点，不丢失节点、不成环，支持空链及重复值', () => {
  const reverse = run('lc-206', 'reverseList');
  for (const size of [0, 1, 2, 3, 5000]) {
    const nodes = Array.from({ length: size }, (_, i) => ({ val: i % 4, next: null }));
    nodes.forEach((node, i) => { node.next = nodes[i + 1] ?? null; });
    let curr = reverse(nodes[0] ?? null);
    for (let i = size - 1; i >= 0; i--) {
      assert.equal(curr, nodes[i]);
      assert.equal(curr.val, i % 4);
      curr = curr.next;
    }
    assert.equal(curr, null);
  }
});
