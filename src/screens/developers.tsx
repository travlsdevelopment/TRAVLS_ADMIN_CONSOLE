"use client";
import { useActions } from "@/core/action";
import { post } from "@/core/api";
import { useData } from "@/core/data";
import { useSession } from "@/core/session";
import { DataTable } from "@/core/table";
import { Button, Card, None, State, When } from "@/core/ui";
import { API_SCOPES, eventName } from "@/core/words";
import { useTenant } from "./tenant";

interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  status: string;
  expiresAt: string;
  lastUsedAt: string | null;
}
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
  return (
    <Card flush title="API keys" about="The partner creates them. TRAVLS can only stop them.">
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
          { head: "Rights", cell: (k) => k.scopes.map((s) => API_SCOPES[s]?.[0] ?? s).join(", ") },
          { head: "Status", cell: (k) => <State kind="apiKey" value={k.status} /> },
          { head: "Last used", cell: (k) => (k.lastUsedAt ? <When value={k.lastUsedAt} relative /> : <None>Never</None>) },
          { head: "Ends", cell: (k) => <When value={k.expiresAt} />, extra: true },
          { head: "", right: true, cell: (k) => k.status === "ACTIVE" && <Button small onClick={() => revoke(k)}>Revoke</Button> },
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
