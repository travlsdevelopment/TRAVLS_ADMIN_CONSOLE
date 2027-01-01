"use client";
import { useSession } from "@/core/session";
import { CardList } from "@/features/cards";
import { useTenant } from "./tenant";

export function CardsTab() {
  const { api, base } = useTenant();
  const { can } = useSession();
  return (
    <CardList
      path={`${api}/cards`}
      numbersPath={can("tenant.read") ? `${api}/overview/cards` : null}
      base={`${base}/cards`}
      customerHref={can("customer.read") ? (id) => `${base}/customers/${id}` : undefined}
      balances={can("ledger.read")}
    />
  );
}
