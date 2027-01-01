"use client";
import { formatMinor } from "@/core/money";
import { Badge, None } from "@/core/ui";
import { ANYWHERE, API_SCOPES } from "@/core/words";

export interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  status: string;
  expiresAt: string;
  lastUsedAt: string | null;
  replacedBy: string | null;
  /** `null`: from before addresses and signatures were needed. Such a key does not work any more. */
  allowedAddresses: string[] | null;
  /** Cents in a day, in force now. `null`: this key moves no money out. */
  dailyLimitMinor: string | null;
  /** What the partner asked for, until TRAVLS decides. */
  requestedLimitMinor: string | null;
  createdAt: string;
}
export const works = (key: ApiKey) => key.status === "ACTIVE" && key.allowedAddresses !== null;
export const isAnywhere = (addresses: string[] | null) => addresses?.[0] === ANYWHERE;

export const Rights = ({ of: key }: { of: ApiKey }) => <span className="block max-w-xs max-sm:ml-auto">{key.scopes.map((s) => API_SCOPES[s]?.[0] ?? s).join(", ")}</span>;
export function Addresses({ of: { allowedAddresses: list } }: { of: ApiKey }) {
  if (!list) return <None />;
  if (isAnywhere(list)) return <Badge tone="warn">From anywhere</Badge>;
  return (
    <span className="font-mono text-[13px]" title={list.join("\n")}>
      {list.slice(0, 2).map((address) => (
        <span key={address} className="block">
          {address}
        </span>
      ))}
      {list.length > 2 && <span className="block font-sans text-muted">and {list.length - 2} more</span>}
    </span>
  );
}
export function DailyLimit({ of: key, waiting }: { of: ApiKey; waiting: string }) {
  if (key.dailyLimitMinor === null) return <None />;
  return (
    <>
      {formatMinor(key.dailyLimitMinor)}
      {key.requestedLimitMinor && works(key) && (
        <span className="block text-[13px] text-warn">
          {waiting}: {formatMinor(key.requestedLimitMinor)}
        </span>
      )}
    </>
  );
}
