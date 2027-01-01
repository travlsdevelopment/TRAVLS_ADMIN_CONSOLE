"use client";
import { Ban, CalendarDays, Hourglass, ShieldCheck, UserRoundPlus, Users } from "lucide-react";
import { useData, usePages } from "@/core/data";
import { count } from "@/core/format";
import { useSession } from "@/core/session";
import { DataTable } from "@/core/table";
import { Card, Hero, Load, None, Notice, RefreshButton, State, TextLink, Tile, Tiles, When } from "@/core/ui";
import { stateOptions } from "@/core/words";
import { Funnel, type Numbers } from "@/features/numbers";

interface Platform {
  tenants: Record<string, number>;
  numbers: Partial<Numbers>;
  notCounted: number;
  oldestAsOf: string | null;
}
interface TenantRow {
  tenantId: string;
  slug: string;
  displayName: string;
  status: string;
  numbers: Numbers | null;
  asOf: string | null;
}
export function OverviewPage() {
  const { can } = useSession();
  const platform = useData<Platform>(can("tenant.read") ? "admin/overview" : null);
  const tenants = usePages<TenantRow>(can("tenant.read") ? "admin/overview/tenants" : null);
  const all = { busy: platform.busy || tenants.busy, refresh: () => Promise.all([platform.refresh(), tenants.refresh()]) };
  return (
    <>
      <Hero title="Overview" actions={<RefreshButton from={all} />}>
        {platform.data?.oldestAsOf && (
          <>
            All partners together. The oldest number was counted <When value={platform.data.oldestAsOf} relative />.
          </>
        )}
      </Hero>
      <div className="grid gap-6">
        <Load from={platform}>
          {({ tenants: byStatus, numbers: n, notCounted }) => (
            <>
              {notCounted > 0 && <Notice tone="plain">{notCounted === 1 ? "1 tenant is not counted yet." : `${notCounted} tenants are not counted yet.`}</Notice>}
              <Card title="Customers" about="All partners together. Days are local to each tenant.">
                <Tiles>
                  <Tile lead icon={Users} label="Total" value={count(n.customers)} />
                  <Tile icon={UserRoundPlus} label="New today" value={count(n.newToday)} />
                  <Tile icon={CalendarDays} label="New in 7 days" value={count(n.newLast7Days)} />
                  <Tile icon={Hourglass} label="In review" value={count(n.inReview)} />
                  <Tile icon={ShieldCheck} label="Verified" value={count(n.verified)} />
                  <Tile icon={Ban} label="Restricted" value={count(n.restricted)} tone={n.restricted ? "warn" : undefined} />
                </Tiles>
              </Card>
              <div className="grid items-start gap-6 lg:grid-cols-2">
                <Card title="Tenants by status">
                  <ul className="grid gap-2.5">
                    {stateOptions("tenant")
                      .filter(([key]) => byStatus[key])
                      .map(([key]) => (
                        <li key={key} className="flex items-center justify-between">
                          <State kind="tenant" value={key} />
                          <span className="flex items-center gap-3">
                            <span className="font-medium">{count(byStatus[key])}</span>
                            <TextLink href={`/tenants?status=${key}`}>Show</TextLink>
                          </span>
                        </li>
                      ))}
                    {Object.keys(byStatus).length === 0 && <None>No tenants yet</None>}
                  </ul>
                </Card>
                <Funnel
                  numbers={{ customers: 0, active: 0, restricted: 0, closed: 0, newToday: 0, newLast7Days: 0, newLast30Days: 0, verificationNotStarted: 0, waitingForCustomer: 0, inReview: 0, verified: 0, rejected: 0, ...n }}
                />
              </div>
            </>
          )}
        </Load>
        <Card flush title="Tenants" about="Sorted by short name">
          <DataTable
            label="Numbers of each tenant"
            from={tenants}
            rowKey={(t) => t.tenantId}
            href={(t) => `/tenants/${t.tenantId}`}
            empty={{ title: "No tenants yet", action: can("tenant.create") && <TextLink href="/tenants/new">Create the first one</TextLink> }}
            columns={[
              { head: "Tenant", cell: (t) => t.displayName },
              { head: "Status", cell: (t) => <State kind="tenant" value={t.status} /> },
              { head: "Customers", right: true, cell: (t) => (t.numbers ? count(t.numbers.customers) : <None />) },
              {
                head: "In review",
                right: true,
                cell: (t) =>
                  t.numbers?.inReview && can("kyc.read") ? (
                    <TextLink href={`/tenants/${t.tenantId}/verification`}>{count(t.numbers.inReview)}</TextLink>
                  ) : t.numbers ? (
                    count(t.numbers.inReview)
                  ) : (
                    <None />
                  ),
              },
              { head: "Waiting for customer", right: true, cell: (t) => (t.numbers ? count(t.numbers.waitingForCustomer) : <None />) },
              { head: "Counted", right: true, cell: (t) => (t.asOf ? <When value={t.asOf} relative /> : <None>Not yet</None>) },
            ]}
          />
        </Card>
      </div>
    </>
  );
}
