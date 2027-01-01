import type { Metadata } from "next";
import { TenantWebhooksPage } from "@/screens/tenant-webhooks";

export const metadata: Metadata = { title: "Webhooks of a partner" };
export default function Page() {
  return <TenantWebhooksPage />;
}
