import type { Metadata } from "next";
import { CardsTab } from "@/screens/tenant-cards";

export const metadata: Metadata = { title: "Cards" };
export default function Page() {
  return <CardsTab />;
}
