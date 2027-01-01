"use client";
import { X } from "lucide-react";
import { useState } from "react";
import { useData, useFilters, usePages } from "@/core/data";
import { useSession } from "@/core/session";
import { DataTable } from "@/core/table";
import { Button, Card, Empty, Load, Recorded, RefreshButton, Select, When } from "@/core/ui";
import { stateOptions } from "@/core/words";
import { cardColumns, CardName, type CardNumbers, type CardRow, CardTiles } from "./cards";
import { useTenant } from "./tenant";

export function CardsTab() {
  const { api, base } = useTenant();
  const { can } = useSession();
  const [filters, setFilters] = useFilters("status", "last4", "customer");
  const [digits, setDigits] = useState(filters.last4);
  const numbers = useData<{ cards: CardNumbers; asOf: string } | null>(can("tenant.read") ? `${api}/overview/cards` : null);
  const cards = usePages<CardRow>(`${api}/cards`, filters);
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
            {(n) => (n ? <CardTiles numbers={n.cards} /> : <Empty title="Not counted yet">The numbers appear here within a few minutes.</Empty>)}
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
            href={(c) => `${base}/cards/${c.id}`}
            empty={{ title: "No cards", text: filtered ? "No card fits this filter." : "No customer of this partner has ordered a card yet." }}
            columns={[
              { head: "Card", cell: (c) => <CardName card={c} /> },
              ...cardColumns(can("ledger.read"), (c) => (can("customer.read") ? `${base}/customers/${c.customerId}` : undefined)),
            ]}
          />
        </Card>
      </div>
    </>
  );
}
