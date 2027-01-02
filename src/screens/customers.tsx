"use client";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { type ApiError, post, toApiError } from "@/core/api";
import { useFilters, usePages } from "@/core/data";
import { DataTable } from "@/core/table";
import { Button, Card, ErrorNotice, Labeled, Notice, Recorded, RefreshButton, Select, State, When } from "@/core/ui";
import { stateOptions } from "@/core/words";
import { useTenant } from "./tenant";

interface CustomerRow {
  id: string;
  status: string;
  restrictedByTenantAt: string | null;
  restrictedByPlatformAt: string | null;
  verification: string | null;
  createdAt: string;
}
export function CustomersTab() {
  const { api, base } = useTenant();
  const router = useRouter();
  const [filters, setFilters] = useFilters("status");
  const customers = usePages<CustomerRow>(`${api}/customers`, filters);
  const [by, setBy] = useState<"email" | "externalReference">("email");
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  async function find() {
    setBusy(true);
    setError(null);
    try {
      const { id } = await post<{ id: string }>(`${api}/customers/find`, { [by]: value.trim() });
      router.push(`${base}/customers/${id}`);
    } catch (e) {
      setError(toApiError(e));
      setBusy(false);
    }
  }
  return (
    <>
      <Recorded />
      <Card className="mb-6">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void find();
          }}
        >
          <Labeled label="Find a customer by" className="w-full sm:w-60">
            {(props) => (
              <select {...props} className="field" value={by} onChange={(e) => (setBy(e.target.value as typeof by), setValue(""), setError(null))}>
                <option value="email">E-mail address</option>
                <option value="externalReference">Customer id at the partner</option>
              </select>
            )}
          </Labeled>
          <Labeled label={by === "email" ? "The whole e-mail address" : "The whole id"} className="w-full max-w-md">
            {(props) => (
              <input
                {...props}
                type={by === "email" ? "email" : "text"}
                required
                maxLength={by === "email" ? 254 : 100}
                pattern={by === "email" ? undefined : "[A-Za-z0-9_.:\\-]+"}
                title={by === "email" ? undefined : "Letters, digits and . _ : -"}
                className="field"
                autoComplete="off"
                spellCheck={false}
                value={value}
                onChange={(e) => (setValue(e.target.value), setError(null))}
              />
            )}
          </Labeled>
          <Button type="submit" busy={busy}>
            <Search aria-hidden className="size-4" />
            Find
          </Button>
          <p className="basis-full text-[13px] text-muted">Only the exact address or id is found.</p>
        </form>
        {error && <div className="mt-4">{error.code === "NOT_FOUND" ? <Notice tone="plain" title={by === "email" ? "Nobody at this partner has this address." : "Nobody at this partner has this id."} /> : <ErrorNotice error={error} />}</div>}
      </Card>
      <Card
        flush
        title="Customers"
        about="Names and addresses appear only when you open one customer."
        actions={
          <>
            <Select label="Status" all="All" value={filters.status} onChange={(status) => setFilters({ status })} options={stateOptions("customer")} />
            <RefreshButton from={customers} />
          </>
        }
      >
        <DataTable
          label="Customers"
          from={customers}
          rowKey={(c) => c.id}
          href={(c) => `${base}/customers/${c.id}`}
          empty={{ title: "No customers", text: filters.status ? "Nobody has this status." : "This partner has not created anybody yet." }}
          columns={[
            { head: "Customer", cell: (c) => <span className="font-mono text-[13px]">{c.id.slice(0, 8)}…{c.id.slice(-4)}</span> },
            { head: "Status", cell: (c) => <State kind="customer" value={c.status} /> },
            { head: "Restricted by", cell: (c) => restrictedBy(c) },
            { head: "Verification", cell: (c) => <State kind="verification" value={c.verification} /> },
            { head: "Created", cell: (c) => <When value={c.createdAt} /> },
          ]}
        />
      </Card>
    </>
  );
}
export const restrictedBy = (c: Pick<CustomerRow, "restrictedByTenantAt" | "restrictedByPlatformAt">) =>
  c.restrictedByPlatformAt && c.restrictedByTenantAt ? "TRAVLS and the partner" : c.restrictedByPlatformAt ? "TRAVLS" : c.restrictedByTenantAt ? "The partner" : "–";
