"use client";
import { Ban, CreditCard, HandCoins, ReceiptText, Snowflake, Sparkles, Wallet, X } from "lucide-react";
import { useState } from "react";
import { useData, useFilters, usePages } from "@/core/data";
import { count, humanize } from "@/core/format";
import { formatMinor } from "@/core/money";
import { type Column, DataTable } from "@/core/table";
import { Badge, Button, Card, Empty, Facts, Id, Load, None, Notice, Recorded, RefreshButton, Select, State, TextLink, Tile, Tiles, When } from "@/core/ui";
import { stateOptions } from "@/core/words";

/** Amounts are null for those who may not see balances. */
export interface CardNumbers {
  requested: number;
  active: number;
  frozen: number;
  blocked: number;
  cancelled: number;
  failed: number;
  newLast30Days: number;
  balanceMinor: string | null;
  heldMinor: string | null;
  debtMinor: string | null;
  spentLast30DaysMinor: string | null;
}
export interface CardRow {
  id: string;
  customerId: string;
  /** The id at the partner. Only in the Partner Portal. */
  customerReference?: string | null;
  name: string;
  status: string;
  last4: string | null;
  brand: string | null;
  createdAt: string;
  availableMinor: string | null;
  heldMinor: string | null;
}
export const totalOf = (n: Partial<CardNumbers>) => [n.requested, n.active, n.frozen, n.blocked, n.cancelled, n.failed].reduce<number>((sum, part) => sum + Number(part ?? 0), 0);
export const money = (minor: string | null | undefined) => (minor ? formatMinor(minor) : <None />);
export const CardName = ({ card: c }: { card: Pick<CardRow, "brand" | "last4" | "name"> }) => (
  <span>
    {c.last4 ? (
      <span className="whitespace-nowrap">
        {c.brand ?? "Card"} •••• {c.last4}
      </span>
    ) : (
      c.name
    )}
  </span>
);
const Customer = ({ card: c, href }: { card: CardRow; href?: string }) =>
  !c.customerReference ? <Id value={c.customerId} href={href} /> : href ? <TextLink href={href}>{c.customerReference}</TextLink> : <>{c.customerReference}</>;
/** What the list of one partner and the list of all have in common. The first one is the link. */
export const cardColumns = (balances: boolean, customerHref: (c: CardRow) => string | undefined): Array<Column<CardRow> | false> => [
  { head: "Product", cell: (c) => c.name, extra: true },
  { head: "Customer", cell: (c) => <Customer card={c} href={customerHref(c)} /> },
  { head: "Status", cell: (c) => <State kind="card" value={c.status} /> },
  balances && { head: "Available", right: true, cell: (c) => money(c.availableMinor) },
  balances && { head: "Set aside", right: true, cell: (c) => money(c.heldMinor), extra: true },
  { head: "Created", cell: (c) => <When value={c.createdAt} /> },
];

export function CardTiles({ numbers: n, balances }: { numbers: Partial<CardNumbers>; balances: boolean }) {
  return (
    <div className="grid gap-3">
      <Tiles>
        <Tile lead icon={CreditCard} label="Active" value={count(n.active)} note={`of ${count(totalOf(n))} in all`} />
        <Tile icon={Sparkles} label="New in 30 days" value={count(n.newLast30Days)} />
        <Tile icon={Snowflake} label="Frozen" value={count(n.frozen)} />
        <Tile icon={Ban} label="Blocked" value={count(n.blocked)} tone={n.blocked ? "bad" : undefined} />
      </Tiles>
      {balances && (
        <Tiles>
          <Tile icon={Wallet} label="On the cards" value={<Amount minor={n.balanceMinor} />} note={`${formatMinor(n.heldMinor ?? "0")} set aside`} />
          <Tile icon={ReceiptText} label="Paid in 30 days" value={<Amount minor={n.spentLast30DaysMinor} />} />
          <Tile icon={HandCoins} label="Owed by customers" value={<Amount minor={n.debtMinor} />} tone={BigInt(n.debtMinor ?? "0") > 0n ? "warn" : undefined} />
        </Tiles>
      )}
    </div>
  );
}
/** Smaller on phones, where two tiles share a row, so that an amount stays in one line. */
const Amount = ({ minor }: { minor: string | null | undefined }) => <span className="whitespace-nowrap max-sm:text-lg">{formatMinor(minor ?? "0")}</span>;

