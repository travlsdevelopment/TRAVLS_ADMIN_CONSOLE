"use client";
import { useState } from "react";
import { Changes } from "@/core/changes";
import { useData } from "@/core/data";
import { formatMinor, fromCents, percentOf, priceFor, toBps } from "@/core/money";
import { useSession } from "@/core/session";
import { Badge, Button, Card, Empty, ErrorNotice, Facts, Loading, None, NOT_ALLOWED, Notice, useUnsaved } from "@/core/ui";
import { operationName, PARTNER_PRICED, text } from "@/core/words";
import { type CardPrice, type FeeRule, feeRows, type NameOf, type OperationPrice, PriceTable } from "@/features/plan";
import { AMOUNT, Cell, cents, EditButtons, ExampleAmount, PERCENT, RuleRow } from "@/features/rules";
import { cardProductRows, operationPriceRows } from "./compare";
import { type CardProps, useSave } from "./save";

/** A card product of the provider, and what it charges TRAVLS. Partners never see these costs. */
interface CatalogItem {
  productId: string;
  name: string;
  type: string | null;
  currency: string | null;
  group: string | null;
  issueCostMinor: string | null;
  topupCostBps: number | null;
  firstLoad: { minMinor: string; maxMinor: string | null };
  topup: { minMinor: string; maxMinor: string | null };
  problem: string | null;
}
const useCatalog = (wanted = true) => useData<{ items: CatalogItem[] }>(wanted ? "admin/card-products" : null);
/** Names of card products. Without an answer of the provider, the ids are shown. */
export function useCardNames(wanted = true): NameOf {
  const items = useCatalog(wanted).data?.items;
  return (id) => items?.find((i) => i.productId === id)?.name ?? id;
}
const problemText = text({
  NOT_VIRTUAL: "Only virtual cards can be sold",
  NOT_USD: "Only cards in US dollars can be sold",
  NO_PRICE: "The provider names no price",
  UNREADABLE: "A price or limit of the provider cannot be read",
  GONE: "The provider does not offer it any more",
});
/** The provider has raised its prices since. Then nobody can get this card. */
const belowCost = (price: CardPrice, item: CatalogItem) =>
  (item.issueCostMinor !== null && BigInt(price.issuePriceMinor) < BigInt(item.issueCostMinor)) || (item.topupCostBps !== null && price.topupPriceBps < item.topupCostBps);
const problemOf = (price: CardPrice, item: CatalogItem | undefined) => (!item ? "GONE" : item.problem);
const loads = ({ minMinor, maxMinor }: CatalogItem["topup"]) => (maxMinor ? `${formatMinor(minMinor)} to ${formatMinor(maxMinor)}` : `from ${formatMinor(minMinor)}`);
const byOperation = (prices: OperationPrice[], operation: string) => prices.find((p) => p.operation === operation);

interface PriceDraft {
  on: boolean;
  first: string;
  second: string;
}
/** Both kinds of prices are an amount and a percentage. */
function checkPrice(d: PriceDraft) {
  const minor = cents(d.first, 15);
  const bps = toBps(d.second);
  return { minor, bps, errors: { first: minor === undefined ? AMOUNT : undefined, second: bps === undefined ? PERCENT : undefined } };
}

