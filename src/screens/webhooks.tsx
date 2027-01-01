"use client";
import { CircleCheck, CircleX, Hourglass, Inbox, Repeat, Send, Unlink } from "lucide-react";
import { useData, useFilters, usePages } from "@/core/data";
import { count, humanize } from "@/core/format";
import { DataTable } from "@/core/table";
import { Card, Id, Load, None, Notice, PageHeader, RefreshButton, Select, State, TextLink, Tile, Tiles, When } from "@/core/ui";
import { stateOptions } from "@/core/words";

export interface Sent {
  events: number;
  delivered: number;
  waiting: number;
  givenUp: number;
  attempts: number;
}
export interface Received {
  events: number;
  processed: number;
  ignored: number;
  waiting: number;
  givenUp: number;
}
export interface TenantCounts {
  tenantId: string;
  slug: string;
  displayName: string;
  status: string;
  activeEndpoints: number;
  sent: Sent | null;
  lastDeliveredAt: string | null;
  asOf: string | null;
  received: Received;
  lastReceivedAt: string | null;
}
interface Platform {
  sent: Sent;
  received: Received;
  unmatched: number;
  notCounted: number;
  oldestAsOf: string | null;
}
interface Callback {
  id: string;
  providerEventId: string;
  eventType: string;
  tenantId: string | null;
  tenantName: string | null;
  state: string;
  attempts: number;
  failureReason: string | null;
  receivedAt: string;
  processedAt: string | null;
  nextAttemptAt: string | null;
}
const PERIODS = [
  ["1", "Last 24 hours"],
  ["7", "Last 7 days"],
  ["30", "Last 30 days"],
  ["all", "All time"],
] as const;
/** From the address, where anybody can write anything. */
export const periodOf = (value: string) => (PERIODS.some(([key]) => key === value) ? value : "7");
export const PeriodSelect = ({ value, onChange }: { value: string; onChange: (period: string) => void }) => (
  <Select label="Period" value={value} onChange={onChange} options={PERIODS} />
);

export function WebhooksPage() {
  const [filters, setFilters] = useFilters("period", "state");
  const period = periodOf(filters.period);
  const platform = useData<Platform>(`admin/webhooks/overview?period=${period}`);
  const tenants = usePages<TenantCounts>("admin/webhooks/tenants", { period });
  const both = { busy: platform.busy || tenants.busy, refresh: () => Promise.all([platform.refresh(), tenants.refresh()]) };
  return (
    <>
      <PageHeader
        title="Webhooks"
        actions={
          <>
            <PeriodSelect value={period} onChange={(next) => setFilters({ period: next })} />
            <RefreshButton from={both} />
          </>
        }
      >
        What TRAVLS sends to the servers of partners, and what Swipeo sends to TRAVLS.
      </PageHeader>
      <div className="grid gap-6">
        <Load from={platform}>
          {({ sent, received, unmatched, notCounted, oldestAsOf }) => (
            <>
              {notCounted > 0 && <Notice tone="plain">{notCounted === 1 ? "1 partner is not counted yet." : `${notCounted} partners are not counted yet.`}</Notice>}
              <SentCard sent={sent} asOf={oldestAsOf} />
              <ReceivedCard received={received} unmatched={unmatched} />
            </>
          )}
        </Load>
        <Card flush title="By partner" about="Sorted by short name. Open a partner to see single messages.">
          <DataTable
            label="Webhooks of each partner"
            from={tenants}
            rowKey={(t) => t.tenantId}
            href={(t) => `/webhooks/${t.tenantId}?period=${period}`}
            empty={{ title: "No partners yet" }}
            columns={[
              { head: "Partner", cell: (t) => t.displayName },
              { head: "Endpoints", right: true, cell: (t) => count(t.activeEndpoints) },
              { head: "Sent", right: true, cell: (t) => (t.sent ? count(t.sent.events) : <None>Not yet</None>) },
              { head: "Delivered", right: true, cell: (t) => (t.sent ? count(t.sent.delivered) : <None />) },
              { head: "Waiting", right: true, cell: (t) => (t.sent ? count(t.sent.waiting) : <None />), extra: true },
              { head: "Given up", right: true, cell: (t) => (t.sent ? <Bad value={t.sent.givenUp} /> : <None />) },
              { head: "From Swipeo", right: true, cell: (t) => count(t.received.events) },
              { head: "Swipeo given up", right: true, cell: (t) => <Bad value={t.received.givenUp} /> },
              { head: "Last delivered", right: true, cell: (t) => <When value={t.lastDeliveredAt} relative />, extra: true },
              { head: "Last from Swipeo", right: true, cell: (t) => <When value={t.lastReceivedAt} relative />, extra: true },
            ]}
          />
        </Card>
        <Callbacks state={filters.state} onState={(state) => setFilters({ state })} />
      </div>
    </>
  );
}
const Bad = ({ value }: { value: number }) => <span className={value ? "font-medium text-bad" : undefined}>{count(value)}</span>;

