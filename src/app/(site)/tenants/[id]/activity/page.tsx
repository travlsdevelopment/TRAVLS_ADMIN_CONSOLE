import type { Metadata } from "next";
import { ActivityTab } from "@/screens/activity";

export const metadata: Metadata = { title: "Activity" };
export default function Page() {
  return <ActivityTab />;
}