interface Where {
  /** For the gateway. */
  path: string;
  /** Of the list on this website. A card lies below it. */
  base: string;
  /** Left out for those who may not open customers. */
  customerHref?: (id: string) => string;
  balances: boolean;
}
/** The cards of one partner, in numbers and one by one. */
export function CardList({ path, base, customerHref, balances, numbersPath }: Where & { numbersPath: string | null }) {
  const [filters, setFilters] = useFilters("status", "last4", "customer");
  const [digits, setDigits] = useState(filters.last4);
  const numbers = useData<{ cards: CardNumbers; asOf: string } | null>(numbersPath);
  const cards = usePages<CardRow>(path, filters);
  const filtered = !!(filters.status || filters.last4 || filters.customer);
  return (
    <>
      <Recorded />
      <div className="grid gap-6">
        <Card
          title="Cards in numbers"
          about={
            numbers.data && (
              <>
                Counted <When value={numbers.data.asOf} relative />
              </>
            )
          }
          actions={<RefreshButton from={numbers} />}
        >
          <Load from={numbers} rows={3}>
            {(n) => (n ? <CardTiles numbers={n.cards} balances={balances} /> : <Empty title="Not counted yet">The numbers appear here within a few minutes.</Empty>)}
          </Load>
        </Card>
        <Card
          flush
          title="Cards"
          about={filters.customer ? "Only the cards of one customer, the newest first" : "The newest first"}
          actions={
            <>
              <form
                className="flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  setFilters({ last4: digits });
                }}
              >
                <label className="flex items-center gap-2">
                  <span className="text-muted">Last 4 digits</span>
                  <input className="field w-20" inputMode="numeric" pattern="\d{4}" maxLength={4} title="Four digits" autoComplete="off" value={digits} onChange={(e) => setDigits(e.target.value)} />
                </label>
                <Button type="submit">Find</Button>
              </form>
              <Select label="Status" all="All" value={filters.status} onChange={(status) => setFilters({ status })} options={stateOptions("card")} />
              {filtered && (
                <Button tone="ghost" onClick={() => (setDigits(""), setFilters({ status: "", last4: "", customer: "" }))}>
                  <X aria-hidden className="size-4" />
                  Show all
                </Button>
              )}
              <RefreshButton from={cards} />
            </>
          }
        >
          <DataTable
            label="Cards"
            from={cards}
            rowKey={(c) => c.id}
            href={(c) => `${base}/${c.id}`}
            empty={{ title: "No cards", text: filtered ? "No card fits this filter." : "No customer has ordered a card yet." }}
            columns={[
              { head: "Card", cell: (c) => <CardName card={c} /> },
              ...cardColumns(balances, (c) => customerHref?.(c.customerId)),
            ]}
          />
        </Card>
      </div>
    </>
  );
}

interface CardDetails extends CardRow {
  spentMinor: string;
  refundedMinor: string;
  customerDebtMinor: string | null;
  /** Only for TRAVLS, as the fee and the error of the provider below. */
  check?: { providerMinor: string | null; differenceMinor: string | null; problemSince: string | null; checkedAt: string } | null;
}
interface Operation {
  id: string;
  type: string;
  state: string;
  amountMinor: string;
  feeMinor: string;
  providerFeeMinor?: string | null;
  error?: string | null;
  createdAt: string;
  completedAt: string | null;
}
interface Payment {
  id: string;
  kind: string;
  status: string;
  amountMinor: string;
  currency: string;
  merchant: string | null;
  debtMinor: string;
  createdAt: string;
}
const TYPES: Record<string, string> = { ISSUE: "New card", TOPUP: "Wallet to card", WITHDRAW: "Card to wallet" };
/** The number of decimals is only known for dollars. */
const paid = (p: Payment) => (p.currency === "USD" ? formatMinor(p.amountMinor) : `${p.amountMinor} ${p.currency} (smallest unit)`);

