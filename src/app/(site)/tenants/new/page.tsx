import type { Metadata } from "next";
import { NewTenantPage } from "@/screens/new-tenant";

export const metadata: Metadata = { title: "New tenant" };
export default function Page() {
  return <NewTenantPage />;
}
