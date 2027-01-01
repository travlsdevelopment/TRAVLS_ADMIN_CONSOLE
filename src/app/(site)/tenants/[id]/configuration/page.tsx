import type { Metadata } from "next";
import { ConfigurationTab } from "@/screens/configuration";

export const metadata: Metadata = { title: "Configuration" };
export default function Page() {
  return <ConfigurationTab />;
}
