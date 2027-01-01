"use client";
import { useData, useFilters, usePages } from "@/core/data";
import { count } from "@/core/format";
import { useSession } from "@/core/session";
import { type Column, DataTable } from "@/core/table";
import { Card, Load, None, Notice, PageHeader, Recorded, RefreshButton, Select, State, When } from "@/core/ui";
import { stateOptions } from "@/core/words";
import { cardColumns, CardName, type CardNumbers, type CardRow, CardTiles, money, totalOf } from "@/features/cards";

interface PartnerRow {
  tenantId: string;
  displayName: string;
  status: string;
  cards: CardNumbers | null;
  asOf: string | null;
}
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
                <CardTiles numbers={n} balances={balances} />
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
