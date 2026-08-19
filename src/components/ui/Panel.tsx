'use client';

/**
 * Panel — handoff §4 "Panels".
 *
 * White card, 1px #E2E8F0 border, radius 7px, border-only elevation. Header row
 * (title + sub, optional right action), body of either a table or a list, and an
 * optional 11px foot carrying the legend or caveat.
 *
 * This renders the prototype's own content vocabulary directly, which is what
 * keeps the screen copy identical to the design.
 */
import type { CSSProperties } from 'react';
import type { Cell, ListItem, Panel as PanelData } from '@/data/types';
import { Action } from './Action';
import { Badge } from './Badge';

function CellView({ cell }: { cell: Cell }) {
  if ('badge' in cell) return <Badge bg={cell.bg} fg={cell.fg}>{cell.badge}</Badge>;
  return (
    <>
      <span style={{ color: cell.color, fontWeight: cell.weight }}>{cell.text}</span>
      {cell.sub ? <span className="mt-[2px] block text-meta text-ink-400">{cell.sub}</span> : null}
    </>
  );
}

function TaskItem({ item }: { item: ListItem }) {
  // Checklist items carry a checkbox; the prototype toggled local state and wrote
  // an audit event. Toggling is a commit-shaped write, so it lives in the
  // initiative screen's client component — here the box reflects state only.
  const hasBox = item.check !== undefined;
  return (
    <li className="flex items-start gap-[10px] border-b border-line-050 py-[9px] last:border-0">
      {hasBox ? (
        <span
          aria-hidden
          className="mt-[1px] grid size-[15px] shrink-0 place-items-center rounded-[4px] border text-[10px] font-bold text-white"
          style={{ borderColor: item.boxBd, backgroundColor: item.boxBg }}
        >
          {item.check}
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span
          className="block text-body font-semibold"
          style={{ color: item.titleColor, textDecoration: item.strike }}
        >
          {item.title}
        </span>
        {item.sub ? <span className="mt-[2px] block text-meta text-ink-400">{item.sub}</span> : null}
      </span>
      {item.badge ? <Badge bg={item.bg ?? '#F1F5F9'} fg={item.fg ?? '#475569'}>{item.badge}</Badge> : null}
    </li>
  );
}

export function Panel({ panel }: { panel: PanelData }) {
  const style: CSSProperties = panel.span === 'span 2' ? { gridColumn: 'span 2' } : {};

  return (
    <section
      className="flex min-w-0 flex-col overflow-hidden rounded-panel border border-line-200 bg-surface"
      style={style}
    >
      <header className="flex items-start justify-between gap-[12px] border-b border-line-100 px-[14px] py-[11px]">
        <div className="min-w-0">
          <h2 className="text-panel font-bold text-ink-900">{panel.title}</h2>
          {panel.sub ? <p className="mt-[3px] text-meta text-ink-400">{panel.sub}</p> : null}
        </div>
        {panel.actionLabel ? (
          <Action
            intent={panel.onAction}
            className="shrink-0 rounded-[5px] border border-[#D8E0E8] px-[9px] py-[5px] text-meta font-semibold text-teal-600 transition-colors duration-200 hover:border-teal-600"
          >
            {panel.actionLabel}
          </Action>
        ) : null}
      </header>

      {panel.hasTable && panel.rows.length > 0 ? (
        <div className="table-scroll">
          <table className="w-full border-collapse text-cell">
            <thead>
              <tr>
                {panel.cols.map((col, i) => (
                  <th
                    key={`${col.label}-${i}`}
                    scope="col"
                    className="border-b border-line-200 px-[14px] py-[7px] text-thead font-bold tracking-[0.4px] whitespace-nowrap text-ink-300 uppercase"
                    style={{ textAlign: col.align }}
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {panel.rows.map((row, ri) => {
                const cells = row.cells.map((cell, ci) => (
                  <td
                    key={ci}
                    className="border-b border-line-050 px-[14px] py-[8px] align-top"
                    style={{
                      textAlign: 'align' in cell ? cell.align : 'left',
                      whiteSpace: ('wrap' in cell ? cell.wrap : 'normal') as CSSProperties['whiteSpace'],
                    }}
                  >
                    <CellView cell={cell} />
                  </td>
                ));

                return row.onClick ? (
                  <TableRowLink key={ri} row={row} cells={cells} />
                ) : (
                  <tr key={ri} style={{ backgroundColor: row.bg }}>{cells}</tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      {panel.hasList && panel.items.length > 0 ? (
        <ul className="px-[14px] py-[4px]">
          {panel.items.map((item, i) => <TaskItem key={`${item.title}-${i}`} item={item} />)}
        </ul>
      ) : null}

      {panel.foot ? (
        <p className="mt-auto border-t border-line-100 bg-surface-alt px-[14px] py-[8px] text-meta text-ink-400">
          {panel.foot}
        </p>
      ) : null}
    </section>
  );
}

/**
 * A clickable table row. The whole row is the target, so the accessible control
 * is a link in the first cell that the row's click delegates to — rather than a
 * `<tr onClick>`, which no keyboard or screen reader can reach (§8 lists this as
 * a gap to close).
 */
function TableRowLink({
  row, cells,
}: { row: PanelData['rows'][number]; cells: React.ReactNode[] }) {
  return (
    <tr
      className="transition-colors duration-200 hover:bg-surface-hover has-focus-visible:bg-surface-hover"
      style={{ backgroundColor: row.bg }}
    >
      <td className="border-b border-line-050 p-0 align-top">
        <Action intent={row.onClick} className="block px-[14px] py-[8px]">
          {row.cells[0] ? <CellView cell={row.cells[0]} /> : null}
        </Action>
      </td>
      {cells.slice(1)}
    </tr>
  );
}

/** Panel grid — 1 or 2 columns per screen, gap 12px (§4). */
export function PanelGrid({
  panels, cols = 1,
}: { panels: PanelData[]; cols?: 1 | 2 }) {
  if (panels.length === 0) return null;
  return (
    <div
      className="grid items-start gap-[12px]"
      style={{ gridTemplateColumns: cols === 2 ? 'repeat(2,minmax(0,1fr))' : 'minmax(0,1fr)' }}
    >
      {panels.map((panel, i) => <Panel key={`${panel.title}-${i}`} panel={panel} />)}
    </div>
  );
}
