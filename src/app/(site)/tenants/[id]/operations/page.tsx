import type { Metadata } from "next";
import { OperationsTab } from "@/screens/operations";

export const metadata: Metadata = { title: "Operations" };
export default function Page() {
  return <OperationsTab />;
}
