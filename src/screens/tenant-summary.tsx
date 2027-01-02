"use client";
import { Ban, CalendarDays, CircleCheck, CircleDashed, Hourglass, UserRoundPlus, Users } from "lucide-react";
import Link from "next/link";
import { type Values, useActions } from "@/core/action";
import { patch } from "@/core/api";
import { useData } from "@/core/data";
import { count, countryName } from "@/core/format";
import { useSession } from "@/core/session";
import type { Company, StaffAccount } from "@/core/types";
import { Button, Card, Empty, Facts, Id, Load, NOT_ALLOWED, Tile, Tiles, When } from "@/core/ui";
import { Funnel, type Overview, Registrations } from "@/features/numbers";
import type { Configuration } from "./compare";
import type { Domain } from "./domains";
import { SLUG } from "./new-tenant";
import { useStatusActions, useTenant } from "./tenant";

const EDITABLE = ["displayName", "legalName", "slug", "timezone"] as const;

export function SummaryTab() {
  const { tenant: t, api, refresh } = useTenant();
  const { can } = useSession();
  const { run } = useActions();
  const overview = useData<Overview | null>(`${api}/overview`);
  /** `kept`: what was typed before somebody else changed the same tenant. */
  const edit = (now: Company, kept?: Values): void =>
    run<Company>({
      title: "Edit tenant",
      confirm: "Save",
      text: kept && "The fields contain your input. Below each one you see what is saved now.",
      fields: (
        [
          ["displayName", "Display name", { max: 200 }],
          ["legalName", "Legal name", { max: 200 }],
          ["slug", "Short name", { max: 63, check: (v: string) => (SLUG.test(v) ? undefined : "3 to 63 of a-z, 0-9 and -") }],
          ["timezone", "Time zone", { type: "select" as const, options: ["UTC", ...Intl.supportedValuesOf("timeZone").filter((z) => z !== "UTC")].map((z) => [z, z.replaceAll("_", " ")] as const) }],
        ] as const
      ).map(([name, label, rest]) => ({
        name,
        label,
        ...rest,
        initial: kept?.[name] ?? now[name],
        hint: kept && kept[name] !== now[name] ? `Saved now: ${now[name]}` : name === "slug" ? "Staff type it to sign in. Tell them when it changes." : undefined,
      })),
      send: ({ reason, ...values }) =>
        patch(api, {
          version: now.version,
          reason,
          ...Object.fromEntries(EDITABLE.filter((name) => values[name] !== now[name]).map((name) => [name, values[name]])),
        }),
      after: refresh,
      onConflict: async (values) => edit(((await refresh()) as Company | undefined) ?? now, values),
      success: "Tenant saved",
    });
  const closed = t.status === "CLOSED";
  return (
    <div className="grid gap-6">
      {(t.status === "PENDING" || t.status === "UNDER_REVIEW") && <Checklist />}
      <Load from={overview} rows={3}>
        {(o) =>
          o ? (
            <>
              <Card title="Customers" about="Everybody whom this partner created">
                <Tiles>
                  <Tile lead icon={Users} label="Total" value={count(o.numbers.customers)} note={<>Counted <When value={o.asOf} relative /></>} />
                  <Tile icon={UserRoundPlus} label="New today" value={count(o.numbers.newToday)} />
                  <Tile icon={CalendarDays} label="Last 7 days" value={count(o.numbers.newLast7Days)} />
                  <Tile icon={Hourglass} label="In review" value={count(o.numbers.inReview)} />
                  <Tile icon={Ban} label="Restricted" value={count(o.numbers.restricted)} tone={o.numbers.restricted ? "warn" : undefined} />
                </Tiles>
              </Card>
              <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                <Registrations overview={o} />
                <Funnel numbers={o.numbers} />
              </div>
            </>
          ) : (
            <Card>
              <Empty title="Not counted yet">The numbers of customers appear here within a few minutes.</Empty>
            </Card>
          )
        }
      </Load>
      <Card
        title="Details"
        actions={
          <Button blocked={closed ? "A closed tenant cannot be changed" : !can("tenant.update") && NOT_ALLOWED} onClick={() => edit(t)}>
            Edit
          </Button>
        }
      >
        <div className="grid gap-x-12 gap-y-2.5 lg:grid-cols-2">
          <Facts
            items={[
              ["Legal name", t.legalName],
              ["Short name", <code key="s">{t.slug}</code>],
              ["Country", countryName(t.countryCode)],
              ["Currency", t.defaultCurrency],
            ]}
          />
          <Facts
            items={[
              ["Time zone", t.timezone.replaceAll("_", " ")],
              ["Created", <When key="c" value={t.createdAt} />],
              ["Last change", <When key="u" value={t.updatedAt} />],
              ["Tenant id", <Id key="i" value={t.id} />],
            ]}
          />
        </div>
      </Card>
    </div>
  );
}
/** What is left to do before a new partner can start. Only what can be seen without opening its data. */
function Checklist() {
  const { tenant: t, api, base } = useTenant();
  const { can } = useSession();
  const configuration = useData<Configuration>(`${api}/configuration`);
  const domains = useData<Domain[]>(`${api}/domains`);
  const staff = useData<StaffAccount[]>(can("staff.read") ? `${api}/staff` : null);
  const next = useStatusActions()[0];
  const steps: Array<{ label: string; about: string; done: boolean | undefined; href?: string }> = [
    {
      label: "Set up the configuration",
      about: "How customers are verified, products and limits",
      done: configuration.data && configuration.data.compliance.kycMode !== "BLOCKED" && Object.values(configuration.data.products).some((p) => p.enabled),
      href: `${base}/configuration`,
    },
    {
      label: "Set the prices",
      about: "What the partner pays TRAVLS. Without them, nothing is available",
      done: configuration.data && (configuration.data.cardProducts.length > 0 || configuration.data.operationPrices.length > 0),
      href: `${base}/configuration`,
    },
    { label: "Verify a domain", about: "Not needed to start, but then sign-in works without the short name", done: domains.data?.some((d) => d.verificationStatus === "VERIFIED"), href: `${base}/domains` },
    {
      label: "Invite the first owner",
      about: can("staff.read") ? "This person can invite all others" : "Your role does not show whether this is done",
      done: staff.data?.some((p) => p.role === "TENANT_OWNER" && p.status !== "DISABLED"),
      href: can("staff.read") ? `${base}/staff` : undefined,
    },
    { label: "Submit for review", about: "Somebody looks at everything once more", done: t.status === "UNDER_REVIEW" },
    { label: "Activate", about: "Two people decide this together", done: false },
  ];
  return (
    <Card
      title="Before this partner can start"
      actions={
        next && (
          <Button tone="primary" blocked={next.blocked} onClick={next.onSelect}>
            {next.label}
          </Button>
        )
      }
    >
      <ol className="grid gap-px overflow-hidden rounded-lg border border-line bg-line">
        {steps.map(({ label, about, done, href }) => (
          <li key={label} className="flex items-center gap-3 bg-surface px-4 py-3">
            {done ? <CircleCheck aria-hidden className="size-5 shrink-0 text-ok" /> : <CircleDashed aria-hidden className="size-5 shrink-0 text-muted" />}
            <div className="min-w-0 flex-1">
              <p className="font-medium">
                {label}
                <span className="sr-only">: {done ? "done" : "open"}</span>
              </p>
              <p className="text-[13px] text-muted">{about}</p>
            </div>
            {href && (
              <Link href={href} className="font-medium text-link underline decoration-line-strong underline-offset-4 hover:decoration-current">
                {done ? "Show" : "Open"}
                <span className="sr-only">: {label}</span>
              </Link>
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}
