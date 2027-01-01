"use client";
import { useState } from "react";
import { count, day, plural } from "./format";
import { cx } from "./ui";

/** A round number at or above the highest value. */
function top(max: number): number {
  if (max <= 4) return 4;
  const size = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 5, 10].map((n) => n * size).find((n) => n >= max && n % 2 === 0) ?? 10 * size;
}
/** One bar for each day. The whole plot is one control: point at a day, touch it, or use the arrow keys. */
export function DayBars({ days, unit }: { days: Array<{ day: string; count: number }>; unit: string }) {
  const [at, setAt] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const sum = days.reduce((n, d) => n + Number(d.count), 0);
  const high = top(Math.max(0, ...days.map((d) => Number(d.count))));
  const chosen = at === null ? undefined : days[at];
  const last = days.length - 1;
  const move = (e: React.KeyboardEvent) => {
    const to = { ArrowLeft: (at ?? last) - 1, ArrowDown: (at ?? last) - 1, ArrowRight: (at ?? last) + 1, ArrowUp: (at ?? last) + 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setAt(Math.min(last, Math.max(0, to)));
  };
  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <p className="text-muted">
          {chosen ? (
            <>
              <span className="font-medium text-ink">{plural(Number(chosen.count), unit)}</span> on {day(chosen.day)}
            </>
          ) : (
            <>
              <span className="font-medium text-ink">{plural(sum, unit)}</span> in {days.length} days
            </>
          )}
        </p>
        <button type="button" aria-pressed={table} onClick={() => setTable(!table)} className="text-[13px] text-muted underline underline-offset-4 hover:text-ink">
          {table ? "Show as bars" : "Show as table"}
        </button>
      </div>
      {table ? (
        <div className="max-h-52 overflow-y-auto" tabIndex={0} role="region" aria-label="Values">
          <table className="w-full">
            <tbody>
              {days.map((d) => (
                <tr key={d.day} className="border-b border-line last:border-0">
                  <th scope="row" className="py-1 text-left font-normal text-muted">
                    {day(d.day)}
                  </th>
                  <td className="py-1 pr-2 text-right">{count(d.count)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
          <div aria-hidden className="flex h-40 flex-col justify-between text-right text-xs leading-none text-muted">
            <span className="-translate-y-1/2">{count(high)}</span>
            <span>{count(high / 2)}</span>
            <span className="translate-y-1/2">0</span>
          </div>
          <div className="relative h-40 bg-[linear-gradient(var(--line),var(--line)),linear-gradient(var(--line),var(--line))] bg-[length:100%_1px] bg-[position:0_0,0_50%] bg-no-repeat" onPointerLeave={() => setAt(null)}>
            <div
              role="slider"
              tabIndex={0}
              aria-label={`New ${unit}s on each day`}
              aria-valuemin={1}
              aria-valuemax={days.length}
              aria-valuenow={(at ?? last) + 1}
              aria-valuetext={days[at ?? last] && `${day(days[at ?? last]!.day)}: ${plural(Number(days[at ?? last]!.count), unit)}`}
              onKeyDown={move}
              onFocus={() => setAt((now) => now ?? last)}
              onBlur={() => setAt(null)}
              className="flex h-full items-end border-b border-line-strong"
            >
              {days.map((d, i) => (
                <div key={d.day} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)} className="flex h-full min-w-0 flex-1 items-end justify-center px-px">
                  <span
                    className={cx("grow-up w-full max-w-5 rounded-t bg-linear-to-t from-gold to-mark-end transition-opacity duration-200", at !== null && at !== i && "opacity-40")}
                    style={{ height: `${(Number(d.count) / high) * 100}%`, animationDelay: `${i * 12}ms` }}
                  />
                </div>
              ))}
            </div>
          </div>
          <div aria-hidden className="col-start-2 mt-2 flex justify-between text-xs text-muted">
            {[0, Math.floor(days.length / 2), days.length - 1].map((i) => days[i] && <span key={i}>{day(days[i].day)}</span>)}
          </div>
        </div>
      )}
    </div>
  );
}
/** Parts of a whole, one row each, so that every part has its name and number beside it. */
export function PartRows({ parts, text = (value) => count(Number(value)) }: { parts: Array<{ label: string; value: bigint; note?: string }>; text?: (value: bigint) => string }) {
  const sum = parts.reduce((n, p) => n + (p.value > 0n ? p.value : 0n), 0n);
  return (
    <ul className="grid gap-3.5">
      {parts.map(({ label, value, note }) => {
        const share = sum && value > 0n ? Number((value * 1000n) / sum) / 10 : 0;
        return (
          <li key={label}>
            <div className="mb-1.5 flex items-baseline justify-between gap-4">
              <span>
                {label}
                {note && <span className="ml-2 text-[13px] text-muted">{note}</span>}
              </span>
              <span className="font-medium whitespace-nowrap">
                {text(value)}
                <span className="ml-2 inline-block w-11 text-right text-[13px] font-normal text-muted">{Math.round(share)}%</span>
              </span>
            </div>
            <div aria-hidden className="h-2 overflow-hidden rounded-full bg-sunken">
              <div className="grow-right h-full rounded-full bg-linear-to-r from-gold to-mark-end" style={{ width: `${share}%`, minWidth: value > 0n ? 4 : 0 }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
