"use client";
import { ArrowLeftRight, BookOpenText, Code, CreditCard, FileClock, Globe, Landmark, LayoutGrid, Settings, ShieldCheck, Users, UsersRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { type Action, useActions } from "@/core/action";
import { post } from "@/core/api";
import { type Result, useData } from "@/core/data";
import { useSession } from "@/core/session";
import type { Company, Pending } from "@/core/types";
import { cx, Empty, Load, Menu, type MenuItem, NOT_ALLOWED, PageHeader, State, useMarker } from "@/core/ui";
import { PeopleProvider } from "@/features/people";

interface Tenant extends Pick<Result<Company>, "refresh"> {
  tenant: Company;
  /** `admin/tenants/<id>`, for the gateway. */
  api: string;
  /** `/tenants/<id>`, for links. */
  base: string;
}
const Context = createContext<Tenant | null>(null);
export function useTenant(): Tenant {
  const tenant = useContext(Context);
  if (!tenant) throw new Error("useTenant needs a TenantFrame");
  return tenant;
}
const TABS: Array<{ path: string; label: string; icon: LucideIcon; any: string[] }> = [
  { path: "", label: "Summary", icon: LayoutGrid, any: ["tenant.read"] },
  { path: "/configuration", label: "Configuration", icon: Settings, any: ["tenant.read"] },
  { path: "/domains", label: "Domains", icon: Globe, any: ["tenant.read"] },
  { path: "/customers", label: "Customers", icon: Users, any: ["customer.read"] },
  { path: "/verification", label: "Verification", icon: ShieldCheck, any: ["kyc.read"] },
  { path: "/cards", label: "Cards", icon: CreditCard, any: ["transaction.read"] },
  { path: "/float", label: "Float", icon: Landmark, any: ["ledger.read"] },
  { path: "/ledger", label: "Ledger", icon: BookOpenText, any: ["ledger.read"] },
  { path: "/operations", label: "Operations", icon: ArrowLeftRight, any: ["ledger.read"] },
  { path: "/developers", label: "Developers", icon: Code, any: ["api_key.rotate", "webhook.manage"] },
  { path: "/staff", label: "Staff", icon: UsersRound, any: ["staff.read"] },
  { path: "/activity", label: "Activity", icon: FileClock, any: ["audit.read"] },
];

export function TenantFrame({ children }: { children: ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const { can } = useSession();
  const path = usePathname();
  const tenant = useData<Company>(can("tenant.read") ? `admin/tenants/${id}` : null);
  const base = `/tenants/${id}`;
  const here = TABS.find((t) => (t.path ? path.startsWith(base + t.path) : path === base));
  const current = useRef<HTMLAnchorElement>(null);
  const loaded = !!tenant.data;
  const [list, marker] = useMarker<HTMLUListElement, HTMLLIElement>(loaded ? here?.path : undefined);
  useEffect(() => {
    current.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [path, loaded]);
  return (
    <Load from={tenant}>
      {(t) => (
        <Context value={{ tenant: t, refresh: tenant.refresh, api: `admin/tenants/${id}`, base }}>
          <PeopleProvider path="admin/staff">
            <PageHeader title={t.displayName} crumbs={[["Tenants", "/tenants"]]} badge={<State kind="tenant" value={t.status} />} actions={<StatusActions />} />
            <nav aria-label="Tenant" className="mb-5 overflow-x-auto rounded-xl border border-panel-line bg-surface px-3 shadow-card sm:px-5">
              <ul ref={list} className="relative flex w-max">
                <li ref={marker} aria-hidden role="presentation" className="marker border-b-[3px] border-mark" />
                {TABS.filter((tab) => tab.any.some(can)).map((tab) => (
                  <li key={tab.path}>
                    <Link
                      ref={tab === here ? current : undefined}
                      href={base + tab.path}
                      aria-current={tab === here ? "page" : undefined}
                      data-chosen={tab === here ? "" : undefined}
                      className={cx(
                        "relative flex items-center gap-2 px-3 py-[19px] font-medium transition-colors whitespace-nowrap -outline-offset-4",
                        tab === here ? "text-ink" : "text-muted hover:text-ink",
                      )}
                    >
                      {/* With icons, all tabs only fit on wide screens. */}
                      <tab.icon aria-hidden className="hidden size-[18px] min-[90rem]:block" strokeWidth={1.8} />
                      {tab.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            {/* Not shown means not loaded, so nothing is recorded either. */}
            {here && !here.any.some(can) ? <Empty title="Your role does not include this page" /> : children}
          </PeopleProvider>
        </Context>
      )}
    </Load>
  );
}

function StatusActions() {
  const items = useStatusActions();
  return items.length ? <Menu label="Actions" items={items} /> : null;
}
export function useStatusActions(): MenuItem[] {
  const { tenant: t, api, refresh } = useTenant();
  const { can } = useSession();
  const { run } = useActions();
  const act = (path: string, permission: string, item: Pick<MenuItem, "label" | "about" | "danger">, action: Omit<Action<Company | Pending>, "send" | "after">): MenuItem => ({
    ...item,
    blocked: !can(permission) && NOT_ALLOWED,
    onSelect: () => run<Company | Pending>({ ...action, send: ({ reason }) => post(`${api}/${path}`, { reason }), after: refresh }),
  });
  const all = {
    submit: act("submit", "tenant.update", { label: "Submit for review", about: "The setup is complete" }, { title: "Submit for review", text: "The tenant is then ready for activation.", confirm: "Submit", success: "Submitted for review" }),
    back: act("return", "tenant.update", { label: "Send back", about: "Something is missing" }, { title: "Send back to setup", text: "The tenant can be corrected and submitted again.", confirm: "Send back", success: "Sent back" }),
    activate: act(
      "activate",
      "tenant.activate",
      { label: "Activate", about: "Needs a second person" },
      { title: `Activate ${t.displayName}`, text: "The API keys of this partner then work: its server can create customers and start transactions.", confirm: "Ask for activation", second: true },
    ),
    restrict: act(
      "restrict",
      "tenant.suspend",
      { label: "Restrict", about: "No new transactions", danger: true },
      { title: `Restrict ${t.displayName}`, text: "Staff can sign in, and API keys can read. No new transaction can start.", confirm: "Restrict tenant", danger: true, typed: t.slug, success: "Tenant restricted" },
    ),
    suspend: act(
      "suspend",
      "tenant.suspend",
      { label: "Suspend", about: "All access ends at once", danger: true },
      { title: `Suspend ${t.displayName}`, text: "This works at once. All staff and API keys of this partner lose access, and the cards of its customers are frozen.", confirm: "Suspend tenant", danger: true, typed: t.slug, success: "Tenant suspended" },
    ),
    close: act(
      "close",
      "tenant.close",
      { label: "Close", about: "For ever. Needs a second person", danger: true },
      { title: `Close ${t.displayName}`, text: "This cannot be undone.", confirm: "Ask for closing", danger: true, typed: t.slug, second: true },
    ),
  };
  return (
    {
      PENDING: [all.submit, all.close],
      UNDER_REVIEW: [all.activate, all.back, all.close],
      ACTIVE: [all.restrict, all.suspend, all.close],
      RESTRICTED: [all.activate, all.suspend, all.close],
      SUSPENDED: [all.activate, all.close],
    }[t.status] ?? []
  );
}
