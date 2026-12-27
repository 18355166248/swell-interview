import { runInNewContext } from 'node:vm';
import { buildTrace, exampleError } from '../src/domain/algorithmTrace';
import { describe, expect, it } from 'vitest';
import { createReviewQueue, defaultStore, parseStore, updateEntry } from '../src/domain/model';
import { questions } from '../src/data';
describe('学习与复习状态', () => {
  it('取消收藏不会丢失待复习状态', () => {
    let p = updateEntry({}, 'react-effect', { favorite: true, mastery: 'review' }, 1);
    p = updateEntry(p, 'react-effect', { favorite: false }, 2);
    expect(p['react-effect']).toMatchObject({ favorite: false, mastery: 'review' });
  });
  it('掌握后退出待复习但仍保留收藏，已开始的队列快照保持不变', () => {
    const p = updateEntry({}, 'react-effect', { favorite: true, mastery: 'review' }, 1);
    const queue = createReviewQueue(questions, p, 5);
    const next = updateEntry(p, 'react-effect', { mastery: 'mastered' }, 2);
    expect(createReviewQueue(questions, next, 5)).toEqual([]);
    expect(queue).toEqual(['react-effect']);
    expect(createReviewQueue(questions, next, 5, true)).toEqual(['react-effect']);
  });
  it('优先复习较早的记录并遵循每轮数量', () => {
    let p = updateEntry({}, 'react-effect', { mastery: 'review' }, 2);
    p = updateEntry(p, 'js-closure', { mastery: 'review' }, 1);
    expect(createReviewQueue(questions, p, 1)).toEqual(['js-closure']);
  });
  it('刷新前后的序列化记录一致，异常版本拒绝载入', () => {
    const store = { ...defaultStore, progress: updateEntry({}, 'react-key', { favorite: true, mastery: 'mastered' }, 1) };
    expect(parseStore(JSON.stringify(store))).toEqual(store);
    expect(() => parseStore('{bad')).toThrow();
    expect(() => parseStore(JSON.stringify({ ...store, version: 2 }))).toThrow();
  });
  it('题库 ID 唯一，来源与分类有效', () => {
    expect(new Set(questions.map(q => q.id)).size).toBe(questions.length);
    questions.forEach(q => { expect(q.answer.length).toBeGreaterThan(0); expect(q.sources[0].url).toMatch(/^https:\/\//); });
  });
});

import { filterQuestions, reviewScope } from '../src/domain/questionFilters';
import { emptyReviewSession, reduceReviewSession } from '../src/domain/reviewSession';

describe('收藏练习范围与复习现场', () => {
  it('搜索、分类、难度和状态筛选共同限定练习范围', () => {
    const progress = updateEntry(updateEntry({}, 'react-key', { favorite: true, mastery: 'mastered' }, 1), 'react-effect', { favorite: true, mastery: 'review' }, 2);
    const params = new URLSearchParams({ topic: 'React', difficulty: '进阶', status: 'review', q: '  useEffect  ' });
    const visible = filterQuestions(questions.filter(q => progress[q.id]?.favorite), progress, params);
    expect(visible.map(q => q.id)).toEqual(['react-effect']);
    expect(createReviewQueue(filterQuestions(questions, progress, params), progress, 5, true)).toEqual(visible.map(q => q.id));
    params.set('difficulty', '基础');
    expect(filterQuestions(questions, progress, params)).toEqual([]);
  });
  it('同一范围忽略参数顺序、默认值和题号，不同来源互相隔离', () => {
    expect(reviewScope(new URLSearchParams('q=React&source=favorites'))).toBe(reviewScope(new URLSearchParams('source=favorites&question=react-key&status=all&q=react')));
    expect(reviewScope(new URLSearchParams('source=favorites'))).not.toBe(reviewScope(new URLSearchParams()));
    expect(reviewScope(new URLSearchParams('source=favorites&topic=React'))).not.toBe(reviewScope(new URLSearchParams('source=favorites&topic=Vue')));
  });
  it('开始后固定队列，未看答案不能评分，切页保存的状态可继续推进', () => {
    const queue = ['react-key', 'react-effect'];
    let session = reduceReviewSession(emptyReviewSession, { type: 'start', queue });
    queue.pop();
    expect(session.queue).toEqual(['react-key', 'react-effect']);
    expect(reduceReviewSession(session, { type: 'rate', value: 'mastered', previousMastery: 'review' })).toBe(session);
    session = reduceReviewSession(session, { type: 'reveal' });
    const saved = { review: session };
    expect(saved.review.revealed).toBe(true);
    const continued = reduceReviewSession(saved.review, { type: 'rate', value: 'mastered', previousMastery: 'review' });
    expect(continued).toMatchObject({ index: 1, revealed: false, ratings: { 'react-key': 'mastered' } });
    expect(saved.review.index).toBe(0);
  });
  it('可主动结束未完成的练习，已自评结果保留且未答题不补评分', () => {
    let session = reduceReviewSession(emptyReviewSession, { type: 'start', queue: ['react-key', 'react-effect'] });
    session = reduceReviewSession(session, { type: 'reveal' });
    session = reduceReviewSession(session, { type: 'rate', value: 'review', previousMastery: 'unseen' });
    session = reduceReviewSession(session, { type: 'finish' });
    expect(session).toMatchObject({ completed: true, ratings: { 'react-key': 'review' } });
  });
  it('末题完成后撤销回到已展开原题；跳过不新增自评', () => {
    let session = reduceReviewSession(emptyReviewSession, { type: 'start', queue: ['react-effect'] });
    session = reduceReviewSession(session, { type: 'reveal' });
    session = reduceReviewSession(session, { type: 'rate', value: 'mastered', previousMastery: 'review' });
    expect(session.completed).toBe(true);
    session = reduceReviewSession(session, { type: 'undo' });
    expect(session).toMatchObject({ index: 0, completed: false, revealed: true, ratings: {}, lastRating: null });
    session = reduceReviewSession(session, { type: 'skip' });
    expect(session).toMatchObject({ completed: true, ratings: {} });
    expect(reduceReviewSession(session, { type: 'rate', value: 'mastered', previousMastery: 'review' })).toBe(session);
  });
});

describe('算法专题和旧题共用学习记录', () => {
  it('通过知识点或题号找到同一份带图解的题目，支持收藏筛选和复习', () => {
    const matches = filterQuestions(questions, {}, new URLSearchParams({ topic: '算法刷题', q: '滑动窗口' }));
    expect(matches.map(q => q.id)).toContain('lc-3');
    expect(filterQuestions(matches, {}, new URLSearchParams('q=LC3'))[0].lesson?.demo.examples.length).toBeGreaterThan(1);
    const progress = updateEntry({ ...defaultStore.progress }, 'lc-3', { favorite: true, mastery: 'review' });
    expect(createReviewQueue(questions, progress, 5)).toEqual(['lc-3']);
    expect(createReviewQueue(matches, progress, 5, true)).toEqual(['lc-3']);
  });
});

describe('图解和 JS 代码联动', () => {
  const demos = questions.filter(q => q.lesson);
  const find = (id: string) => demos.find(q => q.id === id)!;
  const extra: Record<string, string[][]> = {
    'lc-124': [['-8'], ['0,0,0'], ['2,#,3,#,#,-6,4'], ['-1,4,4,2,2,2,2']],
    'lc-4': [['1,2,3',''], ['3','-1'], ['1,1','1,1'], ['0,0,1,2','-9,3,4']],
    'lc-142': [['','-1'], ['1','0'], ['2,2,2,2,2','3'], ['1,2,3,4,5','4']],
    'lc-239': [['1','1'], ['1,1,1','2'], ['4,3,2,1','2'], ['-1,-2,6,3,7,-3,0','7']],
    'lc-199': [['#'], ['-1'], ['1,2,#,3'], ['1,2,2,3,#,#,4']],
    'lc-22': [],
    'lc-704': [['1,2','2'], ['-9','99'], ['-9,2,8,10','-9']],
    'lc-32': [[''], ['))))'], ['((((((('], ['((()))'], ['())()']],
    'lc-69': [['1'], ['2'], ['3'], ['9'], ['15'], ['35'], ['36']],
    'lc-148': [[''], ['4'], ['1,1'], ['5,4,3,2,1'], ['-1,3,-1,0,-9']],
    'lc-141': [['','-1'], ['9,9','-1'], ['9,9','0'], ['1,2,3,4,5','4']],
    'lc-56': [['1,1'], ['3,3/1,3/0,0'], ['9,9/0,1/3,4/5,7']],
    'lc-415': [['7','98'], ['99999','99999'], ['0','10']],
    'lc-72': [['',''], ['','abc'], ['abba','baab'], ['a','b']],
    'lc-42': [['0'], ['0,6,0,6,0,6,0'], ['3,0,1,2'], ['2,1,0']],
    'lc-1143': [['abcd','dcba'], ['ab','cd'], ['ab','aa']],
    'lc-160': [['1','1',''], ['','','2,3'], ['1,1,1,1','1','1'], ['2,2','','2']],
    'lc-19': [['0,0','1'], ['0,1,2,3,4','5']],
    'lc-82': [[''], ['-2,-2,1,1,3'], ['1,2,3'], ['0,0,0']],
    'lc-93': [['0'], ['256256256256'], ['12345678901234567890'], ['11111111'], ['255255255255']],
    'lc-1': [['0,4,9', '4'], ['-9,-8', '-17'], ['1,1,2,3','5']],
    'lc-46': [['-9,0,99'], ['9,4']],
    'lc-121': [['0'], ['0,0,9,1'], ['1,2']],
    'lc-300': [['-2'], ['5,4,3,2,1'], ['1,1,2,0,5,3,4']],
    'lc-92': [['1','1','1'], ['-1,0,0,4,5','1','5'], ['1,2,3,4','3','4']],
    'lc-103': [['#'], ['1,1,1,2,#,3,4'], ['-1,#,0,#,#,5']],
    'lc-236': [['1,2,3,4,5','4','5'], ['1,2,3','2','1'], ['0,#,-1,#,#,6','6','0']],
    'lc-23': [['#'], ['1/1/1/1'], ['#/1,2,4/#'], ['1,2,3'], ['-9,0/0,2/99']],
    'lc-54': [['0'], ['1,1,1/1,1,1'], ['-9,1,2,3/4,5,6,7/8,9,0,99']],
    'lc-143': [['1,2'], ['2,2,2,2,2'], ['3,2,3']],

    'lc-146': [['1', '1 2'], ['2', '1=0 1=2 2=3 1 3=7 2 3'], ['1', '1=1 2=0 2 1']],
    'lc-215': [['8', '1'], ['3,1,2,2,4', '5'], ['4,4,4,4', '1'], ['-1,0,5,4,3', '1']],
    'lc-25': [['1,2,3,4', '2'], ['4', '1'], ['1,2,3,4,5', '5']],
    'lc-15': [['1,2,3'], ['-2,0,1,1,2'], ['-1,-1,2'], ['-3,-2,-1,0,1,2,3']],
    'lc-53': [['-9'], ['0,0'], ['2,3,-8,4'], ['-4,0,-2']],
    'lc-5': [['a'], ['cbbd'], ['aaaab'], ['AaA'], ['aaaaaaa']],
    'lc-200': [['1'], ['10/01'], ['111/101/111'], ['10101/01010/10101/01010']],
    'lc-21': [['',''], ['1',''], ['1,1','1,1,1'], ['-1,3','-2,4']],
    'lc-102': [[''], ['#'], ['0'], ['1,1,1,1,1,1,1']],
    'lc-33': [['1','0'], ['1','1'], ['3,1','1'], ['1,2,3','1'], ['4,1,2,3','4']],
    'lc-3': [[''], ['a'], ['abcabc'], ['pwwkew'], ['abcdefg']],
    'lc-88': [['1,2', ''], ['-9,0,2', '0,2,99'], ['3', '2,2']],
    'lc-20': [[']'], ['({[]})'], ['()[]'], ['(((((((']],
    'lc-165': [['0.0.1', '0.0'], ['1.2.2', '2.0.1'], ['999.099', '999.99']],
    'lc-206': [[''], ['-1,0,0,99']],
  };
  for (const q of demos) {
    it(q.id + ' 所有示例和边界输入与真实 JS 结果一致，图示标注不越界', () => {
      for (const inputs of [...q.lesson!.demo.examples, ...extra[q.id]]) {
        const { frames, result, lines } = buildTrace(q, inputs);
        const [a, b, c] = inputs;
        // 只在测试里运行已入库的固定 JS，输入通过上下文传递。
        const list = 'xs => xs.reduceRight((next, val) => ({next, val}), null)';
        const links = (expression: string) => 'const list = ' + list + '; let node = ' + expression +
          '; const out = []; while (node) { out.push(node.val); node = node.next } out.join(",")';
        const tree = `const cells = a ? a.split(',') : [];
          const nodes = new Map()
          function tree(i) {
            if (!cells[i] || cells[i] === '#') return null
            const node = { val: Number(cells[i]), left: tree(i*2+1), right: tree(i*2+2) }
            nodes.set(node.val, node)
            return node
          }
          const root = tree(0);`;
        const cycle = `const nodes = A.map(val => ({ val }))
          nodes.forEach((node,i) => { node.next = nodes[i+1] ?? nodes[Number(b)] ?? null })
          const root = nodes[0] ?? null;`;
        const calls: Record<string, string> = {
          'lc-124': tree + 'maxPathSum(root)',
          'lc-4': 'findMedianSortedArrays(A, B)',
          'lc-142': cycle + `const entry = detectCycle(root)
            if (entry !== (nodes[Number(b)] ?? null)) throw new Error('应返回原链的入口节点或 null')
            entry === null ? null : nodes.indexOf(entry)`,
          'lc-239': 'JSON.stringify(maxSlidingWindow(A, Number(b)))',
          'lc-199': tree + 'JSON.stringify(rightSideView(root))',
          'lc-22': 'JSON.stringify(generateParenthesis(Number(a)))',
          'lc-704': 'search(A, Number(b))',
          'lc-32': 'longestValidParentheses(a)',
          'lc-69': 'mySqrt(Number(a))',
          'lc-148': links('sortList(list(A))'),
          'lc-141': cycle + 'hasCycle(root)',
          'lc-56': "JSON.stringify(merge(a.split('/').map(row => row.split(',').map(Number))))",
          'lc-415': 'addStrings(a,b)',
          'lc-72': 'minDistance(a,b)',
          'lc-42': 'trap(A)',
          'lc-1143': 'longestCommonSubsequence(a,b)',
          'lc-160': `const cons = (xs, tail) => xs.reduceRight((next, val) => ({next, val}), tail)
            const common = cons(c ? c.split(',').map(Number) : [], null)
            const node = getIntersectionNode(cons(A, common), cons(B, common))
            if (node !== common) throw new Error('返回值必须是共用节点本身或 null')
            node?.val ?? null`,
          'lc-19': links('removeNthFromEnd(list(A), Number(b))'),
          'lc-82': links('deleteDuplicates(list(A))'),
          'lc-93': 'JSON.stringify(restoreIpAddresses(a))',
          'lc-1': 'JSON.stringify(twoSum(A, Number(b)))',
          'lc-46': 'JSON.stringify(permute(A))',
          'lc-121': 'maxProfit(A)',
          'lc-300': 'lengthOfLIS(A)',
          'lc-92': links('reverseBetween(list(A), Number(b), Number(c))'),
          'lc-103': tree + 'JSON.stringify(zigzagLevelOrder(root))',
          'lc-236': tree + 'lowestCommonAncestor(root, nodes.get(Number(b)), nodes.get(Number(c))).val',
          'lc-23': links("mergeKLists(a ? a.split('/').map(s => s === '#' ? null : list(s.split(',').map(Number))) : [])"),
          'lc-54': "JSON.stringify(spiralOrder(a.split('/').map(s => s.split(',').map(Number))))",
          'lc-143': links('(() => { const head = list(A); reorderList(head); return head })()'),
          'lc-146': `const cache = new LRUCache(Number(a)); const reads = [];
            for (const op of b.split(' ')) {
              const [key, value] = op.split('=').map(Number)
              if (value === undefined) reads.push(cache.get(key))
              else cache.put(key, value)
            }
            JSON.stringify(reads)`,
          'lc-215': 'findKthLargest(A, Number(b))',
          'lc-25': links('reverseKGroup(list(A), Number(b))'),
          'lc-15': 'JSON.stringify(threeSum(A))',
          'lc-53': 'maxSubArray(A)',
          'lc-5': 'longestPalindrome(a)',
          'lc-200': "numIslands(a.split('/').map(s => [...s]))",
          'lc-21': links('mergeTwoLists(list(A), list(B))'),
          'lc-102': tree + 'JSON.stringify(levelOrder(root))',
          'lc-33': 'search(A, Number(b))',
          'lc-3': 'lengthOfLongestSubstring(a)',
          'lc-20': 'isValid(a)',
          'lc-165': 'compareVersion(a, b)',
          'lc-88': 'const out = A.concat(B.map(() => 0)); merge(out, A.length, B, B.length); out.join(",")',
          'lc-206': links('reverseList(list(A))'),
        };
        const parse = (v: string) => v ? v.split(',').map(Number) : [];
        const expected = runInNewContext(q.code + '\n' + calls[q.id], { a, b, c, A: parse(a), B: parse(b) }, { timeout: 1000 });
        expect(result).toBe(String(expected));
        expect(frames.length).toBeGreaterThan(1);
        for (const frame of frames) {
          expect(frame.first).toBeGreaterThan(0);
          expect(frame.last).toBeGreaterThanOrEqual(frame.first);
          expect(frame.last).toBeLessThanOrEqual(lines.length);
          expect(frame.why.length).toBeGreaterThan(5);
          for (const row of frame.rows) {
            if (row.tags) expect(row.tags).toHaveLength(row.cells.length);
            if (row.cut !== undefined) {
              expect(row.cut).toBeGreaterThanOrEqual(0);
              expect(row.cut).toBeLessThanOrEqual(row.cells.length);
            }
            if (row.path) {
              expect(new Set(row.path).size).toBe(row.path.length);
              row.path.forEach((pos, i, path) => {
                expect(row.cells[pos]).not.toBe('·');
                if (i) expect(Math.floor((Math.max(pos, path[i - 1]) - 1) / 2)).toBe(Math.min(pos, path[i - 1]));
              });
            }
            for (const i of [...(row.focus ?? []), ...(row.marked ?? [])]) expect(row.cells[i]).toBeTruthy();
          }
        }
      }
    });
  }
  it('整条路径和单边返回值不同，右边缺层时仍可看见左边', () => {
    const full = buildTrace(find('lc-124'), ['-3,9,20,#,#,15,7']);
    expect(full.frames.at(-1)?.rows[0].path).toEqual([5,2,6]);
    expect(full.frames.find(f => f.variables.gain === 35)).toMatchObject({ variables: { best: 42 }, rows: [{ path: [2,5] }] });
    expect(buildTrace(find('lc-124'), ['-5,-4,-2']).result).toBe('-2');
    const right = buildTrace(find('lc-199'), ['1,2,3,#,5']);
    expect(right.frames.at(-1)?.rows[0].marked).toEqual([0,2,4]);
    expect(right.result).toBe('[1,3,5]');
  });

  it('中位数切点总数不变，严格查找包含最后一格，平方根保留最后可行值', () => {
    const median = buildTrace(find('lc-4'), ['1,2','3,4,5']);
    expect(median.frames.filter(f => 'i' in f.variables).map(f => f.rows.map(r => r.cut))).toEqual([[1,2],[2,1]]);
    expect(median.result).toBe('3');
    expect(buildTrace(find('lc-4'), ['5,7','1,2,3,4']).result).toBe('3.5');
    expect(buildTrace(find('lc-704'), ['1,2','2']).result).toBe('1');
    for (let x = 0; x <= 36; x++) expect(buildTrace(find('lc-69'), [String(x)]).result).toBe(String(Math.floor(Math.sqrt(x))));
  });

  it('入口可能不是首次相遇点，拆成两半之后不能丢节点', () => {
    const loop = buildTrace(find('lc-142'), ['3,2,0,-4','1']);
    expect(loop.frames.find(f => f.title.includes('追上了'))?.rows[0].focus).toEqual([3]);
    expect(loop.frames.at(-1)?.rows[0].focus).toEqual([1]);
    const sort = buildTrace(find('lc-148'), ['4,2,1,3']);
    expect(sort.frames.find(f => f.title.includes('断开成两段'))?.rows.map(r => r.cells)).toEqual([['4','2'],['1','3']]);
    expect(sort.result).toBe('1,2,3,4');
  });

  it('相同的数保留较晚下标，过期队首离开窗口', () => {
    const same = buildTrace(find('lc-239'), ['2,2,1','2']);
    expect(same.frames.at(-1)?.rows[1].tags).toEqual(['1','2']);
    const slide = buildTrace(find('lc-239'), ['3,1,2,0,4','3']);
    expect(slide.frames.find(f => f.title.includes('过期的'))?.rows[1].cells).toEqual(['2']);
    expect(slide.result).toBe('[3,2,4]');
  });

  it('生成只扩展合法前缀，最长有效段不能跨过多余的右括号', () => {
    const gen = buildTrace(find('lc-22'), ['3']);
    expect(JSON.parse(gen.result)).toHaveLength(5);
    for (const frame of gen.frames) {
      const seq = frame.rows[0].cells.join('');
      expect(seq.split(')').length).toBeLessThanOrEqual(seq.split('(').length);
    }
    const broken = buildTrace(find('lc-32'), ['())()']);
    expect(broken.frames.some(f => f.variables['新边界'] === 2)).toBe(true);
    expect(broken.frames.find(f => f.title.includes('下标 2 是右'))?.why).toContain('只剩边界');
    expect(broken.result).toBe('2');
    expect(buildTrace(find('lc-32'), ['()()']).result).toBe('4');
  });

  it('验证缓存刷新和分组反转中的中间状态', () => {
    const cache = buildTrace(find('lc-146'), ['2', '1=7 2=8 1 3=9 2']);
    expect(cache.frames.find(f => f.title === '命中，返回 7')?.rows[0].cells).toEqual(['1', '2']);
    expect(cache.frames.at(-1)?.rows[0].cells).toEqual(['3', '1']);
    expect(cache.result).toBe('[7,-1]');
    const group = buildTrace(find('lc-25'), ['1,2,3,4,5', '2']);
    const cut = group.frames.find(f => f.title === '改成 1 → 3')!;
    expect(cut.rows.map(row => row.cells)).toEqual([['1', '3'], ['2', '3']]);
    expect(group.lines[cut.first - 1].trim()).toBe('curr.next = prev');
    expect(group.result).toBe('2,1,4,3,5');
  });
  it('图中按空间位置而非数值区分树节点和已访问格', () => {
    const levels = buildTrace(find('lc-102'), ['1,2,2,#,3']);
    expect(levels.frames.filter(f => f.title === '读到 2').map(f => f.rows[0].focus)).toEqual([[1], [2]]);
    expect(levels.result).toBe('[[1],[2,2],[3]]');
    const grid = buildTrace(find('lc-200'), ['11/11']);
    expect(grid.frames[0].rows[0].cells).toEqual(['1', '1']);
    expect(grid.frames.at(-1)?.rows.every(row => row.cells.every(c => c === '✓'))).toBe(true);
    expect(grid.result).toBe('1');
  });
  it('移动和交换时展示本次操作后的值', () => {
    const select = buildTrace(find('lc-215'), ['1,3,5','2']);
    const swapped = select.frames.find(f => f.title === 'i 仍是 0')!;
    expect(swapped.rows[0].cells).toEqual(['5','3','1']);
    expect(swapped.variables).toMatchObject({ i: 0, hi: 1, pivot: 3 });
    expect(buildTrace(find('lc-33'), ['4,5,6,7,0,1,2','0']).frames.some(f => f.variables.left === 4)).toBe(true);
    expect(buildTrace(find('lc-15'), ['-1,0,1,2,-1,-4']).result).toBe('[[-1,-1,2],[-1,0,1]]');
    expect(buildTrace(find('lc-53'), ['-4,-1,-2']).result).toBe('-1');
    expect(buildTrace(find('lc-5'), ['abba']).result).toBe('abba');
    const merged = buildTrace(find('lc-21'), ['1,2','1,3']);
    expect(merged.result).toBe('1,1,2,3');
    expect(merged.lines[merged.frames[2].first - 1].trim()).toBe('tail.next = a');
    expect(merged.lines[merged.frames.at(-2)!.first - 1].trim()).toBe('tail.next = a || b');
  });
  it('abba 不回退，链表先保存再改箭头，两个指针各自移动', () => {
    const { frames } = buildTrace(find('lc-3'), ['abba']);
    expect(frames.find(f => f.first === 9 && f.variables.right === 3)?.variables).toMatchObject({ left: 2, prev: 0 });
    const change = frames.findIndex(f => f.first === 10);
    expect(frames[change - 1]).toMatchObject({ first: 9, last: 9, variables: { left: 0, prev: 1 } });
    expect(frames[change]).toMatchObject({ first: 10, variables: { left: 2, prev: 1 } });
    const reverse = buildTrace(find('lc-206'), ['1,2,3']).frames;
    expect(reverse.slice(1, 5).map(f => f.last)).toEqual([7, 8, 9, 10]);
    expect(reverse[1].rows[1].cells).toEqual(['1', '2', '3', '∅']);
    expect(reverse[2].rows.map(r => r.cells)).toEqual([['1', '∅'], ['2', '3', '∅']]);
    expect(reverse[2].variables).toEqual({ prev: '∅', curr: '1', next: '2' });
    expect(reverse[3].variables).toEqual({ prev: '1', curr: '1', next: '2' });
    expect(reverse[4].variables).toEqual({ prev: '1', curr: '2', next: '2' });
  });
  it('覆盖先写后移、错配立即返回、缺段补 0', () => {
    const merge = buildTrace(find('lc-88'), ['2,5', '1,4']).frames;
    expect(merge[2].rows[0].cells).toEqual(['2', '5', '·', '5']);
    expect(merge.slice(2, 5).map(f => [f.first, f.variables.i, f.variables.write])).toEqual([[8, 1, 3], [9, 0, 3], [14, 0, 2]]);
    const brackets = buildTrace(find('lc-20'), ['([)]']).frames;
    expect(brackets.at(-1)).toMatchObject({ first: 10, variables: { need: '(', '弹出': '[' } });
    const versions = buildTrace(find('lc-165'), ['1.02', '1.2.1']).frames;
    expect(versions.at(-1)).toMatchObject({ first: 10, variables: { i: 2, x: 0, y: 1 } });
  });
  it('判环先走再比，相交要共用对象，即使值一样也不合并', () => {
    const single = buildTrace(find('lc-141'), ['2', '0']);
    expect(single.frames[0].rows[0]).toMatchObject({ marked: [0], tags: ['慢快'] });
    expect(single.frames.at(-1)?.title).toContain('追上');
    expect(buildTrace(find('lc-141'), ['1,2,2', '-1']).result).toBe('false');
    const cross = buildTrace(find('lc-160'), ['4,8', '8', '5,7']);
    expect(cross.frames.at(-1)?.rows[2].tags).toEqual(['pq','']);
    expect(buildTrace(find('lc-160'), ['8','8','']).result).toBe('null');
  });

  it('删除目标时前驱位置正确，连续重复组不会漏掉', () => {
    const tail = buildTrace(find('lc-19'), ['1,2,3,4,5','2']);
    expect(tail.frames.at(-3)?.rows[0].tags).toEqual(['','','','慢','删','']);
    const dup = buildTrace(find('lc-82'), ['1,1,2,2,3']);
    expect(dup.frames.filter(f => f.title.includes('跳过一个')).map(f => f.variables.pre)).toEqual(['虚','虚','虚','虚']);
    expect(dup.result).toBe('3');
  });

  it('编辑距离取更小的代价，公共子序列保留较长的一边', () => {
    const edit = buildTrace(find('lc-72'), ['ab','ac']);
    expect(edit.frames.at(-2)?.rows[1].marked).toEqual([1]);
    expect(edit.frames.at(-1)?.rows.map(r => r.cells.join(''))).toEqual(['012','101','211']);
    expect(buildTrace(find('lc-72'), ['abc','']).result).toBe('3');
    const sub = buildTrace(find('lc-1143'), ['abc','ac']);
    expect(sub.frames.at(-2)?.rows[2].marked).toEqual([1]);
    expect(sub.result).toBe('2');
  });

  it('区间相接不分开、嵌套不缩短，水量按低墙算，进位不漏', () => {
    const ranges = buildTrace(find('lc-56'), ['4,9/1,5/2,3/0,1']);
    expect(ranges.result).toBe('[[0,9]]');
    expect(ranges.frames.at(-1)?.rows.at(-1)?.cells).toEqual(['0','9']);
    expect(ranges.frames[0].rows[0].cells).toEqual(['4','9']);
    const rain = buildTrace(find('lc-42'), ['4,2,0,3,2,5']);
    expect(rain.frames.at(-1)?.rows[0].tags).toEqual(['0','2','4','1','2','0']);
    expect(rain.result).toBe('9');
    const sum = buildTrace(find('lc-415'), ['99','1']);
    expect(sum.frames.some(f => f.variables.x === 0 && f.variables.y === 0 && f.variables.carry === 1)).toBe(true);
    expect(sum.result).toBe('100');
  });

  it('每次放段后向下递归，撤销后还可以改走另一条路', () => {
    const ip = buildTrace(find('lc-93'), ['010010']);
    expect(JSON.parse(ip.result)).toEqual(['0.10.0.10', '0.100.1.0']);
    expect(ip.frames.filter(f => f.title.includes('找到第')).map(f => f.rows[0].cells.join('.'))).toEqual(JSON.parse(ip.result));
    expect(ip.frames.at(-1)?.rows[0].cells).toEqual(['·','·','·','·']);
    expect(buildTrace(find('lc-93'), ['256256256256']).result).toBe('[]');
  });

  it('先查再存、拍照再撤销，展示的历史状态不被后续改写', () => {
    const pair = buildTrace(find('lc-1'), ['3,2,4','6']);
    expect(pair.frames.find(f => f.title.includes('还没有'))?.rows[1].cells).toEqual(['·','·','·']);
    expect(pair.result).toBe('[1,2]');
    const order = buildTrace(find('lc-46'), ['1,2,3']);
    expect(order.frames.filter(f => order.lines[f.first - 1].includes('slot ===')).map(f => f.variables.path))
      .toEqual(['[1,2,3]', '[1,3,2]', '[2,1,3]', '[2,3,1]', '[3,1,2]', '[3,2,1]']);
    expect(order.frames.at(-1)?.rows[1].cells).toEqual(['·','·','·']);
  });

  it('利润不能倒着算，严格递增可以跨格，最佳结尾可以在中间', () => {
    const trade = buildTrace(find('lc-121'), ['2,6,1']);
    expect(trade.result).toBe('4');
    expect(trade.frames.at(-1)?.rows[0].focus).toEqual([0,1]);
    const lis = buildTrace(find('lc-300'), ['1,4,2,3,0']);
    expect(lis.frames.at(-1)?.rows[1].cells).toEqual(['1','2','2','3','1']);
    expect(lis.result).toBe('3');
    expect(buildTrace(find('lc-300'), ['2,2,2']).result).toBe('1');
  });

  it('每轮头插保留后继，奇数条链保留落单项，交织后中点只用一次', () => {
    const segment = buildTrace(find('lc-92'), ['1,2,3,4,5','2','4']);
    expect(segment.frames.filter(f => segment.lines[f.first - 1].trim() === 'pre.next = move')
      .map(f => f.rows[0].cells.join(''))).toEqual(['13245', '14325']);
    const lists = buildTrace(find('lc-23'), ['1,4/2/3,5']);
    expect(lists.frames.find(f => f.title.includes('没有搭档'))?.rows.map(row => row.cells.join(''))).toEqual(['124','35']);
    expect(lists.result).toBe('1,2,3,4,5');
    expect(buildTrace(find('lc-143'), ['1,2,3,4,5']).result).toBe('1,5,2,4,3');
  });

  it('锯齿输出不乱孩子顺序，公共祖先可以是目标节点自己', () => {
    const zig = buildTrace(find('lc-103'), ['1,2,3,4,5,#,6']);
    expect(zig.frames.some(f => f.variables.values === '[3,2]' && f.variables.next === '[4,5,6]')).toBe(true);
    expect(zig.result).toBe('[[1],[3,2],[4,5,6]]');
    const parent = buildTrace(find('lc-236'), ['3,5,1,6,2,0,8','5','2']);
    expect(parent.result).toBe('5');
    expect(parent.frames.at(-1)?.rows[0].focus).toEqual([1]);
  });

  it('螺旋读的是坐标，重复数、单行和单列不会漏格或重复读', () => {
    for (let m = 1; m <= 3; m++) for (let n = 1; n <= 4; n++) {
      const grid = Array(m).fill(Array(n).fill(0).join(',')).join('/');
      const { frames } = buildTrace(find('lc-54'), [grid]);
      const coords = frames.flatMap(f => f.rows.flatMap((row, i) => row.focus?.map(j => [i,j].join(',')) ?? []));
      expect(coords).toHaveLength(m * n);
      expect(new Set(coords).size).toBe(m * n);
    }
    expect(buildTrace(find('lc-54'), ['1,2,3/4,5,6/7,8,9']).result).toBe('[1,2,3,6,9,8,7,4,5]');
  });

  it('拒绝有多组解、同一节点、链表倒序和非法矩阵', () => {
    expect(exampleError('lc-1', ['1,1,1','2'])).toBeTruthy();
    expect(exampleError('lc-236', ['1,2,3','2','2'])).toBeTruthy();
    expect(exampleError('lc-236', ['1,02,2','1','2'])).toBeTruthy();
    expect(exampleError('lc-23', ['2,1/#'])).toBeTruthy();
    expect(exampleError('lc-54', ['0,1/2,'])).toBeTruthy();
  });

  it('拒绝无序数组、越界输入和失效的语句定位', () => {
    for (const [id, inputs] of Object.entries({
      'lc-124': ['#'], 'lc-4': ['2,1',''], 'lc-142': ['2,3','2'], 'lc-239': ['3,4','0'],
      'lc-199': ['1,#,2,3'], 'lc-22': ['4'], 'lc-704': ['1,1','1'], 'lc-32': ['(a)'],
      'lc-69': ['-1'], 'lc-148': ['1,2,3,4,5,6'],
      'lc-141': ['1','1'], 'lc-56': ['3,2/4,5'], 'lc-415': ['02','3'], 'lc-72': ['abcde','ab'],
      'lc-42': ['1,-1,2'], 'lc-1143': ['','b'], 'lc-160': ['','1',''], 'lc-19': ['1,2','3'],
      'lc-82': ['3,2,1'], 'lc-93': ['1.2.3.4'],
      'lc-1': ['3,2','6'], 'lc-46': ['1,1'], 'lc-121': ['2,-1'], 'lc-300': [''],
      'lc-92': ['1,2','2','1'], 'lc-103': ['1,#,2,3'], 'lc-236': ['1,2,3','1','4'],
      'lc-23': ['1,2/4,3'], 'lc-54': ['1,2/3'], 'lc-143': ['0,1'],
      'lc-146': ['0', '1=0'], 'lc-215': ['1,2', '3'], 'lc-25': ['2,1', '0'], 'lc-15': ['1,2'],
      'lc-53': [''], 'lc-5': [''], 'lc-200': ['01/1'], 'lc-21': ['2,1', ''], 'lc-102': ['1,#,2,3'],
      'lc-33': ['2,1,3', '1'], 'lc-3': ['abcdefgh'], 'lc-88': ['2,1', '3'], 'lc-20': ['[a]'], 'lc-165': ['1..2', '1'], 'lc-206': ['1,,2'],
    })) expect(exampleError(id, inputs)).toBeTruthy();
    expect(() => buildTrace({ ...find('lc-3'), code: 'return 0' }, ['a'])).toThrow('无法定位语句');
  });
});
