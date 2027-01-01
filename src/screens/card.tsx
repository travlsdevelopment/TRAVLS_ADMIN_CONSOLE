"use client";
import { useParams } from "next/navigation";
import { useData, usePages } from "@/core/data";
import { humanize } from "@/core/format";
import { formatMinor } from "@/core/money";
import { useSession } from "@/core/session";
import { DataTable } from "@/core/table";
import { Badge, Card, Facts, Id, Load, None, Notice, Recorded, RefreshButton, State, TextLink, When } from "@/core/ui";
import { CardName, type CardRow, money } from "./cards";
import { Back } from "./customer";
import { useTenant } from "./tenant";

interface CardDetails extends CardRow {
  spentMinor: string;
  refundedMinor: string;
  customerDebtMinor: string | null;
  check: { providerMinor: string | null; differenceMinor: string | null; problemSince: string | null; checkedAt: string } | null;
}
interface Operation {
  id: string;
  type: string;
  state: string;
  amountMinor: string;
  feeMinor: string;
  providerFeeMinor: string | null;
  error: string | null;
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

export function CardTab() {
  const { api, base } = useTenant();
  const { card: id } = useParams<{ card: string }>();
  const { can } = useSession();
  const path = `${api}/cards/${id}`;
  const card = useData<CardDetails>(path);
  // Only for a card that exists, so that a wrong address is shown and recorded once.
  const operations = usePages<Operation>(card.data ? `${path}/operations` : null);
  const payments = usePages<Payment>(card.data ? `${path}/transactions` : null);
  const all = { busy: card.busy || operations.busy || payments.busy, refresh: () => Promise.all([card.refresh(), operations.refresh(), payments.refresh()]) };
  return (
    <>
      <Back href={`${base}/cards`}>All cards of this partner</Back>
      <Recorded />
      <Load from={card}>
        {(c) => (
          <div className="grid gap-6">
            {c.check?.problemSince && (
              <Notice tone="warn" title="This card differs from the provider" action={<TextLink href={`${base}/operations`}>Show cards that differ</TextLink>}>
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
                    ["Customer", <Id key="c" value={c.customerId} href={can("customer.read") ? `${base}/customers/${c.customerId}` : undefined} />],
                    ["Other cards", <TextLink key="o" href={`${base}/cards?customer=${c.customerId}`}>All cards of this customer</TextLink>],
                    ["Ordered", <When key="w" value={c.createdAt} />],
                    ["Card id", <Id key="i" value={c.id} />],
                  ]}
                />
              </Card>
              <Card title="Money" about="From our own books, in US dollars">
                <Facts
                  items={[
                    can("ledger.read") && ["Available", money(c.availableMinor)],
                    can("ledger.read") && ["Set aside", money(c.heldMinor)],
                    ["Paid in all", formatMinor(c.spentMinor)],
                    ["Refunded in all", formatMinor(c.refundedMinor)],
                    can("ledger.read") && ["Debt of the customer", money(c.customerDebtMinor)],
                    can("ledger.read") && ["At the provider", c.check ? c.check.providerMinor === null ? <None>Not there</None> : formatMinor(c.check.providerMinor) : <None>Not compared yet</None>],
                    can("ledger.read") && !!c.check && ["Compared", <When key="k" value={c.check.checkedAt} />],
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
                  { head: "Our fee", right: true, cell: (o) => formatMinor(o.feeMinor) },
                  { head: "Fee of the provider", right: true, cell: (o) => money(o.providerFeeMinor), extra: true },
                  { head: "Error", cell: (o) => (o.error ? humanize(o.error) : <None />), extra: true },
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
