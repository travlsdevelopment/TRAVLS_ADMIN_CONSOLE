"use client";
import Link from "next/link";
import { useState } from "react";
import useSWRInfinite from "swr/infinite";
import type { ApiError } from "@/core/api";
import { Changes } from "@/core/changes";
import { useData } from "@/core/data";
import { Badge, Button, buttonClass, Card, Dialog, Empty, Load, When } from "@/core/ui";
import { AREAS } from "@/core/words";
import { Person } from "@/features/people";
import { type Settings, settingsRows } from "./compare";
import { useTenant } from "./tenant";

interface Version {
  configVersion: number;
  area: string;
  reason: string;
  /** Who approved, when a second person was needed. */
  changedBy: string;
  requestedBy: string | null;
  effectiveFrom: string;
}
const LIMIT = 50;
/** Before the first version nothing was set. */
const START: Settings = {
  products: { wallet: { enabled: false }, cards: { enabled: false }, payments: { enabled: false }, referrals: { enabled: false } },
  compliance: { kycMode: "BLOCKED", verificationLevel: null, approvalReference: null },
  fees: [],
  limits: [],
  branding: { name: null, primaryColor: null, secondaryColor: null, supportEmail: null, logoId: null },
  float: null,
  cardProducts: [],
  operationPrices: [],
};
export function HistoryTab() {
  const { api, base } = useTenant();
  const [open, setOpen] = useState<Version | null>(null);
  // This list has no "next": the lowest version of a page leads to the one before.
  const { data, error, isValidating, mutate, size, setSize } = useSWRInfinite<Version[], ApiError>(
    (_, before: Version[] | null) => {
      if (before && before.length < LIMIT) return null;
      return `${api}/configuration/history?limit=${LIMIT}${before ? `&before=${before.at(-1)!.configVersion}` : ""}`;
    },
    { revalidateFirstPage: false },
  );
  const versions = data?.flat();
  return (
    <>
      <Card
        flush
        title="History of the configuration"
        actions={
          <Link href={`${base}/configuration`} className={buttonClass()}>
            Back to the configuration
          </Link>
        }
      >
        <Load from={{ data: versions, error, refresh: () => mutate() }}>
          {(rows) =>
            rows.length ? (
              <ol>
                {rows.map((v) => (
                  <li key={v.configVersion} className="flex flex-wrap items-start gap-x-6 gap-y-2 border-b border-line px-5 py-4 last:border-0">
                    <span className="w-10 font-display text-lg leading-6 font-semibold">{v.configVersion}</span>
                    <div className="min-w-0 flex-1 basis-64">
                      <p className="font-medium">{AREAS[v.area] ?? v.area}</p>
                      <p className="wrap-anywhere">{v.reason}</p>
                      <p className="text-[13px] text-muted">
                        <When value={v.effectiveFrom} /> ·{" "}
                        {v.requestedBy ? (
                          <>
                            asked by <Person id={v.requestedBy} />, approved by <Person id={v.changedBy} />
                          </>
                        ) : (
                          <Person id={v.changedBy} />
                        )}
                      </p>
                    </div>
                    {v.requestedBy && <Badge tone="info">Two people</Badge>}
                    <Button small onClick={() => setOpen(v)}>
                      What changed
                    </Button>
                  </li>
                ))}
              </ol>
            ) : (
              <Empty title="Nothing was configured yet">Each change of the configuration appears here.</Empty>
            )
          }
        </Load>
        {data && data.at(-1)?.length === LIMIT && (
          <div className="flex justify-center border-t border-line p-3">
            <Button tone="ghost" busy={isValidating} onClick={() => void setSize(size + 1)}>
              Load more
            </Button>
          </div>
        )}
      </Card>
      {open && <Compare version={open} onClose={() => setOpen(null)} />}
    </>
  );
}
function Compare({ version, onClose }: { version: Version; onClose: () => void }) {
  const { api } = useTenant();
  const path = `${api}/configuration/history`;
  const now = useData<{ configuration: Settings }>(`${path}/${version.configVersion}`);
  const before = useData<{ configuration: Settings }>(version.configVersion > 1 ? `${path}/${version.configVersion - 1}` : null);
  const both = {
    data: now.data && (version.configVersion === 1 || before.data) ? ([before.data?.configuration ?? START, now.data.configuration] as const) : undefined,
    error: now.error ?? before.error,
    refresh: () => Promise.all([now.refresh(), before.refresh()]),
  };
  return (
    <Dialog wide title={`Version ${version.configVersion}: ${AREAS[version.area] ?? version.area}`} onClose={onClose}>
      <Load from={both}>{([a, b]) => <Changes head={[version.configVersion > 1 ? `Version ${version.configVersion - 1}` : "Before", `Version ${version.configVersion}`]} rows={settingsRows(a, b)} />}</Load>
    </Dialog>
  );
}
