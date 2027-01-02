"use client";
import { CalendarCheck, Coins, Landmark, TrendingUp } from "lucide-react";
import type { ReactNode } from "react";
import { PartRows } from "@/core/chart";
import type { Result } from "@/core/data";
import { month } from "@/core/format";
import { formatMinor } from "@/core/money";
import { DataTable } from "@/core/table";
import { Card, None, State, Tile, Tiles, When } from "@/core/ui";

export interface Float {
  currency: string;
  totalMinor: string;
  partnerMinor: string;
  customersMinor: string;
  partnerFeesMinor: string;
  platformFeesMinor: string;
  cardDebtsMinor: string;
}
export interface Payout {
  id: string;
  amountMinor: string;
  state: string;
  bankReference: string | null;
  createdAt: string;
  endedAt: string | null;
}
export interface Payouts {
  /** Has to stay in the float. `null` until it was agreed, and then nothing is paid out. */
  minimumMinor: string | null;
  payableMinor: string;
  items: Payout[];
}
export interface FeeShares {
  /** The last month that has ended. */
  month: string;
  dueMinor: string;
  laterMinor: string;
  coins: Array<{ currency: string; amountMinor: string }>;
  items: Array<{ id: string; month: string; paidAt: string; amountMinor: string }>;
}
const usd = (value: bigint) => formatMinor(value);

export function FloatParts({ float, you, actions }: { float: Float; you?: boolean; actions?: ReactNode }) {
  return (
    <Card title="Tenant float" about={`All dollars of ${you ? "your company" : "this partner"} at the provider, and whom they belong to.`} actions={actions}>
      <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
        <Tiles>
          <Tile lead icon={Landmark} label="Total" note={float.currency} value={formatMinor(float.totalMinor)} />
        </Tiles>
        <PartRows
          text={usd}
          parts={[
            { label: you ? "Your part" : "The partner", value: BigInt(float.partnerMinor), note: "pays the prices of TRAVLS" },
            { label: you ? "Your customers" : "Customers", value: BigInt(float.customersMinor) },
            { label: you ? "Your fees" : "Fees of the partner", value: BigInt(float.partnerFeesMinor) },
            { label: you ? "TRAVLS fees" : "Fees of TRAVLS", value: BigInt(float.platformFeesMinor) },
          ]}
        />
      </div>
      <p className="mt-5 text-[13px] text-muted">
        {float.cardDebtsMinor !== "0" && `Card payments above the balance of a card: ${formatMinor(float.cardDebtsMinor)}. They have left the float. `}
        While something is on its way, the parts can differ from the total.
      </p>
    </Card>
  );
}
export function FeeShareCard({ shares, you, actions }: { shares: Result<FeeShares>; you?: boolean; actions?: ReactNode }) {
  const { data } = shares;
  return (
    <Card flush title="Fees of customers" about={`What customers pay in fees becomes ${you ? "your" : "the partner's"} own money in the float once a month. For older operations, it is the share that was agreed then.`} actions={actions}>
      {data && (
        <div className="border-b border-line p-5">
          <Tiles>
            <Tile icon={CalendarCheck} label={`Due until the end of ${month(data.month)}`} value={formatMinor(data.dueMinor)} />
            <Tile icon={TrendingUp} label="Earned since then" value={formatMinor(data.laterMinor)} />
            {data.coins.map((c) => (
              <Tile key={c.currency} icon={Coins} label="In coins, not paid out yet" value={formatMinor(c.amountMinor, c.currency)} />
            ))}
          </Tiles>
        </div>
      )}
      <DataTable
        label="Paid fees"
        from={{ ...shares, data: data?.items }}
        rowKey={(r) => r.id}
        empty={{ title: "No fees were paid yet" }}
        columns={[
          { head: "Until the end of", cell: (r) => month(r.month) },
          { head: "Paid", cell: (r) => <When value={r.paidAt} /> },
          { head: "Amount", right: true, cell: (r) => formatMinor(r.amountMinor) },
        ]}
      />
    </Card>
  );
}
export function PayoutCard({ payouts, you, notAgreed, actions, rowActions }: { payouts: Result<Payouts>; you?: boolean; notAgreed?: ReactNode; actions?: ReactNode; rowActions?: (payout: Payout) => ReactNode }) {
  const { data } = payouts;
  const own = you ? "your own" : "the partner's own";
  return (
    <Card
      flush
      title="Payouts"
      about={
        !data
          ? "Money that leaves the float."
          : data.minimumMinor === null
            ? (notAgreed ?? "Nothing can be paid out yet: how much has to stay in the float is not agreed.")
            : `${formatMinor(data.payableMinor)} could be paid out now: ${own} money, less open card payments and debts${data.minimumMinor === "0" ? "" : `, and less ${formatMinor(data.minimumMinor)} that have to stay`}.`
      }
      actions={actions}
    >
      <DataTable
        label="Payouts"
        from={{ ...payouts, data: data?.items }}
        rowKey={(r) => r.id}
        empty={{ title: "Nothing was paid out yet" }}
        columns={[
          { head: "Amount", cell: (r) => formatMinor(r.amountMinor) },
          { head: "Status", cell: (r) => <State kind="payout" value={r.state} /> },
          { head: "Bank reference", cell: (r) => r.bankReference ?? <None /> },
          { head: "Set aside", cell: (r) => <When value={r.createdAt} /> },
          { head: "Ended", cell: (r) => <When value={r.endedAt} />, extra: true },
          !!rowActions && { head: "", right: true, cell: (r) => rowActions(r) },
        ]}
      />
    </Card>
  );
}
