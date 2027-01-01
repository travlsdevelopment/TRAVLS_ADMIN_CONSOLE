"use client";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useFilters, usePages } from "@/core/data";
import { countryName } from "@/core/format";
import { useSession } from "@/core/session";
import { DataTable } from "@/core/table";
import type { Company } from "@/core/types";
import { Button, buttonClass, Card, NOT_ALLOWED, PageHeader, RefreshButton, Select, State, When } from "@/core/ui";
import { stateOptions } from "@/core/words";

export function TenantsPage() {
  const { can } = useSession();
  const [filters, setFilters] = useFilters("status");
  const tenants = usePages<Company>("admin/tenants", filters);
  const add = (
    <>
      <Plus aria-hidden className="size-4" />
      New tenant
    </>
  );
  return (
    <>
      <PageHeader
        title="Tenants"
        actions={
          can("tenant.create") ? (
            <Link href="/tenants/new" className={buttonClass("primary")}>
              {add}
            </Link>
          ) : (
            <Button tone="primary" blocked={NOT_ALLOWED}>
              {add}
            </Button>
          )
        }
      >
        Every partner with its own customers, plan and staff.
      </PageHeader>
      <Card
        flush
        title="All tenants"
        about="Sorted by short name"
        actions={
          <>
            <Select label="Status" all="All" value={filters.status} onChange={(status) => setFilters({ status })} options={stateOptions("tenant")} />
            <RefreshButton from={tenants} />
          </>
        }
      >
        <DataTable
          label="Tenants"
          from={tenants}
          rowKey={(t) => t.id}
          href={(t) => `/tenants/${t.id}`}
          empty={{ title: "No tenants", text: filters.status ? "No tenant has this status." : "Create the first partner to begin." }}
          columns={[
            { head: "Name", cell: (t) => t.displayName },
            { head: "Short name", cell: (t) => <code className="text-[13px]">{t.slug}</code> },
            { head: "Status", cell: (t) => <State kind="tenant" value={t.status} /> },
            { head: "Country", cell: (t) => countryName(t.countryCode) },
            { head: "Created", cell: (t) => <When value={t.createdAt} />, extra: true },
          ]}
        />
      </Card>
    </>
  );
}