/** One card. `platform`: TRAVLS also sees what is about the provider. */
export function CardView({ path, base, customerHref, balances, platform = false, differsHref }: Where & { platform?: boolean; differsHref?: string }) {
  const card = useData<CardDetails>(path);
  // Only for a card that exists, so that a wrong address is shown and recorded once.
  const operations = usePages<Operation>(card.data ? `${path}/operations` : null);
  const payments = usePages<Payment>(card.data ? `${path}/transactions` : null);
  const all = { busy: card.busy || operations.busy || payments.busy, refresh: () => Promise.all([card.refresh(), operations.refresh(), payments.refresh()]) };
  return (
    <>
      <Recorded />
      <Load from={card}>
        {(c) => (
          <div className="grid gap-6">
            {c.check?.problemSince && (
              <Notice tone="warn" title="This card differs from the provider" action={differsHref && <TextLink href={differsHref}>Show cards that differ</TextLink>}>
                {c.check.differenceMinor === null ? "The provider does not know this card." : `The difference is ${formatMinor(c.check.differenceMinor)}.`} Since <When value={c.check.problemSince} />.
              </Notice>
            )}
            <div className="grid items-start gap-6 lg:grid-cols-2">
              <Card
                title={
                  <span className="flex flex-wrap items-center gap-3">
                    <CardName card={c} />
                    <State kind="card" value={c.status} />
                  </span>
                }
                actions={<RefreshButton from={all} />}
              >
                <Facts
                  items={[
                    ["Product", c.name],
                    ["Customer", <Customer key="c" card={c} href={customerHref?.(c.customerId)} />],
                    ["Other cards", <TextLink key="o" href={`${base}?customer=${c.customerId}`}>All cards of this customer</TextLink>],
                    ["Ordered", <When key="w" value={c.createdAt} />],
                    ["Card id", <Id key="i" value={c.id} />],
                  ]}
                />
              </Card>
              <Card title="Money" about="In US dollars">
                <Facts
                  items={[
                    balances && ["Available", money(c.availableMinor)],
                    balances && ["Set aside", money(c.heldMinor)],
                    ["Paid in all", formatMinor(c.spentMinor)],
                    ["Refunded in all", formatMinor(c.refundedMinor)],
                    balances && ["Debt of the customer", money(c.customerDebtMinor)],
                    platform && balances && ["At the provider", c.check ? c.check.providerMinor === null ? <None>Not there</None> : formatMinor(c.check.providerMinor) : <None>Not compared yet</None>],
                    !!c.check && ["Compared", <When key="k" value={c.check.checkedAt} />],
                  ]}
                />
              </Card>
            </div>
            <Card flush title="Payments" about="What was paid with this card, the newest first">
              <DataTable
                label="Payments"
                from={payments}
                rowKey={(p) => p.id}
                empty={{ title: "No payments yet" }}
                columns={[
                  { head: "Shop", cell: (p) => p.merchant ?? <None>Unknown</None> },
                  { head: "Kind", cell: (p) => (p.kind === "REFUND" ? "Refund" : "Payment") },
                  { head: "Status", cell: (p) => (p.kind === "REFUND" && p.status === "SETTLED" ? <Badge tone="ok">Refunded</Badge> : <State kind="cardPayment" value={p.status} />) },
                  { head: "Amount", right: true, cell: paid },
                  { head: "Above the balance", right: true, cell: (p) => (p.debtMinor === "0" ? <None /> : formatMinor(p.debtMinor)), extra: true },
                  { head: "Date", cell: (p) => <When value={p.createdAt} /> },
                ]}
              />
            </Card>
            <Card flush title="Transfers" about="The order of the card, and money between it and the wallet">
              <DataTable
                label="Transfers"
                from={operations}
                rowKey={(o) => o.id}
                empty={{ title: "No transfers yet" }}
                columns={[
                  { head: "What", cell: (o) => TYPES[o.type] ?? humanize(o.type) },
                  { head: "Status", cell: (o) => <State kind="cardOperation" value={o.state} /> },
                  { head: "Amount", right: true, cell: (o) => formatMinor(o.amountMinor) },
                  { head: "Fee", right: true, cell: (o) => formatMinor(o.feeMinor) },
                  platform && { head: "Fee of the provider", right: true, cell: (o) => money(o.providerFeeMinor), extra: true },
                  platform && { head: "Error", cell: (o) => (o.error ? humanize(o.error) : <None />), extra: true },
                  { head: "Started", cell: (o) => <When value={o.createdAt} /> },
                  { head: "Ended", cell: (o) => <When value={o.completedAt} />, extra: true },
                ]}
              />
            </Card>
          </div>
        )}
      </Load>
    </>
  );
}
