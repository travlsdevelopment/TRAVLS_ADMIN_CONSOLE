"use client";
import { Building2, ChartNoAxesColumn, CreditCard, FileClock, ListChecks, Scale, UsersRound, Webhook } from "lucide-react";
import useSWR from "swr";
import { type ApiError, getInBackground } from "@/core/api";
import { useSession } from "@/core/session";
import type { NavItem } from "@/core/shell";

export const nav: NavItem[] = [
  { href: "/", label: "Overview", icon: ChartNoAxesColumn, permission: "tenant.read" },
  { href: "/tenants", label: "Tenants", icon: Building2, permission: "tenant.read" },
  { href: "/cards", label: "Cards", icon: CreditCard, permission: "transaction.read" },
  { href: "/approvals", label: "Approvals", icon: ListChecks, permission: "approval.decide" },
  { href: "/reconciliation", label: "Reconciliation", icon: Scale, permission: "ledger.read" },
  { href: "/webhooks", label: "Webhooks", icon: Webhook, permission: "webhook.manage" },
  { href: "/staff", label: "Staff", icon: UsersRound, permission: "staff.read", group: "TRAVLS" },
  { href: "/audit", label: "Audit", icon: FileClock, permission: "audit.read", group: "TRAVLS" },
];
/** Requests that wait for this person. Asked every minute, without keeping the session alive. */
export function NavCount({ href }: { href: string }) {
  const { me, can } = useSession();
  const { data } = useSWR<Array<{ requestedBy: string }>, ApiError>(
    href === "/approvals" && can("approval.decide") ? ["background", "admin/approvals"] : null,
    ([, path]: [string, string]) => getInBackground(path),
    { refreshInterval: 60_000 },
  );
  const waiting = data?.filter((a) => a.requestedBy !== me.id).length;
  if (!waiting) return null;
  return (
    <span className="min-w-5 rounded-full bg-gold px-1.5 text-center text-xs leading-5 font-semibold text-on-gold">
      {waiting}
      <span className="sr-only"> waiting for you</span>
    </span>
  );
}
/** Every page of this menu is always shown. */
const NONE: string[] = [];
export const useHidden = () => NONE;
export const Banner = () => null;
/** Platform staff belong to no company, so this never happens to them. */
export const Blocked = () => null;
