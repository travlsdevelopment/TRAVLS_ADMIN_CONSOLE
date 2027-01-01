import type { Metadata } from "next";
import { CustomerTab } from "@/screens/customer";

export const metadata: Metadata = { title: "Customer" };
export default function Page() {
  return <CustomerTab />;
}
