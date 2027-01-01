"use client";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useData } from "@/core/data";
import { useSession } from "@/core/session";
import type { StaffAccount } from "@/core/types";
import { Id } from "@/core/ui";

const Names = createContext<ReadonlyMap<string, string>>(new Map());

/**
 * The gateway answers with ids of people. Whoever may read the list of staff sees names instead.
 * Lists can be nested: accounts of TRAVLS outside, those of one partner inside.
 */
export function PeopleProvider({ path, children }: { path: string; children: ReactNode }) {
  const { can, me } = useSession();
  const outer = useContext(Names);
  const { data } = useData<StaffAccount[]>(can("staff.read") ? path : null);
  const names = useMemo(
    () => new Map([...outer, ...(data ?? []).map((p) => [p.id, p.name] as const), [me.id, `${me.name} (you)`]]),
    [outer, data, me],
  );
  return <Names value={names}>{children}</Names>;
}
export const useNames = () => useContext(Names);
export function Person({ id }: { id: string | null | undefined }) {
  const name = useNames().get(id ?? "");
  // Services of the platform have names and not ids.
  if (!name && id && !/^[0-9a-f-]{36}$/.test(id)) return <span>System</span>;
  return name ? <span title={id ?? undefined}>{name}</span> : <Id value={id} />;
}
