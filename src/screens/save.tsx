"use client";
import type { ReactNode } from "react";
import { isPending, useActions } from "@/core/action";
import { put } from "@/core/api";
import { Changes, type Row } from "@/core/changes";
import type { Result } from "@/core/data";
import type { Pending } from "@/core/types";
import type { Configuration } from "./compare";
import { useTenant } from "./tenant";

export interface CardProps {
  from: Result<Configuration>;
  now: Configuration;
}
/** Shows old and new values, says whether a second person is needed, and sends. */
export function useSave(from: Result<Configuration>) {
  const { api } = useTenant();
  const { run } = useActions();
  return ({ area, rows, second, body, warning, done }: { area: string; rows: Row[]; second: boolean; body: object; warning?: ReactNode; done: () => void }) =>
    run<Configuration | Pending>({
      title: "Check your change",
      wide: true,
      text: (
        <div className="grid gap-4">
          <Changes rows={rows} />
          {warning}
          {!second && <p className="text-muted">This works at once.</p>}
        </div>
      ),
      second,
      confirm: second ? "Ask for approval" : "Save",
      send: ({ reason }) => put(`${api}/configuration/${area}`, { ...body, reason }),
      after: async (result) => {
        await from.refresh();
        // Waiting for approval: the request has the new values, so nothing is left to do here.
        if (result && (isPending(result) || "configVersion" in result)) done();
      },
      success: "Configuration saved",
    });
}
