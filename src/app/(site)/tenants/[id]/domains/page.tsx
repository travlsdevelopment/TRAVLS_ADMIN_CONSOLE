import type { Metadata } from "next";
import { DomainsTab } from "@/screens/domains";

export const metadata: Metadata = { title: "Domains" };
export default function Page() {
  return <DomainsTab />;
}
