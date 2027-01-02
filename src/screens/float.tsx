"use client";
import { useActions } from "@/core/action";
import { post } from "@/core/api";
import { useData } from "@/core/data";
import { month } from "@/core/format";
import { formatMinor, toCents } from "@/core/money";
import { useSession } from "@/core/session";
import { Button, Load, Menu, NOT_ALLOWED, Notice, Recorded, RefreshButton, TextLink } from "@/core/ui";
import { FeeShareCard, type FeeShares, type Float, FloatParts, type Payout, PayoutCard, type Payouts } from "@/features/money";
import { useTenant } from "./tenant";

export function FloatTab() {
  const { tenant, api, base } = useTenant();
  const { can } = useSession();
  const { run } = useActions();
  const float = useData<Float>(`${api}/float`);
  const payouts = useData<Payouts>(`${api}/float/payouts`);
  const shares = useData<FeeShares>(`${api}/float/fee-shares`);
  const refresh = () => Promise.all([float.refresh(), payouts.refresh(), shares.refresh()]);
  const closed = tenant.status === "CLOSED" && "This tenant is closed";
  const mayNot = (permission: string) => closed || (!can(permission) && NOT_ALLOWED);

  const fund = () =>
    run({
      title: "Add money to the float",
      text: (
        <Notice tone="warn" title="This transfers nothing.">
          It books money that is already at the provider. When it is not there, the second person cannot approve.
        </Notice>
      ),
      confirm: "Ask for approval",
      second: true,
      fields: [
        { name: "amount", label: "Amount in US dollars", type: "money" },
        { name: "reference", label: "Bank reference", min: 3, max: 100, hint: "The number of the transfer to the provider." },
      ],
      send: ({ amount, reference, reason }) => post(`${api}/float/funding`, { amountMinor: toCents(amount!), reference, reason }),
      after: refresh,
    });
  const payOut = (most: string) =>
    run({
      title: "Pay money out",
      text: `At most ${formatMinor(most)}: the partner's own money, less open card payments and debts, and less what has to stay in the float. After approval the amount is set aside. Then make the bank transfer and record it here.`,
      confirm: "Ask for approval",
      second: true,
      fields: [{ name: "amount", label: "Amount in US dollars", type: "money", check: (v) => (BigInt(toCents(v) ?? 0) > BigInt(most) ? `At most ${formatMinor(most)}` : undefined) }],
      send: ({ amount, reason }) => post(`${api}/float/payouts`, { amountMinor: toCents(amount!), reason }),
      after: refresh,
    });
  const paid = (p: Payout) =>
    run({
      title: "Record the bank transfer",
      text: `${formatMinor(p.amountMinor)} leave the books of this partner. Do this only after the transfer was made.`,
      confirm: "Record as paid",
      fields: [{ name: "bankReference", label: "Bank reference", min: 3, max: 100, hint: "The number of the transfer. Never the number of an account." }],
      send: ({ bankReference, reason }) => post(`${api}/float/payouts/${p.id}/paid`, { bankReference, reason }),
      after: refresh,
      success: "Payout recorded",
    });
  const cancel = (p: Payout) =>
    run({
      title: "Cancel this payout",
      text: `Only when no transfer was made. Otherwise the partner would have ${formatMinor(p.amountMinor)} twice.`,
      confirm: "Ask for approval",
      danger: true,
      second: true,
      send: ({ reason }) => post(`${api}/float/payouts/${p.id}/cancellation`, { reason }),
      after: refresh,
    });
  const payShare = ({ month: until, dueMinor }: FeeShares) =>
    run({
      title: "Pay the fees to the partner",
      text: `${formatMinor(dueMinor)} become the partner's own money: everything earned until the end of ${month(until)} that was not paid yet. The dollars stay in the float.`,
      confirm: "Ask for approval",
      second: true,
      send: ({ reason }) => post(`${api}/float/fee-shares`, { month: until, amountMinor: dueMinor, reason }),
      after: refresh,
    });
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Recorded />
        <RefreshButton from={{ busy: float.busy, refresh }} />
      </div>
      <div className="mt-2 grid gap-6">
        <Load from={float}>
          {(f) => (
            <FloatParts
              float={f}
              actions={
                <Button tone="primary" blocked={mayNot("tenant.float.fund")} onClick={fund}>
                  Add money
                </Button>
              }
            />
          )}
        </Load>
        <div className="grid items-start gap-6 2xl:grid-cols-2">
          <PayoutCard
            payouts={payouts}
            notAgreed={
              <>
                Nothing can be paid out yet: how much has to stay in the float is not agreed. <TextLink href={`${base}/configuration`}>Go to the configuration</TextLink>
              </>
            }
            actions={
              payouts.data && (
                <Button blocked={mayNot("tenant.float.payout") || (payouts.data.minimumMinor === null && "Set first how much has to stay in the float") || (payouts.data.payableMinor === "0" && "Nothing can be paid out now")} onClick={() => payOut(payouts.data!.payableMinor)}>
                  Pay out
                </Button>
              )
            }
            rowActions={(p) =>
              p.state === "RESERVED" && (
                <Menu
                  label="Change"
                  items={[
                    { label: "Record as paid", about: "After the bank transfer", blocked: mayNot("tenant.float.payout"), onSelect: () => paid(p) },
                    { label: "Cancel", about: "Needs a second person", danger: true, blocked: mayNot("tenant.float.payout"), onSelect: () => cancel(p) },
                  ]}
                />
              )
            }
          />
          <FeeShareCard
            shares={shares}
            actions={
              shares.data && (
                <Button blocked={mayNot("tenant.fee_share.pay") || (shares.data.dueMinor === "0" && "Nothing is due")} onClick={() => payShare(shares.data!)}>
                  Pay fees
                </Button>
              )
            }
          />
        </div>
      </div>
    </>
  );
}
