"use client";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useActions } from "@/core/action";
import { post } from "@/core/api";
import { useData } from "@/core/data";
import { countryName } from "@/core/format";
import { useSession } from "@/core/session";
import { Badge, Button, Card, Empty, Facts, Id, Load, NOT_ALLOWED, Recorded, State, TextLink, When } from "@/core/ui";
import { verificationHint } from "@/core/words";
import { PeopleProvider, Person } from "@/features/people";
import { restrictedBy } from "./customers";
import { useTenant } from "./tenant";

interface Customer {
  id: string;
  externalReference: string | null;
  name: string | null;
  email: string | null;
  phone: string | null;
  countryCode: string | null;
  emailVerified: boolean;
  status: string;
  verification: string | null;
  restrictedByTenantAt: string | null;
  restrictedByPlatformAt: string | null;
  createdAt: string;
  history: Array<{ action: string; reason: string | null; actorId: string; actorType: string; at: string }>;
}
export const Back = ({ href, children }: { href: string; children: string }) => (
  <Link href={href} className="mb-4 inline-flex items-center gap-1.5 text-muted hover:text-ink">
    <ArrowLeft aria-hidden className="size-4" />
    {children}
  </Link>
);
export function CustomerTab() {
  const { api, base } = useTenant();
  const { customer: id } = useParams<{ customer: string }>();
  const { can } = useSession();
  const { run } = useActions();
  const customer = useData<Customer>(`${api}/customers/${id}`);
  const after = () => customer.refresh();
  const restrict = () =>
    run({
      title: "Restrict this customer",
      text: "No new transaction can start, and the cards are frozen within about a minute. TRAVLS does not tell the customer. The partner sees that TRAVLS did it, and not why.",
      confirm: "Restrict customer",
      danger: true,
      send: ({ reason }) => post(`${api}/customers/${id}/restrict`, { reason }),
      after,
      success: "Customer restricted",
    });
  const release = (c: Customer) =>
    run({
      title: "Release this customer",
      text: c.restrictedByTenantAt ? "This takes back the restriction of TRAVLS only. That of the partner stays, so the customer remains restricted." : "The customer can start transactions again. Frozen cards stay frozen until they are opened again.",
      confirm: "Release customer",
      send: ({ reason }) => post(`${api}/customers/${id}/release`, { reason }),
      after,
      success: "Restriction taken back",
    });
  return (
    <PeopleProvider path={`${api}/staff`}>
      <Back href={`${base}/customers`}>All customers</Back>
      <Recorded />
      <Load from={customer}>
        {(c) => (
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <Card
              title={
                <span className="flex flex-wrap items-center gap-3">
                  {c.name ?? "Customer"}
                  <State kind="customer" value={c.status} />
                </span>
              }
              actions={
                c.status !== "CLOSED" &&
                (c.restrictedByPlatformAt ? (
                  <Button blocked={!can("customer.release") && NOT_ALLOWED} onClick={() => release(c)}>
                    Release
                  </Button>
                ) : (
                  <Button blocked={!can("customer.restrict") && NOT_ALLOWED} onClick={restrict}>
                    Restrict
                  </Button>
                ))
              }
            >
              <Facts
                items={[
                  [
                    "E-mail address",
                    <span key="e" className="flex flex-wrap items-center gap-2">
                      {c.email}
                      <Badge tone={c.emailVerified ? "ok" : "plain"}>{c.emailVerified ? "Confirmed" : "Not checked by TRAVLS"}</Badge>
                    </span>,
                  ],
                  ["Phone", c.phone],
                  ["Country", c.countryCode && countryName(c.countryCode)],
                  c.status === "RESTRICTED" && ["Restricted by", restrictedBy(c)],
                  [
                    "Verification",
                    <span key="v" className="flex flex-wrap items-center gap-3">
                      <State kind="verification" value={c.verification} />
                      {c.status === "ACTIVE" && verificationHint(c.verification) && <span className="order-last basis-full text-[13px] text-muted">{verificationHint(c.verification)}</span>}
                      {c.verification && can("kyc.read") && <TextLink href={`${base}/verification?customer=${c.id}`}>Show case</TextLink>}
                    </span>,
                  ],
                  ["Created", <When key="s" value={c.createdAt} />],
                  ["Id at the partner", c.externalReference],
                  ["Customer id", <Id key="i" value={c.id} />],
                  can("transaction.read") && ["Cards", <TextLink key="c" href={`${base}/cards?customer=${c.id}`}>Show cards</TextLink>],
                  can("audit.read") && ["Activity", <TextLink key="l" href={`${base}/activity?customer=${c.id}`}>Show what happened</TextLink>],
                ]}
              />
            </Card>
            <Card title="History" about="Restrictions and releases by TRAVLS and by the partner">
              {c.history.length === 0 ? (
                <Empty title="Nothing yet" />
              ) : (
                <ol className="timeline">
                  {c.history.map((h, i) => (
                    <li key={i}>
                      <p className="font-medium">
                        {h.action === "customer.restrict" ? "Restricted" : "Released"} by {h.actorType === "SUPER_ADMIN" ? "TRAVLS" : "the partner"}
                      </p>
                      <p className="wrap-anywhere">{h.reason}</p>
                      <p className="text-[13px] text-muted">
                        <When value={h.at} /> · {h.actorType === "API_CLIENT" ? "API key" : <Person id={h.actorId} />}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          </div>
        )}
      </Load>
    </PeopleProvider>
  );
}
