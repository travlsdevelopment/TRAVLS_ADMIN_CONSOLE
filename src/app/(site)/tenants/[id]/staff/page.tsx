import type { Metadata } from "next";
import { TenantStaffTab } from "@/screens/tenant-staff";

export const metadata: Metadata = { title: "Staff" };
export default function Page() {
  return <TenantStaffTab />;
}
