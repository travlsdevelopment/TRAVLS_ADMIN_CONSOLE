"use client";
import { useActions } from "@/core/action";
import { post, put } from "@/core/api";
import { useData } from "@/core/data";
import { formatMinor, fromCents, toCents } from "@/core/money";
import { useSession } from "@/core/session";
import { DataTable } from "@/core/table";
import { Badge, Button, Card, Menu, NOT_ALLOWED, None, State, When } from "@/core/ui";
import { eventName } from "@/core/words";
import { Addresses, type ApiKey, DailyLimit, Rights, works } from "@/features/keys";
import { useTenant } from "./tenant";

interface Endpoint {
  id: string;
  url: string;
  eventTypes: string[];
  status: string;
  createdAt: string;
}
/** Only looking and stopping: whoever creates a key or endpoint sees its secret, and that belongs to the partner. */
export function DevelopersTab() {
  const { can } = useSession();
  return (
    <div className="grid gap-6">
      {can("api_key.rotate") && <Keys />}
      {can("webhook.manage") && <Endpoints />}
    </div>
  );
}
function Keys() {
  const { api } = useTenant();
  const { can } = useSession();
  const { run } = useActions();
  const keys = useData<ApiKey[]>(`${api}/api-keys`);
  const revoke = (key: ApiKey) =>
    run({
      title: `Revoke “${key.name}”`,
      text: "Systems of the partner that use this key stop at once. This cannot be undone.",
      confirm: "Revoke key",
      danger: true,
      send: ({ reason }) => post(`${api}/api-keys/${key.id}/revoke`, { reason }),
      after: () => keys.refresh(),
      success: "Key revoked",
    });
  const changeLimit = (key: ApiKey) =>
    run({
      title: `Daily limit of “${key.name}”`,
      text: `Now: ${formatMinor(key.dailyLimitMinor!)} a day.${key.requestedLimitMinor ? ` The partner asks for ${formatMinor(key.requestedLimitMinor)}.` : ""} A lower limit works at once. A higher one needs a second person.`,
      confirm: "Save limit",
      fields: [
        {
          name: "dailyLimitMinor",
          label: "Daily limit in US dollars",
          type: "money",
          zero: true,
          initial: fromCents(key.requestedLimitMinor ?? key.dailyLimitMinor!),
          hint: "What may leave all customers of this partner together in a day (UTC) with this key. 0.00 stops it.",
        },
      ],
      send: ({ dailyLimitMinor, reason }) => put(`${api}/api-keys/${key.id}/daily-limit`, { dailyLimitMinor: toCents(dailyLimitMinor!), reason }),
      after: () => keys.refresh(),
      success: "Limit saved",
    });
  return (
    <Card flush title="API keys" about="The partner creates them. TRAVLS can stop them and decides about their daily limit.">
      <DataTable
        label="API keys"
        from={keys}
        rowKey={(k) => k.id}
        empty={{ title: "This partner has no API keys" }}
        columns={[
          {
            head: "Name",
            cell: (k) => (
              <>
                <span className="font-medium">{k.name}</span>
                <span className="block font-mono text-[13px] font-normal text-muted">{k.prefix}…</span>
              </>
            ),
          },
          { head: "Rights", cell: (k) => <Rights of={k} /> },
          { head: "Status", cell: (k) => (k.status === "ACTIVE" && !works(k) ? <Badge tone="bad">Too old to work</Badge> : <State kind="apiKey" value={k.status} />) },
          { head: "Addresses", cell: (k) => <Addresses of={k} /> },
          { head: "Daily limit", cell: (k) => <DailyLimit of={k} waiting="Partner asks for" /> },
          { head: "Last used", cell: (k) => (k.lastUsedAt ? <When value={k.lastUsedAt} relative /> : <None>Never</None>) },
          { head: "Ends", cell: (k) => <When value={k.expiresAt} />, extra: true },
          { head: "", right: true, cell: (k) =>
              k.status === "ACTIVE" && (
                <Menu
                  label="Change"
                  items={[
                    ...(works(k) && k.dailyLimitMinor !== null
                      ? [{ label: "Daily limit", about: "A higher one needs a second person", blocked: !can("tenant.limit.update") && NOT_ALLOWED, onSelect: () => changeLimit(k) }]
                      : []),
                    { label: "Revoke", danger: true, onSelect: () => revoke(k) },
                  ]}
                />
              ),
          },
        ]}
      />
    </Card>
  );
}
function Endpoints() {
  const { api } = useTenant();
  const { run } = useActions();
  const endpoints = useData<Endpoint[]>(`${api}/webhooks`);
  const disable = (e: Endpoint) =>
    run({
      title: "Switch this endpoint off",
      text: `${new URL(e.url).hostname} gets no more messages. This is final: the partner has to create a new endpoint.`,
      confirm: "Switch off",
      danger: true,
      send: ({ reason }) => post(`${api}/webhooks/${e.id}/disable`, { reason }),
      after: () => endpoints.refresh(),
      success: "Endpoint switched off",
    });
  return (
    <Card flush title="Webhooks" about="The partner creates them. TRAVLS can only switch them off.">
      <DataTable
        label="Webhook endpoints"
        from={endpoints}
        rowKey={(e) => e.id}
        empty={{ title: "This partner has no endpoints" }}
        columns={[
          { head: "Address", cell: (e) => <span className="font-medium break-all">{e.url}</span> },
          { head: "Status", cell: (e) => <State kind="endpoint" value={e.status} /> },
          { head: "Events", cell: (e) => e.eventTypes.map(eventName).join(", ") },
          { head: "Created", cell: (e) => <When value={e.createdAt} />, extra: true },
          { head: "", right: true, cell: (e) => e.status !== "DISABLED" && <Button small onClick={() => disable(e)}>Switch off</Button> },
        ]}
      />
    </Card>
  );
}
