# 数据协议 v1

所有文件为 UTF-8 JSON。`manifest.json` 包含 version: 1、sources（来源文件相对路径）、topics（{topic,file} 数组）。依次读取 topics 的题目数组后连接即可；路径以题库目录为根，禁止目录外引用。每个文件仅收录对应 topic，ID 全库唯一。

题目必填字段：

| 字段 | 含义 |
|---|---|
| id | 稳定的小写英文/数字/连字符 ID，收藏和学习状态的关联键 |
| topic | HTML、CSS、JavaScript、React、Vue、TypeScript、工程化、网络与浏览器、Agent 工程、算法刷题之一 |
| title / prompt | 简明题名 / 明确场景与前提的问题 |
| difficulty | 基础或进阶 |
| answer / points | 非空字符串数组：核心答案 / 延伸边界与追问 |
| sources | 答案参考链接数组，每项 {label,url}，使用 HTTPS |
| origin | 选题出处 {label,url} |

可选 code 为教学代码字符串。新增面经题要求 canonicalKey（稳定知识点键）、interviews（{sourceId,locator} 原帖定位）、review（{status:"verified",checkedAt:"YYYY-MM-DD",scope}）。aliases 为不同问法字符串数组。旧题无新元数据也可以加载。verified 仅表示编辑完成资料核对，不表示形式证明或公司认证。

`interviews.sourceId` 对应 `sources/interviews.json`。该目录每项含 id、company、title、url、author、publishedText、publishedAt（页面未显示完整日期时 null）、role、evidenceLevel:"author-report"、checkedAt、note。不存登录凭证或当前浏览器用户信息。

`curation/updates/` 批次有 version:1、id、checkedAt、baseSha256、changes。add 携完整 question；merge 携旧 id 和 interviews/appendPoints/aliases，不重命名或覆盖原答案。基线由维护脚本按 manifest、分类文件与来源文件的相对路径和原始字节组合生成，不直接对单个 JSON 求摘要。

`--export` 产生独立 JSON：{version:1,topics:[分类名],questions:[完整题目],interviewSources:[完整来源]}。接收方可沿用稳定 ID 和来源关联，不必依赖 App TypeScript 类型或 Vite 插件。

历史第一批批次采用原单文件 SHA-256，保留为审计资料，迁移后不能重新应用；第二批起采用目录组合基线。已应用批次也不可直接重复执行，应以当前基线创建新的增量批次。

## 算法刷题

算法练习以力扣原题为 origin，题号对应稳定 ID（如 lc-3）。必须提供 canonicalKey、review、code 和 lesson。题库选题本身不代表面试记录，不虚构 interviews。sources 保存其他参考资料，answer 为解法推导，points 为易错点和复习问题。

- lesson.quiz 包含 ask、hint、初始 rows 及两个 choices。每项有 text、correct、why 和选择后展示的 rows，只有一项正确。
- lesson.demo 保存输入字段 labels、限制说明 hint、示例 examples（每组与字段等长，第一组为默认输入）和解法对比 comparison。summary 为面试复述，cost 为复杂度与副作用。
- src/domain/algorithmTrace.ts 注册推演，arrayWalks.ts 和 structureWalks.ts 分别维护数组与数据结构题，demoInputs.ts 约束演示输入。按 ID 和输入生成每步状态，通过 code 的语句定位高亮行。修改代码时同步检查演示，npm test 覆盖示例和分支。
- rows 每行用 label 和字符串数组 cells 表示，预留位置用 ·。focus 和 marked 是从 0 开始的下标，分别突出当前操作、已确定的元素。tags 与各格一一对应，linked 为真时显示 next 箭头。kind 为 tree 时用一行最多 7 个完全二叉树槽位，· 表示空。kind 为 land 时每行表示网格的一行，0 是水，1 是陆地，✓ 是已标记的陆地。kind 为 matrix 时每行是数字矩阵的一行，最多 3 行 4 列，等宽，数值为 -9 到 99，0 仍是数字。界面只渲染数据，不执行题库脚本。
- kind 为 interval 时，前几行各是一个闭区间的左右端点，最后一行依次列出合并后的端点对，· 表示尚无结果。
- kind 为 dp 时每行对应一个前缀，第一行 tags 标出列头，marked 为依赖格，focus 为当前格。cycle 用 marked 的唯一位置表示尾部回接点，空数组表示无环。join 的三行依次为 A 独有、B 独有和共用的节点，· 代表空段。rain 的 cells 是柱高，tags 是每格水量或待计算的 ·，marked 表示左右边界。
- tree 可用 path 顺序记录同一条路径经过的节点下标，相邻节点必须直接相连。partition 的两行是升序数组，cut 表示这一行分到左侧的元素个数，合计为总长度的一半向上取整。square 的两个 cells 依次为可用方块数和当前试铺的边长。
