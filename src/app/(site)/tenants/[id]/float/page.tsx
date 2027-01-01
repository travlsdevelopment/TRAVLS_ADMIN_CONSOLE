import type { Metadata } from "next";
import { FloatTab } from "@/screens/float";

export const metadata: Metadata = { title: "Float" };
export default function Page() {
  return <FloatTab />;
}
