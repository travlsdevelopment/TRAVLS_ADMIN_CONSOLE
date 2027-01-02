"use client";
import { CircleCheck, CircleMinus } from "lucide-react";
import type { Row } from "@/core/changes";
import { changedFees, feeOf, isCardFee, ownFee } from "@/core/fees";
import { count } from "@/core/format";
import { formatMinor, percentOf, priceFor, type FeeRule } from "@/core/money";
import { Badge, Card } from "@/core/ui";
import { OPERATIONS, operationName, PARTNER_PRICED, PRODUCT_OF, PRODUCTS, type KycMode, type Product } from "@/core/words";

export type { FeeRule };
export interface LimitRule {
  operation: string;
  currency: string;
  minPerOperationMinor: string;
  maxPerOperationMinor: string;
  customerPerDayMinor: string;
  customerPerMonthMinor: string;
  customerPerDayCount: number;
  tenantPerDayMinor: string;
  tenantPerMonthMinor: string;
}
/** A card that the partner may sell, and what it pays TRAVLS for it. */
export interface CardPrice {
  productId: string;
  issuePriceMinor: string;
  topupPriceBps: number;
}
/** What the partner pays TRAVLS for another operation. */
export interface OperationPrice {
  operation: string;
  fixedMinor: string;
  percentBps: number;
}
export interface Branding {
  name: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  supportEmail: string | null;
  /** The console gets the id, partners get the path. */
  logoId?: string | null;
  logoPath?: string | null;
}
export type Products = Record<Product, { enabled: boolean }>;
export interface Plan {
  configVersion: number;
  products: Products;
  compliance: { kycMode: KycMode };
  fees: FeeRule[];
  limits: LimitRule[];
  cardProducts: CardPrice[];
  operationPrices: OperationPrice[];
  branding: Branding;
}
const names = Object.keys(OPERATIONS);
const NotAvailable = () => <Badge>Not available</Badge>;

export function feeText(rule: FeeRule | undefined): string {
  if (!rule) return "Not available";
  const parts = [];
  if (rule.fixedMinor !== "0") parts.push(formatMinor(rule.fixedMinor));
  if (rule.percentBps) {
    const bounds = [rule.minMinor && `at least ${formatMinor(rule.minMinor)}`, rule.maxMinor && `at most ${formatMinor(rule.maxMinor)}`].filter(Boolean).join(", ");
    parts.push(`${percentOf(rule.percentBps)}%${bounds && ` (${bounds})`}`);
  } else if (rule.minMinor && rule.minMinor !== "0") parts.push(formatMinor(rule.minMinor));
  return parts.join(" + ") || "$0.00";
}
const HEAD = "border-b border-line bg-sunken/60 px-5 py-3 text-[13px] font-medium text-muted";
const CELL = "px-5 py-3 text-right";

export const priceText = ({ fixedMinor, percentBps }: Pick<OperationPrice, "fixedMinor" | "percentBps">) =>
  [fixedMinor !== "0" && formatMinor(fixedMinor), percentBps > 0 && `${percentOf(percentBps)}%`].filter(Boolean).join(" + ") || "$0.00";
/** The name of a card product, or its id while the name is not known. */
export type NameOf = (productId: string) => string;
const idOnly: NameOf = (id) => id;
/** The fee for cards without an own one. TRAVLS can allow another card at any time. */
export const ANY_OTHER = "Any other card";
export const feeRows = (from: FeeRule[], to: FeeRule[], nameOf: NameOf = idOnly): Row[] => {
  const several = [...from, ...to].some((f) => f.productId !== undefined);
  return changedFees(from, to)
    .sort((a, b) => names.indexOf(a.operation) - names.indexOf(b.operation))
    .map(({ operation, productId, before, after }): Row => {
      const card = productId !== undefined ? nameOf(productId) : several && isCardFee(operation) ? ANY_OTHER.toLowerCase() : undefined;
      return [card ? `${operationName(operation)}, ${card}` : operationName(operation), feeText(before), feeText(after), true];
    });
};

