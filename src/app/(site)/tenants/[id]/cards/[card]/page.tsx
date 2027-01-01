import type { Metadata } from "next";
import { CardTab } from "@/screens/card";

export const metadata: Metadata = { title: "Card" };
export default function Page() {
  return <CardTab />;
}
