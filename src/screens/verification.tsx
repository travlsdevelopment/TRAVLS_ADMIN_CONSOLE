"use client";
import { useFilters, usePages } from "@/core/data";
import { DataTable } from "@/core/table";
import { Button, Card, None, Recorded, RefreshButton, Select, State, When } from "@/core/ui";
import { fieldName, KYC_MODES, type KycMode, stateOptions } from "@/core/words";
import { useTenant } from "./tenant";

export interface Case {
  id: string;
  customerId: string;
  mode: string;
  status: string;
  swipeoStatus: string | null;
  complianceDecision: string | null;
  missingFields: string[];
  submittedAt: string | null;
  lastProviderSyncAt: string | null;
  createdAt: string;
  updatedAt: string;
}
export const modeName = (mode: string) => KYC_MODES[mode as KycMode]?.[0] ?? mode;

export function VerificationTab() {
  const { api, base } = useTenant();
  const [filters, setFilters] = useFilters("status", "customer");
  const cases = usePages<Case>(`${api}/kyc/cases`, { status: filters.status, customerId: filters.customer });
  return (
    <>
      <Recorded />
      <Card
        flush
        title={filters.customer ? "Case of one customer" : "Cases"}
        about="TRAVLS can reject, and take that back. By hand, it can approve only whom the provider has approved partly."
        actions={
          <>
            {filters.customer && (
              <Button tone="ghost" onClick={() => setFilters({ customer: "" })}>
                Show all
              </Button>
            )}
            <Select
              label="Status"
              all="All"
              value={filters.status}
              onChange={(status) => setFilters({ status })}
              options={stateOptions("verification").filter(([key]) => key !== "EXPIRED" && key !== "CANCELLED")}
            />
            <RefreshButton from={cases} />
          </>
        }
      >
        <DataTable
          label="Verification cases"
          from={cases}
          rowKey={(c) => c.id}
          href={(c) => `${base}/verification/${c.id}`}
          empty={{ title: "No cases", text: filters.status ? "No case has this status." : "A case starts when a customer begins the verification." }}
          columns={[
            { head: "Case", cell: (c) => <span className="font-mono text-[13px]">{c.id.slice(0, 8)}…{c.id.slice(-4)}</span> },
            { head: "Status", cell: (c) => <State kind="verification" value={c.status} /> },
            { head: "Decided by", cell: (c) => (c.complianceDecision ? `TRAVLS: ${c.complianceDecision === "APPROVED" ? "approved" : "rejected"}` : <None />) },
            { head: "Missing", cell: (c) => (c.missingFields.length ? c.missingFields.map(fieldName).join(", ") : <None />) },
            { head: "Sent", cell: (c) => <When value={c.submittedAt} /> },
            { head: "Last change", cell: (c) => <When value={c.updatedAt} /> },
          ]}
        />
      </Card>
    </>
  );
}
