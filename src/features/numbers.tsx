"use client";
import { DayBars, PartRows } from "@/core/chart";
import { Card } from "@/core/ui";

export interface Numbers {
  customers: number;
  active: number;
  restricted: number;
  closed: number;
  newToday: number;
  newLast7Days: number;
  newLast30Days: number;
  verificationNotStarted: number;
  waitingForCustomer: number;
  inReview: number;
  verified: number;
  rejected: number;
}
export interface Overview {
  numbers: Numbers;
  registrations: Array<{ day: string; count: number }>;
  timezone: string;
  asOf: string;
}
export const Registrations = ({ overview }: { overview: Overview }) => (
  <Card title="Registrations" about={`Days in ${overview.timezone.replaceAll("_", " ")}`}>
    <DayBars days={overview.registrations} unit="customer" />
  </Card>
);
export const Funnel = ({ numbers: n }: { numbers: Numbers }) => (
  <Card title="Verification" about="All customers whose account is not closed">
    <PartRows
      parts={[
        { label: "Not started", value: BigInt(n.verificationNotStarted) },
        { label: "Waiting for the customer", value: BigInt(n.waitingForCustomer) },
        { label: "In review", value: BigInt(n.inReview) },
        { label: "Verified", value: BigInt(n.verified) },
        { label: "Rejected", value: BigInt(n.rejected) },
      ]}
    />
  </Card>
);
