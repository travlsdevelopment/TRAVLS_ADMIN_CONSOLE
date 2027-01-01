"use client";
import Link from "next/link";
import { buttonClass, Empty } from "@/core/ui";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center">
      <Empty title="This page does not exist" art="lost" action={<Link href="/" className={buttonClass("primary")}>Go to the start</Link>}>
        Check the address, or start again from the menu.
      </Empty>
    </main>
  );
}
