import { useId } from 'react';
import type { DiagramRow } from '../domain/model';

// 两条链只画一份公共尾段。换头时只移动 p、q 标记，连线本身不变。
export function PointerDiagram({ rows }: { rows: DiagramRow[] }) {
  const arrow = useId();
  const cycle = rows[0].kind === 'cycle';
  const count = (r: DiagramRow) => r.cells[0] === '·' || r.cells[0] === '∅' ? 0 : r.cells.length;
  const prefix = cycle ? count(rows[0]) : Math.max(count(rows[0]), count(rows[1]));
  const total = prefix + (cycle ? 0 : count(rows[2]));
  const gap = 49;
  const start = 145 - (total - 1) * gap / 2;
  const junction = start + prefix * gap;
  const back = rows[0].marked?.[0];
  const label = rows.map(r => r.label + ' ' + (count(r) ? r.cells.map((v, i) =>
    v + (r.tags?.[i] ? '（' + r.tags[i] + '）' : '')).join('、') : '空')).join('。');
  return (
    <svg className="walk-graph" viewBox="0 0 290 114" role="img" aria-label={label +
      (cycle ? back === undefined ? '，无回边' : '，尾部接到下标 ' + back : '')}>
      <defs>
        <marker id={arrow} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
          <path d="M0 0 L6 3 L0 6Z" fill="var(--ink-2)" />
        </marker>
      </defs>
      {rows.map((r, k) => {
        const len = count(r);
        const x = k === 2 ? junction : junction - len * gap;
        const y = cycle ? 44 : [32, 92, 62][k];
        const joins = !cycle && k !== 2 && count(rows[2]) > 0;
        const edge = (d: string) => <path className="walk-edge" d={d} markerEnd={'url(#' + arrow + ')'} />;
        return (
          <g key={r.label}>
            {!cycle && k < 2 && <text x={x - 31} y={y + 4}>{r.label}</text>}
            {cycle && !len && <text x="145" y="60">空链表</text>}
            {joins && edge('M' + (len ? junction - gap + 14 : x - 23) + ' ' + y + ' L' + (junction - 14) + ' ' + (k ? 70 : 54))}
            {r.cells.slice(0, len).map((value, i) => {
              const cx = x + i * gap;
              return (
                <g key={i} transform={'translate(' + cx + ' ' + y + ')'}>
                  {i + 1 < len && edge('M15 0 H32')}
                  <g className="walk-node" data-active={r.focus?.includes(i) || undefined}>
                    <circle r="14" />
                    <text y="4.5">{value}</text>
                  </g>
                  <text className="walk-note" y="-19">{r.tags?.[i]}</text>
                  {cycle && <text className="walk-index" y="30">{i}</text>}
                </g>
              );
            })}
            {cycle && len > 0 && (back === undefined
              ? <>{edge('M' + (junction - gap + 14) + ' 44 h16')}<text x={junction - 8} y="48">∅</text></>
              : edge('M' + (junction - gap + 14) + ' 44 h11 q8 0 8 9 V87 q0 9 -9 9 H' +
                (start + back * gap + 19) + ' q-9 0 -9 -9 V58'))}
          </g>
        );
      })}
    </svg>
  );
}

export function RainDiagram({ row }: { row: DiagramRow }) {
  const [left, right] = row.marked ?? [];
  const dx = 246 / row.cells.length;
  const width = Math.min(40, dx - 4);
  const label = row.cells.map((v, i) => '第 ' + (i + 1) + ' 列高 ' + v +
    (row.tags?.[i] === '·' ? '，待计算' : '，水量 ' + row.tags?.[i])).join('。');
  return (
    <svg className="walk-graph" viewBox="0 0 270 118" role="img" aria-label={label}>
      {Array.from({ length: 7 }, (_, i) => (
        <line key={i} x1="10" x2="260" y1={88 - i * 11} y2={88 - i * 11} stroke="var(--line)" />
      ))}
      {row.cells.map((v, i) => {
        const height = Number(v) * 11;
        const water = row.tags?.[i] === '·' ? 0 : Number(row.tags?.[i]) * 11;
        const marker = (i === left ? 'L' : '') + (i === right ? 'R' : '');
        return (
          <g key={i} transform={'translate(' + (12 + (i + 0.5) * dx) + ' 0)'}>
            {row.focus?.includes(i) && <rect x={-width / 2 - 1} width={width + 2} y="21" height="92" rx="5"
              stroke="var(--mark)" strokeDasharray="3 2" fill="var(--lesson-tint)" />}
            <rect x={-width / 2} width={width} y={88 - height} height={height} fill="var(--ink-2)" rx="2" />
            {water > 0 && <>
              <rect x={-width / 2} width={width} y={88 - height - water} height={water} fill="var(--focus)" opacity=".58" />
              <line x1={-width / 2} x2={width / 2} y1={88 - height - water} y2={88 - height - water} stroke="var(--mark)" strokeWidth="2" />
            </>}
            <text className="walk-note" y="15">{marker}</text>
            <text y="105">{v}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function PrefixTable({ rows }: { rows: DiagramRow[] }) {
  return (
    <table className="walk-table" aria-label="前缀表，行是 a，列是 b">
      <thead>
        <tr><th>a＼b</th>{rows[0].tags?.map((tag, i) => <th key={i} scope="col">{tag}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            <th scope="row">{row.label}</th>
            {row.cells.map((value, j) => (
              <td key={j} data-focus={row.focus?.includes(j) || undefined} data-marked={row.marked?.includes(j) || undefined}
                aria-label={value + (row.focus?.includes(j) ? ' 当前格' : row.marked?.includes(j) ? ' 参考格' : '')}>
                {value}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// 所有线段和合并结果共用刻度。两个端点相等时，仅显示一个实心点。
export function IntervalDiagram({ rows }: { rows: DiagramRow[] }) {
  const x = (n: number) => 50 + n * 24;
  const end = rows.length - 1;
  const height = 50 + end * 17;
  const label = rows.map(r => r.label + ' ' + r.cells.map((v, i) => i % 2 ? '到' + v : v).join(' ')).join('。');
  return (
    <svg className="walk-graph" viewBox={'0 0 280 ' + height} role="img" aria-label={label}>
      {Array.from({ length: 10 }, (_, i) => (
        <g key={i}>
          <text className="walk-index" x={x(i)} y="13">{i}</text>
          <line x1={x(i)} x2={x(i)} y1="18" y2={height - 4} stroke="var(--line-strong)" strokeDasharray="2 3" />
        </g>
      ))}
      <line x1="4" x2="275" y1={height - 23} y2={height - 23} stroke="var(--line-strong)" />
      {rows.map((row, i) => {
        const active = i === end || row.focus?.length;
        const y = i === end ? height - 10 : 29 + i * 17;
        return (
          <g key={i} fill={active ? 'var(--focus)' : 'var(--ink-3)'}>
            <text className={active ? 'walk-note' : 'walk-index'} x="20" y={y + 4}>{row.label}</text>
            {row.cells.map((v, j) => {
              if (v === '·' || j % 2) return null;
              const start = x(Number(v)), finish = x(Number(row.cells[j + 1]));
              return (
                <g key={j}>
                  <rect x={start} y={y - 2} width={finish - start} height="4" />
                  <circle cx={start} cy={y} r="4" />
                  <circle cx={finish} cy={y} r="4" />
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
