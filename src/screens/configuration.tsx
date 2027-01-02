"use client";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { isPending, useActions } from "@/core/action";
import { put } from "@/core/api";
import { Changes, type Row } from "@/core/changes";
import { type Result, useData } from "@/core/data";

import { feeFor, formatMinor, fromCents, percentOf, toBps, toCents } from "@/core/money";
import { useSession } from "@/core/session";
import type { Pending } from "@/core/types";
import { Button, buttonClass, Card, cx, Labeled, Facts, Load, NOT_ALLOWED, Notice, Switch, useUnsaved } from "@/core/ui";
import { KYC_MODES, type KycMode, OPERATIONS, operationName, PRODUCTS, type Product } from "@/core/words";
import { BrandingEditor } from "@/features/branding";
import { belowCost, type CardPrice, CardPriceTable, cardPriceRows, type CatalogItem, priceOf, problemText, useCatalog } from "@/features/card-products";
import { type FeeRule, FeeTable, type LimitRule, LimitTable } from "@/features/plan";
import { type Compliance, complianceRows, type Configuration, feeRows, floatRows, LIMIT_FIELDS, limitRows, minimumText, productRows } from "./compare";
import { useTenant } from "./tenant";

const NEEDS_KYC: Product[] = ["wallet", "cards", "payments"];

export function ConfigurationTab() {
  const { tenant, api, base } = useTenant();
  const { can } = useSession();
  const configuration = useData<Configuration>(`${api}/configuration`);
  const closed = tenant.status === "CLOSED" || tenant.status === "CLOSING";
  return (
    <Load from={configuration}>
      {(c) => (
        <div className="grid gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted">Version {c.configVersion}. Every change is kept.</p>
            <Link href={`${base}/configuration/history`} className={buttonClass()}>
              History
            </Link>
          </div>
          {closed && <Notice tone="plain">{tenant.status === "CLOSED" ? "This tenant is closed. Only restrictions are still possible." : "This tenant is closing. Only restrictions and the minimum in the float can still be changed."}</Notice>}
          <div className="grid items-start gap-6 xl:grid-cols-2">
            <ProductsCard from={configuration} now={c} />
            <VerificationCard from={configuration} now={c} />
          </div>
          {/* An older backend does not know this setting. */}
          {c.cardProducts && <CardProductsCard from={configuration} now={c} prices={c.cardProducts} />}
          <FeesCard from={configuration} now={c} />
          <LimitsCard from={configuration} now={c} />
          <MinimumCard from={configuration} now={c} />
          <BrandingEditor plan={configuration} path={`${api}/configuration/branding`} company={tenant.displayName} mayEdit={can("tenant.branding.update") && !closed} />
        </div>
      )}
    </Load>
  );
}
interface CardProps {
  from: Result<Configuration>;
  now: Configuration;
}
/** Shows old and new values, says whether a second person is needed, and sends. */
function useSave(from: Result<Configuration>) {
  const { api } = useTenant();
  const { run } = useActions();
  return ({ area, rows, second, body, warning, done }: { area: string; rows: Row[]; second: boolean; body: object; warning?: ReactNode; done: () => void }) =>
    run<Configuration | Pending>({
      title: "Check your change",
      wide: true,
      text: (
        <div className="grid gap-4">
          <Changes rows={rows} />
          {warning}
          {!second && <p className="text-muted">This works at once.</p>}
        </div>
      ),
      second,
      confirm: second ? "Ask for approval" : "Save",
      send: ({ reason }) => put(`${api}/configuration/${area}`, { ...body, reason }),
      after: async (result) => {
        await from.refresh();
        // Waiting for approval: the request has the new values, so nothing is left to do here.
        if (result && (isPending(result) || "configVersion" in result)) done();
      },
      success: "Configuration saved",
    });
}
const EditButtons = ({ onUndo, onSave, blocked }: { onUndo: () => void; onSave: () => void; blocked?: string | false }) => (
  <>
    <Button tone="ghost" onClick={onUndo}>
      Undo
    </Button>
    <Button tone="primary" blocked={blocked} onClick={onSave}>
      Check and save
    </Button>
  </>
);