export const SentCard = ({ sent, asOf }: { sent: Sent; asOf: string | null }) => (
  <Card
    title="Sent to partners"
    about={
      asOf ? (
        <>
          Each event counts once for each endpoint. Counted <When value={asOf} relative />.
        </>
      ) : (
        "Each event counts once for each endpoint."
      )
    }
  >
    <Tiles>
      <Tile lead icon={Send} label="Messages" value={count(sent.events)} />
      <Tile icon={CircleCheck} label="Delivered" value={count(sent.delivered)} />
      <Tile icon={Hourglass} label="Waiting" value={count(sent.waiting)} />
      <Tile icon={CircleX} label="Given up" value={count(sent.givenUp)} tone={sent.givenUp ? "bad" : undefined} />
      <Tile icon={Repeat} label="Attempts" note="Requests made" value={count(sent.attempts)} />
    </Tiles>
  </Card>
);
/** `unmatched`: only for all partners together. */
export const ReceivedCard = ({ received, unmatched }: { received: Received; unmatched?: number }) => (
  <Card title="Received from Swipeo" about="A callback that Swipeo repeats counts once. Refused ones, such as with a wrong signature, are not included.">
    <Tiles>
      <Tile lead icon={Inbox} label="Callbacks" value={count(received.events)} />
      <Tile icon={CircleCheck} label="Processed" value={count(received.processed)} />
      <Tile icon={CircleCheck} label="Not needed" value={count(received.ignored)} />
      <Tile icon={Hourglass} label="Waiting" value={count(received.waiting)} />
      <Tile icon={CircleX} label="Given up" value={count(received.givenUp)} tone={received.givenUp ? "bad" : undefined} />
      {unmatched !== undefined && <Tile icon={Unlink} label="No partner found" note="Also in waiting or given up" value={count(unmatched)} tone={unmatched ? "warn" : undefined} />}
    </Tiles>
  </Card>
);

/** The newest first, whatever the period. `tenantId`: only those of one partner. */
export function Callbacks({ tenantId, state, onState }: { tenantId?: string; state: string; onState: (state: string) => void }) {
  const states = stateOptions("callback");
  const known = states.some(([key]) => key === state) ? state : "";
  const callbacks = usePages<Callback>("admin/webhooks/callbacks", { tenantId, state: known });
  return (
    <Card
      flush
      title="Callbacks from Swipeo"
      about="The newest first, from all time. One that fails is tried nine times within about a day."
      actions={
        <>
          <Select label="Status" all="All" value={known} onChange={onState} options={states} />
          <RefreshButton from={callbacks} />
        </>
      }
    >
      <DataTable
        label="Callbacks from Swipeo"
        from={callbacks}
        rowKey={(c) => c.id}
        empty={{ title: "No callbacks", text: known ? "No callback has this status." : "Callbacks appear here as soon as Swipeo sends one." }}
        columns={[
          {
            head: "Event",
            cell: (c) => (
              <>
                <code className="text-[13px]">{c.eventType}</code>
                <span className="block font-normal">
                  <Id value={c.providerEventId} />
                </span>
              </>
            ),
          },
          !tenantId && {
            head: "Partner",
            cell: (c) => (c.tenantId ? <TextLink href={`/webhooks/${c.tenantId}`}>{c.tenantName}</TextLink> : <None>Not known</None>),
          },
          { head: "Status", cell: (c) => <State kind="callback" value={c.state} /> },
          { head: "Reason", cell: (c) => (c.failureReason ? humanize(c.failureReason) : <None />) },
          { head: "Attempts", right: true, cell: (c) => count(c.attempts) },
          { head: "Received", cell: (c) => <When value={c.receivedAt} /> },
          { head: "Next attempt", cell: (c) => <When value={c.nextAttemptAt} />, extra: true },
        ]}
      />
    </Card>
  );
}
