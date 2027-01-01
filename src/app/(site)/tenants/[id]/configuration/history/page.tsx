import type { Metadata } from "next";
import { HistoryTab } from "@/screens/configuration-history";

export const metadata: Metadata = { title: "Configuration history" };
export default function Page() {
  return <HistoryTab />;
}
