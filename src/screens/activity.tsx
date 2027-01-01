"use client";
import { Recorded } from "@/core/ui";
import { Audit } from "@/features/audit";
import { PeopleProvider } from "@/features/people";
import { useTenant } from "./tenant";

const GROUPS = [
  ["customer.*", "Customers and sign-in"],
  ["kyc.*", "Verification"],
  ["wallet.*", "Wallet"],
  ["card.*", "Cards"],
  ["ledger.*", "Bookings"],
  ["float.*", "Payouts"],
  ["webhook.*", "Webhooks"],
] as const;
export function ActivityTab() {
  const { api } = useTenant();
  return (
    <PeopleProvider path={`${api}/staff`}>
      <Recorded />
      <Audit path={`${api}/audit`} groups={GROUPS} />
    </PeopleProvider>
  );
}