export function CardProductsCard({ from, now }: CardProps) {
  const { can } = useSession();
  const save = useSave(from);
  const catalog = useCatalog();
  const [draft, setDraft] = useState<Record<string, PriceDraft> | null>(null);
  const mayEdit = can("tenant.fee.update");
  const current = now.cardProducts;
  const items = catalog.data?.items;
  const itemOf = (id: string) => items?.find((i) => i.productId === id);
  const ids = [...new Set([...(items ?? []).map((i) => i.productId), ...current.map((p) => p.productId)])];
  const nameOf = (id: string) => itemOf(id)?.name ?? id;

  const edit = () =>
    setDraft(
      Object.fromEntries(
        ids.map((id) => {
          const [old, item] = [current.find((p) => p.productId === id), itemOf(id)];
          return [id, { on: !!old, first: fromCents(old?.issuePriceMinor ?? item?.issueCostMinor ?? "0"), second: percentOf(old?.topupPriceBps ?? item?.topupCostBps ?? 0) }];
        }),
      ),
    );
  // The provider can get another product while somebody types.
  const chosen = draft ? ids.filter((id) => draft[id]?.on) : [];
  const checked = chosen.map((id) => {
    const { minor, bps, errors } = checkPrice(draft![id]!);
    const item = itemOf(id);
    if (minor !== undefined && item?.issueCostMinor && BigInt(minor) < BigInt(item.issueCostMinor)) errors.first = `Not below ${formatMinor(item.issueCostMinor)}`;
    if (bps !== undefined && item?.topupCostBps && bps < item.topupCostBps) errors.second = `Not below ${percentOf(item.topupCostBps)}%`;
    const price: CardPrice | undefined = minor !== undefined && bps !== undefined ? { productId: id, issuePriceMinor: minor, topupPriceBps: bps } : undefined;
    return { id, price, errors };
  });
  const next = checked.flatMap((c) => c.price ?? []);
  const incomplete = next.length < checked.length;
  const rows = draft && !incomplete ? cardProductRows(current, next, nameOf) : [];
  // The same rule as in the backend: taking away works at once, also when the provider does not answer.
  const onlyRemoved = !incomplete && next.every((p) => current.some((old) => old.productId === p.productId && old.issuePriceMinor === p.issuePriceMinor && old.topupPriceBps === p.topupPriceBps));
  const unsellable = checked.find((c) => c.price && problemOf(c.price, itemOf(c.id)));
  const wrong = checked.some((c) => c.errors.first || c.errors.second);
  const blocked =
    incomplete ? "Correct the marked fields first"
    : !rows.length ? "Nothing has changed"
    : onlyRemoved ? false
    : !items ? "Without an answer of the provider, products can only be taken away"
    : unsellable ? `Switch off ${nameOf(unsellable.id)} first: it cannot be sold`
    : wrong && "Correct the marked fields first";
  useUnsaved(!!draft && (incomplete || rows.length > 0));
  return (
    <Card
      flush
      title="Card products and prices"
      about={mayEdit ? "Which cards this partner may sell, and what it pays TRAVLS for them. Never below the cost at the provider, which the partner does not see." : NOT_ALLOWED}
      actions={
        draft ? (
          <EditButtons
            onUndo={() => setDraft(null)}
            blocked={blocked}
            onSave={() =>
              save({
                area: "card-products",
                rows,
                second: !onlyRemoved,
                // Without a version when something is only taken away, so that nothing delays it.
                body: { ...(!onlyRemoved && { configVersion: now.configVersion }), cardProducts: next },
                done: () => setDraft(null),
              })
            }
          />
        ) : (
          mayEdit && (
            <Button blocked={!items && !catalog.error ? "The card products are still loading" : !ids.length && "There are no card products"} onClick={edit}>
              Edit card products
            </Button>
          )
        )
      }
    >
      {catalog.error && (
        <div className="border-b border-line p-5">
          <ErrorNotice error={catalog.error} retry={() => void catalog.refresh()} />
          <p className="mt-2 text-[13px] text-muted">Without the costs at the provider, products can only be taken away.</p>
        </div>
      )}
      {draft ? (
        ids.map((id) => {
          const item = itemOf(id);
          const d = draft[id] ?? { on: false, first: fromCents(item?.issueCostMinor ?? "0"), second: percentOf(item?.topupCostBps ?? 0) };
          const was = current.some((p) => p.productId === id);
          const problem = items && (item ? item.problem : "GONE");
          const { price, errors } = checked.find((c) => c.id === id) ?? {};
          const set = (part: Partial<PriceDraft>) => setDraft({ ...draft, [id]: { ...d, ...part } });
          return (
            <RuleRow
              key={id}
              label={nameOf(id)}
              about={problem ? <span className="text-warn">{problemText(problem)}</span> : item ? `New card ${loads(item.firstLoad)}, top-up ${loads(item.topup)}` : id}
              on={d.on}
              disabled={!d.on && !was && (!!problem || !items)}
              onSwitch={(on) => set({ on })}
            >
              <div className="grid grid-cols-2 gap-4 md:max-w-xl">
                <Cell label="New card" before="$" value={d.first} disabled={!item || !!problem} error={errors?.first} hint={item?.issueCostMinor && `Costs ${formatMinor(item.issueCostMinor)}`} onChange={(first) => set({ first })} />
                <Cell label="Each top-up" after="%" value={d.second} disabled={!item || !!problem} error={errors?.second} hint={item?.topupCostBps != null && `Costs ${percentOf(item.topupCostBps)}%`} onChange={(second) => set({ second })} />
              </div>
              {price && item && !problem && !errors?.first && !errors?.second && (
                <p className="mt-3 text-[13px]">
                  TRAVLS keeps <Kept price={price} item={item} />.
                </p>
              )}
            </RuleRow>
          );
        })
      ) : !items && !catalog.error ? (
        <Loading rows={3} />
      ) : current.length ? (
        <CostTable products={current} items={items} />
      ) : (
        <Empty title="No card product is allowed yet" art="cards">
          Customers of this partner cannot get a card until one is chosen here.
        </Empty>
      )}
    </Card>
  );
}
function Kept({ price, item }: { price: CardPrice; item: CatalogItem }) {
  if (item.issueCostMinor === null || item.topupCostBps === null) return <None />;
  return (
    <span className="font-medium">
      {formatMinor(BigInt(price.issuePriceMinor) - BigInt(item.issueCostMinor))} and {percentOf(price.topupPriceBps - item.topupCostBps)}%
    </span>
  );
}
const HEAD = "border-b border-line bg-sunken/60 px-5 py-3 text-[13px] font-medium text-muted";
function CostTable({ products, items }: { products: CardPrice[]; items?: CatalogItem[] }) {
  const heads = ["The provider charges", "The partner pays", "TRAVLS keeps"];
  return (
    <table className="rows w-full text-left">
      <thead>
        <tr>
          <th scope="col" className={HEAD}>Card product</th>
          {heads.map((h) => (
            <th key={h} scope="col" className={`${HEAD} text-right`}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {products.map((p) => {
          const item = items?.find((i) => i.productId === p.productId);
          const problem = items && problemOf(p, item);
          const low = !!item && belowCost(p, item);
          return (
            <tr key={p.productId} className="border-b border-line last:border-0">
              <td className="px-5 py-3">
                {/* On phones a cell is a row, so both lines need one box. */}
                <div className="min-w-0">
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {item?.name ?? p.productId}
                  {(problem || low) && <Badge tone="warn">Not sold: {problem ? problemText(problem).toLowerCase() : "costs more than the partner pays"}</Badge>}
                </span>
                {item && item.name !== p.productId && <span className="block font-mono text-xs font-normal wrap-anywhere text-muted">{p.productId}</span>}
                </div>
              </td>
              <td data-label={heads[0]} className="px-5 py-3 text-right text-muted">{item?.issueCostMinor != null && item.topupCostBps !== null ? `${formatMinor(item.issueCostMinor)} and ${percentOf(item.topupCostBps)}%` : "Not known"}</td>
              <td data-label={heads[1]} className="px-5 py-3 text-right">{formatMinor(p.issuePriceMinor)} and {percentOf(p.topupPriceBps)}%</td>
              <td data-label={heads[2]} className="px-5 py-3 text-right">{item ? <Kept price={p} item={item} /> : <None />}</td>
            </tr>
          );
        })}
      </tbody>
      <tfoot>
        <tr>
          <td colSpan={4} className="border-t border-line px-5 py-3 text-[13px] text-muted max-sm:hidden">The amount is for a new card, the percentage is of each top-up.</td>
        </tr>
      </tfoot>
    </table>
  );
}

export function OperationPricesCard({ from, now }: CardProps) {
  const { can } = useSession();
  const save = useSave(from);
  const [draft, setDraft] = useState<Record<string, PriceDraft> | null>(null);
  const [amount, setAmount] = useState("100.00");
  const mayEdit = can("tenant.fee.update");
  const current = now.operationPrices;
  const next = draft
    ? PARTNER_PRICED.filter((o) => draft[o]!.on).flatMap((operation) => {
        const { minor, bps } = checkPrice(draft[operation]!);
        return minor !== undefined && bps !== undefined ? [{ operation, fixedMinor: minor, percentBps: bps }] : [];
      })
    : [];
  const wrong = !!draft && next.length < PARTNER_PRICED.filter((o) => draft[o]!.on).length;
  const rows = draft && !wrong ? operationPriceRows(current, next) : [];
  const onlyRemoved = next.every((p) => {
    const old = byOperation(current, p.operation);
    return old?.fixedMinor === p.fixedMinor && old.percentBps === p.percentBps;
  });
  useUnsaved(wrong || rows.length > 0);
  const example = cents(amount);
  return (
    <Card
      flush
      title="Other prices of the partner"
      about={mayEdit ? "What the partner pays TRAVLS from its float for everything else. An operation without a price is not available. Taking one away works at once." : NOT_ALLOWED}
      actions={
        draft ? (
          <EditButtons
            onUndo={() => setDraft(null)}
            blocked={wrong ? "Correct the marked fields first" : !rows.length && "Nothing has changed"}
            onSave={() =>
              save({
                area: "operation-prices",
                rows,
                second: !onlyRemoved,
                body: { ...(!onlyRemoved && { configVersion: now.configVersion }), operationPrices: next },
                done: () => setDraft(null),
              })
            }
          />
        ) : (
          mayEdit && (
            <Button
              onClick={() =>
                setDraft(
                  Object.fromEntries(
                    PARTNER_PRICED.map((o) => {
                      const old = byOperation(current, o);
                      return [o, { on: !!old, first: fromCents(old?.fixedMinor ?? "0"), second: percentOf(old?.percentBps ?? 0) }];
                    }),
                  ),
                )
              }
            >
              Edit prices
            </Button>
          )
        )
      }
    >
      {!draft ? (
        <PriceTable prices={current} />
      ) : (
        <>
          <ExampleAmount value={amount} onChange={setAmount} />
          {PARTNER_PRICED.map((o) => {
            const d = draft[o]!;
            const { minor, bps, errors } = checkPrice(d);
            const set = (part: Partial<PriceDraft>) => setDraft({ ...draft, [o]: { ...d, ...part } });
            return (
              <RuleRow key={o} label={operationName(o)} on={d.on} onSwitch={(on) => set({ on })}>
                <div className="grid grid-cols-2 gap-4 md:max-w-xl">
                  <Cell label="Fixed part" before="$" value={d.first} error={errors.first} onChange={(first) => set({ first })} />
                  <Cell label="Percentage" after="%" value={d.second} error={errors.second} onChange={(second) => set({ second })} />
                </div>
                {example && minor !== undefined && bps !== undefined && (
                  <p className="mt-3 text-[13px]">
                    For {formatMinor(example)} the partner pays <span className="font-medium">{formatMinor(priceFor(minor, bps, BigInt(example)))}</span>.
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

/** For whoever approves: the new prices beside what the provider charges now. */
export function CardProductsChange({ from, to }: { from: CardPrice[]; to: CardPrice[] }) {
  const { can } = useSession();
  const catalog = useCatalog(can("tenant.read"));
  const itemOf = (id: string) => catalog.data?.items.find((i) => i.productId === id);
  const nameOf = (id: string) => itemOf(id)?.name ?? id;
  const isNew = (p: CardPrice) => !from.some((old) => old.productId === p.productId && old.issuePriceMinor === p.issuePriceMinor && old.topupPriceBps === p.topupPriceBps);
  const changed = to.filter(isNew);
  return (
    <div className="grid gap-4">
      <Changes rows={cardProductRows(from, to, nameOf)} />
      {changed.length > 0 && catalog.error && <Notice tone="warn" title="What the provider charges is not known now." />}
      {changed.length > 0 && catalog.data && (
        <Facts
          items={changed.map((p) => {
            const item = itemOf(p.productId);
            return [
              nameOf(p.productId),
              !item || item.problem ? (
                <span className="text-warn">{problemText(item?.problem ?? "GONE")}</span>
              ) : belowCost(p, item) ? (
                <span className="text-warn">The provider now charges more than this price</span>
              ) : (
                <>
                  The provider charges {formatMinor(item.issueCostMinor ?? "0")} and {percentOf(item.topupCostBps ?? 0)}%. TRAVLS keeps <Kept price={p} item={item} />.
                </>
              ),
            ] as const;
          })}
        />
      )}
    </div>
  );
}
/** For the second person, with the names of the cards when fees differ between them. */
export function FeesChange({ from, to }: { from: FeeRule[]; to: FeeRule[] }) {
  const nameOf = useCardNames([...from, ...to].some((f) => f.productId !== undefined));
  return <Changes rows={feeRows(from, to, nameOf)} />;
}
