import type { Metadata } from "next";
import { ReconciliationPage } from "@/screens/reconciliation";

export const metadata: Metadata = { title: "Reconciliation" };
export default function Page() {
  return <ReconciliationPage />;
}
