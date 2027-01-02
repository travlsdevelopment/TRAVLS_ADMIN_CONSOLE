"use client";
import { type ReactNode, useState } from "react";
import type { Row } from "@/core/changes";
import { feeKey, feeOf, feesToSave, isCardFee, onlyRemoved } from "@/core/fees";
import { feeFor, formatMinor, fromCents, percentOf, toBps, toCents } from "@/core/money";
import { Button, Card, cx, Labeled, NOT_ALLOWED, Switch, useUnsaved } from "@/core/ui";
import { OPERATIONS, operationName } from "@/core/words";
import { ANY_OTHER, chargeFor, FeeGroupHead, feeGroups, type FeeRule, feeRows, FeeTable, type NameOf, type Plan } from "./plan";

export const operations = Object.keys(OPERATIONS);
export const cents = (text: string, digits = 18) => {
  const minor = toCents(text);
  return minor !== undefined && minor.length <= digits ? minor : undefined;
};
/** Write an amount, or the reason why it is none. */
export const AMOUNT = "An amount such as 1.50";
export const PERCENT = "0 to 100, two decimals";

export const EditButtons = ({ onUndo, onSave, blocked }: { onUndo: () => void; onSave: () => void; blocked?: string | false }) => (
  <>
    <Button tone="ghost" onClick={onUndo}>
      Undo
    </Button>
    <Button tone="primary" blocked={blocked} onClick={onSave}>
      Check and save
    </Button>
  </>
);
/** A field in a tight grid, with its own label for each row. */
export function Cell({ label, value, error, hint, onChange, before, after, disabled }: { label: string; value: string; error?: string; hint?: ReactNode; onChange: (value: string) => void; before?: string; after?: string; disabled?: boolean }) {
  return (
    <Labeled label={<span className="text-[13px] font-normal text-muted">{label}</span>} error={error} hint={hint}>
      {(props) => (
        <div className="relative">
          {before && <span aria-hidden className="absolute inset-y-0 left-3 flex items-center text-muted">{before}</span>}
          <input {...props} className={cx("field", before && "pl-7", after && "pr-8")} inputMode="decimal" autoComplete="off" disabled={disabled} value={value} onChange={(e) => onChange(e.target.value)} />
          {after && <span aria-hidden className="absolute inset-y-0 right-3 flex items-center text-muted">{after}</span>}
        </div>
      )}
    </Labeled>
  );
}
export function RuleRow({ label, about, on, onSwitch, disabled, children }: { label: string; about?: ReactNode; on: boolean; onSwitch: (on: boolean) => void; disabled?: boolean; children: ReactNode }) {
  return (
    <div className="border-b border-line px-5 py-3 last:border-0">
      <Switch label={label} about={about ?? (on ? undefined : "Not available")} checked={on} disabled={disabled} onChange={onSwitch} />
      {on && <div className="pb-3">{children}</div>}
    </div>
  );
}
export function ExampleAmount({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="flex flex-wrap items-center gap-3 border-b border-line bg-sunken/50 px-5 py-3">
      <span className="text-muted">Examples for an amount of $</span>
      <input className="field w-28" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

interface FeeDraft {
  on: boolean;
  fixed: string;
  percent: string;
  min: string;
  max: string;
}
const feeDraft = (r?: FeeRule): FeeDraft => ({
  on: !!r,
  fixed: r ? fromCents(r.fixedMinor) : "0.00",
  percent: r ? percentOf(r.percentBps) : "0",
  min: r?.minMinor ? fromCents(r.minMinor) : "",
  max: r?.maxMinor ? fromCents(r.maxMinor) : "",
});
function checkFee(operation: string, productId: string | undefined, d: FeeDraft): { rule?: FeeRule; errors: Partial<Record<keyof FeeDraft, string>> } {
  const errors: Partial<Record<keyof FeeDraft, string>> = {};
  const fixed = cents(d.fixed);
  const percentBps = toBps(d.percent);
  const [min, max] = [d.min ? cents(d.min) : null, d.max ? cents(d.max) : null];
  if (fixed === undefined) errors.fixed = AMOUNT;
  if (percentBps === undefined) errors.percent = PERCENT;
  if (min === undefined) errors.min = AMOUNT;
  if (max === undefined) errors.max = AMOUNT;
  if (min && max && BigInt(min) > BigInt(max)) errors.max = "Not below the minimum";
  if (Object.keys(errors).length) return { errors };
  return { errors, rule: { operation, ...(productId !== undefined && { productId }), currency: "USD", fixedMinor: fixed!, percentBps: percentBps!, minMinor: min!, maxMinor: max! } };
}
/** What customers pay, for each card and in the wallet. The partner changes it alone; in the console it needs a second person. */
export function FeesEditor({
  plan,
  mayEdit,
  about,
  you,
  nameOf,
  onSave,
}: {
  plan: Pick<Plan, "fees" | "cardProducts" | "operationPrices">;
  mayEdit: boolean;
  about: string;
  you?: boolean;
  nameOf: NameOf;
  onSave: (change: { rows: Row[]; fees: FeeRule[]; onlyRemoved: boolean; done: () => void }) => void;
}) {
  const [draft, setDraft] = useState<Record<string, FeeDraft> | null>(null);
  const [amount, setAmount] = useState("100.00");
  const groups = feeGroups(plan, nameOf, you);
  const cards = plan.cardProducts.map((p) => p.productId);
  const fields = groups.flatMap(({ productId, operations: list }) => list.map((operation) => ({ operation, productId })));
  // The settings can be loaded again with another card while somebody types.
  const draftOf = (field: (typeof fields)[number]) => draft?.[feeKey(field)] ?? feeDraft(feeOf(plan.fees, field));
  const checked = draft && fields.filter((f) => draftOf(f).on).map((f) => checkFee(f.operation, f.productId, draftOf(f)));
  const written = checked?.flatMap((c) => c.rule ?? []) ?? [];
  const fees = feesToSave(plan.fees, written, cards);
  const wrong = checked?.some((c) => !c.rule);
  const inVain = (field: (typeof fields)[number]) => field.productId !== undefined && !draftOf(field).on && draftOf({ operation: field.operation, productId: undefined }).on;
  const stillOn = !!draft && fields.some(inVain);
  const rows = draft && !wrong && !stillOn ? feeRows(plan.fees, fees, nameOf) : [];
  useUnsaved(!!draft && (!!wrong || stillOn || rows.length > 0));
  const example = cents(amount);
  return (
    <Card
      flush
      title={you ? "What your customers pay" : "What customers pay"}
      about={mayEdit ? about : NOT_ALLOWED}
      actions={
        draft ? (
          <EditButtons
            onUndo={() => setDraft(null)}
            blocked={wrong || stillOn ? "Correct the marked fields first" : !rows.length && "Nothing has changed"}
            onSave={() => onSave({ rows, fees, onlyRemoved: onlyRemoved(plan.fees, fees), done: () => setDraft(null) })}
          />
        ) : (
          mayEdit && <Button onClick={() => setDraft(Object.fromEntries(fields.map((f) => [feeKey(f), feeDraft(feeOf(plan.fees, f))])))}>Edit fees</Button>
        )
      }
    >
      {!draft ? (
        <FeeTable fees={plan.fees} groups={groups} />
      ) : (
        <>
          <ExampleAmount value={amount} onChange={setAmount} />
          {groups.map((group) => (
            <section key={group.productId ?? group.title} className="border-b border-line last:border-0">
              <FeeGroupHead group={group} />
              {group.operations.map((operation) => {
                const field = { operation, productId: group.productId };
                const d = draftOf(field);
                const { rule, errors } = checkFee(operation, group.productId, d);
                const set = (part: Partial<FeeDraft>) => setDraft({ ...draft, [feeKey(field)]: { ...d, ...part } });
                const fee = rule && example ? feeFor(rule, BigInt(example)) : undefined;
                const anyCard = isCardFee(operation) && operation !== "CARD_WITHDRAW" && group.productId === undefined;
                return (
                  <RuleRow
                    key={operation}
                    label={operationName(operation)}
                    about={inVain(field) ? <span className="text-warn">Switch it off under “{ANY_OTHER}” too. Otherwise that fee counts for this card.</span> : undefined}
                    on={d.on}
                    onSwitch={(on) => set({ on })}
                  >
                    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                      <Cell label="Fixed part" before="$" value={d.fixed} error={errors.fixed} onChange={(fixed) => set({ fixed })} />
                      <Cell label="Percentage" after="%" value={d.percent} error={errors.percent} onChange={(percent) => set({ percent })} />
                      <Cell label="Percentage at least" before="$" value={d.min} error={errors.min} onChange={(min) => set({ min })} />
                      <Cell label="Percentage at most" before="$" value={d.max} error={errors.max} onChange={(max) => set({ max })} />
                    </div>
                    {fee !== undefined &&
                      (anyCard && cards.length ? (
                        <p className="mt-3 text-[13px]">
                          For {formatMinor(example!)} the customer pays <span className="font-medium">{formatMinor(fee)}</span>. <span className="text-muted">What TRAVLS charges depends on the card.</span>
                        </p>
                      ) : (
                        <Result amount={example!} fee={fee} charge={chargeFor(plan, operation, BigInt(example!), group.productId)} you={you} />
                      ))}
                  </RuleRow>
                );
              })}
            </section>
          ))}
        </>
      )}
    </Card>
  );
}
function Result({ amount, fee, charge, you }: { amount: string; fee: bigint; charge?: bigint; you?: boolean }) {
  const strong = (minor: bigint) => <span className="font-medium">{formatMinor(minor)}</span>;
  const rest = charge === undefined ? undefined : fee - charge;
  return (
    <p className="mt-3 text-[13px]">
      For {formatMinor(amount)} the customer pays {strong(fee)}.{" "}
      {rest === undefined ? (
        <span className="text-muted">TRAVLS has no price for this yet, so it is not available.</span>
      ) : (
        <>
          TRAVLS charges {you ? "you" : "the partner"}{" "}
          {strong(charge!)}.{" "}
          <span className={rest < 0n ? "text-warn" : undefined}>
            {rest < 0n ? (
              <>
                {you ? "You lose" : "The partner loses"}{" "}
                {strong(-rest)}.
              </>
            ) : (
              <>
                {you ? "You keep" : "The partner keeps"}{" "}
                {strong(rest)}.
              </>
            )}
          </span>
        </>
      )}
    </p>
  );
}
