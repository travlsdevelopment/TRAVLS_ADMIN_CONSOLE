import type { Metadata } from "next";
import { VerificationTab } from "@/screens/verification";

export const metadata: Metadata = { title: "Verification" };
export default function Page() {
  return <VerificationTab />;
}
