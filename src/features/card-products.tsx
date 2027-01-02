"use client";
import { Changes, type Row } from "@/core/changes";
import { useData } from "@/core/data";
import { formatMinor, percentOf } from "@/core/money";
import { Badge, None } from "@/core/ui";

/** What a partner may sell, and what it pays TRAVLS for it. */
export interface CardPrice {
  productId: string;
  issuePriceMinor: string;
  topupPriceBps: number;
}
/** A card product of Swipeo with what it charges TRAVLS. */
export interface CatalogItem {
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
export const useCatalog = () => useData<{ items: CatalogItem[] }>("admin/card-products");
const PROBLEMS: Record<string, string> = {
  NOT_VIRTUAL: "Physical cards are not supported yet",
  NOT_USD: "Only cards in US dollars are supported",
  NO_PRICE: "Swipeo names no price for it",
};
export const problemText = (code: string) => PROBLEMS[code] ?? "It cannot be sold here";
export const priceOf = (list: CardPrice[], productId: string) => list.find((p) => p.productId === productId);
/** Swipeo can raise its prices later. Then the product is not sold until somebody sets a new price. */
export const belowCost = (price: CardPrice, item: CatalogItem | undefined) =>
  !!item && ((item.issueCostMinor !== null && BigInt(price.issuePriceMinor) < BigInt(item.issueCostMinor)) || (item.topupCostBps !== null && price.topupPriceBps < item.topupCostBps));

/** Two rows for each product that differs. Without the catalog, a product is called by its id. */
export function cardPriceRows(from: CardPrice[] | undefined, to: CardPrice[] | undefined, catalog: CatalogItem[] = [], withCost = false): Row[] {
  const [before, after] = [from ?? [], to ?? []];
  const ids = [...new Set([...before, ...after].map((p) => p.productId))].sort();
  return ids.flatMap((id) => {
    const [a, b] = [priceOf(before, id), priceOf(after, id)];
    const item = catalog.find((p) => p.productId === id);
    const name = item ? `${item.name} (${id})` : id;
    const cost = (text: string | null | undefined) => (withCost && text ? `. Swipeo charges ${text}` : "");
    const rows: Row[] = [
      [
        `${name}: new card${cost(item?.issueCostMinor && formatMinor(item.issueCostMinor))}`,
        a ? formatMinor(a.issuePriceMinor) : "Not allowed",
        b ? formatMinor(b.issuePriceMinor) : "Not allowed",
        a?.issuePriceMinor !== b?.issuePriceMinor,
      ],
      [
        `${name}: top-up${cost(item?.topupCostBps != null ? `${percentOf(item.topupCostBps)}%` : null)}`,
        a ? `${percentOf(a.topupPriceBps)}%` : "Not allowed",
        b ? `${percentOf(b.topupPriceBps)}%` : "Not allowed",
        a?.topupPriceBps !== b?.topupPriceBps,
      ],
    ];
    return rows.filter((r) => r[3]);
  });
}
/** For the second person, with the prices of Swipeo when they can be read. */
export function CardPriceChanges({ from, to }: { from: CardPrice[]; to: CardPrice[] }) {
  const catalog = useCatalog();
  return <Changes rows={cardPriceRows(from, to, catalog.data?.items, true)} />;
}

const HEAD = "border-b border-line bg-sunken/60 px-5 py-3 text-[13px] font-medium text-muted";
const CELL = "px-5 py-3 text-right";
const both = (issue: string | null | undefined, topup: number | null | undefined) =>
  issue == null || topup == null ? (
    <None />
  ) : (
    <>
      {formatMinor(issue)}
      <span className="block text-[13px] text-muted">{percentOf(topup)}% of a top-up</span>
    </>
  );
export function CardPriceTable({ items, prices }: { items: CatalogItem[]; prices: CardPrice[] }) {
  // Allowed before, and gone from Swipeo since.
  const gone = prices.filter((p) => !items.some((i) => i.productId === p.productId));
  return (
    <table className="rows w-full text-left">
      <thead>
        <tr>
          <th scope="col" className={HEAD}>Card</th>
          <th scope="col" className={`${HEAD} text-right`}>Swipeo charges us</th>
          <th scope="col" className={`${HEAD} text-right`}>This partner pays</th>
          <th scope="col" className={`${HEAD} text-right`}>We keep</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => {
          const price = priceOf(prices, item.productId);
          const low = price && belowCost(price, item);
          return (
            <tr key={item.productId} className="border-b border-line last:border-0">
              <td className="px-5 py-3">
                <span className="font-medium">{item.name}</span>
                <span className="block text-[13px] text-muted">{item.productId}</span>
              </td>
              <td data-label="Swipeo charges us" className={CELL}>{both(item.issueCostMinor, item.topupCostBps)}</td>
              <td data-label="This partner pays" className={CELL}>
                {price ? both(price.issuePriceMinor, price.topupPriceBps) : item.problem ? <span className="text-[13px] text-muted">{problemText(item.problem)}</span> : <Badge>Not allowed</Badge>}
              </td>
              <td data-label="We keep" className={CELL}>
                {low ? (
                  <Badge tone="bad">Below Swipeo, not sold</Badge>
                ) : price && item.issueCostMinor !== null && item.topupCostBps !== null ? (
                  both(String(BigInt(price.issuePriceMinor) - BigInt(item.issueCostMinor)), price.topupPriceBps - item.topupCostBps)
                ) : (
                  <None />
                )}
              </td>
            </tr>
          );
        })}
        {gone.map((price) => (
          <tr key={price.productId} className="border-b border-line last:border-0">
            <td className="px-5 py-3 font-medium">{price.productId}</td>
            <td data-label="Swipeo charges us" className={CELL}><Badge tone="bad">No longer at Swipeo</Badge></td>
            <td data-label="This partner pays" className={CELL}>{both(price.issuePriceMinor, price.topupPriceBps)}</td>
            <td data-label="We keep" className={CELL}><None /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
