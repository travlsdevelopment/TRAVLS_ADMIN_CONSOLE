"use client";
import { type Field, useActions } from "@/core/action";
import { post } from "@/core/api";
import { useData } from "@/core/data";
import { humanize } from "@/core/format";
import { formatMinor, toCents } from "@/core/money";
import { useSession } from "@/core/session";
import { DataTable } from "@/core/table";
import { Badge, Button, Card, Empty, Facts, Id, Load, NOT_ALLOWED, None, Recorded, RefreshButton, State, When } from "@/core/ui";
import { useTenant } from "./tenant";

interface Unclear {
  kind: "wallet" | "card";
  id: string;
  customerId: string;
  type: string;
  state: string;
  asset: string;
  amountMinor: string;
  error: string | null;
  providerReference: string | null;
  createdAt: string;
  needs: Array<"providerReference" | "providerFeeMinor" | "creditedMinor">;
  sent: { idempotencyKey: string; answer: string; providerStatus: string | null; providerError: string | null; customerReference: string | null } | null;
}
interface CardProblem {
  cardId: string;
  customerId: string;
  status: string;
  providerMinor: string | null;
  expectedLowMinor: string;
  expectedHighMinor: string;
  differenceMinor: string | null;
  since: string;
  checkedAt: string;
}
const NEEDS: Record<string, Field> = {
  providerReference: { name: "providerReference", label: "Reference at the provider", min: 3, max: 100, hint: "The id of the withdrawal or card. Never the number of a card.", check: (v) => (/^[\w-]+$/.test(v) && !/^[\d-]{12,23}$/.test(v) ? undefined : "Letters, digits, - and _, and no card number") },
  providerFeeMinor: { name: "providerFeeMinor", label: "Fee of the provider in US dollars", hint: "0.00 when there was none.", check: (v) => (toCents(v) === undefined ? "Write an amount such as 1.50" : undefined) },
  creditedMinor: { name: "creditedMinor", label: "Dollars that the provider paid", type: "money" },
};
/** `CONVERT` and `WITHDRAW` of the wallet, `ISSUE`, `TOPUP` and `WITHDRAW` of a card. */
const NAMES: Record<string, string> = {
  "wallet:DEPOSIT": "Deposit",
  "wallet:CONVERT": "Convert to dollars",
  "wallet:WITHDRAW": "Withdraw coins",
  "card:ISSUE": "New card",
  "card:TOPUP": "Card top-up",
  "card:WITHDRAW": "Card to wallet",
};
const amountOf = (o: { asset: string; amountMinor: string }) => formatMinor(o.amountMinor, o.asset);
export const range = (low: string, high: string, asset?: string) => (low === high ? formatMinor(low, asset) : `${formatMinor(low, asset)} – ${formatMinor(high, asset)}`);

