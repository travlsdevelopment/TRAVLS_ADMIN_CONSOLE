"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useActions } from "@/core/action";
import { ApiError, post, toApiError } from "@/core/api";
import { countryName } from "@/core/format";
import { useSession } from "@/core/session";
import type { Company } from "@/core/types";
import { Button, Card, Empty, ErrorNotice, Labeled, NOT_ALLOWED, Notice, PageHeader, TextLink, useUnsaved } from "@/core/ui";

export const SLUG = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/;
const EMPTY = { slug: "", legalName: "", displayName: "", countryCode: "", defaultCurrency: "USD", timezone: "" };
type Name = keyof typeof EMPTY;

/** Every region that has a name in English. */
function countries(): Array<readonly [string, string]> {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const not = new Set(["EU", "EZ", "UN", "XA", "XB", "ZZ", "QO"]);
  const found: Array<readonly [string, string]> = [];
  for (const a of letters)
    for (const b of letters) {
      const code = a + b;
      const name = countryName(code);
      if (name !== code && !not.has(code) && new Intl.Locale(`und-${code}`).region === code && Intl.getCanonicalLocales(`und-${code}`)[0] === `und-${code}`) found.push([code, name]);
    }
  return found.sort((x, y) => x[1].localeCompare(y[1]));
}
export function NewTenantPage() {
  const router = useRouter();
  const { can } = useSession();
  const { say } = useActions();
  const [values, setValues] = useState(EMPTY);
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [places, currencies, zones] = useMemo(() => [countries(), Intl.supportedValuesOf("currency"), ["UTC", ...Intl.supportedValuesOf("timeZone").filter((z) => z !== "UTC")]], []);
  useUnsaved(!saved && values !== EMPTY);
  const crumbs = [["Tenants", "/tenants"]] as const;
  if (!can("tenant.create"))
    return (
      <>
        <PageHeader title="New tenant" crumbs={[...crumbs]} />
        <Empty title={NOT_ALLOWED} />
      </>
    );
  const wrong = (name: Name): string | undefined => {
    const refused = error?.fields.find((f) => f.path === name)?.message ?? (name === "slug" && error?.code === "SLUG_TAKEN" ? "Another tenant uses this short name" : undefined);
    if (refused) return refused;
    if (!shown) return undefined;
    if (!values[name].trim()) return "This is needed";
    if (name === "slug" && !SLUG.test(values.slug)) return "3 to 63 of a-z, 0-9 and -, not at the start or end";
  };
  const set = (name: Name, value: string) => {
    setValues((now) => ({ ...now, [name]: value }));
    setError(null);
  };
  async function create() {
    setShown(true);
    if ((Object.keys(EMPTY) as Name[]).some((n) => !values[n].trim()) || !SLUG.test(values.slug)) return;
    setBusy(true);
    setError(null);
    try {
      const tenant = await post<Company>("admin/tenants", values);
      setSaved(true);
      say("Tenant created");
      router.push(`/tenants/${tenant.id}`);
    } catch (e) {
      setError(toApiError(e));
      setBusy(false);
    }
  }
  const input = (name: Name, label: string, hint?: string, props?: { className?: string; maxLength?: number }) => (
    <Labeled label={label} hint={hint} error={wrong(name)}>
      {(about) => <input {...about} maxLength={200} {...props} className={`field ${props?.className ?? ""}`} autoComplete="off" spellCheck={false} value={values[name]} onChange={(e) => set(name, e.target.value)} />}
    </Labeled>
  );
  const select = (name: Name, label: string, options: ReadonlyArray<readonly [string, string]>, hint?: string) => (
    <Labeled label={label} hint={hint} error={wrong(name)}>
      {(about) => (
        <select {...about} className="field" value={values[name]} onChange={(e) => set(name, e.target.value)}>
          <option value="" disabled>
            Choose
          </option>
          {options.map(([key, text]) => (
            <option key={key} value={key}>
              {text}
            </option>
          ))}
        </select>
      )}
    </Labeled>
  );
  return (
    <>
      <PageHeader title="New tenant" crumbs={[...crumbs]}>
        The tenant starts without access. Afterwards you set up its plan, invite its first owner and ask for activation.
      </PageHeader>
      <Card className="max-w-2xl">
        <form
          className="grid gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          {input("legalName", "Legal name", "As in the contract.")}
          {input("displayName", "Display name", "Customers see it when there is no other name in the branding.")}
          {input("slug", "Short name", "Staff type it to sign in. Such as acme-pay.", { className: "font-mono", maxLength: 63 })}
          <div className="grid gap-5 sm:grid-cols-2">
            {select("countryCode", "Country", places)}
            {select("defaultCurrency", "Default currency", currencies.map((c) => [c, c] as const))}
          </div>
          {select("timezone", "Time zone", zones.map((z) => [z, z.replaceAll("_", " ")] as const), "Decides when a day starts in the statistics.")}
          <Notice tone="warn" title="Country and currency cannot be changed later." />
          {error?.unknownOutcome ? (
            <Notice tone="bad" title="It is not clear whether this worked.">
              Do not send it again. Look first whether the tenant is in <TextLink href="/tenants">the list</TextLink>.
            </Notice>
          ) : (
            error && !error.fields.length && error.code !== "SLUG_TAKEN" && <ErrorNotice error={error} />
          )}
          <div>
            <Button type="submit" tone="primary" busy={busy} disabled={error?.unknownOutcome}>
              Create tenant
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}
