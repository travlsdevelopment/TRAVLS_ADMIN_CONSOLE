import type { Metadata } from "next";
import { CaseTab } from "@/screens/verification-case";

export const metadata: Metadata = { title: "Verification case" };
export default function Page() {
  return <CaseTab />;
}