type Prices = Pick<Plan, "cardProducts" | "operationPrices">;
/** What TRAVLS charges the partner for this amount. Without a `productId`, the highest of all cards. Undefined: no price, so not available. */
export function chargeFor({ cardProducts: all, operationPrices }: Prices, operation: string, minor: bigint, productId?: string): bigint | undefined {
  const cardProducts = productId === undefined ? all : all.filter((p) => p.productId === productId);
  const charges =
    operation === "CARD_ISSUE"
      ? cardProducts.map((p) => BigInt(p.issuePriceMinor))
      : operation === "CARD_TOPUP"
        ? cardProducts.map((p) => priceFor("0", p.topupPriceBps, minor))
        : operationPrices.filter((p) => p.operation === operation).map((p) => priceFor(p.fixedMinor, p.percentBps, minor));
  return charges.length ? charges.reduce((a, b) => (a > b ? a : b)) : undefined;
}

/** With a fee for some cards only, the others cannot be used. */
function missingFees({ fees, cardProducts }: Pick<Plan, "fees" | "cardProducts">, operation: string) {
  const without = isCardFee(operation) ? cardProducts.filter(({ productId }) => !feeOf(fees, { operation, productId })).length : 0;
  if (without && without < cardProducts.length) return `No fee for ${without} of ${cardProducts.length} cards`;
  return (without > 0 || (!cardProducts.length || !isCardFee(operation) ? !ownFee(fees, { operation }) : false)) && "No fee for customers";
}

