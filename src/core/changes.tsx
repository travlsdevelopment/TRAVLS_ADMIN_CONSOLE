"use client";
import type { ReactNode } from "react";
import { cx, None } from "./ui";

export type Row = readonly [label: string, before: ReactNode, after: ReactNode, changed: boolean];
/** Old and new values beside each other. Rows without a change can be left out by the caller. */
export function Changes({ rows, head = ["Now", "New"] }: { rows: Row[]; head?: [string, string] }) {
  if (!rows.length) return <p className="text-muted">Nothing changes.</p>;
  return (
    <div tabIndex={0} role="region" aria-label="Changes" className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full text-left">
        <thead className="bg-sunken text-[13px] text-muted">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">
              <span className="sr-only">What</span>
            </th>
            {head.map((h) => (
              <th key={h} scope="col" className="px-3 py-2 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, before, after, changed], i) => (
            <tr key={i} className="border-t border-line align-top">
              <th scope="row" className="px-3 py-2 font-normal text-muted">
                {label}
              </th>
              <td className="px-3 py-2">{before ?? <None />}</td>
              <td className={cx("px-3 py-2", changed && "bg-gold-soft font-medium")}>
                {after ?? <None />}
                {changed && <span className="sr-only"> (changed)</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
