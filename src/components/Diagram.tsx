import { IntervalDiagram, PartitionDiagram, PointerDiagram, PrefixTable, RainDiagram, SquareDiagram } from './WalkDiagrams';
import type { DiagramRow } from '../domain/model';

// 演示最多三层，以完全二叉树的位置放节点，缺孩子时仍保留左右关系。
function TreeDiagram({ row, mistake }: { row: DiagramRow; mistake: boolean }) {
  const x = [130, 66, 194, 34, 98, 162, 226];
  const y = [17, 57, 57, 97, 97, 97, 97];
  const label = row.cells.map((v, i) => v === '·' ? '空' : v + (row.focus?.includes(i) ? '（正在读）' : row.marked?.includes(i) ? '（已标记）' : ''));
  // 按位置连起路径，节点值相同也不会把另一侧的分支一起点亮。
  const path = row.path ?? [];
  const route = path.length ? '。当前路径 ' + path.map(i => row.cells[i]).join(' 到 ') : '';
  return (
    <div className="algo-diagram algo-tree" data-mistake={mistake || undefined}>
      {row.cells[0] === '·' ? '空树' : (
        <svg viewBox="0 0 260 114" role="img" aria-label={'从上到下，逐层从左到右 ' + label.join('、') + route}>
          {row.cells.map((value, i) => {
            if (!i || value === '·') return null;
            const parent = Math.floor((i - 1) / 2);
            const active = path.includes(i) && path.includes(parent);
            return <line key={i} data-active={active || undefined} x1={x[parent]} y1={y[parent]} x2={x[i]} y2={y[i]} />;
          })}
          {row.cells.map((value, i) => value !== '·' && (
            <g key={i} transform={'translate(' + x[i] + ' ' + y[i] + ')'}
              data-marked={row.marked?.includes(i) || undefined} data-focus={row.focus?.includes(i) || undefined}>
              <circle r="14" />
              <text textAnchor="middle" y="4">{value}</text>
              {row.focus?.includes(i) && <path d="M -6 9 H 6" />}
            </g>
          ))}
        </svg>
      )}
    </div>
  );
}

function GridDiagram({ rows, mistake }: { rows: DiagramRow[]; mistake: boolean }) {
  function cellLabel(row: DiagramRow, y: number, x: number, value: string) {
    if (row.kind === 'matrix') {
      // 与讲解中的行列序号一致。代码和变量面板仍展示从 0 开始的下标。
      const state = row.focus?.includes(x) ? '，正在读' : row.marked?.includes(x) ? '，已读' : '';
      return '第 ' + (y + 1) + ' 行第 ' + (x + 1) + ' 列，' + value + state;
    }
    return '第 ' + row.label + ' 行第 ' + x + ' 列，' + (value === '✓' ? '已访问' : value === '0' ? '水' : '陆地');
  }
  return (
    <div className="algo-diagram algo-land" data-mistake={mistake || undefined}>
      {rows.map((row, y) => (
        <div key={row.label} className="algo-land-row">
          {row.cells.map((value, i) => (
            <span key={i} className="algo-cell" data-water={(row.kind === 'land' && value === '0') || undefined}
              data-marked={row.marked?.includes(i) || value === '✓' || undefined} data-focus={row.focus?.includes(i) || undefined}
              role="img" aria-label={cellLabel(row, y, i, value)}>
              {value}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

export function Diagram({ rows, mistake = false }: { rows: DiagramRow[]; mistake?: boolean }) {
  const kind = rows[0]?.kind;
  if (kind && ['cycle', 'join', 'rain', 'dp', 'interval', 'partition', 'square'].includes(kind)) {
    return (
      <div className="algo-diagram algo-walk" data-mistake={mistake || undefined}>
        {kind === 'partition' && <PartitionDiagram rows={rows} />}
        {kind === 'square' && <SquareDiagram row={rows[0]} />}
        {kind === 'dp' && <PrefixTable rows={rows} />}
        {kind === 'rain' && <RainDiagram row={rows[0]} />}
        {kind === 'interval' && <IntervalDiagram rows={rows} />}
        {(kind === 'cycle' || kind === 'join') && <PointerDiagram rows={rows} />}
      </div>
    );
  }
  if (rows[0]?.kind === 'tree') return <TreeDiagram row={rows[0]} mistake={mistake} />;
  if (rows[0]?.kind === 'land' || rows[0]?.kind === 'matrix') return <GridDiagram rows={rows} mistake={mistake} />;
  // 同一张图中的数组、链表用同样宽度的格子，短行不会把单个节点拉长。
  const columns = Math.max(4, ...rows.map(row => row.cells.length));
  return (
    <div className="algo-diagram" data-mistake={mistake || undefined}>
      {rows.map(row => (
        <div key={row.label} className="algo-row">
          <span className="algo-label">{row.label}</span>
          <div className="algo-strip" style={{ gridTemplateColumns: 'repeat(' + columns + ', minmax(0, 1fr))' }} data-linked={row.linked || undefined}>
            {row.cells.map((value, i) => (
              <div key={i} className="algo-slot">
                <span
                  className="algo-cell"
                  data-empty={value === '·' || undefined}
                  data-marked={row.marked?.includes(i) || undefined}
                  data-focus={row.focus?.includes(i) || undefined}
                >
                  {value}
                </span>
                {row.tags && <span className="algo-tag">{row.tags[i]}</span>}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
