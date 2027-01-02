"use client";
import { type ReactNode } from "react";
import { useActions } from "@/core/action";
import { post } from "@/core/api";
import { Changes } from "@/core/changes";
import { useData } from "@/core/data";
import { humanize, month } from "@/core/format";
import { formatMinor } from "@/core/money";
import { useSession } from "@/core/session";
import type { Company } from "@/core/types";
import { Badge, Button, Card, Empty, ErrorNotice, Facts, Id, Load, NOT_ALLOWED, Notice, PageHeader, RefreshButton, State, TextLink, When } from "@/core/ui";
import { PARTNER_PRICED, roleName } from "@/core/words";
import { Raw } from "@/features/audit";
import { PeopleProvider, Person } from "@/features/people";
import { type CardPrice, type FeeRule, feeRows, type LimitRule, type OperationPrice, type Products } from "@/features/plan";
import { APPROVAL_ACTIONS } from "@/words";
import { cardProductRows, type Compliance, complianceRows, type FloatPolicy, floatRows, limitRows, operationPriceRows, productRows } from "./compare";
import { CardProductsChange, FeesChange } from "./prices";

interface Approval {
  id: string;
  action: string;
  target: string;
  tenantId: string | null;
  payload: Record<string, unknown>;
  reason: string;
  requestedBy: string;
  createdAt: string;
  expiresAt: string;
}
/** The approver needs the permission of the action too. */
const PERMISSIONS: Record<string, string> = {
  "tenant.activate": "tenant.activate",
  "tenant.close": "tenant.close",
  "tenant.configuration.products": "tenant.product.update",
  "tenant.configuration.compliance": "tenant.kyc_policy.update",
  "tenant.configuration.fees": "tenant.fee.update",
  "tenant.configuration.cardProducts": "tenant.fee.update",
  "tenant.configuration.operationPrices": "tenant.fee.update",
  "tenant.configuration.limits": "tenant.limit.update",
  "tenant.configuration.float": "tenant.float.minimum.update",
  "tenant.float.fund": "tenant.float.fund",
  "tenant.float.payout": "tenant.float.payout",
  "tenant.float.payout.cancel": "tenant.float.payout",
  "tenant.fee_share.pay": "tenant.fee_share.pay",
  "api_key.limit.raise": "tenant.limit.update",
  "operation.settle": "operation.settle",
  "reconciliation.confirm": "reconciliation.confirm",
  "staff.privileged_access": "staff.manage",
};
export function ApprovalsPage() {
  const approvals = useData<Approval[]>("admin/approvals");
  return (
    <PeopleProvider path="admin/staff">
      <PageHeader title="Approvals" actions={<RefreshButton from={approvals} />}>
        Changes that need a second person, the oldest first. A request ends after 7 days.
      </PageHeader>
      <Load from={approvals}>
        {(list) =>
          list.length ? (
            <ul className="grid max-w-4xl gap-5">
              {list.map((a) => (
                <li key={a.id}>
                  <Request approval={a} refresh={approvals.refresh} />
                </li>
              ))}
            </ul>
          ) : (
            <Card>
              <Empty title="Nothing waits for a decision">Requests appear here when somebody asks for a change that one person may not make alone.</Empty>
            </Card>
          )
        }
      </Load>
    </PeopleProvider>
  );
}
function Request({ approval: a, refresh }: { approval: Approval; refresh: () => Promise<unknown> }) {
  const { me, can } = useSession();
  const { run } = useActions();
  const tenant = useData<Company>(a.tenantId && can("tenant.read") ? `admin/tenants/${a.tenantId}` : null);
  const own = a.requestedBy === me.id;
  const about = describe(a, tenant.data);
  const name = APPROVAL_ACTIONS[a.action] ?? a.action;
  const url = `admin/approvals/${a.id}`;
  const after = () => Promise.all([refresh(), tenant.refresh()]);
  const reject = () =>
    run({
      title: `Reject: ${name}`,
      text: "Nothing changes. Whoever asked can ask again.",
      confirm: "Reject",
      danger: true,
      send: ({ reason }) => post(`${url}/reject`, { reason }),
      after,
      success: "Rejected",
    });
  const approve = () =>
    run({
      title: `Approve: ${name}`,
      text: "It is carried out at once.",
      confirm: "Approve",
      send: ({ reason }) => post(`${url}/approve`, { reason }),
      after,
      success: "Approved and carried out",
      onError: (error) =>
        error.code === "REQUEST_OUTDATED" ? (
          <Notice tone="warn" title="This was changed after the request." action={<Button onClick={reject}>Reject the request</Button>}>
            It can no longer be approved. Reject it, and ask again with the present values.
          </Notice>
        ) : (
          <div className="grid gap-2">
            <ErrorNotice error={error} />
            <p className="text-[13px] text-muted">The request stays open.</p>
          </div>
        ),
    });
  const cancel = () =>
    run({
      title: `Take back: ${name}`,
      text: "The request ends, and nothing changes.",
      confirm: "Take back",
      send: ({ reason }) => post(`${url}/cancel`, { reason }),
      after,
      success: "Request taken back",
    });
  const mayDecide = can(PERMISSIONS[a.action] ?? "");
  const ownAccount = a.action === "staff.privileged_access" && a.payload.id === me.id;
  return (
    <Card
      title={
        <span className="flex flex-wrap items-center gap-3">
          {name}
          {own && <Badge>Your request</Badge>}
        </span>
      }
      about={
        a.tenantId &&
        (tenant.data ? (
          <span className="flex flex-wrap items-center gap-2 pt-1">
            <TextLink href={`/tenants/${a.tenantId}`}>{tenant.data.displayName}</TextLink>
            <State kind="tenant" value={tenant.data.status} />
          </span>
        ) : (
          <Id value={a.tenantId} />
        ))
      }
      actions={
        own ? (
          <Button onClick={cancel}>Take back</Button>
        ) : (
          <>
            <Button blocked={!mayDecide && about !== null && NOT_ALLOWED} onClick={reject}>
              Reject
            </Button>
            {about !== null && (
              <Button tone="primary" blocked={ownAccount ? "Nobody can approve a change of the own account" : !mayDecide && NOT_ALLOWED} onClick={approve}>
                Approve
              </Button>
            )}
          </>
        )
      }
    >
      <div className="grid gap-4">
        {about ?? (
          <>
            <Notice tone="warn" title="This website does not know this kind of request, so it cannot be approved here." />
            <Raw value={{ action: a.action, target: a.target, ...a.payload }} />
          </>
        )}
        <Facts
          items={[
            ["Reason", a.reason],
            [
              "Asked by",
              <span key="b">
                <Person id={a.requestedBy} />, <When value={a.createdAt} />
              </span>,
            ],
            ["Ends", <When key="e" value={a.expiresAt} />],
          ]}
        />
      </div>
    </Card>
  );
}
/** Every item has exactly these fields, so nothing stays hidden. */
const onlyHas = (list: object[], ...keys: string[]) => list.every((item) => Object.keys(item).length === keys.length && keys.every((key) => key in item));
/** What exactly would happen. `null` for everything that cannot be shown completely: nobody should approve what they cannot read. */
function describe(a: Approval, tenant: Company | undefined): ReactNode | null {
  const p = a.payload as Record<string, never> & Record<string, string | undefined>;
  const sides = a.payload as { from?: never; to?: never };
  const known = (...keys: string[]) => Object.keys(p).every((key) => keys.includes(key));
  try {
    switch (a.action) {
      case "tenant.activate":
        return <p>{tenant?.displayName ?? "The partner"} becomes active. Its API keys work, so its server can create customers and start transactions.</p>;
      case "tenant.close":
        return <Notice tone="warn" title={`${tenant?.displayName ?? "The partner"} is closed for ever.`} />;
      case "tenant.configuration.products":
        return <Changes rows={productRows(sides.from! as Products, sides.to! as Products)} />;
      case "tenant.configuration.compliance":
        return <Changes rows={complianceRows(sides.from! as Compliance, sides.to! as Compliance)} />;
      case "tenant.configuration.fees":
        // Fails here and not while it is drawn, when a value cannot be read.
        feeRows(sides.from! as FeeRule[], sides.to! as FeeRule[]);
        return <FeesChange from={sides.from! as FeeRule[]} to={sides.to! as FeeRule[]} />;
      case "tenant.configuration.cardProducts": {
        const [from, to] = [sides.from! as CardPrice[], sides.to! as CardPrice[]];
        if (!known("from", "to") || !onlyHas(from, "productId", "issuePriceMinor", "topupPriceBps") || !onlyHas(to, "productId", "issuePriceMinor", "topupPriceBps")) return null;
        // Fails here and not while it is drawn, when a value cannot be read.
        cardProductRows(from, to);
        return <CardProductsChange from={from} to={to} />;
      }
      case "tenant.configuration.operationPrices": {
        const [from, to] = [sides.from! as OperationPrice[], sides.to! as OperationPrice[]];
        if (!known("from", "to") || !onlyHas(from, "operation", "fixedMinor", "percentBps") || !onlyHas(to, "operation", "fixedMinor", "percentBps")) return null;
        if (![...from, ...to].every((p) => (PARTNER_PRICED as readonly string[]).includes(p.operation))) return null;
        return <Changes rows={operationPriceRows(from, to)} />;
      }
      case "tenant.configuration.limits":
        return <Changes rows={limitRows(sides.from! as LimitRule[], sides.to! as LimitRule[])} />;
      case "tenant.configuration.float": {
        const to = sides.to! as FloatPolicy;
        if (!known("from", "to") || !to.agreementReference || !Object.keys(to).every((key) => key === "minimumMinor" || key === "agreementReference")) return null;
        return <Changes rows={floatRows(sides.from! as FloatPolicy | null, to)} />;
      }
      case "tenant.float.fund":
        return known("amountMinor", "reference") ? <Facts items={[["Amount", <Amount key="a" minor={p.amountMinor!} />], ["Bank reference", p.reference]]} /> : null;
      case "tenant.float.payout":
        return known("amountMinor") ? <Facts items={[["Amount", <Amount key="a" minor={p.amountMinor!} />], ["Then", "The amount is set aside until the bank transfer is recorded."]]} /> : null;
      case "tenant.float.payout.cancel":
        return known() ? <Facts items={[["Payout", <Id key="p" value={a.target} />], ["Check first", "That no bank transfer was made."]]} /> : null;
      case "tenant.fee_share.pay":
        return known("month", "amountMinor") ? <Facts items={[["Amount", <Amount key="a" minor={p.amountMinor!} />], ["Until the end of", month(p.month!)]]} /> : null;
      case "api_key.limit.raise":
        return known("from", "to", "key", "name") && p.from && p.to ? (
          <Facts
            items={[
              ["API key", p.name],
              ["Limit now", `${formatMinor(p.from)} a day`],
              ["New limit", <span key="t"><Amount minor={p.to} /> a day</span>],
              ["It counts", "Withdrawals, new cards and top-ups of all customers of this partner together, with this key and those that replace it."],
            ]}
          />
        ) : null;
      case "reconciliation.confirm":
        return known("differenceMinor", "reference") ? <Facts items={[["Difference", <Amount key="a" minor={p.differenceMinor!} />], ["Reference", p.reference]]} /> : null;
      case "operation.settle":
        if (!known("kind", "operationId", "outcome", "providerReference", "providerFeeMinor", "creditedMinor", "evidence")) return null;
        return (
          <Facts
            items={[
              ["What happened", p.outcome === "DONE" ? "The provider has carried it out" : p.outcome === "NOT_DONE" ? "The provider has not carried it out, and never will" : p.outcome],
              ["Operation", <span key="o" className="inline-flex items-center gap-2">{humanize(p.kind!)} <Id value={p.operationId} /></span>],
              ["Evidence", p.evidence],
              p.providerReference && ["Reference there", p.providerReference],
              p.providerFeeMinor && ["Fee of the provider", formatMinor(p.providerFeeMinor)],
              p.creditedMinor && ["Dollars that it paid", formatMinor(p.creditedMinor)],
            ]}
          />
        );
      case "staff.privileged_access":
        if (!known("kind", "id", "email", "name", "role")) return null;
        if (p.kind !== "invite" && p.kind !== "role" && p.kind !== "reset") return null;
        return (
          <Facts
            items={[
              ["What", { invite: "Invite a new person", role: "Change the role of a person", reset: "Reset an account and send a new invitation" }[p.kind as string]],
              ["Person", p.name ? `${p.name} (${a.target})` : a.target],
              p.role && ["Role", roleName(p.role)],
            ]}
          />
        );
      default:
        return null;
    }
  } catch {
    // The payload has another form than expected.
    return null;
  }
}
const Amount = ({ minor }: { minor: string }) => <span className="font-display text-lg font-semibold">{formatMinor(minor)}</span>;
