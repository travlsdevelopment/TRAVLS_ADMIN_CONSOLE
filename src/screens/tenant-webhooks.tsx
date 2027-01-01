"use client";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useData, useFilters, usePages } from "@/core/data";
import { count } from "@/core/format";
import { DataTable } from "@/core/table";
import { Button, Card, Empty, Id, Load, None, PageHeader, RefreshButton, Select, State, When } from "@/core/ui";
import { eventName, stateOptions, webhookProblem } from "@/core/words";
import { Callbacks, periodOf, PeriodSelect, ReceivedCard, SentCard, type TenantCounts } from "./webhooks";

interface Endpoint {
  id: string;
  url: string;
  eventTypes: string[];
  status: string;
  createdAt: string;
}
interface Delivery {
  id: string;
  eventId: string;
  eventType: string;
  status: string;
  attempts: number;
  nextAttemptAt: string | null;
  lastResponseStatus: number | null;
  lastError: string | null;
  createdAt: string;
}
export function TenantWebhooksPage() {
  const { id } = useParams<{ id: string }>();
  const [filters, setFilters] = useFilters("period", "state");
  const period = periodOf(filters.period);
  const api = `admin/tenants/${id}/webhooks`;
  const counts = useData<TenantCounts>(`${api}/overview?period=${period}`);
  const endpoints = useData<Endpoint[]>(`${api}`);
  // Not in the address: opening it is recorded, so it needs a click each time.
  const [chosen, setChosen] = useState<string>();
  const endpoint = endpoints.data?.find((e) => e.id === chosen);
  const both = { busy: counts.busy || endpoints.busy, refresh: () => Promise.all([counts.refresh(), endpoints.refresh()]) };
  return (
    <>
      <PageHeader
        title={counts.data?.displayName ?? "Partner"}
        crumbs={[["Webhooks", "/webhooks"]]}
        badge={counts.data && <State kind="tenant" value={counts.data.status} />}
        actions={
          <>
            <PeriodSelect value={period} onChange={(next) => setFilters({ period: next })} />
            <RefreshButton from={both} />
          </>
        }
      />
      <div className="grid gap-6">
        <Load from={counts}>
          {({ sent, asOf, received }) => (
            <>
              {sent ? (
                <SentCard sent={sent} asOf={asOf} />
              ) : (
                <Card title="Sent to this partner">
                  <Empty title="Not counted yet">The numbers appear here within a few minutes.</Empty>
                </Card>
              )}
              <ReceivedCard received={received} />
            </>
          )}
        </Load>
        <Card flush title="Endpoints" about="Opening the messages of an endpoint is recorded.">
          <DataTable
            label="Webhook endpoints"
            from={endpoints}
            rowKey={(e) => e.id}
            empty={{ title: "This partner has no endpoints", text: "So nothing is sent to it." }}
            columns={[
              { head: "Address", cell: (e) => <span className="font-medium break-all">{e.url}</span> },
              { head: "Status", cell: (e) => <State kind="endpoint" value={e.status} /> },
              { head: "Events", cell: (e) => e.eventTypes.map(eventName).join(", "), extra: true },
              { head: "Created", cell: (e) => <When value={e.createdAt} />, extra: true },
              {
                head: "",
                right: true,
                cell: (e) => (
                  <Button small onClick={() => setChosen(e.id === chosen ? undefined : e.id)}>
                    {e.id === chosen ? "Hide messages" : "Show messages"}
                  </Button>
                ),
              },
            ]}
          />
        </Card>
        {endpoint && <Deliveries key={endpoint.id} path={`${api}/${endpoint.id}/deliveries`} host={new URL(endpoint.url).hostname} />}
        <Callbacks tenantId={id} state={filters.state} onState={(state) => setFilters({ state })} />
      </div>
    </>
  );
}
function Deliveries({ path, host }: { path: string; host: string }) {
  const [status, setStatus] = useState("");
  const deliveries = usePages<Delivery>(path, { status });
  return (
    <Card
      flush
      title={`Messages to ${host}`}
      about="The newest first, from all time. Only the partner can send one again."
      actions={
        <>
          <Select label="Status" all="All" value={status} onChange={setStatus} options={stateOptions("delivery")} />
          <RefreshButton from={deliveries} />
        </>
      }
    >
      <DataTable
        label={`Messages to ${host}`}
        from={deliveries}
        rowKey={(d) => d.id}
        empty={{ title: "Nothing was sent", text: status ? "No message has this status." : undefined }}
        columns={[
          {
            head: "Event",
            cell: (d) => (
              <>
                {eventName(d.eventType)}
                <span className="block font-normal">
                  <Id value={d.eventId} />
                </span>
              </>
            ),
          },
          { head: "Status", cell: (d) => <State kind="delivery" value={d.status} /> },
          {
            head: "Last answer",
            cell: (d) => (d.lastError ? webhookProblem(d.lastError) : d.lastResponseStatus ? `Status ${d.lastResponseStatus}` : <None />),
          },
          { head: "Attempts", right: true, cell: (d) => count(d.attempts) },
          { head: "Created", cell: (d) => <When value={d.createdAt} /> },
          { head: "Next attempt", cell: (d) => <When value={d.nextAttemptAt} />, extra: true },
        ]}
      />
    </Card>
  );
}
