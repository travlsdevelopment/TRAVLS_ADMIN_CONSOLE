import type { Metadata } from "next";
import { DevelopersTab } from "@/screens/developers";

export const metadata: Metadata = { title: "Developers" };
export default function Page() {
  return <DevelopersTab />;
}