function ProductsCard({ from, now }: CardProps) {
  const { can } = useSession();
  const save = useSave(from);
  const [draft, setDraft] = useState<Partial<Record<Product, boolean>>>({});
  const mayEdit = can("tenant.product.update");
  const changes = (Object.entries(draft) as Array<[Product, boolean]>).filter(([p, on]) => on !== now.products[p].enabled);
  const next = { ...now.products, ...Object.fromEntries(changes.map(([p, enabled]) => [p, { enabled }])) };
  const onlyOff = changes.every(([, on]) => !on);
  const noKyc = now.compliance.kycMode === "BLOCKED";
  useUnsaved(changes.length > 0);
  return (
    <Card
      title="Products"
      about={mayEdit ? "Switching off works at once, also in an emergency." : NOT_ALLOWED}
      actions={
        changes.length > 0 && (
          <EditButtons
            onUndo={() => setDraft({})}
            onSave={() =>
              save({
                area: "products",
                rows: productRows(now.products, next),
                second: changes.some(([p, on]) => on && NEEDS_KYC.includes(p)),
                // Without a version when something is only switched off, so that nothing delays it.
                body: { ...(!onlyOff && { configVersion: now.configVersion }), products: Object.fromEntries(changes) },
                done: () => setDraft({}),
              })
            }
          />
        )
      }
    >
      <div className="-my-3 divide-y divide-line">
        {(Object.keys(PRODUCTS) as Product[]).map((p) => {
          const on = draft[p] ?? now.products[p].enabled;
          const blocked = noKyc && NEEDS_KYC.includes(p) && !now.products[p].enabled;
          return (
            <Switch
              key={p}
              label={PRODUCTS[p][0]}
              about={blocked ? "Choose first how customers are verified." : PRODUCTS[p][1]}
              checked={on}
              disabled={!mayEdit || blocked}
              onChange={(value) => setDraft({ ...draft, [p]: value })}
            />
          );
        })}
      </div>
    </Card>
  );
}

function VerificationCard({ from, now }: CardProps) {
  const { can } = useSession();
  const save = useSave(from);
  const [draft, setDraft] = useState<Partial<Compliance>>({});
  const mayEdit = can("tenant.kyc_policy.update");
  const mode = draft.kycMode ?? now.compliance.kycMode;
  const level = draft.verificationLevel ?? now.compliance.verificationLevel ?? "";
  const reference = draft.approvalReference ?? now.compliance.approvalReference ?? "";
  const next: Compliance = {
    kycMode: mode,
    verificationLevel: mode === "SUMSUB_CENTRAL" ? level.trim() || null : null,
    approvalReference: mode === "MANUAL_REVIEW" ? reference.trim() || null : null,
  };
  const rows = complianceRows(now.compliance, next);
  const missing = (mode === "SUMSUB_CENTRAL" && !next.verificationLevel && "Write the name of the level first") || (mode === "MANUAL_REVIEW" && !next.approvalReference && "Write the reference first");
  const notYet = (mode === "SUMSUB_CENTRAL" || mode === "MANUAL_REVIEW") && <Notice tone="warn" title="Customers cannot be verified in this mode yet." />;
  useUnsaved(rows.length > 0);
  return (
    <Card
      title="Verification of customers"
      about={mayEdit ? "Blocking works at once. Everything else needs a second person." : NOT_ALLOWED}
      actions={
        rows.length > 0 && (
          <EditButtons
            onUndo={() => setDraft({})}
            blocked={missing}
            onSave={() =>
              save({
                area: "kyc-policy",
                rows,
                second: mode !== "BLOCKED",
                warning: notYet,
                body: {
                  ...(mode !== "BLOCKED" && { configVersion: now.configVersion }),
                  mode,
                  ...(next.verificationLevel && { verificationLevel: next.verificationLevel }),
                  ...(next.approvalReference && { approvalReference: next.approvalReference }),
                },
                done: () => setDraft({}),
              })
            }
          />
        )
      }
    >
      <fieldset disabled={!mayEdit} className="grid gap-2">
        <legend className="sr-only">How customers are verified</legend>
        {(Object.keys(KYC_MODES) as KycMode[]).map((key) => (
          <label key={key} className={cx("flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3", mode === key ? "border-mark bg-gold-soft" : "border-line hover:bg-sunken/60")}>
            <input type="radio" name="kyc" className="mt-1 accent-[var(--mark)]" checked={mode === key} onChange={() => setDraft({ ...draft, kycMode: key })} />
            <span>
              <span className="font-medium">{KYC_MODES[key][0]}</span>
              <span className="block text-[13px] text-muted">{KYC_MODES[key][1]}</span>
            </span>
          </label>
        ))}
        {mode === "SUMSUB_CENTRAL" && (
          <Labeled label="Verification level" className="mt-2">
            {(p) => <input {...p} className="field" maxLength={200} value={level} onChange={(e) => setDraft({ ...draft, verificationLevel: e.target.value })} />}
          </Labeled>
        )}
        {mode === "MANUAL_REVIEW" && (
          <Labeled label="Reference of the approval" hint="Where the approval of the manual procedure is documented." className="mt-2">
            {(p) => <input {...p} className="field" maxLength={200} value={reference} onChange={(e) => setDraft({ ...draft, approvalReference: e.target.value })} />}
          </Labeled>
        )}
        {notYet && <div className="mt-2">{notYet}</div>}
      </fieldset>
    </Card>
  );
}

