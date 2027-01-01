import type { Metadata } from "next";
import { CustomersTab } from "@/screens/customers";

export const metadata: Metadata = { title: "Customers" };
export default function Page() {
  return <CustomersTab />;
}
