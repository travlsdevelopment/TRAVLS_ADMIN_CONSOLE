import type { Metadata } from "next";
import { SummaryTab } from "@/screens/tenant-summary";

export const metadata: Metadata = { title: "Tenant" };
export default function Page() {
  return <SummaryTab />;
}
