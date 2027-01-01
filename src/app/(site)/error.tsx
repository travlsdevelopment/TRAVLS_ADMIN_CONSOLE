"use client";
import { Button, Empty } from "@/core/ui";

export default function PageError({ reset }: { reset: () => void }) {
  return (
    <Empty title="This page could not be shown" art="lost" action={<Button onClick={reset}>Try again</Button>}>
      Nothing was changed by this. If it happens again, tell the TRAVLS team what you opened.
    </Empty>
  );
}
