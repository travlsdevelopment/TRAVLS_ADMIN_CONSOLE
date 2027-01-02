"use client";
import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { type ApiError, get, toApiError } from "@/core/api";
import { useData, useFilters, usePages } from "@/core/data";
import { count, humanize } from "@/core/format";
import { formatMinor } from "@/core/money";
import { DataTable } from "@/core/table";
import { Button, Card, Empty, ErrorNotice, Id, Labeled, Load, Notice, Recorded, When } from "@/core/ui";
import { accountName, accountType, ledgerProblem } from "@/words";
import { useTenant } from "./tenant";

interface Total {
  account: string;
  type: string;
  currency: string;
  accounts: number;
  availableMinor: string;
  heldMinor: string;
}
interface Journal {
  id: string;
  type: string;
  operationId: string;
  currency: string;
  description: string | null;
  reversesJournalId: string | null;
  postedAt: string;
  lines: Array<{ account: string; customerId: string | null; cardId: string | null; side: "DEBIT" | "CREDIT"; minor: string }>;
}
interface Checked {
  ok: boolean;
  problems: Array<{ problem: string; reference: string }>;
}
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function LedgerTab() {
  const { api } = useTenant();
  const [filters, setFilters] = useFilters("operation");
  const totals = useData<Total[]>(`${api}/ledger/totals`);
  const journals = usePages<Journal>(`${api}/ledger/journals`, { operationId: filters.operation });
  const [operation, setOperation] = useState(filters.operation);
  const [checked, setChecked] = useState<Checked | ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  async function check() {
    setBusy(true);
    setChecked(await get<Checked>(`${api}/ledger/check`).catch(toApiError));
    setBusy(false);
  }
  const invalid = operation.trim() !== "" && !UUID.test(operation.trim());
  return (
    <>
      <Recorded />
      <div className="grid gap-6">
        {checked instanceof Error ? (
          <ErrorNotice error={checked} />
        ) : (
          checked &&
          (checked.ok ? (
            <Notice tone="ok" title="Everything fits: all balances were computed again from the journals." />
          ) : (
            <Notice tone="bad" title={`The ledger has ${checked.problems.length} problems. Follow the runbook for incidents (docs/runbooks/incident.md).`}>
              <ul className="mt-2 grid gap-1">
                {checked.problems.map((p, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-2">
                    {ledgerProblem(p.problem)} <Id value={p.reference} />
                  </li>
                ))}
              </ul>
            </Notice>
          ))
        )}
        <Card
          flush
          title="Balances"
          about="For each kind of account"
          actions={
            <Button busy={busy} onClick={() => void check()}>
              {!busy && <ShieldCheck aria-hidden className="size-4" />}
              Check now
            </Button>
          }
        >
          <DataTable
            label="Totals of the accounts"
            from={totals}
            rowKey={(t) => `${t.account}:${t.currency}`}
            empty={{ title: "The ledger is not open yet", text: "Nothing was booked for this partner. In production, the chart of accounts has to be approved first." }}
            columns={[
              { head: "Account", cell: (t) => accountName(t.account) },
              { head: "Kind", cell: (t) => accountType(t.type) },
              { head: "Accounts", right: true, cell: (t) => count(t.accounts) },
              { head: "Free", right: true, cell: (t) => formatMinor(t.availableMinor, t.currency) },
              { head: "Set aside", right: true, cell: (t) => formatMinor(t.heldMinor, t.currency) },
            ]}
          />
        </Card>
        <Card flush title="Journals" about="The newest first. Nothing here can be changed.">
          <form
            className="flex flex-wrap items-end gap-3 border-b border-line px-5 py-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!invalid) setFilters({ operation: operation.trim().toLowerCase() });
            }}
          >
            <Labeled label="Operation" className="w-full max-w-sm" error={invalid ? "This is no id" : undefined}>
              {(props) => <input {...props} className="field font-mono text-[13px]" placeholder="Id of the operation" value={operation} onChange={(e) => setOperation(e.target.value)} />}
            </Labeled>
            <Button type="submit">Filter</Button>
            {filters.operation && (
              <Button tone="ghost" onClick={() => (setOperation(""), setFilters({ operation: "" }))}>
                Show all
              </Button>
            )}
          </form>
          <Load from={journals}>
            {(rows) =>
              rows.length ? (
                <ol>
                  {rows.map((j) => (
                    <li key={j.id} className="border-b border-line px-5 py-4 last:border-0">
                      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                        <p className="font-medium">
                          {humanize(j.type)}
                          {j.reversesJournalId && " (reversal)"}
                        </p>
                        <p className="text-[13px] text-muted">
                          <When value={j.postedAt} />
                        </p>
                      </div>
                      <p className="mb-3 flex flex-wrap items-center gap-x-4 text-[13px] text-muted">
                        {j.description && <span>{j.description}</span>}
                        <span className="inline-flex items-center gap-1">
                          Operation <Id value={j.operationId} />
                        </span>
                      </p>
                      <table className="w-full max-w-3xl">
                        <thead className="text-[13px] text-muted">
                          <tr>
                            <th scope="col" className="pb-1 text-left font-normal">Account</th>
                            <th scope="col" className="pb-1 text-right font-normal">Debit</th>
                            <th scope="col" className="pb-1 text-right font-normal">Credit</th>
                          </tr>
                        </thead>
                        <tbody>
                          {j.lines.map((l, i) => (
                            <tr key={i} className="border-t border-line">
                              <td className="py-1.5">{accountName(l.account)}</td>
                              <td className="py-1.5 pl-4 text-right">{l.side === "DEBIT" && formatMinor(l.minor, j.currency)}</td>
                              <td className="py-1.5 pl-4 text-right">{l.side === "CREDIT" && formatMinor(l.minor, j.currency)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </li>
                  ))}
                </ol>
              ) : (
                <Empty title="No journals">{filters.operation ? "Nothing was booked for this operation." : "Bookings appear here."}</Empty>
              )
            }
          </Load>
          {journals.more && (
            <div className="flex justify-center border-t border-line p-3">
              <Button tone="ghost" busy={journals.busy} onClick={journals.more}>
                Load more
              </Button>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
