import type { Metadata } from "next";
import { LedgerTab } from "@/screens/ledger";

export const metadata: Metadata = { title: "Ledger" };
export default function Page() {
  return <LedgerTab />;
}
