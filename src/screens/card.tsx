"use client";
import { useParams } from "next/navigation";
import { useSession } from "@/core/session";
import { CardView } from "@/features/cards";
import { Back } from "./customer";
import { useTenant } from "./tenant";

export function CardTab() {
  const { api, base } = useTenant();
  const { card } = useParams<{ card: string }>();
  const { can } = useSession();
  return (
    <>
      <Back href={`${base}/cards`}>All cards of this partner</Back>
      <CardView
        platform
        path={`${api}/cards/${card}`}
        base={`${base}/cards`}
        customerHref={can("customer.read") ? (id) => `${base}/customers/${id}` : undefined}
        balances={can("ledger.read")}
        differsHref={`${base}/operations`}
      />
    </>
  );
}
