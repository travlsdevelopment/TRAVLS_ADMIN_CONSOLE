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
type Decision = "APPROVE" | "REJECT" | "REOPEN";
const DECISIONS: Record<Decision, { title: string; text: string; confirm: string; success: string }> = {
  APPROVE: {
    title: "Approve this customer",
    text: "The provider has approved this customer only partly. With your approval, the customer can use wallet and cards. It holds until the provider gives another answer. The partner does not see the reason.",
    confirm: "Approve customer",
    success: "Customer approved",
  },
  REJECT: {
    title: "Reject this customer",
    text: "The customer stays rejected, whatever the provider says. No new transaction can start, and the cards are frozen. The partner does not see the reason.",
    confirm: "Reject customer",
    success: "Customer rejected",
  },
  REOPEN: {
    title: "Reopen this case",
    text: "This takes our own rejection back. After that, the answer of the provider counts again.",
    confirm: "Reopen case",
    success: "Case reopened",
  },
};
export function CaseTab() {
  const { api, base } = useTenant();
  const { case: id } = useParams<{ case: string }>();
  const { can } = useSession();
  const { run } = useActions();
  const detail = useData<CaseDetail>(`${api}/kyc/cases/${id}`);
  const decide = (decision: Decision) => {
    const { title, text, confirm, success } = DECISIONS[decision];
    run({
      title,
      text,
      confirm,
      danger: decision === "REJECT",
      send: ({ reason }) => post(`${api}/kyc/cases/${id}/decision`, { decision, reason }),
      after: () => detail.refresh(),
      success,
    });
  };
  const blocked = !can("kyc.decide") && NOT_ALLOWED;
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
                  <Button blocked={blocked} onClick={() => decide("REOPEN")}>
                    Reopen
                  </Button>
                ) : (
                  <>
                    <Button blocked={blocked} onClick={() => decide("REJECT")}>
                      Reject
                    </Button>
                    {c.status === "MANUAL_REVIEW" && (
                      <Button tone="primary" blocked={blocked} onClick={() => decide("APPROVE")}>
                        Approve
                      </Button>
                    )}
                  </>
                )
              }
            >
              <Facts
                items={[
                  ["Customer", <Id key="c" value={c.customerId} href={can("customer.read") ? `${base}/customers/${c.customerId}` : undefined} />],
                  ["Procedure", modeName(c.mode)],
                  ["Provider says", c.swipeoStatus && humanize(c.swipeoStatus)],
                  ["Reason of the provider", c.providerReason],
                  ["Decision of TRAVLS", c.complianceDecision && (c.complianceDecision === "APPROVED" ? "Approved" : "Rejected")],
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
                    {h.reasonCode && <p className="mt-1">{h.reasonCode === "COMPLIANCE" && h.to === "APPROVED" ? "Approved by TRAVLS" : caseCode(h.reasonCode)}</p>}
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