export function OperationsTab() {
  const { api, base } = useTenant();
  const { can } = useSession();
  const { run } = useActions();
  const unclear = useData<{ items: Unclear[] }>(`${api}/operations/unclear`);
  const cards = useData<{ items: CardProblem[] }>(`${api}/reconciliation/cards`);
  const settle = (o: Unclear, outcome: "DONE" | "NOT_DONE") =>
    run({
      title: outcome === "DONE" ? "It was carried out" : "It was not carried out",
      text:
        outcome === "DONE"
          ? "Say this only when the provider has confirmed it. It is then booked as if the provider had answered."
          : "Say this only when the provider has confirmed that it did not happen and never will. The customer then gets the money back.",
      confirm: "Ask for approval",
      danger: outcome === "NOT_DONE",
      second: true,
      fields: [
        ...(outcome === "DONE" ? o.needs.map((need) => NEEDS[need]!) : []),
        { name: "evidence", label: "Evidence", min: 3, max: 200, hint: "Such as the number of the answer of the provider." },
      ],
      send: ({ evidence, reason, ...said }) =>
        post(`${api}/operations/${o.kind}/${o.id}/settlement`, {
          outcome,
          evidence,
          reason,
          ...Object.fromEntries(Object.entries(said).map(([key, value]) => [key, key.endsWith("Minor") ? toCents(value) : value])),
        }),
      after: () => unclear.refresh(),
    });
  return (
    <>
      <Recorded />
      <div className="grid gap-6">
        <Card flush title="Without a clear end" about="Older than two hours. Some of it is only slow, such as a review at the provider." actions={<RefreshButton from={unclear} />}>
          <Load from={unclear}>
            {({ items }) =>
              items.length ? (
                <ul>
                  {items.map((o) => (
                    <li key={o.id} className="border-b border-line px-5 py-5 last:border-0">
                      <div className="mb-4 flex flex-wrap items-center gap-3">
                        <p className="font-display text-lg font-semibold">{NAMES[`${o.kind}:${o.type}`] ?? humanize(o.type)}</p>
                        {/* A new card has no amount. */}
                        {o.amountMinor !== "0" && <p className="font-medium">{amountOf(o)}</p>}
                        <Badge tone="warn">{humanize(o.state)}</Badge>
                        <div className="ml-auto flex flex-wrap gap-2">
                          <Button small blocked={!can("operation.settle") && NOT_ALLOWED} onClick={() => settle(o, "DONE")}>
                            It was done
                          </Button>
                          <Button small blocked={!can("operation.settle") && NOT_ALLOWED} onClick={() => settle(o, "NOT_DONE")}>
                            It was not done
                          </Button>
                        </div>
                      </div>
                      <div className="grid gap-x-12 gap-y-2.5 lg:grid-cols-2">
                        <Facts
                          items={[
                            ["Started", <When key="a" value={o.createdAt} />],
                            ["Customer", <Id key="b" value={o.customerId} href={can("customer.read") ? `${base}/customers/${o.customerId}` : undefined} />],
                            ["Operation", <Id key="c" value={o.id} />],
                            ["Error", o.error && humanize(o.error)],
                          ]}
                        />
                        <Facts
                          items={
                            o.sent
                              ? [
                                  ["Answer", humanize(o.sent.answer)],
                                  ["Status there", o.sent.providerStatus ?? o.sent.providerError],
                                  ["Reference there", o.providerReference],
                                  ["Our key there", <Id key="k" value={o.sent.idempotencyKey} />],
                                  ["Customer there", o.sent.customerReference],
                                ]
                              : [["Provider", "Nothing was sent to the provider"]]
                          }
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty title="Everything has a clear end" />
              )
            }
          </Load>
        </Card>
        <Card flush title="Cards that differ" about="The balance at the provider does not fit to our books" actions={<RefreshButton from={cards} />}>
          <DataTable
            label="Cards that differ"
            from={{ ...cards, data: cards.data?.items }}
            rowKey={(c) => c.cardId}
            empty={{ title: "No card differs" }}
            columns={[
              { head: "Card", cell: (c) => <Id value={c.cardId} href={can("transaction.read") ? `${base}/cards/${c.cardId}` : undefined} /> },
              { head: "Customer", cell: (c) => <Id value={c.customerId} href={can("customer.read") ? `${base}/customers/${c.customerId}` : undefined} /> },
              { head: "Status", cell: (c) => <State kind="card" value={c.status} /> },
              { head: "At the provider", right: true, cell: (c) => (c.providerMinor === null ? <None>Not there</None> : formatMinor(c.providerMinor)) },
              { head: "Expected", right: true, cell: (c) => range(c.expectedLowMinor, c.expectedHighMinor) },
              { head: "Difference", right: true, cell: (c) => (c.differenceMinor === null ? <None /> : <span className="font-medium text-bad">{formatMinor(c.differenceMinor)}</span>) },
              { head: "Since", cell: (c) => <When value={c.since} /> },
            ]}
          />
        </Card>
      </div>
    </>
  );
}