/** Everything that has to be there before customers can do something, and what is missing. */
export function Availability({ plan, you }: { plan: Omit<Plan, "branding">; you?: boolean }) {
  return (
    <Card title="What customers can do" about={`An operation needs its product, a price for ${you ? "you" : "the partner"}, a fee for customers, and limits. Something that is missing is never free or unlimited.`}>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {(Object.keys(OPERATIONS) as Array<keyof typeof OPERATIONS>).map((o) => {
          const product = PRODUCT_OF[o];
          const missing = [
            !plan.products[product].enabled && `${PRODUCTS[product][0]} is off`,
            chargeFor(plan, o, 0n) === undefined && (o === "CARD_ISSUE" || o === "CARD_TOPUP" ? "No card product" : `No price for ${you ? "you" : "the partner"}`),
            missingFees(plan, o),
            !plan.limits.some((l) => l.operation === o) && "No limits",
          ].filter((text) => text !== false);
          const Icon = missing.length ? CircleMinus : CircleCheck;
          return (
            <li key={o} className="tile rounded-lg border border-panel-line bg-sunken p-4">
              <p className="flex items-center gap-2 font-medium">
                <Icon aria-hidden className={`size-[18px] shrink-0 ${missing.length ? "text-muted" : "text-ok"}`} />
                {operationName(o)}
              </p>
              {missing.length ? (
                <ul className="mt-1.5 text-[13px] text-muted">
                  {missing.map((text) => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1.5 text-[13px] text-ok">Set up</p>
              )}
            </li>
          );
        })}
      </ul>
      {plan.compliance.kycMode === "BLOCKED" && <p className="mt-4 text-[13px] text-warn">Verification is blocked, so no new customer can get a card. The wallet works without it.</p>}
    </Card>
  );
}

/** One line for each operation. */
function OperationTable({ head, keys, text }: { head: string; keys: readonly string[]; text: (operation: string) => string | undefined }) {
  return (
    <table className="rows w-full text-left">
      <thead>
        <tr>
          <th scope="col" className={HEAD}>Operation</th>
          <th scope="col" className={`${HEAD} text-right`}>{head}</th>
        </tr>
      </thead>
      <tbody>
        {keys.map((key) => (
          <tr key={key} className="border-b border-line last:border-0">
            <td className="px-5 py-3">{operationName(key)}</td>
            <td data-label={head} className={CELL}>{text(key) ?? <NotAvailable />}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
/** What belongs together on the screen: each card, any other card, and the wallet. */
export interface FeeGroup {
  title: string;
  about?: string;
  productId?: string;
  operations: string[];
}
export function feeGroups({ cardProducts, operationPrices }: Prices, nameOf: NameOf, you?: boolean): FeeGroup[] {
  const cards = names.filter(isCardFee);
  const back = operationPrices.find((p) => p.operation === "CARD_WITHDRAW");
  return [
    ...cardProducts.map((p) => ({
      title: nameOf(p.productId),
      about: `${you ? "You pay" : "The partner pays"} TRAVLS ${formatMinor(p.issuePriceMinor)} for a new card, ${percentOf(p.topupPriceBps)}% of a top-up${back ? ` and ${priceText(back)} for card to wallet` : ""}.`,
      productId: p.productId,
      operations: cards,
    })),
    cardProducts.length ? { title: ANY_OTHER, about: `For a card that TRAVLS allows later, until ${you ? "you set" : "it has"} its own fee.`, operations: cards } : { title: "All cards", operations: cards },
    { title: "Wallet", operations: names.filter((o) => !isCardFee(o)) },
  ];
}
export const FeeGroupHead = ({ group }: { group: FeeGroup }) => (
  <div className="border-b border-line bg-sunken/60 px-5 py-3">
    <h3 className="font-medium">{group.title}</h3>
    {group.about && <p className="mt-0.5 text-[13px] text-muted">{group.about}</p>}
  </div>
);
/** A section for each card, with the fee that counts for it. */
export const FeeTable = ({ fees, groups }: { fees: FeeRule[]; groups: FeeGroup[] }) => (
  <div>
    {groups.map((group) => (
      <section key={group.productId ?? group.title} className="border-b border-line last:border-0">
        <FeeGroupHead group={group} />
        <OperationTable
          head="The customer pays"
          keys={group.operations}
          text={(operation) => {
            const rule = feeOf(fees, { operation, productId: group.productId });
            return rule && feeText(rule);
          }}
        />
      </section>
    ))}
  </div>
);
export const PriceTable = ({ prices, you }: { prices: OperationPrice[]; you?: boolean }) => (
  <OperationTable
    head={you ? "You pay" : "The partner pays"}
    keys={PARTNER_PRICED}
    text={(key) => {
      const price = prices.find((p) => p.operation === key);
      return price && priceText(price);
    }}
  />
);
/** For partners: without what the provider charges, which they never see. */
export function CardPriceTable({ products, nameOf = idOnly }: { products: CardPrice[]; nameOf?: NameOf }) {
  return (
    <table className="rows w-full text-left">
      <thead>
        <tr>
          <th scope="col" className={HEAD}>Card product</th>
          <th scope="col" className={`${HEAD} text-right`}>New card</th>
          <th scope="col" className={`${HEAD} text-right`}>Each top-up</th>
        </tr>
      </thead>
      <tbody>
        {products.map((p) => (
          <tr key={p.productId} className="border-b border-line last:border-0">
            <td className="px-5 py-3">
              {/* On phones a cell is a row, so both lines need one box. */}
              <div className="min-w-0">
                {nameOf(p.productId) !== p.productId && <span className="block">{nameOf(p.productId)}</span>}
                <span className="block font-mono text-xs font-normal wrap-anywhere text-muted">{p.productId}</span>
              </div>
            </td>
            <td data-label="New card" className={CELL}>{formatMinor(p.issuePriceMinor)}</td>
            <td data-label="Each top-up" className={CELL}>{percentOf(p.topupPriceBps)}%</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
export function LimitTable({ limits }: { limits: LimitRule[] }) {
  const heads = ["One operation", "Customer per day", "Customer per month", "All customers per day", "All customers per month"];
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Limits">
      <table className="rows w-full text-left">
        <thead>
          <tr>
            <th scope="col" className={HEAD}>Operation</th>
            {heads.map((h) => (
              <th key={h} scope="col" className={`${HEAD} text-right`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {names.map((key) => {
            const r = limits.find((l) => l.operation === key);
            return (
              <tr key={key} className="border-b border-line last:border-0">
                <td className="px-5 py-3">{operationName(key)}</td>
                {r ? (
                  [
                    `${formatMinor(r.minPerOperationMinor)} – ${formatMinor(r.maxPerOperationMinor)}`,
                    `${formatMinor(r.customerPerDayMinor)}, ${count(r.customerPerDayCount)}×`,
                    formatMinor(r.customerPerMonthMinor),
                    formatMinor(r.tenantPerDayMinor),
                    formatMinor(r.tenantPerMonthMinor),
                  ].map((text, i) => (
                    <td key={i} data-label={heads[i]} className={`${CELL} sm:whitespace-nowrap`}>{text}</td>
                  ))
                ) : (
                  <td data-label="" colSpan={5} className={CELL}><NotAvailable /></td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
