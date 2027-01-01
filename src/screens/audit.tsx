"use client";
import { useMemo } from "react";
import { usePages } from "@/core/data";
import { useSession } from "@/core/session";
import type { Company } from "@/core/types";
import { PageHeader } from "@/core/ui";
import { Audit } from "@/features/audit";
import { PeopleProvider } from "@/features/people";

const GROUPS = [
  ["tenant.*", "Tenants and configuration"],
  ["approval.*", "Decisions of a second person"],
  ["staff.*", "Staff and sign-in"],
  ["customer.*", "Customers"],
  ["kyc.*", "Verification"],
  ["ledger.*", "Ledger"],
  ["operation.*", "Unclear operations"],
  ["reconciliation.*", "Reconciliation"],
  ["api_key.*", "API keys"],
  ["webhook.*", "Webhooks"],
] as const;
export function AuditPage() {
  const { can } = useSession();
  const tenants = usePages<Company>(can("tenant.read") ? "admin/tenants" : null, { limit: "100" });
  const names = useMemo(() => tenants.data?.map((t) => [t.id, t.displayName] as const) ?? [], [tenants.data]);
  return (
    <PeopleProvider path="admin/staff">
      <PageHeader title="Audit">What staff of TRAVLS and of all partners did.</PageHeader>
      <Audit path="admin/audit" groups={GROUPS} tenants={names} />
    </PeopleProvider>
  );
}
