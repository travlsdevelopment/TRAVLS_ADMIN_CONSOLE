"use client";
import { Ban, CreditCard, HandCoins, ReceiptText, Snowflake, Sparkles, Wallet } from "lucide-react";
import { useData, useFilters, usePages } from "@/core/data";
import { count } from "@/core/format";
import { formatMinor } from "@/core/money";
import { useSession } from "@/core/session";
import { type Column, DataTable } from "@/core/table";
import { Card, Id, Load, None, Notice, PageHeader, Recorded, RefreshButton, Select, State, Tile, Tiles, When } from "@/core/ui";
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
  name: string;
  status: string;
  last4: string | null;
  brand: string | null;
  createdAt: string;
  availableMinor: string | null;
  heldMinor: string | null;
}
interface PartnerRow {
  tenantId: string;
  displayName: string;
  status: string;
  cards: CardNumbers | null;
  asOf: string | null;
}
const totalOf = (n: Partial<CardNumbers>) => [n.requested, n.active, n.frozen, n.blocked, n.cancelled, n.failed].reduce<number>((sum, part) => sum + Number(part ?? 0), 0);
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
/** What the list of one partner and the list of all have in common. The first one is the link. */
export const cardColumns = (balances: boolean, customerHref: (c: CardRow) => string | undefined): Array<Column<CardRow> | false> => [
  { head: "Product", cell: (c) => c.name, extra: true },
  { head: "Customer", cell: (c) => <Id value={c.customerId} href={customerHref(c)} /> },
  { head: "Status", cell: (c) => <State kind="card" value={c.status} /> },
  balances && { head: "Available", right: true, cell: (c) => money(c.availableMinor) },
  balances && { head: "Set aside", right: true, cell: (c) => money(c.heldMinor), extra: true },
  { head: "Created", cell: (c) => <When value={c.createdAt} /> },
];

export function CardTiles({ numbers: n }: { numbers: Partial<CardNumbers> }) {
  const { can } = useSession();
  return (
    <div className="grid gap-3">
      <Tiles>
        <Tile lead icon={CreditCard} label="Active" value={count(n.active)} note={`of ${count(totalOf(n))} in all`} />
        <Tile icon={Sparkles} label="New in 30 days" value={count(n.newLast30Days)} />
        <Tile icon={Snowflake} label="Frozen" value={count(n.frozen)} />
        <Tile icon={Ban} label="Blocked" value={count(n.blocked)} tone={n.blocked ? "bad" : undefined} />
      </Tiles>
      {can("ledger.read") && (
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

export function CardsPage() {
  const { can } = useSession();
  const may = can("tenant.read");
  const balances = can("ledger.read");
  const [filters, setFilters] = useFilters("status");
  const totals = useData<{ cards: Partial<CardNumbers>; notCounted: number; oldestAsOf: string | null }>(may ? "admin/overview/cards" : null);
  const partners = usePages<PartnerRow>(may ? "admin/overview/cards/tenants" : null);
  const cards = usePages<CardRow & { tenant: { id: string; displayName: string } }>(can("transaction.read") ? "admin/cards" : null, filters);
  const counted = { busy: totals.busy || partners.busy, refresh: () => Promise.all([totals.refresh(), partners.refresh()]) };
  return (
    <>
      <PageHeader title="Cards" art="cards">
        The cards of all partners and their customers.
      </PageHeader>
      <Recorded />
      <div className="grid gap-6">
        <Card
          title="All partners together"
          about={
            totals.data?.oldestAsOf ? (
              <>
                Closed partners are left out. The oldest number was counted <When value={totals.data.oldestAsOf} relative />.
              </>
            ) : (
              "Closed partners are left out."
            )
          }
          actions={<RefreshButton from={counted} />}
        >
          <Load from={totals} rows={3}>
            {({ cards: n, notCounted }) => (
              <div className="grid gap-4">
                {notCounted > 0 && <Notice tone="plain">{notCounted === 1 ? "The cards of 1 partner are not counted yet." : `The cards of ${notCounted} partners are not counted yet.`}</Notice>}
                <CardTiles numbers={n} />
              </div>
            )}
          </Load>
        </Card>
        <Card flush title="By partner" about="Sorted by short name. Open a partner to see its cards.">
          <DataTable
            label="Cards of each partner"
            from={partners}
            rowKey={(t) => t.tenantId}
            href={(t) => `/tenants/${t.tenantId}/cards`}
            empty={{ title: "No partners yet" }}
            columns={[
              { head: "Partner", cell: (t) => t.displayName },
              { head: "Status", cell: (t) => <State kind="tenant" value={t.status} />, extra: true },
              { head: "Cards", right: true, cell: (t) => (t.cards ? count(totalOf(t.cards)) : <None />) },
              { head: "Active", right: true, cell: (t) => (t.cards ? count(t.cards.active) : <None />) },
              { head: "Frozen", right: true, cell: (t) => (t.cards ? count(t.cards.frozen) : <None />) },
              { head: "Blocked", right: true, cell: (t) => (t.cards ? count(t.cards.blocked) : <None />) },
              balances && { head: "On the cards", right: true, cell: (t) => money(t.cards?.balanceMinor) },
              balances && { head: "Paid in 30 days", right: true, cell: (t) => money(t.cards?.spentLast30DaysMinor) },
              { head: "Counted", right: true, cell: (t) => (t.asOf ? <When value={t.asOf} relative /> : <None>Not yet</None>), extra: true },
            ]}
          />
        </Card>
        <Card
          flush
          title="All cards"
          about="Partner by partner, the newest first. The first card of a partner appears after the next count, within a few minutes."
          actions={
            <>
              <Select label="Status" all="All" value={filters.status} onChange={(status) => setFilters({ status })} options={stateOptions("card")} />
              <RefreshButton from={cards} />
            </>
          }
        >
          <DataTable
            label="All cards"
            from={cards}
            rowKey={(c) => c.id}
            href={(c) => `/tenants/${c.tenant.id}/cards/${c.id}`}
            empty={{ title: "No cards", text: filters.status ? "No card has this status." : "No customer has ordered a card yet." }}
            columns={[
              { head: "Card", cell: (c) => <CardName card={c} /> },
              { head: "Partner", cell: (c) => c.tenant.displayName },
              ...(cardColumns(balances, (c) => (can("customer.read") ? `/tenants/${(c as CardRow & { tenant: { id: string } }).tenant.id}/customers/${c.customerId}` : undefined)) as Array<
                Column<CardRow & { tenant: { id: string; displayName: string } }> | false
              >),
            ]}
          />
        </Card>
      </div>
    </>
  );
}
