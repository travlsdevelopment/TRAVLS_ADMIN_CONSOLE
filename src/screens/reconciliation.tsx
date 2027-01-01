"use client";
import { useActions } from "@/core/action";
import { post } from "@/core/api";
import { useData } from "@/core/data";
import { formatMinor } from "@/core/money";
import { useSession } from "@/core/session";
import { Badge, Button, Card, Empty, Facts, Load, NOT_ALLOWED, Notice, PageHeader, Recorded, RefreshButton, When } from "@/core/ui";
import { range } from "./operations";

interface Account {
  asset: string;
  providerMinor: string;
  expectedLowMinor: string;
  expectedHighMinor: string;
  differenceMinor: string;
  differenceSince: string | null;
  confirmedMinor: string;
  covered: boolean;
  checkedAt: string;
}
export function ReconciliationPage() {
  const { can } = useSession();
  const { run } = useActions();
  const accounts = useData<{ items: Account[] }>("admin/reconciliation");
  const confirm = (a: Account) =>
    run({
      title: "Confirm this difference",
      text: `${formatMinor(a.differenceMinor)} are money of TRAVLS itself, such as a transfer to the provider. This changes no book of a partner.`,
      confirm: "Ask for approval",
      second: true,
      fields: [{ name: "reference", label: "Reference", min: 3, max: 100, hint: "Such as the number of the bank transfer." }],
      send: ({ reference, reason }) => post("admin/reconciliation/confirmations", { differenceMinor: a.differenceMinor, reference, reason }),
      after: () => accounts.refresh(),
    });
  return (
    <>
      <PageHeader title="Reconciliation" actions={<RefreshButton from={accounts} />}>
        The balances of TRAVLS at the provider against the books of all partners together.
      </PageHeader>
      <Recorded />
      <Load from={accounts}>
        {({ items }) =>
          items.length ? (
            <div className="grid items-start gap-6 xl:grid-cols-2">
              {items.map((a) => {
                const differs = a.differenceMinor !== "0";
                return (
                  <Card
                    key={a.asset}
                    title={
                      <span className="flex flex-wrap items-center gap-3">
                        {a.asset === "USD" ? "US dollars" : a.asset}
                        <Badge tone={differs ? "bad" : "ok"}>{differs ? "Differs" : "Fits"}</Badge>
                      </span>
                    }
                    actions={
                      differs &&
                      a.asset === "USD" && (
                        <Button blocked={!can("reconciliation.confirm") && NOT_ALLOWED} onClick={() => confirm(a)}>
                          Confirm difference
                        </Button>
                      )
                    }
                  >
                    {!a.covered && (
                      <div className="mb-5">
                        <Notice tone="bad" title="The provider has less than partners and customers own." />
                      </div>
                    )}
                    <Facts
                      items={[
                        ["At the provider", <span key="p" className="font-medium">{formatMinor(a.providerMinor, a.asset)}</span>],
                        ["Expected", range(a.expectedLowMinor, a.expectedHighMinor, a.asset)],
                        ["Difference", <span key="d" className={differs ? "font-medium text-bad" : undefined}>{formatMinor(a.differenceMinor, a.asset)}</span>],
                        a.differenceSince && ["Differs since", <When key="s" value={a.differenceSince} />],
                        ["Confirmed as money of TRAVLS", formatMinor(a.confirmedMinor, a.asset)],
                        ["Compared", <When key="c" value={a.checkedAt} />],
                      ]}
                    />
                  </Card>
                );
              })}
            </div>
          ) : (
            <Card>
              <Empty title="Nothing was compared yet">This happens once an hour, as soon as the provider is connected.</Empty>
            </Card>
          )
        }
      </Load>
    </>
  );
}