const operations = Object.keys(OPERATIONS);
const find = <T extends { operation: string }>(rules: T[], operation: string) => rules.find((r) => r.operation === operation);
const cents = (text: string) => {
  const minor = toCents(text);
  return minor !== undefined && minor.length <= 18 ? minor : undefined;
};
/** Write an amount, or the reason why it is none. */
const AMOUNT = "An amount such as 1.50";
/** A field in a tight grid, with its own label for each row. */
function Cell({ label, value, error, onChange, before, after, disabled }: { label: string; value: string; error?: string; onChange: (value: string) => void; before?: string; after?: string; disabled?: boolean }) {
  return (
    <Labeled label={<span className="text-[13px] font-normal text-muted">{label}</span>} error={error}>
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
function RuleRow({ operation, on, onSwitch, children }: { operation: string; on: boolean; onSwitch: (on: boolean) => void; children: ReactNode }) {
  return (
    <div className="border-b border-line px-5 py-3 last:border-0">
      <Switch label={operationName(operation)} about={on ? undefined : "Not available"} checked={on} onChange={onSwitch} />
      {on && <div className="pb-3">{children}</div>}
    </div>
  );
}

interface FeeDraft {
  on: boolean;
  fixed: string;
  percent: string;
  min: string;
  max: string;
  share: string;
}
const feeDraft = (r?: FeeRule): FeeDraft => ({
  on: !!r,
  fixed: r ? fromCents(r.fixedMinor) : "0.00",
  percent: r ? percentOf(r.percentBps) : "0",
  min: r?.minMinor ? fromCents(r.minMinor) : "",
  max: r?.maxMinor ? fromCents(r.maxMinor) : "",
  share: r ? percentOf(r.partnerShareBps) : "0",
});
function checkFee(operation: string, d: FeeDraft): { rule?: FeeRule; errors: Partial<Record<keyof FeeDraft, string>> } {
  const errors: Partial<Record<keyof FeeDraft, string>> = {};
  const fixed = cents(d.fixed);
  const [percentBps, share] = [toBps(d.percent), toBps(d.share)];
  const [min, max] = [d.min ? cents(d.min) : null, d.max ? cents(d.max) : null];
  if (fixed === undefined) errors.fixed = AMOUNT;
  if (percentBps === undefined) errors.percent = "0 to 100, two decimals";
  if (share === undefined) errors.share = "0 to 100, two decimals";
  if (min === undefined) errors.min = AMOUNT;
  if (max === undefined) errors.max = AMOUNT;
  if (min && max && BigInt(min) > BigInt(max)) errors.max = "Not below the minimum";
  if (Object.keys(errors).length) return { errors };
  return { errors, rule: { operation, currency: "USD", fixedMinor: fixed!, percentBps: percentBps!, minMinor: min!, maxMinor: max!, partnerShareBps: share! } };
}
/** The same rule as in the backend: only taking a price away works at once. */
const feesOnlyRemoved = (from: FeeRule[], to: FeeRule[]) => to.every((r) => feeRows([find(from, r.operation)!].filter(Boolean), [r]).length === 0);

function FeesCard({ from, now }: CardProps) {
  const { can } = useSession();
  const save = useSave(from);
  const [draft, setDraft] = useState<Record<string, FeeDraft> | null>(null);
  const [amount, setAmount] = useState("100.00");
  const mayEdit = can("tenant.fee.update");
  const checked = draft && operations.filter((o) => draft[o]!.on).map((o) => checkFee(o, draft[o]!));
  const next = checked?.flatMap((c) => c.rule ?? []) ?? [];
  const wrong = checked?.some((c) => !c.rule);
  const rows = draft && !wrong ? feeRows(now.fees, next) : [];
  useUnsaved(!!draft && (!!wrong || rows.length > 0));
  const example = cents(amount);
  return (
    <Card
      flush
      title="Fees"
      about={mayEdit ? "On top of the amount, in US dollars. An operation without a fee is not available, and never free by accident." : NOT_ALLOWED}
      actions={
        draft ? (
          <EditButtons
            onUndo={() => setDraft(null)}
            blocked={wrong ? "Correct the marked fields first" : !rows.length && "Nothing has changed"}
            onSave={() =>
              save({
                area: "fees",
                rows,
                second: !feesOnlyRemoved(now.fees, next),
                body: { configVersion: now.configVersion, fees: next },
                done: () => setDraft(null),
              })
            }
          />
        ) : (
          mayEdit && <Button onClick={() => setDraft(Object.fromEntries(operations.map((o) => [o, feeDraft(find(now.fees, o))])))}>Edit fees</Button>
        )
      }
    >
      {!draft ? (
        <FeeTable fees={now.fees} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3 border-b border-line bg-sunken/50 px-5 py-3">
            <label htmlFor="example" className="text-muted">
              Examples for an amount of $
            </label>
            <input id="example" className="field w-28" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          {operations.map((o) => {
            const d = draft[o]!;
            const { rule, errors } = checkFee(o, d);
            const set = (part: Partial<FeeDraft>) => setDraft({ ...draft, [o]: { ...d, ...part } });
            const result = rule && example ? feeFor(rule, BigInt(example)) : undefined;
            return (
              <RuleRow key={o} operation={o} on={d.on} onSwitch={(on) => set({ on })}>
                <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
                  <Cell label="Fixed part" before="$" value={d.fixed} error={errors.fixed} onChange={(fixed) => set({ fixed })} />
                  <Cell label="Percentage" after="%" value={d.percent} error={errors.percent} onChange={(percent) => set({ percent })} />
                  <Cell label="Percentage at least" before="$" value={d.min} error={errors.min} onChange={(min) => set({ min })} />
                  <Cell label="Percentage at most" before="$" value={d.max} error={errors.max} onChange={(max) => set({ max })} />
                  <Cell label="Share of the partner" after="%" value={d.share} error={errors.share} onChange={(share) => set({ share })} />
                </div>
                {result && (
                  <p className="mt-3 text-[13px]">
                    For {formatMinor(example!)} the customer pays <span className="font-medium">{formatMinor(result.fee)}</span>. The partner gets <span className="font-medium">{formatMinor(result.partner)}</span>.
                  </p>
                )}
              </RuleRow>
            );
          })}
        </>
      )}
    </Card>
  );
}

interface PriceDraft {
  on: boolean;
  issue: string;
  topup: string;
}
/** A new product starts at the price of Swipeo, so that nobody has to look it up. */
const priceDraft = (item: CatalogItem, price?: CardPrice): PriceDraft => ({
  on: !!price,
  issue: fromCents(price?.issuePriceMinor ?? item.issueCostMinor ?? "0"),
  topup: percentOf(price?.topupPriceBps ?? item.topupCostBps ?? 0),
});
function checkPrice(item: CatalogItem, d: PriceDraft): { price?: CardPrice; errors: { issue?: string; topup?: string } } {
  const [issue, topup] = [cents(d.issue), toBps(d.topup)];
  const errors: { issue?: string; topup?: string } = {};
  if (issue === undefined || issue.length > 15) errors.issue = AMOUNT;
  else if (item.issueCostMinor !== null && BigInt(issue) < BigInt(item.issueCostMinor)) errors.issue = `Not below ${formatMinor(item.issueCostMinor)}`;
  if (topup === undefined) errors.topup = "0 to 100, two decimals";
  else if (item.topupCostBps !== null && topup < item.topupCostBps) errors.topup = `Not below ${percentOf(item.topupCostBps)}%`;
  if (errors.issue || errors.topup) return { errors };
  return { errors, price: { productId: item.productId, issuePriceMinor: issue!, topupPriceBps: topup! } };
}
/** The same rule as in the backend: only taking a product away works at once. */
const cardsOnlyRemoved = (from: CardPrice[], to: CardPrice[]) =>
  to.every((p) => {
    const old = priceOf(from, p.productId);
    return old?.issuePriceMinor === p.issuePriceMinor && old.topupPriceBps === p.topupPriceBps;
  });

function CardProductsCard({ from, now, prices }: CardProps & { prices: CardPrice[] }) {
  const { can } = useSession();
  const save = useSave(from);
  const catalog = useCatalog();
  const [draft, setDraft] = useState<Record<string, PriceDraft> | null>(null);
  const mayEdit = can("tenant.fee.update");
  // What Swipeo no longer has can only be taken away, so it is not in the draft.
  const items = catalog.data?.items.filter((i) => !i.problem) ?? [];
  const chosen = draft ? items.filter((i) => draft[i.productId]?.on) : [];
  const checked = chosen.map((i) => checkPrice(i, draft![i.productId]!));
  const next = checked.flatMap((c) => c.price ?? []);
  const wrong = checked.some((c) => !c.price);
  const rows = draft && !wrong ? cardPriceRows(prices, next, catalog.data?.items) : [];
  useUnsaved(!!draft && (wrong || rows.length > 0));
  const removed = prices.length > 0 && !catalog.data && mayEdit;
  const raised = prices.some((p) => belowCost(p, catalog.data?.items.find((i) => i.productId === p.productId)));
  const send = (list: CardPrice[], shown: Row[]) => {
    const second = !cardsOnlyRemoved(prices, list);
    return save({
      area: "card-products",
      rows: shown,
      second,
      // Without a version when something is only taken away, so that nothing delays it.
      body: { ...(second && { configVersion: now.configVersion }), cardProducts: list },
      done: () => setDraft(null),
    });
  };
  return (
    <Card
      flush
      title="Card products and prices"
      about={mayEdit ? "Which cards this partner may sell, and what it pays us for them from its float. A card that is not allowed cannot be ordered." : NOT_ALLOWED}
      actions={
        draft ? (
          <EditButtons onUndo={() => setDraft(null)} blocked={wrong ? "Correct the marked fields first" : !rows.length && "Nothing has changed"} onSave={() => send(next, rows)} />
        ) : (
          mayEdit && catalog.data && <Button onClick={() => setDraft(Object.fromEntries(items.map((i) => [i.productId, priceDraft(i, priceOf(prices, i.productId))])))}>Edit cards</Button>
        )
      }
    >
      {removed && catalog.error && (
        <div className="p-5 pb-0">
          <Notice tone="warn" title="The prices of Swipeo cannot be read now." action={<Button onClick={() => send([], cardPriceRows(prices, []))}>Take all cards away</Button>}>
            This partner may sell {prices.map((p) => p.productId).join(", ")}. New cards and prices have to wait.
          </Notice>
        </div>
      )}
      <Load from={catalog} rows={4}>
        {({ items: all }) =>
          !draft ? (
            <>
              {raised && (
                <div className="p-5">
                  <Notice tone="warn" title="Swipeo now charges more than this partner pays.">
                    The marked cards are not sold until they have a new price.
                  </Notice>
                </div>
              )}
              <CardPriceTable items={all} prices={prices} />
            </>
          ) : (
            all.map((item) => {
              const d = draft[item.productId];
              const about = (
                <>
                  {item.productId}. Swipeo charges us {item.issueCostMinor === null ? "an unknown price" : formatMinor(item.issueCostMinor)} for a card
                  {item.topupCostBps !== null && ` and ${percentOf(item.topupCostBps)}% of a top-up`}.
                </>
              );
              if (!d)
                return (
                  <div key={item.productId} className="border-b border-line px-5 py-3 last:border-0">
                    <Switch label={item.name} about={item.problem ? `${problemText(item.problem)}.` : about} checked={false} disabled onChange={() => undefined} />
                  </div>
                );
              const { price, errors } = checkPrice(item, d);
              const set = (part: Partial<PriceDraft>) => setDraft({ ...draft, [item.productId]: { ...d, ...part } });
              return (
                <div key={item.productId} className="border-b border-line px-5 py-3 last:border-0">
                  <Switch label={item.name} about={about} checked={d.on} onChange={(on) => set({ on })} />
                  {d.on && (
                    <div className="pb-3">
                      <div className="grid max-w-xl grid-cols-2 gap-4">
                        <Cell label="Partner pays for a new card" before="$" value={d.issue} error={errors.issue} onChange={(issue) => set({ issue })} />
                        <Cell label="Partner pays of a top-up" after="%" value={d.topup} error={errors.topup} onChange={(topup) => set({ topup })} />
                      </div>
                      {price && (
                        <p className="mt-3 text-[13px]">
                          We keep <span className="font-medium">{formatMinor(BigInt(price.issuePriceMinor) - BigInt(item.issueCostMinor ?? "0"))}</span> of each new card and{" "}
                          <span className="font-medium">{percentOf(price.topupPriceBps - (item.topupCostBps ?? 0))}%</span> of each top-up.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )
        }
      </Load>
    </Card>
  );
}

type LimitKey = (typeof LIMIT_FIELDS)[number][0];
type LimitDraft = { on: boolean } & Record<LimitKey, string>;
const limitDraft = (r?: LimitRule): LimitDraft => ({
  on: !!r,
  ...(Object.fromEntries(LIMIT_FIELDS.map(([key]) => [key, r ? (key === "customerPerDayCount" ? String(r[key]) : fromCents(r[key])) : ""])) as Record<LimitKey, string>),
});
/** `[low, high]`: the second may not be below the first. */
const ORDER: Array<[LimitKey, LimitKey, string]> = [
  ["minPerOperationMinor", "maxPerOperationMinor", "the lowest"],
  ["maxPerOperationMinor", "customerPerDayMinor", "the highest for one operation"],
  ["customerPerDayMinor", "customerPerMonthMinor", "the limit per day"],
  ["customerPerDayMinor", "tenantPerDayMinor", "that of one customer"],
  ["customerPerMonthMinor", "tenantPerMonthMinor", "that of one customer"],
  ["tenantPerDayMinor", "tenantPerMonthMinor", "the limit per day"],
];
function checkLimit(operation: string, d: LimitDraft): { rule?: LimitRule; errors: Partial<Record<LimitKey, string>> } {
  const errors: Partial<Record<LimitKey, string>> = {};
  const values: Partial<Record<LimitKey, string>> = {};
  for (const [key] of LIMIT_FIELDS) {
    if (key === "customerPerDayCount") {
      if (/^\d{1,6}$/.test(d[key]) && Number(d[key]) <= 100_000) values[key] = d[key];
      else errors[key] = "0 to 100,000";
    } else {
      values[key] = cents(d[key]);
      if (values[key] === undefined) errors[key] = d[key] ? AMOUNT : "This is needed";
    }
  }
  for (const [low, high, name] of ORDER) if (values[low] && values[high] && BigInt(values[low]) > BigInt(values[high])) errors[high] ??= `Not below ${name}`;
  if (Object.keys(errors).length) return { errors };
  return { errors, rule: { ...(values as Omit<LimitRule, "customerPerDayCount" | "operation" | "currency">), operation, currency: "USD", customerPerDayCount: Number(d.customerPerDayCount) } };
}
/** The same rule as in the backend: only what allows nothing new works at once. */
const onlyTighter = (from: LimitRule[], to: LimitRule[]) =>
  to.every((r) => {
    const old = find(from, r.operation);
    if (!old) return false;
    return LIMIT_FIELDS.every(([key]) => (key === "minPerOperationMinor" ? BigInt(r[key]) >= BigInt(old[key]) : BigInt(r[key]) <= BigInt(old[key])));
  });

function LimitsCard({ from, now }: CardProps) {
  const { can } = useSession();
  const save = useSave(from);
  const [draft, setDraft] = useState<Record<string, LimitDraft> | null>(null);
  const mayEdit = can("tenant.limit.update");
  const checked = draft && operations.filter((o) => draft[o]!.on).map((o) => checkLimit(o, draft[o]!));
  const next = checked?.flatMap((c) => c.rule ?? []) ?? [];
  const wrong = checked?.some((c) => !c.rule);
  const rows = draft && !wrong ? limitRows(now.limits, next) : [];
  useUnsaved(!!draft && (!!wrong || rows.length > 0));
  return (
    <Card
      flush
      title="Limits"
      about={mayEdit ? "Days and months are counted in UTC. Lower limits work at once. An operation without limits is not available." : NOT_ALLOWED}
      actions={
        draft ? (
          <EditButtons
            onUndo={() => setDraft(null)}
            blocked={wrong ? "Correct the marked fields first" : !rows.length && "Nothing has changed"}
            onSave={() =>
              save({
                area: "limits",
                rows,
                second: !onlyTighter(now.limits, next),
                body: { configVersion: now.configVersion, limits: next },
                done: () => setDraft(null),
              })
            }
          />
        ) : (
          mayEdit && <Button onClick={() => setDraft(Object.fromEntries(operations.map((o) => [o, limitDraft(find(now.limits, o))])))}>Edit limits</Button>
        )
      }
    >
      {!draft ? (
        <LimitTable limits={now.limits} />
      ) : (
        operations.map((o) => {
          const d = draft[o]!;
          const { errors } = checkLimit(o, d);
          return (
            <RuleRow key={o} operation={o} on={d.on} onSwitch={(on) => setDraft({ ...draft, [o]: { ...d, on } })}>
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                {LIMIT_FIELDS.map(([key, label]) => (
                  <Cell
                    key={key}
                    label={label}
                    before={key === "customerPerDayCount" ? undefined : "$"}
                    value={d[key]}
                    error={errors[key]}
                    onChange={(value) => setDraft({ ...draft, [o]: { ...d, [key]: value } })}
                  />
                ))}
              </div>
            </RuleRow>
          );
        })
      )}
    </Card>
  );
}

function MinimumCard({ from, now }: CardProps) {
  const { tenant } = useTenant();
  const { can } = useSession();
  const save = useSave(from);
  const [draft, setDraft] = useState<{ amount: string; reference: string } | null>(null);
  const old = now.float ?? null;
  const allowed = can("tenant.float.minimum.update");
  const minimum = draft ? cents(draft.amount) : undefined;
  const reference = draft?.reference.trim() ?? "";
  const errors = draft && {
    amount: !draft.amount.trim() ? "This is needed" : minimum === undefined || minimum.length > 15 ? AMOUNT : undefined,
    reference: reference.length < 3 ? "At least 3 characters" : undefined,
  };
  const next = errors && !errors.amount && !errors.reference ? { minimumMinor: minimum!, agreementReference: reference } : undefined;
  const rows = next ? floatRows(old, next) : [];
  const touched = !!draft && (draft.amount !== (old ? fromCents(old.minimumMinor) : "") || draft.reference !== (old?.agreementReference ?? ""));
  useUnsaved(touched);
  return (
    <Card
      title="Minimum in the float"
      about={allowed ? "What this partner has to leave in its float when money is paid out to it. A higher minimum works at once. The first and a lower one need a second person." : NOT_ALLOWED}
      actions={
        draft ? (
          <EditButtons
            onUndo={() => setDraft(null)}
            blocked={!next ? "Fill in both fields first" : !rows.length && "Nothing has changed"}
            onSave={() =>
              save({
                area: "float",
                rows,
                // The same rule as in the backend.
                second: !old || BigInt(next!.minimumMinor) < BigInt(old.minimumMinor),
                body: { configVersion: now.configVersion, float: next },
                done: () => setDraft(null),
              })
            }
          />
        ) : (
          allowed && (
            <Button blocked={tenant.status === "CLOSED" && "This tenant is closed"} onClick={() => setDraft({ amount: old ? fromCents(old.minimumMinor) : "", reference: old?.agreementReference ?? "" })}>
              {old ? "Edit minimum" : "Set minimum"}
            </Button>
          )
        )
      }
    >
      {!draft ? (
        old ? (
          <Facts
            items={[
              ["Has to stay", minimumText(old)],
              ["Agreement", old.agreementReference],
            ]}
          />
        ) : (
          <Notice tone="warn" title={minimumText(null)} />
        )
      ) : (
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Labeled label="Has to stay, in US dollars" hint="0.00 means that everything can be paid out." error={touched ? errors?.amount : undefined}>
            {(p) => <input {...p} className="field" inputMode="decimal" autoComplete="off" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} />}
          </Labeled>
          <Labeled label="Agreement" hint="Where it was agreed, such as the number of the contract." error={touched && draft.reference ? errors?.reference : undefined}>
            {(p) => <input {...p} className="field" maxLength={200} autoComplete="off" value={draft.reference} onChange={(e) => setDraft({ ...draft, reference: e.target.value })} />}
          </Labeled>
        </div>
      )}
    </Card>
  );
}
