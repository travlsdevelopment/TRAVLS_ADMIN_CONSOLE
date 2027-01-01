"use client";
import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { useFilters, usePages } from "@/core/data";
import { humanize } from "@/core/format";
import { Button, Card, cx, Empty, Facts, Id, Labeled, Load, None, RefreshButton, When } from "@/core/ui";
import { Person, useNames } from "./people";

interface AuditRecord {
  id: string;
  createdAt: string;
  actorId: string;
  actorType: string;
  tenantId: string | null;
  /** Only in the records of one partner. */
  customerId?: string | null;
  action: string;
  target: string | null;
  reason: string | null;
  details: Record<string, unknown> | null;
  requestId: string | null;
}
const ACTORS: Record<string, string> = {
  SUPER_ADMIN: "TRAVLS",
  PARTNER_ADMIN: "Staff",
  CUSTOMER: "Customer",
  API_CLIENT: "API key",
  SYSTEM: "System",
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** Start of a local day, some days later. */
const startOf = (date: string, later = 0) => {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const start = new Date(y, m - 1, d + later);
  return Number.isNaN(start.getTime()) ? undefined : start.toISOString();
};

/** `customers`: records can be narrowed to one customer, whoever did it. */
export function Audit({ path, groups, tenants, customers }: { path: string; groups: ReadonlyArray<readonly [string, string]>; customers?: boolean; tenants?: ReadonlyArray<readonly [string, string]> }) {
  const [filters, setFilters] = useFilters("action", "person", "tenant", "customer", "from", "to");
  const names = useNames();
  const person = UUID.test(filters.person) ? filters.person : "";
  const records = usePages<AuditRecord>(path, {
    action: /^[a-z_.]+\*?$/.test(filters.action) ? filters.action : "",
    actorId: person,
    tenantId: tenants && filters.tenant,
    customerId: customers && UUID.test(filters.customer) ? filters.customer : "",
    from: filters.from && startOf(filters.from),
    to: filters.to && startOf(filters.to, 1),
  });
  const any = Object.values(filters).some(Boolean);
  return (
    <Card
      flush
      title="Records"
      about="They cannot be changed or removed."
      actions={
        <>
          {any && (
            <Button tone="ghost" onClick={() => setFilters({ action: "", person: "", tenant: "", customer: "", from: "", to: "" })}>
              Clear filters
            </Button>
          )}
          <RefreshButton from={records} />
        </>
      }
    >
      <div className="grid gap-4 border-b border-line px-5 py-4 sm:grid-cols-2 lg:grid-cols-5">
        <Labeled label="Action">
          {(props) => (
            <select {...props} className="field" value={filters.action} onChange={(e) => setFilters({ action: e.target.value })}>
              <option value="">All</option>
              {groups.map(([key, text]) => (
                <option key={key} value={key}>
                  {text}
                </option>
              ))}
              {filters.action && !groups.some(([key]) => key === filters.action) && <option value={filters.action}>{filters.action}</option>}
            </select>
          )}
        </Labeled>
        <Labeled label="Person">
          {(props) =>
            names.size > 1 ? (
              <select {...props} className="field" value={filters.person} onChange={(e) => setFilters({ person: e.target.value })}>
                <option value="">Everybody</option>
                {[...names].map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
                {person && !names.has(person) && <option value={person}>{person.slice(0, 8)}…</option>}
              </select>
            ) : (
              <input {...props} className="field" placeholder="Id" defaultValue={filters.person} onChange={(e) => (UUID.test(e.target.value.trim()) || !e.target.value) && setFilters({ person: e.target.value.trim() })} />
            )
          }
        </Labeled>
        {tenants && (
          <Labeled label="Partner">
            {(props) => (
              <select {...props} className="field" value={filters.tenant} onChange={(e) => setFilters({ tenant: e.target.value })}>
                <option value="">All</option>
                {tenants.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            )}
          </Labeled>
        )}
        {customers && (
          <Labeled label="Customer">
            {(props) => (
              // The key empties the field when the filters are cleared.
              <input
                {...props}
                key={filters.customer}
                className="field"
                placeholder="Customer id"
                defaultValue={filters.customer}
                onChange={(e) => (UUID.test(e.target.value.trim()) || !e.target.value) && setFilters({ customer: e.target.value.trim() })}
              />
            )}
          </Labeled>
        )}
        <Labeled label="From">{(props) => <input {...props} type="date" className="field" value={filters.from} max={filters.to || undefined} onChange={(e) => setFilters({ from: e.target.value })} />}</Labeled>
        <Labeled label="To">{(props) => <input {...props} type="date" className="field" value={filters.to} min={filters.from || undefined} onChange={(e) => setFilters({ to: e.target.value })} />}</Labeled>
      </div>
      <Load from={records}>
        {(rows) =>
          rows.length === 0 ? (
            <Empty title="No records" art="lost">{any ? "Nothing matches these filters." : "What people do here appears in this list."}</Empty>
          ) : (
            <ul>
              {rows.map((r) => (
                <Record key={r.id} record={r} tenant={tenants?.find(([id]) => id === r.tenantId)?.[1]} onAction={() => setFilters({ action: r.action })} />
              ))}
            </ul>
          )
        }
      </Load>
      {records.more && (
        <div className="flex justify-center border-t border-line p-3">
          <Button tone="ghost" onClick={records.more} busy={records.busy}>
            Load more
          </Button>
        </div>
      )}
    </Card>
  );
}
function Record({ record: r, tenant, onAction }: { record: AuditRecord; tenant?: string; onAction: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="border-b border-line last:border-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="grid w-full grid-cols-[1rem_minmax(0,1fr)] items-baseline gap-x-3 px-5 py-3 text-left hover:bg-sunken/60 sm:grid-cols-[1rem_10rem_minmax(0,1.4fr)_minmax(0,1fr)]"
      >
        <ChevronRight aria-hidden className={cx("size-4 self-center text-muted transition-transform", open && "rotate-90")} />
        <span className="text-muted max-sm:col-start-2">
          <When value={r.createdAt} />
        </span>
        <span className="font-medium max-sm:col-start-2">{humanize(r.action)}</span>
        <span className="truncate text-muted max-sm:col-start-2">
          <ActorText record={r} />
          {tenant && ` · ${tenant}`}
        </span>
      </button>
      {open && (
        <div className="grid gap-3 bg-sunken/50 px-5 py-4 sm:pl-12">
          <Facts
            items={[
              ["Reason", r.reason],
              ["By", <span key="by">{ACTORS[r.actorType] ?? humanize(r.actorType)}: <Person id={r.actorId} /></span>],
              ["About", r.target ? UUID.test(r.target) ? <Id value={r.target} /> : r.target : null],
              r.customerId && r.customerId !== r.target && ["Customer", <Id key="c" value={r.customerId} />],
              r.tenantId && ["Partner", tenant ?? <Id value={r.tenantId} />],
              ["Action", <button key="a" type="button" onClick={onAction} className="font-mono text-[13px] underline decoration-line-strong underline-offset-4" title="Show only this action">{r.action}</button>],
              ["Request", <Id key="r" value={r.requestId} />],
            ]}
          />
          {r.details && Object.keys(r.details).length > 0 && (
            <div>
              <p className="mb-1.5 text-muted">Details</p>
              <Raw value={r.details} />
            </div>
          )}
        </div>
      )}
    </li>
  );
}
function ActorText({ record }: { record: AuditRecord }) {
  const name = useNames().get(record.actorId);
  return <>{name ?? ACTORS[record.actorType] ?? humanize(record.actorType)}</>;
}
export function Raw({ value }: { value: unknown }) {
  if (value === null || value === undefined) return <None />;
  return (
    <pre tabIndex={0} className="max-h-80 overflow-auto rounded-md border border-line bg-surface p-3 font-mono text-[13px] leading-5 whitespace-pre-wrap">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}
