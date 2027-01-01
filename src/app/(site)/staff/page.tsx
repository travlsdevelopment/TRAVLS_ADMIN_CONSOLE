import type { Metadata } from "next";
import { StaffPage } from "@/screens/staff";

export const metadata: Metadata = { title: "Staff" };
export default function Page() {
  return <StaffPage />;
}
