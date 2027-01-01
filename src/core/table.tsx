"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Pages, Result } from "./data";
import { Button, cx, Empty, Load } from "./ui";

export interface Column<T> {
  head: string;
  cell: (row: T) => ReactNode;
  /** Numbers and amounts. */
  right?: boolean;
  /** Left out on narrow screens; the page of the row has it. */
  extra?: boolean;
}
export function DataTable<T>({
  from,
  columns,
  rowKey,
  href,
  empty,
  label,
}: {
  from: Result<T[]> | Pages<T>;
  /** The first one names the row. */
  columns: Array<Column<T> | false>;
  rowKey: (row: T) => string;
  /** Opens the row. The first cell becomes the link. */
  href?: (row: T) => string;
  empty: { title: string; text?: ReactNode; action?: ReactNode };
  label: string;
}) {
  const shown = columns.filter((c) => c !== false);
  const more = "more" in from ? from.more : undefined;
  return (
    <Load from={from}>
      {(rows) =>
        rows.length === 0 ? (
          <Empty title={empty.title} art="lost" action={empty.action}>
            {empty.text}
          </Empty>
        ) : (
          <>
            {/* `relative` keeps the hidden texts of the table inside the part that scrolls. */}
            <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label={label}>
              <table className="rows w-full border-collapse text-left">
                <caption className="sr-only">{label}</caption>
                <thead>
                  <tr>
                    {shown.map((c, i) => (
                      <th
                        key={i}
                        scope="col"
                        className={cx("border-b border-line bg-sunken/60 px-5 py-3 text-[13px] font-medium whitespace-nowrap text-muted", c.right && "text-right", c.extra && "hidden xl:table-cell")}
                      >
                        {c.head || <span className="sr-only">Actions</span>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={rowKey(row)} className={cx("group relative border-b border-line transition-colors last:border-0", href && "hover:bg-sunken/60")}>
                      {shown.map((c, i) => (
                        <td key={i} data-label={c.head} className={cx("px-5 py-3.5 align-middle", c.right && "text-right sm:whitespace-nowrap", c.extra && "max-xl:hidden!")}>
                          {i === 0 && href ? (
                            // The link covers the row; other links and buttons in it lie above.
                            <Link href={href(row)} className="font-medium after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4">
                              {c.cell(row)}
                            </Link>
                          ) : (
                            <div className={cx(href && "relative z-10 w-fit max-sm:ml-auto", href && c.right && "ml-auto")}>{c.cell(row)}</div>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {more && (
              <div className="flex justify-center border-t border-line p-3">
                <Button tone="ghost" onClick={more} busy={from.busy}>
                  Load more
                </Button>
              </div>
            )}
          </>
        )
      }
    </Load>
  );
}
