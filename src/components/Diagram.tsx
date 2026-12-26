import type { DiagramRow } from '../domain/model';

export function Diagram({ rows, mistake = false }: { rows: DiagramRow[]; mistake?: boolean }) {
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
