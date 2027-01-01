import type { Metadata } from "next";
import { CardsPage } from "@/screens/cards";

export const metadata: Metadata = { title: "Cards" };
export default function Page() {
  return <CardsPage />;
}
