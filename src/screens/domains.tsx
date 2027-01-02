"use client";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useActions } from "@/core/action";
import { type ApiError, post, toApiError } from "@/core/api";
import { useData } from "@/core/data";
import { useSession } from "@/core/session";
import { Button, Card, CopyLine, Empty, ErrorNotice, Load, NOT_ALLOWED, State, When } from "@/core/ui";
import { DOMAIN_TYPES } from "@/core/words";
import { useTenant } from "./tenant";

export interface Domain {
  id: string;
  hostname: string;
  domainType: string;
  verificationStatus: string;
  verifiedAt: string | null;
  dnsRecord: { type: string; name: string; value: string };
}
export function DomainsTab() {
  const { tenant, api } = useTenant();
  const { can } = useSession();
  const { run } = useActions();
  const domains = useData<Domain[]>(`${api}/domains`);
  const closed = tenant.status === "CLOSED" || tenant.status === "CLOSING";
  const add = () =>
    run({
      title: "Add a domain",
      text: "Afterwards you get a DNS record. The partner adds it to prove that the domain is its own. A wrong domain cannot be removed yet, so check the spelling.",
      confirm: "Add domain",
      noReason: true,
      fields: [
        { name: "hostname", label: "Host name", placeholder: "portal.example.com", max: 253, check: (v) => (/^(?=.*\.)[^\s/:@?#\\%]+$/.test(v) ? undefined : "Only the host name, without https:// and without a path") },
        { name: "domainType", label: "Used for", type: "select", options: Object.entries(DOMAIN_TYPES) },
      ],
      send: ({ hostname, domainType }) => post(`${api}/domains`, { hostname, domainType }),
      after: () => domains.refresh(),
      success: "Domain added",
    });
  return (
    <Card
      flush
      title="Domains"
      about="On a verified domain, only users of this partner can sign in. TRAVLS staff cannot."
      actions={
        <Button tone="primary" blocked={closed ? "This tenant is closed" : !can("tenant.domain.manage") && NOT_ALLOWED} onClick={add}>
          <Plus aria-hidden className="size-4" />
          Add domain
        </Button>
      }
    >
      <Load from={domains}>
        {(list) =>
          list.length ? (
            <ul>
              {list.map((d) => (
                <DomainRow key={d.id} domain={d} onChange={() => domains.refresh()} mayCheck={can("tenant.domain.manage")} />
              ))}
            </ul>
          ) : (
            <Empty title="No domains yet">Without one, people type the short name of the company to sign in.</Empty>
          )
        }
      </Load>
    </Card>
  );
}
function DomainRow({ domain: d, onChange, mayCheck }: { domain: Domain; onChange: () => Promise<unknown>; mayCheck: boolean }) {
  const { api } = useTenant();
  const { say } = useActions();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [missing, setMissing] = useState(false);
  async function check() {
    setBusy(true);
    setError(null);
    setMissing(false);
    try {
      const { verificationStatus } = await post<Domain>(`${api}/domains/${d.id}/verify`, {});
      if (verificationStatus === "VERIFIED") say("Domain verified");
      else setMissing(true);
      await onChange();
    } catch (e) {
      setError(toApiError(e));
    }
    setBusy(false);
  }
  return (
    <li className="border-b border-line px-5 py-4 last:border-0">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-medium break-all">{d.hostname}</p>
          <p className="text-[13px] text-muted">{DOMAIN_TYPES[d.domainType] ?? d.domainType}</p>
        </div>
        <State kind="domain" value={d.verificationStatus} />
        {d.verifiedAt ? (
          <span className="text-[13px] text-muted">
            <When value={d.verifiedAt} />
          </span>
        ) : (
          <Button busy={busy} blocked={!mayCheck && NOT_ALLOWED} onClick={() => void check()}>
            Check now
          </Button>
        )}
      </div>
      {!d.verifiedAt && (
        <div className="mt-4 grid gap-2">
          <p className="text-muted">
            The partner adds this {d.dnsRecord.type} record. {d.verificationStatus === "FAILED" && "DNS can take a while, so check again later."}
          </p>
          <CopyLine label="Name" value={d.dnsRecord.name} />
          <CopyLine label="Value" value={d.dnsRecord.value} />
        </div>
      )}
      <div role="status">{missing && <p className="mt-3 font-medium">Checked just now. The record is not there yet.</p>}</div>
      {error && (
        <div className="mt-3">
          <ErrorNotice error={error} />
        </div>
      )}
    </li>
  );
}
