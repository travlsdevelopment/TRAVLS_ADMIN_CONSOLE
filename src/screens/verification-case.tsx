"use client";
import { useParams } from "next/navigation";
import { useActions } from "@/core/action";
import { post } from "@/core/api";
import { useData } from "@/core/data";
import { humanize } from "@/core/format";
import { useSession } from "@/core/session";
import { Button, Card, Facts, Id, Load, NOT_ALLOWED, Recorded, State, When } from "@/core/ui";
import { fieldName } from "@/core/words";
import { Person } from "@/features/people";
import { caseCode } from "@/words";
import { Back } from "./customer";
import { useTenant } from "./tenant";
import { type Case, modeName } from "./verification";

interface CaseDetail extends Case {
  providerReason: string | null;
  reasonCode: string | null;
  history: Array<{ from: string | null; to: string; reasonCode: string | null; actorId: string; at: string }>;
}
export function CaseTab() {
  const { api, base } = useTenant();
  const { case: id } = useParams<{ case: string }>();
  const { can } = useSession();
  const { run } = useActions();
  const detail = useData<CaseDetail>(`${api}/kyc/cases/${id}`);
  const decide = (decision: "REJECT" | "REOPEN") =>
    run({
      title: decision === "REJECT" ? "Reject this customer" : "Reopen this case",
      text: decision === "REJECT" ? "The customer stays rejected, whatever the provider says. The partner does not see the reason." : "This takes our own rejection back. After that, the answer of the provider counts again.",
      confirm: decision === "REJECT" ? "Reject customer" : "Reopen case",
      danger: decision === "REJECT",
      send: ({ reason }) => post(`${api}/kyc/cases/${id}/decision`, { decision, reason }),
      after: () => detail.refresh(),
      success: decision === "REJECT" ? "Customer rejected" : "Case reopened",
    });
  return (
    <>
      <Back href={`${base}/verification`}>All cases</Back>
      <Recorded />
      <Load from={detail}>
        {(c) => (
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <Card
              title={
                <span className="flex flex-wrap items-center gap-3">
                  Verification case
                  <State kind="verification" value={c.status} />
                </span>
              }
              about="Documents and pictures are with the provider and not stored here."
              actions={
                c.complianceDecision === "REJECTED" ? (
                  <Button blocked={!can("kyc.decide") && NOT_ALLOWED} onClick={() => decide("REOPEN")}>
                    Reopen
                  </Button>
                ) : (
                  <Button blocked={!can("kyc.decide") && NOT_ALLOWED} onClick={() => decide("REJECT")}>
                    Reject
                  </Button>
                )
              }
            >
              <Facts
                items={[
                  ["Customer", <Id key="c" value={c.customerId} href={can("customer.read") ? `${base}/customers/${c.customerId}` : undefined} />],
                  ["Procedure", modeName(c.mode)],
                  ["Provider says", c.swipeoStatus && humanize(c.swipeoStatus)],
                  ["Reason of the provider", c.providerReason],
                  ["Decision of TRAVLS", c.complianceDecision && "Rejected"],
                  ["Missing", c.missingFields.length ? c.missingFields.map(fieldName).join(", ") : null],
                  ["Started", <When key="a" value={c.createdAt} />],
                  ["Sent", <When key="b" value={c.submittedAt} />],
                  ["Last answer", <When key="d" value={c.lastProviderSyncAt} />],
                  ["Case id", <Id key="i" value={c.id} />],
                ]}
              />
            </Card>
            <Card title="History">
              <ol className="timeline">
                {c.history.map((h, i) => (
                  <li key={i}>
                    <State kind="verification" value={h.to} />
                    {h.reasonCode && <p className="mt-1">{caseCode(h.reasonCode)}</p>}
                    <p className="mt-1 text-[13px] text-muted">
                      <When value={h.at} /> · <Person id={h.actorId} />
                    </p>
                  </li>
                ))}
              </ol>
            </Card>
          </div>
        )}
      </Load>
    </>
  );
}
